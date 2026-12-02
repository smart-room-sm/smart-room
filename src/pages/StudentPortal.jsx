import React, { useState, useEffect, useRef } from 'react';
import { useData } from '../context/DataContext';
import Avatar from '../components/Avatar';
import { upsertSavedSession, clearActiveUserSession, isRecordApproved, isRecordRemoved } from '../utils/sessions';
import ImageCropperModal from '../components/ImageCropperModal';
import MarkCardModal from '../components/MarkCardModal';
import {
  PRAYER_KEYS,
  PRAYER_LABELS,
  PRAYER_STATUS_OPTIONS,
  normalizeClassStr,
  isSameClassAndDivision,
  formatClassDivisionLabel,
  getPrayerStatus,
  computeDailyIbadahMetrics,
  computeClassRankings,
  computeStudentStreak,
  computeLetterGrade
} from '../utils/analytics';
import {
  GraduationCap, Calendar, Award, BookOpen, CheckCircle2,
  Clock, Flame, Check, Plus, AlertCircle, ChevronRight, ChevronLeft,
  Home, User, Send, DollarSign, FileText, Trophy, Users,
  Bell, Sparkles, X, LogOut, Search, Save, Receipt, Printer, Menu, Camera
} from 'lucide-react';
import confetti from 'canvas-confetti';

const ATTENDANCE_BADGE_MAP = {
  Present: { bg: 'bg-emerald-100 text-emerald-800 border-emerald-200', dot: 'bg-emerald-500', short: 'P' },
  Absent: { bg: 'bg-red-100 text-red-800 border-red-200', dot: 'bg-red-500', short: 'A' },
  Late: { bg: 'bg-amber-100 text-amber-900 border-amber-200', dot: 'bg-amber-500', short: 'L' },
  Excused: { bg: 'bg-blue-100 text-blue-800 border-blue-200', dot: 'bg-blue-500', short: 'E' },
  Leave: { bg: 'bg-purple-100 text-purple-800 border-purple-200', dot: 'bg-purple-500', short: 'LV' },
  Sick: { bg: 'bg-orange-100 text-orange-800 border-orange-200', dot: 'bg-orange-500', short: 'S' }
};

