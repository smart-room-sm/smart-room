/**
 * PWA Context Persistence & Dynamic Manifest Utilities
 * Ensures that installing or launching SMART ROOM as a PWA from a Madrasa link,
 * Sadar Usthad portal, Class Usthad portal, Student portal, or Welcome/Start window
 * always restores that exact Madrasa/portal context instead of defaulting to Super Admin.
 */

export const PWA_CONTEXT_KEY = 'smart_room_pwa_context';
export const ADMIN_PERSIST_KEY = 'smart_room_admins_persist';

let activeManifestBlobUrl = null;

/**
 * Build a clean relative URL path + query string from route parameters.
 */
export function buildRouteUrl({ madrasa, role, join, teacher, student, isSadarViewing, roleWindow, view, fromSuperAdmin }) {
  if (view === 'accounts') {
    const params = new URLSearchParams();
    params.set('view', 'accounts');
    if (madrasa) params.set('madrasa', madrasa);
    if (fromSuperAdmin) params.set('from', 'superadmin');
    if (roleWindow === 'sadar' || roleWindow === 'usthad' || roleWindow === 'student') {
      params.set('role_window', roleWindow);
    }
    return `/?${params.toString()}`;
  }
  if (view === 'superadmin' || role === 'superadmin') {
    return '/?view=superadmin';
  }
  if (!madrasa) {
    return '/';
  }

  const params = new URLSearchParams();
  params.set('madrasa', madrasa);

  if (role === 'madrasa_admin' || view === 'madrasa_admin') {
    params.set('role', 'madrasa_admin');
  } else if (teacher || view === 'teacher') {
    if (teacher) params.set('teacher', teacher);
    if (isSadarViewing) params.set('sadar_view', 'true');
  } else if (student || view === 'student') {
    if (student) params.set('student', student);
  } else {
    params.set('join', 'true');
    if (fromSuperAdmin) params.set('from', 'superadmin');
    if (roleWindow === 'sadar' || roleWindow === 'usthad' || roleWindow === 'student') {
      params.set('role_window', roleWindow);
    }
  }

  return `/?${params.toString()}`;
}

/**
 * Persist the active Madrasa / Portal / Role context to localStorage.
 */
export function savePwaContext(route) {
  if (!route || !route.madrasa || route.view === 'superadmin' || route.role === 'superadmin' || route.view === 'accounts') {
    return;
  }

  try {
    const url = buildRouteUrl(route);
    const payload = {
      madrasa: route.madrasa,
      role: route.role || null,
      join: !!route.join || (!route.role && !route.teacher && !route.student),
      teacher: route.teacher || null,
      student: route.student || null,
      isSadarViewing: !!route.isSadarViewing,
      roleWindow: route.roleWindow || null,
      view: route.view || null,
      url,
      updatedAt: new Date().toISOString()
    };
    localStorage.setItem(PWA_CONTEXT_KEY, JSON.stringify(payload));
  } catch (e) {
    console.error('Failed saving PWA launch context:', e);
  }
}

/**
 * Clear saved PWA context (only when explicitly navigating to Super Admin).
 */
export function clearPwaContext() {
  try {
    localStorage.removeItem(PWA_CONTEXT_KEY);
  } catch (e) {
    console.error('Failed clearing PWA launch context:', e);
  }
}

/**
 * Check if a saved Madrasa / Portal / Session context exists when launched at root `/`.
 * Returns a routeState object or null if this is a clean Super Admin browser.
 */
export function resolveFallbackPwaContext() {
  try {
    // 1. Direct saved PWA portal context
    const rawContext = localStorage.getItem(PWA_CONTEXT_KEY);
    if (rawContext) {
      const parsed = JSON.parse(rawContext);
      if (parsed && parsed.madrasa) {
        const url = buildRouteUrl(parsed);
        return {
          madrasa: parsed.madrasa,
          role: parsed.role || null,
          join: !!parsed.join || (!parsed.role && !parsed.teacher && !parsed.student),
          teacher: parsed.teacher || null,
          student: parsed.student || null,
          view: parsed.view || null,
          isSadarViewing: !!parsed.isSadarViewing,
          roleWindow: parsed.roleWindow || null,
          url
        };
      }
    }

    // 2. Fallback: active user session
    const rawUserSession = localStorage.getItem('smart_room_user_session');
    if (rawUserSession) {
      const sess = JSON.parse(rawUserSession);
      if (sess && sess.madrasaCode) {
        const route = {
          madrasa: sess.madrasaCode,
          role: null,
          join: true,
          teacher: null,
          student: null,
          view: 'join',
          isSadarViewing: false,
          roleWindow: null
        };
        return { ...route, url: buildRouteUrl(route) };
      }
    }

    // 3. Fallback: scan per-madrasa session or saved profile keys
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      if (key.startsWith('smart_room_session_') || key.startsWith('smart_room_sessions_')) {
        const val = localStorage.getItem(key);
        if (!val) continue;
        const parsed = JSON.parse(val);
        const item = Array.isArray(parsed) ? parsed[0] : parsed;
        const code = item?.madrasaCode || key.replace(/^smart_room_sessions?_/, '');
        if (code && code !== 'ALL' && code.length >= 2) {
          const route = {
            madrasa: code,
            role: null,
            join: true,
            teacher: null,
            student: null,
            view: 'join',
            isSadarViewing: false,
            roleWindow: null
          };
          return { ...route, url: buildRouteUrl(route) };
        }
      }
    }

    // 4. Fallback: persisted Sadar Usthad login
    const rawAdmins = localStorage.getItem(ADMIN_PERSIST_KEY) || sessionStorage.getItem('smart_room_admins');
    if (rawAdmins) {
      const adminsObj = JSON.parse(rawAdmins);
      const madrasaCode = Object.keys(adminsObj || {}).find(k => adminsObj[k] === true);
      if (madrasaCode) {
        const route = {
          madrasa: madrasaCode,
          role: 'madrasa_admin',
          join: false,
          teacher: null,
          student: null,
          view: 'madrasa_admin',
          isSadarViewing: false,
          roleWindow: null
        };
        return { ...route, url: buildRouteUrl(route) };
      }
    }
  } catch (e) {
    console.error('Failed resolving fallback PWA context:', e);
  }
  return null;
}

