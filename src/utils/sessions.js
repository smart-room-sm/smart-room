/**
 * Unified Cross-Madrasa Multi-Role Session Utilities
 * Persists and retrieves Main Admin, Sadar Usthad, Class Usthad, and Student profiles
 * across all Madrasas on the device so "Welcome back" & "Switch Account" work globally.
 */

export const UNIFIED_SESSIONS_KEY = 'smart_room_unified_sessions';
export const SUPERADMIN_AUTH_KEY = 'smart_room_superadmin_auth';
export const LEGACY_ADMINS_KEY = 'smart_room_admins_persist';

export function normalizePhone(p) {
  if (!p) return '';
  let digits = String(p).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('91') && digits.length > 10) {
    digits = digits.slice(2);
  }
  digits = digits.replace(/^0+/, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function phonesMatch(p1, p2) {
  const n1 = normalizePhone(p1);
  const n2 = normalizePhone(p2);
  if (!n1 || !n2) return false;
  if (n1 === n2) return true;
  if (n1.length >= 8 && n2.length >= 8) {
    return n1.endsWith(n2) || n2.endsWith(n1);
  }
  return false;
}

export function isRecordRemoved(record) {
  return String(record?.status || '').trim().toLowerCase() === 'removed';
}

export function isRecordApproved(record) {
  if (!record || isRecordRemoved(record)) return false;
  if (record.approved === true || record.isApproved === true) return true;
  const statusNorm = String(record.status || '').trim().toLowerCase();
  const approvalNorm = String(record.approvalStatus || '').trim().toLowerCase();
  return (
    statusNorm === 'approved' ||
    statusNorm === 'active' ||
    approvalNorm === 'approved' ||
    approvalNorm === 'active'
  );
}

export function isRecordRejected(record) {
  if (!record || isRecordApproved(record)) return false;
  const statusNorm = String(record.status || '').trim().toLowerCase();
  const approvalNorm = String(record.approvalStatus || '').trim().toLowerCase();
  return (
    statusNorm === 'rejected' ||
    statusNorm === 'inactive' ||
    statusNorm === 'declined' ||
    approvalNorm === 'rejected' ||
    approvalNorm === 'declined'
  );
}

export function isRecordPending(record) {
  if (!record || isRecordRemoved(record)) return false;
  return !isRecordApproved(record) && !isRecordRejected(record);
}

export function getNormalizedApprovalStatus(record) {
  if (!record || isRecordRemoved(record)) return 'removed';
  if (isRecordApproved(record)) return 'approved';
  if (isRecordRejected(record)) return 'rejected';
  return 'pending';
}

export function normalizeName(n) {
  if (!n) return '';
  return String(n).trim().toLowerCase().replace(/\s+/g, ' ');
}

export function nameTokensMatch(name1, name2) {
  const n1 = normalizeName(name1);
  const n2 = normalizeName(name2);
  if (!n1 || !n2) return false;
  if (n1 === n2 || n1.includes(n2) || n2.includes(n1)) return true;
  const words1 = n1.split(' ').filter(w => w.length > 2);
  const words2 = n2.split(' ').filter(w => w.length > 2);
  if (words1.length > 0 && words2.length > 0) {
    return words1.some(w1 => words2.some(w2 => w1.includes(w2) || w2.includes(w1)));
  }
  const all1 = n1.split(' ').filter(Boolean);
  const all2 = n2.split(' ').filter(Boolean);
  return all1.some(w1 => all2.some(w2 => w1 === w2));
}

function isSameProfile(a, b) {
  if (!a || !b) return false;
  if (a.role !== b.role) return false;
  if (a.role === 'superadmin') return true;
  const madA = (a.madrasaCode || '').trim().toUpperCase();
  const madB = (b.madrasaCode || '').trim().toUpperCase();
  if (madA !== madB) return false;
  if (a.recordId && b.recordId && a.recordId === b.recordId) return true;
  return !!(phonesMatch(a.phone, b.phone) && nameTokensMatch(a.name, b.name));
}

function sanitizeProfileEntry(entry) {
  if (!entry || !entry.role) return null;
  if (!['superadmin', 'sadar', 'usthad', 'student'].includes(entry.role)) return null;
  const madrasaCode =
    entry.role === 'superadmin'
      ? 'ALL'
      : (entry.madrasaCode || '').trim().toUpperCase();
  if (entry.role !== 'superadmin' && !madrasaCode) return null;

  const isPrivileged = entry.role === 'superadmin' || entry.role === 'sadar';
  const normalizedStatus = isPrivileged
    ? 'approved'
    : isRecordApproved(entry)
      ? 'approved'
      : isRecordRejected(entry)
        ? 'rejected'
        : 'pending';

  return {
    role: entry.role,
    madrasaCode,
    madrasaName: entry.madrasaName || (entry.role === 'superadmin' ? 'Main Managing System' : ''),
    recordId: entry.recordId || (entry.role === 'superadmin' ? 'SUPERADMIN' : madrasaCode),
    name: entry.name || (entry.role === 'superadmin' ? 'Main Admin' : 'User'),
    phone: entry.phone || '',
    photo_url: entry.photo_url || null,
    ...(Array.isArray(entry.classes) ? { classes: entry.classes } : {}),
    status: normalizedStatus,
    approved: normalizedStatus === 'approved',
    updatedAt: entry.updatedAt || new Date().toISOString()
  };
}

/**
 * Read ALL saved profiles across Main Admin and every Madrasa on this device,
 * automatically merging any legacy `smart_room_sessions_<CODE>` lists.
 */
export function readAllSavedSessions() {
  if (typeof window === 'undefined') return [];
  try {
    const merged = [];
    const pushUnique = (rawEntry) => {
      const clean = sanitizeProfileEntry(rawEntry);
      if (!clean) return;
      const idx = merged.findIndex(m => isSameProfile(m, clean));
      if (idx === -1) {
        merged.push(clean);
      } else {
        const existing = merged[idx];
        const existingApproved = existing.approved === true || existing.status === 'approved';
        const cleanApproved = clean.approved === true || clean.status === 'approved';
        const finalApproved = existingApproved || cleanApproved;
        const newerTimestamp =
          (clean.updatedAt || '') > (existing.updatedAt || '') ? clean.updatedAt : existing.updatedAt;
        // Never overwrite an approved status with an older pending status
        const base = existingApproved && !cleanApproved ? clean : existing;
        const top = existingApproved && !cleanApproved ? existing : clean;
        merged[idx] = {
          ...base,
          ...top,
          madrasaName: clean.madrasaName || existing.madrasaName,
          photo_url: clean.photo_url || existing.photo_url,
          ...(clean.classes || existing.classes ? { classes: clean.classes || existing.classes } : {}),
          status: finalApproved ? 'approved' : top.status,
          approved: finalApproved,
          updatedAt: newerTimestamp || top.updatedAt
        };
      }
    };

    // 1. Unified list first (preserves user order)
    const rawUnified = localStorage.getItem(UNIFIED_SESSIONS_KEY);
    if (rawUnified) {
      const parsed = JSON.parse(rawUnified);
      if (Array.isArray(parsed)) {
        parsed.forEach(pushUnique);
      }
    }

    // 2. Legacy per-madrasa profile lists & single sessions
    const allKeys = Object.keys(localStorage);
    for (const key of allKeys) {
      if (key.startsWith('smart_room_sessions_')) {
        const madCode = key.replace('smart_room_sessions_', '').trim().toUpperCase();
        const val = localStorage.getItem(key);
        if (!val) continue;
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) {
          parsed.forEach(item => pushUnique({ ...item, madrasaCode: item?.madrasaCode || madCode }));
        }
      } else if (key.startsWith('smart_room_session_')) {
        const madCode = key.replace('smart_room_session_', '').trim().toUpperCase();
        const val = localStorage.getItem(key);
        if (!val) continue;
        const parsed = JSON.parse(val);
        if (parsed && typeof parsed === 'object') {
          pushUnique({ ...parsed, madrasaCode: parsed.madrasaCode || madCode });
        }
      }
    }

    // 3. Active single session fallback
    const rawUserSession = localStorage.getItem('smart_room_user_session');
    if (rawUserSession) {
      pushUnique(JSON.parse(rawUserSession));
    }

    // 4. Superadmin persisted auth flag ensures MAIN ADMIN profile is present
    if (localStorage.getItem(SUPERADMIN_AUTH_KEY) === 'true') {
      pushUnique({
        role: 'superadmin',
        madrasaCode: 'ALL',
        madrasaName: 'Main Managing System',
        recordId: 'SUPERADMIN',
        name: 'Main Admin',
        phone: '9744905093'
      });
    }

    localStorage.setItem(UNIFIED_SESSIONS_KEY, JSON.stringify(merged));
    return merged;
  } catch (e) {
    console.error('Failed reading unified sessions:', e);
    return [];
  }
}

