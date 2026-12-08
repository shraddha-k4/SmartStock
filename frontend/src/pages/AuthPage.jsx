import { useState } from 'react';
import { useParams, useNavigate, Link, Navigate } from 'react-router-dom';
import { ArrowLeft, Shield, Store, UserCheck, KeyRound } from 'lucide-react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { usePageMeta } from '../hooks/usePageMeta';

const ROLE_META = {
  admin: {
    title: 'Admin Login',
    subtitle: 'Platform Owner access for user management, subscription billing & system health.',
    icon: Shield,
    identifierLabel: 'Admin Email',
    identifierPlaceholder: 'owner@smartstock.local',
    allowSignup: false,
  },
  user: {
    title: 'Business Owner Portal',
    subtitle: 'Sign in to your owner dashboard or create a new multi-shop business account.',
    icon: Store,
    identifierLabel: 'Business Email',
    identifierPlaceholder: 'you@business.com',
    allowSignup: true,
  },
  manager: {
    title: 'Manager / Subshop Login',
    subtitle: 'Sign in using the Manager ID and password provided by your shop owner.',
    icon: UserCheck,
    identifierLabel: 'Manager Login ID',
    identifierPlaceholder: 'e.g. mgr_shoes_1',
    allowSignup: false,
  },
};

export default function AuthPage() {
  const { role } = useParams();
  const meta = ROLE_META[role];
  const navigate = useNavigate();
  const { login, signup, verifyMfaLogin, notify } = useAuth();

  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [mfaChallenge, setMfaChallenge] = useState(null);
  const [totpCode, setTotpCode] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  usePageMeta(meta ? meta.title : 'Sign In', meta?.subtitle);

  if (!meta) {
    return <Navigate to="/404" replace />;
  }

  const Icon = meta.icon;

  const redirectAfterAuth = (loggedUser) => {
    if (loggedUser.role === 'admin') navigate('/admin');
    else if (loggedUser.role === 'manager') navigate('/manager');
    else if (!loggedUser.onboardingCompleted) navigate('/onboarding');
    else navigate('/owner');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      if (mfaChallenge) {
        const res = await verifyMfaLogin({ mfaToken: mfaChallenge, totpCode });
        redirectAfterAuth(res.user);
        return;
      }

      if (mode === 'signup' && meta.allowSignup) {
        const res = await signup({ name, email, phone, password });
        redirectAfterAuth(res.user);
        return;
      }

      const res = await login({ role, identifier, password });
      if (res.mfaRequired) {
        setMfaChallenge(res.mfaToken);
        notify('success', 'Password verified. Enter your 6-digit 2FA code.');
        return;
      }
      redirectAfterAuth(res.user);
    } catch (err) {
      setErrorMsg(err.message || 'Authentication failed');
      notify('error', err.message || 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout>
      <div className="max-w-md mx-auto py-4 sm:py-8">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 mb-5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to role selection</span>
        </Link>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-sky-700 shrink-0">
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">{meta.title}</h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{meta.subtitle}</p>
            </div>
          </div>

          {meta.allowSignup && !mfaChallenge && (
            <div className="grid grid-cols-2 p-1 rounded-xl bg-slate-100 text-sm font-semibold">
              <button
                type="button"
                onClick={() => { setMode('login'); setErrorMsg(''); }}
                className={`py-2 rounded-lg transition ${mode === 'login' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-600'}`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setMode('signup'); setErrorMsg(''); }}
                className={`py-2 rounded-lg transition ${mode === 'signup' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-600'}`}
              >
                Sign Up
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm font-medium" role="alert">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mfaChallenge ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <KeyRound className="w-4 h-4 text-sky-600" />
                  <span>Two-Factor Verification</span>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit authenticator code"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  autoFocus
                />
              </div>
            ) : mode === 'signup' && meta.allowSignup ? (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name / Business Owner Name</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rajesh Patil"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Business Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@business.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+919876543210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password (min 8 chars, upper, lower & number)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{meta.identifierLabel}</label>
                  <input
                    type={role === 'manager' ? 'text' : 'email'}
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={meta.identifierPlaceholder}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm transition disabled:opacity-50"
            >
              {submitting
                ? 'Please wait...'
                : mfaChallenge
                  ? 'Verify 2FA & Sign In'
                  : mode === 'signup' && meta.allowSignup
                    ? 'Create Account & Setup Shops'
                    : 'Sign In Securely'}
            </button>
          </form>
        </div>
      </div>
    </Layout>
  );
}
