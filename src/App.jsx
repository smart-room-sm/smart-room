import React, { useState, useEffect } from 'react';
import { DataProvider, useData } from './context/DataContext';
import TopNavBar from './components/TopNavBar';
import Toast from './components/Toast';
import SuperAdminPortal from './pages/SuperAdminPortal';
import MadrasaAdminLoginGate from './pages/MadrasaAdminLoginGate';
import MadrasaAdminDashboard from './pages/MadrasaAdminDashboard';
import JoinLandingPage from './pages/JoinLandingPage';
import UsthadPortal from './pages/UsthadPortal';
import StudentPortal from './pages/StudentPortal';
import { RefreshCw } from 'lucide-react';
import {
  ADMIN_PERSIST_KEY,
  buildRouteUrl,
  savePwaContext,
  clearPwaContext,
  resolveFallbackPwaContext,
  updateDynamicManifest
} from './utils/pwaContext';

function AppContent() {
  const { madrasas, teachers, students, toastMessage, showToast } = useData();

  // Parse URL query parameters, falling back to saved PWA / session context when launched at root `/`
  const getUrlParams = () => {
    const params = new URLSearchParams(window.location.search);
    const madrasa = params.get('madrasa') || null;
    const role = params.get('role') || null;
    const teacher = params.get('teacher') || null;
    const student = params.get('student') || null;
    const isJoinParam = params.get('join') === 'true';
    const view = params.get('view') || null;
    const roleWindow = params.get('role_window') || null;
    const isSadarViewing = params.get('sadar_view') === 'true';

    // Explicit Super Admin override
    if (view === 'superadmin' || role === 'superadmin') {
      return {
        madrasa: null,
        role: 'superadmin',
        join: false,
        teacher: null,
        student: null,
        view: 'superadmin',
        roleWindow: null,
        isSadarViewing: false
      };
    }

    if (madrasa) {
      const parsedRoute = {
        madrasa,
        role,
        join: isJoinParam || (!!madrasa && !role && !teacher && !student),
        teacher,
        student,
        view,
        roleWindow,
        isSadarViewing
      };
      savePwaContext(parsedRoute);
      return parsedRoute;
    }

    // Root `/` without madrasa parameter: check saved PWA/portal/session context first
    // so launching an installed PWA from any Madrasa/Portal NEVER lands on Super Admin.
    const fallback = resolveFallbackPwaContext();
    if (fallback && fallback.madrasa) {
      if (fallback.url && window.location.search !== (fallback.url.includes('?') ? `?${fallback.url.split('?')[1]}` : '')) {
        try {
          window.history.replaceState({}, '', fallback.url);
        } catch (e) {
          console.error(e);
        }
      }
      savePwaContext(fallback);
      return fallback;
    }

    return {
      madrasa: null,
      role: null,
      join: false,
      teacher: null,
      student: null,
      view: null,
      roleWindow: null,
      isSadarViewing: false
    };
  };

  const [routeState, setRouteState] = useState(getUrlParams);

  // Madrasa Admin authenticated session: { [madrasaCode]: true } (persisted across PWA launches)
  const [authenticatedAdmins, setAuthenticatedAdmins] = useState(() => {
    try {
      const fromLocal = localStorage.getItem(ADMIN_PERSIST_KEY);
      const fromSession = sessionStorage.getItem('smart_room_admins');
      return {
        ...(fromLocal ? JSON.parse(fromLocal) : {}),
        ...(fromSession ? JSON.parse(fromSession) : {})
      };
    } catch {
      return {};
    }
  });

  // Keep routeState in sync with browser popstate
  useEffect(() => {
    const handlePopState = () => {
      setRouteState(getUrlParams());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Update browser URL and state
  const navigateTo = ({ view, madrasaCode, teacherId, studentId, isJoin, isSadarViewing, roleWindow }) => {
    if (view === 'superadmin') {
      clearPwaContext();
      const superRoute = {
        madrasa: null,
        role: 'superadmin',
        join: false,
        teacher: null,
        student: null,
        view: 'superadmin',
        roleWindow: null,
        isSadarViewing: false
      };
      const newUrl = buildRouteUrl(superRoute);
      window.history.pushState({}, '', newUrl);
      setRouteState(superRoute);
      return;
    }

    const nextRoute = {
      madrasa: madrasaCode || null,
      role: view === 'madrasa_admin' ? 'madrasa_admin' : null,
      join: !!(isJoin || view === 'join'),
      teacher: teacherId || null,
      student: studentId || null,
      view: view || null,
      roleWindow: roleWindow || null,
      isSadarViewing: !!isSadarViewing
    };

    const newUrl = buildRouteUrl(nextRoute);
    window.history.pushState({}, '', newUrl);
    savePwaContext(nextRoute);
    setRouteState(nextRoute);
  };

  const handleAdminLoginSuccess = (madrasa) => {
    const codeUpper = (madrasa.code || '').trim().toUpperCase();
    const updated = { ...authenticatedAdmins, [madrasa.code]: true, [codeUpper]: true };
    setAuthenticatedAdmins(updated);
    try {
      sessionStorage.setItem('smart_room_admins', JSON.stringify(updated));
      localStorage.setItem(ADMIN_PERSIST_KEY, JSON.stringify(updated));

      // Also save Sadar Usthad profile into "Welcome back" device sessions list
      const profilesKey = `smart_room_sessions_${codeUpper}`;
      const sessionKey = `smart_room_session_${codeUpper}`;
      const existingRaw = localStorage.getItem(profilesKey);
      const existing = existingRaw ? JSON.parse(existingRaw) : [];
      const list = Array.isArray(existing) ? existing : [];
      const sadarEntry = {
        role: 'sadar',
        madrasaCode: codeUpper,
        recordId: codeUpper,
        name: madrasa.sadar_name || 'Sadar Usthad',
        madrasaName: madrasa.name || `Madrasa ${codeUpper}`,
        phone: madrasa.phone || '',
        updatedAt: new Date().toISOString()
      };
      const filtered = list.filter(p => !(p && p.role === 'sadar'));
      localStorage.setItem(profilesKey, JSON.stringify([sadarEntry, ...filtered]));
      localStorage.setItem(sessionKey, JSON.stringify(sadarEntry));
      localStorage.setItem('smart_room_user_session', JSON.stringify(sadarEntry));
    } catch (e) {
      console.error(e);
    }
  };

  const handleClearAdminSession = (code) => {
    const codeUpper = (code || '').trim().toUpperCase();
    const updated = { ...authenticatedAdmins };
    delete updated[code];
    delete updated[codeUpper];
    setAuthenticatedAdmins(updated);
    try {
      sessionStorage.setItem('smart_room_admins', JSON.stringify(updated));
      localStorage.setItem(ADMIN_PERSIST_KEY, JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }
  };



  // Determine current active role and entity
  let currentRole = 'superadmin';
  let activeMadrasa = null;
  let activeTeacher = null;
  let activeStudent = null;

  if (routeState.madrasa) {
    activeMadrasa = madrasas.find(m => (m.code || '').toUpperCase() === routeState.madrasa.toUpperCase()) || {
      code: routeState.madrasa,
      name: `Madrasa (${routeState.madrasa})`
    };
  }

  if (routeState.teacher) {
    currentRole = 'teacher';
    activeTeacher = teachers.find(t => t.id === routeState.teacher);
  } else if (routeState.student) {
    currentRole = 'student';
    activeStudent = students.find(s => s.id === routeState.student);
  } else if (routeState.role === 'madrasa_admin') {
    currentRole = 'madrasa_admin';
  } else if (routeState.join) {
    currentRole = 'join';
  }

  // Dynamically update PWA manifest & title + preserve launch context whenever route or entity updates
  useEffect(() => {
    if (routeState.madrasa && routeState.view !== 'superadmin' && routeState.role !== 'superadmin') {
      savePwaContext(routeState);
    }
    updateDynamicManifest({
      routeState,
      activeMadrasa,
      activeTeacher,
      activeStudent
    });
  }, [
    routeState.madrasa,
    routeState.role,
    routeState.join,
    routeState.teacher,
    routeState.student,
    routeState.view,
    routeState.roleWindow,
    routeState.isSadarViewing,
    activeMadrasa?.name,
    activeTeacher?.name,
    activeStudent?.name
  ]);

  // Render view router
  const renderCurrentView = () => {
    // 1. Single Join Link Landing Page
    if (routeState.join && routeState.madrasa) {
      return (
        <JoinLandingPage
          madrasaCode={routeState.madrasa}
          initialRoleWindow={routeState.roleWindow}
          onClearAdminSession={handleClearAdminSession}
          onNavigate={navigateTo}
        />
      );
    }

    // 2. Usthad Portal
    if (routeState.teacher && routeState.madrasa) {
      return (
        <UsthadPortal
          madrasaCode={routeState.madrasa}
          teacherId={routeState.teacher}
          isSadarViewing={routeState.isSadarViewing}
          onBackToMadrasaAdmin={() => navigateTo({ view: 'madrasa_admin', madrasaCode: routeState.madrasa })}
          onNavigate={navigateTo}
        />
      );
    }

    // 3. Student / Parent Portal
    if (routeState.student && routeState.madrasa) {
      return (
        <StudentPortal
          madrasaCode={routeState.madrasa}
          studentId={routeState.student}
          onNavigate={navigateTo}
        />
      );
    }

    // 4. Madrasa Admin Portal
    if (routeState.role === 'madrasa_admin' && routeState.madrasa) {
      const isAuth = authenticatedAdmins[routeState.madrasa];
      if (!isAuth) {
        return (
          <MadrasaAdminLoginGate
            madrasaCode={routeState.madrasa}
            onLoginSuccess={handleAdminLoginSuccess}
            onBackToSuperAdmin={() => navigateTo({ view: 'superadmin' })}
          />
        );
      }

      return (
        <MadrasaAdminDashboard
          madrasa={activeMadrasa}
          onNavigate={navigateTo}
        />
      );
    }

    // 5. Default / Fallback: Super Admin Portal
    return (
      <SuperAdminPortal
        onNavigate={navigateTo}
      />
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAF9] flex flex-col font-['Plus_Jakarta_Sans',sans-serif]">
      {/* Top Navbar */}
      <TopNavBar
        currentRole={currentRole}
        currentMadrasa={activeMadrasa}
        currentTeacher={activeTeacher}
        currentStudent={activeStudent}
        onNavigate={navigateTo}
      />

      {/* Main View */}
      <main className="flex-1">
        {renderCurrentView()}
      </main>

      {/* Floating Real-Time Toast */}
      <Toast toast={toastMessage} onClose={() => showToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <DataProvider>
      <AppContent />
    </DataProvider>
  );
}
