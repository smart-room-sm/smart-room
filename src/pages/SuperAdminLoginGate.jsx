import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import { BrandLogo } from '../components/BrandLogo';
import { normalizePhone, readAllSavedSessions } from '../utils/sessions';
import { ShieldCheck, Phone, KeyRound, ArrowRight, AlertCircle, Lock, Users } from 'lucide-react';

const MAIN_ADMIN_PHONE = '9744905093';
const MAIN_ADMIN_PASSWORD = 'ROOMadmin321';

export default function SuperAdminLoginGate({ onLoginSuccess, onOpenSavedAccounts }) {
  const { showToast } = useData();

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const hasSavedSessions = readAllSavedSessions().length > 0;

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    const normalizedInputPhone = normalizePhone(phone);
    const trimmedPassword = password.trim();

    if (normalizedInputPhone !== MAIN_ADMIN_PHONE) {
      setError('Invalid Admin Phone Number. Access denied.');
      showToast('Authentication failed: Invalid Admin Phone Number', 'error');
      setSubmitting(false);
      return;
    }

    if (trimmedPassword !== MAIN_ADMIN_PASSWORD) {
      setError('Invalid Admin Password. Access denied.');
      showToast('Authentication failed: Invalid Admin Password', 'error');
      setSubmitting(false);
      return;
    }

    showToast('Authenticated as Main Admin!');
    onLoginSuccess({
      phone: MAIN_ADMIN_PHONE,
      name: 'Main Admin'
    });
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#071326] via-[#042F24] to-[#064E3B] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="inline-flex justify-center mb-3">
            <BrandLogo size={46} variant="dark" />
          </div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-[#22C55E]" />
            <span>Main Managing System • Security Gate</span>
          </div>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-emerald-900/40 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-[#10B981] via-[#22C55E] to-[#10B981]"></div>

          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] flex items-center justify-center text-[#064E3B] shrink-0">
              <Lock className="w-6 h-6 stroke-[2]" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">Main Admin Login</h2>
              <p className="text-xs text-slate-500">Sign in to access Super Admin Command Center</p>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                Admin Phone Number *
              </label>
              <div className="relative">
                <input
                  type="tel"
                  required
                  placeholder="Enter admin phone number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#10B981] focus:border-[#10B981] outline-none text-sm font-mono transition"
                />
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                Admin Password *
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  placeholder="Enter Main Admin password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#10B981] focus:border-[#10B981] outline-none text-sm transition"
                />
                <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Sign In to Main Admin</span>
              <ArrowRight className="w-4 h-4 text-[#22C55E]" />
            </button>
          </form>

          {hasSavedSessions && onOpenSavedAccounts && (
            <div className="mt-5 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={onOpenSavedAccounts}
                className="w-full py-2.5 px-3 rounded-xl bg-[#F2F8F4] hover:bg-emerald-100/70 text-[#064E3B] font-bold text-xs border border-emerald-200 transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Switch Account / Saved Sessions</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
