import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseClientConfigured } from '../lib/firebase';
import { apiRequest } from '../lib/api';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  isConfigured: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: User | null) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        try {
          const tokenResult = await firebaseUser.getIdTokenResult();
          setIsAdmin(tokenResult.claims.admin === true);
        } catch {
          setIsAdmin(false);
        }
      } else {
        setIsAdmin(false);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const ensureConfigured = () => {
    if (!auth) {
      throw new Error(
        'Firebase Authentication is not configured. Add VITE_FIREBASE_* keys to frontend/.env.'
      );
    }
  };

  const login = async (email: string, password: string) => {
    ensureConfigured();
    await signInWithEmailAndPassword(auth!, email, password);
  };

  const register = async (name: string, email: string, password: string) => {
    ensureConfigured();
    const cred = await createUserWithEmailAndPassword(auth!, email, password);
    await updateProfile(cred.user, { displayName: name });
    try {
      await apiRequest('/customer/profile', {
        method: 'PUT',
        body: JSON.stringify({ displayName: name, phone: '' }),
      });
    } catch {
      // Profile sync will retry on account visit if backend is offline
    }
  };

  const loginWithGoogle = async () => {
    ensureConfigured();
    const cred = await signInWithPopup(auth!, googleProvider);
    try {
      await apiRequest('/customer/profile', {
        method: 'PUT',
        body: JSON.stringify({
          displayName: cred.user.displayName || 'ZAVO Member',
          phone: '',
        }),
      });
    } catch {
      // ignore if backend offline
    }
  };

  const logout = async () => {
    if (auth) {
      await signOut(auth);
    }
  };

  const resetPassword = async (email: string) => {
    ensureConfigured();
    await sendPasswordResetEmail(auth!, email);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin,
        isConfigured: isFirebaseClientConfigured,
        login,
        register,
        loginWithGoogle,
        logout,
        resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
