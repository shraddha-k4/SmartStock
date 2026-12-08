// import { useState, useEffect, useCallback } from 'react';
// import {
//   ShoppingCart,
//   Package,
//   Users,
//   Receipt,
//   Shield,
//   QrCode,
//   Plus,
//   Minus,
//   Trash2,
//   AlertTriangle,
// } from 'lucide-react';
// import Layout from '../components/Layout';
// import QrScannerModal from '../components/QrScannerModal';
// import SecuritySettingsPanel from '../components/SecuritySettingsPanel';
// import { useAuth } from '../context/AuthContext';
// import { usePageMeta } from '../hooks/usePageMeta';
// import { apiRequest } from '../lib/api';

// const NAV_ITEMS = [
//   { id: 'pos', label: 'POS Billing', icon: ShoppingCart },
//   { id: 'inventory', label: 'Shop Stock', icon: Package },
//   { id: 'attendance', label: 'Worker Attendance', icon: Users },
//   { id: 'bills', label: 'Bills History', icon: Receipt },
//   // { id: 'security', label: 'Security', icon: Shield },
// ];

// export default function ManagerDashboard() {
//   usePageMeta('Manager POS & Attendance', 'Generate cash/online customer bills, track shop stock, and mark daily worker attendance.');
//   const { user, assignedShop, notify } = useAuth();
//   const [tab, setTab] = useState('pos');
//   const [products, setProducts] = useState([]);
//   const [lowStockAlerts, setLowStockAlerts] = useState([]);
//   const [history, setHistory] = useState([]);
//   const [workers, setWorkers] = useState([]);
//   const [bills, setBills] = useState([]);

//   const [cart, setCart] = useState([]);
//   const [customerName, setCustomerName] = useState('');
//   const [customerPhone, setCustomerPhone] = useState('');
//   const [discount, setDiscount] = useState(0);
//   const [paymentMode, setPaymentMode] = useState('cash');
//   const [paymentReference, setPaymentReference] = useState('');
//   const [lastBill, setLastBill] = useState(null);
//   const [scannerOpen, setScannerOpen] = useState(false);
//   const [search, setSearch] = useState('');

//   // Add product / initial stock form
//   const [prodForm, setProdForm] = useState({
//     productName: '',
//     sellingPrice: '',
//     buyingPrice: '',
//     expiryDate: '',
//     manufacturingDate: '',
//     size: '',
//     color: '',
//     brandName: '',
//     barcode: '',
//     quantity: 10,
//     lowStockThreshold: 5,
//     customAttributes: {},
//   });

//   const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
//   const [attMap, setAttMap] = useState({});

//   const shopId = user?.shopId || assignedShop?._id;
//   const vis = assignedShop?.managerVisibleFields || {};
//   const fc = assignedShop?.fieldConfig || {};

//   const loadShopData = useCallback(async () => {
//     if (!shopId) return;
//     try {
//       const [inv, wrk, bls, hist] = await Promise.all([
//         apiRequest(`/api/inventory/shop/${shopId}`),
//         apiRequest(`/api/workforce/shop/${shopId}/workers`),
//         apiRequest(`/api/pos/shop/${shopId}/bills`),
//         apiRequest(`/api/inventory/shop/${shopId}/history`),
//       ]);
//       setProducts(inv.products || []);
//       setLowStockAlerts(inv.lowStockAlerts || []);
//       setWorkers(wrk.workers || []);
//       setBills(bls.bills || []);
//       setHistory(hist.history || []);

//       const attRes = await apiRequest(`/api/workforce/shop/${shopId}/attendance?date=${attDate}`);
//       const initial = {};
//       for (const w of wrk.workers || []) {
//         const found = (attRes.attendance || []).find((a) => a.worker?._id === w._id);
//         initial[w._id] = {
//           status: found?.status || 'present',
//           overtimeHours: found?.overtimeHours || 0,
//         };
//       }
//       setAttMap(initial);
//     } catch (err) {
//       notify('error', err.message || 'Failed to load shop data');
//     }
//   }, [shopId, attDate, notify]);

//   useEffect(() => {
//     loadShopData();
//   }, [loadShopData]);

//   const addToCart = (prod) => {
//     if (prod.quantity <= 0) {
//       notify('error', `${prod.productName || 'Item'} is out of stock`);
//       return;
//     }
//     setCart((prev) => {
//       const idx = prev.findIndex((i) => i.productId === prod._id);
//       if (idx >= 0) {
//         if (prev[idx].quantity >= prod.quantity) {
//           notify('error', `Only ${prod.quantity} units available in stock`);
//           return prev;
//         }
//         return prev.map((item, k) => (k === idx ? { ...item, quantity: item.quantity + 1 } : item));
//       }
//       return [
//         ...prev,
//         {
//           productId: prod._id,
//           productName: prod.productName || prod.barcode,
//           unitSellingPrice: prod.sellingPrice ?? 0,
//           maxStock: prod.quantity,
//           quantity: 1,
//         },
//       ];
//     });
//   };

//   const handleScanDetected = async (code) => {
//     try {
//       const res = await apiRequest(`/api/inventory/shop/${shopId}/scan/${encodeURIComponent(code)}`);
//       addToCart(res.product);
//       notify('success', `Scanned & added: ${res.product.productName || res.product.barcode}`);
//     } catch (err) {
//       notify('error', err.message || 'Scanned barcode not found in your shop');
//     }
//   };

//   const subtotal = cart.reduce((s, item) => s + item.unitSellingPrice * item.quantity, 0);
//   const netTotal = Math.max(0, subtotal - (Number(discount) || 0));

//   const generateBill = async (e) => {
//     e.preventDefault();
//     if (cart.length === 0) {
//       notify('error', 'Add at least one item to generate a bill');
//       return;
//     }
//     try {
//       const res = await apiRequest(`/api/pos/shop/${shopId}/bills`, {
//         method: 'POST',
//         body: {
//           customerName,
//           customerPhone,
//           discount: Number(discount) || 0,
//           paymentMode,
//           paymentReference: paymentMode === 'online' ? paymentReference : undefined,
//           items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
//         },
//       });
//       setLastBill(res.bill);
//       setCart([]);
//       setCustomerName('');
//       setCustomerPhone('');
//       setDiscount(0);
//       setPaymentReference('');
//       notify('success', res.message);
//       if (res.lowStockAlerts?.length) {
//         notify('error', `Low stock alert triggered for ${res.lowStockAlerts.length} item(s)!`);
//       }
//       await loadShopData();
//     } catch (err) {
//       notify('error', err.message);
//     }
//   };

//   const adjustStock = async (productId, action) => {
//     try {
//       const res = await apiRequest(`/api/inventory/shop/${shopId}/products/${productId}/stock`, {
//         method: 'POST',
//         body: { action, quantity: 1, reason: `Manager ${action}` },
//       });
//       notify('success', res.message);
//       await loadShopData();
//     } catch (err) {
//       notify('error', err.message);
//     }
//   };

//   // Manager can add a new product and its opening stock to the assigned shop.
//   const handleAddProduct = async (e) => {
//     e.preventDefault();
//     if (!shopId) {
//       notify('error', 'No shop is assigned to this manager.');
//       return;
//     }

