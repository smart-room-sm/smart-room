import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import { sortStudentsBoysFirst } from '../utils/sorting';
import {
  School, Users, GraduationCap, CheckCircle2, XCircle, Share2, Copy,
  ExternalLink, UserCheck, Clock, BookOpen, Award, Bell, Settings,
  Calendar, DollarSign, BarChart3, ChevronRight, ArrowLeft, Filter,
  Phone, UserPlus, Check, Eye, LogOut, Trash2
} from 'lucide-react';

export default function MadrasaAdminDashboard({ madrasa, onNavigate, onLogout }) {
  const {
    teachers,
    students,
    attendance,
    ibadahRecords,
    approveUsthad,
    rejectUsthad,
    removeTeacher,
    approveStudent,
    rejectStudent,
    showToast
  } = useData();

  // Active module out of the 11 sections:
  // 1. overview, 2. approvals, 3. teachers, 4. students, 5. attendance,
  // 6. checkin, 7. fees, 8. exams, 9. notifications, 10. reports, 11. settings
  const [activeModule, setActiveModule] = useState('overview');
  const [selectedClassFilter, setSelectedClassFilter] = useState('All');

  // Filter isolated data for this madrasa
  const madrasaTeachers = teachers.filter(t => t.madrasa_code === madrasa.code);
  const pendingTeachers = madrasaTeachers.filter(t => t.approvalStatus === 'Pending');
  const activeTeachers = madrasaTeachers.filter(t => t.approvalStatus === 'Approved');

  const madrasaStudents = students.filter(s => s.madrasa_code === madrasa.code);
  const approvedStudents = madrasaStudents.filter(s => s.approvalStatus === 'Approved');

  // Today attendance stats
  const todayStr = new Date().toISOString().split('T')[0];
  const todayAttendance = attendance.filter(a => a.madrasa_code === madrasa.code && a.date === todayStr);
  const presentCount = todayAttendance.filter(a => a.status === 'Present').length;
  const attendanceRate = todayAttendance.length > 0 ? Math.round((presentCount / todayAttendance.length) * 100) : 94;

  // Single Join Link
  const joinLink = `${window.location.origin}/?madrasa=${madrasa.code}&join=true`;

  const handleCopyJoinLink = () => {
    navigator.clipboard.writeText(joinLink);
    showToast('Single Join Link copied to clipboard!');
  };

  const handleShareWhatsAppJoin = () => {
    const text = `Assalamu Alaikum.\n\nHere is the official Registration & Join Link for ${madrasa.name} (${madrasa.code}):\n\n${joinLink}\n\nBoth Usthads and Students can register online using this single link.`;
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  // Distinct classes for filter
  const distinctClasses = ['All', ...new Set(approvedStudents.map(s => `${s.class_name} ${s.division || ''}`.trim()))];

  const displayedStudents = selectedClassFilter === 'All'
    ? sortStudentsBoysFirst(approvedStudents)
    : sortStudentsBoysFirst(approvedStudents.filter(s => `${s.class_name} ${s.division || ''}`.trim() === selectedClassFilter));

  // The 11 Sadar Usthad Section Selector buttons
  const sectionTabs = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'approvals', label: 'Approvals', icon: Clock, badge: pendingTeachers.length },
    { id: 'teachers', label: 'Teachers', icon: Users, badge: activeTeachers.length },
    { id: 'students', label: 'Students', icon: GraduationCap, badge: approvedStudents.length },
    { id: 'attendance', label: 'Attendance', icon: CheckCircle2 },
    { id: 'checkin', label: 'Check-in', icon: UserCheck },
    { id: 'fees', label: 'Fees', icon: DollarSign },
    { id: 'exams', label: 'Exams', icon: Award },
    { id: 'notifications', label: 'Notices', icon: Bell },
    { id: 'reports', label: 'Reports', icon: BookOpen },
    { id: 'settings', label: 'Config', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAF9] pb-16">
      {/* Madrasa Details Card with Parents & Teachers Login + Copy/Share & Sign Out (No separate top banner) */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6">
        <div className="bg-white rounded-3xl p-4 sm:p-6 shadow-sm border border-[#E2ECE6]">
          {/* Top Row: Institution Badges & Sign Out */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-[#064E3B] font-mono text-xs font-black border border-emerald-200">
                {madrasa.code}
              </span>
              <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                District: <strong className="text-slate-800">{madrasa.district}</strong>
              </span>
              <span className="text-[11px] px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-bold border border-emerald-200">
                Sadar Usthad Portal
              </span>
            </div>

            <div className="flex items-center gap-2">
              {pendingTeachers.length > 0 && (
                <button
                  onClick={() => setActiveModule('approvals')}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold animate-pulse flex items-center gap-1 shadow-xs transition"
                >
                  <Clock className="w-3 h-3" />
                  <span>{pendingTeachers.length} Pending Approval{pendingTeachers.length > 1 ? 's' : ''}</span>
                </button>
              )}
              {onLogout && (
                <button
                  onClick={onLogout}
                  title="Sign Out of Sadar Portal"
                  className="flex items-center gap-1 px-3 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              )}
            </div>
          </div>

          {/* Madrasa Name & Sadar Contact */}
          <div className="mt-3.5">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-snug">
              {madrasa.name}
            </h1>
            <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>Sadar Usthad: <strong className="text-slate-800">{madrasa.sadar_name}</strong></span>
              <span className="hidden sm:inline text-slate-300">•</span>
              <span>Contact Phone: <strong className="text-slate-700">{madrasa.phone}</strong></span>
            </p>
          </div>

          {/* Parents & Teachers Login + Copy/Share Row (Merged into Madrasa Card) */}
          <div className="mt-4 pt-3 border-t border-slate-100 bg-[#F2F8F4] p-3 sm:p-4 rounded-2xl border border-[#E2ECE6] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <Share2 className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-extrabold text-slate-900 text-xs sm:text-sm">
                    Parents & Teachers Login
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200">
                    Universal Link
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 leading-tight mt-0.5">
                  Share this single link with Teachers, Students & Parents to join or login to this Madrasa.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleCopyJoinLink}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs border border-slate-200 transition shadow-xs"
              >
                <Copy className="w-3.5 h-3.5 text-slate-600" />
                <span>Copy Link</span>
              </button>
              <button
                onClick={handleShareWhatsAppJoin}
                className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#071326] font-black text-xs transition shadow-xs"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            </div>
          </div>
        </div>

        {/* COMPACT 11-BUTTON SECTION SELECTOR (Single Compact Container, Mobile-Friendly) */}
        <div className="mt-4 bg-white rounded-2xl p-2 sm:p-2.5 shadow-sm border border-[#E2ECE6]">
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-11 gap-1.5">
            {sectionTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeModule === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveModule(tab.id)}
                  className={`relative flex flex-col items-center justify-center gap-1 py-2 px-1 sm:px-1.5 rounded-xl text-[10px] sm:text-[11px] font-bold transition text-center whitespace-nowrap ${
                    isActive
                      ? 'bg-[#064E3B] text-white shadow-sm ring-1 ring-emerald-500'
                      : 'bg-slate-50 hover:bg-emerald-50/70 text-slate-700 hover:text-emerald-950 border border-slate-200/70'
                  }`}
                >
                  <div className="relative flex items-center justify-center">
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#22C55E]' : 'text-slate-500'}`} />
                    {tab.badge !== undefined && tab.badge > 0 && (
                      <span
                        className={`absolute -top-1.5 -right-2.5 px-1 py-0.2 rounded-full text-[8.5px] font-black leading-none ${
                          isActive
                            ? 'bg-[#22C55E] text-[#071326]'
                            : tab.id === 'approvals'
                            ? 'bg-amber-500 text-white'
                            : 'bg-emerald-700 text-white'
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </div>
                  <span className="leading-tight">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* MODULE 1: Overview */}
        {activeModule === 'overview' && (
          <div className="mt-4 sm:mt-6 space-y-4 sm:space-y-6">
            {/* Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE6] shadow-sm">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Students</span>
                <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{approvedStudents.length}</div>
                <div className="text-[10px] sm:text-[11px] text-emerald-600 font-semibold mt-1">
                  Capacity: {madrasa.student_limit || 500}
                </div>
              </div>

              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE6] shadow-sm">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Active Usthads</span>
                <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{activeTeachers.length}</div>
                <div className="text-[10px] sm:text-[11px] text-slate-500 mt-1">
                  {pendingTeachers.length} pending approval
                </div>
              </div>

              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE6] shadow-sm">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Fee Collection</span>
                <div className="text-2xl sm:text-3xl font-black text-emerald-700 mt-1">{madrasa.fee_collection_rate || 92}%</div>
                <div className="text-[10px] sm:text-[11px] text-emerald-600 font-semibold mt-1">Target 95% this term</div>
              </div>

              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE6] shadow-sm">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Attendance Rate</span>
                <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{attendanceRate}%</div>
                <div className="text-[10px] sm:text-[11px] text-emerald-600 font-semibold mt-1">Today's live mark rate</div>
              </div>
            </div>

            {/* Pending Approvals Alert Banner */}
            {pendingTeachers.length > 0 && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-amber-500 text-white shrink-0">
                    <Clock className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-amber-900 text-sm">
                      {pendingTeachers.length} Usthad Registration{pendingTeachers.length > 1 ? 's' : ''} Awaiting Approval
                    </h4>
                    <p className="text-xs text-amber-700 mt-0.5">
                      New Usthads registered using the Join Link and selected their teaching classes. Approve them to activate their portals.
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveModule('approvals')}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shrink-0 transition"
                >
                  Review Approvals
                </button>
              </div>
            )}

            {/* Quick Access to Usthads */}
            <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Active Usthads & Class Rosters</h3>
                  <p className="text-xs text-slate-500">Sadar Usthad can inspect any Usthad's page directly</p>
                </div>
                <button
                  onClick={() => setActiveModule('teachers')}
                  className="text-xs font-bold text-emerald-700 hover:underline flex items-center gap-1"
                >
                  View All <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeTeachers.map(teacher => (
                  <div key={teacher.id} className="p-4 rounded-xl border border-slate-200 bg-[#F2F8F4] flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-bold text-slate-900 text-sm">{teacher.name}</h4>
                          <p className="text-xs text-slate-500">s/o {teacher.father_name || 'N/A'}</p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          Active
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {teacher.classes?.map((c, i) => (
                          <span key={i} className="px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-emerald-900 text-[11px] font-semibold">
                            {c.class_name} {c.division && c.division !== 'None' ? `Div ${c.division}` : ''}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-emerald-200/60 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500 truncate">{teacher.phone}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {/* Sadar Usthad Access to Any Usthad's Page */}
                        <button
                          onClick={() => onNavigate({
                            view: 'teacher',
                            madrasaCode: madrasa.code,
                            teacherId: teacher.id,
                            isSadarViewing: true
                          })}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#064E3B] hover:bg-[#042F24] text-white text-xs font-bold transition shadow-xs"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Open Page</span>
                        </button>
                        {/* Remove Usthad button */}
                        <button
                          onClick={() => {
                            if (window.confirm(`Are you sure you want to remove Usthad ${teacher.name} from ${madrasa.name}?`)) {
                              removeTeacher(teacher.id, teacher.name);
                            }
                          }}
                          title="Remove Usthad from Madrasa"
                          className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition border border-red-200"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* MODULE 2: Pending Usthad Approvals Queue */}
        {activeModule === 'approvals' && (
          <div className="mt-4 sm:mt-6 bg-white rounded-2xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Pending Usthad Registrations</h3>
                <p className="text-xs text-slate-500">
                  Usthads who submitted their details and class assignments through the Single Join Link.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-xs">
                {pendingTeachers.length} Pending
              </span>
            </div>

            {pendingTeachers.length === 0 ? (
              <div className="p-8 text-center text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                <h4 className="font-bold text-slate-700">All Usthad Approvals Cleared</h4>
                <p className="text-xs text-slate-500 mt-1">There are no pending Usthad registration requests at this time.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {pendingTeachers.map((tch) => (
                  <div key={tch.id} className="p-5 rounded-2xl border border-amber-200 bg-amber-50/40 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-mono text-[10px] font-bold">
                          REGISTRATION REQUEST
                        </span>
                        <span className="text-xs text-slate-400">
                          {new Date(tch.created_at || Date.now()).toLocaleDateString()}
                        </span>
                      </div>
                      <h4 className="text-base font-bold text-slate-900 mt-1">{tch.name}</h4>
                      <p className="text-xs text-slate-600">
                        Father's Name: <strong className="text-slate-800">{tch.father_name}</strong> | Phone: <strong className="text-slate-800">{tch.phone}</strong>
                      </p>

                      <div className="mt-2 flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-700">Assigned Classes & Divisions:</span>
                        <div className="flex flex-wrap gap-1">
                          {tch.classes?.map((c, i) => (
                            <span key={i} className="px-2 py-0.5 rounded-md bg-white border border-amber-200 text-amber-900 text-xs font-bold">
                              {c.class_name} {c.division && c.division !== 'None' ? `Div ${c.division}` : ''}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => approveUsthad(tch.id)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-sm transition"
                      >
                        <Check className="w-4 h-4 text-[#22C55E]" />
                        <span>Approve & Activate</span>
                      </button>

                      <button
                        onClick={() => rejectUsthad(tch.id)}
                        className="flex items-center gap-1 px-3 py-2 rounded-xl bg-red-100 hover:bg-red-200 text-red-700 font-semibold text-xs transition"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* MODULE 3: Teachers Directory & Inspection */}
        {activeModule === 'teachers' && (
          <div className="mt-4 sm:mt-6 bg-white rounded-2xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Faculty & Usthads ({activeTeachers.length})</h3>
                <p className="text-xs text-slate-500">
                  Approved teaching staff. Sadar Usthad can open and supervise each Usthad's dedicated portal.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeTeachers.map((teacher) => (
                <div key={teacher.id} className="p-5 rounded-2xl border border-slate-200 bg-white hover:border-emerald-300 transition flex flex-col justify-between shadow-sm">
                  <div>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#064E3B] flex items-center justify-center font-bold text-sm">
                          {teacher.name?.charAt(0) || 'U'}
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-900 text-sm">{teacher.name}</h4>
                          <p className="text-[11px] text-slate-500">s/o {teacher.father_name}</p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-[10px] font-bold border border-emerald-200">
                        Active
                      </span>
                    </div>

                    <div className="mt-4 text-xs space-y-1 text-slate-600">
                      <div>Contact: <span className="font-semibold text-slate-800">{teacher.phone}</span></div>
                      <div className="pt-2">
                        <span className="text-[11px] font-semibold text-slate-500 block mb-1">Teaching Classes:</span>
                        <div className="flex flex-wrap gap-1">
                          {teacher.classes?.map((c, i) => (
                            <span key={i} className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-900 text-xs font-semibold border border-emerald-100">
                              {c.class_name} {c.division && c.division !== 'None' ? `Div ${c.division}` : ''}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[10px] text-slate-400 font-mono">ID: {teacher.id}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onNavigate({
                          view: 'teacher',
                          madrasaCode: madrasa.code,
                          teacherId: teacher.id,
                          isSadarViewing: true
                        })}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white text-xs font-bold transition shadow-sm"
                      >
                        <Eye className="w-3.5 h-3.5 text-emerald-300" />
                        <span>Open Usthad Page</span>
                      </button>

                      <button
                        onClick={() => {
                          if (window.confirm(`Are you sure you want to remove Usthad ${teacher.name} from this Madrasa? This will delete their faculty record.`)) {
                            removeTeacher(teacher.id, teacher.name);
                          }
                        }}
                        title="Remove Usthad"
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition border border-red-200"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MODULE 4: Students (Strict Boys-First then Girls Roll Number Sorting) */}
        {activeModule === 'students' && (
          <div className="mt-4 sm:mt-6 bg-white rounded-2xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Student Directory ({displayedStudents.length})</h3>
                <p className="text-xs text-slate-500">
                  Sorted strictly by <strong>Boys first (Roll 1, 2...)</strong> followed by <strong>Girls (Roll 1, 2...)</strong>.
                </p>
              </div>

              {/* Class Filter Dropdown */}
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-slate-400" />
                <span className="text-xs font-semibold text-slate-600">Filter Class:</span>
                <select
                  value={selectedClassFilter}
                  onChange={(e) => setSelectedClassFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold focus:ring-2 focus:ring-[#10B981] outline-none bg-white"
                >
                  {distinctClasses.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                    <th className="py-3 px-4">Roll #</th>
                    <th className="py-3 px-4">Gender</th>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4">Class & Div</th>
                    <th className="py-3 px-4">Parent Name</th>
                    <th className="py-3 px-4">Phone</th>
                    <th className="py-3 px-4">Assigned Usthad</th>
                    <th className="py-3 px-4 text-right">Student Portal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedStudents.map((st) => {
                    const isBoy = (st.gender || '').toLowerCase() === 'boy';
                    const assignedUsthad = teachers.find(t => t.id === st.usthad_id);

                    return (
                      <tr key={st.id} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4 font-mono font-bold text-slate-900">
                          #{st.roll_number}
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            isBoy ? 'bg-blue-100 text-blue-800' : 'bg-pink-100 text-pink-800'
                          }`}>
                            {st.gender}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-bold text-slate-900">
                          {st.name}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-700">
                          {st.class_name} {st.division && st.division !== 'None' ? `Div ${st.division}` : ''}
                        </td>
                        <td className="py-3 px-4 text-slate-600">{st.parent_name || 'N/A'}</td>
                        <td className="py-3 px-4 font-mono text-slate-600">{st.phone}</td>
                        <td className="py-3 px-4 text-emerald-900 font-medium">
                          {assignedUsthad?.name || 'Class Usthad'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => onNavigate({
                              view: 'student',
                              madrasaCode: madrasa.code,
                              studentId: st.id
                            })}
                            className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-emerald-100 text-emerald-900 font-bold text-xs transition"
                          >
                            Open Portal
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

        {/* MODULE 5: Attendance */}
        {activeModule === 'attendance' && (
          <div className="mt-4 sm:mt-6 bg-white rounded-2xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-1">Madrasa Attendance Records</h3>
            <p className="text-xs text-slate-500 mb-6">Real-time attendance logs synchronized from class Usthads.</p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-100">
                <span className="text-xs font-bold text-emerald-800">Total Present Today</span>
                <div className="text-2xl font-black text-[#064E3B] mt-1">{presentCount} Students</div>
              </div>
              <div className="p-4 rounded-xl bg-red-50 border border-red-100">
                <span className="text-xs font-bold text-red-800">Total Absent Today</span>
                <div className="text-2xl font-black text-red-700 mt-1">
                  {todayAttendance.length - presentCount} Students
                </div>
              </div>
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-100">
                <span className="text-xs font-bold text-blue-800">Recorded Rate</span>
                <div className="text-2xl font-black text-blue-900 mt-1">{attendanceRate}%</div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold">
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Student</th>
                    <th className="py-2.5 px-4">Class</th>
                    <th className="py-2.5 px-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attendance.filter(a => a.madrasa_code === madrasa.code).slice(0, 15).map(att => {
                    const st = students.find(s => s.id === att.student_id);
                    return (
                      <tr key={att.id}>
                        <td className="py-2.5 px-4 font-mono text-slate-600">{att.date}</td>
                        <td className="py-2.5 px-4 font-bold text-slate-900">{st?.name || att.student_id}</td>
                        <td className="py-2.5 px-4 text-slate-600">{att.class_name} {att.division}</td>
                        <td className="py-2.5 px-4">
                          <span className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                            att.status === 'Present' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                          }`}>
                            {att.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Other modules: Teacher Check-in, Fees, Exams, Notifications, Reports, Settings */}
        {['checkin', 'fees', 'exams', 'notifications', 'reports', 'settings'].includes(activeModule) && (
          <div className="mt-4 sm:mt-6 bg-white rounded-2xl p-6 sm:p-8 border border-[#E2ECE6] shadow-sm text-center">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#064E3B] flex items-center justify-center mx-auto mb-3">
              {activeModule === 'checkin' && <UserCheck className="w-7 h-7" />}
              {activeModule === 'fees' && <DollarSign className="w-7 h-7" />}
              {activeModule === 'exams' && <Award className="w-7 h-7" />}
              {activeModule === 'notifications' && <Bell className="w-7 h-7" />}
              {activeModule === 'reports' && <BookOpen className="w-7 h-7" />}
              {activeModule === 'settings' && <Settings className="w-7 h-7" />}
            </div>
            <h3 className="text-lg font-bold text-slate-900 capitalize">
              {activeModule === 'checkin' ? 'Teacher Check-in & Biometrics' : activeModule === 'settings' ? 'Madrasa Configuration & Rules' : activeModule} Management
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
              Active module for {madrasa.name}. All records and updates sync continuously with Google Cloud Firestore.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
