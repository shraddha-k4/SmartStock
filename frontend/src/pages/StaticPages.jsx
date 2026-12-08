import { Link } from 'react-router-dom';
import { Phone, Mail, ShieldCheck, AlertTriangle, ArrowLeft } from 'lucide-react';
import Layout from '../components/Layout';
import { usePageMeta } from '../hooks/usePageMeta';
import { useAuth } from '../context/AuthContext';

export function SupportPage() {
  usePageMeta('Support & Help', 'Contact SmartStock support team by email or phone.');
  const { publicConfig } = useAuth();
  return (
    <Layout>
      <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-5 shadow-xs">
        <h1 className="text-2xl font-bold">Support & Customer Care</h1>
        <p className="text-sm text-slate-600">
          Need help configuring multiple shops, resetting manager credentials, or checking subscription billing? Reach out directly:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <a
            href={`tel:${publicConfig.supportPhone}`}
            className="p-4 rounded-xl border border-slate-200 hover:border-sky-400 flex items-center gap-3 transition"
          >
            <Phone className="w-5 h-5 text-sky-600" />
            <div>
              <div className="text-xs text-slate-500">Phone Support</div>
              <div className="font-semibold text-sm">{publicConfig.supportPhone}</div>
            </div>
          </a>
          <a
            href={`mailto:${publicConfig.supportEmail}`}
            className="p-4 rounded-xl border border-slate-200 hover:border-sky-400 flex items-center gap-3 transition"
          >
            <Mail className="w-5 h-5 text-sky-600" />
            <div>
              <div className="text-xs text-slate-500">Email Support</div>
              <div className="font-semibold text-sm break-all">{publicConfig.supportEmail}</div>
            </div>
          </a>
        </div>
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700">
          <ArrowLeft className="w-4 h-4" /> Return Home
        </Link>
      </div>
    </Layout>
  );
}

export function PrivacyPage() {
  usePageMeta('Privacy Policy', 'SmartStock data protection, HttpOnly cookies, and encryption practices.');
  return (
    <Layout>
      <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-4 shadow-xs">
        <div className="flex items-center gap-2 text-sky-700 font-bold">
          <ShieldCheck className="w-5 h-5" />
          <h1 className="text-2xl font-bold text-slate-900">Privacy & Security Policy</h1>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed">
          SmartStock protects all authentication sessions using HttpOnly encrypted cookies signed with RS256 asymmetric keys, CSRF double-submit tokens, bcrypt password hashing, AES-256-GCM encrypted MFA secrets, and strict shop-level access isolation.
        </p>
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700">
          <ArrowLeft className="w-4 h-4" /> Return Home
        </Link>
      </div>
    </Layout>
  );
}

export function TermsPage() {
  usePageMeta('Terms of Service', 'SmartStock platform subscription and fair usage terms.');
  return (
    <Layout>
      <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-4 shadow-xs">
        <h1 className="text-2xl font-bold">Terms of Service</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          Business owners retain full ownership of their shop inventory, sales bills, and workforce attendance records. Active platform subscriptions are managed by the platform administrator.
        </p>
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-sky-700">
          <ArrowLeft className="w-4 h-4" /> Return Home
        </Link>
      </div>
    </Layout>
  );
}

export function NotFoundPage() {
  usePageMeta('404 Page Not Found', 'The requested SmartStock page does not exist.');
  return (
    <Layout>
      <div className="max-w-lg mx-auto text-center py-12 space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <h1 className="text-4xl font-extrabold text-slate-900">404 — Page Not Found</h1>
        <p className="text-sm text-slate-600">
          The page you are looking for was moved, removed, or does not exist.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" /> Go Back to SmartStock Home
        </Link>
      </div>
    </Layout>
  );
}
