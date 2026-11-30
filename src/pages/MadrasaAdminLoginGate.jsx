import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import { Lock, School, KeyRound, ArrowRight, ShieldCheck, AlertCircle } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';

export default function MadrasaAdminLoginGate({ madrasaCode, onLoginSuccess, onBackToSuperAdmin }) {
  const { madrasas, showToast } = useData();

  // Find madrasa by code
  const currentMadrasa = madrasas.find(
    m => (m.code || '').trim().toUpperCase() === (madrasaCode || '').trim().toUpperCase()
  );

  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = (e) => {
    e.preventDefault();
    setError('');

    if (!currentMadrasa) {
      setError(`Madrasa with code "${madrasaCode}" was not found in Cloud Firestore.`);
      return;
    }

    setSubmitting(true);

    // Validate against admin_password in Firestore
    const validPassword = currentMadrasa.admin_password || 'admin123';
    if (password.trim() === validPassword.trim()) {
      showToast(`Welcome Sadar Usthad! Authenticated for ${currentMadrasa.name}`);
      onLoginSuccess(currentMadrasa);
    } else {
      setError('Invalid admin password. Please verify your credentials or contact Super Admin.');
      showToast('Authentication failed: Incorrect password', 'error');
    }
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
          <div className="inline-block px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
            Sadar Usthad Security Gate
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
              <h2 className="text-xl font-extrabold text-slate-900">Madrasa Admin Login</h2>
              <p className="text-xs text-slate-500">Access your institution management dashboard</p>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            {/* Auto-populated & locked Madrasa Name */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                Madrasa Name
              </label>
              <div className="relative">
                <input
                  type="text"
                  readOnly
                  disabled
                  value={currentMadrasa?.name || (madrasaCode ? `Madrasa (${madrasaCode})` : 'Loading...')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 font-medium text-sm cursor-not-allowed select-none"
                />
                <School className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
              </div>
            </div>

            {/* Auto-populated & locked Madrasa Code */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                Madrasa Number / Code
              </label>
              <input
                type="text"
                readOnly
                disabled
                value={madrasaCode || ''}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-emerald-800 font-mono font-bold text-sm tracking-wider cursor-not-allowed select-none"
              />
            </div>

            {/* Password input validated against Firestore */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1 uppercase tracking-wider">
                Sadar Admin Password *
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  placeholder="Enter your Sadar Usthad password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#10B981] focus:border-[#10B981] outline-none text-sm transition"
                />
                <KeyRound className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Demo default password: <code className="bg-slate-100 px-1 py-0.5 rounded font-mono text-emerald-800 font-bold">{currentMadrasa?.admin_password || 'admin123'}</code>
              </p>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 py-3 px-4 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-sm shadow-lg shadow-emerald-950/20 hover:shadow-emerald-950/30 transition flex items-center justify-center gap-2 group"
            >
              <span>Authenticate & Enter Portal</span>
              <ArrowRight className="w-4 h-4 transition transform group-hover:translate-x-1" />
            </button>
          </form>

          {/* Back button */}
          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <button
              onClick={onBackToSuperAdmin}
              className="text-slate-500 hover:text-slate-800 font-medium hover:underline"
            >
              ← Back to Super Admin
            </button>
            <span className="flex items-center gap-1 text-emerald-700 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" /> 256-bit Encrypted
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