//     try {
//       const res = await apiRequest(`/api/inventory/shop/${shopId}`, {
//         method: 'POST',
//         body: {
//           productName: prodForm.productName.trim(),
//           sellingPrice: Number(prodForm.sellingPrice) || 0,
//           ...(vis.buyingPrice === false
//             ? {}
//             : { buyingPrice: Number(prodForm.buyingPrice) || 0 }),
//           expiryDate: prodForm.expiryDate || undefined,
//           manufacturingDate: prodForm.manufacturingDate || undefined,
//           size: prodForm.size || undefined,
//           color: prodForm.color || undefined,
//           brandName: prodForm.brandName || undefined,
//           barcode: prodForm.barcode || undefined,
//           quantity: Number(prodForm.quantity) || 0,
//           lowStockThreshold: Number(prodForm.lowStockThreshold) || 5,
//           customAttributes: prodForm.customAttributes,
//         },
//       });

//       notify('success', res.message || 'Product added successfully.');
//       setProdForm({
//         productName: '',
//         sellingPrice: '',
//         buyingPrice: '',
//         expiryDate: '',
//         manufacturingDate: '',
//         size: '',
//         color: '',
//         brandName: '',
//         barcode: '',
//         quantity: 10,
//         lowStockThreshold: 5,
//         customAttributes: {},
//       });
//       await loadShopData();
//     } catch (err) {
//       notify('error', err.message || 'Failed to add product.');
//     }
//   };

//   const submitAttendance = async (e) => {
//     e.preventDefault();
//     if (workers.length === 0) {
//       notify('error', 'No workers assigned to this shop yet.');
//       return;
//     }
//     try {
//       const records = workers.map((w) => ({
//         workerId: w._id,
//         status: attMap[w._id]?.status || 'present',
//         overtimeHours: Number(attMap[w._id]?.overtimeHours) || 0,
//       }));
//       const res = await apiRequest(`/api/workforce/shop/${shopId}/attendance`, {
//         method: 'POST',
//         body: { date: attDate, records },
//       });
//       notify('success', res.message);
//       await loadShopData();
//     } catch (err) {
//       notify('error', err.message);
//     }
//   };

//   const filteredProducts = products.filter(
//     (p) =>
//       (p.productName || '').toLowerCase().includes(search.toLowerCase()) ||
//       (p.barcode || '').toLowerCase().includes(search.toLowerCase())
//   );

//   return (
//     <Layout navItems={NAV_ITEMS} activeTab={tab} onTabChange={setTab}>
//       <div className="space-y-6">
//         <div className="flex flex-wrap items-center justify-between gap-3">
//           <div>
//             <h1 className="text-2xl font-bold text-slate-900">
//               {assignedShop?.name || 'Subshop'} — Manager Portal
//             </h1>
//             <p className="text-sm text-slate-600">
//               {assignedShop?.shopType} · Customer billing, stock issue/return, and worker attendance.
//             </p>
//           </div>
//           <button
//             type="button"
//             onClick={() => setScannerOpen(true)}
//             className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold shadow-xs"
//           >
//             <QrCode className="w-4 h-4" />
//             <span>Scan QR / Barcode</span>
//           </button>
//         </div>

//         {lowStockAlerts.length > 0 && (
//           <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2.5 text-sm text-amber-900">
//             <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
//             <span>
//               <strong>Low Stock Notice:</strong> {lowStockAlerts.map((a) => `${a.productName} (${a.quantity} left)`).join(', ')}
//             </span>
//           </div>
//         )}

//         {tab === 'pos' && (
//           <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
//             <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
//               <div className="flex flex-wrap items-center justify-between gap-2">
//                 <h2 className="text-lg font-bold">Select Products for Customer Bill</h2>
//                 <input
//                   type="search"
//                   value={search}
//                   onChange={(e) => setSearch(e.target.value)}
//                   placeholder="Search product or barcode..."
//                   className="w-full sm:w-60 px-3 py-2 rounded-xl border border-slate-300 text-sm"
//                 />
//               </div>

//               <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
//                 {filteredProducts.map((p) => (
//                   <button
//                     key={p._id}
//                     type="button"
//                     disabled={p.quantity <= 0}
//                     onClick={() => addToCart(p)}
//                     className="p-4 rounded-xl border border-slate-200 hover:border-sky-400 text-left transition disabled:opacity-50 bg-slate-50/50"
//                   >
//                     <div className="flex justify-between items-start gap-2">
//                       <div className="font-bold text-slate-900">{p.productName || p.barcode}</div>
//                       {vis.sellingPrice !== false && (
//                         <div className="font-extrabold text-sky-700">₹{p.sellingPrice}</div>
//                       )}
//                     </div>
//                     <div className="text-xs text-slate-500 mt-1 flex flex-wrap gap-2">
//                       <span>Code: {p.barcode}</span>
//                       {vis.brandName && p.brandName && <span>· {p.brandName}</span>}
//                       {vis.size && p.size && <span>· Size: {p.size}</span>}
//                       {vis.color && p.color && <span>· {p.color}</span>}
//                     </div>
//                     <div className="text-xs font-semibold mt-2 text-emerald-700">
//                       Stock: {p.quantity}
//                     </div>
//                   </button>
//                 ))}
//                 {filteredProducts.length === 0 && (
//                   <p className="text-sm text-slate-500 col-span-full py-4">No products available in this shop yet.</p>
//                 )}
//               </div>
//             </div>

//             <form onSubmit={generateBill} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 h-fit">
//               <h2 className="text-lg font-bold">Customer Bill / Invoice</h2>

//               <div className="space-y-2 max-h-60 overflow-y-auto">
//                 {cart.map((item) => (
//                   <div key={item.productId} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm">
//                     <div className="min-w-0">
//                       <div className="font-semibold truncate">{item.productName}</div>
//                       <div className="text-xs text-slate-500">₹{item.unitSellingPrice} each</div>
//                     </div>
//                     <div className="flex items-center gap-1.5 shrink-0">
//                       <button
//                         type="button"
//                         onClick={() =>
//                           setCart((prev) =>
//                             prev
//                               .map((c) => (c.productId === item.productId ? { ...c, quantity: c.quantity - 1 } : c))
//                               .filter((c) => c.quantity > 0)
//                           )
//                         }
//                         className="p-1 rounded bg-white border border-slate-300"
//                         aria-label="Decrease quantity"
//                       >
//                         <Minus className="w-3.5 h-3.5" />
//                       </button>
//                       <span className="w-6 text-center font-bold">{item.quantity}</span>
//                       <button
//                         type="button"
//                         onClick={() =>
//                           setCart((prev) =>
//                             prev.map((c) =>
//                               c.productId === item.productId && c.quantity < c.maxStock
//                                 ? { ...c, quantity: c.quantity + 1 }
//                                 : c
//                             )
//                           )
//                         }
//                         className="p-1 rounded bg-white border border-slate-300"
//                         aria-label="Increase quantity"
//                       >
//                         <Plus className="w-3.5 h-3.5" />
//                       </button>
//                       <button
//                         type="button"
//                         onClick={() => setCart((prev) => prev.filter((c) => c.productId !== item.productId))}
//                         className="p-1 text-red-600"
//                         aria-label="Remove item"
//                       >
//                         <Trash2 className="w-3.5 h-3.5" />
//                       </button>
//                     </div>
//                   </div>
//                 ))}
//                 {cart.length === 0 && <p className="text-xs text-slate-500">Click products or scan QR to add items.</p>}
//               </div>

