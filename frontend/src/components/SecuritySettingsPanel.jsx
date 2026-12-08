import { useState } from 'react';
import { Shield, KeyRound, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function SecuritySettingsPanel() {
  const { user, notify, refreshMe } = useAuth();
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [manualSecret, setManualSecret] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [disablePass, setDisablePass] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const startMfaSetup = async () => {
    setBusy(true);
    try {
      const res = await apiRequest('/api/auth/mfa/setup', { method: 'POST' });
      setQrDataUrl(res.qrDataUrl);
      setManualSecret(res.manualSecret);
      notify('success', 'Scan QR code in your authenticator app and verify below.');
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const confirmMfa = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest('/api/auth/mfa/confirm', {
        method: 'POST',
        body: { totpCode },
      });
      setQrDataUrl('');
      setManualSecret('');
      setTotpCode('');
      await refreshMe();
      notify('success', res.message);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const disableMfa = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest('/api/auth/mfa/disable', {
        method: 'POST',
        body: { password: disablePass, totpCode: disableCode },
      });
      setDisablePass('');
      setDisableCode('');
      await refreshMe();
      notify('success', res.message);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      notify('success', res.message);
    } catch (err) {
      notify('error', err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-sky-600" />
            <h2 className="text-lg font-bold">Two-Factor Authentication (MFA)</h2>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
              user?.mfaEnabled
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {user?.mfaEnabled ? 'Enabled' : 'Not Enabled'}
          </span>
        </div>

        <p className="text-sm text-slate-600">
          Protect your account with TOTP 2FA (Google Authenticator, Microsoft Authenticator, or Authy).
        </p>

        {!user?.mfaEnabled ? (
          <div className="space-y-4">
            {!qrDataUrl ? (
              <button
                type="button"
                disabled={busy}
                onClick={startMfaSetup}
                className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold disabled:opacity-50"
              >
                Setup 2FA Authenticator
              </button>
            ) : (
              <form onSubmit={confirmMfa} className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <img src={qrDataUrl} alt="MFA Authenticator QR Code" className="w-40 h-40 mx-auto rounded-lg border bg-white p-2" />
                <div className="text-xs text-center text-slate-600 break-all">
                  Manual key: <code className="bg-slate-200 px-1.5 py-0.5 rounded font-mono">{manualSecret}</code>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="Enter 6-digit code"
                    required
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                  >
                    Verify & Enable
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <form onSubmit={disableMfa} className="space-y-3 bg-emerald-50/60 border border-emerald-200 p-4 rounded-xl">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
              <CheckCircle2 className="w-4 h-4" />
              <span>2FA is actively protecting your logins.</span>
            </div>
            <input
              type="password"
              value={disablePass}
              onChange={(e) => setDisablePass(e.target.value)}
              placeholder="Current Password"
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
            />
            <div className="flex gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, ''))}
                placeholder="6-digit Authenticator Code"
                required
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm bg-white"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold"
              >
                Disable 2FA
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-sky-600" />
          <h2 className="text-lg font-bold">Change Password</h2>
        </div>
        <p className="text-sm text-slate-600">
          Updating your password immediately revokes all older active sessions across devices.
        </p>
        <form onSubmit={handleChangePassword} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">New Password (min 8 chars)</label>
            <input
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold disabled:opacity-50"
          >
            Update Password
          </button>
        </form>
      </section>
    </div>
  );
}
