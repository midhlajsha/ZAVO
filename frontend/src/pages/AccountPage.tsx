import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { Address } from '../types';
import { SeoHead } from '../components/SeoHead';

export const AccountPage: React.FC = () => {
  const { user, logout, isAdmin } = useAuth();
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState('');
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [status, setStatus] = useState<string | null>(null);

  const [newAddress, setNewAddress] = useState<Address>({
    fullName: user?.displayName || '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
    isDefault: true,
  });

  useEffect(() => {
    apiRequest<{ profile: { displayName?: string; phone?: string } }>('/customer/profile')
      .then((res) => {
        if (res.profile?.displayName) setDisplayName(res.profile.displayName);
        if (res.profile?.phone) setPhone(res.profile.phone);
      })
      .catch(() => {});

    apiRequest<{ items: Address[] }>('/customer/addresses')
      .then((res) => setAddresses(res.items))
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/customer/profile', {
        method: 'PUT',
        body: JSON.stringify({ displayName, phone }),
      });
      setStatus('Profile updated.');
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ address: Address }>('/customer/addresses', {
        method: 'POST',
        body: JSON.stringify(newAddress),
      });
      setAddresses((prev) => [...prev, res.address]);
      setNewAddress({
        fullName: user?.displayName || '',
        phone: '',
        line1: '',
        line2: '',
        city: '',
        state: '',
        postalCode: '',
        country: 'India',
        isDefault: false,
      });
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Unable to add address.');
    }
  };

  const handleDeleteAddress = async (id?: string) => {
    if (!id) return;
    await apiRequest(`/customer/addresses/${id}`, { method: 'DELETE' });
    setAddresses((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-10">
      <SeoHead title="My Account | ZAVO" description="Manage your ZAVO profile and addresses." />
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zavo-grey-light pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-zavo-gold">Client Portal</p>
          <h1 className="font-display text-4xl">My Account</h1>
          <p className="text-sm text-zavo-grey mt-1">{user?.email}</p>
        </div>
        <div className="flex gap-3">
          {isAdmin && (
            <Link to="/admin" className="btn-luxury-gold">
              Admin Panel
            </Link>
          )}
          <Link to="/orders" className="btn-luxury-outline">
            My Orders
          </Link>
          <button type="button" onClick={logout} className="btn-luxury-primary">
            Sign Out
          </button>
        </div>
      </div>

      {status && <div className="bg-zavo-white border border-zavo-gold px-4 py-3 text-sm">{status}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <form onSubmit={handleSaveProfile} className="bg-zavo-white border border-zavo-grey-light p-7 space-y-4">
          <h2 className="font-display text-2xl">Profile Details</h2>
          <input
            type="text"
            required
            placeholder="Full Name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="input-luxury"
          />
          <input
            type="text"
            placeholder="Phone Number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="input-luxury"
          />
          <button type="submit" className="btn-luxury-primary">
            Save Profile
          </button>
        </form>

        <form onSubmit={handleAddAddress} className="bg-zavo-white border border-zavo-grey-light p-7 space-y-4">
          <h2 className="font-display text-2xl">Add New Address</h2>
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              placeholder="Recipient Name"
              value={newAddress.fullName}
              onChange={(e) => setNewAddress({ ...newAddress, fullName: e.target.value })}
              className="input-luxury"
            />
            <input
              required
              placeholder="Phone"
              value={newAddress.phone}
              onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
              className="input-luxury"
            />
          </div>
          <input
            required
            placeholder="Street Address"
            value={newAddress.line1}
            onChange={(e) => setNewAddress({ ...newAddress, line1: e.target.value })}
            className="input-luxury"
          />
          <div className="grid grid-cols-3 gap-3">
            <input
              required
              placeholder="City"
              value={newAddress.city}
              onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
              className="input-luxury"
            />
            <input
              required
              placeholder="State"
              value={newAddress.state}
              onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })}
              className="input-luxury"
            />
            <input
              required
              placeholder="PIN Code"
              value={newAddress.postalCode}
              onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })}
              className="input-luxury"
            />
          </div>
          <button type="submit" className="btn-luxury-outline">
            Save Address
          </button>
        </form>
      </div>

      <div className="space-y-4">
        <h2 className="font-display text-2xl">Saved Addresses</h2>
        {addresses.length === 0 ? (
          <p className="text-sm text-zavo-grey">No saved addresses yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {addresses.map((addr) => (
              <div key={addr.id} className="bg-zavo-white border border-zavo-grey-light p-5 flex justify-between">
                <div className="text-sm space-y-1">
                  <p className="font-medium">{addr.fullName}</p>
                  <p className="text-zavo-grey">{addr.line1}</p>
                  <p className="text-zavo-grey">
                    {addr.city}, {addr.state} {addr.postalCode}
                  </p>
                  <p className="text-zavo-grey">{addr.phone}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteAddress(addr.id)}
                  className="text-xs text-red-700 hover:underline self-start"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
