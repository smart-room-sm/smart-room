import React from 'react';
import { BrandLogo } from './BrandLogo';
import { RefreshCw, AlertTriangle, ShieldCheck, UserCheck, GraduationCap, School, LogOut } from 'lucide-react';
import { useData } from '../context/DataContext';

export default function TopNavBar({ currentRole, currentMadrasa, currentTeacher, currentStudent, onNavigate, onLogout }) {
  const { syncStatus } = useData();
  const isMadrasaAdmin = currentRole === 'madrasa_admin';

  const handleLogoClick = () => {
    // Sadar Usthad / Madrasa Admin must NEVER navigate to the Super Admin Main Hub
    if (isMadrasaAdmin) {
      if (currentMadrasa?.code) {
        onNavigate({ view: 'madrasa_admin', madrasaCode: currentMadrasa.code });
      }
      return;
    }

    if (currentRole === 'teacher' || currentRole === 'student') {
      return;
    }

    onNavigate({ view: 'superadmin' });
  };

  return (
    <header className="sticky top-0 z-40 bg-[#071326] text-white border-b border-emerald-950/80 shadow-lg">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-2">
          {/* Brand Logo - non-navigating for Sadar Usthad to prevent accessing Super Admin */}
          <div 
            onClick={handleLogoClick}
            className={`flex items-center select-none ${isMadrasaAdmin ? 'cursor-default' : 'cursor-pointer transition-transform hover:scale-[1.02]'}`}
            title={isMadrasaAdmin ? 'SMART ROOM Madrasa System' : 'SMART ROOM'}
          >
            <BrandLogo size={32} variant="dark" showSubtext={false} className="sm:hidden" />
            <BrandLogo size={36} variant="dark" showSubtext={true} className="hidden sm:flex" />
          </div>

          {/* Center: Real-Time Sync Status Indicator (hidden on small mobile to give room) */}
          <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/60 border border-emerald-800/40 text-xs">
            {syncStatus === 'synced' && (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-[#22C55E]"></span>
                </span>
                <span className="text-emerald-300 font-medium tracking-wide text-[11px]">
                  Cloud Sync: <span className="text-white font-semibold">Connected (Real-Time)</span>
                </span>
              </>
            )}
            {syncStatus === 'connecting' && (
              <>
                <RefreshCw className="w-3 h-3 text-amber-400 animate-spin" />
                <span className="text-amber-200 text-[11px]">Syncing...</span>
              </>
            )}
            {syncStatus === 'error' && (
              <>
                <AlertTriangle className="w-3 h-3 text-red-400" />
                <span className="text-red-300 text-[11px]">Sync Offline</span>
              </>
            )}
          </div>

          {/* Right: Active Role / User Info & Clean Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Super Admin Role Badge */}
            {currentRole === 'superadmin' && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600/20 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-[#22C55E]" />
                <span className="hidden sm:inline">Super Admin Portal</span>
                <span className="sm:hidden">Super Admin</span>
              </div>
            )}

            {/* Sadar Usthad / Madrasa Admin: Clean header with only badge & sign out (NO Main Hub) */}
            {isMadrasaAdmin && (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-800/60 border border-emerald-600/50 text-white text-xs font-medium max-w-[200px] truncate">
                  <School className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
                  <span className="font-bold text-emerald-300">{currentMadrasa?.code || 'Madrasa'}</span>
                  <span className="text-slate-300">| Sadar Usthad</span>
                </div>
                {onLogout && (
                  <button
                    onClick={onLogout}
                    title="Sign Out"
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-950/60 hover:bg-red-900 border border-red-700/50 text-red-200 hover:text-white text-xs font-semibold transition shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Sign Out</span>
                  </button>
                )}
              </div>
            )}

            {/* Teacher Role Badge */}
            {currentRole === 'teacher' && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-800/40 border border-emerald-600/40 text-emerald-200 text-xs font-medium">
                <UserCheck className="w-3.5 h-3.5 text-[#22C55E]" />
                <span className="font-semibold text-white truncate max-w-[120px] sm:max-w-none">
                  {currentTeacher?.name || 'Usthad'}
                </span>
              </div>
            )}

            {/* Student Role Badge */}
            {currentRole === 'student' && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-950/60 border border-blue-600/40 text-blue-200 text-xs font-medium">
                <GraduationCap className="w-3.5 h-3.5 text-blue-400" />
                <span className="font-semibold text-white truncate max-w-[110px] sm:max-w-none">
                  {currentStudent?.name || 'Student'}
                </span>
              </div>
            )}

            {/* Main Hub button: STRICTLY for Super Admin ONLY - never visible to Sadar Usthad */}
            {currentRole === 'superadmin' && (
              <button
                onClick={() => onNavigate({ view: 'superadmin' })}
                className="text-xs bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white px-2.5 py-1 rounded-lg border border-slate-700 transition flex items-center gap-1"
              >
                <span>Main Hub</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
