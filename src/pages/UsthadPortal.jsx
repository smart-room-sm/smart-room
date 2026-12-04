import React, { useState, useEffect, useRef } from 'react';
import { useData } from '../context/DataContext';
import { sortStudentsBoysFirst } from '../utils/sorting';
import {
  upsertSavedSession,
  clearActiveUserSession,
  isRecordApproved,
  isRecordPending,
  isRecordRemoved
} from '../utils/sessions';
import Avatar from '../components/Avatar';
import ImageCropperModal from '../components/ImageCropperModal';
import MarkCardModal from '../components/MarkCardModal';
import RankPosterModal from '../components/RankPosterModal';
import ConfirmRemoveModal from '../components/ConfirmRemoveModal';
import IbadahIcon from '../components/IbadahIcon';
import TopRankingsCarousel from '../components/TopRankingsCarousel';
import {
  PRAYER_KEYS,
  PRAYER_LABELS,
  isSameClassAndDivision,
  normalizeClassStr,
  normalizeDivisionStr,
  formatClassDivisionLabel,
  collectMadrasaClasses,
  getPrayerStatus,
  computeDailyIbadahMetrics,
  getPeriodDateRange,
  computeClassRankings,
  computeMadrasaRankings,
  computeLetterGrade
} from '../utils/analytics';
import {
  UserCheck, Users, CheckCircle2, XCircle, Clock,
  Calendar, BookOpen, Check, Plus, Eye,
  ArrowLeft, Home, LogOut, AlertCircle, Trash2,
  DollarSign, Receipt, FileText, Trophy, Sparkles,
  ChevronRight, ChevronDown, Printer, Download, Save, X, Send,
  Menu, Camera
} from 'lucide-react';
import confetti from 'canvas-confetti';

const ATTENDANCE_STATUSES = ['Present', 'Absent', 'Late', 'Excused', 'Leave', 'Sick'];

