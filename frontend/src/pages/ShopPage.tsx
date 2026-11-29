import React, { useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';

export const ShopPage: React.FC = () => {
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const initialSort = searchParams.get('sort') || 'newest';

  const { products, categories } = useStore();
  const [search, setSearch] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState<string>(
    slug ? categories.find((c) => c.slug === slug)?.id || '' : ''
  );
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(1);

  const activeCategoryObj = slug ? categories.find((c) => c.slug === slug) : undefined;

  const filtered = useMemo(() => {
    const catId = slug ? activeCategoryObj?.id || '' : selectedCategory;
    let list = products.filter((p) => p.isActive);

    if (catId) {
      list = list.filter((p) => p.categoryId === catId);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
      );
    }
    if (maxPrice && !Number.isNaN(Number(maxPrice))) {
      list = list.filter((p) => p.sellingPrice <= Number(maxPrice));
    }

    if (sort === 'price_asc') {
      list = [...list].sort((a, b) => a.sellingPrice - b.sellingPrice);
    } else if (sort === 'price_desc') {
      list = [...list].sort((a, b) => b.sellingPrice - a.sellingPrice);
    }
    return list;
  }, [products, slug, activeCategoryObj, selectedCategory, search, maxPrice, sort]);

  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const pageTitle = activeCategoryObj
    ? `${activeCategoryObj.name} | ZAVO`
    : initialQuery
    ? `Search: ${initialQuery} | ZAVO`
    : 'Shop All Products | ZAVO';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <SeoHead
        title={pageTitle}
        description={activeCategoryObj?.description || 'Explore the complete ZAVO luxury catalog.'}
      />

      <div className="mb-10 border-b border-zavo-grey-light pb-6">
        <p className="text-xs uppercase tracking-[0.25em] text-zavo-gold mb-2">ZAVO Catalogue</p>
        <h1 className="font-display text-4xl">
          {activeCategoryObj ? activeCategoryObj.name : initialQuery ? `Results for "${initialQuery}"` : 'Shop All Products'}
        </h1>
        {activeCategoryObj && (
          <p className="text-sm text-zavo-grey mt-2 max-w-2xl">{activeCategoryObj.description}</p>
        )}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search products or SKU..."
          className="input-luxury"
        />

        {!slug && (
          <select
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setPage(1);
            }}
            className="input-luxury"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}

        <input
          type="number"
          min="0"
          value={maxPrice}
          onChange={(e) => {
            setMaxPrice(e.target.value);
            setPage(1);
          }}
          placeholder="Max price (INR)"
          className="input-luxury"
        />

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="input-luxury"
        >
          <option value="newest">Sort: Newest</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
        </select>
      </div>

      {paginated.length === 0 ? (
        <div className="bg-zavo-white border border-zavo-grey-light p-16 text-center space-y-3">
          <p className="font-display text-2xl">No products match your selection</p>
          <p className="text-sm text-zavo-grey">Try adjusting your search or filter criteria.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {paginated.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-12 flex justify-center gap-2">
          {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pNum) => (
            <button
              key={pNum}
              type="button"
              onClick={() => setPage(pNum)}
              className={`w-10 h-10 text-xs border transition-colors ${
                pNum === page
                  ? 'bg-zavo-black text-zavo-white border-zavo-black'
                  : 'bg-zavo-white text-zavo-black border-zavo-grey-light hover:border-zavo-gold'
              }`}
            >
              {pNum}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