//               <div className="space-y-2.5 pt-2 border-t border-slate-200">
//                 <input
//                   type="text"
//                   value={customerName}
//                   onChange={(e) => setCustomerName(e.target.value)}
//                   placeholder="Customer Name (optional)"
//                   className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
//                 />
//                 <input
//                   type="tel"
//                   value={customerPhone}
//                   onChange={(e) => setCustomerPhone(e.target.value)}
//                   placeholder="Customer Phone (optional)"
//                   className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
//                 />
//                 <div className="flex items-center justify-between text-sm">
//                   <span>Discount (₹)</span>
//                   <input
//                     type="number"
//                     min={0}
//                     value={discount}
//                     onChange={(e) => setDiscount(e.target.value)}
//                     className="w-24 px-2.5 py-1 rounded-lg border border-slate-300 text-right"
//                   />
//                 </div>

//                 <div>
//                   <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Mode</label>
//                   <div className="grid grid-cols-2 gap-2">
//                     {['cash', 'online'].map((m) => (
//                       <button
//                         key={m}
//                         type="button"
//                         onClick={() => setPaymentMode(m)}
//                         className={`py-2 rounded-lg border text-sm font-semibold capitalize ${paymentMode === m
//                           ? 'bg-emerald-600 text-white border-emerald-600'
//                           : 'bg-white border-slate-300 text-slate-700'
//                           }`}
//                       >
//                         {m}
//                       </button>
//                     ))}
//                   </div>
//                 </div>

//                 {paymentMode === 'online' && (
//                   <input
//                     type="text"
//                     value={paymentReference}
//                     onChange={(e) => setPaymentReference(e.target.value)}
//                     placeholder="UPI / Online Transaction Ref"
//                     className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
//                   />
//                 )}

//                 <div className="flex justify-between items-center text-lg font-extrabold pt-2">
//                   <span>Total Payable</span>
//                   <span className="text-sky-700">₹{netTotal.toFixed(2)}</span>
//                 </div>

//                 <button
//                   type="submit"
//                   className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm"
//                 >
//                   Generate Bill & Sync to Owner
//                 </button>
//               </div>

//               {lastBill && (
//                 <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1">
//                   <div className="font-bold text-emerald-900">Bill Generated: {lastBill.billNumber}</div>
//                   <div>Amount: ₹{lastBill.totalAmount} ({lastBill.paymentMode.toUpperCase()})</div>
//                   <button
//                     type="button"
//                     onClick={() => window.print()}
//                     className="mt-1 underline font-semibold text-emerald-800"
//                   >
//                     Print Customer Receipt
//                   </button>
//                 </div>
//               )}
//             </form>
//           </div>
//         )}

//         {tab === 'inventory' && (
//           <div className="space-y-6">
//             <form onSubmit={handleAddProduct} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
//               <div>
//                 <h2 className="text-lg font-bold">Add Product & Initial Stock</h2>
//                 <p className="text-xs text-slate-500 mt-1">
//                   Add a new product to {assignedShop?.name || 'your assigned shop'}. The stock will be saved for this shop only.
//                 </p>
//               </div>

//               <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
//                 <input
//                   type="text"
//                   required
//                   value={prodForm.productName}
//                   onChange={(e) => setProdForm({ ...prodForm, productName: e.target.value })}
//                   placeholder="Product Name *"
//                   className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
//                 />
//                 <input
//                   type="number"
//                   required
//                   min="0"
//                   step="0.01"
//                   value={prodForm.sellingPrice}
//                   onChange={(e) => setProdForm({ ...prodForm, sellingPrice: e.target.value })}
//                   placeholder="Selling / Retail Price (₹) *"
//                   className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
//                 />

//                 {vis.buyingPrice !== false && (
//                   <input
//                     type="number"
//                     min="0"
//                     step="0.01"
//                     value={prodForm.buyingPrice}
//                     onChange={(e) => setProdForm({ ...prodForm, buyingPrice: e.target.value })}
//                     placeholder="Buying / Cost Price (₹)"
//                     className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
//                   />
//                 )}

//                 <input
//                   type="number"
//                   required
//                   min="0"
//                   value={prodForm.quantity}
//                   onChange={(e) => setProdForm({ ...prodForm, quantity: e.target.value })}
//                   placeholder="Initial Quantity *"
//                   className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
//                 />

//                 {fc.brandName && vis.brandName !== false && (
//                   <input
//                     type="text"
//                     value={prodForm.brandName}
//                     onChange={(e) => setProdForm({ ...prodForm, brandName: e.target.value })}
//                     placeholder="Brand Name"
//                     className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
//                   />
//                 )}

//                 {fc.size && vis.size !== false && (
//                   <input
//                     type="text"
//                     value={prodForm.size}
//                     onChange={(e) => setProdForm({ ...prodForm, size: e.target.value })}
//                     placeholder="Size (e.g. 9 UK, XL)"
//                     className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
//                   />
//                 )}

//                 {fc.color && vis.color !== false && (
//                   <input
//                     type="text"
//                     value={prodForm.color}
//                     onChange={(e) => setProdForm({ ...prodForm, color: e.target.value })}
//                     placeholder="Color"
//                     className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
//                   />
//                 )}

//                 {fc.manufacturingDate && vis.manufacturingDate !== false && (
//                   <div>
//                     <label className="block text-[10px] font-semibold text-slate-500">Manufacturing Date</label>
//                     <input
//                       type="date"
//                       value={prodForm.manufacturingDate}
//                       onChange={(e) => setProdForm({ ...prodForm, manufacturingDate: e.target.value })}
//                       className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
//                     />
//                   </div>
//                 )}

//                 {fc.expiryDate && vis.expiryDate !== false && (
//                   <div>
//                     <label className="block text-[10px] font-semibold text-slate-500">Expiry Date</label>
//                     <input
//                       type="date"
//                       value={prodForm.expiryDate}
//                       onChange={(e) => setProdForm({ ...prodForm, expiryDate: e.target.value })}
//                       className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
//                     />
//                   </div>
//                 )}

//                 <input
//                   type="text"
//                   value={prodForm.barcode}
//                   onChange={(e) => setProdForm({ ...prodForm, barcode: e.target.value })}
//                   placeholder="Custom Barcode (auto if blank)"
//                   className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
//                 />

//                 <input
//                   type="number"
//                   min="0"
//                   value={prodForm.lowStockThreshold}
//                   onChange={(e) => setProdForm({ ...prodForm, lowStockThreshold: e.target.value })}
//                   placeholder="Low Stock Alert Limit"
//                   className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
//                 />

//                 {(assignedShop?.customFields || []).map((cf) => (
//                   <input
//                     key={cf.key}
//                     type={cf.type === 'number' ? 'number' : cf.type === 'date' ? 'date' : 'text'}
//                     value={prodForm.customAttributes[cf.key] || ''}
//                     onChange={(e) =>
//                       setProdForm((prev) => ({
//                         ...prev,
//                         customAttributes: {
//                           ...prev.customAttributes,
//                           [cf.key]: e.target.value,
//                         },
//                       }))
//                     }
//                     placeholder={cf.label}
//                     className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
//                   />
//                 ))}
//               </div>

//               <button
//                 type="submit"
//                 className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
//               >
//                 <Plus className="w-4 h-4" /> Add Product & Stock
//               </button>
//             </form>

