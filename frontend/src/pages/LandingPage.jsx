import { Link } from 'react-router-dom';
import { Shield, Store, UserCheck, ArrowRight, QrCode, Users, BarChart3, Lock } from 'lucide-react';
import Layout from '../components/Layout';
import { usePageMeta } from '../hooks/usePageMeta';
import { useAuth } from '../context/AuthContext';

const ROLES = [
  {
    id: 'admin',
    title: 'Admin (App Owner)',
    subtitle: 'Manage platform users, access control, subscription payments, and system health.',
    cta: 'Admin Login',
    to: '/auth/admin',
    icon: Shield,
    accent: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    btnClass: 'bg-indigo-600 hover:bg-indigo-700 text-white',
  },
  {
    id: 'user',
    title: 'User (Business / Shop Owner)',
    subtitle: 'Manage multiple shops, custom product fields, managers, worker wages, sales, profit & loss.',
    cta: 'Sign In / Sign Up',
    to: '/auth/user',
    icon: Store,
    accent: 'bg-sky-50 text-sky-700 border-sky-200',
    btnClass: 'bg-sky-600 hover:bg-sky-700 text-white',
  },
  {
    id: 'manager',
    title: 'Manager (Subshop Handler)',
    subtitle: 'Sign in with owner-provided ID to take worker attendance, scan QR/barcodes & generate bills.',
    cta: 'Manager Login',
    to: '/auth/manager',
    icon: UserCheck,
    accent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    btnClass: 'bg-emerald-600 hover:bg-emerald-700 text-white',
  },
];

export default function LandingPage() {
  usePageMeta('Select Your Role', 'SmartStock multi-shop inventory, QR tracking, POS billing, and dynamic payroll platform.');
  const { user } = useAuth();

  return (
    <Layout>
      <div className="space-y-10 py-2 sm:py-6">
        <section className="text-center max-w-3xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-xs font-semibold">
            <Lock className="w-3.5 h-3.5" />
            <span>Multi-Shop Smart Inventory & Workforce Platform</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900">
            Who is signing in today?
          </h1>
          <p className="text-sm sm:text-base text-slate-600">
            Built for footwear stores, clothing boutiques, general stores, and college inventories. Choose your portal below to continue.
          </p>

          {user && (
            <div className="pt-2">
              <Link
                to={
                  user.role === 'admin'
                    ? '/admin'
                    : user.role === 'manager'
                      ? '/manager'
                      : user.onboardingCompleted
                        ? '/owner'
                        : '/onboarding'
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold shadow-sm"
              >
                <span>Continue to your {user.role} dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {ROLES.map((role) => {
            const Icon = role.icon;
            return (
              <div
                key={role.id}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  <div className={`w-12 h-12 rounded-xl border flex items-center justify-center ${role.accent}`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">{role.title}</h2>
                    <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{role.subtitle}</p>
                  </div>
                </div>

                <Link
                  to={role.to}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-semibold text-sm transition ${role.btnClass}`}
                >
                  <span>{role.cta}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            );
          })}
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-start gap-3">
            <QrCode className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-sm">QR & Barcode Stock Tracking</h3>
              <p className="text-xs text-slate-600 mt-0.5">Auto-generated QR codes, camera scanning, low-stock alerts, and full usage logs.</p>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-start gap-3">
            <Users className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-sm">Dynamic Attendance Payroll</h3>
              <p className="text-xs text-slate-600 mt-0.5">Managers mark daily attendance; worker salaries calculate dynamically for owners.</p>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-start gap-3">
            <BarChart3 className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-sm">Daily Profit, Loss & Reports</h3>
              <p className="text-xs text-slate-600 mt-0.5">Cash & online POS bills feed daily, weekly, and monthly profit/loss reports.</p>
            </div>
          </div>
        </section>
      </div>
    </Layout>
  );
}