export default function UsthadPortal({ madrasaCode, teacherId, isSadarViewing, onBackToMadrasaAdmin, onNavigate }) {
  const {
    madrasas,
    teachers,
    students,
    attendance,
    ibadahRecords,
    homework,
    leaveRequests,
    fees = [],
    teacherCheckIns = [],
    diaryEntries = [],
    exams = [],
    approveStudent,
    rejectStudent,
    removeStudent,
    markAttendance,
    addHomework,
    updateHomeworkEvaluation,
    updateLeaveStatus,
    createFee,
    updateFeePayment,
    updateTeacherPhoto,
    addTeacherClass,
    removeTeacherClass,
    recordTeacherCheckInOut,
    addDiaryEntry,
    deleteDiaryEntry,
    createExam,
    updateExamMarks,
    deleteExam,
    showToast
  } = useData();

  const normalizedMadrasaCode = (madrasaCode || '').trim().toUpperCase();
  const currentUsthad = teachers.find(t => t.id === teacherId);
  const madrasa = madrasas.find(
    m => (m.code || '').trim().toUpperCase() === normalizedMadrasaCode
  );
  const assignedClasses = (currentUsthad?.classes || []).filter(c => c && normalizeClassStr(c.class_name));
  const hasAssignedClasses = assignedClasses.length > 0;

  const [selectedClassIndex, setSelectedClassIndex] = useState(0);
  const [classDropdownOpen, setClassDropdownOpen] = useState(false);
  const classDropdownRef = useRef(null);
  const [attClassDropdownOpen, setAttClassDropdownOpen] = useState(false);
  const attClassDropdownRef = useRef(null);
  const [showAddClassModal, setShowAddClassModal] = useState(false);
  const [addClassName, setAddClassName] = useState('Class 1');
  const [addClassDivision, setAddClassDivision] = useState('A');
  const [addingClass, setAddingClass] = useState(false);
  const [classToRemove, setClassToRemove] = useState(null);
  const [removingClass, setRemovingClass] = useState(false);
  const [pendingSwitchClassKey, setPendingSwitchClassKey] = useState(null);
  const activeClass = hasAssignedClasses ? (assignedClasses[selectedClassIndex] || assignedClasses[0]) : null;

  const toClassKey = (clsObj) =>
    clsObj && normalizeClassStr(clsObj.class_name)
      ? `${normalizeClassStr(clsObj.class_name).toLowerCase()}___${normalizeDivisionStr(clsObj.division).toLowerCase()}`
      : null;

  // Automatically lock active class index once added/removed classes land in Firestore listener
  useEffect(() => {
    if (!pendingSwitchClassKey || !Array.isArray(currentUsthad?.classes)) return;
    const validClasses = currentUsthad.classes.filter(c => c && normalizeClassStr(c.class_name));
    const idx = validClasses.findIndex(c => toClassKey(c) === pendingSwitchClassKey);
    if (idx !== -1) {
      setSelectedClassIndex(idx);
      setAttProxyClassKey(null);
      setPendingSwitchClassKey(null);
    }
  }, [pendingSwitchClassKey, currentUsthad?.classes]);

  // Close custom class dropdowns / modals on outside click or Escape key
  useEffect(() => {
    if (!classDropdownOpen && !attClassDropdownOpen && !showAddClassModal && !classToRemove) return;
    const handlePointerDown = (e) => {
      if (classDropdownOpen && classDropdownRef.current && !classDropdownRef.current.contains(e.target)) {
        setClassDropdownOpen(false);
      }
      if (attClassDropdownOpen && attClassDropdownRef.current && !attClassDropdownRef.current.contains(e.target)) {
        setAttClassDropdownOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setClassDropdownOpen(false);
        setAttClassDropdownOpen(false);
        if (!addingClass) setShowAddClassModal(false);
        if (!removingClass) setClassToRemove(null);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [classDropdownOpen, attClassDropdownOpen, showAddClassModal, addingClass, classToRemove, removingClass]);

  // Main navigation sections & Menu notification seen-state
  const [activeSection, setActiveSectionState] = useState('home'); // 'home' | 'roster' | 'attendance' | 'ibadah' | 'homework' | 'leaves' | 'diary' | 'exams' | 'ranking' | 'fees' | 'checkin'
  const [showMenuDrawer, setShowMenuDrawer] = useState(false);
  const [attProxyClassKey, setAttProxyClassKey] = useState(null); // null => own activeClass; string => substitute class key inside Attendance only
  const [defaultRecentCutoff] = useState(() => new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
  const seenStorageKey = madrasaCode && teacherId
    ? `smart_room_usthad_menu_seen_${(madrasaCode || '').trim().toUpperCase()}_${teacherId}`
    : null;
  const [seenState, setSeenState] = useState(() => {
    if (!seenStorageKey) return { sections: {} };
    try {
      const raw = localStorage.getItem(seenStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return { sections: parsed.sections || {} };
        }
      }
    } catch (e) {
      console.error('Failed reading Usthad menu seen state:', e);
    }
    return { sections: {} };
  });
  const [locallyHandledStudentIds, setLocallyHandledStudentIds] = useState([]);
  const setActiveSection = (sectionId) => {
    setShowMenuDrawer(false);
    setClassDropdownOpen(false);
    setAttClassDropdownOpen(false);
    if (sectionId !== 'attendance' && attProxyClassKey !== null) {
      setAttProxyClassKey(null);
    }
    setActiveSectionState(sectionId);
  };
  const [confirmRemoveStudent, setConfirmRemoveStudent] = useState(null);
  const [removingStudent, setRemovingStudent] = useState(false);

  // Photo Cropper
  const photoInputRef = useRef(null);
  const [cropFile, setCropFile] = useState(null);
  const [showCropper, setShowCropper] = useState(false);

  const handlePhotoFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setCropFile(file);
      setShowCropper(true);
    }
    e.target.value = '';
  };

  const syncUsthadSavedSession = (classesList, makeActive = true) => {
    if (!currentUsthad || isSadarViewing) return;
    upsertSavedSession(
      {
        role: 'usthad',
        madrasaCode: normalizedMadrasaCode,
        madrasaName: madrasa?.name || `Madrasa ${normalizedMadrasaCode}`,
        recordId: currentUsthad.id,
        name: currentUsthad.name,
        phone: currentUsthad.phone,
        photo_url: currentUsthad.photo_url || null,
        classes: Array.isArray(classesList) ? classesList : (currentUsthad.classes || []),
        status: isRecordApproved(currentUsthad) ? 'approved' : 'pending',
        approved: isRecordApproved(currentUsthad)
      },
      makeActive
    );
  };

  // Switch Account (preserves saved profile card in Welcome Back while clearing auto-entry)
  const handleSwitchAccount = () => {
    syncUsthadSavedSession(currentUsthad?.classes || [], false);
    clearActiveUserSession(normalizedMadrasaCode);
    if (onNavigate) {
      onNavigate({ view: 'join', madrasaCode, isJoin: true, fromSuperAdmin: false });
    } else {
      window.location.search = `?madrasa=${madrasaCode}&join=true`;
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];

  const isAssignedToStudentClass = (clsName, divName) =>
    hasAssignedClasses &&
    assignedClasses.some(c => isSameClassAndDivision(clsName, divName, c.class_name, c.division));

  // Filter approved/enrolled students belonging to active assigned class & division
  const classStudents = activeClass
    ? students.filter(s => {
        const matchMadrasa = (s.madrasa_code || '').trim().toUpperCase() === normalizedMadrasaCode;
        const notRemoved = !isRecordRemoved(s);
        return matchMadrasa && notRemoved && isSameClassAndDivision(s.class_name, s.division, activeClass.class_name, activeClass.division);
      })
    : [];

  // Pending student join requests strictly scoped to THIS Usthad's own assigned classes & divisions
  const pendingStudents = hasAssignedClasses
    ? students.filter(s => {
        const matchMadrasa = (s.madrasa_code || '').trim().toUpperCase() === normalizedMadrasaCode;
        const notRemoved = !isRecordRemoved(s);
        return (
          matchMadrasa &&
          notRemoved &&
          isRecordPending(s) &&
          isAssignedToStudentClass(s.class_name, s.division)
        );
      })
    : [];

  const approvedStudents = classStudents.filter(isRecordApproved);
  const sortedStudents = sortStudentsBoysFirst(approvedStudents);
  const boyStudents = sortedStudents.filter(s => (s.gender || '').toLowerCase() === 'boy');
  const girlStudents = sortedStudents.filter(s => (s.gender || '').toLowerCase() === 'girl');

  // =====================================
  // 1. TEACHER CHECK-IN / CHECK-OUT & LOG
  // =====================================
  const myCheckInHistory = teacherCheckIns
    .filter(c => c.teacher_id === teacherId && c.madrasa_code === madrasaCode)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const todayCheckInDoc = myCheckInHistory.find(c => c.date === todayStr);
  const isCheckedInNow = todayCheckInDoc?.status === 'Checked In';

  const handleToggleCheckInOut = async () => {
    const type = isCheckedInNow ? 'check_out' : 'check_in';
    await recordTeacherCheckInOut({
      teacher_id: teacherId,
      teacher_name: currentUsthad?.name || 'Class Usthad',
      madrasa_code: madrasaCode,
      date: todayStr,
      type
    });
    if (type === 'check_in') {
      confetti({ particleCount: 35, spread: 50 });
    }
  };

  // =====================================
  // 2. ATTENDANCE MANAGER (Date + Status + Late Arrival Time + Substitute Class Selector)
  // =====================================
  const [attDate, setAttDate] = useState(todayStr);
  const [attDraft, setAttDraft] = useState({}); // { [studentId]: { status, is_late, arrival_time, note } }
  const [savingAtt, setSavingAtt] = useState(false);

  const effectiveAttProxyClassKey = activeSection === 'attendance' ? attProxyClassKey : null;

  const madrasaCodeUpper = (madrasaCode || '').trim().toUpperCase();
  const madrasaApprovedTeachers = teachers.filter(
    t => (t.madrasa_code || '').trim().toUpperCase() === madrasaCodeUpper && isRecordApproved(t)
  );
  const madrasaApprovedStudents = students.filter(
    s => (s.madrasa_code || '').trim().toUpperCase() === madrasaCodeUpper && !isRecordRemoved(s) && isRecordApproved(s)
  );
  const allMadrasaClasses = collectMadrasaClasses({
    teachers: madrasaApprovedTeachers,
    students: madrasaApprovedStudents,
    madrasaCode
  });

  const myAttendanceClasses = assignedClasses.map((cls, idx) => {
    const normCls = normalizeClassStr(cls.class_name);
    const normDiv = normalizeDivisionStr(cls.division);
    return {
      key: `${normCls.toLowerCase()}___${normDiv.toLowerCase()}`,
      idx,
      class_name: normCls,
      division: normDiv,
      full_label: formatClassDivisionLabel(normCls, normDiv)
    };
  });
  const myClassKeySet = new Set(myAttendanceClasses.map(c => c.key));
  const otherAttendanceClasses = allMadrasaClasses.filter(c => !myClassKeySet.has(c.key));
  const selectedOtherClass = effectiveAttProxyClassKey
    ? otherAttendanceClasses.find(c => c.key === effectiveAttProxyClassKey) || null
    : null;
  const isSubstituteMode = !!selectedOtherClass;

  const STANDARD_ADD_CLASSES = [
    'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
    'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10', '+1', '+2'
  ];
  const ADDABLE_DIVISION_OPTIONS = ['A', 'B', 'C', 'D', 'None'];
  const addableClassOptions = Array.from(
    new Set([
      ...STANDARD_ADD_CLASSES,
      ...otherAttendanceClasses.map(c => c.class_name).filter(Boolean)
    ])
  );

  const openAddClassModal = () => {
    setClassDropdownOpen(false);
    if (otherAttendanceClasses.length > 0) {
      setAddClassName(otherAttendanceClasses[0].class_name);
      setAddClassDivision(otherAttendanceClasses[0].division || 'None');
    } else {
      let defaultCls = addableClassOptions[0] || 'Class 1';
      let defaultDiv = 'A';
      outer: for (const clsOpt of addableClassOptions) {
        for (const divOpt of ADDABLE_DIVISION_OPTIONS) {
          const candKey = `${normalizeClassStr(clsOpt).toLowerCase()}___${normalizeDivisionStr(divOpt).toLowerCase()}`;
          if (!myClassKeySet.has(candKey)) {
            defaultCls = clsOpt;
            defaultDiv = divOpt;
            break outer;
          }
        }
      }
      setAddClassName(defaultCls);
      setAddClassDivision(defaultDiv);
    }
    setShowAddClassModal(true);
  };

  const normalizedAddCandidateKey = `${normalizeClassStr(addClassName).toLowerCase()}___${normalizeDivisionStr(addClassDivision).toLowerCase()}`;
  const isCandidateAlreadyAssigned = myClassKeySet.has(normalizedAddCandidateKey);

  const handleConfirmAddClass = async (e) => {
    e?.preventDefault();
    if (!currentUsthad || addingClass || !addClassName) return;
    setAddingClass(true);
    try {
      const res = await addTeacherClass(currentUsthad.id, {
        class_name: addClassName,
        division: addClassDivision || 'None'
      });
      if (!res?.success) return;

      const addedCls = res.addedClass || {
        class_name: normalizeClassStr(addClassName),
        division: normalizeDivisionStr(addClassDivision || 'None')
      };
      const targetKey = `${normalizeClassStr(addedCls.class_name).toLowerCase()}___${normalizeDivisionStr(addedCls.division).toLowerCase()}`;

      const updatedClasses = Array.isArray(res.classes) ? res.classes : (currentUsthad.classes || []);
      const localMatchIdx = updatedClasses.findIndex(c =>
        isSameClassAndDivision(c.class_name, c.division, addedCls.class_name, addedCls.division)
      );

      syncUsthadSavedSession(updatedClasses, true);

      setPendingSwitchClassKey(targetKey);
      if (localMatchIdx >= 0) {
        setSelectedClassIndex(localMatchIdx);
      }
      setAttProxyClassKey(null);
      setShowMenuDrawer(false);
      setActiveSection('home');
      setShowAddClassModal(false);
    } finally {
      setAddingClass(false);
    }
  };

  const openRemoveClassConfirm = (clsObj, idx) => {
    setClassDropdownOpen(false);
    setClassToRemove({
      cls: clsObj,
      idx,
      label: formatClassDivisionLabel(clsObj.class_name, clsObj.division)
    });
  };

  const handleConfirmRemoveClass = async () => {
    if (!currentUsthad || !classToRemove || removingClass) return;
    setRemovingClass(true);
    try {
      const removedCls = classToRemove.cls;
      const removedWasActive = activeClass
        ? isSameClassAndDivision(activeClass.class_name, activeClass.division, removedCls.class_name, removedCls.division)
        : false;
      const prevActiveKey = activeClass ? toClassKey(activeClass) : null;

      const res = await removeTeacherClass(currentUsthad.id, removedCls);
      if (!res?.success) return;

      const updatedClasses = Array.isArray(res.classes) ? res.classes : [];
      const remainingValid = updatedClasses.filter(c => c && normalizeClassStr(c.class_name));

      syncUsthadSavedSession(updatedClasses, true);

      if (remainingValid.length === 0) {
        setPendingSwitchClassKey(null);
        setSelectedClassIndex(0);
      } else if (removedWasActive) {
        const nextIdx = Math.min(classToRemove.idx, remainingValid.length - 1);
        const nextClass = remainingValid[nextIdx] || remainingValid[0];
        setPendingSwitchClassKey(toClassKey(nextClass));
        setSelectedClassIndex(nextIdx);
      } else if (prevActiveKey) {
        const preservedIdx = remainingValid.findIndex(c => toClassKey(c) === prevActiveKey);
        if (preservedIdx >= 0) {
          setPendingSwitchClassKey(prevActiveKey);
          setSelectedClassIndex(preservedIdx);
        } else {
          setPendingSwitchClassKey(toClassKey(remainingValid[0]));
          setSelectedClassIndex(0);
        }
      }

      setAttProxyClassKey(null);
      setClassToRemove(null);
    } finally {
      setRemovingClass(false);
    }
  };
  const attActiveClass = isSubstituteMode ? selectedOtherClass : activeClass;
  const attStudents = isSubstituteMode
    ? (attActiveClass
        ? sortStudentsBoysFirst(
            madrasaApprovedStudents.filter(s =>
              isSameClassAndDivision(s.class_name, s.division, attActiveClass.class_name, attActiveClass.division)
            )
          )
        : [])
    : sortedStudents;

  const activeStudentIds = new Set(sortedStudents.map(s => s.id));
  const attStudentIds = new Set(attStudents.map(s => s.id));

  // Deduplicate attendance per student in the active Attendance view class for attDate
  const classAttendanceByStudent = new Map();
  attendance
    .filter(a =>
      a.madrasa_code === madrasaCode &&
      a.date === attDate &&
      attStudentIds.has(a.student_id)
    )
    .sort((a, b) => (a.updated_at || a.created_at || '').localeCompare(b.updated_at || b.created_at || ''))
    .forEach(rec => {
      classAttendanceByStudent.set(rec.student_id, rec);
    });
  const classAttendanceForDate = Array.from(classAttendanceByStudent.values());
  const substituteMarkersForDate = Array.from(
    new Set(
      classAttendanceForDate
        .filter(rec => rec.isSubstitute && rec.markedByUsthadName)
        .map(rec => rec.markedByUsthadName)
    )
  );

  const attRecordsSignature = classAttendanceForDate
    .map(a => `${a.student_id}:${a.status}:${a.is_late}:${a.arrival_time || ''}:${a.updated_at || ''}`)
    .join('|');

  // Sync draft when date, class, substitute selection, or live attendance records update
  useEffect(() => {
    const next = {};
    attStudents.forEach(st => {
      const existing = classAttendanceByStudent.get(st.id);
      if (existing) {
        next[st.id] = {
          status: existing.status || 'Present',
          is_late: !!existing.is_late || existing.status === 'Late',
          arrival_time: existing.arrival_time || '',
          note: existing.note || ''
        };
      }
    });
    setAttDraft(next);
  }, [attDate, selectedClassIndex, effectiveAttProxyClassKey, attRecordsSignature, attStudents.length]);

  // Deduplicated today's attendance stats strictly for own assigned active class students (never > 100%)
  const todayAttendanceByStudent = new Map();
  attendance
    .filter(a =>
      a.madrasa_code === madrasaCode &&
      a.date === todayStr &&
      activeStudentIds.has(a.student_id)
    )
    .sort((a, b) => (a.updated_at || a.created_at || '').localeCompare(b.updated_at || b.created_at || ''))
    .forEach(rec => {
      todayAttendanceByStudent.set(rec.student_id, rec);
    });
  const dedupedTodayAttendance = Array.from(todayAttendanceByStudent.values());
  const presentCount = Math.min(
    sortedStudents.length,
    dedupedTodayAttendance.filter(a => a.status === 'Present' || a.status === 'Late').length
  );
  const attendanceRate = sortedStudents.length > 0
    ? Math.min(100, Math.round((presentCount / sortedStudents.length) * 100))
    : 0;

  const setStudentAttDraft = (studentId, updates) => {
    setAttDraft(prev => ({
      ...prev,
      [studentId]: {
        status: prev[studentId]?.status || 'Present',
        is_late: prev[studentId]?.is_late || false,
        arrival_time: prev[studentId]?.arrival_time || '',
        note: prev[studentId]?.note || '',
        ...updates
      }
    }));
  };

  const getAttendanceAuditMeta = () => ({
    markedByUsthadId: currentUsthad?.id || null,
    markedByUsthadName: isSadarViewing
      ? (madrasa?.sadar_name ? `${madrasa.sadar_name} (Sadar)` : 'Sadar Usthad')
      : (currentUsthad?.name || 'Class Usthad'),
    isSubstitute: isSubstituteMode
  });

  const handleSaveAttendanceBatch = async () => {
    const auditMeta = getAttendanceAuditMeta();
    const recordsToSave = attStudents
      .filter(st => attDraft[st.id]?.status)
      .map(st => ({
        student_id: st.id,
        madrasa_code: madrasaCode,
        class_name: attActiveClass.class_name,
        division: attActiveClass.division || 'None',
        date: attDate,
        status: attDraft[st.id].status,
        is_late: attDraft[st.id].is_late || attDraft[st.id].status === 'Late',
        arrival_time: attDraft[st.id].arrival_time || '',
        note: attDraft[st.id].note || '',
        ...auditMeta
      }));

    if (recordsToSave.length === 0) {
      showToast('Please select status for at least one student.', 'error');
      return;
    }
    setSavingAtt(true);
    await markAttendance(recordsToSave);
    setSavingAtt(false);
  };

  const handleMarkAllPresent = async () => {
    if (attStudents.length === 0) {
      showToast('No approved students in this class.', 'error');
      return;
    }
    const auditMeta = getAttendanceAuditMeta();
    const records = attStudents.map(st => ({
      student_id: st.id,
      madrasa_code: madrasaCode,
      class_name: attActiveClass.class_name,
      division: attActiveClass.division || 'None',
      date: attDate,
      status: 'Present',
      is_late: false,
      arrival_time: '',
      note: '',
      ...auditMeta
    }));
    await markAttendance(records);
  };

  const [showAttendancePdfModal, setShowAttendancePdfModal] = useState(false);

  const buildAttendanceExportData = () => {
    const classNameNorm = attActiveClass ? normalizeClassStr(attActiveClass.class_name) : '';
    const divisionNorm = attActiveClass ? normalizeDivisionStr(attActiveClass.division) : 'None';
    const classLabel = attActiveClass
      ? formatClassDivisionLabel(attActiveClass.class_name, attActiveClass.division)
      : 'No Class Assigned';
    const counts = {
      Total: attStudents.length,
      Present: 0,
      Absent: 0,
      Late: 0,
      Excused: 0,
      Leave: 0,
      Sick: 0,
      Unmarked: 0
    };
    const rows = attStudents.map(st => {
      const draft = attDraft[st.id];
      const existingRec = classAttendanceByStudent.get(st.id);
      const status = draft?.status || existingRec?.status || 'Unmarked';
      const isLate = !!(draft?.is_late ?? existingRec?.is_late) || status === 'Late';
      const arrivalTime = isLate ? (draft?.arrival_time || existingRec?.arrival_time || '') : '';
      const note = draft?.note ?? existingRec?.note ?? '';
      if (Object.prototype.hasOwnProperty.call(counts, status)) {
        counts[status] += 1;
      } else {
        counts.Unmarked += 1;
      }
      return {
        id: st.id,
        roll_number: st.roll_number ?? '',
        name: st.name || '',
        gender: st.gender || '',
        status,
        arrivalTime,
        note
      };
    });
    return { classNameNorm, divisionNorm, classLabel, counts, rows };
  };

  const handleDownloadAttendanceCsv = () => {
    const { classNameNorm, divisionNorm, classLabel, rows } = buildAttendanceExportData();
    const madrasaDisplayName = madrasa?.name || `Madrasa ${normalizedMadrasaCode}`;
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const headers = [
      'Madrasa',
      'Madrasa Code',
      'Class',
      'Division',
      'Date',
      'Roll #',
      'Gender',
      'Student Name',
      'Attendance Status',
      'Arrival Time',
      'Note'
    ];
    const csvRows = rows.map(r =>
      [
        escapeCsv(madrasaDisplayName),
        escapeCsv(normalizedMadrasaCode),
        escapeCsv(classNameNorm),
        escapeCsv(divisionNorm),
        escapeCsv(attDate),
        escapeCsv(r.roll_number),
        escapeCsv(r.gender),
        escapeCsv(r.name),
        escapeCsv(r.status),
        escapeCsv(r.arrivalTime),
        escapeCsv(r.note)
      ].join(',')
    );
    const csv = `\uFEFF${[headers.map(escapeCsv).join(','), ...csvRows].join('\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const codeSlug = (normalizedMadrasaCode || 'SMART_ROOM').replace(/[^A-Za-z0-9_-]+/g, '_');
    const classSlug = classLabel.replace(/[^A-Za-z0-9_-]+/g, '_');
    link.href = url;
    link.download = `${codeSlug}_${classSlug}_Attendance_${attDate}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Attendance CSV downloaded (${classLabel} • ${attDate})!`);
  };

  const handlePrintAttendancePdf = () => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    document.body.classList.add('printing-attendance-report');
    const cleanup = () => {
      document.body.classList.remove('printing-attendance-report');
    };
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
    setTimeout(cleanup, 1500);
  };

  // =====================================
  // 3. IBADAH TRACKER & REPORT GENERATOR
  // =====================================
  const [ibadahPeriod, setIbadahPeriod] = useState('daily'); // 'daily' | 'weekly' | 'monthly' | 'custom'
  const [ibadahDate, setIbadahDate] = useState(todayStr);
  const [ibadahCustomStart, setIbadahCustomStart] = useState(todayStr);
  const [ibadahCustomEnd, setIbadahCustomEnd] = useState(todayStr);
  const [inspectIbadahStudent, setInspectIbadahStudent] = useState(null);

  const ibadahRange = getPeriodDateRange(ibadahPeriod, ibadahCustomStart, ibadahCustomEnd, ibadahDate);
  const periodIbadahRecords = ibadahRecords.filter(ib =>
    ib.madrasa_code === madrasaCode &&
    ib.date >= ibadahRange.startDate &&
    ib.date <= ibadahRange.endDate &&
    sortedStudents.some(s => s.id === ib.student_id)
  );

  // Today's Ibadah quick stats (for header/home)
  const todayClassIbadah = ibadahRecords.filter(ib =>
    ib.madrasa_code === madrasaCode &&
    ib.date === todayStr &&
    sortedStudents.some(s => s.id === ib.student_id)
  );
  const ibadahSubmittedCount = new Set(todayClassIbadah.map(ib => ib.student_id)).size;
  const ibadahPendingCount = Math.max(0, sortedStudents.length - ibadahSubmittedCount);
  const ibadahAvgRate = todayClassIbadah.length > 0
    ? Math.round(todayClassIbadah.reduce((acc, r) => acc + computeDailyIbadahMetrics(r).completionRate, 0) / todayClassIbadah.length)
    : 0;

  // Period report totals
  let periodTotalPrayers = 0;
  let periodTotalQuran = 0;
  periodIbadahRecords.forEach(r => {
    const m = computeDailyIbadahMetrics(r);
    periodTotalPrayers += m.prayersCount;
    periodTotalQuran += m.quranPages;
  });
  const periodSubmittedStudentsCount = new Set(periodIbadahRecords.map(r => r.student_id)).size;

  const handleExportIbadahCsv = () => {
    const headers = ['Roll No', 'Student Name', 'Score', 'Prayers', 'Quran Pages', 'Swalath', 'Reading', 'Consistency %'];
    const rows = sortedStudents.map(st => {
      const recs = periodIbadahRecords.filter(r => r.student_id === st.id);
      let sc = 0, pr = 0, qp = 0, sw = 0, br = 0;
      recs.forEach(r => {
        const m = computeDailyIbadahMetrics(r);
        sc += m.score; pr += m.prayersCount; qp += m.quranPages; sw += m.swalathCount; br += m.bookReadingCount;
      });
      const cons = Math.min(100, Math.round((new Set(recs.map(r => r.date)).size / ibadahRange.expectedDays) * 100));
      return [st.roll_number, `"${st.name}"`, sc, pr, qp, sw, br, `${cons}%`].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `Ibadah_Report_${activeClass?.class_name || 'Class'}_${ibadahRange.startDate}_to_${ibadahRange.endDate}.csv`;
    link.click();
    showToast('Ibadah CSV report downloaded!');
  };

  // =====================================
  // 4. HOMEWORK CREATION & EVALUATION
  // =====================================
  const [showHomeworkModal, setShowHomeworkModal] = useState(false);
  const [hwTitle, setHwTitle] = useState('');
  const [hwSubject, setHwSubject] = useState('Quran & Tajweed');
  const [hwDesc, setHwDesc] = useState('');
  const [hwDueDate, setHwDueDate] = useState(todayStr);
  const [evaluatingHwId, setEvaluatingHwId] = useState(null);
  const [hwEvalDraft, setHwEvalDraft] = useState({}); // { [studentId]: { status, remark } }

  const classHomework = homework
    .filter(hw =>
      hw.madrasa_code === madrasaCode &&
      isSameClassAndDivision(hw.class_name, hw.division || activeClass?.division, activeClass?.class_name, activeClass?.division)
    )
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

  const handleCreateHomework = async (e) => {
    e.preventDefault();
    if (!hwTitle.trim()) return;
    await addHomework({
      madrasa_code: madrasaCode,
      class_name: activeClass.class_name,
      division: activeClass.division || 'None',
      teacher_id: teacherId,
      title: hwTitle.trim(),
      subject: hwSubject,
      description: hwDesc.trim(),
      due_date: hwDueDate
    });
    setShowHomeworkModal(false);
    setHwTitle('');
    setHwDesc('');
  };

  const openHomeworkEvaluation = (hw) => {
    setEvaluatingHwId(hw.id);
    const next = {};
    sortedStudents.forEach(st => {
      const existing = hw.submissions?.[st.id];
      next[st.id] = {
        status: existing?.status || 'Not Submitted',
        remark: existing?.remark || ''
      };
    });
    setHwEvalDraft(next);
  };

  const handleSaveHomeworkEvaluations = async (hwId) => {
    for (const st of sortedStudents) {
      const item = hwEvalDraft[st.id];
      if (item) {
        await updateHomeworkEvaluation(hwId, st.id, {
          status: item.status,
          remark: item.remark || '',
          evaluated_by: currentUsthad?.name || 'Usthad'
        });
      }
    }
    setEvaluatingHwId(null);
  };

  // =====================================
  // 5. LEAVE REQUESTS (Tabbed + Remarks)
  // =====================================
  const [leaveTab, setLeaveTab] = useState('Pending'); // 'Pending' | 'Approved' | 'Rejected' | 'All'
  const [leaveRemarks, setLeaveRemarks] = useState({});

  const classLeaves = leaveRequests
    .filter(lr => lr.madrasa_code === madrasaCode && sortedStudents.some(s => s.id === lr.student_id))
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

  const filteredLeaves = classLeaves.filter(lr => leaveTab === 'All' || lr.status === leaveTab);
  const pendingLeavesCount = classLeaves.filter(lr => lr.status === 'Pending').length;

  // =====================================
  // 6. CLASS DIARY BROADCAST
  // =====================================
  const [diaryDate, setDiaryDate] = useState(todayStr);
  const [diaryTitle, setDiaryTitle] = useState('');
  const [diaryMessage, setDiaryMessage] = useState('');
  const [diaryTargetType, setDiaryTargetType] = useState('class'); // 'class' | 'students'
  const [diarySelectedStudents, setDiarySelectedStudents] = useState([]);

  const classDiaryEntries = diaryEntries
    .filter(d =>
      d.madrasa_code === madrasaCode &&
      isSameClassAndDivision(d.class_name, d.division || activeClass?.division, activeClass?.class_name, activeClass?.division)
    )
    .sort((a, b) => (b.date || b.created_at || '').localeCompare(a.date || a.created_at || ''));

  const handlePublishDiary = async (e) => {
    e.preventDefault();
    if (!diaryTitle.trim() || !diaryMessage.trim()) return;
    if (diaryTargetType === 'students' && diarySelectedStudents.length === 0) {
      showToast('Please select at least one student for targeted diary.', 'error');
      return;
    }

    const res = await addDiaryEntry({
      madrasa_code: madrasaCode,
      class_name: activeClass?.class_name || '',
      division: activeClass?.division || 'None',
      teacher_id: teacherId,
      teacher_name: currentUsthad?.name || 'Class Usthad',
      date: diaryDate,
      title: diaryTitle.trim(),
      message: diaryMessage.trim(),
      target_type: diaryTargetType,
      target_student_ids: diaryTargetType === 'students' ? diarySelectedStudents : []
    });
    if (res.success) {
      setDiaryTitle('');
      setDiaryMessage('');
      setDiarySelectedStudents([]);
    }
  };

  // =====================================
  // 7. EXAMS, CLASS TESTS & MARK CARDS
  // =====================================
  const [examSubTab, setExamSubTab] = useState('class_test'); // 'class_test' | 'exam'
  const [showExamModal, setShowExamModal] = useState(false);
  const [newExamType, setNewExamType] = useState('class_test');
  const [newExamTitle, setNewExamTitle] = useState('');
  const [newExamSubject, setNewExamSubject] = useState('Quran & Tajweed');
  const [newExamChapter, setNewExamChapter] = useState('');
  const [newExamDate, setNewExamDate] = useState(todayStr);
  const [newExamMaxMarks, setNewExamMaxMarks] = useState('25');
  const [newExamSubjectsText, setNewExamSubjectsText] = useState(''); // Optional comma-separated subjects for full Exams

  const [editingMarksExamId, setEditingMarksExamId] = useState(null);
  const [marksDraft, setMarksDraft] = useState({}); // { [studentId]: { obtained, subject_marks: {}, remark } }
  const [markCardPreview, setMarkCardPreview] = useState(null); // { exam, student }
  const [rankPosterExam, setRankPosterExam] = useState(null);

  const classExams = exams
    .filter(ex =>
      ex.madrasa_code === madrasaCode &&
      ex.type === examSubTab &&
      isSameClassAndDivision(ex.class_name, ex.division || activeClass?.division, activeClass?.class_name, activeClass?.division)
    )
    .sort((a, b) => (b.date || b.created_at || '').localeCompare(a.date || a.created_at || ''));

  const handleCreateExam = async (e) => {
    e.preventDefault();
    if (!newExamTitle.trim()) return;

    let subjects = [{ name: newExamSubject.trim() || 'Assessment', max_marks: Number(newExamMaxMarks) || 25 }];
    let totalMax = Number(newExamMaxMarks) || 25;

    if (newExamType === 'exam' && newExamSubjectsText.trim()) {
      const parsedSubs = newExamSubjectsText
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
        .map(name => ({ name, max_marks: Number(newExamMaxMarks) || 100 }));
      if (parsedSubs.length > 0) {
        subjects = parsedSubs;
        totalMax = parsedSubs.reduce((sum, s) => sum + s.max_marks, 0);
      }
    }

    const res = await createExam({
      madrasa_code: madrasaCode,
      class_name: activeClass?.class_name || '',
      division: activeClass?.division || 'None',
      teacher_id: teacherId,
      teacher_name: currentUsthad?.name || 'Class Usthad',
      type: newExamType,
      title: newExamTitle.trim(),
      subject: newExamSubject.trim(),
      chapter: newExamChapter.trim(),
      date: newExamDate,
      max_marks: totalMax,
      subjects,
      published: true
    });

    if (res.success) {
      setShowExamModal(false);
      setExamSubTab(newExamType);
      setNewExamTitle('');
      setNewExamChapter('');
      setNewExamSubjectsText('');
    }
  };

  const openMarksEditor = (exam) => {
    setEditingMarksExamId(exam.id);
    const next = {};
    sortedStudents.forEach(st => {
      const m = exam.marks?.[st.id] || {};
      next[st.id] = {
        obtained: m.obtained ?? '',
        subject_marks: m.subject_marks || {},
        remark: m.remark || ''
      };
    });
    setMarksDraft(next);
  };

  const handleSaveExamMarks = async (exam) => {
    const cleanMarks = {};
    const maxMarks = Number(exam.max_marks) || 100;
    const subjects = Array.isArray(exam.subjects) && exam.subjects.length > 0 ? exam.subjects : null;

    sortedStudents.forEach(st => {
      const draft = marksDraft[st.id];
      if (!draft) return;

      let totalObtained = draft.obtained;
      if (subjects && subjects.length > 1) {
        const sumSubs = subjects.reduce((s, sub) => s + (Number(draft.subject_marks?.[sub.name]) || 0), 0);
        const anyEntered = subjects.some(sub => draft.subject_marks?.[sub.name] !== '' && draft.subject_marks?.[sub.name] != null);
        totalObtained = anyEntered ? sumSubs : '';
      }

      if (totalObtained !== '' && totalObtained != null) {
        const pct = maxMarks > 0 ? Math.round((Number(totalObtained) / maxMarks) * 100) : 0;
        cleanMarks[st.id] = {
          obtained: Number(totalObtained),
          subject_marks: draft.subject_marks || {},
          grade: computeLetterGrade(pct),
          remark: draft.remark || ''
        };
      }
    });

    await updateExamMarks(exam.id, cleanMarks, { published: true });
    setEditingMarksExamId(null);
  };

  const buildExamRankEntries = (exam) => {
    const maxMarks = Number(exam.max_marks) || 100;
    return sortedStudents
      .filter(st => exam.marks?.[st.id]?.obtained != null && exam.marks?.[st.id]?.obtained !== '')
      .map(st => {
        const obt = Number(exam.marks[st.id].obtained) || 0;
        const pct = maxMarks > 0 ? Math.round((obt / maxMarks) * 100) : 0;
        return {
          student: st,
          obtained: obt,
          pct,
          scoreLabel: `${obt}/${maxMarks} (${pct}%)`,
          detailLabel: `Roll #${st.roll_number} • Grade ${exam.marks[st.id].grade || computeLetterGrade(pct)}`
        };
      })
      .sort((a, b) => b.obtained - a.obtained)
      .map((entry, idx) => ({ ...entry, rank: idx + 1 }));
  };

  // =====================================
  // 8. CLASS RANKING & PERFORMANCE ANALYTICS
  // =====================================
  const [rankingPeriod, setRankingPeriod] = useState('last_7_days'); // 'last_7_days' | 'this_month' | 'last_month' | 'custom'
  const [rankingCustomStart, setRankingCustomStart] = useState(todayStr);
  const [rankingCustomEnd, setRankingCustomEnd] = useState(todayStr);
  const [rankingTab, setRankingTab] = useState('overall'); // 'overall' | 'ibadah'
  const [showPerformancePoster, setShowPerformancePoster] = useState(false);

  const classRankings = computeClassRankings({
    students: sortedStudents,
    ibadahRecords,
    attendance,
    homework,
    exams,
    madrasaCode,
    className: activeClass?.class_name,
    division: activeClass?.division,
    period: rankingPeriod,
    customStart: rankingCustomStart,
    customEnd: rankingCustomEnd
  });

  const homeClassTotalRankings = computeClassRankings({
    students: sortedStudents,
    ibadahRecords,
    attendance,
    homework,
    exams,
    madrasaCode,
    className: activeClass?.class_name,
    division: activeClass?.division,
    period: 'all_time'
  });

  const homeMadrasaTotalRankings = computeMadrasaRankings({
    students: madrasaApprovedStudents,
    ibadahRecords,
    attendance,
    homework,
    exams,
    madrasaCode,
    period: 'all_time'
  });

  const homeClassTop3 = homeClassTotalRankings.totalLeaderboard.slice(0, 3);
  const homeMadrasaTop3 = homeMadrasaTotalRankings.totalLeaderboard.slice(0, 3);

  // =====================================
  // 9. CLASS FEES & QUICK MARKING
  // =====================================
  const [showUsthadFeeModal, setShowUsthadFeeModal] = useState(false);
  const [usthadFeeTitle, setUsthadFeeTitle] = useState('');
  const [usthadFeeAmount, setUsthadFeeAmount] = useState('');
  const [usthadFeeDesc, setUsthadFeeDesc] = useState('');
  const [usthadFeeDueDate, setUsthadFeeDueDate] = useState('');

  const activeClassKey = `${normalizeClassStr(activeClass?.class_name)}___${normalizeDivisionStr(activeClass?.division)}`;

  const classFees = fees.filter(f => {
    if (f.madrasa_code !== madrasaCode) return false;
    if (!f.applicable_classes || f.applicable_classes.length === 0 || f.applicable_classes.includes('all')) return true;
    return f.applicable_classes.some(k => {
      const [clsPart, divPart] = (k || '').split('___');
      return divPart !== undefined
        ? isSameClassAndDivision(clsPart, divPart, activeClass?.class_name, activeClass?.division)
        : normalizeClassStr(k).toLowerCase() === normalizeClassStr(activeClass?.class_name).toLowerCase();
    });
  });

  let classFeeDemand = 0;
  let classFeeCollected = 0;
  let classPaidDuesCount = 0;
  let classTotalDuesCount = 0;
  classFees.forEach(fee => {
    approvedStudents.forEach(st => {
      classFeeDemand += Number(fee.amount) || 0;
      classTotalDuesCount++;
      if (fee.payments?.[st.id]?.status === 'Paid') {
        classFeeCollected += Number(fee.amount) || 0;
        classPaidDuesCount++;
      }
    });
  });
  const classPendingFeeDues = Math.max(0, classFeeDemand - classFeeCollected);
  const classFeeRate = classFeeDemand > 0 ? Math.round((classFeeCollected / classFeeDemand) * 100) : 0;

  const handleCreateUsthadFee = async (e) => {
    e.preventDefault();
    if (!usthadFeeTitle.trim() || !usthadFeeAmount) return;
    const res = await createFee({
      madrasa_code: madrasaCode,
      title: usthadFeeTitle.trim(),
      amount: Number(usthadFeeAmount),
      description: usthadFeeDesc.trim() || `Class Fee for ${activeClass ? formatClassDivisionLabel(activeClass.class_name, activeClass.division) : 'Class'}`,
      due_date: usthadFeeDueDate || 'Term Due',
      applicable_classes: [activeClassKey],
      created_by: currentUsthad?.name || 'Class Usthad',
      created_by_role: 'teacher',
      creator_id: teacherId
    });
    if (res.success) {
      setShowUsthadFeeModal(false);
      setUsthadFeeTitle('');
      setUsthadFeeAmount('');
      setUsthadFeeDesc('');
      setUsthadFeeDueDate('');
    }
  };

  // =====================================
  // 10. REAL-TIME MENU & HOMEWORK BADGES
  // =====================================
  const getSectionSeenMeta = (secId) => {
    const scopedKey = `${activeClassKey}::${secId}`;
    return seenState.sections?.[scopedKey] || { seenAt: defaultRecentCutoff, tokens: {} };
  };

  const approvedStudentIdSet = new Set(approvedStudents.map(s => s.id));

  // Track unseen additions/updates per section (excluding this Usthad's own direct actions)
  const trackedUpdatesBySection = {
    roster: sortedStudents
      .filter(s => !locallyHandledStudentIds.includes(s.id) && s.added_by_role !== 'teacher')
      .map(s => {
        const ts = s.updated_at || s.created_at || '';
        return { id: s.id, ts, token: `${s.updated_at || s.created_at || ''}` };
      }),
    fees: classFees
      .map(fee => {
        const latestExternalPayTs = Object.values(fee.payments || {}).reduce((max, p) => {
          if (p?.updated_at && p?.marked_by !== (currentUsthad?.name || 'Usthad') && p.updated_at > max) {
            return p.updated_at;
          }
          return max;
        }, '');
        const isSelfFeeOnly =
          (fee.creator_id === teacherId || fee.created_by_role === 'teacher') &&
          !latestExternalPayTs &&
          !fee.updated_at;
        if (isSelfFeeOnly) return null;
        const ts = [fee.created_at || '', fee.updated_at || '', latestExternalPayTs].filter(Boolean).sort().pop() || '';
        return {
          id: fee.id,
          ts,
          token: `${fee.created_at || ''}|${fee.updated_at || ''}|${latestExternalPayTs}`
        };
      })
      .filter(Boolean),
    diary: classDiaryEntries
      .filter(d => d.teacher_id !== teacherId)
      .map(d => {
        const ts = d.updated_at || d.created_at || '';
        return { id: d.id, ts, token: `${ts}` };
      }),
    exams: exams
      .filter(
        ex =>
          ex.madrasa_code === madrasaCode &&
          isSameClassAndDivision(ex.class_name, ex.division || activeClass?.division, activeClass?.class_name, activeClass?.division) &&
          ex.teacher_id !== teacherId
      )
      .map(ex => {
        const ts = ex.updated_at || ex.created_at || '';
        return { id: ex.id, ts, token: `${ts}|${ex.workflow_status || ''}|${ex.published}` };
      }),
    ranking: ibadahRecords
      .filter(ib => ib.madrasa_code === madrasaCode && approvedStudentIdSet.has(ib.student_id))
      .map(ib => {
        const ts = ib.updated_at || ib.created_at || '';
        return { id: ib.id, ts, token: `${ts}|${ib.score ?? ''}` };
      }),
    homework: classHomework.flatMap(hw =>
      Object.entries(hw.submissions || {})
        .filter(([stId, sub]) => approvedStudentIdSet.has(stId) && sub?.submitted_by === 'Parent/Student')
        .map(([stId, sub]) => {
          const ts = sub.updated_at || hw.created_at || '';
          return { id: `${hw.id}__${stId}`, ts, token: `${sub.status || ''}|${sub.updated_at || ''}` };
        })
    )
  };

  const countUnseenForSection = (secId) => {
    const meta = getSectionSeenMeta(secId);
    const items = trackedUpdatesBySection[secId] || [];
    const cutoff = meta.seenAt || defaultRecentCutoff;
    const tokens = meta.tokens || {};
    return items.filter(item => item.ts && item.ts > cutoff && tokens[item.id] !== item.token).length;
  };

  const unseenRosterUpdatesCount = countUnseenForSection('roster');
  const rosterBadgeCount = pendingStudents.length + unseenRosterUpdatesCount;
  const unseenFeesCount = countUnseenForSection('fees');
  const unseenDiaryCount = countUnseenForSection('diary');
  const unseenExamsCount = countUnseenForSection('exams');
  const unseenRankingCount = countUnseenForSection('ranking');
  const unseenHomeworkCount = countUnseenForSection('homework');

  const activeUnseenSnapshotRef = useRef(null);
  activeUnseenSnapshotRef.current = {
    trackedUpdatesBySection,
    seenState,
    defaultRecentCutoff,
    seenStorageKey
  };

  // Auto-mark a section's updates as seen whenever that section is active and has unseen items
  useEffect(() => {
    const trackable = ['roster', 'fees', 'diary', 'exams', 'ranking', 'homework'];
    if (!trackable.includes(activeSection)) return;
    const snap = activeUnseenSnapshotRef.current;
    const items = snap?.trackedUpdatesBySection?.[activeSection] || [];
    if (items.length === 0) return;

    const scopedKey = `${activeClassKey}::${activeSection}`;
    const currentMeta = snap.seenState?.sections?.[scopedKey] || { seenAt: snap.defaultRecentCutoff, tokens: {} };
    const cutoff = currentMeta.seenAt || snap.defaultRecentCutoff;
    const existingTokens = currentMeta.tokens || {};
    const hasUnseen = items.some(item => item.ts && item.ts > cutoff && existingTokens[item.id] !== item.token);
    if (!hasUnseen) return;

    const nextTokens = { ...existingTokens };
    let maxTs = new Date().toISOString();
    items.forEach(item => {
      nextTokens[item.id] = item.token;
      if (item.ts && item.ts > maxTs) {
        maxTs = item.ts;
      }
    });

    setSeenState(prev => {
      const next = {
        sections: {
          ...(prev.sections || {}),
          [scopedKey]: { seenAt: maxTs, tokens: nextTokens }
        }
      };
      if (snap.seenStorageKey) {
        try {
          localStorage.setItem(snap.seenStorageKey, JSON.stringify(next));
        } catch (e) {
          console.error('Failed persisting Usthad menu seen state:', e);
        }
      }
      return next;
    });
  }, [
    activeSection,
    activeClassKey,
    unseenRosterUpdatesCount,
    unseenFeesCount,
    unseenDiaryCount,
    unseenExamsCount,
    unseenRankingCount,
    unseenHomeworkCount
  ]);

  if (!currentUsthad) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-6 shadow-md text-center max-w-sm">
          <AlertCircle className="w-10 h-10 text-amber-500 mx-auto mb-2" />
          <h3 className="font-bold text-slate-800">Usthad Not Found</h3>
          <p className="text-xs text-slate-500 mt-1">This teacher record does not exist or has been removed.</p>
          <button
            onClick={handleSwitchAccount}
            className="mt-4 px-4 py-2 rounded-xl bg-[#064E3B] text-white text-xs font-bold cursor-pointer"
          >
            Back to Join Page
          </button>
        </div>
      </div>
    );
  }

  const menuSectionItems = [
    {
      id: 'roster',
      label: 'Roster',
      sub:
        pendingStudents.length > 0
          ? `${pendingStudents.length} pending • ${sortedStudents.length} enrolled`
          : unseenRosterUpdatesCount > 0
            ? `${unseenRosterUpdatesCount} new student update${unseenRosterUpdatesCount > 1 ? 's' : ''}`
            : `${sortedStudents.length} class students`,
      icon: Users,
      badge: rosterBadgeCount
    },
    {
      id: 'leaves',
      label: 'Leaves',
      sub: `${pendingLeavesCount} pending requests`,
      icon: Calendar,
      badge: pendingLeavesCount
    },
    {
      id: 'fees',
      label: 'Fees',
      sub:
        unseenFeesCount > 0
          ? `${unseenFeesCount} new/updated fee${unseenFeesCount > 1 ? 's' : ''}`
          : `${classFeeRate}% class collected`,
      icon: DollarSign,
      badge: unseenFeesCount
    },
    {
      id: 'diary',
      label: 'Diary',
      sub: unseenDiaryCount > 0 ? `${unseenDiaryCount} new update${unseenDiaryCount > 1 ? 's' : ''}` : 'Class & student notes',
      icon: FileText,
      badge: unseenDiaryCount
    },
    {
      id: 'exams',
      label: 'Exams',
      sub: unseenExamsCount > 0 ? `${unseenExamsCount} new assessment${unseenExamsCount > 1 ? 's' : ''}` : 'Tests, marks & cards',
      icon: Sparkles,
      badge: unseenExamsCount
    },
    {
      id: 'ranking',
      label: 'Ranking',
      sub:
        unseenRankingCount > 0
          ? `${unseenRankingCount} student update${unseenRankingCount > 1 ? 's' : ''}`
          : 'Overall & Ibadah ranks',
      icon: Trophy,
      badge: unseenRankingCount
    },
    {
      id: 'checkin',
      label: 'Check-In',
      sub: isCheckedInNow ? 'Checked In now' : 'Check-in sessions log',
      icon: Clock,
      badge: 0
    }
  ];

  const menuBadgeCount = menuSectionItems.reduce((sum, item) => sum + (item.badge || 0), 0);

  const primaryNavItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'homework', label: 'Homework', icon: BookOpen, badge: unseenHomeworkCount },
    { id: 'attendance', label: 'Attendance', icon: CheckCircle2 },
    { id: 'ibadah', label: 'Ibadah', icon: IbadahIcon },
    { id: 'menu', label: 'Menu', icon: Menu, badge: menuBadgeCount }
  ];

  const secondarySectionIds = new Set(menuSectionItems.map(item => item.id));

  return (
    <div className="min-h-screen bg-[#F8FAF9] pb-24 md:pb-10">
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePhotoFileChange}
      />

      {/* FIXED / STICKY TOP HEADER WRAPPER */}
      <div className="sticky top-14 sm:top-16 z-30 shadow-lg">
        {isSadarViewing && (
          <div className="bg-gradient-to-r from-amber-600 to-amber-700 text-white px-4 py-2 shadow-sm flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 font-bold">
              <Eye className="w-4 h-4 text-amber-200" />
              <span>Viewing as Sadar Usthad (Supervision Mode)</span>
            </div>
            <button
              onClick={onBackToMadrasaAdmin}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-black/20 hover:bg-black/30 text-white text-xs font-bold transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Madrasa Admin</span>
            </button>
          </div>
        )}

        <div className="bg-gradient-to-r from-[#071326] via-[#042F24] to-[#064E3B] text-white px-4 sm:px-6 lg:px-8 py-2.5 border-b border-emerald-900/60">
          <div className="max-w-7xl mx-auto flex flex-col gap-2">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
              {/* Left: Usthad Avatar (with face cropper) & Identity */}
              <div className="flex items-center gap-3 min-w-0 shrink-0">
                <Avatar
                  src={currentUsthad.photo_url}
                  name={currentUsthad.name}
                  sizeClass="w-10 h-10 sm:w-11 sm:h-11"
                  textClass="text-sm sm:text-base"
                  onEditClick={() => photoInputRef.current?.click()}
                  editLabel="Upload & Crop Usthad Photo"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <span className="px-2 py-0.2 rounded-full bg-emerald-500/20 text-[#22C55E] text-[10px] font-bold uppercase tracking-wider border border-emerald-500/30">
                      Class Usthad
                    </span>
                    <span className="text-[11px] text-slate-300 font-mono truncate max-w-[200px] sm:max-w-xs">
                      {madrasa?.name || madrasaCode}
                    </span>
                  </div>
                  <h1 className="text-sm sm:text-base font-black text-white tracking-tight truncate leading-tight">
                    {currentUsthad.name}
                  </h1>
                  <p className="text-[11px] text-slate-300 truncate">
                    s/o {currentUsthad.father_name} • {currentUsthad.phone}
                  </p>
                </div>
              </div>

              {/* Right: Custom Dark/Emerald Assigned Class Dropdown + Switch Account cleanly aligned in upper header */}
              <div className="flex items-center justify-between md:justify-end gap-2 shrink-0 relative z-50">
                <div ref={classDropdownRef} className="relative">
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={classDropdownOpen}
                    aria-label="Select Assigned Class"
                    onClick={() => setClassDropdownOpen(prev => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#071326] text-[11px] sm:text-xs font-black shadow-md shadow-emerald-950/30 ring-1 ring-[#22C55E]/60 transition cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0 text-[#071326]" />
                    <span>{activeClass ? formatClassDivisionLabel(activeClass.class_name, activeClass.division) : 'No Class Assigned'}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-[#071326] transition-transform duration-150 ${
                        classDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {classDropdownOpen && (
                    <div
                      role="listbox"
                      aria-label="Assigned Teaching Classes"
                      className="absolute left-0 md:left-auto md:right-0 top-full mt-2 min-w-[232px] sm:min-w-[254px] rounded-2xl bg-[#071326] border border-emerald-500/35 shadow-2xl shadow-black/50 p-1.5 z-50 ring-1 ring-white/10"
                    >
                      <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300/75 border-b border-white/10 mb-1">
                        Assigned Classes
                      </div>
                      <div className="space-y-0.5 max-h-48 overflow-y-auto">
                        {assignedClasses.length === 0 ? (
                          <div className="px-3 py-2 text-xs text-slate-300">No classes assigned yet</div>
                        ) : (
                          assignedClasses.map((cls, idx) => {
                            const isSelected = selectedClassIndex === idx;
                            const label = formatClassDivisionLabel(cls.class_name, cls.division);
                            const pendingForCls = pendingStudents.filter(st =>
                              isSameClassAndDivision(st.class_name, st.division, cls.class_name, cls.division)
                            ).length;
                            return (
                              <div key={idx} className="flex items-center gap-1">
                                <button
                                  type="button"
                                  role="option"
                                  aria-selected={isSelected}
                                  onClick={() => {
                                    setSelectedClassIndex(idx);
                                    setAttProxyClassKey(null);
                                    setClassDropdownOpen(false);
                                  }}
                                  className={`flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer text-left ${
                                    isSelected
                                      ? 'bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/40'
                                      : 'text-slate-100 hover:bg-white/10 hover:text-white border border-transparent'
                                  }`}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <BookOpen
                                      className={`w-3.5 h-3.5 shrink-0 ${
                                        isSelected ? 'text-[#22C55E]' : 'text-emerald-400/70'
                                      }`}
                                    />
                                    <span className="truncate">{label}</span>
                                  </span>
                                  <span className="flex items-center gap-1.5 shrink-0">
                                    {pendingForCls > 0 && (
                                      <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black leading-none">
                                        {pendingForCls}
                                      </span>
                                    )}
                                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-[#22C55E]" />}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  title={`Remove ${label}`}
                                  aria-label={`Remove ${label}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openRemoveClassConfirm(cls, idx);
                                  }}
                                  className="p-2 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-500/15 transition shrink-0 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          })
                        )}
                      </div>
                      <div className="border-t border-white/10 mt-1.5 pt-1">
                        <button
                          type="button"
                          onClick={openAddClassModal}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-[#22C55E] hover:bg-[#22C55E]/15 border border-transparent hover:border-[#22C55E]/35 transition cursor-pointer text-left"
                        >
                          <Plus className="w-3.5 h-3.5 shrink-0" />
                          <span>Add Another Class</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  onClick={handleSwitchAccount}
                  title="Switch Account"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition shadow-sm shrink-0 cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5 text-red-300" />
                  <span>Switch Account</span>
                </button>
              </div>
            </div>

            {/* Desktop & Tablet 5-Item Navigation Bar (Directly below Usthad Profile Header, zero horizontal scroll) */}
            <nav
              aria-label="Class Usthad Navigation"
              className="hidden md:grid grid-cols-5 gap-1.5 bg-black/25 p-1.5 rounded-2xl border border-white/10"
            >
              {primaryNavItems.map(item => {
                const Icon = item.icon;
                const active =
                  item.id === 'menu'
                    ? showMenuDrawer || secondarySectionIds.has(activeSection)
                    : !showMenuDrawer && activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'menu') {
                        setShowMenuDrawer(prev => !prev);
                      } else {
                        setActiveSection(item.id);
                      }
                    }}
                    className={`w-full min-w-0 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#22C55E] text-[#071326] shadow-xs font-black'
                        : 'text-emerald-100/85 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                    {item.badge > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[9px] font-black leading-none shrink-0 ${
                          active ? 'bg-[#071326] text-white' : 'bg-amber-400 text-slate-900'
                        }`}
                      >
                        {item.badge > 99 ? '99+' : item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-6">
        {/* PENDING STUDENT REQUESTS BANNER */}
        {pendingStudents.length > 0 && (
          <div className="bg-amber-50 rounded-2xl p-4 sm:p-5 border border-amber-300 shadow-md animate-fade-in">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-amber-500 text-white">
                  <Clock className="w-4 h-4" />
                </span>
                <h3 className="font-bold text-amber-950 text-sm">
                  {pendingStudents.length} Pending Student Request{pendingStudents.length > 1 ? 's' : ''} ({assignedClasses.length > 1 ? 'Your Assigned Classes' : formatClassDivisionLabel(activeClass?.class_name, activeClass?.division)})
                </h3>
              </div>
              <span className="text-xs text-amber-700 font-semibold">Action Required</span>
            </div>

            <div className="space-y-2">
              {pendingStudents.map(st => (
                <div key={st.id} className="bg-white p-3.5 rounded-xl border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center flex-wrap gap-2">
                      <span className="font-black text-slate-900 text-sm">{st.name}</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#064E3B] text-[10px] font-bold">
                        {formatClassDivisionLabel(st.class_name, st.division)}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold font-mono">
                        Roll #{st.roll_number}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        (st.gender || '').toLowerCase() === 'boy' ? 'bg-blue-100 text-blue-800' : 'bg-pink-100 text-pink-800'
                      }`}>
                        {st.gender}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Parent: <strong className="text-slate-700">{st.parent_name}</strong> | Phone: {st.phone}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={async () => {
                        const res = await approveStudent(st.id);
                        if (res.success) {
                          setLocallyHandledStudentIds(prev => (prev.includes(st.id) ? prev : [...prev, st.id]));
                          confetti({ particleCount: 45, spread: 50 });
                        }
                      }}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-sm cursor-pointer"
                    >
                      <Check className="w-4 h-4 text-[#22C55E]" />
                      <span>Accept Request</span>
                    </button>
                    <button
                      onClick={() => rejectStudent(st.id)}
                      className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-700 font-semibold text-xs cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* =============================
            SECTION 0: HOME & QUICK ACTIONS
            ============================= */}
        {activeSection === 'home' && (
          <div className="space-y-5">
            {/* KPI Summary Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div onClick={() => setActiveSection('roster')} className="bg-white rounded-2xl p-4 border border-[#E2ECE6] shadow-2xs cursor-pointer hover:border-emerald-300 transition">
                <div className="text-[11px] font-bold text-slate-400 uppercase">Class Students</div>
                <div className="text-2xl font-black text-slate-900 mt-1">{sortedStudents.length}</div>
                <div className="text-[11px] text-slate-500">{boyStudents.length} Boys • {girlStudents.length} Girls</div>
              </div>
              <div onClick={() => setActiveSection('attendance')} className="bg-white rounded-2xl p-4 border border-[#E2ECE6] shadow-2xs cursor-pointer hover:border-emerald-300 transition">
                <div className="text-[11px] font-bold text-slate-400 uppercase">Today Attendance</div>
                <div className="text-2xl font-black text-[#064E3B] mt-1">{attendanceRate}%</div>
                <div className="text-[11px] text-slate-500">{presentCount} / {sortedStudents.length} marked present</div>
              </div>
              <div onClick={() => setActiveSection('ibadah')} className="bg-white rounded-2xl p-4 border border-[#E2ECE6] shadow-2xs cursor-pointer hover:border-emerald-300 transition">
                <div className="text-[11px] font-bold text-slate-400 uppercase">Today Ibadah</div>
                <div className="text-2xl font-black text-[#064E3B] mt-1">{ibadahAvgRate}%</div>
                <div className="text-[11px] text-slate-500">{ibadahSubmittedCount} submitted • {ibadahPendingCount} pending</div>
              </div>
              <div onClick={() => setActiveSection('leaves')} className="bg-white rounded-2xl p-4 border border-[#E2ECE6] shadow-2xs cursor-pointer hover:border-emerald-300 transition">
                <div className="text-[11px] font-bold text-slate-400 uppercase">Leave Requests</div>
                <div className={`text-2xl font-black mt-1 ${pendingLeavesCount > 0 ? 'text-amber-600' : 'text-slate-900'}`}>
                  {pendingLeavesCount} Pending
                </div>
                <div className="text-[11px] text-slate-500">{classLeaves.length} total requests</div>
              </div>
            </div>

            {/* Alternating Class Top 3 <-> Madrasa Top 3 Total Scoring Showcase */}
            <TopRankingsCarousel
              classTop3={homeClassTop3}
              madrasaTop3={homeMadrasaTop3}
              classLabel={activeClass ? formatClassDivisionLabel(activeClass.class_name, activeClass.division) : 'Selected Class'}
              madrasaLabel={madrasa?.name || normalizedMadrasaCode}
              onViewFullRankings={() => setActiveSection('ranking')}
              isActiveView={activeSection === 'home'}
            />

            {/* Today's Check-In Status Card */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE6] shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                  <Clock className="w-4 h-4 text-emerald-600" />
                  <span>Today's Usthad Check-In / Check-Out Status</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {todayCheckInDoc
                    ? `Current Status: ${todayCheckInDoc.status} • First In: ${todayCheckInDoc.first_check_in || '-'}${todayCheckInDoc.last_check_out ? ` • Last Out: ${todayCheckInDoc.last_check_out}` : ''}`
                    : 'Not checked in yet today.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleToggleCheckInOut}
                  className={`px-4 py-2 rounded-xl text-xs font-black cursor-pointer ${
                    isCheckedInNow ? 'bg-amber-400 text-slate-950' : 'bg-[#064E3B] text-white'
                  }`}
                >
                  {isCheckedInNow ? 'Check Out Now' : 'Check In Now'}
                </button>
                <button
                  onClick={() => setActiveSection('checkin')}
                  className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Session History
                </button>
              </div>
            </div>
          </div>
        )}

        {/* =============================
            SECTION 1: STRICT BOYS-FIRST THEN GIRLS ROSTER
            ============================= */}
        {activeSection === 'roster' && (
          <div className="space-y-6">
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white p-4 rounded-2xl border border-[#E2ECE6] text-center shadow-sm">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Class Total</span>
                <div className="text-2xl font-black text-slate-900 mt-1">{sortedStudents.length}</div>
              </div>
              <div className="bg-blue-50/60 p-4 rounded-2xl border border-blue-200 text-center shadow-sm">
                <span className="text-[11px] font-bold text-blue-700 uppercase">Total Boys</span>
                <div className="text-2xl font-black text-blue-900 mt-1">{boyStudents.length}</div>
              </div>
              <div className="bg-pink-50/60 p-4 rounded-2xl border border-pink-200 text-center shadow-sm">
                <span className="text-[11px] font-bold text-pink-700 uppercase">Total Girls</span>
                <div className="text-2xl font-black text-pink-900 mt-1">{girlStudents.length}</div>
              </div>
            </div>

            {[{ title: 'Boys Roster (Ascending Roll Order)', list: boyStudents, badge: 'bg-blue-100 text-blue-900', dot: 'bg-blue-600', card: 'border-blue-100 bg-blue-50/20', rollBg: 'bg-blue-600' },
              { title: 'Girls Roster (Ascending Roll Order)', list: girlStudents, badge: 'bg-pink-100 text-pink-900', dot: 'bg-pink-500', card: 'border-pink-100 bg-pink-50/20', rollBg: 'bg-pink-600' }].map((grp) => (
              <div key={grp.title} className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
                <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className={`w-3 h-3 rounded-full ${grp.dot}`} />
                    <h3 className="font-extrabold text-slate-900 text-sm sm:text-base">{grp.title}</h3>
                  </div>
                  <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${grp.badge}`}>
                    {grp.list.length}
                  </span>
                </div>

                {grp.list.length === 0 ? (
                  <p className="text-xs text-slate-400 py-3 text-center">No students in this group.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {grp.list.map(st => (
                      <div key={st.id} className={`p-3.5 rounded-xl border ${grp.card} flex items-center justify-between gap-2`}>
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar
                            src={st.photo_url}
                            name={st.name}
                            sizeClass="w-10 h-10"
                            textClass="text-sm"
                            bgClass={`${grp.rollBg} text-white`}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-black text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                                #{st.roll_number}
                              </span>
                              <h4 className="font-bold text-slate-900 text-sm truncate">{st.name}</h4>
                            </div>
                            <p className="text-[11px] text-slate-500 truncate">Parent: {st.parent_name}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => onNavigate({ view: 'student', madrasaCode, studentId: st.id })}
                            className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                            title="Open Student Portal"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveStudent(st)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-[11px] font-bold transition cursor-pointer"
                            title="Remove Student"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* =============================
            SECTION 2: ATTENDANCE MANAGEMENT (With Date + Late Coming + Arrival Time + Substitute Class Mode)
            ============================= */}
        {activeSection === 'attendance' && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-black text-slate-900">Attendance Manager</h2>
                  {isSubstituteMode && (
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10.5px] font-black uppercase tracking-wide">
                      Substitute (Attendance Only)
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {attActiveClass ? formatClassDivisionLabel(attActiveClass.class_name, attActiveClass.division) : 'No Class Assigned'} • {attStudents.length} Student{attStudents.length === 1 ? '' : 's'} • Supports Present, Absent, Late (Arrival Time), Excused, Leave & Sick
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div ref={attClassDropdownRef} className="relative z-40">
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={attClassDropdownOpen}
                    aria-label="Attendance Class Selector"
                    onClick={() => setAttClassDropdownOpen(prev => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#071326] text-[11px] sm:text-xs font-black shadow-md shadow-emerald-950/30 ring-1 ring-[#22C55E]/60 transition cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5 shrink-0 text-[#071326]" />
                    <span>
                      {attActiveClass
                        ? formatClassDivisionLabel(attActiveClass.class_name, attActiveClass.division)
                        : 'Select Class'}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 text-[#071326] transition-transform duration-150 ${
                        attClassDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {attClassDropdownOpen && (
                    <div
                      role="listbox"
                      aria-label="Attendance Classes List"
                      className="absolute left-0 top-full mt-2 min-w-[210px] sm:min-w-[228px] max-w-[calc(100vw-2rem)] rounded-2xl bg-[#071326] border border-emerald-500/35 shadow-2xl shadow-black/50 p-1.5 z-50 ring-1 ring-white/10"
                    >
                      <div className="max-h-[168px] overflow-y-auto space-y-0.5 pr-0.5">
                        {myAttendanceClasses.length > 0 && (
                          <>
                            <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300/75 border-b border-white/10 mb-1">
                              My Classes
                            </div>
                            {myAttendanceClasses.map(cls => {
                              const isSelected = !isSubstituteMode && selectedClassIndex === cls.idx;
                              return (
                                <button
                                  key={`mine:${cls.key}`}
                                  type="button"
                                  role="option"
                                  aria-selected={isSelected}
                                  onClick={() => {
                                    setAttProxyClassKey(null);
                                    setSelectedClassIndex(cls.idx);
                                    setAttClassDropdownOpen(false);
                                  }}
                                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer text-left ${
                                    isSelected
                                      ? 'bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/40'
                                      : 'text-slate-100 hover:bg-white/10 hover:text-white border border-transparent'
                                  }`}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <BookOpen
                                      className={`w-3.5 h-3.5 shrink-0 ${
                                        isSelected ? 'text-[#22C55E]' : 'text-emerald-400/70'
                                      }`}
                                    />
                                    <span className="truncate">{cls.full_label}</span>
                                  </span>
                                  {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-[#22C55E]" />}
                                </button>
                              );
                            })}
                          </>
                        )}

                        {otherAttendanceClasses.length > 0 && (
                          <>
                            <div className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300/75 border-b border-white/10 mb-1 ${myAttendanceClasses.length > 0 ? 'mt-1.5 pt-1.5 border-t border-white/10' : ''}`}>
                              Other Classes
                            </div>
                            {otherAttendanceClasses.map(cls => {
                              const isSelected = isSubstituteMode && selectedOtherClass?.key === cls.key;
                              return (
                                <button
                                  key={`other:${cls.key}`}
                                  type="button"
                                  role="option"
                                  aria-selected={isSelected}
                                  onClick={() => {
                                    setAttProxyClassKey(cls.key);
                                    setAttClassDropdownOpen(false);
                                  }}
                                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer text-left ${
                                    isSelected
                                      ? 'bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/40'
                                      : 'text-slate-100 hover:bg-white/10 hover:text-white border border-transparent'
                                  }`}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <BookOpen
                                      className={`w-3.5 h-3.5 shrink-0 ${
                                        isSelected ? 'text-[#22C55E]' : 'text-emerald-400/70'
                                      }`}
                                    />
                                    <span className="truncate">{cls.full_label}</span>
                                  </span>
                                  {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-[#22C55E]" />}
                                </button>
                              );
                            })}
                          </>
                        )}

                        {myAttendanceClasses.length === 0 && otherAttendanceClasses.length === 0 && (
                          <div className="px-3 py-2 text-xs text-slate-300">No classes available</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                <input
                  type="date"
                  value={attDate}
                  max={todayStr}
                  onChange={(e) => setAttDate(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-mono font-bold"
                />
                <button
                  onClick={handleMarkAllPresent}
                  className="px-3.5 py-2 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-[#064E3B] font-bold text-xs cursor-pointer"
                >
                  Mark All Present
                </button>
                <button
                  disabled={savingAtt}
                  onClick={handleSaveAttendanceBatch}
                  className="px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5 text-[#22C55E]" />
                  <span>{savingAtt ? 'Saving...' : 'Save Attendance'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadAttendanceCsv}
                  className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#064E3B] border border-emerald-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAttendancePdfModal(true)}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition"
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span>PDF</span>
                </button>
              </div>
            </div>

            {isSubstituteMode && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                <div className="flex items-start gap-2.5">
                  <UserCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-extrabold text-amber-950">
                      Substitute Attendance Mode: {attActiveClass ? formatClassDivisionLabel(attActiveClass.class_name, attActiveClass.division) : ''}
                    </div>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      {selectedOtherClass?.usthads?.length > 0
                        ? `Assigned Usthad: ${selectedOtherClass.usthads.join(', ')} • `
                        : ''}
                      Saved attendance entries will record <strong>Marked by {getAttendanceAuditMeta().markedByUsthadName}</strong> (Substitute). Roster, Fees, Homework, Diary & Exams remain restricted to your own classes.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAttProxyClassKey(null)}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-100 border border-amber-300 text-amber-950 font-bold text-[11px] shrink-0 transition cursor-pointer"
                >
                  Return to My Class
                </button>
              </div>
            )}

            {!isSubstituteMode && substituteMarkersForDate.length > 0 && (
              <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-center gap-2 text-xs text-amber-900 font-semibold">
                <UserCheck className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  Substitute attendance on {attDate}: Marked by <strong>{substituteMarkersForDate.join(', ')}</strong>
                </span>
              </div>
            )}

            {attStudents.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No approved students in this class.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {attStudents.map(st => {
                  const draft = attDraft[st.id] || {};
                  const existingRec = classAttendanceByStudent.get(st.id);
                  const currentStatus = draft.status || '';
                  const isLate = draft.is_late || currentStatus === 'Late';

                  return (
                    <div key={st.id} className="py-3.5 flex flex-col gap-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5">
                          <Avatar
                            src={st.photo_url}
                            name={st.name}
                            sizeClass="w-9 h-9"
                            textClass="text-xs"
                            bgClass={(st.gender || '').toLowerCase() === 'boy' ? 'bg-blue-100 text-blue-800' : 'bg-pink-100 text-pink-800'}
                          />
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-slate-900 text-sm">
                                #{st.roll_number} {st.name}
                              </span>
                              {existingRec?.markedByUsthadName && (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                    existingRec.isSubstitute
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : 'bg-slate-100 text-slate-600 border-slate-200'
                                  }`}
                                >
                                  {existingRec.isSubstitute
                                    ? `Sub • Marked by ${existingRec.markedByUsthadName}`
                                    : `Marked by ${existingRec.markedByUsthadName}`}
                                </span>
                              )}
                            </div>
                            <span className="text-[10.5px] text-slate-400 font-semibold">{st.gender}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {ATTENDANCE_STATUSES.map(status => {
                            const selected = currentStatus === status;
                            return (
                              <button
                                key={status}
                                type="button"
                                onClick={() => setStudentAttDraft(st.id, {
                                  status,
                                  is_late: status === 'Late'
                                })}
                                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                                  selected
                                    ? status === 'Present'
                                      ? 'bg-[#22C55E] text-[#071326] border-[#22C55E]'
                                      : status === 'Absent'
                                        ? 'bg-red-600 text-white border-red-600'
                                        : status === 'Late'
                                          ? 'bg-amber-400 text-slate-950 border-amber-400'
                                          : 'bg-[#064E3B] text-white border-[#064E3B]'
                                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {status}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Late coming toggle & Arrival Time */}
                      <div className="flex flex-wrap items-center gap-2 pl-11 text-xs">
                        <label className="inline-flex items-center gap-1.5 text-slate-600 font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isLate}
                            onChange={(e) => setStudentAttDraft(st.id, {
                              is_late: e.target.checked,
                              status: e.target.checked ? 'Late' : (currentStatus === 'Late' ? 'Present' : currentStatus || 'Present')
                            })}
                            className="accent-amber-500"
                          />
                          <span>Late coming</span>
                        </label>

                        {isLate && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-amber-800 font-bold">Arrival Time:</span>
                            <input
                              type="time"
                              value={draft.arrival_time || ''}
                              onChange={(e) => setStudentAttDraft(st.id, { arrival_time: e.target.value })}
                              className="px-2 py-1 rounded-lg border border-amber-300 bg-amber-50 text-xs font-mono"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* =============================
            SECTION 3: IBADAH TRACKER & REPORT GENERATOR
            ============================= */}
        {activeSection === 'ibadah' && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <IbadahIcon className="w-5 h-5 text-[#064E3B] shrink-0" />
                  <span>Ibadah Tracker & Report Generator</span>
                </h2>
                <p className="text-xs text-slate-500">
                  {ibadahRange.startDate} to {ibadahRange.endDate} ({periodIbadahRecords.length} logged records)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleExportIbadahCsv}
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#064E3B] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
              </div>
            </div>

            {/* Period Filter Strip */}
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'daily', label: 'Daily' },
                { id: 'weekly', label: 'Weekly (7d)' },
                { id: 'monthly', label: 'Monthly' },
                { id: 'custom', label: 'Custom Range' }
              ].map(p => (
                <button
                  key={p.id}
                  onClick={() => setIbadahPeriod(p.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    ibadahPeriod === p.id ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  {p.label}
                </button>
              ))}

              {ibadahPeriod === 'daily' && (
                <input
                  type="date"
                  value={ibadahDate}
                  max={todayStr}
                  onChange={(e) => setIbadahDate(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-mono"
                />
              )}

              {ibadahPeriod === 'custom' && (
                <div className="flex items-center gap-1.5 text-xs">
                  <input type="date" value={ibadahCustomStart} onChange={(e) => setIbadahCustomStart(e.target.value)} className="px-2 py-1 rounded-lg border border-slate-200" />
                  <span>to</span>
                  <input type="date" value={ibadahCustomEnd} onChange={(e) => setIbadahCustomEnd(e.target.value)} className="px-2 py-1 rounded-lg border border-slate-200" />
                </div>
              )}
            </div>

            {/* Live Class Overview Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
              <div className="p-3 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6]">
                <div className="text-[10px] font-bold text-emerald-800 uppercase">Today Completion</div>
                <div className="text-xl font-black text-[#064E3B] mt-0.5">{ibadahAvgRate}%</div>
              </div>
              <div className="p-3 rounded-2xl bg-blue-50 border border-blue-100">
                <div className="text-[10px] font-bold text-blue-800 uppercase">Period Submitted</div>
                <div className="text-xl font-black text-blue-900 mt-0.5">{periodSubmittedStudentsCount} / {sortedStudents.length}</div>
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-100">
                <div className="text-[10px] font-bold text-amber-800 uppercase">Today Pending</div>
                <div className="text-xl font-black text-amber-900 mt-0.5">{ibadahPendingCount}</div>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                <div className="text-[10px] font-bold text-emerald-800 uppercase">Total Prayers</div>
                <div className="text-xl font-black text-[#064E3B] mt-0.5">{periodTotalPrayers}</div>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                <div className="text-[10px] font-bold text-emerald-800 uppercase">Quran Pages</div>
                <div className="text-xl font-black text-[#064E3B] mt-0.5">{periodTotalQuran}</div>
              </div>
            </div>

            {/* Student-by-student Inspection Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase font-semibold">
                    <th className="py-2.5 px-2">Student</th>
                    <th className="py-2.5 px-2">Score</th>
                    <th className="py-2.5 px-2">Prayers</th>
                    <th className="py-2.5 px-2">Quran</th>
                    <th className="py-2.5 px-2">Swalath</th>
                    <th className="py-2.5 px-2">Reading</th>
                    <th className="py-2.5 px-2 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedStudents.map(st => {
                    const recs = periodIbadahRecords.filter(r => r.student_id === st.id);
                    let score = 0, prayers = 0, quran = 0, swalath = 0, reading = 0;
                    recs.forEach(r => {
                      const m = computeDailyIbadahMetrics(r);
                      score += m.score; prayers += m.prayersCount; quran += m.quranPages; swalath += m.swalathCount; reading += m.bookReadingCount;
                    });

                    return (
                      <tr key={st.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-2">
                            <Avatar src={st.photo_url} name={st.name} sizeClass="w-7 h-7" textClass="text-[10px]" />
                            <span className="font-bold text-slate-900">#{st.roll_number} {st.name}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 font-black text-[#064E3B]">{score}</td>
                        <td className="py-2.5 px-2">{prayers}</td>
                        <td className="py-2.5 px-2">{quran} pgs</td>
                        <td className="py-2.5 px-2">{swalath}</td>
                        <td className="py-2.5 px-2">{reading}</td>
                        <td className="py-2.5 px-2 text-right">
                          <button
                            onClick={() => setInspectIbadahStudent({ student: st, records: recs })}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-[#064E3B] font-bold text-[11px] cursor-pointer"
                          >
                            Details
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =============================
            SECTION 4: HOMEWORK CREATION & EVALUATION
            ============================= */}
        {activeSection === 'homework' && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900">Homework & Evaluation</h2>
                <p className="text-xs text-slate-500">Create tasks and evaluate each student's submission live.</p>
              </div>
              <button
                onClick={() => setShowHomeworkModal(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>New Homework</span>
              </button>
            </div>

            {classHomework.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No homework assigned yet for this class.</p>
            ) : (
              <div className="space-y-4">
                {classHomework.map(hw => {
                  const checkedCount = sortedStudents.filter(st => hw.submissions?.[st.id]?.status === 'Checked').length;
                  const submittedCount = sortedStudents.filter(st => {
                    const s = hw.submissions?.[st.id]?.status;
                    return s === 'Submitted' || s === 'Checked';
                  }).length;
                  const isEvaluating = evaluatingHwId === hw.id;

                  return (
                    <div key={hw.id} className="p-4 sm:p-5 rounded-2xl border border-emerald-100 bg-[#F2F8F4] space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#064E3B] text-[10px] font-bold">
                              {hw.subject || 'Subject'}
                            </span>
                            <span className="text-[11px] font-mono text-slate-500">Due: {hw.due_date}</span>
                          </div>
                          <h4 className="font-extrabold text-slate-900 text-sm mt-1">{hw.title}</h4>
                          {hw.description && <p className="text-xs text-slate-600 mt-1">{hw.description}</p>}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] font-bold text-emerald-800 bg-white px-2.5 py-1 rounded-xl border border-emerald-200">
                            {submittedCount} Sub • {checkedCount} Checked
                          </span>
                          <button
                            onClick={() => isEvaluating ? setEvaluatingHwId(null) : openHomeworkEvaluation(hw)}
                            className="px-3.5 py-1.5 rounded-xl bg-[#064E3B] text-white font-bold text-xs cursor-pointer"
                          >
                            {isEvaluating ? 'Close Evaluation' : 'Evaluate Students'}
                          </button>
                        </div>
                      </div>

                      {isEvaluating && (
                        <div className="bg-white rounded-2xl p-4 border border-emerald-200 space-y-3 mt-3">
                          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                            <span className="font-extrabold text-xs text-slate-900">Student Homework Evaluation</span>
                            <button
                              onClick={() => handleSaveHomeworkEvaluations(hw.id)}
                              className="px-3.5 py-1.5 rounded-xl bg-[#22C55E] text-[#071326] font-black text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>Save Evaluation</span>
                            </button>
                          </div>

                          <div className="divide-y divide-slate-100">
                            {sortedStudents.map(st => {
                              const draft = hwEvalDraft[st.id] || { status: 'Not Submitted', remark: '' };
                              return (
                                <div key={st.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                                  <span className="font-bold text-slate-800">#{st.roll_number} {st.name}</span>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {['Not Submitted', 'Submitted', 'Checked'].map(statusOpt => (
                                      <button
                                        key={statusOpt}
                                        type="button"
                                        onClick={() => setHwEvalDraft(prev => ({ ...prev, [st.id]: { ...draft, status: statusOpt } }))}
                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                          draft.status === statusOpt
                                            ? statusOpt === 'Checked'
                                              ? 'bg-[#064E3B] text-white border-[#064E3B]'
                                              : statusOpt === 'Submitted'
                                                ? 'bg-blue-600 text-white border-blue-600'
                                                : 'bg-amber-200 text-amber-950 border-amber-300'
                                            : 'bg-slate-50 text-slate-600 border-slate-200'
                                        }`}
                                      >
                                        {statusOpt}
                                      </button>
                                    ))}
                                    <input
                                      type="text"
                                      placeholder="Remark..."
                                      value={draft.remark}
                                      onChange={(e) => setHwEvalDraft(prev => ({ ...prev, [st.id]: { ...draft, remark: e.target.value } }))}
                                      className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] w-32"
                                    />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* =============================
            SECTION 5: LEAVE REQUESTS APPROVAL (Tabbed Queue + Optional Note)
            ============================= */}
        {activeSection === 'leaves' && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900">Student Leave Applications</h2>
                <p className="text-xs text-slate-500">Approve or reject requests with optional remarks.</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['Pending', 'Approved', 'Rejected', 'All'].map(t => (
                  <button
                    key={t}
                    onClick={() => setLeaveTab(t)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      leaveTab === t ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {filteredLeaves.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No {leaveTab.toLowerCase()} leave requests.</p>
            ) : (
              <div className="space-y-3">
                {filteredLeaves.map(lr => (
                  <div key={lr.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-extrabold text-slate-900 text-sm">{lr.student_name}</h4>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                            lr.status === 'Approved'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                              : lr.status === 'Rejected'
                                ? 'bg-red-100 text-red-700 border-red-200'
                                : 'bg-amber-100 text-amber-800 border-amber-200'
                          }`}>
                            {lr.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 mt-1">{lr.reason}</p>
                        <div className="text-[11px] text-slate-400 font-mono mt-1">
                          Dates: {lr.start_date} {lr.end_date && lr.end_date !== lr.start_date ? `→ ${lr.end_date}` : ''}
                        </div>
                      </div>

                      {lr.status === 'Pending' && (
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <input
                            type="text"
                            placeholder="Optional note..."
                            value={leaveRemarks[lr.id] || ''}
                            onChange={(e) => setLeaveRemarks(p => ({ ...p, [lr.id]: e.target.value }))}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                          />
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => updateLeaveStatus(lr.id, 'Approved', leaveRemarks[lr.id] || '', currentUsthad?.name)}
                              className="px-3.5 py-1.5 rounded-xl bg-[#064E3B] text-white text-xs font-bold cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => updateLeaveStatus(lr.id, 'Rejected', leaveRemarks[lr.id] || '', currentUsthad?.name)}
                              className="px-3.5 py-1.5 rounded-xl bg-red-100 text-red-700 text-xs font-bold cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                    {lr.teacher_remark && (
                      <div className="text-[11px] text-emerald-900 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                        Note: {lr.teacher_remark}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* =============================
            SECTION 6: CLASS DIARY BROADCAST
            ============================= */}
        {activeSection === 'diary' && (
          <div className="space-y-5">
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
              <h2 className="text-lg font-black text-slate-900 mb-1">Class Diary Composer</h2>
              <p className="text-xs text-slate-500 mb-4">
                Send dated diary notes either to the entire class or to specific selected students.
              </p>

              <form onSubmit={handlePublishDiary} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Date *</label>
                    <input
                      type="date"
                      required
                      value={diaryDate}
                      onChange={(e) => setDiaryDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Target Audience *</label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setDiaryTargetType('class')}
                        className={`py-2 rounded-xl font-bold border cursor-pointer ${
                          diaryTargetType === 'class' ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        To Class
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiaryTargetType('students')}
                        className={`py-2 rounded-xl font-bold border cursor-pointer ${
                          diaryTargetType === 'students' ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        To Students
                      </button>
                    </div>
                  </div>
                </div>

                {diaryTargetType === 'students' && (
                  <div className="p-3 rounded-2xl bg-[#F2F8F4] border border-emerald-200 space-y-2">
                    <div className="font-bold text-emerald-950">Select Students ({diarySelectedStudents.length} selected):</div>
                    <div className="flex flex-wrap gap-2">
                      {sortedStudents.map(st => {
                        const checked = diarySelectedStudents.includes(st.id);
                        return (
                          <label
                            key={st.id}
                            className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold cursor-pointer flex items-center gap-1.5 ${
                              checked ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-white text-slate-700 border-slate-200'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) setDiarySelectedStudents(p => [...p, st.id]);
                                else setDiarySelectedStudents(p => p.filter(id => id !== st.id));
                              }}
                              className="hidden"
                            />
                            <span>#{st.roll_number} {st.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Title / Subject *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Revision for Weekly Tajweed Assessment"
                    value={diaryTitle}
                    onChange={(e) => setDiaryTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-[#10B981]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Diary Message *</label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Write message or instructions for parents and students..."
                    value={diaryMessage}
                    onChange={(e) => setDiaryMessage(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-[#10B981]"
                  />
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-[#22C55E]" />
                  <span>Send Diary Entry</span>
                </button>
              </form>
            </div>

            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-3">
              <h3 className="font-extrabold text-slate-900 text-sm">Posted Diary Entries ({classDiaryEntries.length})</h3>
              {classDiaryEntries.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">No diary notes posted yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {classDiaryEntries.map(d => (
                    <div key={d.id} className="p-4 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-black text-slate-900 text-sm">{d.title}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            d.target_type === 'students' ? 'bg-blue-100 text-blue-800' : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {d.target_type === 'students' ? `Targeted (${d.target_student_ids?.length || 0} student(s))` : 'Entire Class'}
                          </span>
                          <span className="text-[10.5px] font-mono text-slate-500">{d.date}</span>
                        </div>
                        <p className="text-xs text-slate-700 whitespace-pre-wrap">{d.message}</p>
                      </div>
                      <button
                        onClick={() => deleteDiaryEntry(d.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* =============================
            SECTION 7: EXAMS, CLASS TESTS & MARK CARDS
            ============================= */}
        {activeSection === 'exams' && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900">Exams, Class Tests & Mark Cards</h2>
                <p className="text-xs text-slate-500">Create assessments, enter marks, and generate Mark Cards & Rank Posters.</p>
              </div>
              <button
                onClick={() => {
                  setNewExamType(examSubTab);
                  setShowExamModal(true);
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#064E3B] text-white font-bold text-xs shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Create {examSubTab === 'class_test' ? 'Class Test' : 'Exam'}</span>
              </button>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setExamSubTab('class_test')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  examSubTab === 'class_test' ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                Class Tests
              </button>
              <button
                onClick={() => setExamSubTab('exam')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  examSubTab === 'exam' ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-slate-50 text-slate-600 border-slate-200'
                }`}
              >
                Exams
              </button>
            </div>

            {classExams.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                No {examSubTab === 'class_test' ? 'class tests' : 'exams'} created yet for this class.
              </p>
            ) : (
              <div className="space-y-4">
                {classExams.map(ex => {
                  const isEditingMarks = editingMarksExamId === ex.id;
                  const subjects = Array.isArray(ex.subjects) && ex.subjects.length > 0 ? ex.subjects : null;
                  const rankedList = buildExamRankEntries(ex);

                  return (
                    <div key={ex.id} className="p-4 sm:p-5 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-full bg-[#064E3B] text-white text-[10px] font-bold uppercase">
                              Max {ex.max_marks}
                            </span>
                            <span className="text-[11px] font-mono text-slate-500">{ex.date}</span>
                          </div>
                          <h4 className="font-black text-slate-900 text-sm mt-1">{ex.title}</h4>
                          <p className="text-xs text-slate-600">
                            {ex.subject} {ex.chapter ? `• Chapter: ${ex.chapter}` : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => isEditingMarks ? setEditingMarksExamId(null) : openMarksEditor(ex)}
                            className="px-3 py-1.5 rounded-xl bg-[#064E3B] text-white font-bold text-xs cursor-pointer"
                          >
                            {isEditingMarks ? 'Close Sheet' : 'Enter Marks'}
                          </button>
                          <button
                            onClick={() => setRankPosterExam(ex)}
                            className="px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-xs border border-amber-300 flex items-center gap-1 cursor-pointer"
                          >
                            <Trophy className="w-3.5 h-3.5" />
                            <span>Rank Poster</span>
                          </button>
                          <button
                            onClick={() => deleteExam(ex.id)}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Marks Entry Sheet */}
                      {isEditingMarks && (
                        <div className="bg-white rounded-2xl p-4 border border-emerald-200 space-y-3">
                          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                            <span className="font-extrabold text-xs text-slate-900">Enter Student Marks</span>
                            <button
                              onClick={() => handleSaveExamMarks(ex)}
                              className="px-3.5 py-1.5 rounded-xl bg-[#22C55E] text-[#071326] font-black text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>Save Marks</span>
                            </button>
                          </div>

                          <div className="divide-y divide-slate-100">
                            {sortedStudents.map(st => {
                              const draft = marksDraft[st.id] || { obtained: '', subject_marks: {}, remark: '' };
                              return (
                                <div key={st.id} className="py-2.5 flex flex-col gap-2 text-xs">
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <span className="font-bold text-slate-900">#{st.roll_number} {st.name}</span>
                                    <div className="flex flex-wrap items-center gap-2">
                                      {subjects && subjects.length > 1 ? (
                                        subjects.map(sub => (
                                          <label key={sub.name} className="flex items-center gap-1">
                                            <span className="text-[11px] text-slate-500">{sub.name}:</span>
                                            <input
                                              type="number"
                                              min="0"
                                              max={sub.max_marks}
                                              value={draft.subject_marks?.[sub.name] ?? ''}
                                              onChange={(e) => setMarksDraft(p => ({
                                                ...p,
                                                [st.id]: {
                                                  ...draft,
                                                  subject_marks: { ...(draft.subject_marks || {}), [sub.name]: e.target.value }
                                                }
                                              }))}
                                              className="w-16 px-2 py-1 rounded-lg border border-slate-200 font-mono font-bold"
                                            />
                                          </label>
                                        ))
                                      ) : (
                                        <input
                                          type="number"
                                          min="0"
                                          max={ex.max_marks}
                                          placeholder={`/ ${ex.max_marks}`}
                                          value={draft.obtained}
                                          onChange={(e) => setMarksDraft(p => ({ ...p, [st.id]: { ...draft, obtained: e.target.value } }))}
                                          className="w-20 px-2.5 py-1 rounded-lg border border-slate-200 font-mono font-bold"
                                        />
                                      )}
                                      <input
                                        type="text"
                                        placeholder="Remark..."
                                        value={draft.remark}
                                        onChange={(e) => setMarksDraft(p => ({ ...p, [st.id]: { ...draft, remark: e.target.value } }))}
                                        className="w-32 px-2 py-1 rounded-lg border border-slate-200"
                                      />
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Student Mark Cards Quick Strip when marks exist */}
                      {rankedList.length > 0 && !isEditingMarks && (
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-emerald-200/60">
                          {rankedList.map(r => (
                            <button
                              key={r.student.id}
                              onClick={() => setMarkCardPreview({ exam: ex, student: r.student, rankInfo: { rank: r.rank, totalStudents: rankedList.length, classAvgPct: Math.round(rankedList.reduce((s, x) => s + x.pct, 0) / rankedList.length) } })}
                              className="px-2.5 py-1 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-200 text-xs font-bold text-slate-800 flex items-center gap-1.5 cursor-pointer"
                            >
                              <span className="text-[#064E3B] font-black">#{r.rank}</span>
                              <span>{r.student.name}</span>
                              <span className="text-[10px] text-emerald-700 font-mono">({r.pct}%)</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* =============================
            SECTION 8: CLASS RANKING & ANALYTICS
            ============================= */}
        {activeSection === 'ranking' && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900">Class Performance Analytics</h2>
                <p className="text-xs text-slate-500">
                  {activeClass ? formatClassDivisionLabel(activeClass.class_name, activeClass.division) : 'No Class Assigned'} ({classRankings.startDate} to {classRankings.endDate})
                </p>
              </div>
              <button
                onClick={() => setShowPerformancePoster(true)}
                className="px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-xs border border-amber-300 flex items-center gap-1.5 cursor-pointer"
              >
                <Trophy className="w-4 h-4" />
                <span>Generate Rank Poster</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'last_7_days', label: 'Last 7 Days' },
                { id: 'this_month', label: 'This Month' },
                { id: 'last_month', label: 'Last Month' },
                { id: 'custom', label: 'Custom' }
              ].map(p => (
                <button
                  key={p.id}
                  onClick={() => setRankingPeriod(p.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    rankingPeriod === p.id ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  {p.label}
                </button>
              ))}
              {rankingPeriod === 'custom' && (
                <div className="flex items-center gap-1.5 text-xs">
                  <input type="date" value={rankingCustomStart} onChange={(e) => setRankingCustomStart(e.target.value)} className="px-2 py-1 rounded-lg border border-slate-200" />
                  <span>to</span>
                  <input type="date" value={rankingCustomEnd} onChange={(e) => setRankingCustomEnd(e.target.value)} className="px-2 py-1 rounded-lg border border-slate-200" />
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setRankingTab('overall')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  rankingTab === 'overall' ? 'bg-[#10B981] text-white border-[#10B981]' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Overall Best Students
              </button>
              <button
                onClick={() => setRankingTab('ibadah')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  rankingTab === 'ibadah' ? 'bg-[#10B981] text-white border-[#10B981]' : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Best Ibadah Performance
              </button>
            </div>

            <div className="space-y-2.5">
              {(rankingTab === 'overall' ? classRankings.overallLeaderboard : classRankings.ibadahLeaderboard).map(entry => (
                <div key={entry.student.id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-8 h-8 rounded-xl font-black text-xs flex items-center justify-center shrink-0 ${
                      entry.rank === 1 ? 'bg-amber-400 text-slate-950' : 'bg-[#064E3B] text-white'
                    }`}>
                      #{entry.rank}
                    </span>
                    <Avatar src={entry.student.photo_url} name={entry.student.name} sizeClass="w-10 h-10" textClass="text-sm" />
                    <div className="min-w-0">
                      <div className="font-extrabold text-slate-900 text-sm truncate">{entry.student.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {rankingTab === 'overall'
                          ? `Att: ${entry.attendancePct}% • HW: ${entry.homeworkPct}% • Exam: ${entry.examPct}% • Ibadah: ${entry.ibadahScore}pts`
                          : `Prayers: ${entry.prayersCount} • Quran: ${entry.quranPages}p • Swalath: ${entry.swalathCount} • Streak: ${entry.streak}d`}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-black text-base text-[#064E3B]">
                      {rankingTab === 'overall' ? `${entry.overallScore}%` : `${entry.ibadahScore} pts`}
                    </div>
                    <div className="text-[10px] text-slate-500">{entry.consistency}% consistency</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* =============================
            SECTION 9: CLASS FEES & QUICK MARKING
            ============================= */}
        {activeSection === 'fees' && (
          <div className="space-y-5">
            <div className="bg-white rounded-3xl p-5 border border-[#E2ECE6] shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Class Fees & Quick Marking</h2>
                  <p className="text-xs text-slate-500">{activeClass ? formatClassDivisionLabel(activeClass.class_name, activeClass.division) : 'No Class Assigned'}</p>
                </div>
                <button
                  onClick={() => setShowUsthadFeeModal(true)}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#064E3B] text-white font-bold text-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Fee for this Class</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <span className="text-[11px] font-bold text-emerald-900 uppercase">Collected</span>
                  <div className="text-xl font-black text-[#064E3B] mt-1">₹ {classFeeCollected.toLocaleString('en-IN')}</div>
                  <div className="text-[10px] text-emerald-800">{classFeeRate}% collected</div>
                </div>
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                  <span className="text-[11px] font-bold text-amber-900 uppercase">Pending Dues</span>
                  <div className="text-xl font-black text-amber-800 mt-1">₹ {classPendingFeeDues.toLocaleString('en-IN')}</div>
                  <div className="text-[10px] text-amber-800">{classTotalDuesCount - classPaidDuesCount} dues remaining</div>
                </div>
                <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200">
                  <span className="text-[11px] font-bold text-blue-900 uppercase">Installments</span>
                  <div className="text-xl font-black text-blue-950 mt-1">{classFees.length}</div>
                  <div className="text-[10px] text-blue-800">For {sortedStudents.length} students</div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-5 border border-[#E2ECE6] shadow-sm space-y-3">
              <h3 className="font-extrabold text-slate-900 text-sm">Student Fee Roster</h3>
              {sortedStudents.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No enrolled students yet.</p>
              ) : classFees.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No active fee installments for this class yet.</p>
              ) : (
                <div className="space-y-3">
                  {sortedStudents.map(st => (
                    <div key={st.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="font-black text-slate-900 text-sm">#{st.roll_number} {st.name}</div>
                        <div className="text-[11px] text-slate-500">Parent: {st.parent_name} • {st.phone}</div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {classFees.map(fee => {
                          const isPaid = fee.payments?.[st.id]?.status === 'Paid';
                          return (
                            <div key={fee.id} className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 text-xs">
                              <div>
                                <div className="font-bold text-slate-900">{fee.title}</div>
                                <div className="text-[10px] text-slate-500">₹ {Number(fee.amount).toLocaleString('en-IN')}</div>
                              </div>
                              {isPaid ? (
                                <div className="flex items-center gap-1">
                                  <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-[#064E3B] text-[10px] font-black">Paid ✓</span>
                                  <button
                                    onClick={() => updateFeePayment(fee.id, st.id, { status: 'Pending', marked_by: currentUsthad?.name })}
                                    className="text-[10px] text-slate-400 hover:text-amber-600 underline cursor-pointer"
                                  >
                                    Reset
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => updateFeePayment(fee.id, st.id, {
                                    status: 'Paid',
                                    paid_at: new Date().toLocaleDateString('en-IN'),
                                    marked_by: currentUsthad?.name || 'Usthad'
                                  })}
                                  className="px-2.5 py-1 rounded-lg bg-[#22C55E] text-[#071326] font-black text-xs cursor-pointer"
                                >
                                  Mark Paid
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* =============================
            SECTION 10: TEACHER CHECK-IN / CHECK-OUT HISTORY
            ============================= */}
        {activeSection === 'checkin' && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900">Check-In / Check-Out & Sessions History</h2>
                <p className="text-xs text-slate-500">All check-in and check-out timestamps synced to Firestore.</p>
              </div>
              <button
                onClick={handleToggleCheckInOut}
                className={`px-4 py-2 rounded-xl font-black text-xs shadow-sm cursor-pointer ${
                  isCheckedInNow ? 'bg-amber-400 text-slate-950' : 'bg-[#064E3B] text-white'
                }`}
              >
                {isCheckedInNow ? 'Check Out Now' : 'Check In Now'}
              </button>
            </div>

            {myCheckInHistory.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No check-in sessions recorded yet. Tap "Check In Now" above.</p>
            ) : (
              <div className="space-y-3">
                {myCheckInHistory.map(day => (
                  <div key={day.id} className="p-4 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-black text-sm text-slate-900">{day.date}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                        day.status === 'Checked In' ? 'bg-emerald-100 text-emerald-900' : 'bg-slate-200 text-slate-700'
                      }`}>
                        {day.status}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(day.sessions || []).map((sess, i) => (
                        <div key={i} className="px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-xs font-mono">
                          <span className="text-emerald-700 font-bold">In: {sess.check_in}</span>
                          {sess.check_out ? <span className="text-amber-700 font-bold ml-2">• Out: {sess.check_out}</span> : <span className="text-slate-400 ml-2">• Active</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* MODAL: Inspect Student Ibadah Details */}
      {inspectIbadahStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div>
                <h3 className="font-black text-slate-900 text-base">{inspectIbadahStudent.student.name}</h3>
                <p className="text-xs text-slate-500">Detailed Ibadah Breakdown ({ibadahRange.startDate} to {ibadahRange.endDate})</p>
              </div>
              <button onClick={() => setInspectIbadahStudent(null)} className="text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            {inspectIbadahStudent.records.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No Ibadah entries recorded in this period.</p>
            ) : (
              <div className="space-y-2.5">
                {inspectIbadahStudent.records
                  .slice()
                  .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
                  .map(rec => {
                    const m = computeDailyIbadahMetrics(rec);
                    return (
                      <div key={rec.id} className="p-3 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-slate-900">{rec.date}</span>
                          <span className="font-black text-[#064E3B]">{m.score} pts ({m.completionRate}%)</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {PRAYER_KEYS.map(pk => (
                            <span key={pk} className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-[10.5px] font-bold">
                              {PRAYER_LABELS[pk]}: {getPrayerStatus(rec[pk])}
                            </span>
                          ))}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          Quran: <strong>{m.quranPages} pgs</strong> • Swalath: <strong>{m.swalathCount}</strong> • Book Reading: <strong>{m.bookReadingCount}</strong>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: New Homework */}
      {showHomeworkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <h3 className="font-extrabold text-slate-900 text-base mb-1">Assign Class Homework</h3>
            <p className="text-xs text-slate-500 mb-4">{activeClass ? formatClassDivisionLabel(activeClass.class_name, activeClass.division) : 'No Class Assigned'}</p>
            <form onSubmit={handleCreateHomework} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Lesson / Title *</label>
                <input type="text" required value={hwTitle} onChange={(e) => setHwTitle(e.target.value)} placeholder="e.g. Surah Al-Mulk Verses 1-10" className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Subject</label>
                <input type="text" value={hwSubject} onChange={(e) => setHwSubject(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea rows={3} value={hwDesc} onChange={(e) => setHwDesc(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Due Date</label>
                <input type="date" value={hwDueDate} onChange={(e) => setHwDueDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowHomeworkModal(false)} className="flex-1 py-2.5 rounded-xl bg-slate-100 font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="flex-1 py-2.5 rounded-xl bg-[#064E3B] text-white font-bold cursor-pointer">Publish</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Create Class Test / Exam */}
      {showExamModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <h3 className="font-extrabold text-slate-900 text-base mb-1">
              Create {newExamType === 'class_test' ? 'Class Test' : 'Exam'}
            </h3>
            <p className="text-xs text-slate-500 mb-4">{activeClass ? formatClassDivisionLabel(activeClass.class_name, activeClass.division) : 'No Class Assigned'}</p>
            <form onSubmit={handleCreateExam} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setNewExamType('class_test')} className={`py-2 rounded-xl font-bold border cursor-pointer ${newExamType === 'class_test' ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-slate-50 border-slate-200'}`}>Class Test</button>
                <button type="button" onClick={() => setNewExamType('exam')} className={`py-2 rounded-xl font-bold border cursor-pointer ${newExamType === 'exam' ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-slate-50 border-slate-200'}`}>Exam</button>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Title *</label>
                <input type="text" required value={newExamTitle} onChange={(e) => setNewExamTitle(e.target.value)} placeholder="e.g. Monthly Assessment 1" className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Subject</label>
                  <input type="text" value={newExamSubject} onChange={(e) => setNewExamSubject(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Max Marks {newExamType === 'exam' ? '(per subject)' : ''}</label>
                  <input type="number" min="1" required value={newExamMaxMarks} onChange={(e) => setNewExamMaxMarks(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
                </div>
              </div>
              {newExamType === 'class_test' ? (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Chapter / Topic</label>
                  <input type="text" value={newExamChapter} onChange={(e) => setNewExamChapter(e.target.value)} placeholder="e.g. Unit 3" className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
                </div>
              ) : (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Multiple Subjects (Optional, comma-separated)</label>
                  <input type="text" value={newExamSubjectsText} onChange={(e) => setNewExamSubjectsText(e.target.value)} placeholder="Quran, Fiqh, Aqeedah, Arabic" className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
                </div>
              )}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Date</label>
                <input type="date" value={newExamDate} onChange={(e) => setNewExamDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowExamModal(false)} className="flex-1 py-2.5 rounded-xl bg-slate-100 font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="flex-1 py-2.5 rounded-xl bg-[#064E3B] text-white font-bold cursor-pointer">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add Class Fee */}
      {showUsthadFeeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <h3 className="font-extrabold text-slate-900 text-base mb-1">Add Fee for {activeClass ? formatClassDivisionLabel(activeClass.class_name, activeClass.division) : 'Class'}</h3>
            <form onSubmit={handleCreateUsthadFee} className="space-y-3 text-xs mt-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Fee Title *</label>
                <input type="text" required value={usthadFeeTitle} onChange={(e) => setUsthadFeeTitle(e.target.value)} placeholder="e.g. Monthly Kitab Fee" className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Amount (₹) *</label>
                  <input type="number" required min="1" value={usthadFeeAmount} onChange={(e) => setUsthadFeeAmount(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Due Date</label>
                  <input type="date" value={usthadFeeDueDate} onChange={(e) => setUsthadFeeDueDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description</label>
                <textarea rows={2} value={usthadFeeDesc} onChange={(e) => setUsthadFeeDesc(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowUsthadFeeModal(false)} className="flex-1 py-2.5 rounded-xl bg-slate-100 font-semibold cursor-pointer">Cancel</button>
                <button type="submit" className="flex-1 py-2.5 rounded-xl bg-[#064E3B] text-white font-bold cursor-pointer">Save Fee</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Interactive 1:1 Face Cropper Modal */}
      <ImageCropperModal
        isOpen={showCropper}
        imageFile={cropFile}
        title="Crop Usthad Profile Photo"
        onClose={() => {
          setShowCropper(false);
          setCropFile(null);
        }}
        onSave={async (dataUrl) => {
          await updateTeacherPhoto(currentUsthad.id, dataUrl);
        }}
      />

      {/* Mark Card Preview Modal */}
      <MarkCardModal
        isOpen={!!markCardPreview}
        onClose={() => setMarkCardPreview(null)}
        madrasaName={madrasa?.name || madrasaCode}
        madrasaCode={madrasaCode}
        student={markCardPreview?.student}
        exam={markCardPreview?.exam}
        rankInfo={markCardPreview?.rankInfo}
      />

      {/* Exam Rank Poster Modal */}
      <RankPosterModal
        isOpen={!!rankPosterExam}
        onClose={() => setRankPosterExam(null)}
        madrasaName={madrasa?.name || madrasaCode}
        madrasaCode={madrasaCode}
        className={activeClass?.class_name || ''}
        division={activeClass?.division || 'None'}
        title={rankPosterExam?.title || 'Assessment Rank Poster'}
        subtitle={rankPosterExam ? `${rankPosterExam.type === 'class_test' ? 'Class Test' : 'Exam'} • ${rankPosterExam.date || ''}` : ''}
        entries={rankPosterExam ? buildExamRankEntries(rankPosterExam) : []}
      />

      {/* Performance Analytics Rank Poster Modal */}
      <RankPosterModal
        isOpen={showPerformancePoster}
        onClose={() => setShowPerformancePoster(false)}
        madrasaName={madrasa?.name || madrasaCode}
        madrasaCode={madrasaCode}
        className={activeClass?.class_name || ''}
        division={activeClass?.division || 'None'}
        title={rankingTab === 'overall' ? 'Overall Best Students' : 'Best Ibadah Performance'}
        subtitle={`${classRankings.startDate} to ${classRankings.endDate}`}
        entries={(rankingTab === 'overall' ? classRankings.overallLeaderboard : classRankings.ibadahLeaderboard).map(e => ({
          rank: e.rank,
          student: e.student,
          scoreLabel: rankingTab === 'overall' ? `${e.overallScore}%` : `${e.ibadahScore} pts`,
          detailLabel: rankingTab === 'overall'
            ? `Att: ${e.attendancePct}% • HW: ${e.homeworkPct}% • Exam: ${e.examPct}%`
            : `Prayers: ${e.prayersCount} • Quran: ${e.quranPages}p • Streak: ${e.streak}d`
        }))}
      />

      {/* Confirmation Guard Modal for Student Removal */}
      <ConfirmRemoveModal
        isOpen={!!confirmRemoveStudent}
        title="Remove Student"
        message={`Remove ${confirmRemoveStudent?.name || 'this student'} from this class/madrasa? This action cannot be undone.`}
        confirmLabel="Confirm Remove"
        loading={removingStudent}
        onCancel={() => setConfirmRemoveStudent(null)}
        onConfirm={async () => {
          if (!confirmRemoveStudent) return;
          setRemovingStudent(true);
          await removeStudent(confirmRemoveStudent.id, confirmRemoveStudent.name);
          setRemovingStudent(false);
          setConfirmRemoveStudent(null);
        }}
      />

      {/* Menu Drawer Overlay (Secondary Sections + Usthad Profile Photo Crop & Switch Account) */}
      {showMenuDrawer && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 md:p-4"
          onClick={() => setShowMenuDrawer(false)}
        >
          <div
            role="dialog"
            aria-label="Class Usthad Menu"
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-lg rounded-t-3xl md:rounded-3xl shadow-2xl border border-[#E2ECE6] max-h-[88vh] overflow-y-auto pb-6 md:pb-5 animate-fade-in"
          >
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white/95 backdrop-blur-xs z-10">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-[#064E3B] flex items-center justify-center">
                  <Menu className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-sm sm:text-base flex items-center gap-2">
                    <span>Usthad Menu</span>
                    {menuBadgeCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
                        {menuBadgeCount > 99 ? '99+' : menuBadgeCount} update{menuBadgeCount > 1 ? 's' : ''}
                      </span>
                    )}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {menuBadgeCount > 0
                      ? 'Items with pending requests or new class updates are highlighted below'
                      : 'Academic modules, profile & account options'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close Menu"
                onClick={() => setShowMenuDrawer(false)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Secondary Sections Grid */}
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                  Academic & Portal Sections
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {menuSectionItems.map(item => {
                    const Icon = item.icon;
                    const isCurrent = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveSection(item.id)}
                        className={`p-3.5 rounded-2xl border text-left transition flex items-center justify-between gap-2.5 cursor-pointer ${
                          isCurrent
                            ? 'bg-emerald-50 border-[#10B981] ring-1 ring-[#10B981]'
                            : 'bg-[#F8FAF9] hover:bg-emerald-50/70 border-[#E2ECE6]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                              isCurrent
                                ? 'bg-[#064E3B] text-[#22C55E] border-[#064E3B]'
                                : 'bg-white text-[#064E3B] border-emerald-200'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-extrabold text-slate-900 text-xs sm:text-sm flex items-center gap-1.5">
                              <span>{item.label}</span>
                              {item.badge > 0 && (
                                <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[9px] font-black leading-none shrink-0">
                                  {item.badge > 99 ? '99+' : item.badge}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">{item.sub}</div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Usthad Profile & Session Options */}
              <div className="p-4 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Usthad Profile & Session
                </div>

                <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-emerald-100">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      src={currentUsthad.photo_url}
                      name={currentUsthad.name}
                      sizeClass="w-10 h-10"
                      textClass="text-sm"
                    />
                    <div className="min-w-0">
                      <div className="font-extrabold text-slate-900 text-xs sm:text-sm truncate">{currentUsthad.name}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {activeClass ? formatClassDivisionLabel(activeClass.class_name, activeClass.division) : 'No Class Assigned'} • {madrasa?.name || madrasaCode}
                      </div>
                      <div className="text-[10.5px] text-slate-400 truncate">
                        s/o {currentUsthad.father_name || 'N/A'} • {currentUsthad.phone || 'N/A'}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setShowMenuDrawer(false);
                      photoInputRef.current?.click();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#064E3B] border border-emerald-200 text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Photo</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveSection('home')}
                    className="py-2 px-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Home className="w-3.5 h-3.5 text-[#064E3B]" />
                    <span>Dashboard Home</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenuDrawer(false);
                      handleSwitchAccount();
                    }}
                    className="py-2 px-3 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Switch Account</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Attendance PDF / Print Report Preview */}
      {showAttendancePdfModal && (() => {
        const { classLabel, counts, rows } = buildAttendanceExportData();
        const madrasaDisplayName = madrasa?.name || `Madrasa ${normalizedMadrasaCode}`;
        const markedByDisplay = isSubstituteMode
          ? `${currentUsthad?.name || 'Class Usthad'} (Substitute)`
          : (substituteMarkersForDate.length > 0
              ? `${currentUsthad?.name || 'Class Usthad'} • Substitute: ${substituteMarkersForDate.join(', ')}`
              : (currentUsthad?.name || 'Class Usthad'));

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-xs print:static print:p-0 print:bg-white"
            onClick={() => setShowAttendancePdfModal(false)}
          >
            <div
              id="attendance-print-report"
              role="dialog"
              aria-label="Attendance PDF Report"
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 print:max-h-none print:overflow-visible print:shadow-none print:border-none print:rounded-none"
            >
              {/* Report Header */}
              <div className="bg-gradient-to-r from-[#071326] via-[#042F24] to-[#064E3B] text-white p-5 sm:p-6 rounded-t-3xl print:rounded-none flex items-start justify-between gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-[#22C55E]">
                    SMART ROOM • Attendance Report
                  </div>
                  <h3 className="text-lg sm:text-xl font-black tracking-tight mt-0.5">{madrasaDisplayName}</h3>
                  <p className="text-xs text-emerald-100/85 mt-0.5 font-mono">
                    Code: {normalizedMadrasaCode} • {classLabel} • Date: {attDate}
                  </p>
                  <p className="text-[11px] text-slate-300 mt-1">
                    Marked By: <strong className="text-white">{markedByDisplay}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close Attendance PDF Report"
                  onClick={() => setShowAttendancePdfModal(false)}
                  className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer print:hidden"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                {/* Summary Counts */}
                <div className="grid grid-cols-3 sm:grid-cols-7 gap-2 text-center">
                  {[
                    { label: 'Total', val: counts.Total, cls: 'bg-slate-100 text-slate-900 border-slate-200' },
                    { label: 'Present', val: counts.Present, cls: 'bg-emerald-50 text-[#064E3B] border-emerald-200' },
                    { label: 'Absent', val: counts.Absent, cls: 'bg-red-50 text-red-700 border-red-200' },
                    { label: 'Late', val: counts.Late, cls: 'bg-amber-50 text-amber-800 border-amber-200' },
                    { label: 'Excused', val: counts.Excused, cls: 'bg-blue-50 text-blue-800 border-blue-200' },
                    { label: 'Leave', val: counts.Leave, cls: 'bg-purple-50 text-purple-800 border-purple-200' },
                    { label: 'Sick', val: counts.Sick, cls: 'bg-orange-50 text-orange-800 border-orange-200' }
                  ].map(stat => (
                    <div key={stat.label} className={`p-2 rounded-xl border ${stat.cls}`}>
                      <div className="text-[10px] font-bold uppercase tracking-wide opacity-80">{stat.label}</div>
                      <div className="text-base sm:text-lg font-black mt-0.5">{stat.val}</div>
                    </div>
                  ))}
                </div>

                {counts.Unmarked > 0 && (
                  <div className="text-[11px] text-slate-500 font-semibold">
                    Unmarked Students: <strong className="text-slate-800">{counts.Unmarked}</strong>
                  </div>
                )}

                {/* Attendance Table */}
                {rows.length === 0 ? (
                  <p className="text-xs text-slate-400 py-8 text-center border border-dashed border-slate-200 rounded-2xl">
                    No approved students enrolled in {classLabel}.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-slate-200">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] uppercase tracking-wider">
                          <th className="py-2.5 px-3 font-extrabold">Roll #</th>
                          <th className="py-2.5 px-3 font-extrabold">Student Name</th>
                          <th className="py-2.5 px-3 font-extrabold">Gender</th>
                          <th className="py-2.5 px-3 font-extrabold">Status</th>
                          <th className="py-2.5 px-3 font-extrabold">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rows.map(r => (
                          <tr key={r.id} className="hover:bg-slate-50/60">
                            <td className="py-2.5 px-3 font-mono font-bold text-slate-700">#{r.roll_number}</td>
                            <td className="py-2.5 px-3 font-bold text-slate-900">{r.name}</td>
                            <td className="py-2.5 px-3 text-slate-600">{r.gender}</td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                                  r.status === 'Present'
                                    ? 'bg-emerald-100 text-[#064E3B] border-emerald-200'
                                    : r.status === 'Absent'
                                      ? 'bg-red-100 text-red-700 border-red-200'
                                      : r.status === 'Late'
                                        ? 'bg-amber-100 text-amber-800 border-amber-200'
                                        : r.status === 'Unmarked'
                                          ? 'bg-slate-100 text-slate-500 border-slate-200'
                                          : 'bg-blue-100 text-blue-800 border-blue-200'
                                }`}
                              >
                                {r.status}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-500 text-[11px]">
                              {[r.arrivalTime ? `Arrived ${r.arrivalTime}` : '', r.note].filter(Boolean).join(' • ') || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Modal Action Buttons */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 print:hidden">
                  <button
                    type="button"
                    onClick={() => setShowAttendancePdfModal(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadAttendanceCsv}
                    className="px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#064E3B] border border-emerald-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintAttendancePdf}
                    className="px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#22C55E]" />
                    <span>Print / Save as PDF</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Add Another Class Modal */}
      {showAddClassModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => { if (!addingClass) setShowAddClassModal(false); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-another-class-title"
            className="w-full max-w-md rounded-2xl bg-[#071326] text-white border border-emerald-500/35 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/40 flex items-center justify-center text-[#22C55E]">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <h3 id="add-another-class-title" className="text-sm font-extrabold text-white">
                    Add Another Class
                  </h3>
                  <p className="text-[11px] text-emerald-200/80">
                    Add a class from {madrasa?.name || normalizedMadrasaCode} & switch directly to it
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={addingClass}
                onClick={() => setShowAddClassModal(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmAddClass} className="p-5 space-y-4">
              {otherAttendanceClasses.length > 0 && (
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300/80 mb-2">
                    Unassigned Active Madrasa Classes
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pr-1">
                    {otherAttendanceClasses.map(cls => {
                      const picked =
                        isSameClassAndDivision(cls.class_name, cls.division, addClassName, addClassDivision);
                      return (
                        <button
                          key={cls.key}
                          type="button"
                          onClick={() => {
                            setAddClassName(cls.class_name);
                            setAddClassDivision(cls.division || 'None');
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            picked
                              ? 'bg-[#22C55E] text-slate-950 border-[#22C55E] shadow-sm'
                              : 'bg-white/5 text-slate-100 border-white/15 hover:bg-white/10 hover:border-emerald-400/50'
                          }`}
                        >
                          {cls.full_label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-200/80 mb-1.5">
                    Class
                  </label>
                  <select
                    value={addClassName}
                    onChange={(e) => setAddClassName(e.target.value)}
                    className="w-full rounded-xl bg-slate-900 border border-white/20 px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-[#22C55E]/50 cursor-pointer"
                  >
                    {addableClassOptions.map(clsOpt => (
                      <option key={clsOpt} value={clsOpt} className="bg-slate-900 text-white">
                        {clsOpt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-200/80 mb-1.5">
                    Division
                  </label>
                  <select
                    value={addClassDivision}
                    onChange={(e) => setAddClassDivision(e.target.value)}
                    className="w-full rounded-xl bg-slate-900 border border-white/20 px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-[#22C55E]/50 cursor-pointer"
                  >
                    {ADDABLE_DIVISION_OPTIONS.map(divOpt => (
                      <option key={divOpt} value={divOpt} className="bg-slate-900 text-white">
                        {divOpt === 'None' ? 'No Division' : `Div ${divOpt}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isCandidateAlreadyAssigned && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-200 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-300" />
                  <span>
                    {formatClassDivisionLabel(addClassName, addClassDivision)} is already in your assigned classes. Pick another class or division.
                  </span>
                </div>
              )}

              <div className="pt-1 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={addingClass}
                  onClick={() => setShowAddClassModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-bold border border-white/15 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingClass || isCandidateAlreadyAssigned}
                  className="px-4 py-2 rounded-xl bg-[#22C55E] hover:bg-emerald-400 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{addingClass ? 'Adding...' : 'Add & Switch Class'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Guard Modal for Assigned Class Removal */}
      <ConfirmRemoveModal
        isOpen={!!classToRemove}
        title="Remove Assigned Class"
        message={
          classToRemove
            ? `Remove ${classToRemove.label} from your assigned classes?`
            : ''
        }
        confirmLabel="Confirm"
        loading={removingClass}
        onCancel={() => { if (!removingClass) setClassToRemove(null); }}
        onConfirm={handleConfirmRemoveClass}
      />

      {/* Mobile Fixed 5-Item Bottom Navigation Bar (Zero Horizontal Scroll) */}
      <nav
        aria-label="Class Usthad Bottom Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2ECE6] shadow-2xl"
      >
        <div className="max-w-xl mx-auto px-1.5 py-1.5 grid grid-cols-5 items-center">
          {primaryNavItems.map(item => {
            const Icon = item.icon;
            const active =
              item.id === 'menu'
                ? showMenuDrawer || secondarySectionIds.has(activeSection)
                : !showMenuDrawer && activeSection === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'menu') {
                    setShowMenuDrawer(prev => !prev);
                  } else {
                    setActiveSection(item.id);
                  }
                }}
                className={`w-full min-w-0 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-2xl transition cursor-pointer ${
                  active ? 'text-[#064E3B] font-black' : 'text-slate-500 hover:text-slate-800 font-semibold'
                }`}
              >
                <div className={`relative p-1 rounded-xl transition ${active ? 'bg-emerald-100 text-[#064E3B]' : 'bg-transparent'}`}>
                  <Icon className="w-5 h-5 shrink-0" />
                  {item.badge > 0 && (
                    <span className="absolute -top-1 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[9px] font-black flex items-center justify-center leading-none">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </div>
                <span className={`text-[10.5px] leading-tight truncate max-w-full ${active ? 'text-[#064E3B] font-extrabold' : 'text-slate-600'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