export default function StudentPortal({ madrasaCode, studentId, onNavigate }) {
  const {
    students,
    teachers,
    madrasas,
    attendance,
    ibadahRecords,
    homework,
    leaveRequests,
    announcements = [],
    fees = [],
    diaryEntries = [],
    exams = [],
    recordIbadah,
    updateHomeworkEvaluation,
    submitLeaveRequest,
    updateStudentPhoto,
    showToast
  } = useData();

  const student = students.find(s => s.id === studentId);
  const madrasa = madrasas.find(
    m => (m.code || '').trim().toUpperCase() === (madrasaCode || '').trim().toUpperCase()
  );

  // Resolve assigned Usthad (prefer student.usthad_id, else match by class/div)
  const teacher = teachers.find(t => t.id === student?.usthad_id) || teachers.find(t =>
    t.madrasa_code === (student?.madrasa_code || madrasaCode) &&
    t.status !== 'Removed' &&
    (t.classes || []).some(c => isSameClassAndDivision(c.class_name, c.division, student?.class_name, student?.division))
  );

  // Active Section Navigation
  const [activeTab, setActiveTabState] = useState('home'); // 'home' | 'ibadah' | 'attendance' | 'homework' | 'fees' | 'exams' | 'diary' | 'leave' | 'ranking'
  const [showMenuDrawer, setShowMenuDrawer] = useState(false);

  const setActiveTab = (tabId) => {
    setShowMenuDrawer(false);
    setActiveTabState(tabId);
  };

  // Photo Upload + Cropper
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

  // Saved multi-child student profiles on this device for 1-tap switching
  const [savedSiblingStudents, setSavedSiblingStudents] = useState([]);
  useEffect(() => {
    try {
      const currMad = (madrasaCode || '').trim().toUpperCase();
      const raw = localStorage.getItem(`smart_room_sessions_${currMad}`);
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) {
        const siblingIds = list
          .filter(item => item && item.role === 'student')
          .map(item => item.recordId);
        const matched = students.filter(
          s => siblingIds.includes(s.id) && !isRecordRemoved(s) && isRecordApproved(s)
        );
        setSavedSiblingStudents(matched);
      }
    } catch {
      setSavedSiblingStudents([]);
    }
  }, [madrasaCode, students, studentId]);

  const handleSwitchChild = (childStudent) => {
    if (!childStudent || childStudent.id === studentId) return;
    try {
      const currMad = (madrasaCode || '').trim().toUpperCase();
      const sessionData = {
        role: 'student',
        madrasaCode: currMad,
        recordId: childStudent.id,
        name: childStudent.name,
        phone: childStudent.phone,
        photo_url: childStudent.photo_url || null
      };
      localStorage.setItem(`smart_room_session_${currMad}`, JSON.stringify(sessionData));
      localStorage.setItem('smart_room_user_session', JSON.stringify(sessionData));
    } catch (e) {
      console.error(e);
    }
    if (onNavigate) {
      onNavigate({ view: 'student', madrasaCode, studentId: childStudent.id });
    }
  };

  const handleSwitchAccount = () => {
    const currMad = (madrasaCode || '').trim().toUpperCase();
    if (student) {
      upsertSavedSession({
        role: 'student',
        madrasaCode: currMad,
        madrasaName: madrasa?.name || `Madrasa ${currMad}`,
        recordId: student.id,
        name: student.name,
        phone: student.phone,
        photo_url: student.photo_url || null,
        status: isRecordApproved(student) ? 'approved' : 'pending',
        approved: isRecordApproved(student)
      }, false);
    }
    clearActiveUserSession(currMad);
    if (onNavigate) {
      onNavigate({ view: 'join', madrasaCode, isJoin: true, fromSuperAdmin: false });
    } else {
      window.location.search = `?madrasa=${madrasaCode}&join=true`;
    }
  };

  // Classmates in exact same Madrasa, Class & Division (for real live leaderboards & class ranks)
  const effectiveMadrasaCode = student?.madrasa_code || madrasaCode;
  const classmates = students.filter(s =>
    s.madrasa_code === effectiveMadrasaCode &&
    !isRecordRemoved(s) &&
    isRecordApproved(s) &&
    isSameClassAndDivision(s.class_name, s.division, student?.class_name, student?.division)
  );

  // Today helper
  const todayStr = new Date().toISOString().split('T')[0];

  // ==========================
  // 1. IBADAH TRACKER STATE
  // ==========================
  const [ibadahDate, setIbadahDate] = useState(todayStr);
  const existingIbadahForDate = ibadahRecords.find(
    ib => ib.student_id === studentId && ib.date === ibadahDate
  );

  const [ibadahDraft, setIbadahDraft] = useState({
    fajr: 'Missed',
    dhuhr: 'Missed',
    asr: 'Missed',
    maghrib: 'Missed',
    isha: 'Missed',
    quran_pages: 0,
    swalath_count: 0,
    book_reading_count: 0,
    azkar: false
  });
  const [savingIbadah, setSavingIbadah] = useState(false);

  useEffect(() => {
    if (existingIbadahForDate) {
      setIbadahDraft({
        fajr: getPrayerStatus(existingIbadahForDate.fajr),
        dhuhr: getPrayerStatus(existingIbadahForDate.dhuhr),
        asr: getPrayerStatus(existingIbadahForDate.asr),
        maghrib: getPrayerStatus(existingIbadahForDate.maghrib),
        isha: getPrayerStatus(existingIbadahForDate.isha),
        quran_pages: Number(existingIbadahForDate.quran_pages) || 0,
        swalath_count: Number(existingIbadahForDate.swalath_count) || 0,
        book_reading_count: Number(existingIbadahForDate.book_reading_count) || 0,
        azkar: !!existingIbadahForDate.azkar
      });
    } else {
      setIbadahDraft({
        fajr: 'Missed',
        dhuhr: 'Missed',
        asr: 'Missed',
        maghrib: 'Missed',
        isha: 'Missed',
        quran_pages: 0,
        swalath_count: 0,
        book_reading_count: 0,
        azkar: false
      });
    }
  }, [ibadahDate, existingIbadahForDate?.id, existingIbadahForDate?.updated_at]);

  const draftMetrics = computeDailyIbadahMetrics(ibadahDraft);
  const myAllIbadah = ibadahRecords.filter(ib => ib.student_id === studentId);
  const myStreak = computeStudentStreak(myAllIbadah);

  const handleSaveIbadah = async () => {
    if (!student) return;
    setSavingIbadah(true);
    const res = await recordIbadah({
      ...ibadahDraft,
      student_id: student.id,
      madrasa_code: effectiveMadrasaCode,
      class_name: student.class_name,
      division: student.division || 'None',
      date: ibadahDate
    });
    setSavingIbadah(false);
    if (res.success) {
      confetti({ particleCount: 45, spread: 55 });
    }
  };

  // ==========================
  // 2. ATTENDANCE CALENDAR STATE
  // ==========================
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  const studentAttendance = attendance
    .filter(a => a.student_id === studentId)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const presentDays = studentAttendance.filter(a => a.status === 'Present' || a.status === 'Late').length;
  const absentDays = studentAttendance.filter(a => a.status === 'Absent').length;
  const totalAttendanceDays = studentAttendance.length;
  const attendancePercentage = totalAttendanceDays > 0
    ? Math.round((presentDays / totalAttendanceDays) * 100)
    : 0;

  // ==========================
  // 3. HOMEWORK STATE
  // ==========================
  const [hwFilter, setHwFilter] = useState('All'); // 'All' | 'Pending' | 'Submitted' | 'Checked'
  const [hwSearch, setHwSearch] = useState('');

  const classHomework = homework
    .filter(hw =>
      hw.madrasa_code === effectiveMadrasaCode &&
      isSameClassAndDivision(hw.class_name, hw.division || student?.division, student?.class_name, student?.division)
    )
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

  const getHwStatusForMe = (hw) => {
    const sub = hw.submissions?.[studentId];
    return sub?.status || 'Not Submitted';
  };

  const filteredHomework = classHomework.filter(hw => {
    const status = getHwStatusForMe(hw);
    const matchFilter =
      hwFilter === 'All' ||
      (hwFilter === 'Pending' && status === 'Not Submitted') ||
      (hwFilter === 'Submitted' && status === 'Submitted') ||
      (hwFilter === 'Checked' && status === 'Checked');

    const q = hwSearch.trim().toLowerCase();
    const matchSearch =
      !q ||
      (hw.title || '').toLowerCase().includes(q) ||
      (hw.subject || '').toLowerCase().includes(q) ||
      (hw.description || '').toLowerCase().includes(q);

    return matchFilter && matchSearch;
  });

  const checkedHwCount = classHomework.filter(hw => getHwStatusForMe(hw) === 'Checked').length;
  const pendingHwCount = classHomework.filter(hw => getHwStatusForMe(hw) === 'Not Submitted').length;

  // ==========================
  // 4. FEES & RECEIPTS STATE
  // ==========================
  const [receiptFee, setReceiptFee] = useState(null);

  const studentClassKey = `${(student?.class_name || '').trim().toLowerCase()}___${((student?.division || 'None')).trim().toLowerCase()}`;
  const studentFees = fees.filter(f => {
    if (f.madrasa_code !== effectiveMadrasaCode) return false;
    if (!f.applicable_classes || f.applicable_classes.length === 0 || f.applicable_classes.includes('all')) return true;
    return f.applicable_classes.some(k => {
      const [clsPart, divPart] = (k || '').split('___');
      return divPart !== undefined
        ? isSameClassAndDivision(clsPart, divPart, student?.class_name, student?.division)
        : normalizeClassStr(k).toLowerCase() === normalizeClassStr(student?.class_name).toLowerCase();
    });
  });

  let studentTotalDemand = 0;
  let studentTotalPaid = 0;
  studentFees.forEach(fee => {
    studentTotalDemand += Number(fee.amount) || 0;
    if (fee.payments?.[studentId]?.status === 'Paid') {
      studentTotalPaid += Number(fee.amount) || 0;
    }
  });
  const studentPendingDues = Math.max(0, studentTotalDemand - studentTotalPaid);

  const getFeeStatus = (fee) => {
    const payment = fee.payments?.[studentId];
    if (payment?.status === 'Paid') return 'Paid';
    if (fee.due_date && /^\d{4}-\d{2}-\d{2}$/.test(fee.due_date) && fee.due_date < todayStr) {
      return 'Overdue';
    }
    return 'Pending';
  };

  // ==========================
  // 5. LEAVE REQUESTS STATE
  // ==========================
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveStartDate, setLeaveStartDate] = useState(todayStr);
  const [leaveEndDate, setLeaveEndDate] = useState(todayStr);

  const myLeaves = leaveRequests
    .filter(lr => lr.madrasa_code === effectiveMadrasaCode && lr.student_id === studentId)
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

  const handleSubmitLeave = async (e) => {
    e.preventDefault();
    if (!leaveReason.trim() || !student) return;
    await submitLeaveRequest({
      madrasa_code: effectiveMadrasaCode,
      student_id: student.id,
      student_name: student.name,
      class_name: student.class_name,
      division: student.division || 'None',
      reason: leaveReason.trim(),
      start_date: leaveStartDate,
      end_date: leaveEndDate
    });
    setLeaveReason('');
  };

  // ==========================
  // 6. EXAMS & MARK CARDS STATE
  // ==========================
  const [selectedMarkCardExam, setSelectedMarkCardExam] = useState(null);

  const publishedExams = exams
    .filter(ex =>
      ex.madrasa_code === effectiveMadrasaCode &&
      ex.published !== false &&
      isSameClassAndDivision(ex.class_name, ex.division || student?.division, student?.class_name, student?.division)
    )
    .sort((a, b) => (b.date || b.created_at || '').localeCompare(a.date || a.created_at || ''));

  const getExamRankInfo = (exam) => {
    const maxMarks = Number(exam.max_marks) || 100;
    const entries = classmates
      .filter(cm => exam.marks?.[cm.id]?.obtained != null && exam.marks?.[cm.id]?.obtained !== '')
      .map(cm => ({
        id: cm.id,
        obtained: Number(exam.marks[cm.id].obtained) || 0
      }))
      .sort((a, b) => b.obtained - a.obtained);

    const myIndex = entries.findIndex(e => e.id === studentId);
    const totalPct = entries.reduce((sum, e) => sum + (maxMarks > 0 ? (e.obtained / maxMarks) * 100 : 0), 0);
    const classAvgPct = entries.length > 0 ? Math.round(totalPct / entries.length) : null;

    return {
      rank: myIndex >= 0 ? myIndex + 1 : null,
      totalStudents: entries.length,
      classAvgPct
    };
  };

  // ==========================
  // 7. CLASS DIARY & NOTICES
  // ==========================
  const myDiaryEntries = diaryEntries
    .filter(d =>
      d.madrasa_code === effectiveMadrasaCode &&
      isSameClassAndDivision(d.class_name, d.division || student?.division, student?.class_name, student?.division) &&
      (d.target_type !== 'students' || (Array.isArray(d.target_student_ids) && d.target_student_ids.includes(studentId)))
    )
    .sort((a, b) => (b.date || b.created_at || '').localeCompare(a.date || a.created_at || ''));

  const madrasaNotices = announcements
    .filter(an => !an.madrasa_code || an.madrasa_code === effectiveMadrasaCode)
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

  // ==========================
  // 8. LIVE LEADERBOARD & PERFORMANCE RANKING
  // ==========================
  const [rankingPeriod, setRankingPeriod] = useState('last_7_days'); // 'last_7_days' | 'this_month' | 'last_month'
  const [rankingType, setRankingType] = useState('overall'); // 'overall' | 'ibadah'

  // Live 7-day class Ibadah leaderboard for Home dashboard
  const homeRankings = computeClassRankings({
    students: classmates,
    ibadahRecords,
    attendance,
    homework,
    exams,
    madrasaCode: effectiveMadrasaCode,
    className: student?.class_name,
    division: student?.division,
    period: 'last_7_days'
  });

  // Period-filtered ranking for Ranking view
  const periodRankings = computeClassRankings({
    students: classmates,
    ibadahRecords,
    attendance,
    homework,
    exams,
    madrasaCode: effectiveMadrasaCode,
    className: student?.class_name,
    division: student?.division,
    period: rankingPeriod
  });

  const myIbadahRankEntry = homeRankings.ibadahLeaderboard.find(e => e.student.id === studentId);

  if (!student) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-6 shadow-md text-center max-w-sm">
          <AlertCircle className="w-10 h-10 text-amber-500 mx-auto mb-2" />
          <h3 className="font-bold text-slate-800">Student Profile Not Found</h3>
          <p className="text-xs text-slate-500 mt-1">
            This student record may have been removed or the link is invalid.
          </p>
          <div className="mt-4 flex gap-2 justify-center">
            <button
              onClick={handleSwitchAccount}
              className="px-4 py-2 rounded-xl bg-[#064E3B] text-white text-xs font-bold cursor-pointer"
            >
              Back to Join Page
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isBoy = (student.gender || '').toLowerCase() === 'boy';

  const allNavTabs = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'ibadah', label: 'Ibadah', icon: Award },
    { id: 'attendance', label: 'Attendance', icon: CheckCircle2 },
    { id: 'homework', label: 'Homework', icon: BookOpen, badge: pendingHwCount },
    { id: 'fees', label: 'Fees', icon: DollarSign, badge: studentPendingDues > 0 ? '!' : 0 },
    { id: 'exams', label: 'Exams', icon: Sparkles },
    { id: 'diary', label: 'Diary', icon: FileText },
    { id: 'leave', label: 'Leave', icon: Send },
    { id: 'ranking', label: 'Ranking', icon: Trophy }
  ];
  const portalVisibility = madrasa?.portal_modules || {};
  const navTabs = allNavTabs.filter(t => t.id === 'home' || portalVisibility[t.id] !== false);

  const secondaryMenuItems = [
    {
      id: 'attendance',
      label: 'Attendance',
      sub: `${attendancePercentage}% rate • ${presentDays}/${totalAttendanceDays}`,
      icon: CheckCircle2
    },
    {
      id: 'fees',
      label: 'Fees',
      sub: studentPendingDues > 0 ? `₹${studentPendingDues.toLocaleString('en-IN')} due` : 'All Paid',
      icon: DollarSign,
      badge: studentPendingDues > 0 ? 'Due' : null
    },
    {
      id: 'exams',
      label: 'Exams',
      sub: `${publishedExams.length} published`,
      icon: Sparkles
    },
    {
      id: 'diary',
      label: 'Diary',
      sub: `${myDiaryEntries.length} class notes`,
      icon: FileText
    },
    {
      id: 'ranking',
      label: 'Ranking',
      sub: myIbadahRankEntry ? `Rank #${myIbadahRankEntry.rank} in class` : 'Leaderboard',
      icon: Trophy
    }
  ].filter(item => portalVisibility[item.id] !== false);

  const bottomNavItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'ibadah', label: 'Ibadah', icon: Award },
    { id: 'homework', label: 'Homework', icon: BookOpen, badge: pendingHwCount > 0 ? pendingHwCount : 0 },
    { id: 'leave', label: 'Leave', icon: Send },
    { id: 'menu', label: 'Menu', icon: Menu }
  ];

  // Calendar grid helper
  const renderCalendarDays = () => {
    const { year, month } = calendarMonth;
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstDay; i++) {
      cells.push(<div key={`empty-${i}`} className="h-12 sm:h-14" />);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const ymd = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const rec = studentAttendance.find(a => a.date === ymd);
      const badge = rec ? ATTENDANCE_BADGE_MAP[rec.status] || ATTENDANCE_BADGE_MAP.Present : null;
      const isToday = ymd === todayStr;

      cells.push(
        <div
          key={ymd}
          title={rec ? `${ymd}: ${rec.status}${rec.arrival_time ? ` (${rec.arrival_time})` : ''}` : ymd}
          className={`h-12 sm:h-14 rounded-xl border p-1 flex flex-col items-center justify-between text-xs ${
            badge ? badge.bg : isToday ? 'bg-slate-50 border-emerald-400' : 'bg-white border-slate-100'
          }`}
        >
          <span className={`font-bold text-[11px] ${isToday ? 'underline' : ''}`}>{day}</span>
          {badge ? (
            <span className="text-[9px] font-black uppercase leading-none">
              {badge.short}{rec.arrival_time ? ` ${rec.arrival_time}` : ''}
            </span>
          ) : (
            <span className="text-[9px] text-slate-300">-</span>
          )}
        </div>
      );
    }
    return cells;
  };

  return (
    <div className="min-h-screen bg-[#F8FAF9] pb-24">
      {/* Hidden File Input for Avatar Upload */}
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePhotoFileChange}
      />

      {/* Sticky Student Portal Header */}
      <div className="sticky top-14 sm:top-16 z-30 shadow-lg">
        <div className="bg-gradient-to-r from-[#071326] via-[#042F24] to-[#064E3B] text-white px-4 sm:px-6 lg:px-8 py-3 border-b border-emerald-900/60">
          <div className="max-w-5xl mx-auto flex flex-col gap-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Left: Student Avatar (with face cropper upload) + Details */}
              <div className="flex items-center gap-3 min-w-0">
                <Avatar
                  src={student.photo_url}
                  name={student.name}
                  sizeClass="w-12 h-12 sm:w-14 sm:h-14"
                  textClass="text-lg sm:text-xl"
                  onEditClick={() => photoInputRef.current?.click()}
                  editLabel="Upload & Crop Student Photo"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-[#22C55E] text-[10px] font-bold uppercase tracking-wider border border-emerald-500/30">
                      Student Portal
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      isBoy ? 'bg-blue-600/30 text-blue-200' : 'bg-pink-600/30 text-pink-200'
                    }`}>
                      {student.gender} • Roll #{student.roll_number}
                    </span>
                  </div>
                  <h1 className="text-base sm:text-xl font-black text-white tracking-tight truncate leading-tight">
                    {student.name}
                  </h1>
                  <p className="text-[11px] text-slate-300 truncate">
                    {formatClassDivisionLabel(student.class_name, student.division)} • {madrasa?.name || madrasaCode} • Usthad: {teacher?.name || 'Class Usthad'}
                  </p>
                </div>
              </div>

              {/* Right: Multi-Child Switcher (when >1 student saved) + Switch Account */}
              <div className="flex items-center gap-2 flex-wrap sm:justify-end">
                {savedSiblingStudents.length > 1 && (
                  <div className="flex items-center gap-1 bg-white/10 border border-white/15 rounded-xl p-1">
                    <Users className="w-3.5 h-3.5 text-[#22C55E] ml-1.5" />
                    {savedSiblingStudents.map(sib => {
                      const active = sib.id === studentId;
                      return (
                        <button
                          key={sib.id}
                          type="button"
                          onClick={() => handleSwitchChild(sib)}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold transition flex items-center gap-1 cursor-pointer ${
                            active
                              ? 'bg-[#22C55E] text-[#071326]'
                              : 'text-white/85 hover:bg-white/10'
                          }`}
                        >
                          <span className="truncate max-w-[90px]">{sib.name.split(' ')[0]}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  onClick={handleSwitchAccount}
                  title="Switch Account"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition shadow-sm cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5 text-red-300" />
                  <span>Switch Account</span>
                </button>
              </div>
            </div>

            {/* Desktop Navigation Bar (lg+ screens; Mobile & Tablet use clean 5-item bottom bar) */}
            <div className="hidden lg:flex items-center gap-1 bg-black/20 p-1 rounded-xl border border-white/10">
              {navTabs.map(tab => {
                const Icon = tab.icon;
                const active = activeTab === tab.id && !showMenuDrawer;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-[#22C55E] text-[#071326] shadow-xs'
                        : 'text-emerald-100/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                    {tab.badge ? (
                      <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-black ${
                        active ? 'bg-[#071326] text-white' : 'bg-amber-400 text-slate-900'
                      }`}>
                        {tab.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setShowMenuDrawer(prev => !prev)}
                className={`py-1.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  showMenuDrawer
                    ? 'bg-[#22C55E] text-[#071326] shadow-xs'
                    : 'text-emerald-100/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Menu className="w-3.5 h-3.5 shrink-0" />
                <span>Menu</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-5xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 space-y-5">

        {/* =============================
            TAB 1: HOME DASHBOARD
            ============================= */}
        {activeTab === 'home' && (
          <div className="space-y-5">
            {/* Live Scrolling Class Ibadah Leaderboard */}
            <div className="bg-white rounded-3xl p-4 sm:p-5 border border-[#E2ECE6] shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <div className="flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-amber-500" />
                    <h2 className="font-black text-slate-900 text-sm sm:text-base">
                      Live Class Ibadah Leaderboard (Last 7 Days)
                    </h2>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    {formatClassDivisionLabel(student.class_name, student.division)} • Updated live from Firestore
                  </p>
                </div>
                <button
                  onClick={() => setActiveTab('ranking')}
                  className="text-xs font-bold text-[#064E3B] hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  <span>Full Rankings</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {homeRankings.ibadahLeaderboard.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  No students enrolled in this class yet.
                </p>
              ) : (
                <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
                  {homeRankings.ibadahLeaderboard.map((entry) => {
                    const isMe = entry.student.id === studentId;
                    return (
                      <div
                        key={entry.student.id}
                        className={`snap-start shrink-0 w-60 p-3.5 rounded-2xl border transition ${
                          isMe
                            ? 'bg-gradient-to-br from-[#064E3B] to-[#042F24] text-white border-emerald-600 shadow-md'
                            : 'bg-[#F2F8F4] text-slate-900 border-[#E2ECE6]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <Avatar
                              src={entry.student.photo_url}
                              name={entry.student.name}
                              sizeClass="w-9 h-9"
                              textClass="text-xs"
                              bgClass={isMe ? 'bg-[#22C55E] text-[#071326]' : 'bg-[#064E3B] text-[#22C55E]'}
                            />
                            <div className="min-w-0">
                              <div className="font-extrabold text-xs truncate">
                                {entry.student.name} {isMe ? '(You)' : ''}
                              </div>
                              <div className={`text-[10px] ${isMe ? 'text-emerald-200' : 'text-slate-500'}`}>
                                Roll #{entry.student.roll_number}
                              </div>
                            </div>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-black shrink-0 ${
                            entry.rank === 1
                              ? 'bg-amber-400 text-slate-950'
                              : isMe
                                ? 'bg-white/20 text-white'
                                : 'bg-white text-[#064E3B] border border-emerald-200'
                          }`}>
                            #{entry.rank}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
                          <div className={`p-1.5 rounded-xl ${isMe ? 'bg-white/10' : 'bg-white'}`}>
                            <div className={isMe ? 'text-emerald-200' : 'text-slate-400'}>Score</div>
                            <div className="font-black text-xs">{entry.ibadahScore}</div>
                          </div>
                          <div className={`p-1.5 rounded-xl ${isMe ? 'bg-white/10' : 'bg-white'}`}>
                            <div className={isMe ? 'text-emerald-200' : 'text-slate-400'}>Prayers</div>
                            <div className="font-black text-xs">{entry.prayersCount}</div>
                          </div>
                          <div className={`p-1.5 rounded-xl ${isMe ? 'bg-white/10' : 'bg-white'}`}>
                            <div className={isMe ? 'text-emerald-200' : 'text-slate-400'}>Quran</div>
                            <div className="font-black text-xs">{entry.quranPages}p</div>
                          </div>
                          <div className={`p-1.5 rounded-xl ${isMe ? 'bg-white/10' : 'bg-white'}`}>
                            <div className={isMe ? 'text-emerald-200' : 'text-slate-400'}>Streak</div>
                            <div className="font-black text-xs">{entry.streak}d</div>
                          </div>
                          <div className={`p-1.5 rounded-xl ${isMe ? 'bg-white/10' : 'bg-white'}`}>
                            <div className={isMe ? 'text-emerald-200' : 'text-slate-400'}>Consist.</div>
                            <div className="font-black text-xs">{entry.consistency}%</div>
                          </div>
                          <div className={`p-1.5 rounded-xl ${isMe ? 'bg-white/10' : 'bg-white'}`}>
                            <div className={isMe ? 'text-emerald-200' : 'text-slate-400'}>Swalath</div>
                            <div className="font-black text-xs">{entry.swalathCount}</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 4 Real-Time Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div
                onClick={() => setActiveTab('attendance')}
                className="bg-white rounded-2xl p-4 border border-[#E2ECE6] shadow-2xs hover:border-emerald-300 transition cursor-pointer"
              >
                <div className="text-[11px] font-bold text-slate-500 uppercase">Attendance</div>
                <div className="text-2xl font-black text-[#064E3B] mt-1">{attendancePercentage}%</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {presentDays} / {totalAttendanceDays} sessions
                </div>
              </div>

              <div
                onClick={() => setActiveTab('ibadah')}
                className="bg-white rounded-2xl p-4 border border-[#E2ECE6] shadow-2xs hover:border-emerald-300 transition cursor-pointer"
              >
                <div className="text-[11px] font-bold text-slate-500 uppercase">Today Ibadah</div>
                <div className="text-2xl font-black text-[#064E3B] mt-1">
                  {draftMetrics.score} <span className="text-xs font-bold text-slate-400">pts</span>
                </div>
                <div className="text-[11px] text-orange-600 font-bold mt-0.5 flex items-center gap-1">
                  <Flame className="w-3 h-3" />
                  <span>{myStreak} day streak {myIbadahRankEntry ? `• Rank #${myIbadahRankEntry.rank}` : ''}</span>
                </div>
              </div>

              <div
                onClick={() => setActiveTab('homework')}
                className="bg-white rounded-2xl p-4 border border-[#E2ECE6] shadow-2xs hover:border-emerald-300 transition cursor-pointer"
              >
                <div className="text-[11px] font-bold text-slate-500 uppercase">Homework</div>
                <div className="text-2xl font-black text-[#064E3B] mt-1">
                  {checkedHwCount} / {classHomework.length}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {pendingHwCount} pending tasks
                </div>
              </div>

              <div
                onClick={() => setActiveTab('fees')}
                className="bg-white rounded-2xl p-4 border border-[#E2ECE6] shadow-2xs hover:border-emerald-300 transition cursor-pointer"
              >
                <div className="text-[11px] font-bold text-slate-500 uppercase">Pending Fees</div>
                <div className={`text-2xl font-black mt-1 ${studentPendingDues > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                  ₹ {studentPendingDues.toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {studentPendingDues > 0 ? `${studentFees.filter(f => getFeeStatus(f) !== 'Paid').length} due item(s)` : 'All Paid ✓'}
                </div>
              </div>
            </div>

            {/* Quick Access Grid */}
            <div className="bg-white rounded-3xl p-5 border border-[#E2ECE6] shadow-sm">
              <h3 className="font-extrabold text-slate-900 text-sm mb-3">Quick Access</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                {[
                  { id: 'attendance', label: 'Attendance', sub: `${attendancePercentage}% rate`, icon: Calendar },
                  { id: 'ibadah', label: 'Daily Ibadah', sub: 'Log & Save today', icon: Award },
                  { id: 'homework', label: 'Homework', sub: `${classHomework.length} tasks`, icon: BookOpen },
                  { id: 'fees', label: 'Fees & Receipts', sub: studentPendingDues > 0 ? `₹${studentPendingDues} due` : 'All Paid', icon: DollarSign },
                  { id: 'exams', label: 'Exam Results', sub: `${publishedExams.length} published`, icon: Sparkles },
                  { id: 'diary', label: 'Class Diary', sub: `${myDiaryEntries.length} notes`, icon: FileText },
                  { id: 'leave', label: 'Apply Leave', sub: `${myLeaves.length} requests`, icon: Send },
                  { id: 'ranking', label: 'Performance', sub: 'Class Ranking', icon: Trophy }
                ].map(item => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setActiveTab(item.id)}
                      className="p-3.5 rounded-2xl bg-[#F2F8F4] hover:bg-emerald-100/60 border border-[#E2ECE6] text-left transition flex items-center gap-3 cursor-pointer"
                    >
                      <div className="w-9 h-9 rounded-xl bg-white border border-emerald-200 flex items-center justify-center text-[#064E3B] shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">{item.label}</div>
                        <div className="text-[10.5px] text-slate-500 truncate">{item.sub}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* =============================
            TAB 2: DAILY IBADAH TRACKER & SAVE
            ============================= */}
        {activeTab === 'ibadah' && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900">Daily Ibadah Tracker</h2>
                <p className="text-xs text-slate-500">
                  Mark your 5 daily prayers, Quran pages, Swalath, and Islamic reading, then tap Save.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={ibadahDate}
                  max={todayStr}
                  onChange={(e) => setIbadahDate(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-mono font-bold bg-white"
                />
                <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#064E3B] text-xs font-black">
                  {draftMetrics.score} Pts
                </div>
              </div>
            </div>

            {/* 5 Daily Prayers with Statuses */}
            <div className="space-y-2.5">
              {PRAYER_KEYS.map(prayerKey => {
                const currentStatus = ibadahDraft[prayerKey];
                return (
                  <div
                    key={prayerKey}
                    className="p-3 sm:p-3.5 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center justify-between sm:justify-start gap-2">
                      <span className="font-extrabold text-slate-900 text-sm w-20">
                        {PRAYER_LABELS[prayerKey]}
                      </span>
                      <span className="text-[11px] font-bold text-emerald-800 bg-white px-2 py-0.5 rounded-lg border border-emerald-200">
                        {PRAYER_STATUS_OPTIONS.find(o => o.value === currentStatus)?.points || 0} pts
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {PRAYER_STATUS_OPTIONS.map(opt => {
                        const selected = currentStatus === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setIbadahDraft(prev => ({ ...prev, [prayerKey]: opt.value }))}
                            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
                              selected
                                ? opt.badgeClass + ' shadow-xs'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Quran Pages, Swalath Count, Book Reading Count */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-emerald-950">Quran Pages</span>
                  <span className="text-[10px] font-bold text-emerald-700">+2 pts / page</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIbadahDraft(p => ({ ...p, quran_pages: Math.max(0, Number(p.quran_pages) - 1) }))}
                    className="w-8 h-8 rounded-lg bg-white border border-emerald-200 font-bold cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="0"
                    value={ibadahDraft.quran_pages}
                    onChange={(e) => setIbadahDraft(p => ({ ...p, quran_pages: Math.max(0, Number(e.target.value) || 0) }))}
                    className="w-full text-center py-1.5 rounded-lg border border-emerald-200 bg-white font-mono font-black text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setIbadahDraft(p => ({ ...p, quran_pages: Number(p.quran_pages) + 1 }))}
                    className="w-8 h-8 rounded-lg bg-[#064E3B] text-white font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-emerald-950">Swalath Count</span>
                  <span className="text-[10px] font-bold text-emerald-700">+1 pt / 10</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIbadahDraft(p => ({ ...p, swalath_count: Math.max(0, Number(p.swalath_count) - 10) }))}
                    className="px-2 h-8 rounded-lg bg-white border border-emerald-200 font-bold text-xs cursor-pointer"
                  >
                    -10
                  </button>
                  <input
                    type="number"
                    min="0"
                    value={ibadahDraft.swalath_count}
                    onChange={(e) => setIbadahDraft(p => ({ ...p, swalath_count: Math.max(0, Number(e.target.value) || 0) }))}
                    className="w-full text-center py-1.5 rounded-lg border border-emerald-200 bg-white font-mono font-black text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setIbadahDraft(p => ({ ...p, swalath_count: Number(p.swalath_count) + 10 }))}
                    className="px-2 h-8 rounded-lg bg-[#064E3B] text-white font-bold text-xs cursor-pointer"
                  >
                    +10
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-emerald-950">Islamic Book Reading</span>
                  <span className="text-[10px] font-bold text-emerald-700">+4 pts / count</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIbadahDraft(p => ({ ...p, book_reading_count: Math.max(0, Number(p.book_reading_count) - 1) }))}
                    className="w-8 h-8 rounded-lg bg-white border border-emerald-200 font-bold cursor-pointer"
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="0"
                    value={ibadahDraft.book_reading_count}
                    onChange={(e) => setIbadahDraft(p => ({ ...p, book_reading_count: Math.max(0, Number(e.target.value) || 0) }))}
                    className="w-full text-center py-1.5 rounded-lg border border-emerald-200 bg-white font-mono font-black text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setIbadahDraft(p => ({ ...p, book_reading_count: Number(p.book_reading_count) + 1 }))}
                    className="w-8 h-8 rounded-lg bg-[#064E3B] text-white font-bold cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Save Button */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-100">
              <div className="text-xs text-slate-600">
                Completed Prayers: <strong className="text-slate-900">{draftMetrics.prayersCount} / 5</strong> •
                Completion: <strong className="text-[#064E3B]">{draftMetrics.completionRate}%</strong>
              </div>
              <button
                type="button"
                disabled={savingIbadah}
                onClick={handleSaveIbadah}
                className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-[#064E3B] hover:bg-[#042F24] text-white font-extrabold text-xs shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4 text-[#22C55E]" />
                <span>{savingIbadah ? 'Saving...' : 'Save Ibadah Entry'}</span>
              </button>
            </div>
          </div>
        )}

        {/* =============================
            TAB 3: ATTENDANCE CALENDAR & HISTORY
            ============================= */}
        {activeTab === 'attendance' && (
          <div className="space-y-5">
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-black text-slate-900">Attendance Calendar</h2>
                  <p className="text-xs text-slate-500">
                    Present/Late: {presentDays} • Absent: {absentDays} • Rate: {attendancePercentage}%
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCalendarMonth(m => {
                      const d = new Date(m.year, m.month - 1, 1);
                      return { year: d.getFullYear(), month: d.getMonth() };
                    })}
                    className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-extrabold text-slate-900 min-w-[120px] text-center">
                    {new Date(calendarMonth.year, calendarMonth.month).toLocaleString('en-US', { month: 'long', year: 'numeric' })}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCalendarMonth(m => {
                      const d = new Date(m.year, m.month + 1, 1);
                      return { year: d.getFullYear(), month: d.getMonth() };
                    })}
                    className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Weekday Headers */}
              <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold text-slate-400 uppercase">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                  <div key={d}>{d}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {renderCalendarDays()}
              </div>

              {/* Legend */}
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 text-[10.5px]">
                {Object.entries(ATTENDANCE_BADGE_MAP).map(([status, cfg]) => (
                  <span key={status} className={`px-2 py-0.5 rounded-full border font-bold ${cfg.bg}`}>
                    {cfg.short} = {status}
                  </span>
                ))}
              </div>
            </div>

            {/* History List */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-3">
              <h3 className="font-extrabold text-slate-900 text-sm">Recorded Attendance History</h3>
              {studentAttendance.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">No attendance entries recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {studentAttendance.map(rec => {
                    const badge = ATTENDANCE_BADGE_MAP[rec.status] || ATTENDANCE_BADGE_MAP.Present;
                    return (
                      <div key={rec.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-mono font-bold text-slate-800">{rec.date}</div>
                          {rec.arrival_time && (
                            <div className="text-[11px] text-amber-700 font-semibold">Arrival Time: {rec.arrival_time}</div>
                          )}
                          {rec.note && <div className="text-[11px] text-slate-500">{rec.note}</div>}
                        </div>
                        <span className={`px-2.5 py-1 rounded-full border font-bold text-[11px] ${badge.bg}`}>
                          {rec.status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* =============================
            TAB 4: HOMEWORK TRACKER
            ============================= */}
        {activeTab === 'homework' && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900">Homework Tracker</h2>
                <p className="text-xs text-slate-500">Filter and search your class assignments.</p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search subject or title..."
                  value={hwSearch}
                  onChange={(e) => setHwSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs outline-none focus:ring-2 focus:ring-[#10B981]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {['All', 'Pending', 'Submitted', 'Checked'].map(f => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setHwFilter(f)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    hwFilter === f
                      ? 'bg-[#064E3B] text-white border-[#064E3B]'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {filteredHomework.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No homework matches your filter.</p>
            ) : (
              <div className="space-y-3">
                {filteredHomework.map(hw => {
                  const status = getHwStatusForMe(hw);
                  const subRec = hw.submissions?.[studentId];
                  return (
                    <div key={hw.id} className="p-4 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#064E3B] text-[10px] font-bold">
                            {hw.subject || 'Subject'}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">Due: {hw.due_date || '-'}</span>
                        </div>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                          status === 'Checked'
                            ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                            : status === 'Submitted'
                              ? 'bg-blue-100 text-blue-900 border-blue-200'
                              : 'bg-amber-100 text-amber-900 border-amber-200'
                        }`}>
                          {status === 'Not Submitted' ? 'Pending' : status}
                        </span>
                      </div>

                      <h4 className="font-extrabold text-slate-900 text-sm">{hw.title}</h4>
                      {hw.description && <p className="text-xs text-slate-600">{hw.description}</p>}
                      {subRec?.remark && (
                        <p className="text-[11px] text-emerald-800 bg-white px-2.5 py-1.5 rounded-lg border border-emerald-100">
                          Usthad Remark: {subRec.remark}
                        </p>
                      )}

                      {status === 'Not Submitted' && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => updateHomeworkEvaluation(hw.id, studentId, { status: 'Submitted', submitted_by: 'Parent/Student' })}
                            className="px-3 py-1.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-[11px] cursor-pointer"
                          >
                            Mark as Submitted
                          </button>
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
            TAB 5: FEES & RECEIPTS VIEW
            ============================= */}
        {activeTab === 'fees' && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-black text-slate-900">Fees & Receipts</h2>
              <p className="text-xs text-slate-500">
                Real-time fee installments for {formatClassDivisionLabel(student.class_name, student.division)}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="text-[10px] font-bold text-slate-500 uppercase">Total Fees</div>
                <div className="text-base sm:text-xl font-black text-slate-900 mt-0.5">
                  ₹ {studentTotalDemand.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                <div className="text-[10px] font-bold text-emerald-800 uppercase">Total Paid</div>
                <div className="text-base sm:text-xl font-black text-[#064E3B] mt-0.5">
                  ₹ {studentTotalPaid.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
                <div className="text-[10px] font-bold text-amber-800 uppercase">Total Due</div>
                <div className="text-base sm:text-xl font-black text-amber-800 mt-0.5">
                  ₹ {studentPendingDues.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            {studentFees.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No fee installments assigned yet.</p>
            ) : (
              <div className="space-y-3">
                {studentFees.map(fee => {
                  const status = getFeeStatus(fee);
                  const payment = fee.payments?.[studentId];
                  return (
                    <div key={fee.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="font-extrabold text-slate-900 text-sm">{fee.title}</div>
                        <div className="text-sm font-black text-[#064E3B] mt-0.5">
                          ₹ {Number(fee.amount).toLocaleString('en-IN')}
                        </div>
                        {fee.description && <p className="text-xs text-slate-500 mt-0.5">{fee.description}</p>}
                        <div className="text-[11px] text-slate-400 font-mono mt-1">
                          Due: {fee.due_date || 'Term'}
                          {status === 'Paid' && payment?.paid_at ? ` • Paid on ${payment.paid_at}` : ''}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {status === 'Paid' && (
                          <>
                            <span className="px-2.5 py-1 rounded-xl bg-emerald-100 text-[#064E3B] text-xs font-black border border-emerald-300 flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" />
                              <span>Paid</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setReceiptFee({ fee, payment })}
                              className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-bold text-xs flex items-center gap-1 cursor-pointer"
                            >
                              <Receipt className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Receipt</span>
                            </button>
                          </>
                        )}
                        {status === 'Overdue' && (
                          <span className="px-2.5 py-1 rounded-xl bg-red-100 text-red-800 text-xs font-black border border-red-200">
                            Overdue
                          </span>
                        )}
                        {status === 'Pending' && (
                          <span className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-900 text-xs font-black border border-amber-200">
                            Pending
                          </span>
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
            TAB 6: EXAM RESULTS & MARK CARDS
            ============================= */}
        {activeTab === 'exams' && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-4">
            <div>
              <h2 className="text-lg font-black text-slate-900">Exam Results & Mark Cards</h2>
              <p className="text-xs text-slate-500">Published Class Tests & Exams with printable Mark Cards.</p>
            </div>

            {publishedExams.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No published exam or class test results yet.</p>
            ) : (
              <div className="space-y-3">
                {publishedExams.map(ex => {
                  const myMark = ex.marks?.[studentId];
                  const maxMarks = Number(ex.max_marks) || 100;
                  const obtained = myMark?.obtained != null && myMark?.obtained !== '' ? Number(myMark.obtained) : null;
                  const pct = obtained !== null && maxMarks > 0 ? Math.round((obtained / maxMarks) * 100) : null;
                  const grade = myMark?.grade || (pct !== null ? computeLetterGrade(pct) : '-');
                  const rankInfo = getExamRankInfo(ex);

                  return (
                    <div key={ex.id} className="p-4 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded-full bg-[#064E3B] text-white text-[10px] font-bold uppercase">
                              {ex.type === 'class_test' ? 'Class Test' : 'Exam'}
                            </span>
                            {ex.date && <span className="text-[11px] font-mono text-slate-500">{ex.date}</span>}
                          </div>
                          <h4 className="font-black text-slate-900 text-sm mt-1">{ex.title}</h4>
                          {(ex.subject || ex.chapter) && (
                            <p className="text-xs text-slate-600">{ex.subject} {ex.chapter ? `• ${ex.chapter}` : ''}</p>
                          )}
                        </div>

                        {obtained !== null ? (
                          <div className="flex items-center gap-2">
                            <div className="px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-center">
                              <div className="text-[10px] text-slate-400 font-bold">SCORE</div>
                              <div className="font-black text-sm text-[#064E3B]">{obtained} / {maxMarks} ({pct}%)</div>
                            </div>
                            <div className="px-3 py-1.5 rounded-xl bg-emerald-100 border border-emerald-300 text-center">
                              <div className="text-[10px] text-emerald-800 font-bold">GRADE</div>
                              <div className="font-black text-sm text-emerald-950">{grade}</div>
                            </div>
                            {rankInfo.rank && (
                              <div className="px-3 py-1.5 rounded-xl bg-amber-100 border border-amber-300 text-center">
                                <div className="text-[10px] text-amber-800 font-bold">RANK</div>
                                <div className="font-black text-sm text-amber-950">#{rankInfo.rank}</div>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-500 font-semibold">Marks not entered yet</span>
                        )}
                      </div>

                      {obtained !== null && (
                        <div className="flex items-center justify-between pt-2 border-t border-emerald-200/60">
                          <span className="text-[11px] text-slate-600">
                            Class Avg: <strong>{rankInfo.classAvgPct != null ? `${rankInfo.classAvgPct}%` : '-'}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedMarkCardExam(ex)}
                            className="px-3.5 py-1.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5 text-[#22C55E]" />
                            <span>View / Download Mark Card</span>
                          </button>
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
            TAB 7: CLASS DIARY & NOTICES
            ============================= */}
        {activeTab === 'diary' && (
          <div className="space-y-5">
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-4">
              <div>
                <h2 className="text-lg font-black text-slate-900">Class Diary Notes</h2>
                <p className="text-xs text-slate-500">Notes sent by {teacher?.name || 'Class Usthad'}</p>
              </div>

              {myDiaryEntries.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No class diary notes posted yet.</p>
              ) : (
                <div className="space-y-3">
                  {myDiaryEntries.map(d => (
                    <div key={d.id} className="p-4 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-slate-900 text-sm">{d.title}</span>
                        <div className="flex items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            d.target_type === 'students' ? 'bg-blue-100 text-blue-800' : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {d.target_type === 'students' ? 'Personal Note' : 'Class Diary'}
                          </span>
                          <span className="text-[10.5px] font-mono text-slate-500">{d.date}</span>
                        </div>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">{d.message}</p>
                      <div className="text-[10.5px] text-slate-500">From: {d.teacher_name || 'Class Usthad'}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-3">
              <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <Bell className="w-4 h-4 text-emerald-600" />
                <span>Madrasa Notices</span>
              </h3>
              {madrasaNotices.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">No madrasa notices posted.</p>
              ) : (
                <div className="space-y-2.5">
                  {madrasaNotices.map(an => (
                    <div key={an.id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                      <div className="font-bold text-slate-900 text-xs">{an.title}</div>
                      <p className="text-xs text-slate-600 mt-1">{an.message || an.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* =============================
            TAB 8: LEAVE REQUEST & STATUS
            ============================= */}
        {activeTab === 'leave' && (
          <div className="space-y-5">
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
              <h2 className="text-lg font-black text-slate-900 mb-1">Apply for Leave</h2>
              <p className="text-xs text-slate-500 mb-4">Submit a leave application directly to your Class Usthad.</p>

              <form onSubmit={handleSubmitLeave} className="space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">From Date *</label>
                    <input
                      type="date"
                      required
                      value={leaveStartDate}
                      onChange={(e) => setLeaveStartDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">To Date *</label>
                    <input
                      type="date"
                      required
                      value={leaveEndDate}
                      onChange={(e) => setLeaveEndDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Reason for Leave *</label>
                  <textarea
                    rows={3}
                    required
                    placeholder="e.g. Fever / family function..."
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none focus:ring-2 focus:ring-[#10B981]"
                  />
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-sm cursor-pointer"
                >
                  Send Leave Request
                </button>
              </form>
            </div>

            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-3">
              <h3 className="font-extrabold text-slate-900 text-sm">Leave Request History</h3>
              {myLeaves.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">No leave requests submitted yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {myLeaves.map(lr => (
                    <div key={lr.id} className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-xs text-slate-800">
                          {lr.start_date} {lr.end_date && lr.end_date !== lr.start_date ? `→ ${lr.end_date}` : ''}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                          lr.status === 'Approved'
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : lr.status === 'Rejected'
                              ? 'bg-red-100 text-red-700 border-red-200'
                              : 'bg-amber-100 text-amber-800 border-amber-200'
                        }`}>
                          {lr.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700">{lr.reason}</p>
                      {lr.teacher_remark && (
                        <div className="text-[11px] text-emerald-900 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                          Usthad Remark: {lr.teacher_remark}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* =============================
            TAB 9: BEST PERFORMANCE RANKING
            ============================= */}
        {activeTab === 'ranking' && (
          <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-black text-slate-900">Class Performance Ranking</h2>
                <p className="text-xs text-slate-500">
                  {formatClassDivisionLabel(student.class_name, student.division)} ({periodRankings.startDate} to {periodRankings.endDate})
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'last_7_days', label: 'Last 7 Days' },
                  { id: 'this_month', label: 'This Month' },
                  { id: 'last_month', label: 'Last Month' }
                ].map(p => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setRankingPeriod(p.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      rankingPeriod === p.id
                        ? 'bg-[#064E3B] text-white border-[#064E3B]'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRankingType('overall')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  rankingType === 'overall'
                    ? 'bg-[#10B981] text-white border-[#10B981]'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Overall Ranking
              </button>
              <button
                type="button"
                onClick={() => setRankingType('ibadah')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  rankingType === 'ibadah'
                    ? 'bg-[#10B981] text-white border-[#10B981]'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                Ibadah Ranking
              </button>
            </div>

            <div className="space-y-2.5">
              {(rankingType === 'overall' ? periodRankings.overallLeaderboard : periodRankings.ibadahLeaderboard).map(entry => {
                const isMe = entry.student.id === studentId;
                return (
                  <div
                    key={entry.student.id}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                      isMe ? 'bg-emerald-50 border-[#10B981] ring-1 ring-[#10B981]' : 'bg-slate-50/70 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className={`w-8 h-8 rounded-xl font-black text-xs flex items-center justify-center shrink-0 ${
                        entry.rank === 1 ? 'bg-amber-400 text-slate-950' : 'bg-[#064E3B] text-white'
                      }`}>
                        #{entry.rank}
                      </span>
                      <Avatar
                        src={entry.student.photo_url}
                        name={entry.student.name}
                        sizeClass="w-10 h-10"
                        textClass="text-sm"
                        bgClass="bg-emerald-100 text-[#064E3B]"
                      />
                      <div className="min-w-0">
                        <div className="font-extrabold text-slate-900 text-sm truncate">
                          {entry.student.name} {isMe ? '(You)' : ''}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {rankingType === 'overall'
                            ? `Att: ${entry.attendancePct}% • HW: ${entry.homeworkPct}% • Exam: ${entry.examPct}% • Ibadah: ${entry.ibadahScore}pts`
                            : `Prayers: ${entry.prayersCount} • Quran: ${entry.quranPages}p • Swalath: ${entry.swalathCount} • Streak: ${entry.streak}d`}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-black text-base text-[#064E3B]">
                        {rankingType === 'overall' ? `${entry.overallScore}%` : `${entry.ibadahScore} pts`}
                      </div>
                      <div className="text-[10px] text-slate-500 font-semibold">
                        {entry.consistency}% consistency
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Receipt Preview Modal for Paid Fees */}
      {receiptFee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-emerald-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
                <Receipt className="w-4 h-4 text-emerald-600" />
                <span>Fee Payment Receipt</span>
              </h3>
              <button onClick={() => setReceiptFee(null)} className="text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 rounded-2xl bg-[#F2F8F4] border border-emerald-200 space-y-2 text-xs">
              <div>Madrasa: <strong>{madrasa?.name || madrasaCode}</strong></div>
              <div>Student: <strong>{student.name}</strong> (Roll #{student.roll_number})</div>
              <div>Fee Item: <strong>{receiptFee.fee.title}</strong></div>
              <div>Amount Paid: <strong className="text-[#064E3B] text-sm">₹ {Number(receiptFee.fee.amount).toLocaleString('en-IN')}</strong></div>
              <div>Paid Date: <strong>{receiptFee.payment?.paid_at || 'Recorded'}</strong></div>
              <div>Marked By: <strong>{receiptFee.payment?.marked_by || 'Madrasa Office'}</strong></div>
              <div className="pt-1 text-emerald-700 font-black">Status: PAID ✓</div>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-2.5 rounded-xl bg-[#064E3B] text-white font-bold text-xs cursor-pointer"
            >
              Print Receipt
            </button>
          </div>
        </div>
      )}

      {/* Interactive 1:1 Face Cropper Modal */}
      <ImageCropperModal
        isOpen={showCropper}
        imageFile={cropFile}
        title="Crop Student Profile Photo"
        onClose={() => {
          setShowCropper(false);
          setCropFile(null);
        }}
        onSave={async (dataUrl) => {
          await updateStudentPhoto(student.id, dataUrl);
        }}
      />

      {/* Printable / Downloadable Student Mark Card Modal */}
      <MarkCardModal
        isOpen={!!selectedMarkCardExam}
        onClose={() => setSelectedMarkCardExam(null)}
        madrasaName={madrasa?.name || madrasaCode}
        madrasaCode={madrasaCode}
        student={student}
        exam={selectedMarkCardExam}
        rankInfo={selectedMarkCardExam ? getExamRankInfo(selectedMarkCardExam) : null}
      />

      {/* Menu Drawer Overlay (Remaining Sections + Student Profile & Session Options) */}
      {showMenuDrawer && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 md:p-4"
          onClick={() => setShowMenuDrawer(false)}
        >
          <div
            role="dialog"
            aria-label="Student Portal Menu"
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
                  <h3 className="font-black text-slate-900 text-sm sm:text-base">Student Menu</h3>
                  <p className="text-[11px] text-slate-500">More sections, profile & account options</p>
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
              {/* More Sections Grid */}
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                  Academic & Portal Sections
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {secondaryMenuItems.map(item => {
                    const Icon = item.icon;
                    const isCurrent = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveTab(item.id)}
                        className={`p-3.5 rounded-2xl border text-left transition flex items-center justify-between gap-2.5 cursor-pointer ${
                          isCurrent
                            ? 'bg-emerald-50 border-[#10B981] ring-1 ring-[#10B981]'
                            : 'bg-[#F8FAF9] hover:bg-emerald-50/70 border-[#E2ECE6]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                            isCurrent
                              ? 'bg-[#064E3B] text-[#22C55E] border-[#064E3B]'
                              : 'bg-white text-[#064E3B] border-emerald-200'
                          }`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="font-extrabold text-slate-900 text-xs sm:text-sm flex items-center gap-1.5">
                              <span>{item.label}</span>
                              {item.badge && (
                                <span className="px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-black">
                                  {item.badge}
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

              {/* Student Profile & Session Options */}
              <div className="p-4 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Student Profile & Session
                </div>

                <div className="flex items-center justify-between gap-3 bg-white p-3 rounded-xl border border-emerald-100">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      src={student.photo_url}
                      name={student.name}
                      sizeClass="w-10 h-10"
                      textClass="text-sm"
                    />
                    <div className="min-w-0">
                      <div className="font-extrabold text-slate-900 text-xs sm:text-sm truncate">{student.name}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {formatClassDivisionLabel(student.class_name, student.division)} • Roll #{student.roll_number}
                      </div>
                      <div className="text-[10.5px] text-slate-400 truncate">
                        Parent: {student.parent_name || 'N/A'} • {student.phone || 'N/A'}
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

                {savedSiblingStudents.length > 1 && (
                  <div className="space-y-1.5">
                    <div className="text-[10.5px] font-bold text-slate-500 uppercase">Switch Saved Student</div>
                    <div className="flex flex-wrap gap-1.5">
                      {savedSiblingStudents.map(sib => (
                        <button
                          key={sib.id}
                          type="button"
                          onClick={() => {
                            setShowMenuDrawer(false);
                            handleSwitchChild(sib);
                          }}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                            sib.id === studentId
                              ? 'bg-[#064E3B] text-white border-[#064E3B]'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'
                          }`}
                        >
                          {sib.name} (Roll #{sib.roll_number})
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveTab('home')}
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

      {/* Fixed 5-Item Bottom Navigation Bar (Mobile & Tablet — Zero Horizontal Scroll) */}
      <nav
        aria-label="Student Bottom Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2ECE6] shadow-2xl"
      >
        <div className="max-w-xl mx-auto px-1.5 py-1.5 grid grid-cols-5 items-center">
          {bottomNavItems.map(item => {
            const Icon = item.icon;
            const isMenuSecondaryActive =
              item.id === 'menu' &&
              (showMenuDrawer || secondaryMenuItems.some(sec => sec.id === activeTab));
            const active = item.id === 'menu' ? isMenuSecondaryActive : (!showMenuDrawer && activeTab === item.id);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'menu') {
                    setShowMenuDrawer(prev => !prev);
                  } else {
                    setActiveTab(item.id);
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
                      {item.badge}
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