/**
 * Save or update a profile into the unified sessions list and per-madrasa list.
 */
export function upsertSavedSession(rawEntry, makeActive = true) {
  if (typeof window === 'undefined') return [];
  const clean = sanitizeProfileEntry(rawEntry);
  if (!clean) return readAllSavedSessions();

  try {
    const existing = readAllSavedSessions();
    const filtered = existing.filter(item => !isSameProfile(item, clean));
    const updatedUnified = [{ ...clean, updatedAt: new Date().toISOString() }, ...filtered];
    localStorage.setItem(UNIFIED_SESSIONS_KEY, JSON.stringify(updatedUnified));

    if (clean.role !== 'superadmin' && clean.madrasaCode) {
      const perMadrasaKey = `smart_room_sessions_${clean.madrasaCode}`;
      const existingLocalRaw = localStorage.getItem(perMadrasaKey);
      const existingLocal = existingLocalRaw ? JSON.parse(existingLocalRaw) : [];
      const localList = Array.isArray(existingLocal) ? existingLocal : [];
      const filteredLocal = localList.filter(item => !isSameProfile({ ...item, madrasaCode: clean.madrasaCode }, clean));
      localStorage.setItem(perMadrasaKey, JSON.stringify([clean, ...filteredLocal]));

      if (makeActive) {
        localStorage.setItem(`smart_room_session_${clean.madrasaCode}`, JSON.stringify(clean));
        localStorage.setItem('smart_room_user_session', JSON.stringify(clean));
      }
    } else if (clean.role === 'superadmin' && makeActive) {
      localStorage.setItem(SUPERADMIN_AUTH_KEY, 'true');
      localStorage.setItem('smart_room_user_session', JSON.stringify(clean));
    }

    return updatedUnified;
  } catch (e) {
    console.error('Failed upserting unified session:', e);
    return [];
  }
}

