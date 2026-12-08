import { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Store,
  Package,
  Users,
  BarChart3,
  Shield,
  Plus,
  QrCode,
  AlertTriangle,
  Download,
  CreditCard,
  X,
} from 'lucide-react';
import QRCodeLib from 'qrcode';
import Layout from '../components/Layout';
import QrScannerModal from '../components/QrScannerModal';
import SecuritySettingsPanel from '../components/SecuritySettingsPanel';
import { useAuth } from '../context/AuthContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { apiRequest } from '../lib/api';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'shops', label: 'Shops & Managers', icon: Store },
  { id: 'inventory', label: 'Inventory & QR', icon: Package },
  { id: 'workforce', label: 'Workers & Attendance', icon: Users },
  { id: 'reports', label: 'Reports & Bills', icon: BarChart3 },
  // { id: 'security', label: 'Security', icon: Shield },
];

export default function OwnerDashboard() {
  usePageMeta('Owner Dashboard', 'Manage all your shops, inventory, QR codes, managers, worker wages, attendance, and profit/loss reports.');
  const { user, notify, refreshMe } = useAuth();
  const [tab, setTab] = useState('overview');

  const [overview, setOverview] = useState({ totals: {}, perShop: [] });
  const [shops, setShops] = useState([]);
  const [selectedShopId, setSelectedShopId] = useState('');

  // Inventory state
  const [invData, setInvData] = useState({ products: [], summary: {}, lowStockAlerts: [], expiringAlerts: [] });
  const [history, setHistory] = useState([]);
  const [qrModal, setQrModal] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  // Add Product form state
  const [prodForm, setProdForm] = useState({
    productName: '',
    sellingPrice: '',
    buyingPrice: '',
    expiryDate: '',
    manufacturingDate: '',
    size: '',
    color: '',
    brandName: '',
    barcode: '',
    quantity: 10,
    lowStockThreshold: 5,
    customAttributes: {},
  });

  // Add Subshop state
  const [newShopName, setNewShopName] = useState('');
  const [newShopType, setNewShopType] = useState('Shoes Shop');
  const [mgrModalShopId, setMgrModalShopId] = useState('');
  const [mgrForm, setMgrForm] = useState({ name: '', loginId: '', password: '', monthlyFee: 12000 });

  // Workers & Attendance state
  const [workers, setWorkers] = useState([]);
  const [attendanceList, setAttendanceList] = useState([]);
  const [workerForm, setWorkerForm] = useState({ name: '', phone: '', roleTitle: 'Sales Staff', dailyWage: 500 });
  const [attMonth, setAttMonth] = useState(new Date().toISOString().slice(0, 7));

  // Reports state
  const [reportPeriod, setReportPeriod] = useState('daily');
  const [reportData, setReportData] = useState(null);

  // Subscription pay modal
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState('starter');

  const currentShop = shops.find((s) => s._id === selectedShopId) || shops[0];

  const loadShopsAndOverview = useCallback(async () => {
    try {
      const [ov, sh] = await Promise.all([
        apiRequest('/api/reports/overview'),
        apiRequest('/api/shops'),
      ]);
      setOverview(ov);
      setShops(sh.shops || []);
      if (!selectedShopId && sh.shops?.length) {
        setSelectedShopId(sh.shops[0]._id);
      }
    } catch (err) {
      notify('error', err.message || 'Failed to load business overview');
    }
  }, [selectedShopId, notify]);

  const loadShopDetails = useCallback(async () => {
    const sid = selectedShopId || shops[0]?._id;
    if (!sid) return;
    try {
      const [inv, hist, wrk, att, rep] = await Promise.all([
        apiRequest(`/api/inventory/shop/${sid}`),
        apiRequest(`/api/inventory/shop/${sid}/history`),
        apiRequest(`/api/workforce/shop/${sid}/workers?month=${attMonth}`),
        apiRequest(`/api/workforce/shop/${sid}/attendance?month=${attMonth}`),
        apiRequest(`/api/reports/shop/${sid}?period=${reportPeriod}`),
      ]);
      setInvData(inv);
      setHistory(hist.history || []);
      setWorkers(wrk.workers || []);
      setAttendanceList(att.attendance || []);
      setReportData(rep);
    } catch (err) {
      notify('error', err.message || 'Failed to load shop data');
    }
  }, [selectedShopId, shops, attMonth, reportPeriod, notify]);

  useEffect(() => {
    loadShopsAndOverview();
  }, [loadShopsAndOverview]);

  useEffect(() => {
    if (selectedShopId || shops.length) {
      loadShopDetails();
    }
  }, [selectedShopId, shops.length, attMonth, reportPeriod, loadShopDetails]);

  const handleAddProduct = async (e) => {
    e.preventDefault();
    if (!currentShop) return;
    try {
      const res = await apiRequest(`/api/inventory/shop/${currentShop._id}`, {
        method: 'POST',
        body: {
          productName: prodForm.productName,
          sellingPrice: Number(prodForm.sellingPrice) || 0,
          buyingPrice: Number(prodForm.buyingPrice) || 0,
          expiryDate: prodForm.expiryDate || undefined,
          manufacturingDate: prodForm.manufacturingDate || undefined,
          size: prodForm.size || undefined,
          color: prodForm.color || undefined,
          brandName: prodForm.brandName || undefined,
          barcode: prodForm.barcode || undefined,
          quantity: Number(prodForm.quantity) || 0,
          lowStockThreshold: Number(prodForm.lowStockThreshold) || 5,
          customAttributes: prodForm.customAttributes,
        },
      });
      notify('success', res.message);
      setProdForm({
        productName: '',
        sellingPrice: '',
        buyingPrice: '',
        expiryDate: '',
        manufacturingDate: '',
        size: '',
        color: '',
        brandName: '',
        barcode: '',
        quantity: 10,
        lowStockThreshold: 5,
        customAttributes: {},
      });
      await loadShopDetails();
      await loadShopsAndOverview();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleStockAdjust = async (productId, action, qty = 1) => {
    if (!currentShop) return;
    try {
      const res = await apiRequest(`/api/inventory/shop/${currentShop._id}/products/${productId}/stock`, {
        method: 'POST',
        body: { action, quantity: qty, reason: `Owner ${action}` },
      });
      notify('success', res.message);
      await loadShopDetails();
      await loadShopsAndOverview();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const showQrForProduct = async (prod) => {
    const dataUrl = await QRCodeLib.toDataURL(prod.qrData || prod.barcode);
    setQrModal({ productName: prod.productName, barcode: prod.barcode, dataUrl });
  };

  const handleScanDetected = async (code) => {
    if (!currentShop) return;
    try {
      const res = await apiRequest(`/api/inventory/shop/${currentShop._id}/scan/${encodeURIComponent(code)}`);
      setQrModal({
        productName: res.product.productName,
        barcode: res.product.barcode,
        dataUrl: res.qrImageDataUrl,
        stock: res.product.quantity,
      });
      notify('success', `Scanned: ${res.product.productName} (${res.product.quantity} in stock)`);
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleAddSubshop = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/api/shops', {
        method: 'POST',
        body: {
          name: newShopName,
          shopType: newShopType,
          fieldConfig: {
            productName: true,
            sellingPrice: true,
            buyingPrice: true,
            brandName: true,
            size: true,
            color: true,
            expiryDate: true,
            manufacturingDate: true,
          },
          managerVisibleFields: {
            productName: true,
            sellingPrice: true,
            buyingPrice: false,
            brandName: true,
            size: true,
            color: true,
          },
        },
      });
      notify('success', res.message);
      setNewShopName('');
      await loadShopsAndOverview();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleCreateManager = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest(`/api/shops/${mgrModalShopId}/managers`, {
        method: 'POST',
        body: {
          name: mgrForm.name,
          loginId: mgrForm.loginId,
          password: mgrForm.password,
          monthlyFee: Number(mgrForm.monthlyFee) || 0,
        },
      });
      notify('success', res.message);
      setMgrModalShopId('');
      setMgrForm({ name: '', loginId: '', password: '', monthlyFee: 12000 });
      await loadShopsAndOverview();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handleAddWorker = async (e) => {
    e.preventDefault();
    if (!currentShop) return;
    try {
      const res = await apiRequest(`/api/workforce/shop/${currentShop._id}/workers`, {
        method: 'POST',
        body: {
          name: workerForm.name,
          phone: workerForm.phone,
          roleTitle: workerForm.roleTitle,
          dailyWage: Number(workerForm.dailyWage) || 0,
        },
      });
      notify('success', res.message);
      setWorkerForm({ name: '', phone: '', roleTitle: 'Sales Staff', dailyWage: 500 });
      await loadShopDetails();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const handlePaySubscription = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/api/billing/pay', {
        method: 'POST',
        body: { plan: selectedPlan, method: 'online' },
      });
      notify('success', res.message);
      setPayModalOpen(false);
      await refreshMe();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const exportReportCsv = () => {
    if (!reportData) return;
    const f = reportData.financials;
    const rows = [
      ['Metric', 'Value'],
      ['Shop', currentShop?.name || ''],
      ['Period', reportPeriod],
      ['Total Bills', f.billCount],
      ['Total Sales (INR)', f.totalSales],
      ['Cash Sales (INR)', f.cashSales],
      ['Online Sales (INR)', f.onlineSales],
      ['Total COGS (INR)', f.totalCOGS],
      ['Gross Profit (INR)', f.grossProfit],
      ['Damaged Stock Loss (INR)', f.damagedLoss],
      ['Worker Wages (INR)', f.workerWages],
      ['Manager Fee Expense (INR)', f.managerFeeExpense],
      ['Net Profit (INR)', f.netProfit],
      ['Net Loss (INR)', f.netLoss],
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(currentShop?.name || 'shop').replace(/\s+/g, '_')}_${reportPeriod}_report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const fc = currentShop?.fieldConfig || {};

  return (
    <Layout navItems={NAV_ITEMS} activeTab={tab} onTabChange={setTab}>
      <div className="space-y-6">
        {user?.subscription?.status !== 'paid' && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-amber-900">
              <CreditCard className="w-5 h-5 text-amber-700 shrink-0" />
              <span>
                <strong>Subscription Payment Pending:</strong> Activate your SmartStock plan so your account remains active with the platform admin.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPayModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-semibold"
            >
              Pay Subscription Now
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Business Owner Dashboard</h1>
            <p className="text-sm text-slate-600">Real-time control across all your shops, inventory, staff attendance, and daily profit/loss.</p>
          </div>

          {shops.length > 0 && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-slate-600">Active Shop:</label>
              <select
                value={selectedShopId}
                onChange={(e) => setSelectedShopId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold"
              >
                {shops.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.shopType})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="text-xs font-semibold text-slate-500">Today&apos;s Total Sales</div>
                <div className="text-3xl font-extrabold mt-1 text-sky-700">₹{(overview.totals.dailySales || 0).toLocaleString()}</div>
                <div className="text-xs text-slate-500 mt-1">Across {shops.length} shop(s)</div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="text-xs font-semibold text-slate-500">Today&apos;s Net Profit</div>
                <div className="text-3xl font-extrabold mt-1 text-emerald-700">₹{(overview.totals.dailyProfit || 0).toLocaleString()}</div>
                <div className="text-xs text-slate-500 mt-1">After COGS & today&apos;s worker wages</div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="text-xs font-semibold text-slate-500">Today&apos;s Loss</div>
                <div className="text-3xl font-extrabold mt-1 text-red-600">₹{(overview.totals.dailyLoss || 0).toLocaleString()}</div>
                <div className="text-xs text-slate-500 mt-1">Dynamic shop deficit</div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <div className="text-xs font-semibold text-slate-500">Low / Out-of-Stock Alerts</div>
                <div className={`text-3xl font-extrabold mt-1 ${(overview.totals.lowStockCount || 0) > 0 ? 'text-amber-600' : 'text-emerald-700'}`}>
                  {overview.totals.lowStockCount || 0}
                </div>
                <div className="text-xs text-slate-500 mt-1">{overview.totals.totalProducts || 0} total SKUs</div>
              </div>
            </div>

            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h2 className="text-lg font-bold">Per-Shop Dynamic Daily Performance</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {overview.perShop.map((s) => (
                  <div key={s.shopId} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-bold text-slate-900">{s.shopName}</div>
                        <div className="text-xs text-slate-500">{s.shopType}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => { setSelectedShopId(s.shopId); setTab('inventory'); }}
                        className="text-xs font-semibold text-sky-700 hover:underline"
                      >
                        Manage Shop
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs pt-2">
                      <div className="p-2 rounded-lg bg-white border border-slate-200">
                        <div className="text-slate-500">Daily Sale</div>
                        <div className="font-bold text-sky-700">₹{s.dailySales}</div>
                      </div>
                      <div className="p-2 rounded-lg bg-white border border-slate-200">
                        <div className="text-slate-500">Profit / Loss</div>
                        <div className={`font-bold ${s.dailyLoss > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                          {s.dailyLoss > 0 ? `-₹${s.dailyLoss}` : `+₹${s.dailyProfit}`}
                        </div>
                      </div>
                      <div className="p-2 rounded-lg bg-white border border-slate-200">
                        <div className="text-slate-500">Workers Present</div>
                        <div className="font-bold text-slate-900">{s.presentWorkersToday} (₹{s.dailyWages})</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'shops' && (
          <div className="space-y-6">
            <form onSubmit={handleAddSubshop} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h2 className="text-lg font-bold">Add Unlimited Subshop</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={newShopName}
                  onChange={(e) => setNewShopName(e.target.value)}
                  placeholder="New Subshop Name"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <input
                  type="text"
                  required
                  value={newShopType}
                  onChange={(e) => setNewShopType(e.target.value)}
                  placeholder="Shop Type (Shoes, Clothing, College...)"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
                >
                  <Plus className="w-4 h-4" /> Create Subshop
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {shops.map((s) => (
                <div key={s._id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-lg text-slate-900">{s.name}</h3>
                      <p className="text-xs text-slate-500">{s.shopType} · {s.productCount} products · {s.workerCount} workers</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMgrModalShopId(s._id)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      + Create Manager ID
                    </button>
                  </div>

                  <div className="border-t border-slate-100 pt-3 space-y-2">
                    <div className="text-xs font-semibold text-slate-600">Assigned Managers:</div>
                    {(s.managers || []).map((m) => (
                      <div key={m.id} className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                        <div>
                          <span className="font-bold">{m.name}</span> · ID: <code className="bg-slate-200 px-1 rounded">{m.loginId}</code>
                        </div>
                        <span className="font-semibold text-slate-700">Fee: ₹{m.monthlyFee}/mo</span>
                      </div>
                    ))}
                    {(!s.managers || s.managers.length === 0) && (
                      <p className="text-xs text-slate-500">No manager assigned yet.</p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {mgrModalShopId && (
              <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
                <form onSubmit={handleCreateManager} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
                  <div className="flex justify-between items-center">
                    <h3 className="font-bold text-lg">Create Manager Login Credentials</h3>
                    <button type="button" onClick={() => setMgrModalShopId('')}><X className="w-5 h-5" /></button>
                  </div>
                  <input
                    type="text"
                    required
                    value={mgrForm.name}
                    onChange={(e) => setMgrForm({ ...mgrForm, name: e.target.value })}
                    placeholder="Manager Full Name"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={mgrForm.loginId}
                    onChange={(e) => setMgrForm({ ...mgrForm, loginId: e.target.value })}
                    placeholder="Unique Manager Login ID (e.g. mgr_branch2)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={mgrForm.password}
                    onChange={(e) => setMgrForm({ ...mgrForm, password: e.target.value })}
                    placeholder="Password (min 8 chars)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <input
                    type="number"
                    min={0}
                    value={mgrForm.monthlyFee}
                    onChange={(e) => setMgrForm({ ...mgrForm, monthlyFee: e.target.value })}
                    placeholder="Monthly Manager Fee (INR)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-semibold text-sm">
                    Create Manager Account
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {tab === 'inventory' && currentShop && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-xs text-slate-500 font-semibold">Total Products</div>
                <div className="text-2xl font-extrabold mt-1">{invData.summary?.totalItems || 0}</div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-xs text-slate-500 font-semibold">Available Stock Items</div>
                <div className="text-2xl font-extrabold mt-1 text-emerald-700">{invData.summary?.availableStock || 0}</div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-xs text-slate-500 font-semibold">Low Stock Items</div>
                <div className="text-2xl font-extrabold mt-1 text-amber-600">{invData.summary?.lowStockCount || 0}</div>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 p-4">
                <div className="text-xs text-slate-500 font-semibold">Out of Stock</div>
                <div className="text-2xl font-extrabold mt-1 text-red-600">{invData.summary?.outOfStockCount || 0}</div>
              </div>
            </div>

            {invData.lowStockAlerts?.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2 text-sm text-amber-900">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <span>
                  <strong>Low Stock Alert:</strong> {invData.lowStockAlerts.map((a) => `${a.productName} (${a.quantity})`).join(', ')}
                </span>
              </div>
            )}

            <form onSubmit={handleAddProduct} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">Add Inventory to {currentShop.name}</h2>
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                >
                  <QrCode className="w-4 h-4" /> Scan QR / Barcode
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={prodForm.productName}
                  onChange={(e) => setProdForm({ ...prodForm, productName: e.target.value })}
                  placeholder="Product Name *"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <input
                  type="number"
                  required
                  min={0}
                  step="0.01"
                  value={prodForm.sellingPrice}
                  onChange={(e) => setProdForm({ ...prodForm, sellingPrice: e.target.value })}
                  placeholder="Selling / Retail Price (₹) *"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                {fc.buyingPrice !== false && (
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={prodForm.buyingPrice}
                    onChange={(e) => setProdForm({ ...prodForm, buyingPrice: e.target.value })}
                    placeholder="Buying / Cost Price (₹)"
                    className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                )}
                <input
                  type="number"
                  required
                  min={0}
                  value={prodForm.quantity}
                  onChange={(e) => setProdForm({ ...prodForm, quantity: e.target.value })}
                  placeholder="Initial Quantity *"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                {fc.brandName && (
                  <input
                    type="text"
                    value={prodForm.brandName}
                    onChange={(e) => setProdForm({ ...prodForm, brandName: e.target.value })}
                    placeholder="Brand Name"
                    className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                )}
                {fc.size && (
                  <input
                    type="text"
                    value={prodForm.size}
                    onChange={(e) => setProdForm({ ...prodForm, size: e.target.value })}
                    placeholder="Size (e.g. 9 UK, XL)"
                    className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                )}
                {fc.color && (
                  <input
                    type="text"
                    value={prodForm.color}
                    onChange={(e) => setProdForm({ ...prodForm, color: e.target.value })}
                    placeholder="Color"
                    className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                )}
                {fc.manufacturingDate && (
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500">Mfg Date</label>
                    <input
                      type="date"
                      value={prodForm.manufacturingDate}
                      onChange={(e) => setProdForm({ ...prodForm, manufacturingDate: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                )}
                {fc.expiryDate && (
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500">Expiry Date</label>
                    <input
                      type="date"
                      value={prodForm.expiryDate}
                      onChange={(e) => setProdForm({ ...prodForm, expiryDate: e.target.value })}
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                )}
                <input
                  type="text"
                  value={prodForm.barcode}
                  onChange={(e) => setProdForm({ ...prodForm, barcode: e.target.value })}
                  placeholder="Custom Barcode (auto if blank)"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <input
                  type="number"
                  min={0}
                  value={prodForm.lowStockThreshold}
                  onChange={(e) => setProdForm({ ...prodForm, lowStockThreshold: e.target.value })}
                  placeholder="Low Stock Alert Limit"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />

                {(currentShop.customFields || []).map((cf) => (
                  <input
                    key={cf.key}
                    type={cf.type === 'number' ? 'number' : cf.type === 'date' ? 'date' : 'text'}
                    value={prodForm.customAttributes[cf.key] || ''}
                    onChange={(e) =>
                      setProdForm((prev) => ({
                        ...prev,
                        customAttributes: { ...prev.customAttributes, [cf.key]: e.target.value },
                      }))
                    }
                    placeholder={cf.label}
                    className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                ))}
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
              >
                <Plus className="w-4 h-4" /> Add Product & Generate QR
              </button>
            </form>

            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h2 className="text-lg font-bold">Product Catalog & Stock Tracking</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse min-w-[700px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                      <th className="py-2 pr-3">Product</th>
                      <th className="py-2 px-3">Barcode / QR</th>
                      <th className="py-2 px-3">Sell / Buy</th>
                      <th className="py-2 px-3">Stock</th>
                      <th className="py-2 pl-3 text-right">Stock Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(invData.products || []).map((p) => (
                      <tr key={p._id} className="border-b border-slate-100">
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold">{p.productName}</div>
                          <div className="text-xs text-slate-500">
                            {[p.brandName, p.size, p.color].filter(Boolean).join(' · ')}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick={() => showQrForProduct(p)}
                            className="inline-flex items-center gap-1 text-xs font-mono text-sky-700 hover:underline"
                          >
                            <QrCode className="w-3.5 h-3.5" /> {p.barcode}
                          </button>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-bold">₹{p.sellingPrice}</span>
                          <span className="text-xs text-slate-500"> / ₹{p.buyingPrice}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-bold ${p.stockStatus === 'out_of_stock'
                                ? 'bg-red-100 text-red-800'
                                : p.stockStatus === 'low_stock'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                          >
                            {p.quantity}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <div className="inline-flex gap-1.5">
                            <button type="button" onClick={() => handleStockAdjust(p._id, 'add', 1)} className="px-2 py-1 rounded bg-emerald-100 text-emerald-800 text-xs font-semibold">+1</button>
                            <button type="button" onClick={() => handleStockAdjust(p._id, 'issue', 1)} className="px-2 py-1 rounded bg-sky-100 text-sky-800 text-xs font-semibold">Issue</button>
                            <button type="button" onClick={() => handleStockAdjust(p._id, 'return', 1)} className="px-2 py-1 rounded bg-indigo-100 text-indigo-800 text-xs font-semibold">Return</button>
                            <button type="button" onClick={() => handleStockAdjust(p._id, 'damaged', 1)} className="px-2 py-1 rounded bg-red-100 text-red-800 text-xs font-semibold">Damaged</button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-lg font-bold">Usage History (Issued, Returned & Sold)</h2>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {history.map((h) => (
                  <div key={h._id} className="flex flex-wrap justify-between gap-2 text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span>
                      <strong>{h.productName}</strong> ({h.action.toUpperCase()} {h.quantityDelta > 0 ? `+${h.quantityDelta}` : h.quantityDelta}) · By {h.performedByName} ({h.performedByRole})
                    </span>
                    <span className="text-slate-500">{new Date(h.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'workforce' && currentShop && (
          <div className="space-y-6">
            <form onSubmit={handleAddWorker} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h2 className="text-lg font-bold">Add Worker (Kamagar) to {currentShop.name}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={workerForm.name}
                  onChange={(e) => setWorkerForm({ ...workerForm, name: e.target.value })}
                  placeholder="Worker Name *"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <input
                  type="tel"
                  value={workerForm.phone}
                  onChange={(e) => setWorkerForm({ ...workerForm, phone: e.target.value })}
                  placeholder="Phone"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <input
                  type="text"
                  value={workerForm.roleTitle}
                  onChange={(e) => setWorkerForm({ ...workerForm, roleTitle: e.target.value })}
                  placeholder="Role (e.g. Helper, Cashier)"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
                <input
                  type="number"
                  required
                  min={0}
                  value={workerForm.dailyWage}
                  onChange={(e) => setWorkerForm({ ...workerForm, dailyWage: e.target.value })}
                  placeholder="Daily Wage (₹) *"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-sky-600 text-white text-sm font-semibold">
                Add Worker & Set Wage
              </button>
            </form>

            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">Dynamic Salary Based on Attendance</h2>
                <input
                  type="month"
                  value={attMonth}
                  onChange={(e) => setAttMonth(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                      <th className="py-2 pr-3">Worker</th>
                      <th className="py-2 px-3">Daily Wage</th>
                      <th className="py-2 px-3">Present / Half / Absent</th>
                      <th className="py-2 px-3">Overtime</th>
                      <th className="py-2 pl-3 text-right">Dynamic Salary Earned</th>
                    </tr>
                  </thead>
                  <tbody>
                    {workers.map((w) => (
                      <tr key={w._id} className="border-b border-slate-100">
                        <td className="py-2.5 pr-3">
                          <div className="font-bold">{w.name}</div>
                          <div className="text-xs text-slate-500">{w.roleTitle}</div>
                        </td>
                        <td className="py-2.5 px-3">₹{w.dailyWage}/day</td>
                        <td className="py-2.5 px-3 text-xs font-semibold">
                          <span className="text-emerald-700">{w.presentDays}P</span> ·{' '}
                          <span className="text-amber-700">{w.halfDays}H</span> ·{' '}
                          <span className="text-red-600">{w.absentDays}A</span>
                        </td>
                        <td className="py-2.5 px-3">{w.overtimeHours} hrs</td>
                        <td className="py-2.5 pl-3 text-right font-extrabold text-emerald-700">₹{w.earnedSalary}</td>
                      </tr>
                    ))}
                    {workers.length === 0 && (
                      <tr><td colSpan={5} className="py-5 text-center text-slate-500">No workers added for this shop yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-lg font-bold">Daily Attendance Feed (Marked by Manager)</h2>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {attendanceList.map((a) => (
                  <div key={a._id} className="flex flex-wrap justify-between gap-2 text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span>
                      <strong>{a.date}</strong> · {a.workerId?.name} — <span className="uppercase font-bold">{a.status}</span> (Marked by {a.markedByName})
                    </span>
                    <span className="font-bold text-emerald-700">Earned: ₹{a.earnedWage}</span>
                  </div>
                ))}
                {attendanceList.length === 0 && <p className="text-xs text-slate-500">No attendance logged for {attMonth}.</p>}
              </div>
            </section>
          </div>
        )}

        {tab === 'reports' && currentShop && reportData && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  {['daily', 'weekly', 'monthly'].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setReportPeriod(p)}
                      className={`px-4 py-2 rounded-xl text-sm font-semibold capitalize ${reportPeriod === p ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700'
                        }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={exportReportCsv}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                >
                  <Download className="w-4 h-4" /> Export CSV
                </button>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">Total Sales ({reportData.financials.billCount} bills)</div>
                  <div className="text-xl font-extrabold text-sky-700 mt-1">₹{reportData.financials.totalSales}</div>
                  <div className="text-[11px] text-slate-500">Cash: ₹{reportData.financials.cashSales} · Online: ₹{reportData.financials.onlineSales}</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">Gross Profit (after COGS)</div>
                  <div className="text-xl font-extrabold text-slate-900 mt-1">₹{reportData.financials.grossProfit}</div>
                  <div className="text-[11px] text-slate-500">COGS: ₹{reportData.financials.totalCOGS}</div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">Staff Wages & Losses</div>
                  <div className="text-xl font-extrabold text-amber-700 mt-1">
                    ₹{(reportData.financials.workerWages + reportData.financials.managerFeeExpense + reportData.financials.damagedLoss).toFixed(2)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Workers: ₹{reportData.financials.workerWages} · Mgr: ₹{reportData.financials.managerFeeExpense}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">Net Profit / Loss</div>
                  <div className={`text-xl font-extrabold mt-1 ${reportData.financials.netLoss > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
                    {reportData.financials.netLoss > 0
                      ? `-₹${reportData.financials.netLoss} (Loss)`
                      : `+₹${reportData.financials.netProfit} (Profit)`}
                  </div>
                </div>
              </div>
            </div>

            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-lg font-bold">Customer Bills Received from Subshop Manager</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                      <th className="py-2 pr-3">Bill No</th>
                      <th className="py-2 px-3">Customer</th>
                      <th className="py-2 px-3">Mode</th>
                      <th className="py-2 px-3">Total</th>
                      <th className="py-2 px-3">Profit</th>
                      <th className="py-2 pl-3">By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(reportData.bills || []).map((b) => (
                      <tr key={b._id} className="border-b border-slate-100">
                        <td className="py-2 pr-3 font-mono font-semibold">{b.billNumber}</td>
                        <td className="py-2 px-3">{b.customerName}</td>
                        <td className="py-2 px-3 uppercase text-xs font-bold">{b.paymentMode}</td>
                        <td className="py-2 px-3 font-bold">₹{b.totalAmount}</td>
                        <td className="py-2 px-3 text-emerald-700 font-semibold">₹{b.profit}</td>
                        <td className="py-2 pl-3 text-xs text-slate-500">{b.createdByName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === 'security' && <SecuritySettingsPanel />}

        {qrModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-xs w-full p-5 text-center space-y-3 shadow-xl">
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-slate-900 truncate">{qrModal.productName}</h3>
                <button type="button" onClick={() => setQrModal(null)}><X className="w-5 h-5" /></button>
              </div>
              <img src={qrModal.dataUrl} alt={`QR code for ${qrModal.productName}`} className="w-44 h-44 mx-auto border rounded-xl p-2" />
              <div className="font-mono text-xs text-slate-700">{qrModal.barcode}</div>
              {qrModal.stock !== undefined && (
                <div className="text-xs font-bold text-emerald-700">Available Stock: {qrModal.stock}</div>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="w-full py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
              >
                Print Label
              </button>
            </div>
          </div>
        )}

        {payModalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
            <form onSubmit={handlePaySubscription} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-lg">Activate SmartStock Subscription</h3>
                <button type="button" onClick={() => setPayModalOpen(false)}><X className="w-5 h-5" /></button>
              </div>
              <div className="space-y-2">
                {[
                  { id: 'starter', label: 'Starter Plan (Up to 3 Shops)', price: '₹999 / month' },
                  { id: 'growth', label: 'Growth Plan (Up to 15 Shops)', price: '₹2,499 / month' },
                  { id: 'enterprise', label: 'Enterprise Plan (Unlimited Shops)', price: '₹4,999 / month' },
                ].map((p) => (
                  <label key={p.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-200 cursor-pointer">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <input
                        type="radio"
                        name="plan"
                        value={p.id}
                        checked={selectedPlan === p.id}
                        onChange={() => setSelectedPlan(p.id)}
                      />
                      {p.label}
                    </span>
                    <span className="font-bold text-sky-700">{p.price}</span>
                  </label>
                ))}
              </div>
              <button type="submit" className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm">
                Complete Online Payment
              </button>
            </form>
          </div>
        )}

        <QrScannerModal
          isOpen={scannerOpen}
          onClose={() => setScannerOpen(false)}
          onCodeDetected={handleScanDetected}
        />
      </div>
    </Layout>
  );
}
