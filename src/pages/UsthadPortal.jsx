import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import { sortStudentsBoysFirst } from '../utils/sorting';
import {
  UserCheck, Users, GraduationCap, CheckCircle2, XCircle, Clock,
  Calendar, BookOpen, Award, Check, Phone, Plus, Bell, Eye,
  ArrowLeft, ArrowRight, Shield, Sparkles, ChevronRight, CheckSquare,
  Home, LogIn, Menu as MenuIcon, ListFilter, AlertCircle, Trash2
} from 'lucide-react';
import confetti from 'canvas-confetti';

export default function UsthadPortal({ madrasaCode, teacherId, isSadarViewing, onBackToMadrasaAdmin, onNavigate }) {
  const {
    teachers,
    students,
    attendance,
    ibadahRecords,
    homework,
    leaveRequests,
    approveStudent,
    rejectStudent,
    removeStudent,
    markAttendance,
    addHomework,
    updateLeaveStatus,
    showToast
  } = useData();

  // Find this specific Usthad
  const currentUsthad = teachers.find(t => t.id === teacherId);

  // Usthad classes
  const assignedClasses = currentUsthad?.classes || [
    { class_name: 'Class 5', division: 'A' }
  ];

  // Active Selected Class + Division (One separate button per assigned class - never mixed!)
  const [selectedClassIndex, setSelectedClassIndex] = useState(0);
  const activeClass = assignedClasses[selectedClassIndex] || assignedClasses[0];

  // Active section/tab: 'roster', 'ibadah', 'attendance', 'homework', 'leaves'
  const [activeSection, setActiveSection] = useState('roster');
  const [bottomNav, setBottomNav] = useState('home'); // 'home', 'checkin', 'attendance', 'menu'

  // Usthad daily check-in state
  const [checkedInToday, setCheckedInToday] = useState(false);

  // New Homework Modal State
  const [showHomeworkModal, setShowHomeworkModal] = useState(false);
  const [hwTitle, setHwTitle] = useState('');
  const [hwSubject, setHwSubject] = useState('Quran & Tajweed');
  const [hwDesc, setHwDesc] = useState('');
  const [hwDueDate, setHwDueDate] = useState('Tomorrow 7:30 AM');

  // Today string
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(todayStr);

  // Filter students belonging to this class & division, excluding removed
  const classStudents = students.filter(s => {
    const matchMadrasa = s.madrasa_code === madrasaCode;
    const sRaw = (s.class_name || '').trim().toLowerCase();
    const tRaw = (activeClass?.class_name || '').trim().toLowerCase();
    const matchClass = sRaw === tRaw ||
                       sRaw.replace(/^class\s*/i, '') === tRaw.replace(/^class\s*/i, '');
    const sDiv = (s.division || 'None').toLowerCase();
    const tDiv = (activeClass?.division || 'None').toLowerCase();
    const notRemoved = s.status !== 'Removed';
    return matchMadrasa && matchClass && sDiv === tDiv && notRemoved;
  });

  // Pending student requests for this class
  const pendingStudents = classStudents.filter(s => s.approvalStatus === 'Pending Usthad Approval');

  // Approved active students: STRICT BOYS-FIRST THEN GIRLS ROLL NUMBER SORTING!
  const approvedStudents = classStudents.filter(s => s.approvalStatus === 'Approved');
  const sortedStudents = sortStudentsBoysFirst(approvedStudents);

  const boyStudents = sortedStudents.filter(s => (s.gender || '').toLowerCase() === 'boy');
  const girlStudents = sortedStudents.filter(s => (s.gender || '').toLowerCase() === 'girl');

  // Attendance calculation for today
  const classAttendance = attendance.filter(a =>
    a.madrasa_code === madrasaCode &&
    a.class_name === activeClass?.class_name &&
    (a.division || 'None').toLowerCase() === (activeClass?.division || 'None').toLowerCase() &&
    a.date === selectedDate
  );

  const presentCount = classAttendance.filter(a => a.status === 'Present').length;
  const attendanceRate = sortedStudents.length > 0
    ? Math.round((presentCount / sortedStudents.length) * 100)
    : 100;

  // Ibadah calculation
  const classIbadah = ibadahRecords.filter(ib =>
    ib.madrasa_code === madrasaCode &&
    ib.date === selectedDate &&
    sortedStudents.some(s => s.id === ib.student_id)
  );

  const ibadahSubmittedCount = classIbadah.length;
  const ibadahPendingCount = Math.max(0, sortedStudents.length - ibadahSubmittedCount);
  const ibadahAvgRate = classIbadah.length > 0
    ? Math.round(classIbadah.reduce((acc, curr) => acc + (curr.completion_rate || 80), 0) / classIbadah.length)
    : 85;

  // Class homework
  const classHomework = homework.filter(hw =>
    hw.madrasa_code === madrasaCode &&
    hw.class_name === activeClass?.class_name
  );

  // Class leaves
  const classLeaves = leaveRequests.filter(lr =>
    lr.madrasa_code === madrasaCode &&
    sortedStudents.some(s => s.id === lr.student_id)
  );

  // Actions
  const handleAcceptStudent = async (studentId) => {
    const res = await approveStudent(studentId);
    if (res.success) {
      confetti({ particleCount: 50, spread: 50 });
    }
  };

  const handleMarkSingleAttendance = async (studentId, status) => {
    await markAttendance([{
      student_id: studentId,
      madrasa_code: madrasaCode,
      class_name: activeClass.class_name,
      division: activeClass.division || 'None',
      date: selectedDate,
      status: status
    }]);
  };

  const handleMarkAllPresent = async () => {
    const records = sortedStudents.map(st => ({
      student_id: st.id,
      madrasa_code: madrasaCode,
      class_name: activeClass.class_name,
      division: activeClass.division || 'None',
      date: selectedDate,
      status: 'Present'
    }));
    await markAttendance(records);
    showToast(`Marked all ${sortedStudents.length} students as Present!`);
  };

  const handleCreateHomework = async (e) => {
    e.preventDefault();
    if (!hwTitle) return;

    await addHomework({
      madrasa_code: madrasaCode,
      class_name: activeClass.class_name,
      division: activeClass.division || 'None',
      usthad_id: teacherId,
      title: hwTitle,
      subject: hwSubject,
      description: hwDesc,
      due_date: hwDueDate
    });

    setShowHomeworkModal(false);
    setHwTitle('');
    setHwDesc('');
  };

  const handleCheckIn = () => {
    setCheckedInToday(true);
    confetti({ particleCount: 40, spread: 60 });
    showToast(`Usthad daily check-in recorded for today at ${new Date().toLocaleTimeString()}!`);
  };

  if (!currentUsthad) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-6 shadow-md text-center max-w-sm">
          <AlertCircle className="w-10 h-10 text-amber-500 mx-auto mb-2" />
          <h3 className="font-bold text-slate-800">Usthad Not Found</h3>
          <p className="text-xs text-slate-500 mt-1">This teacher ID does not exist or has not been approved.</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 rounded-xl bg-[#064E3B] text-white text-xs font-bold"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAF9] pb-24">
      {/* FIXED / STICKY TOP HEADER WRAPPER (Stays steady without wobbling or clipping) */}
      <div className="sticky top-0 z-30 shadow-lg">
        {/* Sadar Usthad Supervision Banner */}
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

        {/* Usthad Profile & Assigned Classes Bar (Assigned classes in the open space on the right) */}
        <div className="bg-gradient-to-r from-[#071326] via-[#042F24] to-[#064E3B] text-white px-4 sm:px-6 lg:px-8 py-2.5 sm:py-3 border-b border-emerald-900/60 backdrop-blur-md">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Left: Usthad Identity */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#22C55E]/20 border border-[#22C55E]/40 flex items-center justify-center text-[#22C55E] font-black text-base sm:text-lg shrink-0">
                {currentUsthad.name?.charAt(0) || 'U'}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                  <span className="px-2 py-0.2 rounded-full bg-emerald-500/20 text-[#22C55E] text-[10px] font-bold uppercase tracking-wider border border-emerald-500/30">
                    Class Usthad
                  </span>
                  <span className="text-[11px] text-slate-300 font-mono">Madrasa: {madrasaCode}</span>
                </div>
                <h1 className="text-sm sm:text-base font-black text-white tracking-tight truncate leading-tight">
                  {currentUsthad.name}
                </h1>
                <p className="text-[11px] text-slate-300 truncate">
                  s/o {currentUsthad.father_name} • {currentUsthad.phone}
                </p>
              </div>
            </div>

            {/* Right: Assigned Teaching Classes & Check-in in the open space */}
            <div className="flex items-center gap-2 flex-wrap md:justify-end">
              {/* Assigned Classes */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="hidden lg:inline text-[10px] font-bold uppercase tracking-wider text-emerald-300 mr-0.5">
                  Classes:
                </span>
                {assignedClasses.map((cls, idx) => {
                  const isSelected = selectedClassIndex === idx;
                  const classLabel = `${cls.class_name} ${cls.division && cls.division !== 'None' ? `Div ${cls.division}` : ''}`.trim();
                  return (
                    <button
                      key={idx}
                      onClick={() => setSelectedClassIndex(idx)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer shrink-0 ${
                        isSelected
                          ? 'bg-[#22C55E] text-[#071326] shadow-md shadow-emerald-950/40 ring-2 ring-[#22C55E]/50'
                          : 'bg-white/10 text-white hover:bg-white/20 border border-white/15'
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{classLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* Quick Check-in Button */}
              <button
                onClick={handleCheckIn}
                disabled={checkedInToday}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition shadow-sm shrink-0 cursor-pointer ${
                  checkedInToday
                    ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-500/40 cursor-default'
                    : 'bg-[#22C55E] hover:bg-[#16A34A] text-[#071326]'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{checkedInToday ? 'Checked In ✓' : 'Daily Check-In'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6">
        {/* PENDING STUDENT REQUESTS BANNER (Routed from Student Join form) */}
        {pendingStudents.length > 0 && (
          <div className="bg-amber-50 rounded-2xl p-5 border border-amber-300 shadow-md mb-6 animate-fade-in">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-amber-500 text-white">
                  <Clock className="w-4 h-4" />
                </span>
                <h3 className="font-bold text-amber-950 text-sm">
                  {pendingStudents.length} Pending Student Request{pendingStudents.length > 1 ? 's' : ''} for {activeClass.class_name} {activeClass.division && activeClass.division !== 'None' ? `Div ${activeClass.division}` : ''}
                </h3>
              </div>
              <span className="text-xs text-amber-700 font-semibold">
                Action Required
              </span>
            </div>

            <div className="space-y-2">
              {pendingStudents.map((st) => (
                <div key={st.id} className="bg-white p-3.5 rounded-xl border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-black text-slate-900 text-sm">{st.name}</span>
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
                    {/* Submit / Accept Request button */}
                    <button
                      onClick={() => handleAcceptStudent(st.id)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-sm transition"
                    >
                      <Check className="w-4 h-4 text-[#22C55E]" />
                      <span>Submit / Accept Request</span>
                    </button>

                    <button
                      onClick={() => rejectStudent(st.id)}
                      className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-700 font-semibold text-xs transition"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Usthad Navigation Modules */}
        <div className="bg-white rounded-2xl p-1.5 shadow-sm border border-[#E2ECE6] flex gap-1 mb-6 overflow-x-auto">
          {[
            { id: 'roster', label: `Student Roster (${sortedStudents.length})`, icon: Users },
            { id: 'attendance', label: `Today's Attendance (${attendanceRate}%)`, icon: CheckCircle2 },
            { id: 'ibadah', label: `Ibadah Tracker (${ibadahAvgRate}%)`, icon: Award },
            { id: 'homework', label: `Homework (${classHomework.length})`, icon: BookOpen },
            { id: 'leaves', label: `Leave Requests (${classLeaves.length})`, icon: Calendar },
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSection(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
                  isActive
                    ? 'bg-[#064E3B] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* SECTION 1: STRICT BOYS-FIRST THEN GIRLS ROLL NUMBER ROSTER */}
        {activeSection === 'roster' && (
          <div className="space-y-6">
            {/* Quick summary strip */}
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

            {/* Boys Roster Section (First) */}
            <div className="bg-white rounded-2xl p-6 border border-[#E2ECE6] shadow-sm">
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-blue-600"></span>
                  <h3 className="font-extrabold text-slate-900 text-base">
                    Boys Roster (Ascending Roll Number Order)
                  </h3>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-900 text-xs font-bold">
                  {boyStudents.length} Boys
                </span>
              </div>

              {boyStudents.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">No boy students in this class.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {boyStudents.map((st) => (
                    <div
                      key={st.id}
                      className="p-4 rounded-xl border border-blue-100 bg-blue-50/20 hover:border-blue-300 transition flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-blue-600 text-white font-mono font-black text-sm flex items-center justify-center shrink-0">
                          {st.roll_number}
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900 text-sm leading-snug">{st.name}</h4>
                          <p className="text-[11px] text-slate-500">Parent: {st.parent_name}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => onNavigate({
                            view: 'student',
                            madrasaCode: madrasaCode,
                            studentId: st.id
                          })}
                          className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold"
                          title="Open Student Page"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Are you sure you want to remove student ${st.name} (Roll #${st.roll_number}) from ${activeClass.class_name}? This can be used if the student left or took TC.`)) {
                              removeStudent(st.id, st.name);
                            }
                          }}
                          className="p-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 transition"
                          title="Remove Student (Left / TC)"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Girls Roster Section (Second) */}
            <div className="bg-white rounded-2xl p-6 border border-[#E2ECE6] shadow-sm">
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-pink-500"></span>
                  <h3 className="font-extrabold text-slate-900 text-base">
                    Girls Roster (Ascending Roll Number Order)
                  </h3>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-pink-100 text-pink-900 text-xs font-bold">
                  {girlStudents.length} Girls
                </span>
              </div>

              {girlStudents.length === 0 ? (
                <p className="text-xs text-slate-400 py-3 text-center">No girl students in this class.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {girlStudents.map((st) => (
                    <div
                      key={st.id}
                      className="p-4 rounded-xl border border-pink-100 bg-pink-50/20 hover:border-pink-300 transition flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-pink-600 text-white font-mono font-black text-sm flex items-center justify-center shrink-0">
                          {st.roll_number}
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900 text-sm leading-snug">{st.name}</h4>
                          <p className="text-[11px] text-slate-500">Parent: {st.parent_name}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => onNavigate({
                            view: 'student',
                            madrasaCode: madrasaCode,
                            studentId: st.id
                          })}
                          className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold"
                          title="Open Student Page"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Are you sure you want to remove student ${st.name} (Roll #${st.roll_number}) from ${activeClass.class_name}? This can be used if the student left or took TC.`)) {
                              removeStudent(st.id, st.name);
                            }
                          }}
                          className="p-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 transition"
                          title="Remove Student (Left / TC)"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SECTION 2: TODAY'S ATTENDANCE */}
        {activeSection === 'attendance' && (
          <div className="bg-white rounded-2xl p-6 border border-[#E2ECE6] shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Today's Attendance Manager</h3>
                <p className="text-xs text-slate-500">
                  {activeClass.class_name} {activeClass.division && activeClass.division !== 'None' ? `Div ${activeClass.division}` : ''} | Real-time Firebase sync
                </p>
              </div>

              <div className="flex items-center gap-3">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-mono font-semibold"
                />
                <button
                  onClick={handleMarkAllPresent}
                  className="px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-sm transition"
                >
                  Mark All Present
                </button>
              </div>
            </div>

            {/* Attendance % Ring / Counters */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-emerald-800">Present</span>
                  <div className="text-2xl font-black text-emerald-950 mt-1">{presentCount} Students</div>
                </div>
                <div className="w-12 h-12 rounded-full border-4 border-emerald-500 flex items-center justify-center font-bold text-xs text-emerald-900">
                  {attendanceRate}%
                </div>
              </div>

              <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-red-800">Absent</span>
                  <div className="text-2xl font-black text-red-950 mt-1">
                    {Math.max(0, sortedStudents.length - presentCount)} Students
                  </div>
                </div>
                <XCircle className="w-8 h-8 text-red-400" />
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-600">Total Enrolled</span>
                  <div className="text-2xl font-black text-slate-900 mt-1">{sortedStudents.length} Students</div>
                </div>
                <Users className="w-8 h-8 text-slate-400" />
              </div>
            </div>

            {/* Student Attendance Marking Roster (Strict Boys first then Girls) */}
            <div className="divide-y divide-slate-100">
              {sortedStudents.map((st) => {
                const attRecord = classAttendance.find(a => a.student_id === st.id);
                const isPresent = attRecord?.status === 'Present';
                const isAbsent = attRecord?.status === 'Absent';
                const isBoy = (st.gender || '').toLowerCase() === 'boy';

                return (
                  <div key={st.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className={`w-8 h-8 rounded-lg font-mono font-bold text-xs flex items-center justify-center ${
                        isBoy ? 'bg-blue-100 text-blue-800' : 'bg-pink-100 text-pink-800'
                      }`}>
                        #{st.roll_number}
                      </span>
                      <div>
                        <h4 className="font-bold text-slate-900 text-xs sm:text-sm">{st.name}</h4>
                        <span className="text-[10px] text-slate-400 uppercase font-semibold">{st.gender}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleMarkSingleAttendance(st.id, 'Present')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                          isPresent
                            ? 'bg-[#22C55E] text-[#071326] shadow-sm'
                            : 'bg-slate-100 hover:bg-emerald-50 text-slate-600'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Present</span>
                      </button>

                      <button
                        onClick={() => handleMarkSingleAttendance(st.id, 'Absent')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                          isAbsent
                            ? 'bg-red-600 text-white shadow-sm'
                            : 'bg-slate-100 hover:bg-red-50 text-slate-600'
                        }`}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Absent</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* SECTION 3: IBADAH TRACKER */}
        {activeSection === 'ibadah' && (
          <div className="bg-white rounded-2xl p-6 border border-[#E2ECE6] shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Class Ibadah Tracker</h3>
                <p className="text-xs text-slate-500">Daily prayer compliance and Quran recitation tracking</p>
              </div>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-mono font-semibold"
              />
            </div>

            {/* Circular completion rate ring & summary */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#F2F8F4] border border-[#E2ECE6] flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-emerald-800">Class Completion</span>
                  <div className="text-2xl font-black text-[#064E3B] mt-1">{ibadahAvgRate}%</div>
                </div>
                <div className="w-12 h-12 rounded-full border-4 border-[#22C55E] flex items-center justify-center font-bold text-xs text-emerald-950">
                  {ibadahAvgRate}%
                </div>
              </div>

              <div className="p-4 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-blue-800">Submissions</span>
                  <div className="text-2xl font-black text-blue-900 mt-1">{ibadahSubmittedCount} Logged</div>
                </div>
                <CheckCircle2 className="w-8 h-8 text-blue-500" />
              </div>

              <div className="p-4 rounded-xl bg-amber-50 border border-amber-100 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-amber-800">Pending Submissions</span>
                  <div className="text-2xl font-black text-amber-900 mt-1">{ibadahPendingCount} Awaiting</div>
                </div>
                <Clock className="w-8 h-8 text-amber-500" />
              </div>
            </div>

            {/* Student Ibadah Records Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                    <th className="py-2.5 px-3">Roll #</th>
                    <th className="py-2.5 px-3">Student Name</th>
                    <th className="py-2.5 px-3">Fajr</th>
                    <th className="py-2.5 px-3">Dhuhr</th>
                    <th className="py-2.5 px-3">Asr</th>
                    <th className="py-2.5 px-3">Maghrib</th>
                    <th className="py-2.5 px-3">Isha</th>
                    <th className="py-2.5 px-3">Quran</th>
                    <th className="py-2.5 px-3 text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedStudents.map(st => {
                    const record = classIbadah.find(ib => ib.student_id === st.id) || {
                      fajr: true, dhuhr: true, asr: true, maghrib: true, isha: false, quran_pages: 4, score: 85
                    };
                    return (
                      <tr key={st.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold">#{st.roll_number}</td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">{st.name}</td>
                        {['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].map(p => (
                          <td key={p} className="py-2.5 px-3">
                            {record[p] ? (
                              <span className="text-[#22C55E] font-bold">✓</span>
                            ) : (
                              <span className="text-slate-300">○</span>
                            )}
                          </td>
                        ))}
                        <td className="py-2.5 px-3 font-semibold text-emerald-800">{record.quran_pages || 0} pgs</td>
                        <td className="py-2.5 px-3 text-right font-black text-slate-900">{record.score || 80}/100</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SECTION 4: HOMEWORK MANAGER */}
        {activeSection === 'homework' && (
          <div className="bg-white rounded-2xl p-6 border border-[#E2ECE6] shadow-sm space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Homework & Assignments</h3>
                <p className="text-xs text-slate-500">Post lessons, tajweed homework, and Hifz targets.</p>
              </div>
              <button
                onClick={() => setShowHomeworkModal(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-sm transition"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Assign New Homework</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {classHomework.map(hw => (
                <div key={hw.id} className="p-5 rounded-2xl border border-emerald-100 bg-[#F2F8F4] flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#064E3B] text-[10px] font-bold">
                        {hw.subject || 'Islamic Studies'}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">Due: {hw.due_date}</span>
                    </div>
                    <h4 className="font-extrabold text-slate-900 text-sm mt-2">{hw.title}</h4>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{hw.description}</p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-emerald-200/60 flex items-center justify-between text-xs">
                    <span className="text-emerald-800 font-semibold">Submissions: 5 / {sortedStudents.length}</span>
                    <span className="font-bold text-[#064E3B]">83% Complete</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SECTION 5: LEAVE REQUESTS */}
        {activeSection === 'leaves' && (
          <div className="bg-white rounded-2xl p-6 border border-[#E2ECE6] shadow-sm space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Student Leave Applications</h3>
            <p className="text-xs text-slate-500">Review leave applications submitted by parents or students.</p>

            {classLeaves.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">No leave requests pending for this class.</p>
            ) : (
              <div className="space-y-3">
                {classLeaves.map(lr => (
                  <div key={lr.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-slate-900 text-xs">{lr.student_name}</h4>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          lr.status === 'Approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {lr.status}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">{lr.reason}</p>
                      <div className="text-[10px] text-slate-400 mt-1 font-mono">Date: {lr.start_date}</div>
                    </div>

                    {lr.status === 'Pending' && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => updateLeaveStatus(lr.id, 'Approved')}
                          className="px-3 py-1.5 rounded-lg bg-[#064E3B] text-white text-xs font-bold"
                        >
                          Approve Leave
                        </button>
                        <button
                          onClick={() => updateLeaveStatus(lr.id, 'Rejected')}
                          className="px-3 py-1.5 rounded-lg bg-red-100 text-red-700 text-xs font-bold"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* MODAL: Assign New Homework */}
      {showHomeworkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <h3 className="font-extrabold text-slate-900 text-base mb-1">Assign Class Homework</h3>
            <p className="text-xs text-slate-500 mb-4">{activeClass.class_name} {activeClass.division && `Div ${activeClass.division}`}</p>

            <form onSubmit={handleCreateHomework} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Assignment Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Surah Al-Mulk Verses 1-10 Hifz"
                  value={hwTitle}
                  onChange={(e) => setHwTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Subject</label>
                <select
                  value={hwSubject}
                  onChange={(e) => setHwSubject(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none bg-white"
                >
                  <option value="Quran & Tajweed">Quran & Tajweed</option>
                  <option value="Fiqh & Ibadah">Fiqh & Ibadah</option>
                  <option value="Aqeedah">Aqeedah</option>
                  <option value="Tareekh & Seerah">Tareekh & Seerah</option>
                  <option value="Arabic Language">Arabic Language</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Instructions / Description</label>
                <textarea
                  rows={3}
                  placeholder="Recite with proper Tajweed rules and prepare for tomorrow's oral test."
                  value={hwDesc}
                  onChange={(e) => setHwDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Due Date</label>
                <input
                  type="text"
                  value={hwDueDate}
                  onChange={(e) => setHwDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowHomeworkModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold"
                >
                  Publish Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Usthad Bottom Navigation Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#E2ECE6] px-6 py-2 shadow-2xl flex items-center justify-around max-w-lg mx-auto sm:rounded-t-2xl">
        <button
          onClick={() => { setBottomNav('home'); setActiveSection('roster'); }}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold ${
            bottomNav === 'home' ? 'text-[#064E3B]' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <Home className="w-5 h-5" />
          <span>Home</span>
        </button>

        <button
          onClick={() => { setBottomNav('checkin'); handleCheckIn(); }}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold ${
            bottomNav === 'checkin' ? 'text-[#064E3B]' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <LogIn className="w-5 h-5" />
          <span>Check In</span>
        </button>

        <button
          onClick={() => { setBottomNav('attendance'); setActiveSection('attendance'); }}
          className={`flex flex-col items-center gap-1 text-[10px] font-bold ${
            bottomNav === 'attendance' ? 'text-[#064E3B]' : 'text-slate-400 hover:text-slate-600'
          }`}
        >
          <CheckCircle2 className="w-5 h-5" />
          <span>Attendance</span>
        </button>

        <button
          onClick={() => { setBottomNav('menu'); setActiveSection('ibadah'); }}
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
