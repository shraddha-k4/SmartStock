import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, Plus, Trash2, CheckSquare, UserCog, ArrowRight } from 'lucide-react';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { usePageMeta } from '../hooks/usePageMeta';
import { apiRequest } from '../lib/api';

const PRODUCT_FIELD_OPTIONS = [
  { key: 'productName', label: 'Product Name' },
  { key: 'sellingPrice', label: 'Selling / Retailing Price' },
  { key: 'buyingPrice', label: 'Buying / Cost Price' },
  { key: 'expiryDate', label: 'Expiry Date' },
  { key: 'manufacturingDate', label: 'Manufacturing Date' },
  { key: 'size', label: 'Size' },
  { key: 'color', label: 'Color' },
  { key: 'brandName', label: 'Brand Name' },
];

const SHOP_TYPE_PRESETS = ['Shoes Shop', 'Clothing Store', 'General Store', 'College Store', 'Electronics Shop', 'Pharmacy / Medical', 'Custom'];

function defaultShopEntry(index, shopType = 'Shoes Shop') {
  return {
    name: `Shop ${index + 1}`,
    shopType,
    fieldConfig: {
      productName: true,
      sellingPrice: true,
      buyingPrice: true,
      expiryDate: shopType === 'General Store' || shopType === 'Pharmacy / Medical',
      manufacturingDate: false,
      size: shopType === 'Shoes Shop' || shopType === 'Clothing Store',
      color: shopType === 'Shoes Shop' || shopType === 'Clothing Store',
      brandName: true,
    },
    managerVisibleFields: {
      productName: true,
      sellingPrice: true,
      buyingPrice: false,
      expiryDate: shopType === 'General Store' || shopType === 'Pharmacy / Medical',
      manufacturingDate: false,
      size: shopType === 'Shoes Shop' || shopType === 'Clothing Store',
      color: shopType === 'Shoes Shop' || shopType === 'Clothing Store',
      brandName: true,
    },
    customFields: [],
    createManager: true,
    manager: {
      name: `Manager ${index + 1}`,
      loginId: '',
      password: '',
      monthlyFee: 12000,
    },
  };
}

