import React, { useState, useEffect } from 'react';
import { DataProvider, useData } from './context/DataContext';
import TopNavBar from './components/TopNavBar';
import Toast from './components/Toast';
import SuperAdminPortal from './pages/SuperAdminPortal';
import SuperAdminLoginGate from './pages/SuperAdminLoginGate';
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
  updateDynamicManifest
} from './utils/pwaContext';
import {
  SUPERADMIN_AUTH_KEY,
  upsertSavedSession,
  removeSavedSession,
  clearActiveUserSession
} from './utils/sessions';

function AppContent() {
  const { madrasas, teachers, students, toastMessage, showToast } = useData();

  // Parse URL query parameters strictly.
  // Bare root `/` without `?madrasa=...` ALWAYS opens Main Admin (Super Admin Login Gate / Portal),
  // NEVER auto-redirecting to previously visited madrasa portals.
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
    const fromSuperAdmin = params.get('from') === 'superadmin';

    // Explicit Unified Account Switcher / Welcome Back view
    if (view === 'accounts') {
      return {
        madrasa: madrasa || null,
        role: null,
        join: true,
        teacher: null,
        student: null,
        view: 'accounts',
        roleWindow,
        isSadarViewing: false,
        fromSuperAdmin
      };
    }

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
        isSadarViewing: false,
        fromSuperAdmin: false
      };
    }

    // Explicit Madrasa URL (`?madrasa=...`) or Madrasa PWA start_url
    if (madrasa) {
      const parsedRoute = {
        madrasa,
        role,
        join: isJoinParam || (!!madrasa && !role && !teacher && !student),
        teacher,
        student,
        view,
        roleWindow,
        isSadarViewing,
        fromSuperAdmin
      };
      savePwaContext(parsedRoute);
      return parsedRoute;
    }

    // Bare root `/` without `?madrasa=...`: always route to Main Admin (Super Admin gate / portal)
    return {
      madrasa: null,
      role: 'superadmin',
      join: false,
      teacher: null,
      student: null,
      view: 'superadmin',
      roleWindow: null,
      isSadarViewing: false,
      fromSuperAdmin: false
    };
  };

  const [routeState, setRouteState] = useState(getUrlParams);

  // Main Admin (Super Admin) authenticated state persisted in localStorage
  const [isSuperAdminAuth, setIsSuperAdminAuth] = useState(() => {
    try {
      return localStorage.getItem(SUPERADMIN_AUTH_KEY) === 'true';
    } catch {
      return false;
    }
  });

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
  const navigateTo = ({ view, madrasaCode, teacherId, studentId, isJoin, isSadarViewing, roleWindow, fromSuperAdmin }) => {
    if (view === 'accounts') {
      const accountsRoute = {
        madrasa: madrasaCode || null,
        role: null,
        join: true,
        teacher: null,
        student: null,
        view: 'accounts',
        roleWindow: roleWindow || null,
        isSadarViewing: false,
        fromSuperAdmin: !!fromSuperAdmin
      };
      const newUrl = buildRouteUrl(accountsRoute);
      window.history.pushState({}, '', newUrl);
      setRouteState(accountsRoute);
      return;
    }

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
        isSadarViewing: false,
        fromSuperAdmin: false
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
      isSadarViewing: !!isSadarViewing,
      fromSuperAdmin: !!fromSuperAdmin
    };

    const newUrl = buildRouteUrl(nextRoute);
    window.history.pushState({}, '', newUrl);
    savePwaContext(nextRoute);
    setRouteState(nextRoute);
  };

  const handleSuperAdminLoginSuccess = (adminInfo = {}) => {
    setIsSuperAdminAuth(true);
    try {
      localStorage.setItem(SUPERADMIN_AUTH_KEY, 'true');
      upsertSavedSession({
        role: 'superadmin',
        madrasaCode: 'ALL',
        madrasaName: 'Main Managing System',
        recordId: 'SUPERADMIN',
        name: adminInfo.name || 'Main Admin',
        phone: adminInfo.phone || '9744905093'
      }, true);
    } catch (e) {
      console.error(e);
    }
  };

  const handleClearSuperAdminSession = () => {
    setIsSuperAdminAuth(false);
    try {
      removeSavedSession({ role: 'superadmin' });
      localStorage.removeItem(SUPERADMIN_AUTH_KEY);
    } catch (e) {
      console.error(e);
    }
  };

  const handleAdminLoginSuccess = (madrasa) => {
    const codeUpper = (madrasa.code || '').trim().toUpperCase();
    const updated = { ...authenticatedAdmins, [madrasa.code]: true, [codeUpper]: true };
    setAuthenticatedAdmins(updated);
    try {
      sessionStorage.setItem('smart_room_admins', JSON.stringify(updated));
      localStorage.setItem(ADMIN_PERSIST_KEY, JSON.stringify(updated));

      // Also save Sadar Usthad profile into unified "Welcome back" device sessions list
      upsertSavedSession({
        role: 'sadar',
        madrasaCode: codeUpper,
        recordId: codeUpper,
        name: madrasa.sadar_name || 'Sadar Usthad',
        madrasaName: madrasa.name || `Madrasa ${codeUpper}`,
        phone: madrasa.phone || ''
      }, true);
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
      clearActiveUserSession(codeUpper);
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
    const reqMadUpper = routeState.madrasa.toUpperCase();
    const matchedMad =
      madrasas.find(m => (m.code || '').toUpperCase() === reqMadUpper) ||
      madrasas.find(m => (m.previous_code || '').toUpperCase() === reqMadUpper);
    activeMadrasa = matchedMad || {
      code: routeState.madrasa,
      name: `Madrasa (${routeState.madrasa})`
    };
  }

  // Keep browser URL synced if activeMadrasa code was renamed by Main Admin
  useEffect(() => {
    if (
      routeState.madrasa &&
      activeMadrasa?.code &&
      activeMadrasa.code.toUpperCase() !== routeState.madrasa.toUpperCase()
    ) {
      const updatedRoute = { ...routeState, madrasa: activeMadrasa.code };
      const updatedUrl = buildRouteUrl(updatedRoute);
      try {
        window.history.replaceState({}, '', updatedUrl);
      } catch (e) {
        console.error(e);
      }
      setRouteState(updatedRoute);
    }
  }, [routeState.madrasa, activeMadrasa?.code]);

  if (routeState.teacher) {
    currentRole = 'teacher';
    activeTeacher = teachers.find(t => t.id === routeState.teacher);
  } else if (routeState.student) {
    currentRole = 'student';
    activeStudent = students.find(s => s.id === routeState.student);
  } else if (routeState.role === 'madrasa_admin') {
    currentRole = 'madrasa_admin';
  } else if (routeState.view === 'accounts' || routeState.join) {
    currentRole = 'join';
  }

  // Dynamically update PWA manifest & title + preserve launch context whenever route or entity updates
  useEffect(() => {
    if (routeState.madrasa && routeState.view !== 'superadmin' && routeState.role !== 'superadmin' && routeState.view !== 'accounts') {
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
    // 1. Unified Welcome Back / Join Link Landing Page (cross-madrasa or scoped)
    if (routeState.view === 'accounts' || (routeState.join && (routeState.madrasa || routeState.fromSuperAdmin))) {
      return (
        <JoinLandingPage
          madrasaCode={routeState.madrasa || ''}
          initialRoleWindow={routeState.roleWindow}
          isMainAdminContext={!!routeState.fromSuperAdmin}
          isAccountSwitcher={routeState.view === 'accounts'}
          onAuthenticateSuperAdmin={handleSuperAdminLoginSuccess}
          onAuthenticateSadar={handleAdminLoginSuccess}
          onClearAdminSession={handleClearAdminSession}
          onClearSuperAdminSession={handleClearSuperAdminSession}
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

    // 5. Default / Fallback: Super Admin Portal (Protected by Main Admin Login Gate)
    if (!isSuperAdminAuth) {
      return (
        <SuperAdminLoginGate
          onLoginSuccess={handleSuperAdminLoginSuccess}
          onOpenSavedAccounts={() => navigateTo({ view: 'accounts', fromSuperAdmin: false })}
        />
      );
    }

    return (
      <SuperAdminPortal
        onNavigate={navigateTo}
        onLockSuperAdmin={() => {
          handleClearSuperAdminSession();
          showToast('Main Admin locked. Sign in again to access.');
          navigateTo({ view: 'superadmin' });
        }}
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