//             <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
//               <h2 className="text-lg font-bold">Assigned Shop Inventory (Owner-Configured Fields)</h2>
//               <div className="overflow-x-auto">
//                 <table className="w-full text-sm text-left border-collapse min-w-[600px]">
//                   <thead>
//                     <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
//                       <th className="py-2 pr-3">Product</th>
//                       <th className="py-2 px-3">Barcode</th>
//                       {vis.sellingPrice !== false && <th className="py-2 px-3">Price</th>}
//                       {vis.brandName && <th className="py-2 px-3">Brand</th>}
//                       {vis.size && <th className="py-2 px-3">Size</th>}
//                       <th className="py-2 px-3">Stock</th>
//                       <th className="py-2 pl-3 text-right">Add / Issue / Return</th>
//                     </tr>
//                   </thead>
//                   <tbody>
//                     {products.map((p) => (
//                       <tr key={p._id} className="border-b border-slate-100">
//                         <td className="py-2.5 pr-3 font-semibold">{p.productName || '—'}</td>
//                         <td className="py-2.5 px-3 font-mono text-xs">{p.barcode}</td>
//                         {vis.sellingPrice !== false && <td className="py-2.5 px-3">₹{p.sellingPrice}</td>}
//                         {vis.brandName && <td className="py-2.5 px-3">{p.brandName || '—'}</td>}
//                         {vis.size && <td className="py-2.5 px-3">{p.size || '—'}</td>}
//                         <td className="py-2.5 px-3 font-bold">{p.quantity}</td>
//                         <td className="py-2.5 pl-3 text-right">
//                           <div className="inline-flex gap-1.5">
//                             <button
//                               type="button"
//                               onClick={() => adjustStock(p._id, 'add')}
//                               className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-900 text-xs font-semibold"
//                             >
//                               Add +1
//                             </button>
//                             <button
//                               type="button"
//                               onClick={() => adjustStock(p._id, 'issue')}
//                               className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-xs font-semibold"
//                             >
//                               Issue -1
//                             </button>
//                             <button
//                               type="button"
//                               onClick={() => adjustStock(p._id, 'return')}
//                               className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 text-xs font-semibold"
//                             >
//                               Return +1
//                             </button>
//                           </div>
//                         </td>
//                       </tr>
//                     ))}
//                   </tbody>
//                 </table>
//               </div>
//             </section>

//             <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
//               <h2 className="text-lg font-bold">Recent Stock Usage History</h2>
//               <div className="space-y-2 max-h-64 overflow-y-auto">
//                 {history.map((h) => (
//                   <div key={h._id} className="flex justify-between text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-200">
//                     <span>
//                       <strong>{h.productName}</strong> — {h.action.toUpperCase()} ({h.quantityDelta > 0 ? `+${h.quantityDelta}` : h.quantityDelta}) · {h.reason}
//                     </span>
//                     <span className="text-slate-500">{new Date(h.createdAt).toLocaleString()}</span>
//                   </div>
//                 ))}
//               </div>
//             </section>
//           </div>
//         )}

//         {tab === 'attendance' && (
//           <form onSubmit={submitAttendance} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
//             <div className="flex flex-wrap items-center justify-between gap-3">
//               <div>
//                 <h2 className="text-lg font-bold">Daily Worker (Kamagar) Attendance</h2>
//                 <p className="text-xs text-slate-600">Marked attendance updates worker salaries dynamically on the Owner dashboard.</p>
//               </div>
//               <input
//                 type="date"
//                 value={attDate}
//                 onChange={(e) => setAttDate(e.target.value)}
//                 className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
//               />
//             </div>

//             <div className="space-y-3">
//               {workers.map((w) => (
//                 <div key={w._id} className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
//                   <div>
//                     <div className="font-bold text-slate-900">{w.name}</div>
//                     <div className="text-xs text-slate-500">{w.roleTitle}</div>
//                   </div>
//                   <div className="flex flex-wrap items-center gap-2">
//                     <select
//                       value={attMap[w._id]?.status || 'present'}
//                       onChange={(e) =>
//                         setAttMap((prev) => ({
//                           ...prev,
//                           [w._id]: { ...(prev[w._id] || {}), status: e.target.value },
//                         }))
//                       }
//                       className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-medium"
//                     >
//                       <option value="present">Present (Full Day)</option>
//                       <option value="half_day">Half Day (50%)</option>
//                       <option value="absent">Absent</option>
//                     </select>
//                     <input
//                       type="number"
//                       min={0}
//                       max={16}
//                       step={0.5}
//                       value={attMap[w._id]?.overtimeHours ?? 0}
//                       onChange={(e) =>
//                         setAttMap((prev) => ({
//                           ...prev,
//                           [w._id]: { ...(prev[w._id] || {}), overtimeHours: e.target.value },
//                         }))
//                       }
//                       placeholder="OT hrs"
//                       aria-label={`Overtime hours for ${w.name}`}
//                       className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm"
//                     />
//                   </div>
//                 </div>
//               ))}
//               {workers.length === 0 && <p className="text-sm text-slate-500">Owner has not added any workers to this shop yet.</p>}
//             </div>

//             {workers.length > 0 && (
//               <button
//                 type="submit"
//                 className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
//               >
//                 Save Daily Attendance
//               </button>
//             )}
//           </form>
//         )}

//         {tab === 'bills' && (
//           <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
//             <h2 className="text-lg font-bold">Generated Customer Bills</h2>
//             <div className="overflow-x-auto">
//               <table className="w-full text-sm text-left border-collapse min-w-[540px]">
//                 <thead>
//                   <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
//                     <th className="py-2 pr-3">Bill No</th>
//                     <th className="py-2 px-3">Customer</th>
//                     <th className="py-2 px-3">Mode</th>
//                     <th className="py-2 px-3">Total</th>
//                     <th className="py-2 pl-3">Date</th>
//                   </tr>
//                 </thead>
//                 <tbody>
//                   {bills.map((b) => (
//                     <tr key={b._id} className="border-b border-slate-100">
//                       <td className="py-2.5 pr-3 font-mono font-semibold">{b.billNumber}</td>
//                       <td className="py-2.5 px-3">{b.customerName}</td>
//                       <td className="py-2.5 px-3 uppercase text-xs font-bold">{b.paymentMode}</td>
//                       <td className="py-2.5 px-3 font-bold text-emerald-700">₹{b.totalAmount}</td>
//                       <td className="py-2.5 pl-3 text-xs text-slate-500">{new Date(b.createdAt).toLocaleString()}</td>
//                     </tr>
//                   ))}
//                   {bills.length === 0 && (
//                     <tr><td colSpan={5} className="py-6 text-center text-slate-500">No bills generated yet.</td></tr>
//                   )}
//                 </tbody>
//               </table>
//             </div>
//           </section>
//         )}

//         {tab === 'security' && <SecuritySettingsPanel />}

//         <QrScannerModal
//           isOpen={scannerOpen}
//           onClose={() => setScannerOpen(false)}
//           onCodeDetected={handleScanDetected}
//         />
//       </div>
//     </Layout>
//   );
// }



import { useState, useEffect, useCallback } from 'react';
import {
  ShoppingCart,
  Package,
  Users,
  Receipt,
  QrCode,
  Plus,
  Minus,
  Trash2,
  AlertTriangle,
} from 'lucide-react';

import Layout from '../components/Layout';
import QrScannerModal from '../components/QrScannerModal';
import SecuritySettingsPanel from '../components/SecuritySettingsPanel';
import { useAuth } from '../context/AuthContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { apiRequest } from '../lib/api';

const NAV_ITEMS = [
  { id: 'pos', label: 'POS Billing', icon: ShoppingCart },
  { id: 'inventory', label: 'Shop Stock', icon: Package },
  { id: 'attendance', label: 'Worker Attendance', icon: Users },
  { id: 'bills', label: 'Bills History', icon: Receipt },
];

