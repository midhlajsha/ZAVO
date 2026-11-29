import React, { useEffect, useState } from 'react';
import { Download, Package, Plus, RefreshCw, Tag, Users } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatDate, formatPrice } from '../../lib/format';
import { Category, Order, OrderStatus, Product, SiteSettings } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { SeoHead } from '../../components/SeoHead';

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'inventory'
  | 'orders'
  | 'customers'
  | 'coupons'
  | 'reports'
  | 'settings'
  | 'profile';

interface DashboardStats {
  totalOrders: number;
  totalSales: number;
  totalCustomers: number;
  totalProducts: number;
  pendingOrders: number;
  lowStockProducts: number;
}

export const AdminDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<{ uid: string; email: string; displayName: string }[]>([]);
  const [coupons, setCoupons] = useState<{ id: string; code: string; type: string; value: number; usedCount: number; isActive: boolean }[]>([]);
  const [inventory, setInventory] = useState<{ id: string; productName: string; sku: string; available: number }[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Forms
  const [newProd, setNewProd] = useState({
    name: '',
    sku: '',
    slug: '',
    description: '',
    categoryId: '',
    imageUrl: '',
    sellingPrice: 0,
    availableStock: 10,
  });
  const [newCat, setNewCat] = useState({ name: '', slug: '', description: '', imageUrl: '' });
  const [newCoupon, setNewCoupon] = useState({ code: '', type: 'percentage', value: 10, minOrderAmount: 1000 });

  const loadAll = async () => {
    setError(null);
    try {
      const [dash, prods, cats, ords, custs, coups, inv, sets] = await Promise.all([
        apiRequest<{ stats: DashboardStats }>('/admin/dashboard'),
        apiRequest<{ items: Product[] }>('/admin/products'),
        apiRequest<{ items: Category[] }>('/admin/categories'),
        apiRequest<{ items: Order[] }>('/admin/orders'),
        apiRequest<{ items: { uid: string; email: string; displayName: string }[] }>('/admin/customers'),
        apiRequest<{ items: { id: string; code: string; type: string; value: number; usedCount: number; isActive: boolean }[] }>('/admin/coupons'),
        apiRequest<{ items: { id: string; productName: string; sku: string; available: number }[] }>('/admin/inventory'),
        apiRequest<{ settings: SiteSettings | null }>('/admin/settings'),
      ]);
      setStats(dash.stats);
      setProducts(prods.items);
      setCategories(cats.items);
      setOrders(ords.items);
      setCustomers(custs.items);
      setCoupons(coups.items);
      setInventory(inv.items);
      if (sets.settings) setSettings(sets.settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin data.');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleUploadImage = async (file: File) => {
    const form = new FormData();
    form.append('image', file);
    const res = await apiRequest<{ url: string }>('/admin/upload', {
      method: 'POST',
      body: form,
    });
    setNewProd((p) => ({ ...p, imageUrl: res.url }));
    setNotice('Image uploaded to Firebase Storage.');
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          name: newProd.name,
          sku: newProd.sku,
          slug: newProd.slug || newProd.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          description: newProd.description,
          categoryId: newProd.categoryId || categories[0]?.id || '',
          images: [newProd.imageUrl],
          sellingPrice: Number(newProd.sellingPrice),
          availableStock: Number(newProd.availableStock),
          variants: [],
          isActive: true,
          isFeatured: true,
        }),
      });
      setNotice('Product created.');
      setNewProd({ name: '', sku: '', slug: '', description: '', categoryId: '', imageUrl: '', sellingPrice: 0, availableStock: 10 });
      loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create product.');
    }
  };

  const handleArchiveProduct = async (id: string) => {
    await apiRequest(`/admin/products/${id}`, { method: 'DELETE' });
    setNotice('Product archived.');
    loadAll();
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/admin/categories', { method: 'POST', body: JSON.stringify(newCat) });
    setNewCat({ name: '', slug: '', description: '', imageUrl: '' });
    setNotice('Category created.');
    loadAll();
  };

  const handleAdjustInventory = async (productId: string, delta: number) => {
    await apiRequest(`/admin/inventory/${productId}/adjust`, {
      method: 'POST',
      body: JSON.stringify({ delta, reason: delta > 0 ? 'restock' : 'admin_adjustment' }),
    });
    loadAll();
  };

  const handleOrderStatus = async (id: string, orderStatus: OrderStatus) => {
    await apiRequest(`/admin/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ orderStatus }),
    });
    setNotice('Order status updated.');
    loadAll();
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/admin/coupons', {
      method: 'POST',
      body: JSON.stringify({
        code: newCoupon.code,
        type: newCoupon.type,
        value: Number(newCoupon.value),
        minOrderAmount: Number(newCoupon.minOrderAmount),
        isActive: true,
      }),
    });
    setNewCoupon({ code: '', type: 'percentage', value: 10, minOrderAmount: 1000 });
    setNotice('Coupon created.');
    loadAll();
  };

  const handleExportCsv = async () => {
    const csv = await apiRequest<string>('/admin/reports/orders.csv');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'zavo-orders-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    await apiRequest('/admin/settings', { method: 'PUT', body: JSON.stringify(settings) });
    setNotice('Storefront settings saved.');
  };

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'products', label: 'Products' },
    { id: 'categories', label: 'Categories' },
    { id: 'inventory', label: 'Inventory' },
    { id: 'orders', label: 'Orders' },
    { id: 'customers', label: 'Customers' },
    { id: 'coupons', label: 'Coupons' },
    { id: 'reports', label: 'Reports' },
    { id: 'settings', label: 'Site Content' },
    { id: 'profile', label: 'Admin Profile' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <SeoHead title="Admin Console | ZAVO" description="ZAVO Protected Administration Console" />

      <div className="flex flex-wrap justify-between items-center gap-4 border-b border-zavo-grey-light pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-zavo-gold">Server-Verified Administration</p>
          <h1 className="font-display text-4xl">ZAVO Admin Console</h1>
        </div>
        <button type="button" onClick={loadAll} className="btn-luxury-outline py-2 px-4">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {notice && <div className="bg-zavo-white border border-zavo-gold px-4 py-3 text-sm">{notice}</div>}
      {error && <div className="bg-red-50 border border-red-300 text-red-800 px-4 py-3 text-sm">{error}</div>}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-zavo-grey-light pb-4">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-xs uppercase tracking-[0.18em] border transition-colors ${
              tab === t.id
                ? 'bg-zavo-black text-zavo-white border-zavo-black'
                : 'bg-zavo-white text-zavo-black border-zavo-grey-light hover:border-zavo-gold'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. Overview */}
      {tab === 'overview' && stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {[
            { label: 'Total Sales', value: formatPrice(stats.totalSales, 'INR') },
            { label: 'Total Orders', value: stats.totalOrders },
            { label: 'Pending Orders', value: stats.pendingOrders },
            { label: 'Total Customers', value: stats.totalCustomers },
            { label: 'Total Products', value: stats.totalProducts },
            { label: 'Low-Stock Products', value: stats.lowStockProducts },
          ].map((card) => (
            <div key={card.label} className="bg-zavo-white border border-zavo-grey-light p-6 space-y-2">
              <p className="text-xs uppercase tracking-[0.2em] text-zavo-grey">{card.label}</p>
              <p className="font-display text-3xl text-zavo-black">{card.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* 2. Products */}
      {tab === 'products' && (
        <div className="space-y-8">
          <form onSubmit={handleCreateProduct} className="bg-zavo-white border border-zavo-grey-light p-6 space-y-4">
            <h2 className="font-display text-2xl flex items-center gap-2"><Plus className="w-5 h-5" /> Add Product</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input required placeholder="Product Name" value={newProd.name} onChange={(e) => setNewProd({ ...newProd, name: e.target.value })} className="input-luxury" />
              <input required placeholder="SKU" value={newProd.sku} onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })} className="input-luxury" />
              <select value={newProd.categoryId} onChange={(e) => setNewProd({ ...newProd, categoryId: e.target.value })} className="input-luxury">
                <option value="">Select Category</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <input required type="number" placeholder="Price (INR)" value={newProd.sellingPrice || ''} onChange={(e) => setNewProd({ ...newProd, sellingPrice: Number(e.target.value) })} className="input-luxury" />
              <input required type="number" placeholder="Initial Stock" value={newProd.availableStock} onChange={(e) => setNewProd({ ...newProd, availableStock: Number(e.target.value) })} className="input-luxury" />
              <input required placeholder="Image URL (or upload below)" value={newProd.imageUrl} onChange={(e) => setNewProd({ ...newProd, imageUrl: e.target.value })} className="input-luxury" />
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <label className="text-xs uppercase tracking-[0.15em] text-zavo-grey">
                Upload Image (JPEG/PNG/WebP, max 5MB):
                <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" className="block mt-1 text-xs" onChange={(e) => e.target.files?.[0] && handleUploadImage(e.target.files[0])} />
              </label>
            </div>
            <textarea required rows={3} placeholder="Description" value={newProd.description} onChange={(e) => setNewProd({ ...newProd, description: e.target.value })} className="input-luxury" />
            <button type="submit" className="btn-luxury-primary">Create Product</button>
          </form>

          <div className="bg-zavo-white border border-zavo-grey-light overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-zavo-ivory text-xs uppercase tracking-[0.15em]">
                <tr>
                  <th className="p-4">Product</th>
                  <th className="p-4">SKU</th>
                  <th className="p-4">Price</th>
                  <th className="p-4">Stock</th>
                  <th className="p-4">Status</th>
                  <th className="p-4">Action</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className="border-t border-zavo-grey-light">
                    <td className="p-4 font-medium">{p.name}</td>
                    <td className="p-4 text-zavo-grey">{p.sku}</td>
                    <td className="p-4">{formatPrice(p.sellingPrice, p.currency)}</td>
                    <td className="p-4">{p.availableStock}</td>
                    <td className="p-4">{p.isActive ? 'Active' : 'Archived'}</td>
                    <td className="p-4">
                      {p.isActive && (
                        <button type="button" onClick={() => handleArchiveProduct(p.id)} className="text-xs text-red-700 hover:underline">
                          Archive
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. Categories */}
      {tab === 'categories' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateCategory} className="bg-zavo-white border border-zavo-grey-light p-6 grid grid-cols-1 sm:grid-cols-4 gap-4">
            <input required placeholder="Category Name" value={newCat.name} onChange={(e) => setNewCat({ ...newCat, name: e.target.value })} className="input-luxury" />
            <input required placeholder="Slug" value={newCat.slug} onChange={(e) => setNewCat({ ...newCat, slug: e.target.value })} className="input-luxury" />
            <input placeholder="Image URL" value={newCat.imageUrl} onChange={(e) => setNewCat({ ...newCat, imageUrl: e.target.value })} className="input-luxury" />
            <button type="submit" className="btn-luxury-primary">Add Category</button>
          </form>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {categories.map((c) => (
              <div key={c.id} className="bg-zavo-white border border-zavo-grey-light p-4 flex justify-between items-center">
                <div>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-xs text-zavo-grey">/{c.slug}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Inventory */}
      {tab === 'inventory' && (
        <div className="bg-zavo-white border border-zavo-grey-light overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-zavo-ivory text-xs uppercase tracking-[0.15em]">
              <tr>
                <th className="p-4">Product</th>
                <th className="p-4">SKU</th>
                <th className="p-4">Available</th>
                <th className="p-4">Adjust</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((inv) => (
                <tr key={inv.id} className="border-t border-zavo-grey-light">
                  <td className="p-4">{inv.productName}</td>
                  <td className="p-4 text-zavo-grey">{inv.sku}</td>
                  <td className="p-4 font-medium">{inv.available}</td>
                  <td className="p-4 flex gap-2">
                    <button type="button" onClick={() => handleAdjustInventory(inv.id, 5)} className="px-3 py-1 border border-zavo-grey-light text-xs hover:border-zavo-gold">+5</button>
                    <button type="button" onClick={() => handleAdjustInventory(inv.id, -1)} className="px-3 py-1 border border-zavo-grey-light text-xs hover:border-zavo-gold">-1</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 5. Orders */}
      {tab === 'orders' && (
        <div className="bg-zavo-white border border-zavo-grey-light overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-zavo-ivory text-xs uppercase tracking-[0.15em]">
              <tr>
                <th className="p-4">Order #</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Date</th>
                <th className="p-4">Total</th>
                <th className="p-4">Payment</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id} className="border-t border-zavo-grey-light">
                  <td className="p-4 font-medium">{o.orderNumber}</td>
                  <td className="p-4">{o.customerName}</td>
                  <td className="p-4 text-zavo-grey">{formatDate(o.createdAt)}</td>
                  <td className="p-4">{formatPrice(o.finalTotal, o.currency)}</td>
                  <td className="p-4 text-xs uppercase">{o.paymentMethod} ({o.paymentStatus})</td>
                  <td className="p-4">
                    <select
                      value={o.orderStatus}
                      onChange={(e) => handleOrderStatus(o.id, e.target.value as OrderStatus)}
                      className="border border-zavo-grey-light px-2 py-1 text-xs bg-zavo-white"
                    >
                      {['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Refunded'].map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 6. Customers */}
      {tab === 'customers' && (
        <div className="bg-zavo-white border border-zavo-grey-light overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-zavo-ivory text-xs uppercase tracking-[0.15em]">
              <tr>
                <th className="p-4"><Users className="w-4 h-4 inline mr-1" /> Name</th>
                <th className="p-4">Email</th>
                <th className="p-4">UID</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.uid} className="border-t border-zavo-grey-light">
                  <td className="p-4">{c.displayName || 'Customer'}</td>
                  <td className="p-4">{c.email}</td>
                  <td className="p-4 text-xs text-zavo-grey">{c.uid}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 7. Coupons */}
      {tab === 'coupons' && (
        <div className="space-y-6">
          <form onSubmit={handleCreateCoupon} className="bg-zavo-white border border-zavo-grey-light p-6 grid grid-cols-1 sm:grid-cols-5 gap-4">
            <input required placeholder="Code (e.g. ZAVO10)" value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value })} className="input-luxury" />
            <select value={newCoupon.type} onChange={(e) => setNewCoupon({ ...newCoupon, type: e.target.value })} className="input-luxury">
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed (INR)</option>
            </select>
            <input required type="number" placeholder="Value" value={newCoupon.value} onChange={(e) => setNewCoupon({ ...newCoupon, value: Number(e.target.value) })} className="input-luxury" />
            <input required type="number" placeholder="Min Order" value={newCoupon.minOrderAmount} onChange={(e) => setNewCoupon({ ...newCoupon, minOrderAmount: Number(e.target.value) })} className="input-luxury" />
            <button type="submit" className="btn-luxury-primary"><Tag className="w-4 h-4" /> Create</button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {coupons.map((c) => (
              <div key={c.id} className="bg-zavo-white border border-zavo-grey-light p-5 flex justify-between items-center">
                <div>
                  <p className="font-medium text-zavo-gold">{c.code}</p>
                  <p className="text-xs text-zavo-grey">{c.type === 'percentage' ? `${c.value}% off` : `₹${c.value} off`} · Used {c.usedCount}x</p>
                </div>
                <button type="button" onClick={async () => { await apiRequest(`/admin/coupons/${c.id}`, { method: 'DELETE' }); loadAll(); }} className="text-xs text-red-700 hover:underline">
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8. Reports */}
      {tab === 'reports' && (
        <div className="bg-zavo-white border border-zavo-grey-light p-8 space-y-4">
          <h2 className="font-display text-2xl flex items-center gap-2"><Package className="w-5 h-5" /> Order & Sales Export</h2>
          <p className="text-sm text-zavo-grey">Export all ZAVO orders with pricing, discounts, shipping, and payment statuses as a CSV report.</p>
          <button type="button" onClick={handleExportCsv} className="btn-luxury-primary">
            <Download className="w-4 h-4" /> Export Orders CSV
          </button>
        </div>
      )}

      {/* 9. Site Settings */}
      {tab === 'settings' && settings && (
        <form onSubmit={handleSaveSettings} className="bg-zavo-white border border-zavo-grey-light p-7 space-y-4 max-w-2xl">
          <h2 className="font-display text-2xl">Website Content & Shipping Settings</h2>
          <input value={settings.announcementBarText} onChange={(e) => setSettings({ ...settings, announcementBarText: e.target.value })} placeholder="Announcement Bar" className="input-luxury" />
          <input value={settings.heroTitle} onChange={(e) => setSettings({ ...settings, heroTitle: e.target.value })} placeholder="Hero Title" className="input-luxury" />
          <input value={settings.heroSubtitle} onChange={(e) => setSettings({ ...settings, heroSubtitle: e.target.value })} placeholder="Hero Subtitle" className="input-luxury" />
          <div className="grid grid-cols-2 gap-4">
            <input type="number" value={settings.freeShippingThreshold} onChange={(e) => setSettings({ ...settings, freeShippingThreshold: Number(e.target.value) })} placeholder="Free Shipping Threshold" className="input-luxury" />
            <input type="number" value={settings.standardShippingFee} onChange={(e) => setSettings({ ...settings, standardShippingFee: Number(e.target.value) })} placeholder="Standard Shipping Fee" className="input-luxury" />
          </div>
          <button type="submit" className="btn-luxury-primary">Save Settings</button>
        </form>
      )}

      {/* 10. Admin Profile */}
      {tab === 'profile' && (
        <div className="bg-zavo-white border border-zavo-grey-light p-7 space-y-2 max-w-xl">
          <h2 className="font-display text-2xl">Administrator Security Profile</h2>
          <p className="text-sm">Email: {user?.email}</p>
          <p className="text-sm text-zavo-grey">UID: {user?.uid}</p>
          <p className="text-xs text-zavo-gold uppercase tracking-[0.2em] pt-2">
            Server-Verified Admin Custom Claim Active
          </p>
        </div>
      )}
    </div>
  );
};
