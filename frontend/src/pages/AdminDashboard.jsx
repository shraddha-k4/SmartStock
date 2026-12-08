import { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Users,
  CreditCard,
  AlertTriangle,
  Shield,
  CheckCircle2,
  Ban,
  RefreshCw,
} from 'lucide-react';
import Layout from '../components/Layout';
import SecuritySettingsPanel from '../components/SecuritySettingsPanel';
import { useAuth } from '../context/AuthContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { apiRequest } from '../lib/api';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'Users & Access', icon: Users },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'logs', label: 'App Health & Logs', icon: AlertTriangle },
  // { id: 'security', label: 'Security', icon: Shield },
];

export default function AdminDashboard() {
  usePageMeta('Admin Console', 'Manage SmartStock users, subscription payments, access control, and system health.');
  const { notify } = useAuth();
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [payments, setPayments] = useState({ records: [], pendingAccounts: [], paidAccounts: [] });
  const [logs, setLogs] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, usr, pay, lg] = await Promise.all([
        apiRequest('/api/admin/overview'),
        apiRequest('/api/admin/users'),
        apiRequest('/api/admin/payments'),
        apiRequest('/api/admin/logs'),
      ]);
      setStats(ov.stats);
      setUsers(usr.users);
      setPayments(pay);
      setLogs(lg.logs);
    } catch (err) {
      notify('error', err.message || 'Failed to load admin console');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const toggleAccess = async (u) => {
    try {
      const nextSuspended = !u.isSuspended;
      const reason = nextSuspended ? 'Suspended by platform owner' : '';
      const res = await apiRequest(`/api/admin/users/${u.id}/access`, {
        method: 'PATCH',
        body: { isSuspended: nextSuspended, isActive: !nextSuspended, suspensionReason: reason },
      });
      notify('success', res.message);
      await loadAll();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const updateSubscription = async (userId, status) => {
    try {
      const res = await apiRequest(`/api/admin/users/${userId}/subscription`, {
        method: 'PATCH',
        body: { status },
      });
      notify('success', res.message);
      await loadAll();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const resolveLog = async (logId) => {
    try {
      await apiRequest(`/api/admin/logs/${logId}/resolve`, { method: 'PATCH' });
      notify('success', 'Issue marked resolved');
      await loadAll();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const filteredUsers = users.filter(
    (u) =>
      u.name?.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Layout navItems={NAV_ITEMS} activeTab={tab} onTabChange={setTab}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Admin</h1>
            <p className="text-sm text-slate-600">Monitor business users, subscription payments, access control, and platform issues.</p>
          </div>
          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        {tab === 'overview' && stats && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-semibold text-slate-500">Total Users (Business Owners)</div>
              <div className="text-3xl font-extrabold mt-1">{stats.totalUsers}</div>
              <div className="text-xs text-emerald-700 mt-1">{stats.activeUsers} active · {stats.suspendedUsers} suspended</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-semibold text-slate-500">Total Shops & Managers</div>
              <div className="text-3xl font-extrabold mt-1">{stats.totalShops}</div>
              <div className="text-xs text-slate-600 mt-1">{stats.totalManagers} active manager accounts</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-semibold text-slate-500">Subscriptions (Paid vs Pending)</div>
              <div className="text-3xl font-extrabold mt-1 text-emerald-700">₹{stats.totalRevenue.toLocaleString()}</div>
              <div className="text-xs text-slate-600 mt-1">
                {stats.paidUsers} paid · <span className="text-amber-700 font-semibold">{stats.pendingUsers + stats.overdueUsers} pending/overdue</span>
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-semibold text-slate-500">Unresolved App Issues</div>
              <div className={`text-3xl font-extrabold mt-1 ${stats.unresolvedIssues > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                {stats.unresolvedIssues}
              </div>
              <div className="text-xs text-slate-600 mt-1">Errors & security alerts</div>
            </div>
          </div>
        )}

        {(tab === 'overview' || tab === 'users') && (
          <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold">Business Users & Access Control</h2>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search user name or email..."
                className="w-full sm:w-64 px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse min-w-[680px]">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                    <th className="py-2.5 pr-3">Owner</th>
                    <th className="py-2.5 px-3">Shops</th>
                    <th className="py-2.5 px-3">Subscription</th>
                    <th className="py-2.5 px-3">Access</th>
                    <th className="py-2.5 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="border-b border-slate-100">
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-slate-900">{u.name}</div>
                        <div className="text-xs text-slate-500">{u.email}</div>
                      </td>
                      <td className="py-3 px-3">{u.actualShopCount}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-semibold ${u.subscription?.status === 'paid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                            }`}
                        >
                          {u.subscription?.status || 'pending'} (₹{u.subscription?.amount ?? 999})
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-semibold ${u.isSuspended ? 'bg-red-100 text-red-800' : 'bg-sky-100 text-sky-800'
                            }`}
                        >
                          {u.isSuspended ? 'Suspended' : 'Active'}
                        </span>
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex flex-wrap gap-1.5 justify-end">
                          {u.subscription?.status !== 'paid' ? (
                            <button
                              type="button"
                              onClick={() => updateSubscription(u.id, 'paid')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                            >
                              Mark Paid
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => updateSubscription(u.id, 'pending')}
                              className="px-2.5 py-1 rounded-lg border border-amber-300 text-amber-800 hover:bg-amber-50 text-xs font-semibold"
                            >
                              Mark Pending
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleAccess(u)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold ${u.isSuspended
                              ? 'bg-sky-600 hover:bg-sky-700 text-white'
                              : 'bg-red-600 hover:bg-red-700 text-white'
                              }`}
                          >
                            {u.isSuspended ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                            {u.isSuspended ? 'Activate' : 'Suspend'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-slate-500">No users found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'payments' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-lg font-bold text-amber-800">Pending Payment Users ({payments.pendingAccounts.length})</h2>
              <div className="space-y-2">
                {payments.pendingAccounts.map((u) => (
                  <div key={u.id} className="flex items-center justify-between p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm">
                    <div>
                      <div className="font-semibold">{u.name}</div>
                      <div className="text-xs text-slate-600">{u.email}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => updateSubscription(u.id, 'paid')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                    >
                      Confirm Paid
                    </button>
                  </div>
                ))}
                {payments.pendingAccounts.length === 0 && (
                  <p className="text-sm text-slate-500">All users have paid their subscriptions.</p>
                )}
              </div>
            </section>

            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-lg font-bold text-emerald-800">Recent Payment Records</h2>
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {payments.records.map((r) => (
                  <div key={r._id} className="flex items-center justify-between p-3 rounded-xl border border-slate-200 text-sm">
                    <div>
                      <div className="font-semibold">{r.userId?.name || 'User'}</div>
                      <div className="text-xs text-slate-500">
                        {r.plan} · {r.method} · Ref: {r.referenceId}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-emerald-700">₹{r.amount}</div>
                      <div className="text-[11px] text-slate-500">{new Date(r.createdAt).toLocaleDateString()}</div>
                    </div>
                  </div>
                ))}
                {payments.records.length === 0 && <p className="text-sm text-slate-500">No payment transactions yet.</p>}
              </div>
            </section>
          </div>
        )}

        {tab === 'logs' && (
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-lg font-bold">System Health & Security Events</h2>
            <div className="space-y-2">
              {logs.map((l) => (
                <div
                  key={l._id}
                  className={`flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border text-sm ${l.resolved ? 'bg-slate-50 border-slate-200' : 'bg-red-50/70 border-red-200'
                    }`}
                >
                  <div>
                    <div className="font-semibold text-slate-900">
                      [{l.level.toUpperCase()}] {l.message}
                    </div>
                    <div className="text-xs text-slate-500">
                      {l.method} {l.path} · {new Date(l.createdAt).toLocaleString()}
                    </div>
                  </div>
                  {!l.resolved ? (
                    <button
                      type="button"
                      onClick={() => resolveLog(l._id)}
                      className="px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-semibold"
                    >
                      Mark Resolved
                    </button>
                  ) : (
                    <span className="text-xs font-semibold text-emerald-700">Resolved</span>
                  )}
                </div>
              ))}
              {logs.length === 0 && (
                <p className="text-sm text-emerald-700 font-medium">No errors or security incidents logged. System healthy!</p>
              )}
            </div>
          </section>
        )}

        {/* {tab === 'security' && <SecuritySettingsPanel />} */}
      </div>
    </Layout>
  );
}
