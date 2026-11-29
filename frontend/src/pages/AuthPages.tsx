import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { SeoHead } from '../components/SeoHead';

export const LoginPage: React.FC = () => {
  const { login, loginWithGoogle, isConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/account';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-20">
      <SeoHead title="Sign In | ZAVO" description="Sign in to your ZAVO account." />
      <div className="bg-zavo-white border border-zavo-grey-light p-8 space-y-6">
        <div className="text-center space-y-2">
          <p className="text-xs uppercase tracking-[0.25em] text-zavo-gold">Welcome Back</p>
          <h1 className="font-display text-3xl">Client Sign In</h1>
        </div>

        {!isConfigured && (
          <div className="bg-zavo-ivory border border-zavo-gold/50 p-3 text-xs text-zavo-black">
            Firebase client keys are not yet configured in <code>frontend/.env</code>.
          </div>
        )}

        {error && <div className="bg-red-50 border border-red-300 text-red-800 p-3 text-xs">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            required
            placeholder="Email Address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-luxury"
          />
          <input
            type="password"
            required
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input-luxury"
          />
          <div className="text-right">
            <Link to="/forgot-password" className="text-xs text-zavo-grey hover:text-zavo-gold">
              Forgot password?
            </Link>
          </div>
          <button type="submit" disabled={submitting} className="btn-luxury-primary w-full">
            {submitting ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <button
          type="button"
          onClick={async () => {
            try {
              await loginWithGoogle();
              navigate(from, { replace: true });
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Google Sign-In failed.');
            }
          }}
          className="btn-luxury-outline w-full"
        >
          Continue with Google
        </button>

        <p className="text-xs text-center text-zavo-grey">
          New to ZAVO?{' '}
          <Link to="/register" className="text-zavo-black underline hover:text-zavo-gold">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register(name, email, password);
      navigate('/account');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-20">
      <SeoHead title="Create Account | ZAVO" description="Register for a ZAVO client account." />
      <div className="bg-zavo-white border border-zavo-grey-light p-8 space-y-6">
        <div className="text-center space-y-2">
          <p className="text-xs uppercase tracking-[0.25em] text-zavo-gold">Membership</p>
          <h1 className="font-display text-3xl">Create Account</h1>
        </div>

        {error && <div className="bg-red-50 border border-red-300 text-red-800 p-3 text-xs">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="text"
            required
            placeholder="Full Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="input-luxury"
          />
          <input
            type="email"
            required
            placeholder="Email Address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-luxury"
          />
          <input
            type="password"
            required
            minLength={6}
            placeholder="Password (min. 6 characters)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="input-luxury"
          />
          <button type="submit" disabled={submitting} className="btn-luxury-primary w-full">
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-xs text-center text-zavo-grey">
          Already registered?{' '}
          <Link to="/login" className="text-zavo-black underline hover:text-zavo-gold">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    try {
      await resetPassword(email);
      setMessage('Password reset instructions have been sent to your email.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset email.');
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-20">
      <SeoHead title="Reset Password | ZAVO" description="Reset your ZAVO account password." />
      <div className="bg-zavo-white border border-zavo-grey-light p-8 space-y-6">
        <div className="text-center space-y-2">
          <p className="text-xs uppercase tracking-[0.25em] text-zavo-gold">Account Recovery</p>
          <h1 className="font-display text-3xl">Forgot Password</h1>
        </div>
        {message && <div className="bg-zavo-ivory border border-zavo-gold p-3 text-xs">{message}</div>}
        {error && <div className="bg-red-50 border border-red-300 text-red-800 p-3 text-xs">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="email"
            required
            placeholder="Registered Email Address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="input-luxury"
          />
          <button type="submit" className="btn-luxury-primary w-full">
            Send Reset Link
          </button>
        </form>
        <div className="text-center">
          <Link to="/login" className="text-xs text-zavo-grey hover:text-zavo-gold">
            Return to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};
