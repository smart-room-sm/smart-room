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

function AppContent() {
  const { madrasas, teachers, students, toastMessage, showToast } = useData();

  // Parse URL query parameters
  const getUrlParams = () => {
    const params = new URLSearchParams(window.location.search);
    return {
      madrasa: params.get('madrasa') || null,
      role: params.get('role') || null,
      join: params.get('join') === 'true',
      teacher: params.get('teacher') || null,
      student: params.get('student') || null,
      view: params.get('view') || null,
      isSadarViewing: params.get('sadar_view') === 'true'
    };
  };

  const [routeState, setRouteState] = useState(getUrlParams());

  // Madrasa Admin authenticated session: { [madrasaCode]: true }
  const [authenticatedAdmins, setAuthenticatedAdmins] = useState(() => {
    try {
      const stored = sessionStorage.getItem('smart_room_admins');
      return stored ? JSON.parse(stored) : {};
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
  const navigateTo = ({ view, madrasaCode, teacherId, studentId, isJoin, isSadarViewing }) => {
    const params = new URLSearchParams();

    if (view === 'superadmin') {
      window.history.pushState({}, '', window.location.pathname);
      setRouteState({
        madrasa: null,
        role: null,
        join: false,
        teacher: null,
        student: null,
        view: 'superadmin',
        isSadarViewing: false
      });
      return;
    }

    if (madrasaCode) params.set('madrasa', madrasaCode);

    if (view === 'madrasa_admin') {
      params.set('role', 'madrasa_admin');
    } else if (isJoin || view === 'join') {
      params.set('join', 'true');
    } else if (teacherId || view === 'teacher') {
      params.set('teacher', teacherId);
      if (isSadarViewing) params.set('sadar_view', 'true');
    } else if (studentId || view === 'student') {
      params.set('student', studentId);
    }

    const newUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.pushState({}, '', newUrl);

    setRouteState({
      madrasa: madrasaCode || null,
      role: view === 'madrasa_admin' ? 'madrasa_admin' : null,
      join: isJoin || view === 'join',
      teacher: teacherId || null,
      student: studentId || null,
      view: view || null,
      isSadarViewing: !!isSadarViewing
    });
  };

  const handleAdminLoginSuccess = (madrasa) => {
    const updated = { ...authenticatedAdmins, [madrasa.code]: true };
    setAuthenticatedAdmins(updated);
    try {
      sessionStorage.setItem('smart_room_admins', JSON.stringify(updated));
    } catch (e) {
      console.error(e);
    }
  };

  const handleAdminLogout = () => {
    if (routeState.madrasa) {
      const code = routeState.madrasa;
      const updated = { ...authenticatedAdmins, [code]: false };
      setAuthenticatedAdmins(updated);
      try {
        sessionStorage.setItem('smart_room_admins', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
      // Return to Madrasa Admin Login Gate for this institution so Sadar Usthad never sees Super Admin
      navigateTo({ view: 'madrasa_admin', madrasaCode: code });
      return;
    }
    navigateTo({ view: 'superadmin' });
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

  // Render view router
  const renderCurrentView = () => {
    // 1. Single Join Link Landing Page
    if (routeState.join && routeState.madrasa) {
      return (
        <JoinLandingPage
          madrasaCode={routeState.madrasa}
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
          onLogout={handleAdminLogout}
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
        onLogout={currentRole === 'madrasa_admin' ? handleAdminLogout : null}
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