export default function ManagerDashboard() {
  usePageMeta(
    'Manager POS & Attendance',
    'Generate customer bills, manage stock and attendance.'
  );

  const { user, assignedShop, notify } = useAuth();

  const [tab, setTab] = useState('pos');
  const [products, setProducts] = useState([]);
  const [lowStockAlerts, setLowStockAlerts] = useState([]);
  const [history, setHistory] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [bills, setBills] = useState([]);

  const [cart, setCart] = useState([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [discount, setDiscount] = useState(0);
  const [paymentMode, setPaymentMode] = useState('cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [lastBill, setLastBill] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [search, setSearch] = useState('');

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

  const [attDate, setAttDate] = useState(
    new Date().toISOString().slice(0, 10)
  );

  const [attMap, setAttMap] = useState({});

  const shopId = user?.shopId || assignedShop?._id;
  const vis = assignedShop?.managerVisibleFields || {};
  const fc = assignedShop?.fieldConfig || {};

  // Load shop data
  const loadShopData = useCallback(async () => {
    if (!shopId) return;

    try {
      const [inv, wrk, bls, hist] = await Promise.all([
        apiRequest(`/api/inventory/shop/${shopId}`),
        apiRequest(`/api/workforce/shop/${shopId}/workers`),
        apiRequest(`/api/pos/shop/${shopId}/bills`),
        apiRequest(`/api/inventory/shop/${shopId}/history`),
      ]);

      setProducts(inv.products || []);
      setLowStockAlerts(inv.lowStockAlerts || []);
      setWorkers(wrk.workers || []);
      setBills(bls.bills || []);
      setHistory(hist.history || []);

      const attRes = await apiRequest(
        `/api/workforce/shop/${shopId}/attendance?date=${attDate}`
      );

      const initial = {};

      for (const w of wrk.workers || []) {
        const found = (attRes.attendance || []).find(
          (a) => a.worker?._id === w._id
        );

        initial[w._id] = {
          status: found?.status || 'present',
          overtimeHours: found?.overtimeHours || 0,
        };
      }

      setAttMap(initial);
    } catch (err) {
      notify('error', err.message || 'Failed to load shop data');
    }
  }, [shopId, attDate, notify]);

  useEffect(() => {
    loadShopData();
  }, [loadShopData]);

  // Add product to cart
  const addToCart = (prod) => {
    if (prod.quantity <= 0) {
      notify('error', `${prod.productName || 'Item'} is out of stock`);
      return;
    }

    setCart((prev) => {
      const idx = prev.findIndex((i) => i.productId === prod._id);

      if (idx >= 0) {
        if (prev[idx].quantity >= prod.quantity) {
          notify('error', `Only ${prod.quantity} units available`);
          return prev;
        }

        return prev.map((item, k) =>
          k === idx
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [
        ...prev,
        {
          productId: prod._id,
          productName: prod.productName || prod.barcode,
          unitSellingPrice: prod.sellingPrice ?? 0,
          maxStock: prod.quantity,
          quantity: 1,
        },
      ];
    });
  };

  // Barcode scanner
  const handleScanDetected = async (code) => {
    try {
      const res = await apiRequest(
        `/api/inventory/shop/${shopId}/scan/${encodeURIComponent(code)}`
      );

      addToCart(res.product);

      notify(
        'success',
        `Scanned & added: ${res.product.productName || res.product.barcode}`
      );
    } catch (err) {
      notify('error', err.message || 'Scanned barcode not found');
    }
  };

  // Bill calculations
  const subtotal = cart.reduce(
    (s, item) => s + item.unitSellingPrice * item.quantity,
    0
  );

  const netTotal = Math.max(
    0,
    Math.round((subtotal - (Number(discount) || 0)) * 100) / 100
  );

  // DEMO QR DATA
  // Scanning this QR displays the exact payable amount.
  const demoQrText = [
    'SMARTSTOCK DEMO PAYMENT',
    `Shop: ${assignedShop?.name || 'SmartStock'}`,
    `Amount to Pay: INR ${netTotal.toFixed(2)}`,
    'Payment Status: DEMO ONLY - NOT PAID',
  ].join('\n');

  const demoQrUrl =
    `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&data=${encodeURIComponent(demoQrText)}`;

  // Generate bill
  const generateBill = async (e) => {
    e.preventDefault();

    if (cart.length === 0) {
      notify('error', 'Add at least one item to generate a bill');
      return;
    }

    if (Number(discount) < 0 || Number(discount) > subtotal) {
      notify('error', 'Invalid discount amount');
      return;
    }

    if (paymentMode === 'online' && !paymentReference.trim()) {
      notify(
        'error',
        'Enter transaction reference or use a clearly identified demo reference'
      );
      return;
    }

    try {
      const res = await apiRequest(
        `/api/pos/shop/${shopId}/bills`,
        {
          method: 'POST',
          body: {
            customerName,
            customerPhone,
            discount: Number(discount) || 0,
            paymentMode,
            paymentReference:
              paymentMode === 'online'
                ? paymentReference.trim()
                : undefined,
            items: cart.map((c) => ({
              productId: c.productId,
              quantity: c.quantity,
            })),
          },
        }
      );

      setLastBill(res.bill);
      setCart([]);
      setCustomerName('');
      setCustomerPhone('');
      setDiscount(0);
      setPaymentReference('');

      notify('success', res.message);

      if (res.lowStockAlerts?.length) {
        notify(
          'error',
          `Low stock alert for ${res.lowStockAlerts.length} item(s)!`
        );
      }

      await loadShopData();
    } catch (err) {
      notify('error', err.message || 'Bill generation failed');
    }
  };

  // Print only customer invoice
  const printInvoice = () => {
    if (!lastBill) {
      notify('error', 'No bill available to print');
      return;
    }

    window.print();
  };

  // Stock adjustment
  const adjustStock = async (productId, action) => {
    try {
      const res = await apiRequest(
        `/api/inventory/shop/${shopId}/products/${productId}/stock`,
        {
          method: 'POST',
          body: {
            action,
            quantity: 1,
            reason: `Manager ${action}`,
          },
        }
      );

      notify('success', res.message);
      await loadShopData();
    } catch (err) {
      notify('error', err.message);
    }
  };

  // Add product
  const handleAddProduct = async (e) => {
    e.preventDefault();

    if (!shopId) {
      notify('error', 'No shop is assigned to this manager.');
      return;
    }

    try {
      const res = await apiRequest(
        `/api/inventory/shop/${shopId}`,
        {
          method: 'POST',
          body: {
            productName: prodForm.productName.trim(),
            sellingPrice: Number(prodForm.sellingPrice) || 0,

            ...(vis.buyingPrice === false
              ? {}
              : {
                buyingPrice: Number(prodForm.buyingPrice) || 0,
              }),

            expiryDate: prodForm.expiryDate || undefined,
            manufacturingDate:
              prodForm.manufacturingDate || undefined,
            size: prodForm.size || undefined,
            color: prodForm.color || undefined,
            brandName: prodForm.brandName || undefined,
            barcode: prodForm.barcode || undefined,
            quantity: Number(prodForm.quantity) || 0,
            lowStockThreshold:
              Number(prodForm.lowStockThreshold) || 5,
            customAttributes: prodForm.customAttributes,
          },
        }
      );

      notify('success', res.message || 'Product added successfully.');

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

      await loadShopData();
    } catch (err) {
      notify('error', err.message || 'Failed to add product.');
    }
  };

  // Attendance
  const submitAttendance = async (e) => {
    e.preventDefault();

    if (workers.length === 0) {
      notify('error', 'No workers assigned to this shop yet.');
      return;
    }

    try {
      const records = workers.map((w) => ({
        workerId: w._id,
        status: attMap[w._id]?.status || 'present',
        overtimeHours:
          Number(attMap[w._id]?.overtimeHours) || 0,
      }));

      const res = await apiRequest(
        `/api/workforce/shop/${shopId}/attendance`,
        {
          method: 'POST',
          body: {
            date: attDate,
            records,
          },
        }
      );

      notify('success', res.message);
      await loadShopData();
    } catch (err) {
      notify('error', err.message);
    }
  };

  const filteredProducts = products.filter(
    (p) =>
      (p.productName || '')
        .toLowerCase()
        .includes(search.toLowerCase()) ||
      (p.barcode || '')
        .toLowerCase()
        .includes(search.toLowerCase())
  );

  return (
    <Layout
      navItems={NAV_ITEMS}
      activeTab={tab}
      onTabChange={setTab}
    >
      <style>{`
        @media screen {
          #customer-receipt {
            display: none;
          }
        }

        @media print {
          body * {
            visibility: hidden !important;
          }

          #customer-receipt,
          #customer-receipt * {
            visibility: visible !important;
          }

          #customer-receipt {
            display: block !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            padding: 25px !important;
            margin: 0 !important;
            background: white !important;
            color: black !important;
            font-size: 12px !important;
          }

          #customer-receipt .no-print {
            display: none !important;
          }

          @page {
            size: A4;
            margin: 10mm;
          }
        }
      `}</style>

      <div className="space-y-6">
        {/* HEADER */}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {assignedShop?.name || 'Subshop'} — Manager Portal
            </h1>

            <p className="text-sm text-slate-600">
              {assignedShop?.shopType} · Customer billing, stock issue/return,
              and worker attendance.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setScannerOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
          >
            <QrCode className="w-4 h-4" />
            Scan QR / Barcode
          </button>
        </div>

        {/* LOW STOCK */}

        {lowStockAlerts.length > 0 && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex items-center gap-2.5 text-sm text-amber-900">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />

            <span>
              <strong>Low Stock Notice:</strong>{' '}
              {lowStockAlerts
                .map(
                  (a) =>
                    `${a.productName} (${a.quantity} left)`
                )
                .join(', ')}
            </span>
          </div>
        )}

        {/* POS BILLING */}

        {tab === 'pos' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">
                  Select Products for Customer Bill
                </h2>

                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search product or barcode..."
                  className="w-full sm:w-60 px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredProducts.map((p) => (
                  <button
                    key={p._id}
                    type="button"
                    disabled={p.quantity <= 0}
                    onClick={() => addToCart(p)}
                    className="p-4 rounded-xl border border-slate-200 hover:border-sky-400 text-left transition disabled:opacity-50 bg-slate-50/50"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="font-bold text-slate-900">
                        {p.productName || p.barcode}
                      </div>

                      {vis.sellingPrice !== false && (
                        <div className="font-extrabold text-sky-700">
                          ₹{p.sellingPrice}
                        </div>
                      )}
                    </div>

                    <div className="text-xs text-slate-500 mt-1 flex flex-wrap gap-2">
                      <span>Code: {p.barcode}</span>

                      {vis.brandName && p.brandName && (
                        <span>· {p.brandName}</span>
                      )}

                      {vis.size && p.size && (
                        <span>· Size: {p.size}</span>
                      )}

                      {vis.color && p.color && (
                        <span>· {p.color}</span>
                      )}
                    </div>

                    <div className="text-xs font-semibold mt-2 text-emerald-700">
                      Stock: {p.quantity}
                    </div>
                  </button>
                ))}

                {filteredProducts.length === 0 && (
                  <p className="text-sm text-slate-500 col-span-full py-4">
                    No products available in this shop yet.
                  </p>
                )}
              </div>
            </div>

            {/* CUSTOMER BILL FORM */}

            <form
              onSubmit={generateBill}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 h-fit"
            >
              <h2 className="text-lg font-bold">
                Customer Bill / Invoice
              </h2>

              <div className="space-y-2 max-h-60 overflow-y-auto">
                {cart.map((item) => (
                  <div
                    key={item.productId}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">
                        {item.productName}
                      </div>

                      <div className="text-xs text-slate-500">
                        ₹{item.unitSellingPrice} each
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev
                              .map((c) =>
                                c.productId === item.productId
                                  ? {
                                    ...c,
                                    quantity: c.quantity - 1,
                                  }
                                  : c
                              )
                              .filter((c) => c.quantity > 0)
                          )
                        }
                        className="p-1 rounded bg-white border border-slate-300"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>

                      <span className="w-6 text-center font-bold">
                        {item.quantity}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev.map((c) =>
                              c.productId === item.productId &&
                                c.quantity < c.maxStock
                                ? {
                                  ...c,
                                  quantity: c.quantity + 1,
                                }
                                : c
                            )
                          )
                        }
                        className="p-1 rounded bg-white border border-slate-300"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev.filter(
                              (c) => c.productId !== item.productId
                            )
                          )
                        }
                        className="p-1 text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {cart.length === 0 && (
                  <p className="text-xs text-slate-500">
                    Click products or scan QR to add items.
                  </p>
                )}
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-200">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Customer Name (optional)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />

                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Customer Phone (optional)"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                />

                <div className="flex items-center justify-between text-sm">
                  <span>Discount (₹)</span>

                  <input
                    type="number"
                    min={0}
                    max={subtotal}
                    step="0.01"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="w-24 px-2.5 py-1 rounded-lg border border-slate-300 text-right"
                  />
                </div>

                {/* PAYMENT MODE */}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Mode
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    {['cash', 'online'].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMode(m)}
                        className={`py-2 rounded-lg border text-sm font-semibold capitalize ${paymentMode === m
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white border-slate-300 text-slate-700'
                          }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                {/* ONLINE PAYMENT DEMO QR */}

                {paymentMode === 'online' && (
                  <div className="rounded-xl border-2 border-sky-200 bg-sky-50 p-4 space-y-3">
                    <div className="text-center">
                      <h3 className="font-bold text-slate-900">
                        Scan Demo Payment QR
                      </h3>

                      <p className="text-xs text-slate-500 mt-1">
                        Scan using your mobile QR scanner.
                      </p>
                    </div>

                    <div className="flex justify-center">
                      {netTotal > 0 ? (
                        <img
                          src={demoQrUrl}
                          alt="SmartStock Demo Payment QR"
                          className="w-48 h-48 bg-white p-2 rounded-xl border border-slate-200"
                        />
                      ) : (
                        <div className="w-48 h-48 flex items-center justify-center bg-white rounded-xl text-sm text-slate-500 text-center p-4">
                          Add products to generate QR.
                        </div>
                      )}
                    </div>

                    <div className="text-center">
                      <p className="text-xs text-slate-500">
                        Amount to Pay
                      </p>

                      <p className="text-2xl font-extrabold text-sky-700">
                        ₹{netTotal.toFixed(2)}
                      </p>
                    </div>

                    <div className="p-2 rounded-lg bg-amber-100 text-amber-900 text-xs text-center">
                      DEMO QR ONLY. Scanning does not transfer money
                      or verify payment.
                    </div>

                    <input
                      type="text"
                      value={paymentReference}
                      onChange={(e) =>
                        setPaymentReference(e.target.value)
                      }
                      placeholder="Demo Transaction Reference"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
                    />
                  </div>
                )}

                {/* TOTAL */}

                <div className="flex justify-between items-center text-lg font-extrabold pt-2">
                  <span>Total Payable</span>

                  <span className="text-sky-700">
                    ₹{netTotal.toFixed(2)}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={cart.length === 0}
                  className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold text-sm"
                >
                  Generate Bill & Sync to Owner
                </button>
              </div>

              {lastBill && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-2">
                  <div className="font-bold text-emerald-900">
                    Bill Generated: {lastBill.billNumber}
                  </div>

                  <div>
                    Amount: ₹{Number(lastBill.totalAmount).toFixed(2)}
                  </div>

                  <div>
                    Payment Mode: {lastBill.paymentMode?.toUpperCase()}
                  </div>

                  <button
                    type="button"
                    onClick={printInvoice}
                    className="w-full mt-2 py-2 rounded-lg bg-emerald-700 text-white font-semibold"
                  >
                    Print Customer Receipt
                  </button>
                </div>
              )}
            </form>
          </div>
        )}

        {/* INVENTORY */}

        {tab === 'inventory' && (
          <div className="space-y-6">
            <form
              onSubmit={handleAddProduct}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
            >
              <div>
                <h2 className="text-lg font-bold">
                  Add Product & Initial Stock
                </h2>

                <p className="text-xs text-slate-500 mt-1">
                  Add a new product to {assignedShop?.name || 'your assigned shop'}.
                  The stock will be saved for this shop only.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={prodForm.productName}
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      productName: e.target.value,
                    })
                  }
                  placeholder="Product Name *"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />

                <input
                  type="number"
                  required
                  min="0"
                  step="0.01"
                  value={prodForm.sellingPrice}
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      sellingPrice: e.target.value,
                    })
                  }
                  placeholder="Selling / Retail Price (₹) *"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />

                {vis.buyingPrice !== false && (
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={prodForm.buyingPrice}
                    onChange={(e) =>
                      setProdForm({
                        ...prodForm,
                        buyingPrice: e.target.value,
                      })
                    }
                    placeholder="Buying / Cost Price (₹)"
                    className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                )}

                <input
                  type="number"
                  required
                  min="0"
                  value={prodForm.quantity}
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      quantity: e.target.value,
                    })
                  }
                  placeholder="Initial Quantity *"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />

                {fc.brandName && vis.brandName !== false && (
                  <input
                    type="text"
                    value={prodForm.brandName}
                    onChange={(e) =>
                      setProdForm({
                        ...prodForm,
                        brandName: e.target.value,
                      })
                    }
                    placeholder="Brand Name"
                    className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                )}

                {fc.size && vis.size !== false && (
                  <input
                    type="text"
                    value={prodForm.size}
                    onChange={(e) =>
                      setProdForm({
                        ...prodForm,
                        size: e.target.value,
                      })
                    }
                    placeholder="Size (e.g. 9 UK, XL)"
                    className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                )}

                {fc.color && vis.color !== false && (
                  <input
                    type="text"
                    value={prodForm.color}
                    onChange={(e) =>
                      setProdForm({
                        ...prodForm,
                        color: e.target.value,
                      })
                    }
                    placeholder="Color"
                    className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                )}

                {fc.manufacturingDate && vis.manufacturingDate !== false && (
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500">
                      Manufacturing Date
                    </label>

                    <input
                      type="date"
                      value={prodForm.manufacturingDate}
                      onChange={(e) =>
                        setProdForm({
                          ...prodForm,
                          manufacturingDate: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                )}

                {fc.expiryDate && vis.expiryDate !== false && (
                  <div>
                    <label className="block text-[10px] font-semibold text-slate-500">
                      Expiry Date
                    </label>

                    <input
                      type="date"
                      value={prodForm.expiryDate}
                      onChange={(e) =>
                        setProdForm({
                          ...prodForm,
                          expiryDate: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                )}

                <input
                  type="text"
                  value={prodForm.barcode}
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      barcode: e.target.value,
                    })
                  }
                  placeholder="Custom Barcode (auto if blank)"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />

                <input
                  type="number"
                  min="0"
                  value={prodForm.lowStockThreshold}
                  onChange={(e) =>
                    setProdForm({
                      ...prodForm,
                      lowStockThreshold: e.target.value,
                    })
                  }
                  placeholder="Low Stock Alert Limit"
                  className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
                />

                {(assignedShop?.customFields || []).map((cf) => (
                  <input
                    key={cf.key}
                    type={
                      cf.type === 'number'
                        ? 'number'
                        : cf.type === 'date'
                          ? 'date'
                          : 'text'
                    }
                    value={prodForm.customAttributes[cf.key] || ''}
                    onChange={(e) =>
                      setProdForm((prev) => ({
                        ...prev,
                        customAttributes: {
                          ...prev.customAttributes,
                          [cf.key]: e.target.value,
                        },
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
                <Plus className="w-4 h-4" />
                Add Product & Stock
              </button>
            </form>

            {/* INVENTORY TABLE */}

            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h2 className="text-lg font-bold">
                Assigned Shop Inventory (Owner-Configured Fields)
              </h2>

              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                      <th className="py-2 pr-3">Product</th>
                      <th className="py-2 px-3">Barcode</th>

                      {vis.sellingPrice !== false && (
                        <th className="py-2 px-3">Price</th>
                      )}

                      {vis.brandName && (
                        <th className="py-2 px-3">Brand</th>
                      )}

                      {vis.size && (
                        <th className="py-2 px-3">Size</th>
                      )}

                      <th className="py-2 px-3">Stock</th>
                      <th className="py-2 pl-3 text-right">
                        Add / Issue / Return
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {products.map((p) => (
                      <tr key={p._id} className="border-b border-slate-100">
                        <td className="py-2.5 pr-3 font-semibold">
                          {p.productName || '—'}
                        </td>

                        <td className="py-2.5 px-3 font-mono text-xs">
                          {p.barcode}
                        </td>

                        {vis.sellingPrice !== false && (
                          <td className="py-2.5 px-3">
                            ₹{p.sellingPrice}
                          </td>
                        )}

                        {vis.brandName && (
                          <td className="py-2.5 px-3">
                            {p.brandName || '—'}
                          </td>
                        )}

                        {vis.size && (
                          <td className="py-2.5 px-3">
                            {p.size || '—'}
                          </td>
                        )}

                        <td className="py-2.5 px-3 font-bold">
                          {p.quantity}
                        </td>

                        <td className="py-2.5 pl-3 text-right">
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => adjustStock(p._id, 'add')}
                              className="px-2.5 py-1 rounded-lg bg-sky-100 text-sky-900 text-xs font-semibold"
                            >
                              Add +1
                            </button>

                            <button
                              type="button"
                              onClick={() => adjustStock(p._id, 'issue')}
                              className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-xs font-semibold"
                            >
                              Issue -1
                            </button>

                            <button
                              type="button"
                              onClick={() => adjustStock(p._id, 'return')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 text-xs font-semibold"
                            >
                              Return +1
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* STOCK HISTORY */}

            <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="text-lg font-bold">
                Recent Stock Usage History
              </h2>

              <div className="space-y-2 max-h-64 overflow-y-auto">
                {history.map((h) => (
                  <div
                    key={h._id}
                    className="flex justify-between text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-200"
                  >
                    <span>
                      <strong>{h.productName}</strong> —{' '}
                      {h.action.toUpperCase()} (
                      {h.quantityDelta > 0
                        ? `+${h.quantityDelta}`
                        : h.quantityDelta}
                      ) · {h.reason}
                    </span>

                    <span className="text-slate-500">
                      {new Date(h.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* ATTENDANCE */}

        {tab === 'attendance' && (
          <form
            onSubmit={submitAttendance}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">
                  Daily Worker (Kamagar) Attendance
                </h2>

                <p className="text-xs text-slate-600">
                  Marked attendance updates worker salaries dynamically
                  on the Owner dashboard.
                </p>
              </div>

              <input
                type="date"
                value={attDate}
                onChange={(e) => setAttDate(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="space-y-3">
              {workers.map((w) => (
                <div
                  key={w._id}
                  className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70"
                >
                  <div>
                    <div className="font-bold text-slate-900">
                      {w.name}
                    </div>

                    <div className="text-xs text-slate-500">
                      {w.roleTitle}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={attMap[w._id]?.status || 'present'}
                      onChange={(e) =>
                        setAttMap((prev) => ({
                          ...prev,
                          [w._id]: {
                            ...(prev[w._id] || {}),
                            status: e.target.value,
                          },
                        }))
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-medium"
                    >
                      <option value="present">Present (Full Day)</option>
                      <option value="half_day">Half Day (50%)</option>
                      <option value="absent">Absent</option>
                    </select>

                    <input
                      type="number"
                      min={0}
                      max={16}
                      step={0.5}
                      value={attMap[w._id]?.overtimeHours ?? 0}
                      onChange={(e) =>
                        setAttMap((prev) => ({
                          ...prev,
                          [w._id]: {
                            ...(prev[w._id] || {}),
                            overtimeHours: e.target.value,
                          },
                        }))
                      }
                      placeholder="OT hrs"
                      aria-label={`Overtime hours for ${w.name}`}
                      className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm"
                    />
                  </div>
                </div>
              ))}

              {workers.length === 0 && (
                <p className="text-sm text-slate-500">
                  Owner has not added any workers to this shop yet.
                </p>
              )}
            </div>

            {workers.length > 0 && (
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
              >
                Save Daily Attendance
              </button>
            )}
          </form>
        )}

        {/* BILLS HISTORY */}

        {tab === 'bills' && (
          <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-lg font-bold">
              Generated Customer Bills
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse min-w-[540px]">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                    <th className="py-2 pr-3">Bill No</th>
                    <th className="py-2 px-3">Customer</th>
                    <th className="py-2 px-3">Mode</th>
                    <th className="py-2 px-3">Total</th>
                    <th className="py-2 pl-3">Date</th>
                  </tr>
                </thead>

                <tbody>
                  {bills.map((b) => (
                    <tr key={b._id} className="border-b border-slate-100">
                      <td className="py-2.5 pr-3 font-mono font-semibold">
                        {b.billNumber}
                      </td>

                      <td className="py-2.5 px-3">
                        {b.customerName}
                      </td>

                      <td className="py-2.5 px-3 uppercase text-xs font-bold">
                        {b.paymentMode}
                      </td>

                      <td className="py-2.5 px-3 font-bold text-emerald-700">
                        ₹{b.totalAmount}
                      </td>

                      <td className="py-2.5 pl-3 text-xs text-slate-500">
                        {new Date(b.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}

                  {bills.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-6 text-center text-slate-500"
                      >
                        No bills generated yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'security' && <SecuritySettingsPanel />}

        {/* PRINTABLE CUSTOMER INVOICE */}

        {lastBill && (
          <div id="customer-receipt">
            <div className="max-w-2xl mx-auto border border-slate-300 p-6">
              <div className="text-center border-b border-slate-300 pb-4">
                <h1 className="text-2xl font-extrabold">
                  SMARTSTOCK
                </h1>

                <h2 className="text-lg font-bold mt-2">
                  {assignedShop?.name || 'Shop'}
                </h2>

                <p className="text-xs mt-1">
                  Customer Invoice / Receipt
                </p>
              </div>

              <div className="flex justify-between gap-4 py-4 text-sm">
                <div>
                  <p>
                    <strong>Bill Number:</strong>{' '}
                    {lastBill.billNumber}
                  </p>

                  <p className="mt-1">
                    <strong>Customer:</strong>{' '}
                    {lastBill.customerName || 'Walk-in Customer'}
                  </p>

                  <p className="mt-1">
                    <strong>Phone:</strong>{' '}
                    {lastBill.customerPhone || 'N/A'}
                  </p>
                </div>

                <div className="text-right">
                  <p>
                    <strong>Date:</strong>{' '}
                    {new Date(lastBill.createdAt).toLocaleDateString()}
                  </p>

                  <p className="mt-1">
                    <strong>Time:</strong>{' '}
                    {new Date(lastBill.createdAt).toLocaleTimeString()}
                  </p>

                  <p className="mt-1">
                    <strong>Cashier:</strong>{' '}
                    {lastBill.createdByName || user?.name || 'Manager'}
                  </p>
                </div>
              </div>

              <table className="w-full border-collapse text-sm mt-3">
                <thead>
                  <tr className="border-y-2 border-black">
                    <th className="text-left py-2">Product</th>
                    <th className="text-center py-2">Qty</th>
                    <th className="text-right py-2">Rate</th>
                    <th className="text-right py-2">Amount</th>
                  </tr>
                </thead>

                <tbody>
                  {(lastBill.items || []).map((item, index) => (
                    <tr
                      key={item.productId || index}
                      className="border-b border-slate-300"
                    >
                      <td className="py-2">
                        {item.productName}
                        {item.barcode && (
                          <div className="text-xs">
                            Code: {item.barcode}
                          </div>
                        )}
                      </td>

                      <td className="text-center py-2">
                        {item.quantity}
                      </td>

                      <td className="text-right py-2">
                        ₹{Number(item.unitSellingPrice || 0).toFixed(2)}
                      </td>

                      <td className="text-right py-2">
                        ₹{Number(
                          item.lineTotal ??
                          item.unitSellingPrice * item.quantity
                        ).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="ml-auto max-w-xs mt-5 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <strong>
                    ₹{Number(lastBill.subtotal || 0).toFixed(2)}
                  </strong>
                </div>

                <div className="flex justify-between">
                  <span>Discount</span>
                  <strong>
                    ₹{Number(lastBill.discount || 0).toFixed(2)}
                  </strong>
                </div>

                <div className="flex justify-between border-t-2 border-black pt-2 text-lg">
                  <strong>Total Payable</strong>
                  <strong>
                    ₹{Number(lastBill.totalAmount || 0).toFixed(2)}
                  </strong>
                </div>
              </div>

              <div className="border-t border-slate-300 mt-6 pt-4 text-sm">
                <p>
                  <strong>Payment Mode:</strong>{' '}
                  {lastBill.paymentMode?.toUpperCase()}
                </p>

                {lastBill.paymentReference && (
                  <p className="mt-1">
                    <strong>Transaction Reference:</strong>{' '}
                    {lastBill.paymentReference}
                  </p>
                )}
              </div>

              <div className="text-center border-t border-slate-300 mt-6 pt-4">
                <p className="font-bold">
                  Thank You! Visit Again.
                </p>

                <p className="text-xs mt-1">
                  Generated by SmartStock Inventory Management System
                </p>
              </div>

              <div className="no-print text-center mt-5">
                <button
                  type="button"
                  onClick={printInvoice}
                  className="px-5 py-2 rounded-lg bg-sky-600 text-white font-semibold"
                >
                  Print Invoice
                </button>
              </div>
            </div>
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
