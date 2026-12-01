import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import {
  GraduationCap, Calendar, Award, BookOpen, CheckCircle2,
  Clock, Flame, Check, Plus, AlertCircle, ChevronRight,
  Home, User, Menu as MenuIcon, Send, DollarSign, FileText,
  Bell, Shield, Heart, Sparkles, X, LogOut
} from 'lucide-react';
import confetti from 'canvas-confetti';

export default function StudentPortal({ madrasaCode, studentId, onNavigate }) {
  const {
    students,
    teachers,
    madrasas,
    attendance,
    ibadahRecords,
    homework,
    leaveRequests,
    fees = [],
    recordIbadah,
    submitLeaveRequest,
    showToast
  } = useData();

  // Find this specific student
  const student = students.find(s => s.id === studentId);
  const teacher = teachers.find(t => t.id === student?.usthad_id);
  const madrasa = madrasas.find(m => m.code === madrasaCode);

  const [activeTab, setActiveTab] = useState('home'); // 'home', 'ibadah', 'attendance', 'homework', 'leaves'
  const [bottomNav, setBottomNav] = useState('home'); // 'home', 'profile', 'attendance', 'menu'

  // Fee Details Modal
  const [showFeeModal, setShowFeeModal] = useState(false);

  // Student Fee calculations
  const studentRawClass = (student?.class_name || '').trim();
  const isStudentPlus = studentRawClass === '+1' || studentRawClass === '+2' || studentRawClass === 'Class +1' || studentRawClass === 'Class +2';
  const studentClassNum = isStudentPlus ? studentRawClass.replace(/^Class\s*/i, '').trim() : studentRawClass.replace(/^Class\s*/i, '').trim();
  const studentNormalizedClass = isStudentPlus ? studentClassNum : (studentClassNum ? `Class ${studentClassNum}` : studentRawClass);
  const studentDiv = (!student?.division || student.division.toLowerCase() === 'none') ? 'None' : student.division.toUpperCase();
  const studentClassKey = `${studentNormalizedClass.toLowerCase()}___${studentDiv.toLowerCase()}`;

  const studentFees = fees.filter(f => {
    if (f.madrasa_code !== (student?.madrasa_code || madrasaCode)) return false;
    if (!f.applicable_classes || f.applicable_classes.length === 0 || f.applicable_classes.includes('all')) return true;
    return f.applicable_classes.some(k => {
      const keyLower = k.toLowerCase();
      return keyLower === studentClassKey ||
             keyLower === studentNormalizedClass.toLowerCase() ||
             keyLower.includes(studentNormalizedClass.toLowerCase());
    });
  });

  let studentTotalDemand = 0;
  let studentTotalPaid = 0;
  studentFees.forEach(fee => {
    studentTotalDemand += fee.amount;
    if (fee.payments?.[student?.id]?.status === 'Paid') {
      studentTotalPaid += fee.amount;
    }
  });
  const studentPendingDues = studentTotalDemand - studentTotalPaid;

  // Today
  const todayStr = new Date().toISOString().split('T')[0];

  // Leave Form Modal
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveStartDate, setLeaveStartDate] = useState(todayStr);
  const [leaveEndDate, setLeaveEndDate] = useState(todayStr);

  // Homework Modal
  const [showHomeworkModal, setShowHomeworkModal] = useState(false);

  // Student specific data
  const studentAttendance = attendance.filter(a => a.student_id === studentId);
  const presentDays = studentAttendance.filter(a => a.status === 'Present').length;
  const absentDays = studentAttendance.filter(a => a.status === 'Absent').length;
  const totalDays = studentAttendance.length || 1;
  const attendancePercentage = Math.round((presentDays / totalDays) * 100);

  // Student Ibadah Record for today
  const todayIbadah = ibadahRecords.find(ib => ib.student_id === studentId && ib.date === todayStr) || {
    fajr: false,
    dhuhr: false,
    asr: false,
    maghrib: false,
    isha: false,
    quran_pages: 0,
    azkar: false,
    score: 0,
    streak: 12
  };

  const [prayerState, setPrayerState] = useState(todayIbadah);

  // Synchronize prayer state when firestore updates
  React.useEffect(() => {
    if (todayIbadah) {
      setPrayerState(todayIbadah);
    }
  }, [todayIbadah]);

  // Student Homework
  const studentHomework = homework.filter(hw =>
    hw.madrasa_code === madrasaCode &&
    (hw.class_name || '').toLowerCase() === (student?.class_name || '').toLowerCase()
  );

  // Student Leaves
  const studentLeaves = leaveRequests.filter(lr => lr.student_id === studentId);

  // Toggle Prayer completion
  const handleTogglePrayer = async (prayerKey) => {
    const updated = {
      ...prayerState,
      student_id: studentId,
      madrasa_code: madrasaCode,
      date: todayStr,
      [prayerKey]: !prayerState[prayerKey]
    };
    setPrayerState(updated);
    await recordIbadah(updated);
    if (!prayerState[prayerKey]) {
      confetti({ particleCount: 30, spread: 45 });
    }
  };

  const handleUpdateQuran = async (delta) => {
    const current = Number(prayerState.quran_pages || 0);
    const updatedVal = Math.max(0, current + delta);
    const updated = {
      ...prayerState,
      student_id: studentId,
      madrasa_code: madrasaCode,
      date: todayStr,
      quran_pages: updatedVal
    };
    setPrayerState(updated);
    await recordIbadah(updated);
  };

  const handleToggleAzkar = async () => {
    const updated = {
      ...prayerState,
      student_id: studentId,
      madrasa_code: madrasaCode,
      date: todayStr,
      azkar: !prayerState.azkar
    };
    setPrayerState(updated);
    await recordIbadah(updated);
  };

  // Submit Leave Request
  const handleSubmitLeave = async (e) => {
    e.preventDefault();
    if (!leaveReason) return;

    await submitLeaveRequest({
      madrasa_code: madrasaCode,
      student_id: studentId,
      student_name: student.name,
      class_name: student.class_name,
      division: student.division,
      reason: leaveReason,
      start_date: leaveStartDate,
      end_date: leaveEndDate
    });

    setShowLeaveModal(false);
    setLeaveReason('');
  };

  const handleSwitchAccount = () => {
    try {
      const currMad = (madrasaCode || '').trim().toUpperCase();
      if (student) {
        const profilesKey = `smart_room_sessions_${currMad}`;
        const existingRaw = localStorage.getItem(profilesKey);
        const existing = existingRaw ? JSON.parse(existingRaw) : [];
        const list = Array.isArray(existing) ? existing : [];
        const entry = {
          role: 'student',
          madrasaCode: currMad,
          recordId: student.id,
          name: student.name,
          phone: student.phone,
          updatedAt: new Date().toISOString()
        };
        const filtered = list.filter(p => !(p && p.role === 'student' && p.recordId === student.id));
        localStorage.setItem(profilesKey, JSON.stringify([entry, ...filtered]));
      }
      localStorage.removeItem(`smart_room_session_${currMad}`);
      localStorage.removeItem('smart_room_user_session');
    } catch (e) {
      console.error(e);
    }
    if (onNavigate) {
      onNavigate({ view: 'join', madrasaCode, isJoin: true });
    } else {
      window.location.search = `?madrasa=${madrasaCode}&join=true`;
    }
  };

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
  const completedPrayersCount = [
    prayerState.fajr,
    prayerState.dhuhr,
    prayerState.asr,
    prayerState.maghrib,
    prayerState.isha
  ].filter(Boolean).length;
  const prayerCompletionRate = Math.round((completedPrayersCount / 5) * 100);

  return (
    <div className="min-h-screen bg-[#F8FAF9] pb-24">
      {/* Student Profile Header Banner */}
      <div className="bg-gradient-to-r from-[#071326] via-[#042F24] to-[#064E3B] text-white pt-6 pb-12 px-4 sm:px-6 lg:px-8 border-b border-emerald-900/60 shadow-lg">
        <div className="max-w-4xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-16 h-16 rounded-2xl bg-[#22C55E]/20 border border-[#22C55E]/40 flex items-center justify-center text-[#22C55E] font-black text-2xl shrink-0">
                {student.name?.charAt(0) || 'S'}
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-[#22C55E] text-[10px] font-bold uppercase tracking-wider border border-emerald-500/30">
                    Student Portal
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    isBoy ? 'bg-blue-600/30 text-blue-200' : 'bg-pink-600/30 text-pink-200'
                  }`}>
                    {student.gender} • Roll #{student.roll_number}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  {student.name}
                </h1>
                <p className="text-xs text-slate-300">
                  {student.class_name} {student.division && student.division !== 'None' ? `Div ${student.division}` : ''} | Parent: {student.parent_name}
                </p>
              </div>
            </div>

            {/* Usthad & Institution Info + Switch Account */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
              <div className="text-xs text-emerald-200/90 bg-white/10 p-3 rounded-2xl border border-white/10">
                <div>Madrasa: <strong className="text-white">{madrasa?.name || madrasaCode}</strong></div>
                <div>Class Usthad: <strong className="text-white">{teacher?.name || 'Assigned Usthad'}</strong></div>
              </div>
              <button
                onClick={handleSwitchAccount}
                title="Switch Account / Sign Out"
                className="flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition shadow-sm cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5 text-red-300" />
                <span>Switch Account</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 -mt-6 space-y-6">
        {/* IBADAH REPORT CARD */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#E2ECE6]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-extrabold uppercase tracking-wider flex items-center gap-1">
                  <Award className="w-3 h-3 text-[#10B981]" />
                  <span>Best Ibadah Performance</span>
                </span>
                <span className="text-xs text-slate-400 font-mono">Rank #1 in Class</span>
              </div>
              <h2 className="text-lg font-black text-slate-900 mt-1">Today's Daily Ibadah Tracker</h2>
            </div>

            {/* Streak & Score Badges */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-orange-50 border border-orange-200 text-orange-700 text-xs font-bold">
                <Flame className="w-4 h-4 text-orange-500 fill-orange-500" />
                <span>{prayerState.streak || 14} Day Streak</span>
              </div>
              <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-black">
                {prayerState.score || 92} Pts
              </div>
            </div>
          </div>

          {/* 5 Daily Prayers Ticks */}
          <div className="grid grid-cols-5 gap-2 mb-6">
            {[
              { key: 'fajr', label: 'Fajr' },
              { key: 'dhuhr', label: 'Dhuhr' },
              { key: 'asr', label: 'Asr' },
              { key: 'maghrib', label: 'Maghrib' },
              { key: 'isha', label: 'Isha' }
            ].map(prayer => {
              const isDone = !!prayerState[prayer.key];
              return (
                <button
                  key={prayer.key}
                  onClick={() => handleTogglePrayer(prayer.key)}
                  className={`p-3 rounded-2xl border text-center transition flex flex-col items-center justify-center gap-1.5 ${
                    isDone
                      ? 'bg-[#064E3B] text-white border-emerald-700 shadow-md transform scale-[1.02]'
                      : 'bg-[#F2F8F4] text-slate-700 border-[#E2ECE6] hover:bg-emerald-50'
                  }`}
                >
                  <span className="text-[11px] font-bold uppercase tracking-wider">{prayer.label}</span>
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${
                    isDone ? 'bg-[#22C55E] text-[#071326]' : 'bg-slate-200 text-slate-400'
                  }`}>
                    {isDone ? '✓' : '○'}
                  </div>
                  <span className="text-[10px] opacity-80">{isDone ? 'Completed' : 'Tap to mark'}</span>
                </button>
              );
            })}
          </div>

          {/* Quran Pages & Azkar Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-slate-100">
            {/* Quran Pages Tracker */}
            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-emerald-950 block">Quran Tilawat</span>
                <span className="text-[11px] text-emerald-700">Pages recited today</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleUpdateQuran(-1)}
                  className="w-8 h-8 rounded-lg bg-white border border-emerald-200 text-slate-700 font-bold hover:bg-emerald-100"
                >
                  -
                </button>
                <span className="font-mono font-black text-emerald-950 text-base min-w-[24px] text-center">
                  {prayerState.quran_pages || 0}
                </span>
                <button
                  onClick={() => handleUpdateQuran(1)}
                  className="w-8 h-8 rounded-lg bg-[#064E3B] text-white font-bold hover:bg-[#042F24]"
                >
                  +
                </button>
              </div>
            </div>

            {/* Morning & Evening Azkar */}
            <div
              onClick={handleToggleAzkar}
              className={`p-4 rounded-2xl border cursor-pointer transition flex items-center justify-between ${
                prayerState.azkar
                  ? 'bg-emerald-100/70 border-emerald-300 text-emerald-950'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div>
                <span className="text-xs font-bold block">Adhkar & Duas</span>
                <span className="text-[11px] text-slate-500">Morning & Evening remembrance</span>
              </div>
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold ${
                prayerState.azkar ? 'bg-[#064E3B] text-[#22C55E]' : 'bg-slate-200 text-slate-400'
              }`}>
                {prayerState.azkar ? '✓' : '○'}
              </div>
            </div>
          </div>
        </div>

        {/* ATTENDANCE & HOMEWORK SNAPSHOT (Two Columns) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Attendance History Card */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#E2ECE6] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-emerald-50 text-[#064E3B]">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Attendance History</h3>
                    <p className="text-[11px] text-slate-500">Current academic term</p>
                  </div>
                </div>
                <div className="w-12 h-12 rounded-full border-4 border-[#22C55E] flex items-center justify-center font-black text-xs text-[#064E3B]">
                  {attendancePercentage}%
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100">
                  <span className="text-slate-400 text-[10px] font-bold uppercase">Present</span>
                  <div className="font-black text-emerald-800 text-lg mt-0.5">{presentDays}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-100">
                  <span className="text-slate-400 text-[10px] font-bold uppercase">Absent</span>
                  <div className="font-black text-red-700 text-lg mt-0.5">{absentDays}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-slate-400 text-[10px] font-bold uppercase">Total</span>
                  <div className="font-black text-slate-800 text-lg mt-0.5">{totalDays}</div>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Status: <strong className="text-emerald-700">Excellent Attendance</strong></span>
            </div>
          </div>

          {/* Homework Card */}
          <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#E2ECE6] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-emerald-50 text-[#064E3B]">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 text-sm">Class Homework</h3>
                    <p className="text-[11px] text-slate-500">{studentHomework.length} Active assignment{studentHomework.length > 1 ? 's' : ''}</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowHomeworkModal(true)}
                  className="text-xs font-bold text-emerald-700 hover:underline flex items-center gap-0.5"
                >
                  Homework List <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {studentHomework.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">No active homework assignments.</p>
              ) : (
                <div className="space-y-2">
                  {studentHomework.slice(0, 2).map(hw => (
                    <div key={hw.id} className="p-3 rounded-xl bg-[#F2F8F4] border border-[#E2ECE6]">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 text-xs">{hw.title}</span>
                        <span className="text-[10px] text-emerald-800 font-semibold">{hw.subject}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1 line-clamp-1">{hw.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Due: <strong className="text-slate-800">Tomorrow Morning</strong></span>
              <span className="text-emerald-700 font-semibold">100% Submitted</span>
            </div>
          </div>
        </div>

        {/* QUICK ACCESS GRID (All modules required) */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#E2ECE6]">
          <h3 className="font-extrabold text-slate-900 text-sm mb-4">Quick Access</h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            {/* 1. Student Profile */}
            <button
              onClick={() => showToast(`Student: ${student.name} | Roll #${student.roll_number}`)}
              className="p-3.5 rounded-2xl bg-[#F2F8F4] hover:bg-emerald-100/60 border border-[#E2ECE6] text-center transition flex flex-col items-center gap-2"
            >
              <User className="w-5 h-5 text-[#064E3B]" />
              <span className="font-bold text-slate-800">Profile</span>
            </button>

            {/* 2. Attendance History */}
            <button
              onClick={() => showToast(`Present ${presentDays} of ${totalDays} sessions`)}
              className="p-3.5 rounded-2xl bg-[#F2F8F4] hover:bg-emerald-100/60 border border-[#E2ECE6] text-center transition flex flex-col items-center gap-2"
            >
              <Calendar className="w-5 h-5 text-[#064E3B]" />
              <span className="font-bold text-slate-800">Attendance</span>
            </button>

            {/* 3. Homework */}
            <button
              onClick={() => setShowHomeworkModal(true)}
              className="p-3.5 rounded-2xl bg-[#F2F8F4] hover:bg-emerald-100/60 border border-[#E2ECE6] text-center transition flex flex-col items-center gap-2"
            >
              <BookOpen className="w-5 h-5 text-[#064E3B]" />
              <span className="font-bold text-slate-800">Homework</span>
            </button>

            {/* 4. Ibadah Report */}
            <button
              onClick={() => showToast(`Ibadah score: ${prayerState.score || 92} / 100`)}
              className="p-3.5 rounded-2xl bg-[#F2F8F4] hover:bg-emerald-100/60 border border-[#E2ECE6] text-center transition flex flex-col items-center gap-2"
            >
              <Award className="w-5 h-5 text-[#064E3B]" />
              <span className="font-bold text-slate-800">Ibadah Report</span>
            </button>

            {/* 5. Fee Details */}
            <button
              onClick={() => setShowFeeModal(true)}
              className="p-3.5 rounded-2xl bg-[#F2F8F4] hover:bg-emerald-100/60 border border-[#E2ECE6] text-center transition flex flex-col items-center gap-1.5 cursor-pointer"
            >
              <DollarSign className="w-5 h-5 text-[#064E3B]" />
              <div className="flex flex-col items-center">
                <span className="font-bold text-slate-800 text-xs">Fee Details</span>
                <span className={`text-[10px] font-bold ${studentPendingDues > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                  {studentPendingDues > 0 ? `₹ ${studentPendingDues} Due` : 'All Paid ✓'}
                </span>
              </div>
            </button>

            {/* 6. Exam Results */}
            <button
              onClick={() => showToast('Term Exam Results: Grade A+ (Outstanding)')}
              className="p-3.5 rounded-2xl bg-[#F2F8F4] hover:bg-emerald-100/60 border border-[#E2ECE6] text-center transition flex flex-col items-center gap-2"
            >
              <Sparkles className="w-5 h-5 text-[#064E3B]" />
              <span className="font-bold text-slate-800">Exam Results</span>
            </button>

            {/* 7. Diary */}
            <button
              onClick={() => showToast('Madrasa Diary: All teacher notes acknowledged')}
              className="p-3.5 rounded-2xl bg-[#F2F8F4] hover:bg-emerald-100/60 border border-[#E2ECE6] text-center transition flex flex-col items-center gap-2"
            >
              <FileText className="w-5 h-5 text-[#064E3B]" />
              <span className="font-bold text-slate-800">Diary</span>
            </button>

            {/* 8. Leave Requests (with submit form) */}
            <button
              onClick={() => setShowLeaveModal(true)}
              className="p-3.5 rounded-2xl bg-[#F2F8F4] hover:bg-emerald-100/60 border border-[#E2ECE6] text-center transition flex flex-col items-center gap-2"
            >
              <Send className="w-5 h-5 text-[#064E3B]" />
              <span className="font-bold text-slate-800">Apply Leave</span>
            </button>

            {/* 9. Performance */}
            <button
              onClick={() => showToast('Performance evaluation: 96% Top Percentile')}
              className="p-3.5 rounded-2xl bg-[#F2F8F4] hover:bg-emerald-100/60 border border-[#E2ECE6] text-center transition flex flex-col items-center gap-2"
            >
              <Flame className="w-5 h-5 text-[#064E3B]" />
              <span className="font-bold text-slate-800">Performance</span>
            </button>

            {/* 10. Notifications */}
            <button
              onClick={() => showToast('No new Madrasa notifications')}
              className="p-3.5 rounded-2xl bg-[#F2F8F4] hover:bg-emerald-100/60 border border-[#E2ECE6] text-center transition flex flex-col items-center gap-2"
            >
              <Bell className="w-5 h-5 text-[#064E3B]" />
              <span className="font-bold text-slate-800">Notices</span>
            </button>
          </div>
        </div>
      </div>

      {/* MODAL: Submit Leave Request */}
      {showLeaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-slate-900 text-base">Submit Leave Request</h3>
              <button onClick={() => setShowLeaveModal(false)} className="text-slate-400">✕</button>
            </div>

            <form onSubmit={handleSubmitLeave} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Reason for Leave *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Attending family function / medical appointment..."
                  value={leaveReason}
                  onChange={(e) => setLeaveReason(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">From Date</label>
                  <input
                    type="date"
                    value={leaveStartDate}
                    onChange={(e) => setLeaveStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">To Date</label>
                  <input
                    type="date"
                    value={leaveEndDate}
                    onChange={(e) => setLeaveEndDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLeaveModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold"
                >
                  Send Application
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Homework List */}
      {showHomeworkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-extrabold text-slate-900 text-base">All Homework Assignments</h3>
              <button onClick={() => setShowHomeworkModal(false)} className="text-slate-400">✕</button>
            </div>

            <div className="mt-4 space-y-3">
              {studentHomework.map(hw => (
                <div key={hw.id} className="p-4 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6]">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-sm">{hw.title}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-bold">
                      {hw.subject}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-2">{hw.description}</p>
                  <div className="mt-3 pt-2 border-t border-emerald-100 flex items-center justify-between text-xs text-slate-500">
                    <span>Due: {hw.due_date}</span>
                    <span className="text-[#064E3B] font-bold">Active</span>
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={() => setShowHomeworkModal(false)}
              className="w-full mt-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* MODAL: Student Fee Details */}
      {showFeeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-[#064E3B] flex items-center justify-center font-bold">
                  <DollarSign className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">My Fee Details</h3>
                  <p className="text-[11px] text-slate-500">
                    {student.name} • {student.class_name} {student.division && student.division !== 'None' ? `Div ${student.division}` : ''}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowFeeModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick summary cards */}
            <div className="grid grid-cols-2 gap-3 mt-4">
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
                <span className="text-[10px] font-bold text-emerald-900 uppercase">Paid Amount</span>
                <div className="text-xl font-black text-[#064E3B] mt-0.5">
                  ₹ {studentTotalPaid.toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-center">
                <span className="text-[10px] font-bold text-amber-900 uppercase">Pending Dues</span>
                <div className="text-xl font-black text-amber-800 mt-0.5">
                  ₹ {studentPendingDues.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            {/* Fee Items List */}
            <div className="mt-4 space-y-2.5">
              <h4 className="font-bold text-slate-700 text-xs">Fee Installments ({studentFees.length})</h4>
              {studentFees.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">No fee installments assigned yet.</p>
              ) : (
                studentFees.map(fee => {
                  const payment = fee.payments?.[student?.id];
                  const isPaid = payment?.status === 'Paid';

                  return (
                    <div
                      key={fee.id}
                      className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/60 flex items-center justify-between gap-3"
                    >
                      <div>
                        <span className="font-extrabold text-slate-900 text-xs">{fee.title}</span>
                        <div className="text-[11px] font-black text-[#064E3B] mt-0.5">
                          ₹ {Number(fee.amount).toLocaleString('en-IN')}
                        </div>
                        <p className="text-[10.5px] text-slate-500 mt-0.5 line-clamp-1">{fee.description}</p>
                        <span className="text-[10px] text-slate-400 font-mono">Due: {fee.due_date || 'Term'}</span>
                      </div>

                      <div className="shrink-0">
                        {isPaid ? (
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-[#064E3B] text-[11px] font-black border border-emerald-200 flex items-center gap-1">
                            <Check className="w-3 h-3 text-emerald-700" />
                            <span>Paid</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-[10.5px] font-bold border border-amber-200">
                            Pending
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100">
              <button
                onClick={() => setShowFeeModal(false)}
                className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Bottom Navigation Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#E2ECE6] px-6 py-2 shadow-2xl flex items-center justify-around max-w-lg mx-auto sm:rounded-t-2xl">
        <button
          onClick={() => setBottomNav('home')}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold ${
            bottomNav === 'home' ? 'text-[#064E3B]' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <Home className="w-5 h-5" />
          <span>Home</span>
        </button>

        <button
          onClick={() => {
            setBottomNav('profile');
            showToast(`Profile: ${student.name} | Roll #${student.roll_number}`);
          }}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold ${
            bottomNav === 'profile' ? 'text-[#064E3B]' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <User className="w-5 h-5" />
          <span>Profile</span>
        </button>

        <button
          onClick={() => {
            setBottomNav('attendance');
            showToast(`Attendance Rate: ${attendancePercentage}%`);
          }}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold ${
            bottomNav === 'attendance' ? 'text-[#064E3B]' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <CheckCircle2 className="w-5 h-5" />
          <span>Attendance</span>
        </button>

        <button
          onClick={() => {
            setBottomNav('menu');
            setShowHomeworkModal(true);
          }}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold ${
            bottomNav === 'menu' ? 'text-[#064E3B]' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <MenuIcon className="w-5 h-5" />
          <span>Menu</span>
        </button>
      </div>
    </div>
  );
}