/**
 * Dynamically update <link rel="manifest">, document.title, and iOS meta title
 * so installing the PWA preserves the exact Madrasa / Portal / Role start_url & name.
 */
export function updateDynamicManifest({ routeState, activeMadrasa, activeTeacher, activeStudent }) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  try {
    const origin = window.location.origin;
    const isExplicitSuperAdmin =
      routeState?.view === 'superadmin' || routeState?.role === 'superadmin';
    const madrasaCode = !isExplicitSuperAdmin ? routeState?.madrasa : null;
    const madrasaDisplay = activeMadrasa?.name || (madrasaCode ? `Madrasa ${madrasaCode}` : 'SMART ROOM');

    let relativeStartUrl = '/';
    let appName = 'SMART ROOM - Madrasa Management System';
    let shortName = 'SMART ROOM';

    if (madrasaCode) {
      relativeStartUrl = buildRouteUrl(routeState);

      if (routeState.role === 'madrasa_admin') {
        appName = `${madrasaDisplay} - Sadar Usthad Portal`;
        shortName = `${madrasaCode} Sadar`;
      } else if (routeState.teacher) {
        const tName = activeTeacher?.name;
        appName = tName ? `${tName} - ${madrasaDisplay}` : `${madrasaDisplay} - Usthad Portal`;
        shortName = tName ? tName.slice(0, 22) : `${madrasaCode} Usthad`;
      } else if (routeState.student) {
        const sName = activeStudent?.name;
        appName = sName ? `${sName} - ${madrasaDisplay}` : `${madrasaDisplay} - Student Portal`;
        shortName = sName ? sName.slice(0, 22) : `${madrasaCode} Student`;
      } else if (routeState.roleWindow === 'usthad') {
        appName = `${madrasaDisplay} - Usthad Portal`;
        shortName = `${madrasaCode} Usthad`;
      } else if (routeState.roleWindow === 'student') {
        appName = `${madrasaDisplay} - Student Portal`;
        shortName = `${madrasaCode} Student`;
      } else {
        appName = `${madrasaDisplay} - SMART ROOM`;
        shortName = madrasaCode.length <= 16 ? madrasaCode : 'SMART ROOM';
      }
    }

    const startUrl = `${origin}${relativeStartUrl}`;

    // Update page & iOS Home Screen title
    document.title = appName;
    const appleTitleEl = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (appleTitleEl) {
      appleTitleEl.setAttribute('content', shortName);
    }

    const manifestPayload = {
      id: startUrl,
      name: appName,
      short_name: shortName,
      description: `SMART ROOM Real-time Madrasa Portal${madrasaCode ? ` for ${madrasaDisplay}` : ''}`,
      start_url: startUrl,
      scope: `${origin}/`,
      display: 'standalone',
      background_color: '#071326',
      theme_color: '#042F24',
      orientation: 'portrait-primary',
      icons: [
        {
          src: `${origin}/logo-icon.jpg`,
          sizes: '192x192',
          type: 'image/jpeg',
          purpose: 'any maskable'
        },
        {
          src: `${origin}/logo-icon.jpg`,
          sizes: '512x512',
          type: 'image/jpeg',
          purpose: 'any maskable'
        }
      ]
    };

    let manifestLink = document.getElementById('app-manifest') || document.querySelector('link[rel="manifest"]');
    if (!manifestLink) {
      manifestLink = document.createElement('link');
      manifestLink.id = 'app-manifest';
      manifestLink.rel = 'manifest';
      document.head.appendChild(manifestLink);
    }

    const isLocalhost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';

    // Always generate a valid client-side Blob manifest for immediate synchronous browser/desktop install support,
    // or use HTTPS /api/manifest on online Vercel deployments so Google WebAPK can also fetch it externally.
    if (!isLocalhost && window.location.protocol === 'https:' && navigator.onLine) {
      const apiParams = new URLSearchParams({
        start_url: relativeStartUrl,
        name: appName,
        short_name: shortName
      });
      manifestLink.setAttribute('href', `/api/manifest?${apiParams.toString()}`);
    } else {
      const blob = new Blob([JSON.stringify(manifestPayload)], { type: 'application/manifest+json' });
      const blobUrl = URL.createObjectURL(blob);
      if (activeManifestBlobUrl) {
        URL.revokeObjectURL(activeManifestBlobUrl);
      }
      activeManifestBlobUrl = blobUrl;
      manifestLink.setAttribute('href', blobUrl);
    }
  } catch (e) {
    console.error('Failed updating dynamic manifest:', e);
  }
}
