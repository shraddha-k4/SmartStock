import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, ShieldCheck, Phone, Mail, PackageCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children, navItems = [], activeTab, onTabChange }) {
  const { user, logout, publicConfig } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const homePath = user
    ? user.role === 'admin'
      ? '/admin'
      : user.role === 'manager'
        ? '/manager'
        : user.onboardingCompleted
          ? '/owner'
          : '/onboarding'
    : '/';

  const handleLogout = async () => {
    await logout();
    setMobileMenuOpen(false);
    navigate('/');
  };

  const currentYear = new Date().getFullYear();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 overflow-x-hidden">
      <header className="sticky top-0 z-40 bg-slate-900 text-white border-b border-slate-800 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            to={homePath}
            className="flex items-center gap-2.5 font-bold text-lg tracking-tight hover:opacity-90 transition shrink-0"
            aria-label="SmartStock Home"
          >
            <span className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/40 flex items-center justify-center text-sky-400">
              <PackageCheck className="w-5 h-5" />
            </span>
            <span>SmartStock</span>
          </Link>

          {navItems.length > 0 && (
            <nav className="hidden lg:flex items-center gap-1 overflow-x-auto" aria-label="Dashboard navigation">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTabChange?.(item.id)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                      active
                        ? 'bg-sky-500 text-white shadow-sm'
                        : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                  >
                    {Icon && <Icon className="w-4 h-4" />}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          )}

          <div className="flex items-center gap-2 sm:gap-3">
            {user ? (
              <>
                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-800 border border-slate-700 text-xs">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="font-medium text-slate-100 max-w-[140px] truncate">{user.name}</span>
                  <span className="uppercase px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-semibold text-[10px]">
                    {user.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-red-600/90 text-sm font-medium transition"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Logout</span>
                </button>
              </>
            ) : (
              <div className="hidden sm:flex items-center gap-2 text-sm">
                <Link to="/support" className="px-3 py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition">
                  Support
                </Link>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg text-slate-200 hover:bg-slate-800 transition"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-slate-900 border-t border-slate-800 px-4 py-3 space-y-2">
            {user && (
              <div className="flex items-center justify-between pb-2 border-b border-slate-800 text-sm">
                <div>
                  <div className="font-semibold text-white">{user.name}</div>
                  <div className="text-xs text-slate-400 uppercase">{user.role}</div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Logout
                </button>
              </div>
            )}

            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onTabChange?.(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    active ? 'bg-sky-500 text-white' : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {Icon && <Icon className="w-4 h-4" />}
                  <span>{item.label}</span>
                </button>
              );
            })}

            <div className="pt-2 border-t border-slate-800 flex flex-wrap gap-3 text-xs text-slate-300">
              <Link to="/" onClick={() => setMobileMenuOpen(false)} className="hover:text-white">Home</Link>
              <Link to="/support" onClick={() => setMobileMenuOpen(false)} className="hover:text-white">Support</Link>
              <Link to="/privacy" onClick={() => setMobileMenuOpen(false)} className="hover:text-white">Privacy</Link>
              <Link to="/terms" onClick={() => setMobileMenuOpen(false)} className="hover:text-white">Terms</Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {children}
      </main>

      <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm">
          <div>
            <Link to={homePath} className="font-bold text-white hover:text-sky-400 transition">
              SmartStock
            </Link>
            <p className="text-xs text-slate-400 mt-1">
              © {currentYear} SmartStock Inventory Systems. All rights reserved.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
            <a
              href={`tel:${publicConfig.supportPhone}`}
              className="inline-flex items-center gap-1.5 text-sky-300 hover:text-sky-200 underline-offset-2 hover:underline"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>{publicConfig.supportPhone}</span>
            </a>
            <a
              href={`mailto:${publicConfig.supportEmail}`}
              className="inline-flex items-center gap-1.5 text-sky-300 hover:text-sky-200 underline-offset-2 hover:underline"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{publicConfig.supportEmail}</span>
            </a>
            <Link to="/support" className="hover:text-white transition">Support</Link>
            <Link to="/privacy" className="hover:text-white transition">Privacy</Link>
            <Link to="/terms" className="hover:text-white transition">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