export default function OnboardingPage() {
  usePageMeta('Setup Your Shops', 'Configure your shop count, shop types, dashboard product fields, and manager logins.');
  const { notify, refreshMe } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState(1); // 1: count, 2: same vs different, 3: configure fields & managers
  const [shopCount, setShopCount] = useState(1);
  const [customCountInput, setCustomCountInput] = useState('');
  const [shopStructure, setShopStructure] = useState('same'); // 'same' | 'different'
  const [sharedType, setSharedType] = useState('Shoes Shop');
  const [sharedFieldConfig, setSharedFieldConfig] = useState(defaultShopEntry(0, 'Shoes Shop').fieldConfig);
  const [sharedManagerVisible, setSharedManagerVisible] = useState(defaultShopEntry(0, 'Shoes Shop').managerVisibleFields);
  const [sharedCustomFields, setSharedCustomFields] = useState([]);
  const [shops, setShops] = useState([defaultShopEntry(0, 'Shoes Shop')]);
  const [submitting, setSubmitting] = useState(false);

  const applyShopCount = (count) => {
    const safe = Math.max(1, Math.min(50, Number(count) || 1));
    setShopCount(safe);
    setShops((prev) =>
      Array.from({ length: safe }, (_, idx) => prev[idx] || defaultShopEntry(idx, sharedType))
    );
  };

  const updateShopItem = (idx, updater) => {
    setShops((prev) => prev.map((s, i) => (i === idx ? updater(s) : s)));
  };

  const addCustomFieldToShared = () => {
    setSharedCustomFields((prev) => [
      ...prev,
      { key: `custom_${prev.length + 1}`, label: '', type: 'text', visibleToManager: true },
    ]);
  };

  const addCustomFieldToShop = (idx) => {
    updateShopItem(idx, (s) => ({
      ...s,
      customFields: [
        ...s.customFields,
        { key: `custom_${s.customFields.length + 1}`, label: '', type: 'text', visibleToManager: true },
      ],
    }));
  };

  const handleFinish = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payloadShops = shops.map((s) => {
        const customFields = (shopStructure === 'same' ? sharedCustomFields : s.customFields)
          .filter((cf) => cf.label.trim())
          .map((cf) => ({
            key: cf.label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || cf.key,
            label: cf.label.trim(),
            type: cf.type || 'text',
            visibleToManager: cf.visibleToManager !== false,
          }));

        return {
          name: s.name.trim(),
          shopType: shopStructure === 'same' ? sharedType : s.shopType,
          fieldConfig: shopStructure === 'same' ? sharedFieldConfig : s.fieldConfig,
          managerVisibleFields: shopStructure === 'same' ? sharedManagerVisible : s.managerVisibleFields,
          customFields,
          manager: s.createManager && s.manager.loginId.trim() && s.manager.password
            ? {
                name: s.manager.name.trim() || `${s.name} Manager`,
                loginId: s.manager.loginId.trim(),
                password: s.manager.password,
                monthlyFee: Number(s.manager.monthlyFee) || 0,
              }
            : undefined,
        };
      });

      const res = await apiRequest('/api/shops/onboarding', {
        method: 'POST',
        body: {
          shopCount,
          shopStructure,
          shops: payloadShops,
        },
      });
      await refreshMe();
      notify('success', res.message || 'Shops configured successfully!');
      navigate('/owner');
    } catch (err) {
      notify('error', err.message || 'Failed to save shop setup');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Business & Shop Setup</h1>
              <p className="text-sm text-slate-600">Customize your shops, product fields, and manager logins.</p>
            </div>
            <span className="px-3 py-1 rounded-full bg-sky-100 text-sky-800 text-xs font-bold">
              Step {step} of 3
            </span>
          </div>

          {step === 1 && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-slate-800">
                How many shops or businesses do you have?
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[1, 2, 3].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      applyShopCount(num);
                      setCustomCountInput('');
                    }}
                    className={`p-4 rounded-xl border text-center font-bold text-lg transition ${
                      shopCount === num && !customCountInput
                        ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                        : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800'
                    }`}
                  >
                    {num} {num === 1 ? 'Shop' : 'Shops'}
                  </button>
                ))}
                <div className="p-2 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-center">
                  <label className="text-[11px] font-semibold text-slate-600 mb-1">Enter your number</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={customCountInput}
                    onChange={(e) => {
                      setCustomCountInput(e.target.value);
                      if (e.target.value) applyShopCount(e.target.value);
                    }}
                    placeholder="e.g. 5"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
                >
                  <span>Next: Shop Type</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <h2 className="text-lg font-semibold text-slate-800">
                What type are all your {shopCount} {shopCount === 1 ? 'shop' : 'shops'}?
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setShopStructure('same')}
                  className={`p-5 rounded-2xl border text-left transition ${
                    shopStructure === 'same'
                      ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-500/20'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-bold text-slate-900">1. All Same Type</div>
                  <p className="text-xs text-slate-600 mt-1">
                    All shops share the same category and product field layout (e.g., 5 Shoes Shops).
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setShopStructure('different')}
                  className={`p-5 rounded-2xl border text-left transition ${
                    shopStructure === 'different'
                      ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-500/20'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-bold text-slate-900">2. Different Types</div>
                  <p className="text-xs text-slate-600 mt-1">
                    Configure each of your {shopCount} shops individually with its own fields & manager login.
                  </p>
                </button>
              </div>

              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold hover:bg-slate-50"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold"
                >
                  <span>Next: Fields & Managers</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <form onSubmit={handleFinish} className="space-y-6">
              {shopStructure === 'same' && (
                <div className="bg-slate-50 rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <CheckSquare className="w-5 h-5 text-sky-600" />
                    <span>Shared Template for All {shopCount} Shop(s)</span>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Business / Shop Type</label>
                    <select
                      value={SHOP_TYPE_PRESETS.includes(sharedType) ? sharedType : 'Custom'}
                      onChange={(e) => setSharedType(e.target.value === 'Custom' ? '' : e.target.value)}
                      className="w-full sm:w-72 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                    >
                      {SHOP_TYPE_PRESETS.map((t) => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                    {!SHOP_TYPE_PRESETS.slice(0, -1).includes(sharedType) && (
                      <input
                        type="text"
                        required
                        value={sharedType}
                        onChange={(e) => setSharedType(e.target.value)}
                        placeholder="Enter custom shop type"
                        className="mt-2 w-full sm:w-72 px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
                      />
                    )}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-left text-xs text-slate-600">
                          <th className="py-2 pr-3">Product Field</th>
                          <th className="py-2 px-3">Add on Your Dashboard</th>
                          <th className="py-2 px-3">Visible to Manager</th>
                        </tr>
                      </thead>
                      <tbody>
                        {PRODUCT_FIELD_OPTIONS.map((f) => (
                          <tr key={f.key} className="border-b border-slate-100">
                            <td className="py-2 pr-3 font-medium text-slate-800">{f.label}</td>
                            <td className="py-2 px-3">
                              <input
                                type="checkbox"
                                checked={Boolean(sharedFieldConfig[f.key])}
                                onChange={(e) =>
                                  setSharedFieldConfig((prev) => ({ ...prev, [f.key]: e.target.checked }))
                                }
                                className="w-4 h-4 accent-sky-600"
                              />
                            </td>
                            <td className="py-2 px-3">
                              <input
                                type="checkbox"
                                checked={Boolean(sharedManagerVisible[f.key])}
                                onChange={(e) =>
                                  setSharedManagerVisible((prev) => ({ ...prev, [f.key]: e.target.checked }))
                                }
                                className="w-4 h-4 accent-emerald-600"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-700">Additional Custom Product Fields</span>
                      <button
                        type="button"
                        onClick={addCustomFieldToShared}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-800"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Custom Field
                      </button>
                    </div>
                    {sharedCustomFields.map((cf, cIdx) => (
                      <div key={cIdx} className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={cf.label}
                          onChange={(e) =>
                            setSharedCustomFields((prev) =>
                              prev.map((item, idx) => (idx === cIdx ? { ...item, label: e.target.value } : item))
                            )
                          }
                          placeholder="Field label (e.g. Rack No, Batch)"
                          className="flex-1 min-w-[160px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                        />
                        <label className="inline-flex items-center gap-1 text-xs text-slate-700">
                          <input
                            type="checkbox"
                            checked={cf.visibleToManager}
                            onChange={(e) =>
                              setSharedCustomFields((prev) =>
                                prev.map((item, idx) => (idx === cIdx ? { ...item, visibleToManager: e.target.checked } : item))
                              )
                            }
                          />
                          Manager Visible
                        </label>
                        <button
                          type="button"
                          onClick={() => setSharedCustomFields((prev) => prev.filter((_, idx) => idx !== cIdx))}
                          className="p-1 text-red-600 hover:bg-red-50 rounded"
                          aria-label="Remove custom field"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-4">
                {shops.map((shop, idx) => (
                  <div key={idx} className="rounded-2xl border border-slate-200 p-4 sm:p-5 bg-white space-y-4">
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <Store className="w-5 h-5 text-sky-600" />
                      <span>Shop #{idx + 1} Configuration</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Shop Name</label>
                        <input
                          type="text"
                          required
                          value={shop.name}
                          onChange={(e) => updateShopItem(idx, (s) => ({ ...s, name: e.target.value }))}
                          className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                        />
                      </div>

                      {shopStructure === 'different' && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">Shop Type</label>
                          <input
                            type="text"
                            required
                            value={shop.shopType}
                            onChange={(e) => updateShopItem(idx, (s) => ({ ...s, shopType: e.target.value }))}
                            placeholder="e.g. Shoes Shop, Clothing, General Store"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
                          />
                        </div>
                      )}
                    </div>

                    {shopStructure === 'different' && (
                      <div className="bg-slate-50 rounded-xl p-3 space-y-3">
                        <div className="overflow-x-auto">
                          <table className="w-full text-xs sm:text-sm border-collapse">
                            <thead>
                              <tr className="border-b border-slate-200 text-left text-xs text-slate-600">
                                <th className="py-1.5 pr-3">Product Field</th>
                                <th className="py-1.5 px-3">Add on Dashboard</th>
                                <th className="py-1.5 px-3">Visible to Manager</th>
                              </tr>
                            </thead>
                            <tbody>
                              {PRODUCT_FIELD_OPTIONS.map((f) => (
                                <tr key={f.key} className="border-b border-slate-100">
                                  <td className="py-1.5 pr-3 font-medium text-slate-800">{f.label}</td>
                                  <td className="py-1.5 px-3">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(shop.fieldConfig[f.key])}
                                      onChange={(e) =>
                                        updateShopItem(idx, (s) => ({
                                          ...s,
                                          fieldConfig: { ...s.fieldConfig, [f.key]: e.target.checked },
                                        }))
                                      }
                                      className="w-4 h-4 accent-sky-600"
                                    />
                                  </td>
                                  <td className="py-1.5 px-3">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(shop.managerVisibleFields[f.key])}
                                      onChange={(e) =>
                                        updateShopItem(idx, (s) => ({
                                          ...s,
                                          managerVisibleFields: { ...s.managerVisibleFields, [f.key]: e.target.checked },
                                        }))
                                      }
                                      className="w-4 h-4 accent-emerald-600"
                                    />
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <button
                          type="button"
                          onClick={() => addCustomFieldToShop(idx)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Custom Field for Shop #{idx + 1}
                        </button>
                        {shop.customFields.map((cf, cIdx) => (
                          <div key={cIdx} className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={cf.label}
                              onChange={(e) =>
                                updateShopItem(idx, (s) => ({
                                  ...s,
                                  customFields: s.customFields.map((c, j) =>
                                    j === cIdx ? { ...c, label: e.target.value } : c
                                  ),
                                }))
                              }
                              placeholder="Custom field label"
                              className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                            />
                            <label className="inline-flex items-center gap-1 text-xs">
                              <input
                                type="checkbox"
                                checked={cf.visibleToManager}
                                onChange={(e) =>
                                  updateShopItem(idx, (s) => ({
                                    ...s,
                                    customFields: s.customFields.map((c, j) =>
                                      j === cIdx ? { ...c, visibleToManager: e.target.checked } : c
                                    ),
                                  }))
                                }
                              />
                              Manager Visible
                            </label>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="border-t border-slate-100 pt-3 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                          <UserCog className="w-4 h-4 text-emerald-600" />
                          Create Manager Login ID & Password for Shop #{idx + 1}
                        </span>
                        <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                          <input
                            type="checkbox"
                            checked={shop.createManager}
                            onChange={(e) =>
                              updateShopItem(idx, (s) => ({ ...s, createManager: e.target.checked }))
                            }
                          />
                          Create now
                        </label>
                      </div>

                      {shop.createManager && (
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                          <input
                            type="text"
                            required
                            value={shop.manager.name}
                            onChange={(e) =>
                              updateShopItem(idx, (s) => ({ ...s, manager: { ...s.manager, name: e.target.value } }))
                            }
                            placeholder="Manager Name"
                            className="px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm"
                          />
                          <input
                            type="text"
                            required
                            minLength={3}
                            value={shop.manager.loginId}
                            onChange={(e) =>
                              updateShopItem(idx, (s) => ({ ...s, manager: { ...s.manager, loginId: e.target.value } }))
                            }
                            placeholder={`Manager ID (e.g. mgr_${idx + 1})`}
                            className="px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm"
                          />
                          <input
                            type="password"
                            required
                            minLength={8}
                            value={shop.manager.password}
                            onChange={(e) =>
                              updateShopItem(idx, (s) => ({ ...s, manager: { ...s.manager, password: e.target.value } }))
                            }
                            placeholder="Manager Password (8+ chars)"
                            className="px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm"
                          />
                          <input
                            type="number"
                            min={0}
                            value={shop.manager.monthlyFee}
                            onChange={(e) =>
                              updateShopItem(idx, (s) => ({ ...s, manager: { ...s.manager, monthlyFee: e.target.value } }))
                            }
                            placeholder="Monthly Fee (INR)"
                            className="px-3 py-2 rounded-lg border border-slate-300 text-xs sm:text-sm"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-between">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold hover:bg-slate-50"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm disabled:opacity-50"
                >
                  {submitting ? 'Saving Setup...' : 'Complete Setup & Open Dashboard'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </Layout>
  );
}
