import React from 'react';
import { BrandLogo } from './BrandLogo';
import { Wifi, RefreshCw, AlertTriangle, ShieldCheck, UserCheck, GraduationCap, School, LogOut, ChevronRight } from 'lucide-react';
import { useData } from '../context/DataContext';

export default function TopNavBar({ currentRole, currentMadrasa, currentTeacher, currentStudent, onNavigate, onLogout }) {
  const { syncStatus } = useData();

  return (
    <header className="sticky top-0 z-40 bg-[#071326] text-white border-b border-emerald-950/80 shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo */}
          <div 
            onClick={() => onNavigate({ view: 'superadmin' })}
            className="cursor-pointer transition-transform hover:scale-[1.02] flex items-center"
          >
            <BrandLogo size={36} variant="dark" />
          </div>

          {/* Center: Real-Time Sync Status Indicator */}
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-950/60 border border-emerald-800/40 text-xs">
            {syncStatus === 'synced' && (
              <>
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#22C55E]"></span>
                </span>
                <span className="text-emerald-300 font-medium tracking-wide">
                  Cloud Sync: <span className="text-white font-semibold">Connected (Real-Time)</span>
                </span>
              </>
            )}
            {syncStatus === 'connecting' && (
              <>
                <RefreshCw className="w-3.5 h-3.5 text-amber-400 animate-spin" />
                <span className="text-amber-200">Syncing with Firestore...</span>
              </>
            )}
            {syncStatus === 'error' && (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                <span className="text-red-300">Sync Interrupted</span>
              </>
            )}
          </div>

          {/* Right: Active Role / User Info & Quick Switch */}
          <div className="flex items-center gap-3">
            {/* Role Badge */}
            {currentRole === 'superadmin' && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600/20 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-[#22C55E]" />
                <span className="hidden sm:inline">Super Admin Portal</span>
                <span className="sm:hidden">Super Admin</span>
              </div>
            )}

            {currentRole === 'madrasa_admin' && (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-800/50 border border-emerald-600/50 text-white text-xs font-medium">
                  <School className="w-3.5 h-3.5 text-[#22C55E]" />
                  <span className="font-semibold text-emerald-300">{currentMadrasa?.code || 'Madrasa'}</span>
                  <span className="hidden sm:inline text-slate-300">| Sadar Usthad</span>
                </div>
                {onLogout && (
                  <button
                    onClick={onLogout}
                    title="Exit to Super Admin"
                    className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}

            {currentRole === 'teacher' && (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-800/40 border border-emerald-600/40 text-emerald-200 text-xs font-medium">
                  <UserCheck className="w-3.5 h-3.5 text-[#22C55E]" />
                  <span className="font-semibold text-white truncate max-w-[120px] sm:max-w-none">
                    {currentTeacher?.name || 'Usthad'}
                  </span>
                </div>
              </div>
            )}

            {currentRole === 'student' && (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-950/60 border border-blue-600/40 text-blue-200 text-xs font-medium">
                  <GraduationCap className="w-3.5 h-3.5 text-blue-400" />
                  <span className="font-semibold text-white truncate max-w-[110px] sm:max-w-none">
                    {currentStudent?.name || 'Student'}
                  </span>
                </div>
              </div>
            )}

            {/* Quick Demo Switcher Menu button for mobile/testing */}
            <button
              onClick={() => onNavigate({ view: 'superadmin' })}
              className="text-xs bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white px-2.5 py-1.5 rounded-lg border border-slate-700 transition flex items-center gap-1"
            >
              <span>Main Hub</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