/**
 * Replace entire unified session list (e.g., after Firestore pruning).
 */
export function writeUnifiedSessions(list) {
  if (typeof window === 'undefined') return;
  try {
    const cleanList = Array.isArray(list) ? list : [];
    localStorage.setItem(UNIFIED_SESSIONS_KEY, JSON.stringify(cleanList));

    // Keep per-madrasa session lists & active session pointers synced with latest status/metadata
    const madrasasMap = {};
    cleanList.forEach(item => {
      if (!item || item.role === 'superadmin') return;
      const code = (item.madrasaCode || '').trim().toUpperCase();
      if (!code || code === 'ALL') return;
      if (!madrasasMap[code]) madrasasMap[code] = [];
      madrasasMap[code].push(item);
    });

    const allKeys = Object.keys(localStorage);
    for (const key of allKeys) {
      if (key.startsWith('smart_room_sessions_')) {
        const code = key.replace('smart_room_sessions_', '').trim().toUpperCase();
        localStorage.setItem(key, JSON.stringify(madrasasMap[code] || []));
      } else if (key.startsWith('smart_room_session_')) {
        const code = key.replace('smart_room_session_', '').trim().toUpperCase();
        const rawActive = localStorage.getItem(key);
        if (rawActive) {
          const parsed = JSON.parse(rawActive);
          const match = (madrasasMap[code] || []).find(item => isSameProfile(item, { ...parsed, madrasaCode: code }));
          if (match) {
            localStorage.setItem(key, JSON.stringify(match));
          } else {
            localStorage.removeItem(key);
          }
        }
      }
    }

    const rawUserSession = localStorage.getItem('smart_room_user_session');
    if (rawUserSession) {
      const parsed = JSON.parse(rawUserSession);
      const match = cleanList.find(item => isSameProfile(item, parsed));
      if (match) {
        localStorage.setItem('smart_room_user_session', JSON.stringify(match));
      } else {
        localStorage.removeItem('smart_room_user_session');
      }
    }
  } catch (e) {
    console.error('Failed writing unified sessions:', e);
  }
}

