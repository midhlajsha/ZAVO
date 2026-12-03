import crypto from 'crypto';
import { MongoClient, Db, Filter, Document } from 'mongodb';
import { env } from './env.js';

type DocData = Record<string, unknown>;

let cachedClient: MongoClient | null = null;
let cachedDb: Db | null = null;
let connectingPromise: Promise<Db> | null = null;

async function getMongoDatabase(): Promise<Db> {
  if (cachedDb) return cachedDb;
  if (connectingPromise) return connectingPromise;

  connectingPromise = (async () => {
    if (!env.mongodbUri) {
      throw new Error('MONGODB_URI is not configured.');
    }
    const client = new MongoClient(env.mongodbUri, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    });
    await client.connect();
    cachedClient = client;
    cachedDb = client.db(env.mongodbDbName || 'zavo');
    return cachedDb;
  })();

  try {
    return await connectingPromise;
  } finally {
    connectingPromise = null;
  }
}

function stripMongoId(doc: Document | null): DocData | undefined {
  if (!doc) return undefined;
  const { _id, ...rest } = doc;
  return rest as DocData;
}

class MongoDocSnapshot {
  constructor(
    public readonly id: string,
    private readonly _data: DocData | undefined,
    public readonly ref: MongoDocRef
  ) {}

  get exists(): boolean {
    return this._data !== undefined;
  }

  data(): DocData | undefined {
    return this._data ? structuredClone(this._data) : undefined;
  }
}

class MongoQuerySnapshot {
  constructor(public readonly docs: MongoDocSnapshot[]) {}

  get empty(): boolean {
    return this.docs.length === 0;
  }

  get size(): number {
    return this.docs.length;
  }
}

class MongoDocRef {
  constructor(
    public readonly collectionName: string,
    public readonly id: string
  ) {}

  async get(): Promise<MongoDocSnapshot> {
    const db = await getMongoDatabase();
    const doc = await db.collection(this.collectionName).findOne({ _id: this.id as unknown as never });
    return new MongoDocSnapshot(this.id, stripMongoId(doc), this);
  }

  async set(data: DocData, options?: { merge?: boolean }): Promise<void> {
    const db = await getMongoDatabase();
    const clean = structuredClone(data);
    delete clean._id;
    if (options?.merge) {
      await db.collection(this.collectionName).updateOne(
        { _id: this.id as unknown as never },
        { $set: clean },
        { upsert: true }
      );
    } else {
      await db.collection(this.collectionName).replaceOne(
        { _id: this.id as unknown as never },
        { _id: this.id as unknown as never, ...clean },
        { upsert: true }
      );
    }
  }

  async update(data: DocData): Promise<void> {
    const db = await getMongoDatabase();
    const clean = structuredClone(data);
    delete clean._id;
    const res = await db.collection(this.collectionName).updateOne(
      { _id: this.id as unknown as never },
      { $set: clean }
    );
    if (res.matchedCount === 0) {
      throw new Error(`Document ${this.collectionName}/${this.id} not found.`);
    }
  }

  async delete(): Promise<void> {
    const db = await getMongoDatabase();
    await db.collection(this.collectionName).deleteOne({ _id: this.id as unknown as never });
  }
}

class MongoQuery {
  constructor(
    private readonly collectionName: string,
    private readonly filters: Array<{ field: string; op: string; value: unknown }> = [],
    private readonly limitCount?: number,
    private readonly orderBySpec?: { field: string; direction: 'asc' | 'desc' }
  ) {}

  where(field: string, op: string, value: unknown): MongoQuery {
    return new MongoQuery(
      this.collectionName,
      [...this.filters, { field, op, value }],
      this.limitCount,
      this.orderBySpec
    );
  }

  orderBy(field: string, direction: 'asc' | 'desc' = 'asc'): MongoQuery {
    return new MongoQuery(this.collectionName, this.filters, this.limitCount, { field, direction });
  }

  limit(n: number): MongoQuery {
    return new MongoQuery(this.collectionName, this.filters, n, this.orderBySpec);
  }

  async get(): Promise<MongoQuerySnapshot> {
    const db = await getMongoDatabase();
    const mongoFilter: Filter<Document> = {};
    for (const f of this.filters) {
      if (f.op === '==') {
        mongoFilter[f.field] = f.value as never;
      } else if (f.op === '>=') {
        mongoFilter[f.field] = { ...(mongoFilter[f.field] as object), $gte: f.value };
      } else if (f.op === '<=') {
        mongoFilter[f.field] = { ...(mongoFilter[f.field] as object), $lte: f.value };
      } else if (f.op === 'in' && Array.isArray(f.value)) {
        mongoFilter[f.field] = { $in: f.value };
      }
    }

    let cursor = db.collection(this.collectionName).find(mongoFilter);
    if (this.orderBySpec) {
      cursor = cursor.sort({
        [this.orderBySpec.field]: this.orderBySpec.direction === 'desc' ? -1 : 1,
      });
    }
    if (typeof this.limitCount === 'number') {
      cursor = cursor.limit(this.limitCount);
    }

    const rows = await cursor.toArray();
    const docs = rows.map((row) => {
      const id = String(row._id);
      return new MongoDocSnapshot(id, stripMongoId(row), new MongoDocRef(this.collectionName, id));
    });
    return new MongoQuerySnapshot(docs);
  }
}

class MongoCollectionRef extends MongoQuery {
  constructor(private readonly name: string) {
    super(name);
  }

  doc(id?: string): MongoDocRef {
    const docId = id || crypto.randomBytes(10).toString('hex');
    return new MongoDocRef(this.name, docId);
  }

  async add(data: DocData): Promise<MongoDocRef> {
    const ref = this.doc();
    await ref.set(data);
    return ref;
  }
}

export class MongoFirestore {
  collection(name: string): MongoCollectionRef {
    return new MongoCollectionRef(name);
  }

  batch() {
    const ops: Array<() => Promise<void>> = [];
    return {
      update(ref: MongoDocRef, data: DocData) {
        ops.push(() => ref.update(data));
      },
      set(ref: MongoDocRef, data: DocData, opts?: { merge?: boolean }) {
        ops.push(() => ref.set(data, opts));
      },
      async commit() {
        for (const op of ops) {
          await op();
        }
      },
    };
  }

  async runTransaction<T>(
    fn: (tx: {
      get: (target: MongoDocRef | MongoQuery) => Promise<unknown>;
      set: (ref: MongoDocRef, data: DocData, opts?: { merge?: boolean }) => void;
      update: (ref: MongoDocRef, data: DocData) => void;
    }) => Promise<T>
  ): Promise<T> {
    const pending: Array<() => Promise<void>> = [];
    const tx = {
      get: (target: MongoDocRef | MongoQuery) => target.get(),
      set: (ref: MongoDocRef, data: DocData, opts?: { merge?: boolean }) => {
        pending.push(() => ref.set(data, opts));
      },
      update: (ref: MongoDocRef, data: DocData) => {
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

export const mongoDb = new MongoFirestore();

export async function closeMongoClient(): Promise<void> {
  if (cachedClient) {
    await cachedClient.close();
    cachedClient = null;
    cachedDb = null;
  }
}
