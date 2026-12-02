import React, { useState, useEffect, useRef } from 'react';
import { useData } from '../context/DataContext';
import { BrandLogo } from '../components/BrandLogo';
import Avatar from '../components/Avatar';
import {
  normalizePhone,
  phonesMatch,
  normalizeName,
  nameTokensMatch,
  isRecordApproved,
  isRecordRejected,
  isRecordRemoved,
  getNormalizedApprovalStatus,
  readAllSavedSessions,
  upsertSavedSession,
  writeUnifiedSessions,
  removeSavedSession,
  clearActiveUserSession,
  SUPERADMIN_AUTH_KEY
} from '../utils/sessions';
import {
  UserCheck, GraduationCap, School, Plus, Trash2, CheckCircle2,
  Phone, ArrowRight, ArrowLeft, Sparkles, AlertCircle, Clock, Search,
  LogIn, RefreshCw, LogOut, X, ShieldCheck, Lock, KeyRound, Edit3, Check
} from 'lucide-react';
import confetti from 'canvas-confetti';

export default function JoinLandingPage({
  madrasaCode = '',
  initialRoleWindow,
  isMainAdminContext = false,
  isAccountSwitcher = false,
  onAuthenticateSuperAdmin,
  onAuthenticateSadar,
  onClearAdminSession,
  onClearSuperAdminSession,
  onNavigate
}) {
  const {
    madrasas,
    teachers,
    students,
    loading,
    dataLoaded,
    registerUsthad,
    registerStudent,
    showToast
  } = useData();

  // Editable target Madrasa Code (pre-filled from link if available, editable with live Firestore lookup)
  const initialCodeUpper = (madrasaCode || '').trim().toUpperCase();
  const [targetMadrasaCode, setTargetMadrasaCode] = useState(initialCodeUpper);
  const [isEditingMadrasaCode, setIsEditingMadrasaCode] = useState(!initialCodeUpper);
  const [showStudentCodeConfirm, setShowStudentCodeConfirm] = useState(false);
  const madrasaCodeInputRef = useRef(null);

  useEffect(() => {
    const nextUpper = (madrasaCode || '').trim().toUpperCase();
    setTargetMadrasaCode(nextUpper);
    setIsEditingMadrasaCode(!nextUpper);
  }, [madrasaCode]);

  const effectiveMadrasaCode = targetMadrasaCode.trim().toUpperCase();
  const activeTargetMadrasa = madrasas.find(
    m => (m.code || '').trim().toUpperCase() === effectiveMadrasaCode
  ) || null;
  const isCodeNotFound = !!effectiveMadrasaCode && !!dataLoaded?.madrasas && !activeTargetMadrasa;

  const currentMadrasa = activeTargetMadrasa;
  const currMadrasaUpper = (madrasaCode || '').trim().toUpperCase();

  // Auto-navigating state while redirecting verified session
  const [isAutoNavigating, setIsAutoNavigating] = useState(false);

  const getStoredActiveSession = () => {
    if (!currMadrasaUpper || isMainAdminContext || isAccountSwitcher) return null;
    try {
      const raw = localStorage.getItem(`smart_room_session_${currMadrasaUpper}`) || localStorage.getItem('smart_room_user_session');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && (parsed.role === 'usthad' || parsed.role === 'student' || parsed.role === 'sadar')) {
        const sessMad = (parsed.madrasaCode || '').trim().toUpperCase();
        if (sessMad === currMadrasaUpper) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Failed reading active session from localStorage', e);
    }
    return null;
  };

  const [savedProfiles, setSavedProfiles] = useState(() => readAllSavedSessions());

  // Determine initial screenMode
  const [screenMode, setScreenMode] = useState(() => {
    if (
      initialRoleWindow === 'usthad' ||
      initialRoleWindow === 'student' ||
      (initialRoleWindow === 'sadar' && isMainAdminContext)
    ) {
      return 'role_window';
    }
    const existing = readAllSavedSessions();
    return existing.length > 0 ? 'welcome_back' : 'role_chooser';
  });

  // Compact role chooser toggle inside "Welcome back" when user clicks green "New session"
  const [showNewSessionChooser, setShowNewSessionChooser] = useState(false);

  const persistSession = (role, record, makeActive = true, explicitMadrasaObj = null) => {
    const codeToUse = (explicitMadrasaObj?.code || effectiveMadrasaCode || currMadrasaUpper).trim().toUpperCase();
    const madNameToUse =
      explicitMadrasaObj?.name ||
      activeTargetMadrasa?.name ||
      (codeToUse ? `Madrasa ${codeToUse}` : '');
    const isPrivileged = role === 'superadmin' || role === 'sadar';
    const approvedFlag = isPrivileged ? true : isRecordApproved(record);
    const statusVal = isPrivileged
      ? 'approved'
      : approvedFlag
        ? 'approved'
        : isRecordRejected(record)
          ? 'rejected'
          : 'pending';
    const updatedList = upsertSavedSession({
      role,
      madrasaCode: role === 'superadmin' ? 'ALL' : codeToUse,
      madrasaName: role === 'superadmin' ? 'Main Managing System' : madNameToUse,
      recordId: record.id,
      name: record.name,
      phone: record.phone,
      photo_url: record.photo_url || null,
      status: statusVal,
      approved: approvedFlag
    }, makeActive);
    setSavedProfiles(updatedList);
  };

  const clearPersistedSession = () => {
    clearActiveUserSession(effectiveMadrasaCode || currMadrasaUpper);
  };

  const removeSavedProfile = (profileToRemove) => {
    const updated = removeSavedSession(profileToRemove);
    setSavedProfiles(updated);

    if (profileToRemove.role === 'sadar' && onClearAdminSession) {
      onClearAdminSession(profileToRemove.madrasaCode || madrasaCode);
    }
    if (profileToRemove.role === 'superadmin' && onClearSuperAdminSession) {
      onClearSuperAdminSession();
    }

    if (updated.length === 0) {
      setShowNewSessionChooser(false);
      setScreenMode('role_chooser');
    }
  };

  // Active role choice: 'sadar' (Main Admin only), 'usthad', or 'student'
  const [roleChoice, setRoleChoice] = useState(() => {
    if (initialRoleWindow === 'usthad' || initialRoleWindow === 'student') return initialRoleWindow;
    if (initialRoleWindow === 'sadar' && isMainAdminContext) return 'sadar';
    return 'student';
  });

  // Sub-toggle for usthad/student: 'new' (New Join) or 'already' (Already Joined)
  const [usthadMode, setUsthadMode] = useState('new'); // 'new' | 'already'
  const [studentMode, setStudentMode] = useState('new'); // 'new' | 'already'

  // Sadar Usthad login gate inside JoinLandingPage (only in Main Admin context)
  const [sadarPassword, setSadarPassword] = useState('');
  const [sadarLoginError, setSadarLoginError] = useState('');

  // Success screen after submitting a New Join form
  const [submittedSuccess, setSubmittedSuccess] = useState(null);

  // "Already Joined" form fields
  const [alreadyName, setAlreadyName] = useState('');
  const [alreadyPhone, setAlreadyPhone] = useState('');
  const [lookupResult, setLookupResult] = useState(null); // { type: 'usthad'|'student', status: 'approved'|'pending'|'not_found', record: ... }

  // Return cleanly to Welcome Back (if saved profiles exist) or fresh Role Chooser
  const returnToSessionHome = () => {
    clearPersistedSession();
    setSubmittedSuccess(null);
    setLookupResult(null);
    setAlreadyName('');
    setAlreadyPhone('');
    setSadarPassword('');
    setSadarLoginError('');
    setShowStudentCodeConfirm(false);
    setIsEditingMadrasaCode(!effectiveMadrasaCode);
    setShowNewSessionChooser(false);
    const refreshed = readAllSavedSessions();
    setSavedProfiles(refreshed);
    setScreenMode(refreshed.length > 0 ? 'welcome_back' : 'role_chooser');
    if (onNavigate) {
      onNavigate({
        view: isAccountSwitcher || !madrasaCode ? 'accounts' : 'join',
        madrasaCode: madrasaCode || undefined,
        isJoin: true,
        roleWindow: null,
        fromSuperAdmin: isMainAdminContext
      });
    }
  };

  // Open a specific role window cleanly
  const openRoleWindow = (role, mode = 'new') => {
    if (role === 'sadar' && !isMainAdminContext) return;
    setRoleChoice(role);
    if (role === 'usthad') {
      setUsthadMode(mode);
    } else if (role === 'student') {
      setStudentMode(mode);
    }
    setLookupResult(null);
    setAlreadyName('');
    setAlreadyPhone('');
    setSadarPassword('');
    setSadarLoginError('');
    setShowStudentCodeConfirm(false);
    setIsEditingMadrasaCode(!effectiveMadrasaCode);
    setShowNewSessionChooser(false);
    setScreenMode('role_window');
    if (onNavigate) {
      onNavigate({
        view: isAccountSwitcher || !madrasaCode ? 'accounts' : 'join',
        madrasaCode: madrasaCode || undefined,
        isJoin: true,
        roleWindow: role,
        fromSuperAdmin: isMainAdminContext
      });
    }
  };

  // Trigger "Edit" action on Madrasa Code (Confirmation guard required for Student flow)
  const handleRequestEditMadrasaCode = () => {
    if (isEditingMadrasaCode) {
      setIsEditingMadrasaCode(false);
      return;
    }
    if (roleChoice === 'student') {
      setShowStudentCodeConfirm(true);
    } else {
      setIsEditingMadrasaCode(true);
      setTimeout(() => madrasaCodeInputRef.current?.focus(), 40);
    }
  };

  const handleConfirmStudentCodeEdit = () => {
    setShowStudentCodeConfirm(false);
    setIsEditingMadrasaCode(true);
    setTimeout(() => madrasaCodeInputRef.current?.focus(), 40);
  };

  // Shared normalized lookup: matches by ID or normalized phone + name, preferring Approved records
  const findBestMatchingRecord = (recordsList, madCodeUpper, { recordId, phone, name } = {}) => {
    if (!Array.isArray(recordsList) || !madCodeUpper) return null;
    const scoped = recordsList.filter(
      r => r && !isRecordRemoved(r) && (r.madrasa_code || '').trim().toUpperCase() === madCodeUpper
    );
    const byId = recordId ? scoped.find(r => r.id === recordId) : null;
    if (byId && isRecordApproved(byId)) return byId;

    const normQueryPhone = normalizePhone(phone);
    const matches = scoped.filter(r => {
      if (!normQueryPhone || !phonesMatch(r.phone, normQueryPhone)) return false;
      return name ? nameTokensMatch(r.name, name) : true;
    });
    if (matches.length > 0) {
      matches.sort((a, b) => {
        const rank = (rec) => (isRecordApproved(rec) ? 2 : isRecordRejected(rec) ? 0 : 1);
        const diff = rank(b) - rank(a);
        if (diff !== 0) return diff;
        return (b.created_at || '').localeCompare(a.created_at || '');
      });
      if (!byId || isRecordApproved(matches[0])) {
        return matches[0];
      }
    }
    return byId;
  };

  // Resolve a saved profile across ANY madrasa (or MAIN ADMIN) against live Firestore records
  const resolveSavedProfileRecord = (profile) => {
    if (!profile) return null;
    if (profile.role === 'superadmin') {
      return localStorage.getItem(SUPERADMIN_AUTH_KEY) === 'true'
        ? { id: 'SUPERADMIN', name: profile.name || 'Main Admin', phone: '9744905093' }
        : null;
    }
    const profileMadUpper = (profile.madrasaCode || '').trim().toUpperCase();
    if (!profileMadUpper) return null;

    if (profile.role === 'sadar') {
      return madrasas.find(m => (m.code || '').trim().toUpperCase() === profileMadUpper) || null;
    }
    const pool = profile.role === 'usthad' ? teachers : students;
    return findBestMatchingRecord(pool, profileMadUpper, {
      recordId: profile.recordId,
      phone: profile.phone,
      name: profile.name
    });
  };

  // Handle clicking a saved profile card on the unified "Welcome back" screen
  const handleSelectSavedProfile = (profile) => {
    if (profile.role === 'superadmin') {
      if (onAuthenticateSuperAdmin) {
        onAuthenticateSuperAdmin({ name: profile.name || 'Main Admin', phone: profile.phone || '9744905093' });
      }
      setIsAutoNavigating(true);
      onNavigate({ view: 'superadmin' });
      return;
    }

    const profileMadCode = (profile.madrasaCode || madrasaCode || '').trim().toUpperCase();
    const liveMadrasa = madrasas.find(m => (m.code || '').trim().toUpperCase() === profileMadCode) || null;

    if (profile.role === 'sadar') {
      const targetMadrasa = liveMadrasa || {
        code: profileMadCode,
        name: profile.madrasaName || `Madrasa ${profileMadCode}`,
        sadar_name: profile.name,
        phone: profile.phone
      };
      if (onAuthenticateSadar) {
        onAuthenticateSadar(targetMadrasa);
      }
      setIsAutoNavigating(true);
      onNavigate({ view: 'madrasa_admin', madrasaCode: profileMadCode });
      return;
    }

    const liveRecord = resolveSavedProfileRecord(profile);
    const targetRecord = liveRecord || {
      id: profile.recordId,
      name: profile.name,
      phone: profile.phone,
      status: profile.status,
      approved: profile.approved
    };

    if (!liveRecord && ((profile.role === 'usthad' && dataLoaded?.teachers) || (profile.role === 'student' && dataLoaded?.students))) {
      showToast('This saved profile was removed or is no longer active.', 'error');
      removeSavedProfile(profile);
      return;
    }

    const isApproved = liveRecord ? isRecordApproved(liveRecord) : isRecordApproved(targetRecord);
    const isRejected = liveRecord ? isRecordRejected(liveRecord) : isRecordRejected(targetRecord);

    const updatedList = upsertSavedSession({
      role: profile.role,
      madrasaCode: profileMadCode,
      madrasaName: liveMadrasa?.name || profile.madrasaName || `Madrasa ${profileMadCode}`,
      recordId: targetRecord.id,
      name: targetRecord.name,
      phone: targetRecord.phone,
      photo_url: liveRecord?.photo_url || profile.photo_url || null,
      status: isApproved ? 'approved' : isRejected ? 'rejected' : 'pending',
      approved: isApproved
    }, true);
    setSavedProfiles(updatedList);

    if (isApproved && liveRecord) {
      setIsAutoNavigating(true);
      onNavigate({
        view: profile.role === 'usthad' ? 'teacher' : 'student',
        madrasaCode: profileMadCode,
        ...(profile.role === 'usthad' ? { teacherId: liveRecord.id } : { studentId: liveRecord.id })
      });
    } else {
      setTargetMadrasaCode(profileMadCode);
      setIsEditingMadrasaCode(false);
      setRoleChoice(profile.role);
      if (profile.role === 'usthad') setUsthadMode('already');
      else setStudentMode('already');
      setAlreadyName(targetRecord.name || '');
      setAlreadyPhone(targetRecord.phone || '');
      setLookupResult({
        type: profile.role,
        status: isRejected ? 'rejected' : 'pending',
        record: liveRecord || targetRecord
      });
      setShowNewSessionChooser(false);
      setScreenMode('role_window');
    }
  };

  // Sync savedProfiles and screenMode when route changes
  useEffect(() => {
    const list = readAllSavedSessions();
    setSavedProfiles(list);
    if (
      initialRoleWindow === 'usthad' ||
      initialRoleWindow === 'student' ||
      (initialRoleWindow === 'sadar' && isMainAdminContext)
    ) {
      setRoleChoice(initialRoleWindow);
      setScreenMode('role_window');
    } else {
      setScreenMode(list.length > 0 ? 'welcome_back' : 'role_chooser');
    }
  }, [currMadrasaUpper, initialRoleWindow, isMainAdminContext, isAccountSwitcher]);

  // Real-time sync: prune removed profiles and sync live Firestore approval status & metadata into saved sessions
  useEffect(() => {
    if (!dataLoaded?.madrasas || !dataLoaded?.teachers || !dataLoaded?.students) return;
    const current = readAllSavedSessions();
    if (current.length === 0) return;

    let changed = false;
    const synced = [];

    for (const profile of current) {
      const liveRecord = resolveSavedProfileRecord(profile);
      if (!liveRecord) {
        changed = true;
        continue;
      }

      if (profile.role === 'usthad' || profile.role === 'student') {
        const profileMadCode = (profile.madrasaCode || '').trim().toUpperCase();
        const liveMad = madrasas.find(m => (m.code || '').trim().toUpperCase() === profileMadCode);
        const nextStatus = getNormalizedApprovalStatus(liveRecord);
        const nextApproved = isRecordApproved(liveRecord);
        const nextMadName = liveMad?.name || profile.madrasaName;
        const nextPhoto = liveRecord.photo_url || profile.photo_url || null;

        if (
          profile.status !== nextStatus ||
          profile.approved !== nextApproved ||
          profile.recordId !== liveRecord.id ||
          profile.name !== liveRecord.name ||
          profile.phone !== liveRecord.phone ||
          profile.madrasaName !== nextMadName ||
          profile.photo_url !== nextPhoto
        ) {
          changed = true;
        }

        synced.push({
          ...profile,
          recordId: liveRecord.id,
          name: liveRecord.name || profile.name,
          phone: liveRecord.phone || profile.phone,
          madrasaName: nextMadName,
          photo_url: nextPhoto,
          status: nextStatus,
          approved: nextApproved
        });
      } else {
        synced.push(profile);
      }
    }

    if (changed) {
      writeUnifiedSessions(synced);
      setSavedProfiles(synced);
      if (synced.length === 0 && screenMode === 'welcome_back') {
        setScreenMode('role_chooser');
      }
    }
  }, [dataLoaded, madrasas, teachers, students]);

  // Auto-transition in real time once an Usthad or Student on "Pending Approval" or "Submitted" gets approved in Firestore
  useEffect(() => {
    // Case A: User is viewing Pending Approval lookup result (via Already Joined or Welcome Back click)
    if (lookupResult?.record && (lookupResult.status === 'pending' || lookupResult.status === 'rejected')) {
      const isUsthad = lookupResult.type === 'usthad';
      if (isUsthad && dataLoaded && !dataLoaded.teachers) return;
      if (!isUsthad && dataLoaded && !dataLoaded.students) return;

      const recMadUpper = (
        lookupResult.record.madrasa_code ||
        activeTargetMadrasa?.code ||
        effectiveMadrasaCode ||
        currMadrasaUpper
      ).trim().toUpperCase();
      if (!recMadUpper) return;

      const pool = isUsthad ? teachers : students;
      const liveRec = findBestMatchingRecord(pool, recMadUpper, {
        recordId: lookupResult.record.id,
        phone: lookupResult.record.phone || alreadyPhone,
        name: lookupResult.record.name || alreadyName
      });

      if (!liveRec) {
        if ((isUsthad && dataLoaded?.teachers) || (!isUsthad && dataLoaded?.students)) {
          setLookupResult({ type: lookupResult.type, status: 'not_found' });
        }
        return;
      }

      const liveMadrasa = madrasas.find(m => (m.code || '').trim().toUpperCase() === recMadUpper) || activeTargetMadrasa;

      if (isRecordApproved(liveRec)) {
        persistSession(lookupResult.type, liveRec, true, liveMadrasa);
        setLookupResult({ type: lookupResult.type, status: 'approved', record: liveRec });
        showToast(
          isUsthad
            ? `Approved! Entering Usthad Portal for ${liveRec.name}.`
            : `Approved! Entering Student Portal for ${liveRec.name}.`
        );
        setIsAutoNavigating(true);
        onNavigate({
          view: isUsthad ? 'teacher' : 'student',
          madrasaCode: liveMadrasa?.code || recMadUpper,
          ...(isUsthad ? { teacherId: liveRec.id } : { studentId: liveRec.id })
        });
      } else if (isRecordRejected(liveRec) && lookupResult.status !== 'rejected') {
        persistSession(lookupResult.type, liveRec, false, liveMadrasa);
        setLookupResult({ type: lookupResult.type, status: 'rejected', record: liveRec });
      }
      return;
    }

    // Case B: User is waiting on the post-registration "Submitted" confirmation card
    if (submittedSuccess?.id) {
      const isUsthad = submittedSuccess.type === 'usthad';
      const recMadUpper = (
        submittedSuccess.madrasaCode ||
        activeTargetMadrasa?.code ||
        effectiveMadrasaCode ||
        currMadrasaUpper
      ).trim().toUpperCase();
      if (!recMadUpper) return;

      const pool = isUsthad ? teachers : students;
      const liveRec = findBestMatchingRecord(pool, recMadUpper, {
        recordId: submittedSuccess.id,
        phone: submittedSuccess.phone,
        name: submittedSuccess.name
      });

      if (liveRec && isRecordApproved(liveRec)) {
        const liveMadrasa = madrasas.find(m => (m.code || '').trim().toUpperCase() === recMadUpper) || activeTargetMadrasa;
        persistSession(submittedSuccess.type, liveRec, true, liveMadrasa);
        showToast(
          isUsthad
            ? `Approved! Entering Usthad Portal for ${liveRec.name}.`
            : `Approved! Entering Student Portal for ${liveRec.name}.`
        );
        setSubmittedSuccess(null);
        setIsAutoNavigating(true);
        onNavigate({
          view: isUsthad ? 'teacher' : 'student',
          madrasaCode: liveMadrasa?.code || recMadUpper,
          ...(isUsthad ? { teacherId: liveRec.id } : { studentId: liveRec.id })
        });
      }
    }
  }, [teachers, students, madrasas, dataLoaded, lookupResult, submittedSuccess]);

  // Check active saved session for immediate auto-entry when visiting a madrasa link directly
  useEffect(() => {
    const session = getStoredActiveSession();
    if (!session) return;

    if (session.role === 'sadar') {
      if (dataLoaded && !dataLoaded.madrasas) return;
      const matchedMadrasa = resolveSavedProfileRecord(session);
      if (matchedMadrasa) {
        setIsAutoNavigating(true);
        onNavigate({ view: 'madrasa_admin', madrasaCode: matchedMadrasa.code || madrasaCode });
      } else {
        clearPersistedSession();
      }
      return;
    }

    if (session.role === 'usthad') {
      if (dataLoaded && !dataLoaded.teachers) return;

      const matchedTeacher = resolveSavedProfileRecord(session);
      if (matchedTeacher) {
        const liveMad = madrasas.find(
          m => (m.code || '').trim().toUpperCase() === (matchedTeacher.madrasa_code || currMadrasaUpper).trim().toUpperCase()
        );
        if (isRecordApproved(matchedTeacher)) {
          persistSession('usthad', matchedTeacher, true, liveMad);
          setIsAutoNavigating(true);
          onNavigate({
            view: 'teacher',
            madrasaCode: matchedTeacher.madrasa_code || madrasaCode,
            teacherId: matchedTeacher.id
          });
        } else {
          setRoleChoice('usthad');
          setUsthadMode('already');
          setAlreadyName(matchedTeacher.name || session.name || '');
          setAlreadyPhone(matchedTeacher.phone || session.phone || '');
          setLookupResult({
            type: 'usthad',
            status: isRecordRejected(matchedTeacher) ? 'rejected' : 'pending',
            record: matchedTeacher
          });
          setScreenMode('role_window');
        }
      } else {
        clearPersistedSession();
      }
    } else if (session.role === 'student') {
      if (dataLoaded && !dataLoaded.students) return;

      const matchedStudent = resolveSavedProfileRecord(session);
      if (matchedStudent) {
        const liveMad = madrasas.find(
          m => (m.code || '').trim().toUpperCase() === (matchedStudent.madrasa_code || currMadrasaUpper).trim().toUpperCase()
        );
        if (isRecordApproved(matchedStudent)) {
          persistSession('student', matchedStudent, true, liveMad);
          setIsAutoNavigating(true);
          onNavigate({
            view: 'student',
            madrasaCode: matchedStudent.madrasa_code || madrasaCode,
            studentId: matchedStudent.id
          });
        } else {
          setRoleChoice('student');
          setStudentMode('already');
          setAlreadyName(matchedStudent.name || session.name || '');
          setAlreadyPhone(matchedStudent.phone || session.phone || '');
          setLookupResult({
            type: 'student',
            status: isRecordRejected(matchedStudent) ? 'rejected' : 'pending',
            record: matchedStudent
          });
          setScreenMode('role_window');
        }
      } else {
        clearPersistedSession();
      }
    }
  }, [dataLoaded, teachers, students, madrasas, madrasaCode, isMainAdminContext, isAccountSwitcher]);

  // Usthad Registration Form State
  const [usthadName, setUsthadName] = useState('');
  const [usthadFatherName, setUsthadFatherName] = useState('');
  const [usthadPhone, setUsthadPhone] = useState('');
  const [usthadClasses, setUsthadClasses] = useState([
    { class_name: 'Class 5', division: 'A' }
  ]);

  // Usthad Available Class Options (Class 1 to 10, plus +1 and +2)
  const USTHAD_CLASS_OPTIONS = [
    'Class 1',
    'Class 2',
    'Class 3',
    'Class 4',
    'Class 5',
    'Class 6',
    'Class 7',
    'Class 8',
    'Class 9',
    'Class 10',
    '+1',
    '+2'
  ];

  // Filter teachers belonging to active target madrasa (excluding removed)
  const madrasaTeachers = teachers.filter(t =>
    effectiveMadrasaCode &&
    (t.madrasa_code || '').trim().toUpperCase() === effectiveMadrasaCode &&
    t.status !== 'Removed'
  );

  // Collect all unique class assignments with their assigned Usthad
  const usthadClassAssignments = [];
  madrasaTeachers.forEach(tch => {
    (tch.classes || []).forEach(c => {
      if (!c || !c.class_name) return;
      const rawClass = c.class_name.trim();
      const rawDiv = (c.division || 'None').trim();
      const isPlus = rawClass === '+1' || rawClass === '+2' || rawClass === 'Class +1' || rawClass === 'Class +2';
      const classNum = isPlus ? rawClass.replace(/^Class\s*/i, '').trim() : rawClass.replace(/^Class\s*/i, '').trim();
      const normalizedClass = isPlus ? classNum : (classNum ? `Class ${classNum}` : rawClass);
      const normalizedDiv = (!rawDiv || rawDiv.toLowerCase() === 'none') ? 'None' : rawDiv.toUpperCase();

      usthadClassAssignments.push({
        teacherId: tch.id,
        teacherName: tch.name,
        teacherPhone: tch.phone,
        class_name: normalizedClass,
        raw_class: rawClass,
        class_number: classNum || rawClass,
        division: normalizedDiv,
        approvalStatus: tch.approvalStatus
      });
    });
  });

  // Sort helper: Class 1 to 10 (1-10), then +1 (11), then +2 (12)
  const parseClassSortOrder = (cls) => {
    const trimmed = (cls || '').toString().trim();
    if (trimmed === '+1' || trimmed === 'Class +1') return 11;
    if (trimmed === '+2' || trimmed === 'Class +2') return 12;
    return parseInt(trimmed.replace(/\D/g, '')) || 0;
  };

  // Unique classes assigned to Usthads in this madrasa ONLY
  const availableClasses = Array.from(
    new Set(usthadClassAssignments.map(a => a.class_name))
  ).sort((a, b) => parseClassSortOrder(a) - parseClassSortOrder(b));

  // Student Registration Form State
  const [studentName, setStudentName] = useState('');
  const [parentName, setParentName] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [gender, setGender] = useState('Boy');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedDivision, setSelectedDivision] = useState('None');
  const [rollNumber, setRollNumber] = useState('1');

  // Unique divisions assigned for the currently selected class
  const availableDivisions = Array.from(
    new Set(
      usthadClassAssignments
        .filter(a => {
          const aClass = (a.class_name || '').trim().toLowerCase();
          const selClass = (selectedClass || '').trim().toLowerCase();
          return aClass === selClass || (a.raw_class && a.raw_class.trim().toLowerCase() === selClass);
        })
        .map(a => a.division)
    )
  ).sort((a, b) => {
    if (a === 'None') return 1;
    if (b === 'None') return -1;
    return a.localeCompare(b);
  });

  // Keep selectedClass and selectedDivision synchronized with available assignments
  useEffect(() => {
    if (availableClasses.length > 0) {
      if (!selectedClass || !availableClasses.includes(selectedClass)) {
        setSelectedClass(availableClasses[0]);
      }
    } else {
      setSelectedClass('');
    }
  }, [availableClasses.join(',')]);

  useEffect(() => {
    if (availableDivisions.length > 0) {
      if (!selectedDivision || !availableDivisions.includes(selectedDivision)) {
        setSelectedDivision(availableDivisions[0]);
      }
    } else {
      setSelectedDivision('None');
    }
  }, [selectedClass, availableDivisions.join(',')]);

  // Resolve assigned Usthad(s) for the selected Class and Division
  const matchingAssignments = usthadClassAssignments.filter(a => {
    const aClass = (a.class_name || '').trim().toLowerCase();
    const selClass = (selectedClass || '').trim().toLowerCase();
    const matchClass = aClass === selClass || (a.raw_class && a.raw_class.trim().toLowerCase() === selClass);
    const matchDiv = (a.division || 'None').toLowerCase() === (selectedDivision || 'None').toLowerCase();
    return matchClass && matchDiv;
  });
  const assignedUsthadNames = Array.from(new Set(matchingAssignments.map(m => m.teacherName)));
  const assignedUsthadId = matchingAssignments[0]?.teacherId || null;

  // Add class for Usthad
  const handleAddClass = () => {
    setUsthadClasses([...usthadClasses, { class_name: 'Class 1', division: 'A' }]);
  };

  const handleRemoveClass = (index) => {
    if (usthadClasses.length > 1) {
      setUsthadClasses(usthadClasses.filter((_, i) => i !== index));
    }
  };

  const handleUpdateClass = (index, field, value) => {
    const updated = [...usthadClasses];
    updated[index][field] = value;
    setUsthadClasses(updated);
  };

  // Submit Sadar Usthad Portal Sign-In (Main Admin context only)
  const handleSubmitSadarLogin = (e) => {
    e.preventDefault();
    setSadarLoginError('');
    if (!effectiveMadrasaCode || !activeTargetMadrasa) {
      setSadarLoginError('Please enter a valid registered Madrasa Code.');
      showToast('Madrasa code not found', 'error');
      return;
    }
    const validPassword = activeTargetMadrasa.admin_password || 'admin123';
    if (sadarPassword.trim() !== validPassword.trim()) {
      setSadarLoginError('Invalid Sadar Admin password for this Madrasa.');
      showToast('Authentication failed: Incorrect Sadar Admin password', 'error');
      return;
    }
    if (onAuthenticateSadar) {
      onAuthenticateSadar(activeTargetMadrasa);
    }
    showToast(`Authenticated Sadar Usthad for ${activeTargetMadrasa.name}`);
    setIsAutoNavigating(true);
    onNavigate({ view: 'madrasa_admin', madrasaCode: activeTargetMadrasa.code });
  };

  // Submit Usthad New Registration
  const handleSubmitUsthad = async (e) => {
    e.preventDefault();
    if (!activeTargetMadrasa) {
      showToast('Madrasa code not found. Please enter a valid registered Madrasa Code.', 'error');
      return;
    }
    if (!usthadName || !usthadFatherName || !usthadPhone) {
      showToast('Please fill all required Usthad details', 'error');
      return;
    }

    const payload = {
      madrasa_code: activeTargetMadrasa.code.toUpperCase(),
      name: usthadName.trim(),
      father_name: usthadFatherName.trim(),
      phone: usthadPhone.trim(),
      classes: usthadClasses,
      approvalStatus: 'Pending',
      status: 'pending',
      approved: false,
      isApproved: false
    };

    const res = await registerUsthad(payload);
    if (res.success) {
      persistSession('usthad', {
        id: res.id,
        name: usthadName.trim(),
        phone: usthadPhone.trim(),
        status: 'pending',
        approved: false
      }, true, activeTargetMadrasa);
      confetti({ particleCount: 70, spread: 60 });
      setSubmittedSuccess({
        type: 'usthad',
        id: res.id,
        madrasaCode: activeTargetMadrasa.code.toUpperCase(),
        phone: usthadPhone.trim(),
        name: usthadName.trim(),
        classes: usthadClasses
      });
    }
  };

  // Submit Student New Registration
  const handleSubmitStudent = async (e) => {
    e.preventDefault();
    if (!activeTargetMadrasa) {
      showToast('Madrasa code not found. Please enter a valid registered Madrasa Code.', 'error');
      return;
    }
    if (!studentName || !parentName || !studentPhone || !rollNumber) {
      showToast('Please fill all required student details', 'error');
      return;
    }

    if (!selectedClass || availableClasses.length === 0) {
      showToast('No assigned class is available to enroll. Please contact the Madrasa.', 'error');
      return;
    }

    const payload = {
      madrasa_code: activeTargetMadrasa.code.toUpperCase(),
      name: studentName.trim(),
      parent_name: parentName.trim(),
      phone: studentPhone.trim(),
      gender: gender,
      class_name: selectedClass,
      division: selectedDivision || 'None',
      roll_number: Number(rollNumber),
      usthad_id: assignedUsthadId || null,
      usthad_name: assignedUsthadNames.join(', ') || null
    };

    const res = await registerStudent(payload);
    if (res.success) {
      persistSession('student', {
        id: res.id,
        name: studentName.trim(),
        phone: studentPhone.trim(),
        status: 'pending',
        approved: false
      }, true, activeTargetMadrasa);
      confetti({ particleCount: 80, spread: 70 });
      setSubmittedSuccess({
        type: 'student',
        id: res.id,
        madrasaCode: activeTargetMadrasa.code.toUpperCase(),
        phone: studentPhone.trim(),
        name: studentName.trim(),
        gender: gender,
        roll_number: rollNumber,
        class_name: selectedClass,
        division: selectedDivision,
        assignedUsthad: res.assignedTeacher || { name: assignedUsthadNames.join(', ') }
      });
    }
  };

  // Handle "Already Joined" lookup for Usthad or Student
  const handleAlreadyJoinedLookup = (e) => {
    e.preventDefault();
    setLookupResult(null);

    if (!activeTargetMadrasa) {
      showToast('Madrasa code not found. Please verify the Madrasa Code.', 'error');
      return;
    }

    const normQueryName = normalizeName(alreadyName);
    const normQueryPhone = normalizePhone(alreadyPhone);

    if (!normQueryName || !normQueryPhone) {
      showToast('Please enter both Name and Phone Number to look up your record', 'error');
      return;
    }

    const targetType = roleChoice === 'usthad' ? 'usthad' : 'student';
    const pool = targetType === 'usthad' ? teachers : students;
    const match = findBestMatchingRecord(pool, effectiveMadrasaCode, {
      phone: alreadyPhone,
      name: alreadyName
    });

    if (match) {
      persistSession(targetType, match, true, activeTargetMadrasa);
      if (isRecordApproved(match)) {
        setLookupResult({ type: targetType, status: 'approved', record: match });
        showToast(
          targetType === 'usthad'
            ? `Welcome back, Usthad ${match.name}!`
            : `Welcome back, ${match.name}!`
        );
      } else if (isRecordRejected(match)) {
        setLookupResult({ type: targetType, status: 'rejected', record: match });
      } else {
        setLookupResult({ type: targetType, status: 'pending', record: match });
      }
    } else {
      setLookupResult({ type: targetType, status: 'not_found' });
    }
  };

  // Shared editable Madrasa Code + Real-Time Firestore Name Lookup block (zero duplicate form code)
  const renderMadrasaCodeControl = () => (
    <div className="p-3.5 rounded-2xl bg-[#F2F8F4] border border-emerald-200/80 space-y-2.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-semibold text-slate-600 mb-1">
            Madrasa Name (Live Lookup)
          </label>
          <div
            className={`w-full px-3 py-2 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 min-h-[34px] ${
              activeTargetMadrasa
                ? 'border-emerald-200 bg-white text-slate-900'
                : isCodeNotFound
                  ? 'border-red-300 bg-red-50 text-red-700'
                  : 'border-slate-200 bg-slate-50 text-slate-500'
            }`}
          >
            <span className="truncate">
              {activeTargetMadrasa
                ? activeTargetMadrasa.name
                : isCodeNotFound
                  ? 'Madrasa code not found'
                  : !dataLoaded?.madrasas && effectiveMadrasaCode
                    ? 'Looking up madrasa...'
                    : 'Enter Madrasa Code →'}
            </span>
            {activeTargetMadrasa && (
              <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
            )}
            {isCodeNotFound && (
              <AlertCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />
            )}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block font-semibold text-slate-600">
              Madrasa Code *
            </label>
            <button
              type="button"
              onClick={handleRequestEditMadrasaCode}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white hover:bg-emerald-50 text-[#064E3B] border border-emerald-200 font-bold text-[10px] transition cursor-pointer"
            >
              {isEditingMadrasaCode ? (
                <>
                  <Check className="w-3 h-3" />
                  <span>Done</span>
                </>
              ) : (
                <>
                  <Edit3 className="w-3 h-3" />
                  <span>Edit</span>
                </>
              )}
            </button>
          </div>
          <input
            ref={madrasaCodeInputRef}
            type="text"
            readOnly={!isEditingMadrasaCode}
            placeholder="e.g. SKJM4291"
            value={targetMadrasaCode}
            onChange={(e) => {
              setTargetMadrasaCode(e.target.value.toUpperCase());
              setLookupResult(null);
              setSadarLoginError('');
            }}
            className={`w-full px-3 py-2 rounded-xl border font-mono font-bold text-xs uppercase transition outline-none ${
              isEditingMadrasaCode
                ? 'bg-white border-[#10B981] text-emerald-900 focus:ring-2 focus:ring-[#10B981]'
                : 'bg-slate-50 border-slate-200 text-emerald-800 cursor-default'
            }`}
          />
        </div>
      </div>

      {isCodeNotFound && (
        <p className="text-[11px] font-semibold text-red-600 flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Madrasa code not found. Please check the code and try again.</span>
        </p>
      )}
    </div>
  );

  if (isAutoNavigating) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#071326] via-[#042F24] to-[#064E3B] flex flex-col items-center justify-center p-4">
        <BrandLogo size={48} variant="dark" />
        <div className="mt-4 flex items-center gap-2 text-emerald-200 font-bold text-sm">
          <RefreshCw className="w-4 h-4 animate-spin text-[#22C55E]" />
          <span>Entering verified portal...</span>
        </div>
      </div>
    );
  }

  const allowSadarRole = !!isMainAdminContext;

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#071326] via-[#042F24] to-[#064E3B] py-8 sm:py-12 px-3 sm:px-6">
      <div className="max-w-2xl mx-auto">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="inline-flex justify-center mb-3">
            <BrandLogo size={42} variant="dark" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            {screenMode === 'welcome_back'
              ? 'Account & Portal Switcher'
              : 'Institutional Registration & Join Portal'}
          </h1>
          <p className="text-emerald-200/90 text-xs sm:text-sm mt-1">
            {activeTargetMadrasa
              ? `Official portal for ${activeTargetMadrasa.name}`
              : isMainAdminContext
                ? 'Cross-Madrasa Session & Role Switcher'
                : effectiveMadrasaCode
                  ? `Madrasa Code: ${effectiveMadrasaCode}`
                  : 'Unified Multi-Madrasa Portal'}
          </p>
        </div>

        {/* Success Screen after New Join submission */}
        {submittedSuccess ? (
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-2xl text-center border border-emerald-300">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#064E3B] flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-10 h-10 text-[#22C55E]" />
            </div>

            {submittedSuccess.type === 'usthad' ? (
              <div>
                <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold uppercase tracking-wider">
                  Usthad Registration Pending Sadar Approval
                </span>
                <h3 className="text-2xl font-black text-slate-900 mt-3">
                  Jazakallahu Khair, {submittedSuccess.name}!
                </h3>
                <p className="text-xs text-slate-600 mt-2 max-w-md mx-auto leading-relaxed">
                  Your registration and teaching class assignments have been saved to Cloud Firestore and routed to <strong>Sadar Usthad ({currentMadrasa?.sadar_name || 'Madrasa Admin'})</strong> for approval.
                </p>
                <div className="mt-4 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 text-xs text-left max-w-sm mx-auto">
                  <div className="font-bold text-emerald-950 mb-1">Submitted Teaching Classes:</div>
                  {submittedSuccess.classes.map((c, i) => (
                    <div key={i} className="text-emerald-800">
                      • {c.class_name} {c.division && c.division !== 'None' ? `(Division ${c.division})` : ''}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-900 text-xs font-bold uppercase tracking-wider">
                  Student Request Routed to Class Usthad
                </span>
                <h3 className="text-2xl font-black text-slate-900 mt-3">
                  Welcome, {submittedSuccess.name}!
                </h3>
                <p className="text-xs text-slate-600 mt-2 max-w-md mx-auto leading-relaxed">
                  Your profile has been created in Cloud Firestore as <strong>Pending Usthad Approval</strong> for {submittedSuccess.class_name} {submittedSuccess.division !== 'None' ? `Div ${submittedSuccess.division}` : ''} (Roll #{submittedSuccess.roll_number}).
                </p>
                <div className="mt-4 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 text-xs text-left max-w-sm mx-auto">
                  <div className="font-bold text-emerald-950 mb-1">Assigned Class Usthad:</div>
                  <div className="text-emerald-900 font-semibold text-sm">
                    {submittedSuccess.assignedUsthad ? submittedSuccess.assignedUsthad.name : 'Class Usthad'}
                  </div>
                  <div className="text-[11px] text-emerald-700 mt-1">
                    Your request will appear in your Usthad's pending queue with an "Accept Request" button.
                  </div>
                </div>
              </div>
            )}

            <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={returnToSessionHome}
                className="px-6 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition cursor-pointer"
              >
                Submit Another Registration
              </button>
            </div>
          </div>
        ) : (
          /* Main Form Card */
          <div className="bg-white rounded-3xl p-5 sm:p-8 shadow-2xl border border-emerald-900/30">
            {/* Institutional Registry Header */}
            <div className="p-4 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] mb-5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] uppercase font-bold text-slate-400">
                  {screenMode === 'welcome_back' ? 'Unified Device Sessions' : 'Institutional Registry'}
                </span>
                <h2 className="text-base font-extrabold text-slate-900 leading-tight truncate">
                  {screenMode === 'welcome_back'
                    ? 'All Saved Madrasas & Accounts'
                    : activeTargetMadrasa?.name ||
                      (isCodeNotFound
                        ? 'Madrasa code not found'
                        : effectiveMadrasaCode
                          ? `Madrasa (${effectiveMadrasaCode})`
                          : 'Select or Enter Madrasa Code')}
                </h2>
              </div>
              <div className="text-right shrink-0">
                <span className="text-[10px] uppercase font-bold text-slate-400">
                  {screenMode === 'welcome_back' ? 'Accounts' : 'Madrasa Code'}
                </span>
                <div className={`font-mono font-black text-sm ${isCodeNotFound && screenMode !== 'welcome_back' ? 'text-red-600' : 'text-emerald-800'}`}>
                  {screenMode === 'welcome_back'
                    ? `${savedProfiles.length} Saved`
                    : effectiveMadrasaCode || (isMainAdminContext ? 'ALL' : '—')}
                </div>
              </div>
            </div>

            {/* VIEW 1: UNIFIED CROSS-MADRASA WELCOME BACK SCREEN */}
            {screenMode === 'welcome_back' && savedProfiles.length > 0 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-black text-slate-900 leading-tight">Welcome back</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Select any saved profile across your madrasas to enter directly, or start a new session.
                  </p>
                </div>

                {/* Unified Saved Profile Cards */}
                <div className="space-y-2.5">
                  {savedProfiles.map((profile, idx) => {
                    const liveRecord = resolveSavedProfileRecord(profile);
                    const isSuperAdmin = profile.role === 'superadmin';
                    const isSadar = profile.role === 'sadar';
                    const isUsthad = profile.role === 'usthad';
                    const profileMadCode = (profile.madrasaCode || '').trim().toUpperCase();
                    const profileMadrasa = !isSuperAdmin
                      ? madrasas.find(m => (m.code || '').trim().toUpperCase() === profileMadCode)
                      : null;
                    const resolvedMadName = profileMadrasa?.name || profile.madrasaName || (profileMadCode ? `Madrasa ${profileMadCode}` : '');

                    const isSynced = isSuperAdmin
                      ? true
                      : isSadar
                        ? !!dataLoaded?.madrasas
                        : isUsthad
                          ? !!dataLoaded?.teachers
                          : !!dataLoaded?.students;
                    const isApproved = isSuperAdmin
                      ? !!liveRecord
                      : isSadar
                        ? !!liveRecord
                        : liveRecord
                          ? isRecordApproved(liveRecord)
                          : null;
                    const displayName = isSuperAdmin
                      ? (profile.name || 'Main Admin')
                      : isSadar
                        ? (liveRecord?.sadar_name || profile.name || 'Sadar Usthad')
                        : (liveRecord?.name || profile.name);
                    const roleBadgeText = isSuperAdmin
                      ? 'MAIN ADMIN'
                      : isSadar
                        ? 'SADAR USTHAD'
                        : isUsthad
                          ? 'USTHAD'
                          : 'STUDENT';
                    const detailsText = isSuperAdmin
                      ? 'Main Managing System • All Madrasas'
                      : isSadar
                        ? `${resolvedMadName} (${profileMadCode})`
                        : isUsthad
                          ? `${resolvedMadName} (${profileMadCode})${liveRecord?.classes?.length > 0 ? ` • ${liveRecord.classes.map(c => `${c.class_name}${c.division && c.division !== 'None' ? ` Div ${c.division}` : ''}`).join(', ')}` : ''}`
                          : `${resolvedMadName} (${profileMadCode})${liveRecord ? ` • ${liveRecord.class_name || ''}${liveRecord.division && liveRecord.division !== 'None' ? ` Div ${liveRecord.division}` : ''} • Roll #${liveRecord.roll_number || ''}` : ''}`;

                    return (
                      <div
                        key={`${profile.role}_${profileMadCode}_${profile.recordId || idx}`}
                        onClick={() => handleSelectSavedProfile(profile)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSelectSavedProfile(profile);
                          }
                        }}
                        className="group p-3.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 hover:bg-emerald-50 hover:border-[#10B981] transition cursor-pointer flex items-center justify-between gap-3 shadow-2xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar
                            src={liveRecord?.photo_url || profile.photo_url}
                            name={displayName}
                            sizeClass="w-11 h-11"
                            textClass="text-base"
                            bgClass={
                              isSuperAdmin
                                ? 'bg-[#071326] text-[#22C55E]'
                                : isSadar
                                  ? 'bg-amber-500 text-slate-950'
                                  : isUsthad
                                    ? 'bg-[#064E3B] text-[#22C55E]'
                                    : 'bg-[#10B981] text-white'
                            }
                          />

                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-extrabold text-slate-900 text-sm truncate">
                                {displayName}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                                isSuperAdmin
                                  ? 'bg-[#071326] text-[#22C55E]'
                                  : isSadar
                                    ? 'bg-amber-100 text-amber-900'
                                    : isUsthad
                                      ? 'bg-[#064E3B]/10 text-[#064E3B]'
                                      : 'bg-blue-100 text-blue-800'
                              }`}>
                                {roleBadgeText}
                              </span>
                              {isSynced && isApproved === true && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                  {isSuperAdmin || isSadar ? 'Verified' : 'Approved'}
                                </span>
                              )}
                              {isSynced && isApproved === false && (
                                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                  Pending
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">
                              {detailsText}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-emerald-200 text-[#064E3B] font-bold text-[11px] group-hover:bg-[#064E3B] group-hover:text-white group-hover:border-[#064E3B] transition">
                            <span>{isApproved === false ? 'Status' : 'Enter'}</span>
                            <ArrowRight className="w-3 h-3" />
                          </span>
                          <button
                            type="button"
                            title="Remove saved profile"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeSavedProfile(profile);
                            }}
                            className="p-2 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Bottom Green "New session" Button -> Context-Aware Role Chooser */}
                <div className="pt-2 border-t border-slate-100">
                  {!showNewSessionChooser ? (
                    <button
                      type="button"
                      onClick={() => setShowNewSessionChooser(true)}
                      className="w-full py-3 px-4 rounded-2xl bg-[#10B981] hover:bg-[#059669] text-white font-extrabold text-sm shadow-md shadow-emerald-900/15 transition flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4 h-4 stroke-[2.5]" />
                      <span>New session</span>
                    </button>
                  ) : (
                    <div className="p-4 rounded-2xl bg-[#F2F8F4] border border-emerald-200 space-y-3 animate-fade-in">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h4 className="text-xs sm:text-sm font-black text-slate-900">Start a New Session</h4>
                          <p className="text-[11px] text-slate-500">Choose your role to open its portal window</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowNewSessionChooser(false)}
                          title="Cancel"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white transition cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className={`grid grid-cols-1 ${allowSadarRole ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-2.5`}>
                        {allowSadarRole && (
                          <button
                            type="button"
                            onClick={() => openRoleWindow('sadar', 'new')}
                            className="p-3.5 rounded-xl bg-white hover:bg-[#064E3B] text-slate-900 hover:text-white border border-amber-200 hover:border-[#064E3B] transition shadow-2xs flex items-center gap-3 text-left group cursor-pointer"
                          >
                            <div className="w-9 h-9 rounded-xl bg-amber-100 group-hover:bg-white/15 text-amber-800 group-hover:text-amber-300 flex items-center justify-center shrink-0 transition">
                              <ShieldCheck className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-black text-xs sm:text-sm leading-tight">Are you Sadar Usthad?</div>
                              <div className="text-[10px] text-slate-500 group-hover:text-emerald-200 mt-0.5">Open Sadar Admin gate</div>
                            </div>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => openRoleWindow('usthad', 'new')}
                          className="p-3.5 rounded-xl bg-white hover:bg-[#064E3B] text-slate-900 hover:text-white border border-emerald-200 hover:border-[#064E3B] transition shadow-2xs flex items-center gap-3 text-left group cursor-pointer"
                        >
                          <div className="w-9 h-9 rounded-xl bg-emerald-100 group-hover:bg-white/15 text-[#064E3B] group-hover:text-[#22C55E] flex items-center justify-center shrink-0 transition">
                            <UserCheck className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-black text-xs sm:text-sm leading-tight">Are you Usthad?</div>
                            <div className="text-[10px] text-slate-500 group-hover:text-emerald-200 mt-0.5">Open Usthad window</div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => openRoleWindow('student', 'new')}
                          className="p-3.5 rounded-xl bg-white hover:bg-[#064E3B] text-slate-900 hover:text-white border border-emerald-200 hover:border-[#064E3B] transition shadow-2xs flex items-center gap-3 text-left group cursor-pointer"
                        >
                          <div className="w-9 h-9 rounded-xl bg-emerald-100 group-hover:bg-white/15 text-[#064E3B] group-hover:text-[#22C55E] flex items-center justify-center shrink-0 transition">
                            <GraduationCap className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-black text-xs sm:text-sm leading-tight">Are you Student?</div>
                            <div className="text-[10px] text-slate-500 group-hover:text-emerald-200 mt-0.5">Open Student window</div>
                          </div>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* VIEW 2: FRESH DEVICE ROLE CHOOSER (No saved sessions yet) */}
            {screenMode === 'role_chooser' && (
              <div className="space-y-4">
                <div className="text-center sm:text-left">
                  <h3 className="text-lg font-black text-slate-900">Choose Your Role</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {allowSadarRole
                      ? 'Select Sadar Usthad, Usthad, or Student to continue.'
                      : 'Select whether you are an Usthad or a Student to continue.'}
                  </p>
                </div>

                <div className={`grid grid-cols-1 ${allowSadarRole ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3`}>
                  {allowSadarRole && (
                    <button
                      type="button"
                      onClick={() => openRoleWindow('sadar', 'new')}
                      className="p-4 sm:p-5 rounded-2xl bg-[#F2F8F4] hover:bg-[#064E3B] text-slate-900 hover:text-white border border-amber-200 hover:border-[#064E3B] transition shadow-xs flex sm:flex-col items-center sm:items-start gap-3.5 text-left group cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-2xl bg-amber-500 group-hover:bg-white/15 text-slate-950 group-hover:text-amber-300 flex items-center justify-center shrink-0 shadow-xs transition">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="font-black text-sm sm:text-base">Are you Sadar Usthad?</div>
                        <div className="text-[11px] text-slate-500 group-hover:text-emerald-200 mt-0.5">
                          Sign in to a Madrasa Sadar Admin portal
                        </div>
                      </div>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openRoleWindow('usthad', 'new')}
                    className="p-4 sm:p-5 rounded-2xl bg-[#F2F8F4] hover:bg-[#064E3B] text-slate-900 hover:text-white border border-emerald-200 hover:border-[#064E3B] transition shadow-xs flex sm:flex-col items-center sm:items-start gap-3.5 text-left group cursor-pointer"
                  >
                    <div className="w-11 h-11 rounded-2xl bg-[#064E3B] group-hover:bg-white/15 text-[#22C55E] flex items-center justify-center shrink-0 shadow-xs transition">
                      <UserCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-black text-sm sm:text-base">Are you Usthad?</div>
                      <div className="text-[11px] text-slate-500 group-hover:text-emerald-200 mt-0.5">
                        Register or access your Usthad teaching portal
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openRoleWindow('student', 'new')}
                    className="p-4 sm:p-5 rounded-2xl bg-[#F2F8F4] hover:bg-[#064E3B] text-slate-900 hover:text-white border border-emerald-200 hover:border-[#064E3B] transition shadow-xs flex sm:flex-col items-center sm:items-start gap-3.5 text-left group cursor-pointer"
                  >
                    <div className="w-11 h-11 rounded-2xl bg-[#10B981] group-hover:bg-white/15 text-white group-hover:text-[#22C55E] flex items-center justify-center shrink-0 shadow-xs transition">
                      <GraduationCap className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="font-black text-sm sm:text-base">Are you Student?</div>
                      <div className="text-[11px] text-slate-500 group-hover:text-emerald-200 mt-0.5">
                        Enroll as a student or access your student portal
                      </div>
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* VIEW 3: DEDICATED ROLE WINDOW (Sadar Usthad in Main Admin, Usthad, or Student) */}
            {screenMode === 'role_window' && (
              <>
                {/* Role Window Header Bar with Back button */}
                <div className="flex items-center justify-between gap-2 pb-4 mb-4 border-b border-slate-100">
                  <button
                    type="button"
                    onClick={returnToSessionHome}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>

                  <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#064E3B] text-white text-xs font-extrabold shadow-2xs">
                    {roleChoice === 'sadar' ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                        <span>Sadar Usthad Window</span>
                      </>
                    ) : roleChoice === 'usthad' ? (
                      <>
                        <UserCheck className="w-3.5 h-3.5 text-[#22C55E]" />
                        <span>Usthad Window</span>
                      </>
                    ) : (
                      <>
                        <GraduationCap className="w-3.5 h-3.5 text-[#22C55E]" />
                        <span>Student Window</span>
                      </>
                    )}
                  </div>
                </div>

                {/* SECTION S: SADAR USTHAD SIGN IN (Main Admin Context Only) */}
                {roleChoice === 'sadar' && allowSadarRole && (
                  <form onSubmit={handleSubmitSadarLogin} className="space-y-4 text-xs">
                    <div className="border-b border-slate-100 pb-2">
                      <h3 className="font-bold text-slate-900 text-sm">Sadar Usthad Portal Sign In</h3>
                      <p className="text-slate-500 text-[11px]">
                        Enter the Madrasa Code and its Sadar Admin Password to open that Madrasa's Admin Dashboard.
                      </p>
                    </div>

                    {renderMadrasaCodeControl()}

                    {sadarLoginError && (
                      <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                        <span>{sadarLoginError}</span>
                      </div>
                    )}

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Sadar Admin Password *</label>
                      <div className="relative">
                        <input
                          type="password"
                          required
                          placeholder="Enter Sadar Usthad admin password"
                          value={sadarPassword}
                          onChange={(e) => setSadarPassword(e.target.value)}
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                        />
                        <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={!activeTargetMadrasa}
                      className={`w-full py-3 rounded-xl text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 ${
                        !activeTargetMadrasa
                          ? 'bg-slate-400 cursor-not-allowed'
                          : 'bg-[#064E3B] hover:bg-[#042F24] cursor-pointer'
                      }`}
                    >
                      <Lock className="w-4 h-4 text-[#22C55E]" />
                      <span>Sign In to Sadar Usthad Portal</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                )}

                {/* SUB-TOGGLE: "New Join" vs "Already Joined" (For Usthad & Student Windows) */}
                {roleChoice !== 'sadar' && (
                <div className="flex items-center justify-center gap-2 mb-6">
                  <button
                    type="button"
                    onClick={() => {
                      if (roleChoice === 'usthad') setUsthadMode('new');
                      else setStudentMode('new');
                      setLookupResult(null);
                    }}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition border cursor-pointer ${
                      (roleChoice === 'usthad' ? usthadMode : studentMode) === 'new'
                        ? 'bg-[#10B981] text-white border-[#10B981] shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    + New Join
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (roleChoice === 'usthad') setUsthadMode('already');
                      else setStudentMode('already');
                      setLookupResult(null);
                    }}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition border cursor-pointer ${
                      (roleChoice === 'usthad' ? usthadMode : studentMode) === 'already'
                        ? 'bg-[#064E3B] text-white border-[#064E3B] shadow-xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    ✓ Already Joined
                  </button>
                </div>
                )}

            {/* SECTION A: USTHAD SECTION */}
            {roleChoice === 'usthad' && (
              <>
                {/* 1. USTHAD "ALREADY JOINED" FLOW */}
                {usthadMode === 'already' && (
                  <div className="space-y-4 text-xs">
                    <div className="border-b border-slate-100 pb-2">
                      <h3 className="font-bold text-slate-900 text-sm">Usthad Portal Access (Already Joined)</h3>
                      <p className="text-slate-500 text-[11px]">
                        {lookupResult?.status === 'pending'
                          ? 'Your registered Usthad profile is currently under review by Sadar Usthad.'
                          : 'Enter your registered Name and Phone Number to verify your approval status and access your Usthad portal.'}
                      </p>
                    </div>

                    {(!lookupResult || lookupResult.status === 'not_found') && (
                      <form onSubmit={handleAlreadyJoinedLookup} className="space-y-3">
                        {renderMadrasaCodeControl()}

                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Usthad Name *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Usthad Abdul Rasheed"
                            value={alreadyName}
                            onChange={(e) => setAlreadyName(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Registered Phone / WhatsApp *</label>
                          <input
                            type="tel"
                            required
                            placeholder="+91 94471 22334"
                            value={alreadyPhone}
                            onChange={(e) => setAlreadyPhone(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                          />
                        </div>

                        <button
                          type="submit"
                          className="w-full py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-sm transition flex items-center justify-center gap-2"
                        >
                          <LogIn className="w-4 h-4 text-[#22C55E]" />
                          <span>Join / Access Usthad Portal</span>
                        </button>
                      </form>
                    )}

                    {/* Lookup Result Feedback */}
                    {lookupResult && (
                      <div className="mt-4 pt-4 border-t border-slate-100 animate-fade-in">
                        {/* CASE 1: APPROVED */}
                        {lookupResult.status === 'approved' && (
                          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="w-5 h-5 text-[#22C55E]" />
                              <div>
                                <h4 className="font-black text-emerald-950 text-sm">Approved & Active Usthad</h4>
                                <span className="text-[11px] text-emerald-700">Profile verified in Cloud Firestore</span>
                              </div>
                            </div>

                            <div className="bg-white p-3 rounded-xl border border-emerald-200 text-slate-700 space-y-1">
                              <div>Usthad: <strong className="text-slate-900">{lookupResult.record.name}</strong></div>
                              <div>Father's Name: {lookupResult.record.father_name}</div>
                              <div>Teaching Classes: {lookupResult.record.classes?.map(c => `${c.class_name} ${c.division && c.division !== 'None' ? `Div ${c.division}` : ''}`).join(', ')}</div>
                            </div>

                            <button
                              onClick={() => {
                                const navMad = activeTargetMadrasa?.code || effectiveMadrasaCode || madrasaCode;
                                persistSession('usthad', lookupResult.record, true, activeTargetMadrasa);
                                onNavigate({
                                  view: 'teacher',
                                  madrasaCode: navMad,
                                  teacherId: lookupResult.record.id
                                });
                              }}
                              className="w-full py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <span>Enter Usthad Portal</span>
                              <ArrowRight className="w-4 h-4" />
                            </button>
                          </div>
                        )}

                        {/* CASE 2: PENDING APPROVAL */}
                        {lookupResult.status === 'pending' && (
                          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3">
                            <div className="flex items-center gap-2">
                              <Clock className="w-5 h-5 text-amber-600" />
                              <div>
                                <h4 className="font-black text-amber-950 text-sm">Request Pending Approval</h4>
                                <span className="text-[11px] text-amber-700">Awaiting Sadar Usthad confirmation</span>
                              </div>
                            </div>

                            <p className="text-xs text-amber-800 leading-relaxed">
                              Your registration was submitted successfully. <strong>Sadar Usthad ({currentMadrasa?.sadar_name || 'Madrasa Admin'})</strong> has not approved your profile yet. Once approved, this screen will automatically refresh and enter your teaching portal.
                            </p>

                            <div className="bg-white p-3 rounded-xl border border-amber-200 text-slate-700 text-xs space-y-1">
                              <div>Submitted Name: <strong className="text-slate-900">{lookupResult.record.name}</strong></div>
                              <div>Phone: {lookupResult.record.phone}</div>
                              <div>Requested Classes: {lookupResult.record.classes?.map(c => `${c.class_name} ${c.division || ''}`).join(', ')}</div>
                            </div>

                            <div className="pt-2">
                              <button
                                type="button"
                                onClick={returnToSessionHome}
                                className="w-full py-2 px-3 rounded-xl border border-amber-300 hover:bg-amber-100 text-amber-900 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <RefreshCw className="w-3.5 h-3.5 text-amber-700" />
                                <span>Switch Account / Register Another Person</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {/* CASE 3: REJECTED */}
                        {lookupResult.status === 'rejected' && (
                          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 space-y-3">
                            <div className="flex items-center gap-2">
                              <AlertCircle className="w-5 h-5 text-red-600" />
                              <div>
                                <h4 className="font-black text-red-950 text-sm">
                                  {lookupResult.type === 'usthad' ? 'Registration Declined' : 'Enrollment Declined'}
                                </h4>
                                <span className="text-[11px] text-red-700">
                                  {lookupResult.type === 'usthad'
                                    ? 'This Usthad request was declined by Sadar Usthad'
                                    : 'This student request was declined by Class Usthad'}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={returnToSessionHome}
                              className="w-full py-2 px-3 rounded-xl border border-red-300 hover:bg-red-100 text-red-900 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5 text-red-700" />
                              <span>Back / Switch Account</span>
                            </button>
                          </div>
                        )}

                        {/* CASE 4: NOT FOUND / REMOVED */}
                        {lookupResult.status === 'not_found' && (
                          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 space-y-3 text-center">
                            <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
                            <div>
                              <h4 className="font-bold text-red-950 text-xs sm:text-sm">No Active Usthad Record Found</h4>
                              <p className="text-[11px] text-red-700 mt-1">
                                No Usthad profile was found matching "{alreadyName}" and "{alreadyPhone}" for Madrasa {effectiveMadrasaCode}. The profile may not exist or was removed.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setUsthadMode('new');
                                setUsthadName(alreadyName);
                                setUsthadPhone(alreadyPhone);
                                setLookupResult(null);
                              }}
                              className="px-4 py-2 rounded-xl bg-[#064E3B] text-white font-bold text-xs"
                            >
                              Fill New Join Registration Form
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* 2. USTHAD "NEW JOIN" FORM */}
                {usthadMode === 'new' && (
                  <form onSubmit={handleSubmitUsthad} className="space-y-4 text-xs">
                    <div className="border-b border-slate-100 pb-2">
                      <h3 className="font-bold text-slate-900 text-sm">Usthad Registration & Class Assignment</h3>
                      <p className="text-slate-500 text-[11px]">
                        Register your details. Sadar Usthad will approve and activate your teaching portal.
                      </p>
                    </div>

                    {renderMadrasaCodeControl()}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Usthad Full Name *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Usthad Abdul Rasheed"
                          value={usthadName}
                          onChange={(e) => setUsthadName(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Father's Name *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Muhammad Musliyar"
                          value={usthadFatherName}
                          onChange={(e) => setUsthadFatherName(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Phone / WhatsApp Number *</label>
                      <input
                        type="tel"
                        required
                        placeholder="+91 94471 22334"
                        value={usthadPhone}
                        onChange={(e) => setUsthadPhone(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                      />
                    </div>

                    {/* Dynamic Classes & Divisions */}
                    <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-100 space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <span className="font-bold text-emerald-950 text-xs">Assigned Classes & Divisions</span>
                          <p className="text-[11px] text-emerald-700">Select which classes you teach at this Madrasa</p>
                        </div>
                        <button
                          type="button"
                          onClick={handleAddClass}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#064E3B] text-white font-bold text-[11px] hover:bg-[#042F24] transition shadow-sm"
                        >
                          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                          <span>+ Add Other Class</span>
                        </button>
                      </div>

                      <div className="space-y-2">
                        {usthadClasses.map((item, index) => (
                          <div key={index} className="flex items-center gap-2 bg-white p-2.5 rounded-xl border border-emerald-200 shadow-2xs">
                            <div className="flex-1">
                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Class</label>
                              <select
                                value={item.class_name}
                                onChange={(e) => handleUpdateClass(index, 'class_name', e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium outline-none"
                              >
                                {USTHAD_CLASS_OPTIONS.map(c => (
                                  <option key={c} value={c}>{c}</option>
                                ))}
                              </select>
                            </div>

                            <div className="flex-1">
                              <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">Division</label>
                              <select
                                value={item.division}
                                onChange={(e) => handleUpdateClass(index, 'division', e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-medium outline-none"
                              >
                                <option value="A">Division A</option>
                                <option value="B">Division B</option>
                                <option value="C">Division C</option>
                                <option value="D">Division D</option>
                                <option value="None">No Division</option>
                              </select>
                            </div>

                            {usthadClasses.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveClass(index)}
                                className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 mt-4"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={!activeTargetMadrasa}
                      className={`w-full py-3 rounded-xl text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 mt-4 ${
                        !activeTargetMadrasa
                          ? 'bg-slate-400 cursor-not-allowed'
                          : 'bg-[#064E3B] hover:bg-[#042F24] cursor-pointer'
                      }`}
                    >
                      <span>Submit Usthad Registration</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                )}
              </>
            )}

            {/* SECTION B: STUDENT SECTION */}
            {roleChoice === 'student' && (
              <>
                {/* 1. STUDENT "ALREADY JOINED" FLOW */}
                {studentMode === 'already' && (
                  <div className="space-y-4 text-xs">
                    <div className="border-b border-slate-100 pb-2">
                      <h3 className="font-bold text-slate-900 text-sm">Student Portal Access (Already Joined)</h3>
                      <p className="text-slate-500 text-[11px]">
                        {lookupResult?.status === 'pending'
                          ? 'Your student enrollment request is awaiting Class Usthad acceptance.'
                          : 'Enter your registered Student Name and Phone Number to check your status and access your portal.'}
                      </p>
                    </div>

                    {(!lookupResult || lookupResult.status === 'not_found') && (
                      <form onSubmit={handleAlreadyJoinedLookup} className="space-y-3">
                        {renderMadrasaCodeControl()}

                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Student Full Name *</label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. Ahmad Bilal"
                            value={alreadyName}
                            onChange={(e) => setAlreadyName(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Registered Phone / WhatsApp *</label>
                          <input
                            type="tel"
                            required
                            placeholder="+91 98470 11111"
                            value={alreadyPhone}
                            onChange={(e) => setAlreadyPhone(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                          />
                        </div>

                        <button
                          type="submit"
                          className="w-full py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-sm transition flex items-center justify-center gap-2"
                        >
                          <LogIn className="w-4 h-4 text-[#22C55E]" />
                          <span>Join / Access Student Portal</span>
                        </button>
                      </form>
                    )}

                    {/* Lookup Result Feedback */}
                    {lookupResult && (
                      <div className="mt-4 pt-4 border-t border-slate-100 animate-fade-in">
                        {/* CASE 1: APPROVED */}
                        {lookupResult.status === 'approved' && (
                          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="w-5 h-5 text-[#22C55E]" />
                              <div>
                                <h4 className="font-black text-emerald-950 text-sm">Approved Student Profile</h4>
                                <span className="text-[11px] text-emerald-700">Enrolled and active in class roster</span>
                              </div>
                            </div>

                            <div className="bg-white p-3.5 rounded-xl border border-emerald-200 text-slate-700 space-y-1.5 text-xs">
                              <div className="flex justify-between items-center">
                                <span className="font-bold text-slate-900 text-sm">{lookupResult.record.name}</span>
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 font-mono font-bold text-[10px]">
                                  Roll #{lookupResult.record.roll_number}
                                </span>
                              </div>
                              <div className="text-slate-600">
                                Class: <strong className="text-slate-900">{lookupResult.record.class_name} {lookupResult.record.division && lookupResult.record.division !== 'None' ? `Div ${lookupResult.record.division}` : ''}</strong>
                              </div>
                              <div className="text-slate-600">
                                Gender: <strong>{lookupResult.record.gender}</strong> | Parent: <strong>{lookupResult.record.parent_name}</strong>
                              </div>
                            </div>

                            <button
                              onClick={() => {
                                const navMad = activeTargetMadrasa?.code || effectiveMadrasaCode || madrasaCode;
                                persistSession('student', lookupResult.record, true, activeTargetMadrasa);
                                onNavigate({
                                  view: 'student',
                                  madrasaCode: navMad,
                                  studentId: lookupResult.record.id
                                });
                              }}
                              className="w-full py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <span>Open Student Portal</span>
                              <ArrowRight className="w-4 h-4" />
                            </button>
                          </div>
                        )}

                        {/* CASE 2: PENDING APPROVAL */}
                        {lookupResult.status === 'pending' && (
                          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-3">
                            <div className="flex items-center gap-2">
                              <Clock className="w-5 h-5 text-amber-600" />
                              <div>
                                <h4 className="font-black text-amber-950 text-sm">Request Pending Usthad Approval</h4>
                                <span className="text-[11px] text-amber-700">Awaiting teacher confirmation</span>
                              </div>
                            </div>

                            <p className="text-xs text-amber-800 leading-relaxed">
                              Your request has been registered and delivered to your Class Usthad for acceptance. Once accepted, this screen will automatically refresh and enter your student portal.
                            </p>

                            <div className="bg-white p-3 rounded-xl border border-amber-200 text-slate-700 text-xs space-y-1">
                              <div>Student Name: <strong className="text-slate-900">{lookupResult.record.name}</strong></div>
                              <div>Class & Div: {lookupResult.record.class_name} {lookupResult.record.division || ''} (Roll #{lookupResult.record.roll_number})</div>
                              <div>Parent: {lookupResult.record.parent_name}</div>
                            </div>

                            <div className="pt-2">
                              <button
                                type="button"
                                onClick={returnToSessionHome}
                                className="w-full py-2 px-3 rounded-xl border border-amber-300 hover:bg-amber-100 text-amber-900 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                              >
                                <RefreshCw className="w-3.5 h-3.5 text-amber-700" />
                                <span>Switch Account / Register Another Person</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {/* CASE 3: REJECTED */}
                        {lookupResult.status === 'rejected' && (
                          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 space-y-3">
                            <div className="flex items-center gap-2">
                              <AlertCircle className="w-5 h-5 text-red-600" />
                              <div>
                                <h4 className="font-black text-red-950 text-sm">
                                  {lookupResult.type === 'usthad' ? 'Registration Declined' : 'Enrollment Declined'}
                                </h4>
                                <span className="text-[11px] text-red-700">
                                  {lookupResult.type === 'usthad'
                                    ? 'This Usthad request was declined by Sadar Usthad'
                                    : 'This student request was declined by Class Usthad'}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={returnToSessionHome}
                              className="w-full py-2 px-3 rounded-xl border border-red-300 hover:bg-red-100 text-red-900 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5 text-red-700" />
                              <span>Back / Switch Account</span>
                            </button>
                          </div>
                        )}

                        {/* CASE 4: NOT FOUND / REMOVED */}
                        {lookupResult.status === 'not_found' && (
                          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 space-y-3 text-center">
                            <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
                            <div>
                              <h4 className="font-bold text-red-950 text-xs sm:text-sm">No Active Student Record Found</h4>
                              <p className="text-[11px] text-red-700 mt-1">
                                No student profile was found matching "{alreadyName}" and "{alreadyPhone}" for Madrasa {effectiveMadrasaCode}. The profile may not exist or was removed.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setStudentMode('new');
                                setStudentName(alreadyName);
                                setStudentPhone(alreadyPhone);
                                setLookupResult(null);
                              }}
                              className="px-4 py-2 rounded-xl bg-[#064E3B] text-white font-bold text-xs"
                            >
                              Fill New Join Enrollment Form
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* 2. STUDENT "NEW JOIN" FORM */}
                {studentMode === 'new' && (
                  <form onSubmit={handleSubmitStudent} className="space-y-4 text-xs">
                    <div className="border-b border-slate-100 pb-2">
                      <h3 className="font-bold text-slate-900 text-sm">Student Enrollment Form</h3>
                      <p className="text-slate-500 text-[11px]">
                        Automatic Usthad assignment based on your selected Class & Division.
                      </p>
                    </div>

                    {renderMadrasaCodeControl()}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Student Full Name *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Ahmad Bilal"
                          value={studentName}
                          onChange={(e) => setStudentName(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                        />
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Parent / Guardian Name *</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Bilal Haji"
                          value={parentName}
                          onChange={(e) => setParentName(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Phone / WhatsApp *</label>
                        <input
                          type="tel"
                          required
                          placeholder="+91 98470 12345"
                          value={studentPhone}
                          onChange={(e) => setStudentPhone(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                        />
                      </div>

                      {/* Gender: Boy / Girl */}
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Gender *</label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setGender('Boy')}
                            className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
                              gender === 'Boy'
                                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            Boy
                          </button>
                          <button
                            type="button"
                            onClick={() => setGender('Girl')}
                            className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
                              gender === 'Girl'
                                ? 'bg-pink-600 text-white border-pink-600 shadow-sm'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            Girl
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Class & Division Selectors - ONLY classes & divisions assigned to Usthads */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Class *</label>
                        <select
                          value={selectedClass}
                          onChange={(e) => setSelectedClass(e.target.value)}
                          disabled={availableClasses.length === 0}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium outline-none focus:ring-2 focus:ring-[#10B981]"
                        >
                          {availableClasses.length === 0 ? (
                            <option value="">No Classes Assigned</option>
                          ) : (
                            availableClasses.map(c => (
                              <option key={c} value={c}>{c}</option>
                            ))
                          )}
                        </select>
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">Division *</label>
                        <select
                          value={selectedDivision}
                          onChange={(e) => setSelectedDivision(e.target.value)}
                          disabled={availableDivisions.length === 0}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium outline-none focus:ring-2 focus:ring-[#10B981]"
                        >
                          {availableDivisions.length === 0 ? (
                            <option value="None">No Division</option>
                          ) : (
                            availableDivisions.map(d => (
                              <option key={d} value={d}>
                                {d === 'None' ? 'No Division' : `Division ${d}`}
                              </option>
                            ))
                          )}
                        </select>
                      </div>
                    </div>

                    {/* Warning if no Usthads have assigned classes in this madrasa yet */}
                    {availableClasses.length === 0 && (
                      <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                        <div className="flex items-center gap-2 font-bold mb-1">
                          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                          <span>No Classes Assigned Yet</span>
                        </div>
                        <p className="text-[11px] text-amber-800 leading-snug">
                          No Usthads have registered or assigned teaching classes for {activeTargetMadrasa?.name || effectiveMadrasaCode} yet.
                          Usthads must register and assign classes first so students can select them.
                        </p>
                      </div>
                    )}

                    {/* Auto-Display Assigned Usthad Name directly ABOVE Class Roll Number */}
                    <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 sm:p-3.5 shadow-2xs">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[11px] font-bold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Assigned Class Usthad</span>
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-[#064E3B] border border-emerald-300">
                          Auto-Assigned
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[#064E3B] text-[#22C55E] flex items-center justify-center font-black text-sm shrink-0 shadow-xs">
                          {assignedUsthadNames.length > 0 ? assignedUsthadNames[0].charAt(0) : 'U'}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-black text-slate-900 text-sm truncate">
                            {assignedUsthadNames.length > 0 ? assignedUsthadNames.join(', ') : 'No Usthad Assigned for this Class & Div'}
                          </div>
                          <p className="text-[11px] text-emerald-800 leading-tight mt-0.5">
                            {assignedUsthadNames.length > 0
                              ? `Assigned faculty for ${selectedClass} ${selectedDivision !== 'None' ? `Div ${selectedDivision}` : ''}. Your enrollment will be delivered to this Usthad's portal.`
                              : 'Please select an assigned class & division.'}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Class Roll Number (numeric, e.g. 1, 2, 3...) positioned directly BELOW the indicator */}
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Class Roll Number *</label>
                      <input
                        type="number"
                        min="1"
                        max="200"
                        required
                        placeholder="e.g. 1, 2, 3..."
                        value={rollNumber}
                        onChange={(e) => setRollNumber(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold text-slate-900 focus:ring-2 focus:ring-[#10B981] outline-none"
                      />
                      <p className="text-[11px] text-slate-500 mt-1">
                        Enter numeric roll number assigned to the student in this class (Boys 1, 2, 3... and Girls 1, 2, 3...).
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={availableClasses.length === 0 || !activeTargetMadrasa}
                      className={`w-full py-3 rounded-xl text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 mt-4 ${
                        availableClasses.length === 0 || !activeTargetMadrasa
                          ? 'bg-slate-400 cursor-not-allowed'
                          : 'bg-[#064E3B] hover:bg-[#042F24] cursor-pointer'
                      }`}
                    >
                      <span>Submit Student Registration</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                )}
              </>
            )}
            </>
            )}
          </div>
        )}
      </div>

      {/* Confirmation Guard Modal before unlocking Madrasa Code edit in Student Flow */}
      {showStudentCodeConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-amber-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-black text-slate-900 text-base">Change Madrasa Code?</h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Are you sure you want to change the Madrasa Code? Changing this connects your registration to a different madrasa.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowStudentCodeConfirm(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmStudentCodeEdit}
                className="px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-sm transition cursor-pointer"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