/**
 * Remove a specific saved profile from unified & per-madrasa storage.
 */
export function removeSavedSession(profileToRemove) {
  if (typeof window === 'undefined' || !profileToRemove) return [];
  try {
    const current = readAllSavedSessions();
    const updated = current.filter(item => !isSameProfile(item, profileToRemove));
    localStorage.setItem(UNIFIED_SESSIONS_KEY, JSON.stringify(updated));

    const madCode = (profileToRemove.madrasaCode || '').trim().toUpperCase();
    if (profileToRemove.role === 'superadmin') {
      localStorage.removeItem(SUPERADMIN_AUTH_KEY);
    } else if (madCode && madCode !== 'ALL') {
      const perMadrasaKey = `smart_room_sessions_${madCode}`;
      const existingLocalRaw = localStorage.getItem(perMadrasaKey);
      if (existingLocalRaw) {
        const localList = JSON.parse(existingLocalRaw);
        if (Array.isArray(localList)) {
          const nextLocal = localList.filter(item =>
            !isSameProfile({ ...item, madrasaCode: item?.madrasaCode || madCode }, profileToRemove)
          );
          localStorage.setItem(perMadrasaKey, JSON.stringify(nextLocal));
        }
      }

      const activeMadRaw = localStorage.getItem(`smart_room_session_${madCode}`);
      if (activeMadRaw) {
        const activeMad = JSON.parse(activeMadRaw);
        if (isSameProfile({ ...activeMad, madrasaCode: activeMad?.madrasaCode || madCode }, profileToRemove)) {
          localStorage.removeItem(`smart_room_session_${madCode}`);
        }
      }
    }

    const activeUserRaw = localStorage.getItem('smart_room_user_session');
    if (activeUserRaw) {
      const activeUser = JSON.parse(activeUserRaw);
      if (isSameProfile(activeUser, profileToRemove)) {
        localStorage.removeItem('smart_room_user_session');
      }
    }

    return updated;
  } catch (e) {
    console.error('Failed removing unified session:', e);
    return [];
  }
}

/**
 * Clear active auto-entry pointer when user explicitly clicks Switch Account.
 * Saved profile cards remain intact for 1-click re-entry.
 */
export function clearActiveUserSession(madrasaCode) {
  if (typeof window === 'undefined') return;
  try {
    if (madrasaCode) {
      localStorage.removeItem(`smart_room_session_${madrasaCode.trim().toUpperCase()}`);
    }
    localStorage.removeItem('smart_room_user_session');
  } catch (e) {
    console.error('Failed clearing active session:', e);
  }
}

