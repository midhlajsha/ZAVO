import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

type DocData = Record<string, unknown>;
type StoreShape = Record<string, Record<string, DocData>>;

const DB_FILE = path.resolve(process.cwd(), 'data', 'zavo-db.json');

function ensureDir() {
  const dir = path.dirname(DB_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function loadStore(): StoreShape {
  ensureDir();
  if (!fs.existsSync(DB_FILE)) {
    return {};
  }
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as StoreShape;
  } catch {
    return {};
  }
}

function saveStore(store: StoreShape): void {
  ensureDir();
  fs.writeFileSync(DB_FILE, JSON.stringify(store, null, 2), 'utf8');
}

class LocalDocSnapshot {
  constructor(
    public readonly id: string,
    private readonly _data: DocData | undefined,
    public readonly ref: LocalDocRef
  ) {}

  get exists(): boolean {
    return this._data !== undefined;
  }

  data(): DocData | undefined {
    return this._data ? structuredClone(this._data) : undefined;
  }
}

class LocalQuerySnapshot {
  constructor(public readonly docs: LocalDocSnapshot[]) {}

  get empty(): boolean {
    return this.docs.length === 0;
  }

  get size(): number {
    return this.docs.length;
  }
}

class LocalDocRef {
  constructor(
    private readonly storeGetter: () => StoreShape,
    private readonly storeSaver: (s: StoreShape) => void,
    public readonly collectionName: string,
    public readonly id: string
  ) {}

  async get(): Promise<LocalDocSnapshot> {
    const store = this.storeGetter();
    const col = store[this.collectionName] || {};
    return new LocalDocSnapshot(this.id, col[this.id], this);
  }

  async set(data: DocData, options?: { merge?: boolean }): Promise<void> {
    const store = this.storeGetter();
    if (!store[this.collectionName]) store[this.collectionName] = {};
    if (options?.merge && store[this.collectionName][this.id]) {
      store[this.collectionName][this.id] = {
        ...store[this.collectionName][this.id],
        ...structuredClone(data),
      };
    } else {
      store[this.collectionName][this.id] = structuredClone(data);
    }
    this.storeSaver(store);
  }

  async update(data: DocData): Promise<void> {
    const store = this.storeGetter();
    if (!store[this.collectionName]?.[this.id]) {
      throw new Error(`Document ${this.collectionName}/${this.id} not found.`);
    }
    store[this.collectionName][this.id] = {
      ...store[this.collectionName][this.id],
      ...structuredClone(data),
    };
    this.storeSaver(store);
  }

  async delete(): Promise<void> {
    const store = this.storeGetter();
    if (store[this.collectionName]) {
      delete store[this.collectionName][this.id];
      this.storeSaver(store);
    }
  }
}

class LocalQuery {
  constructor(
    private readonly storeGetter: () => StoreShape,
    private readonly storeSaver: (s: StoreShape) => void,
    private readonly collectionName: string,
    private readonly filters: Array<{ field: string; op: string; value: unknown }> = [],
    private readonly limitCount?: number
  ) {}

  where(field: string, op: string, value: unknown): LocalQuery {
    return new LocalQuery(
      this.storeGetter,
      this.storeSaver,
      this.collectionName,
      [...this.filters, { field, op, value }],
      this.limitCount
    );
  }

  limit(n: number): LocalQuery {
    return new LocalQuery(
      this.storeGetter,
      this.storeSaver,
      this.collectionName,
      this.filters,
      n
    );
  }

  async get(): Promise<LocalQuerySnapshot> {
    const store = this.storeGetter();
    const col = store[this.collectionName] || {};
    let entries = Object.entries(col);

    for (const f of this.filters) {
      if (f.op === '==') {
        entries = entries.filter(([, doc]) => doc[f.field] === f.value);
      }
    }

    if (typeof this.limitCount === 'number') {
      entries = entries.slice(0, this.limitCount);
    }

    const docs = entries.map(
      ([id, data]) =>
        new LocalDocSnapshot(
          id,
          data,
          new LocalDocRef(this.storeGetter, this.storeSaver, this.collectionName, id)
        )
    );
    return new LocalQuerySnapshot(docs);
  }
}

class LocalCollectionRef extends LocalQuery {
  constructor(
    private readonly getStore: () => StoreShape,
    private readonly saveStoreFn: (s: StoreShape) => void,
    private readonly name: string
  ) {
    super(getStore, saveStoreFn, name);
  }

  doc(id?: string): LocalDocRef {
    const docId = id || crypto.randomBytes(10).toString('hex');
    return new LocalDocRef(this.getStore, this.saveStoreFn, this.name, docId);
  }

  async add(data: DocData): Promise<LocalDocRef> {
    const ref = this.doc();
    await ref.set(data);
    return ref;
  }
}

export class LocalFirestore {
  collection(name: string): LocalCollectionRef {
    return new LocalCollectionRef(loadStore, saveStore, name);
  }

  batch() {
    const ops: Array<() => Promise<void>> = [];
    return {
      update(ref: LocalDocRef, data: DocData) {
        ops.push(() => ref.update(data));
      },
      async commit() {
        for (const op of ops) {
          await op();
        }
      },
    };
  }

  async runTransaction<T>(fn: (tx: {
    get: (target: LocalDocRef | LocalQuery) => Promise<unknown>;
    set: (ref: LocalDocRef, data: DocData, opts?: { merge?: boolean }) => void;
    update: (ref: LocalDocRef, data: DocData) => void;
  }) => Promise<T>): Promise<T> {
    const pending: Array<() => Promise<void>> = [];
    const tx = {
      get: (target: LocalDocRef | LocalQuery) => target.get(),
      set: (ref: LocalDocRef, data: DocData, opts?: { merge?: boolean }) => {
        pending.push(() => ref.set(data, opts));
      },
      update: (ref: LocalDocRef, data: DocData) => {
        pending.push(() => ref.update(data));
      },
    };
    const result = await fn(tx);
    for (const op of pending) {
      await op();
    }
    return result;
  }
}

export const localDb = new LocalFirestore();
