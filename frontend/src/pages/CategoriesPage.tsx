import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { SeoHead } from '../components/SeoHead';

export const CategoriesPage: React.FC = () => {
  const { categories } = useStore();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <SeoHead
        title="Categories | ZAVO"
        description="Browse ZAVO luxury product categories."
      />
      <div className="mb-12 border-b border-zavo-grey-light pb-6">
        <p className="text-xs uppercase tracking-[0.25em] text-zavo-gold mb-2">Collections</p>
        <h1 className="font-display text-4xl">Categories</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            to={`/categories/${cat.slug}`}
            className="group bg-zavo-white border border-zavo-grey-light overflow-hidden grid grid-cols-1 sm:grid-cols-2 hover:border-zavo-gold transition-colors"
          >
            <div className="aspect-square bg-zavo-ivory overflow-hidden">
              <img
                src={cat.imageUrl}
                alt={cat.name}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
            </div>
            <div className="p-8 flex flex-col justify-between">
              <div className="space-y-3">
                <h2 className="font-display text-2xl">{cat.name}</h2>
                <p className="text-sm text-zavo-grey leading-relaxed">{cat.description}</p>
              </div>
              <span className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-zavo-gold pt-6">
                Explore Collection <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
};