/**
 * Migrate any saved device sessions / admin auth / PWA context when Main Admin changes a Madrasa Code.
 */
export function migrateLocalSessionMadrasaCode(oldCodeRaw, newCodeRaw, madrasaName) {
  if (typeof window === 'undefined') return;
  const oldCode = (oldCodeRaw || '').trim().toUpperCase();
  const newCode = (newCodeRaw || '').trim().toUpperCase();
  if (!oldCode || !newCode || oldCode === newCode) return;

  try {
    // 1. Unified sessions
    const unified = readAllSavedSessions();
    const updatedUnified = unified.map(item => {
      if ((item.madrasaCode || '').trim().toUpperCase() === oldCode) {
        return {
          ...item,
          madrasaCode: newCode,
          madrasaName: madrasaName || item.madrasaName,
          recordId: item.role === 'sadar' ? newCode : item.recordId,
          updatedAt: new Date().toISOString()
        };
      }
      return item;
    });
    localStorage.setItem(UNIFIED_SESSIONS_KEY, JSON.stringify(updatedUnified));

    // 2. Per-madrasa sessions list
    const oldListRaw = localStorage.getItem(`smart_room_sessions_${oldCode}`);
    if (oldListRaw) {
      const oldList = JSON.parse(oldListRaw);
      if (Array.isArray(oldList)) {
        const migrated = oldList.map(item => ({
          ...item,
          madrasaCode: newCode,
          madrasaName: madrasaName || item.madrasaName,
          recordId: item.role === 'sadar' ? newCode : item.recordId
        }));
        localStorage.setItem(`smart_room_sessions_${newCode}`, JSON.stringify(migrated));
      }
      localStorage.removeItem(`smart_room_sessions_${oldCode}`);
    }

    // 3. Single active per-madrasa session & smart_room_user_session
    const oldActiveRaw = localStorage.getItem(`smart_room_session_${oldCode}`);
    if (oldActiveRaw) {
      const activeObj = JSON.parse(oldActiveRaw);
      localStorage.setItem(`smart_room_session_${newCode}`, JSON.stringify({ ...activeObj, madrasaCode: newCode }));
      localStorage.removeItem(`smart_room_session_${oldCode}`);
    }

    const userSessRaw = localStorage.getItem('smart_room_user_session');
    if (userSessRaw) {
      const userSess = JSON.parse(userSessRaw);
      if ((userSess.madrasaCode || '').trim().toUpperCase() === oldCode) {
        localStorage.setItem('smart_room_user_session', JSON.stringify({ ...userSess, madrasaCode: newCode }));
      }
    }

    // 4. Sadar admin persisted auth keys
    const adminsRaw = localStorage.getItem(LEGACY_ADMINS_KEY);
    if (adminsRaw) {
      const adminsObj = JSON.parse(adminsRaw);
      if (adminsObj && (adminsObj[oldCode] || adminsObj[oldCodeRaw])) {
        delete adminsObj[oldCode];
        delete adminsObj[oldCodeRaw];
        adminsObj[newCode] = true;
        localStorage.setItem(LEGACY_ADMINS_KEY, JSON.stringify(adminsObj));
      }
    }

    // 5. PWA launch context
    const pwaRaw = localStorage.getItem('smart_room_pwa_context');
    if (pwaRaw) {
      const pwa = JSON.parse(pwaRaw);
      if ((pwa.madrasa || '').trim().toUpperCase() === oldCode) {
        pwa.madrasa = newCode;
        if (pwa.url) {
          pwa.url = pwa.url.replace(`madrasa=${oldCode}`, `madrasa=${newCode}`).replace(`madrasa=${oldCodeRaw}`, `madrasa=${newCode}`);
        }
        localStorage.setItem('smart_room_pwa_context', JSON.stringify(pwa));
      }
    }
  } catch (e) {
    console.error('Failed migrating local session madrasa code:', e);
  }
}
