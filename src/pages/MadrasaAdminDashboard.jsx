import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import { sortStudentsBoysFirst } from '../utils/sorting';
import {
  School, Users, GraduationCap, CheckCircle2, XCircle, Share2, Copy,
  ExternalLink, UserCheck, Clock, BookOpen, Award, Bell, Settings,
  Calendar, DollarSign, BarChart3, ChevronRight, ArrowLeft, Filter,
  Phone, UserPlus, Check, Eye, Trash2, Home, Sparkles, CreditCard,
  FileText, ShieldCheck, Heart, Plus, Search, Receipt
} from 'lucide-react';

export default function MadrasaAdminDashboard({ madrasa, onNavigate }) {
  const {
    teachers,
    students,
    attendance,
    ibadahRecords,
    fees = [],
    approveUsthad,
    rejectUsthad,
    removeTeacher,
    approveStudent,
    rejectStudent,
    createFee,
    updateFeePayment,
    deleteFee,
    showToast
  } = useData();

  // Active module:
  // Bottom 5: 'home', 'approvals', 'teachers', 'students', 'fees'
  // Home 7 modules: 'attendance', 'checkin', 'exams', 'notifications', 'reports', 'settings', 'ibadah'
  const [activeModule, setActiveModule] = useState('home');

  // Dedicated class/division window selection for Students view (null = show assigned class grid)
  const [selectedClassKey, setSelectedClassKey] = useState(null);

  // Fee modal and state
  const [showFeeModal, setShowFeeModal] = useState(false);
  const [feeTitle, setFeeTitle] = useState('');
  const [feeAmount, setFeeAmount] = useState('');
  const [feeDesc, setFeeDesc] = useState('');
  const [feeDueDate, setFeeDueDate] = useState('');
  const [selectedClassesForFee, setSelectedClassesForFee] = useState([]);
  const [selectedFeeFilter, setSelectedFeeFilter] = useState('all');
  const [selectedClassFilterForFee, setSelectedClassFilterForFee] = useState('all');
  const [feeSearchQuery, setFeeSearchQuery] = useState('');

  // Filter isolated data for this madrasa, strictly excluding removed records
  const madrasaTeachers = teachers.filter(t => t.madrasa_code === madrasa.code && t.status !== 'Removed');
  const pendingTeachers = madrasaTeachers.filter(t => t.approvalStatus === 'Pending');
  const activeTeachers = madrasaTeachers.filter(t => t.approvalStatus === 'Approved');

  const madrasaStudents = students.filter(s => s.madrasa_code === madrasa.code && s.status !== 'Removed');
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

  // DYNAMICALLY COLLECT UNIQUE ASSIGNED / REGISTERED CLASSES & DIVISIONS ONLY:
  // No static or hardcoded classes! Only classes assigned to Usthads or registered students appear here.
  const assignedClassMap = new Map();

  // 1. From active teachers' assigned classes
  activeTeachers.forEach(tch => {
    (tch.classes || []).forEach(c => {
      if (!c || !c.class_name) return;
      const rawClass = c.class_name.trim();
      const rawDiv = (c.division || 'None').trim();
      const isPlus = rawClass === '+1' || rawClass === '+2' || rawClass === 'Class +1' || rawClass === 'Class +2';
      const classNum = isPlus ? rawClass.replace(/^Class\s*/i, '').trim() : rawClass.replace(/^Class\s*/i, '').trim();
      const normalizedClass = isPlus ? classNum : (classNum ? `Class ${classNum}` : rawClass);
      const normalizedDiv = (!rawDiv || rawDiv.toLowerCase() === 'none') ? 'None' : rawDiv.toUpperCase();
      const key = `${normalizedClass.toLowerCase()}___${normalizedDiv.toLowerCase()}`;

      if (!assignedClassMap.has(key)) {
        assignedClassMap.set(key, {
          key,
          class_name: normalizedClass,
          raw_class: rawClass,
          class_number: classNum || rawClass,
          division: normalizedDiv,
          display_label: normalizedDiv !== 'None' ? `${classNum || rawClass} ${normalizedDiv}` : (classNum || rawClass),
          full_label: normalizedDiv !== 'None' ? `${normalizedClass} Div ${normalizedDiv}` : normalizedClass,
          usthads: [tch.name],
          usthad_ids: [tch.id]
        });
      } else {
        const existing = assignedClassMap.get(key);
        if (!existing.usthads.includes(tch.name)) {
          existing.usthads.push(tch.name);
          existing.usthad_ids.push(tch.id);
        }
      }
    });
  });

  // 2. Also check approved students in this madrasa
  approvedStudents.forEach(st => {
    if (!st || !st.class_name) return;
    const rawClass = st.class_name.trim();
    const rawDiv = (st.division || 'None').trim();
    const isPlus = rawClass === '+1' || rawClass === '+2' || rawClass === 'Class +1' || rawClass === 'Class +2';
    const classNum = isPlus ? rawClass.replace(/^Class\s*/i, '').trim() : rawClass.replace(/^Class\s*/i, '').trim();
    const normalizedClass = isPlus ? classNum : (classNum ? `Class ${classNum}` : rawClass);
    const normalizedDiv = (!rawDiv || rawDiv.toLowerCase() === 'none') ? 'None' : rawDiv.toUpperCase();
    const key = `${normalizedClass.toLowerCase()}___${normalizedDiv.toLowerCase()}`;

    if (!assignedClassMap.has(key)) {
      const assignedUsthad = teachers.find(t => t.id === st.usthad_id);
      assignedClassMap.set(key, {
        key,
        class_name: normalizedClass,
        raw_class: rawClass,
        class_number: classNum || rawClass,
        division: normalizedDiv,
        display_label: normalizedDiv !== 'None' ? `${classNum || rawClass} ${normalizedDiv}` : (classNum || rawClass),
        full_label: normalizedDiv !== 'None' ? `${normalizedClass} Div ${normalizedDiv}` : normalizedClass,
        usthads: assignedUsthad ? [assignedUsthad.name] : ['Assigned Usthad'],
        usthad_ids: assignedUsthad ? [assignedUsthad.id] : []
      });
    }
  });

  // Sort assigned classes strictly: Class 1-10 (1-10), then +1 (11), then +2 (12), then division ascending
  const parseClassSortOrder = (item) => {
    const raw = (item.class_number || item.class_name || '').toString().trim();
    if (raw === '+1' || raw === 'Class +1') return 11;
    if (raw === '+2' || raw === 'Class +2') return 12;
    return parseInt(raw.replace(/\D/g, '')) || 0;
  };

  const assignedClassesList = Array.from(assignedClassMap.values()).sort((a, b) => {
    const numA = parseClassSortOrder(a);
    const numB = parseClassSortOrder(b);
    if (numA !== numB) return numA - numB;
    const divA = a.division === 'None' ? '' : a.division;
    const divB = b.division === 'None' ? '' : b.division;
    return divA.localeCompare(divB);
  });

  // Active selected class item if inside a dedicated class window
  const selectedClassItem = selectedClassKey ? assignedClassesList.find(c => c.key === selectedClassKey) : null;

  // Filter students for the selected class/division
  const selectedClassStudents = selectedClassItem
    ? approvedStudents.filter(s => {
        const sRaw = (s.class_name || '').trim();
        const isSPlus = sRaw === '+1' || sRaw === '+2' || sRaw === 'Class +1' || sRaw === 'Class +2';
        const sClassNum = isSPlus ? sRaw.replace(/^Class\s*/i, '').trim() : sRaw.replace(/^Class\s*/i, '').trim();
        const matchClass = sClassNum.toLowerCase() === selectedClassItem.class_number.toLowerCase() ||
                           sRaw.toLowerCase() === selectedClassItem.class_name.toLowerCase();
        const sDiv = (s.division || 'None').trim().toUpperCase();
        const targetDiv = selectedClassItem.division.toUpperCase();
        return matchClass && (sDiv === targetDiv || (targetDiv === 'NONE' && (sDiv === '' || sDiv === 'NONE')));
      })
    : [];
  const sortedSelectedClassStudents = sortStudentsBoysFirst(selectedClassStudents);
  const selectedBoys = sortedSelectedClassStudents.filter(s => (s.gender || '').toLowerCase() === 'boy');
  const selectedGirls = sortedSelectedClassStudents.filter(s => (s.gender || '').toLowerCase() === 'girl');

  // DYNAMIC LIVE FEE CALCULATIONS & LOGIC
  const madrasaFees = fees.filter(f => f.madrasa_code === madrasa.code);

  const isStudentApplicableForFee = (fee, student) => {
    if (!fee.applicable_classes || fee.applicable_classes.length === 0 || fee.applicable_classes.includes('all')) {
      return true;
    }
    const sRaw = (student.class_name || '').trim();
    const isSPlus = sRaw === '+1' || sRaw === '+2' || sRaw === 'Class +1' || sRaw === 'Class +2';
    const sClassNum = isSPlus ? sRaw.replace(/^Class\s*/i, '').trim() : sRaw.replace(/^Class\s*/i, '').trim();
    const sNormalized = isSPlus ? sClassNum : (sClassNum ? `Class ${sClassNum}` : sRaw);
    const sDiv = (!student.division || student.division.toLowerCase() === 'none') ? 'None' : student.division.toUpperCase();
    const sKey = `${sNormalized.toLowerCase()}___${sDiv.toLowerCase()}`;

    return fee.applicable_classes.some(cKey => {
      const k = cKey.toLowerCase();
      return k === sKey ||
             k === sNormalized.toLowerCase() ||
             k === `${sNormalized.toLowerCase()} ${sDiv.toLowerCase()}`;
    });
  };

  let totalFeeDemand = 0;
  let totalFeeCollected = 0;
  let totalApplicableDuesCount = 0;
  let paidDuesCount = 0;

  madrasaFees.forEach(fee => {
    approvedStudents.forEach(st => {
      if (isStudentApplicableForFee(fee, st)) {
        totalFeeDemand += fee.amount;
        totalApplicableDuesCount++;
        if (fee.payments?.[st.id]?.status === 'Paid') {
          totalFeeCollected += fee.amount;
          paidDuesCount++;
        }
      }
    });
  });

  const pendingFeeDues = totalFeeDemand - totalFeeCollected;
  const liveCollectionRate = totalFeeDemand > 0 ? Math.round((totalFeeCollected / totalFeeDemand) * 100) : 100;

  const handleToggleClassForFee = (classKey) => {
    setSelectedClassesForFee(prev => 
      prev.includes(classKey) ? prev.filter(k => k !== classKey) : [...prev, classKey]
    );
  };

  const handleSelectAllClassesForFee = () => {
    setSelectedClassesForFee(assignedClassesList.map(c => c.key));
  };

  const handleDeselectAllClassesForFee = () => {
    setSelectedClassesForFee([]);
  };

  const handleCreateFeeSubmit = async (e) => {
    e.preventDefault();
    if (!feeTitle.trim() || !feeAmount || Number(feeAmount) <= 0) {
      showToast('Please enter a valid fee title and amount', 'error');
      return;
    }
    if (selectedClassesForFee.length === 0) {
      showToast('Please select at least one class for this fee', 'error');
      return;
    }

    const payload = {
      madrasa_code: madrasa.code,
      title: feeTitle.trim(),
      amount: Number(feeAmount),
      description: feeDesc.trim() || 'General Fee Installment',
      due_date: feeDueDate || 'Term Due',
      applicable_classes: selectedClassesForFee,
      created_by: madrasa.sadar_name || 'Sadar Usthad',
      created_by_role: 'sadar',
      creator_id: madrasa.code
    };

    const res = await createFee(payload);
    if (res.success) {
      setShowFeeModal(false);
      setFeeTitle('');
      setFeeAmount('');
      setFeeDesc('');
      setFeeDueDate('');
      setSelectedClassesForFee([]);
    }
  };

  const filteredStudentsForFeeView = approvedStudents.filter(st => {
    if (selectedClassFilterForFee !== 'all') {
      const sRaw = (st.class_name || '').trim();
      const isSPlus = sRaw === '+1' || sRaw === '+2' || sRaw === 'Class +1' || sRaw === 'Class +2';
      const sClassNum = isSPlus ? sRaw.replace(/^Class\s*/i, '').trim() : sRaw.replace(/^Class\s*/i, '').trim();
      const sNormalized = isSPlus ? sClassNum : (sClassNum ? `Class ${sClassNum}` : sRaw);
      const sDiv = (!st.division || st.division.toLowerCase() === 'none') ? 'None' : st.division.toUpperCase();
      const sKey = `${sNormalized.toLowerCase()}___${sDiv.toLowerCase()}`;
      if (sKey !== selectedClassFilterForFee.toLowerCase()) return false;
    }
    if (feeSearchQuery.trim()) {
      const q = feeSearchQuery.toLowerCase();
      const matchName = (st.name || '').toLowerCase().includes(q);
      const matchRoll = (st.roll_number || '').toString().includes(q);
      const matchParent = (st.parent_name || '').toLowerCase().includes(q);
      const matchPhone = (st.phone || '').includes(q);
      return matchName || matchRoll || matchParent || matchPhone;
    }
    return true;
  });

  // Bottom 5 fixed buttons
  const bottomNavItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'approvals', label: 'Approvals', icon: Clock, badge: pendingTeachers.length, badgeColor: 'bg-amber-500' },
    { id: 'teachers', label: 'Teachers', icon: Users, badge: activeTeachers.length, badgeColor: 'bg-emerald-600' },
    { id: 'students', label: 'Students', icon: GraduationCap, badge: approvedStudents.length, badgeColor: 'bg-emerald-600' },
    { id: 'fees', label: 'Fees', icon: DollarSign },
  ];

  // The 7 Home View Dedicated Section Buttons
  const homeModules = [
    {
      id: 'attendance',
      title: 'Attendance',
      desc: 'Live daily tracking & student roll-call records',
      icon: CheckCircle2,
      badge: `${attendanceRate}% Today`,
      accent: 'emerald'
    },
    {
      id: 'checkin',
      title: 'Teacher Check-in',
      desc: 'Usthad daily punch, arrival logs & biometric sign-in',
      icon: UserCheck,
      badge: `${activeTeachers.length} Active`,
      accent: 'teal'
    },
    {
      id: 'exams',
      title: 'Exams & Marks',
      desc: 'Term examinations, grading registers & mark sheets',
      icon: Award,
      badge: 'Mid-Term',
      accent: 'amber'
    },
    {
      id: 'notifications',
      title: 'Notices & Circulars',
      desc: 'Send urgent broadcasts to parents & faculty members',
      icon: Bell,
      badge: 'Broadcast',
      accent: 'blue'
    },
    {
      id: 'reports',
      title: 'Academic Reports',
      desc: 'Progress cards, attendance sheets & batch analytics',
      icon: BookOpen,
      badge: 'PDF / Export',
      accent: 'indigo'
    },
    {
      id: 'settings',
      title: 'Madrasa Config',
      desc: 'Academic year, timing rules, holidays & general settings',
      icon: Settings,
      badge: 'Configure',
      accent: 'slate'
    },
    {
      id: 'ibadah',
      title: 'Ibadah & Daily Habits',
      desc: 'Daily prayer tracker, Quran recitation & Adab monitoring',
      icon: Heart,
      badge: 'Spiritual',
      accent: 'rose'
    }
  ];

  return (
    <div className="min-h-screen bg-[#F8FAF9] pb-24 md:pb-12">
      {/* Sleek Fixed / Sticky Top Header Section */}
      <div className="sticky top-14 sm:top-16 z-30 bg-[#F8FAF9]/95 backdrop-blur-md border-b border-[#E2ECE6]/80 shadow-2xs py-2 sm:py-2.5">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-2">
          {/* Compact Madrasa Header with Universal Link moved Upward */}
          <div className="bg-white rounded-2xl p-3 sm:p-3.5 shadow-2xs border border-[#E2ECE6]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3">
              {/* Left Side: Badges + Madrasa Name + Sadar Usthad Info */}
              <div className="min-w-0 flex-1">
                {/* Badges + Pending Approval Badge */}
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-[#064E3B] font-mono text-[11px] font-black border border-emerald-200">
                    {madrasa.code}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200">
                    District: <strong className="text-slate-800">{madrasa.district}</strong>
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 font-bold border border-emerald-200">
                    Sadar Usthad Portal
                  </span>
                  {pendingTeachers.length > 0 && (
                    <button
                      onClick={() => {
                        setActiveModule('approvals');
                        setSelectedClassKey(null);
                      }}
                      className="px-2 py-0.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold animate-pulse flex items-center gap-1 shadow-2xs transition cursor-pointer"
                    >
                      <Clock className="w-3 h-3" />
                      <span>{pendingTeachers.length} Pending Approval{pendingTeachers.length > 1 ? 's' : ''}</span>
                    </button>
                  )}
                </div>

                {/* Madrasa Name & Sadar Contact */}
                <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-snug">
                    {madrasa.name}
                  </h1>
                  <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>Sadar Usthad: <strong className="text-slate-800">{madrasa.sadar_name}</strong></span>
                    <span className="hidden sm:inline text-slate-300">•</span>
                    <span>Contact Phone: <strong className="text-slate-700">{madrasa.phone}</strong></span>
                  </p>
                </div>
              </div>

              {/* Right Side: Parents & Teachers Login + Copy Link & Share */}
              <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                <div className="flex items-center gap-1.5 sm:gap-2 bg-[#F2F8F4] px-2.5 py-1.5 rounded-xl border border-emerald-200/70">
                  <div className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <Share2 className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-1.5">
                    <span className="font-extrabold text-slate-900 text-xs leading-none">
                      Parents & Teachers Login
                    </span>
                    <span className="hidden sm:inline-block text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200">
                      Universal Link
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 ml-1">
                    <button
                      onClick={handleCopyJoinLink}
                      className="flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs whitespace-nowrap border border-slate-200 transition shadow-2xs cursor-pointer"
                      title="Copy Universal Join Link"
                    >
                      <Copy className="w-3 h-3 text-slate-600" />
                      <span>Copy Link</span>
                    </button>
                    <button
                      onClick={handleShareWhatsAppJoin}
                      className="flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#071326] font-black text-xs whitespace-nowrap transition shadow-2xs cursor-pointer"
                      title="Share via WhatsApp"
                    >
                      <Share2 className="w-3 h-3" />
                      <span>Share</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* DESKTOP & TABLET PRIMARY NAVIGATION STRIP (Visible on md/lg screens, hidden on mobile) */}
          <div className="hidden md:flex items-center justify-between bg-white rounded-xl p-1.5 shadow-2xs border border-[#E2ECE6]">
            <div className="flex items-center gap-1.5 w-full">
              {bottomNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveModule(item.id);
                      setSelectedClassKey(null);
                    }}
                    className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
                      isActive
                        ? 'bg-[#064E3B] text-white shadow-xs ring-1 ring-emerald-500'
                        : 'bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-950 border border-slate-200/60'
                    }`}
                  >
                    <div className="relative flex items-center">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#22C55E]' : 'text-slate-500'}`} />
                      {item.badge !== undefined && item.badge > 0 && (
                        <span
                          className={`ml-1.5 px-1.5 py-0.2 rounded-full text-[10px] font-black leading-tight ${
                            isActive
                              ? 'bg-[#22C55E] text-[#071326]'
                              : item.badgeColor || 'bg-emerald-600 text-white'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-4">
        {/* Back to Home Header when inside a dedicated module */}
        {activeModule !== 'home' && (
          <div className="mb-3 sm:mb-4 flex items-center justify-between bg-white px-3.5 py-2 rounded-xl border border-[#E2ECE6] shadow-2xs">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setActiveModule('home');
                  setSelectedClassKey(null);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-emerald-100 text-slate-800 hover:text-emerald-950 font-bold text-xs transition cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Home</span>
              </button>
              <span className="text-slate-300">/</span>
              <span className="text-xs font-bold text-slate-900 capitalize">
                {activeModule === 'checkin'
                  ? 'Teacher Check-in'
                  : activeModule === 'settings'
                  ? 'Madrasa Config'
                  : activeModule === 'ibadah'
                  ? 'Ibadah & Habits'
                  : activeModule}
              </span>
            </div>

            <span className="text-[10.5px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
              Focused View
            </span>
          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 1: HOME (Dashboard KPIs + 7 Section Buttons + Active Faculty preview) */}
        {/* ========================================================================= */}
        {activeModule === 'home' && (
          <div className="mt-4 sm:mt-6 space-y-4 sm:space-y-6">
            {/* Stat Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <div
                onClick={() => {
                  setActiveModule('students');
                  setSelectedClassKey(null);
                }}
                className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE6] shadow-sm hover:border-emerald-300 cursor-pointer transition"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Students</span>
                  <GraduationCap className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{approvedStudents.length}</div>
                <div className="text-[10px] sm:text-[11px] text-emerald-600 font-semibold mt-1">
                  Capacity: {madrasa.student_limit || 500}
                </div>
              </div>

              <div
                onClick={() => {
                  setActiveModule('teachers');
                  setSelectedClassKey(null);
                }}
                className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE6] shadow-sm hover:border-emerald-300 cursor-pointer transition"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Active Usthads</span>
                  <Users className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{activeTeachers.length}</div>
                <div className="text-[10px] sm:text-[11px] text-slate-500 mt-1">
                  {pendingTeachers.length} pending approval
                </div>
              </div>

              <div
                onClick={() => {
                  setActiveModule('fees');
                  setSelectedClassKey(null);
                }}
                className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE6] shadow-sm hover:border-emerald-300 cursor-pointer transition"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Fee Collection</span>
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                </div>
                <div className="text-2xl sm:text-3xl font-black text-emerald-700 mt-1">
                  {totalFeeDemand > 0 ? `${liveCollectionRate}%` : '100%'}
                </div>
                <div className="text-[10px] sm:text-[11px] text-emerald-600 font-semibold mt-1">
                  {totalFeeDemand > 0
                    ? `₹ ${totalFeeCollected.toLocaleString('en-IN')} of ₹ ${totalFeeDemand.toLocaleString('en-IN')}`
                    : 'No active dues'}
                </div>
              </div>

              <div
                onClick={() => {
                  setActiveModule('attendance');
                  setSelectedClassKey(null);
                }}
                className="bg-white rounded-2xl p-4 sm:p-5 border border-[#E2ECE6] shadow-sm hover:border-emerald-300 cursor-pointer transition"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Attendance Rate</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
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
                  onClick={() => {
                    setActiveModule('approvals');
                    setSelectedClassKey(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shrink-0 transition"
                >
                  Review Approvals
                </button>
              </div>
            )}

            {/* ========================================================================= */}
            {/* THE 7 DEDICATED SECTION BUTTONS ON HOME VIEW */}
            {/* ========================================================================= */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Institution Management Modules</h3>
                  <p className="text-xs text-slate-500">Tap any module button to open its dedicated view</p>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                  7 Core Modules
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                {homeModules.map((m) => {
                  const Icon = m.icon;
                  return (
                    <button
                      key={m.id}
                      onClick={() => {
                        setActiveModule(m.id);
                        setSelectedClassKey(null);
                      }}
                      className="group p-4 rounded-2xl bg-[#F8FAF9] hover:bg-[#EAF3EE] border border-slate-200/80 hover:border-emerald-300 transition text-left flex flex-col justify-between shadow-2xs hover:shadow-sm"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-3">
                          <div className="w-9 h-9 rounded-xl bg-white group-hover:bg-[#064E3B] text-emerald-800 group-hover:text-[#22C55E] flex items-center justify-center transition shadow-2xs border border-emerald-100">
                            <Icon className="w-4 h-4" />
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-slate-700 border border-slate-200 group-hover:border-emerald-200">
                            {m.badge}
                          </span>
                        </div>
                        <h4 className="font-bold text-slate-900 text-xs sm:text-sm group-hover:text-emerald-950">
                          {m.title}
                        </h4>
                        <p className="text-[11px] text-slate-500 line-clamp-2 mt-1 leading-snug">
                          {m.desc}
                        </p>
                      </div>

                      <div className="mt-4 pt-2.5 border-t border-slate-200/60 flex items-center justify-between text-[11px] font-bold text-emerald-700 group-hover:text-emerald-800">
                        <span>Open Section</span>
                        <ChevronRight className="w-3.5 h-3.5 transform group-hover:translate-x-0.5 transition" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Access to Active Usthads & Class Rosters */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Active Usthads & Class Rosters</h3>
                  <p className="text-xs text-slate-500">Sadar Usthad can inspect any Usthad's page directly</p>
                </div>
                <button
                  onClick={() => {
                    setActiveModule('teachers');
                    setSelectedClassKey(null);
                  }}
                  className="text-xs font-bold text-emerald-700 hover:underline flex items-center gap-1"
                >
                  View All ({activeTeachers.length}) <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {activeTeachers.length === 0 ? (
                <div className="p-6 text-center text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  <p className="text-xs">No active Usthads registered yet. Share the Universal Join Link above.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {activeTeachers.slice(0, 6).map(teacher => (
                    <div key={teacher.id} className="p-4 rounded-2xl border border-slate-200 bg-[#F2F8F4] flex flex-col justify-between">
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
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 2: APPROVALS (Teacher/Join Approvals) */}
        {/* ========================================================================= */}
        {activeModule === 'approvals' && (
          <div className="mt-4 sm:mt-6 bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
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
              <div className="p-10 text-center text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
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

        {/* ========================================================================= */}
        {/* VIEW 3: TEACHERS (Faculty List & Usthad Supervised Pages) */}
        {/* ========================================================================= */}
        {activeModule === 'teachers' && (
          <div className="mt-4 sm:mt-6 bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Faculty & Usthads ({activeTeachers.length})</h3>
                <p className="text-xs text-slate-500">
                  Approved teaching staff. Sadar Usthad can open and supervise each Usthad's dedicated portal.
                </p>
              </div>
            </div>

            {activeTeachers.length === 0 ? (
              <div className="p-8 text-center text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                <p className="text-xs">No active Usthads found. Approve incoming registrations from the Approvals tab.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeTeachers.map((teacher) => (
                  <div key={teacher.id} className="p-5 rounded-2xl border border-slate-200 bg-white hover:border-emerald-300 transition flex flex-col justify-between shadow-2xs">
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
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 4: STUDENTS — ONLY ASSIGNED CLASSES & DIVISIONS IN CARD GRID */}
        {/* ========================================================================= */}
        {activeModule === 'students' && (
          <div>
            {/* SUBVIEW A: DEDICATED CLASS/DIVISION WINDOW (when a class is selected) */}
            {selectedClassItem ? (
              <div className="mt-4 sm:mt-6 bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
                {/* Dedicated Window Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setSelectedClassKey(null)}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-800 hover:text-emerald-950 font-bold text-xs transition border border-slate-200 shadow-2xs"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Back to Classes</span>
                    </button>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-emerald-100 text-[#064E3B] font-black text-xs font-mono border border-emerald-200">
                          {selectedClassItem.display_label}
                        </span>
                        <h3 className="text-lg font-black text-slate-900">
                          {selectedClassItem.full_label}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Assigned Usthad: <strong className="text-slate-800">{selectedClassItem.usthads.join(', ')}</strong>
                      </p>
                    </div>
                  </div>

                  {/* Student Stats Badges */}
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-800 font-bold text-xs border border-slate-200">
                      Total: {sortedSelectedClassStudents.length} Students
                    </span>
                    <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-800 font-bold text-xs border border-blue-200">
                      {selectedBoys.length} Boys
                    </span>
                    <span className="px-3 py-1 rounded-full bg-pink-50 text-pink-800 font-bold text-xs border border-pink-200">
                      {selectedGirls.length} Girls
                    </span>
                  </div>
                </div>

                <div className="mt-3 py-1.5 text-[11px] text-slate-500">
                  Showing class roster strictly sorted by <strong>Boys first (Roll 1, 2...)</strong> followed by <strong>Girls (Roll 1, 2...)</strong>.
                </div>

                {/* Class Student Table */}
                {sortedSelectedClassStudents.length === 0 ? (
                  <div className="p-10 text-center text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200 mt-4">
                    <GraduationCap className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <h4 className="font-bold text-slate-700">No Students in {selectedClassItem.full_label}</h4>
                    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                      No approved students are enrolled in this class and division yet. New students can register using the Universal Join Link and select {selectedClassItem.full_label}.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto mt-4">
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
                        {sortedSelectedClassStudents.map((st) => {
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
                                {assignedUsthad?.name || selectedClassItem.usthads.join(', ')}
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
                )}
              </div>
            ) : (
              /* SUBVIEW B: CARD GRID OF ONLY ASSIGNED CLASSES & DIVISIONS */
              <div className="mt-4 sm:mt-6 bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-slate-100">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      Assigned Classes & Divisions ({assignedClassesList.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Select any class card to open its dedicated window. Only classes assigned to Usthads in this madrasa are displayed.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 font-bold text-xs border border-emerald-200">
                      {approvedStudents.length} Enrolled Students
                    </span>
                  </div>
                </div>

                {assignedClassesList.length === 0 ? (
                  <div className="p-10 text-center text-slate-400 bg-slate-50 rounded-3xl border border-dashed border-slate-200">
                    <School className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <h4 className="font-bold text-slate-700 text-base">No Classes Assigned Yet</h4>
                    <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                      No Usthads have registered or assigned their teaching classes and divisions for this madrasa yet.
                      Once Usthads register using the Universal Link, their assigned classes (such as 1 A, 1 B, 1 C...) will appear here automatically.
                    </p>
                    <button
                      onClick={handleCopyJoinLink}
                      className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Copy Universal Join Link</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                    {assignedClassesList.map((item) => {
                      // Filter students for this class card
                      const studentsInClass = approvedStudents.filter(s => {
                        const sClassNum = (s.class_name || '').replace(/^Class\s*/i, '').trim();
                        const matchClass = sClassNum.toLowerCase() === item.class_number.toLowerCase() ||
                                           (s.class_name || '').trim().toLowerCase() === item.class_name.toLowerCase();
                        const sDiv = (s.division || 'None').trim().toUpperCase();
                        const targetDiv = item.division.toUpperCase();
                        return matchClass && (sDiv === targetDiv || (targetDiv === 'NONE' && (sDiv === '' || sDiv === 'NONE')));
                      });
                      const boysCount = studentsInClass.filter(s => (s.gender || '').toLowerCase() === 'boy').length;
                      const girlsCount = studentsInClass.filter(s => (s.gender || '').toLowerCase() === 'girl').length;

                      return (
                        <button
                          key={item.key}
                          onClick={() => setSelectedClassKey(item.key)}
                          className="group p-5 rounded-2xl bg-[#F8FAF9] hover:bg-[#EAF3EE] border border-slate-200/80 hover:border-emerald-400 transition text-left flex flex-col justify-between shadow-2xs hover:shadow-md cursor-pointer"
                        >
                          <div>
                            <div className="flex items-center justify-between mb-3">
                              <span className="px-3.5 py-1.5 rounded-xl bg-emerald-100 text-[#064E3B] font-black text-lg border border-emerald-200 tracking-tight group-hover:bg-[#064E3B] group-hover:text-[#22C55E] transition">
                                {item.display_label}
                              </span>
                              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white text-slate-700 border border-slate-200">
                                {studentsInClass.length} Students
                              </span>
                            </div>

                            <h4 className="font-black text-slate-900 text-sm group-hover:text-emerald-950">
                              {item.full_label}
                            </h4>

                            <p className="text-xs text-slate-600 mt-1.5 flex items-center gap-1">
                              <span className="text-slate-400">Usthad:</span>
                              <strong className="text-slate-800 truncate">{item.usthads.join(', ')}</strong>
                            </p>

                            <div className="mt-3 flex items-center gap-2">
                              <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 text-[11px] font-bold border border-blue-100">
                                {boysCount} Boys
                              </span>
                              <span className="px-2 py-0.5 rounded-md bg-pink-50 text-pink-800 text-[11px] font-bold border border-pink-100">
                                {girlsCount} Girls
                              </span>
                            </div>
                          </div>

                          <div className="mt-5 pt-3 border-t border-slate-200/70 flex items-center justify-between text-xs font-bold text-emerald-700 group-hover:text-emerald-800">
                            <span>View Class Students</span>
                            <ChevronRight className="w-4 h-4 transform group-hover:translate-x-1 transition" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 5: FEES (Dedicated Fees View with Real-Time Firestore Management) */}
        {/* ========================================================================= */}
        {activeModule === 'fees' && (
          <div className="mt-4 sm:mt-6 space-y-6">
            {/* Header & Quick Action */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg sm:text-xl font-bold text-slate-900">Madrasa Fees & Installments</h3>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#064E3B] text-[11px] font-black border border-emerald-200">
                      Live Firestore
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Issue fee installments, select/exclude specific classes, track real-time payments, and approve student receipts.
                  </p>
                </div>

                <button
                  onClick={() => {
                    setSelectedClassesForFee(assignedClassesList.map(c => c.key));
                    setShowFeeModal(true);
                  }}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs sm:text-sm shadow-sm transition cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Fee / Installment</span>
                </button>
              </div>

              {/* Real-time KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-900">Total Collected</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-[#064E3B] mt-1.5">
                    ₹ {totalFeeCollected.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-emerald-800 mt-1 font-semibold">
                    {totalFeeDemand > 0 ? `${liveCollectionRate}% collection rate reached` : 'No active collections due'}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-900">Outstanding / Pending Dues</span>
                    <Clock className="w-4 h-4 text-amber-700" />
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-amber-800 mt-1.5">
                    ₹ {pendingFeeDues.toLocaleString('en-IN')}
                  </div>
                  <div className="text-[11px] text-amber-800 mt-1 font-semibold">
                    {totalApplicableDuesCount - paidDuesCount} student dues remaining
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-blue-900">Active Installments</span>
                    <Receipt className="w-4 h-4 text-blue-700" />
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-blue-950 mt-1.5">
                    {madrasaFees.length}
                  </div>
                  <div className="text-[11px] text-blue-800 mt-1 font-semibold">
                    Across {assignedClassesList.length} classes & divisions
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION A: ACTIVE FEE INSTALLMENTS */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-extrabold text-slate-900 text-sm sm:text-base flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-emerald-600" />
                  <span>Fee Installment Items ({madrasaFees.length})</span>
                </h4>
                {madrasaFees.length > 0 && (
                  <span className="text-xs text-slate-500">
                    Click any installment to filter the student ledger below
                  </span>
                )}
              </div>

              {madrasaFees.length === 0 ? (
                <div className="text-center py-8 px-4 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  <CreditCard className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="font-bold text-slate-700 text-sm">No Fee Installments Created Yet</p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    Create your first fee or installment (such as Term Fee, Exam Fee, or Smart Class Contribution) to start tracking student payments in real time.
                  </p>
                  <button
                    onClick={() => {
                      setSelectedClassesForFee(assignedClassesList.map(c => c.key));
                      setShowFeeModal(true);
                    }}
                    className="mt-3.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Fee Installment</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                  {madrasaFees.map((fee) => {
                    let feeDemand = 0;
                    let feeCollected = 0;
                    approvedStudents.forEach(st => {
                      if (isStudentApplicableForFee(fee, st)) {
                        feeDemand += fee.amount;
                        if (fee.payments?.[st.id]?.status === 'Paid') {
                          feeCollected += fee.amount;
                        }
                      }
                    });
                    const feeRate = feeDemand > 0 ? Math.round((feeCollected / feeDemand) * 100) : 0;
                    const isSelected = selectedFeeFilter === fee.id;

                    return (
                      <div
                        key={fee.id}
                        className={`p-4 rounded-2xl border transition relative flex flex-col justify-between ${
                          isSelected
                            ? 'bg-emerald-50/70 border-emerald-500 ring-2 ring-emerald-500/20 shadow-sm'
                            : 'bg-[#FDFEFE] hover:bg-slate-50 border-slate-200 shadow-2xs'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-black text-slate-900 text-base leading-snug">
                                {fee.title}
                              </span>
                              <div className="text-lg font-black text-[#064E3B] mt-0.5">
                                ₹ {Number(fee.amount).toLocaleString('en-IN')}
                              </div>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (window.confirm(`Delete fee installment "${fee.title}"?`)) {
                                  deleteFee(fee.id);
                                }
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                              title="Delete fee installment"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <p className="text-xs text-slate-600 mt-2 line-clamp-2">
                            {fee.description}
                          </p>

                          {/* Due Date & Creator */}
                          <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-500">
                            <span>Due: <strong className="text-slate-700">{fee.due_date || 'Term'}</strong></span>
                            <span>By: <strong className="text-slate-700">{fee.created_by}</strong></span>
                          </div>

                          {/* Applicable classes pills */}
                          <div className="mt-2 flex flex-wrap gap-1">
                            {(!fee.applicable_classes || fee.applicable_classes.length === 0 || fee.applicable_classes.includes('all')) ? (
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                                All Classes
                              </span>
                            ) : (
                              fee.applicable_classes.map((clsKey) => {
                                const clsItem = assignedClassesList.find(c => c.key === clsKey);
                                return (
                                  <span key={clsKey} className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-[#064E3B] text-[10px] font-bold">
                                    {clsItem ? clsItem.display_label : clsKey.replace('___', ' ')}
                                  </span>
                                );
                              })
                            )}
                          </div>
                        </div>

                        {/* Progress */}
                        <div className="mt-4 pt-3 border-t border-slate-100">
                          <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                            <span className="text-slate-600">Collected: ₹ {feeCollected.toLocaleString('en-IN')}</span>
                            <span className="text-emerald-800">{feeRate}%</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full bg-[#10B981] rounded-full transition-all duration-500"
                              style={{ width: `${Math.min(100, feeRate)}%` }}
                            />
                          </div>
                          <button
                            onClick={() => setSelectedFeeFilter(isSelected ? 'all' : fee.id)}
                            className="w-full mt-2.5 py-1 text-center text-xs font-bold text-emerald-800 hover:text-emerald-950 transition cursor-pointer"
                          >
                            {isSelected ? 'Clear Filter' : 'Filter Ledger for this Fee →'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* SECTION B: STUDENT FEE LEDGER & APPROVAL / MARK AS PAID */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h4 className="font-extrabold text-slate-900 text-sm sm:text-base flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-emerald-600" />
                    <span>Student Fee Ledger & Status ({approvedStudents.length} Students)</span>
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Click "Mark as Paid" to record approved student fee payments with live Firestore syncing.
                  </p>
                </div>

                {/* Filters */}
                <div className="flex flex-wrap items-center gap-2">
                  {/* Fee Filter */}
                  <select
                    value={selectedFeeFilter}
                    onChange={(e) => setSelectedFeeFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white outline-none"
                  >
                    <option value="all">All Fee Items ({madrasaFees.length})</option>
                    {madrasaFees.map(f => (
                      <option key={f.id} value={f.id}>{f.title} (₹ {f.amount})</option>
                    ))}
                  </select>

                  {/* Class Filter */}
                  <select
                    value={selectedClassFilterForFee}
                    onChange={(e) => setSelectedClassFilterForFee(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 bg-white outline-none"
                  >
                    <option value="all">All Classes & Divisions</option>
                    {assignedClassesList.map(c => (
                      <option key={c.key} value={c.key}>{c.full_label}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Search Bar */}
              <div className="mb-4">
                <input
                  type="text"
                  placeholder="Search student by name, roll number, or parent phone..."
                  value={feeSearchQuery}
                  onChange={(e) => setFeeSearchQuery(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-xs text-slate-900 font-medium placeholder-slate-400 outline-none focus:ring-2 focus:ring-[#10B981]"
                />
              </div>

              {/* Student Rows */}
              {filteredStudentsForFeeView.length === 0 ? (
                <div className="text-center py-8 text-slate-500 text-xs">
                  No students match the selected filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredStudentsForFeeView.map(st => {
                    const applicableFees = madrasaFees.filter(f => {
                      if (selectedFeeFilter !== 'all' && f.id !== selectedFeeFilter) return false;
                      return isStudentApplicableForFee(f, st);
                    });

                    return (
                      <div
                        key={st.id}
                        className="bg-[#F8FAF9] p-3.5 sm:p-4 rounded-2xl border border-[#E2ECE6] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                      >
                        {/* Student Info */}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-black text-slate-900 text-sm">{st.name}</span>
                            <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700 text-[10px] font-bold font-mono">
                              Roll #{st.roll_number}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-[#064E3B] text-[10px] font-bold">
                              {st.class_name} {st.division && st.division !== 'None' ? `Div ${st.division}` : ''}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Parent: <strong className="text-slate-700">{st.parent_name}</strong> • Phone: <strong className="text-slate-700">{st.phone}</strong>
                          </p>
                        </div>

                        {/* Student Fees Badges & Actions */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
                          {applicableFees.length === 0 ? (
                            <span className="text-[11px] text-slate-400 italic">No fees applicable to this class</span>
                          ) : (
                            applicableFees.map(fee => {
                              const payment = fee.payments?.[st.id];
                              const isPaid = payment?.status === 'Paid';

                              return (
                                <div
                                  key={fee.id}
                                  className="flex items-center justify-between sm:justify-start gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs"
                                >
                                  <div className="text-left">
                                    <div className="font-extrabold text-slate-900 text-xs">
                                      {fee.title}
                                    </div>
                                    <div className="text-[10px] font-bold text-slate-500">
                                      ₹ {Number(fee.amount).toLocaleString('en-IN')}
                                    </div>
                                  </div>

                                  {isPaid ? (
                                    <div className="flex items-center gap-1.5 ml-2">
                                      <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-[#064E3B] text-[11px] font-black border border-emerald-300 flex items-center gap-1">
                                        <Check className="w-3 h-3 text-emerald-700" />
                                        <span>Paid ({payment.paid_at || 'Term'})</span>
                                      </span>
                                      <button
                                        onClick={() => updateFeePayment(fee.id, st.id, { status: 'Pending', marked_by: 'Sadar Usthad' })}
                                        className="text-[10px] text-slate-400 hover:text-amber-600 underline ml-1 cursor-pointer"
                                        title="Click to reset to Pending"
                                      >
                                        Reset
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-2 ml-2">
                                      <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-bold border border-amber-200">
                                        Pending
                                      </span>
                                      <button
                                        onClick={() => updateFeePayment(fee.id, st.id, {
                                          status: 'Paid',
                                          paid_at: new Date().toLocaleDateString('en-IN'),
                                          marked_by: 'Sadar Usthad'
                                        })}
                                        className="px-2.5 py-1 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] text-[#071326] font-black text-xs transition shadow-2xs cursor-pointer flex items-center gap-1"
                                      >
                                        <Check className="w-3 h-3" />
                                        <span>Mark as Paid</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* VIEW 6: ATTENDANCE (Dedicated View from Home) */}
        {/* ========================================================================= */}
        {activeModule === 'attendance' && (
          <div className="mt-4 sm:mt-6 bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-1">Madrasa Attendance Records</h3>
            <p className="text-xs text-slate-500 mb-6">Real-time attendance logs synchronized from class Usthads.</p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-100">
                <span className="text-xs font-bold text-emerald-800">Total Present Today</span>
                <div className="text-2xl font-black text-[#064E3B] mt-1">{presentCount} Students</div>
              </div>
              <div className="p-4 rounded-2xl bg-red-50 border border-red-100">
                <span className="text-xs font-bold text-red-800">Total Absent Today</span>
                <div className="text-2xl font-black text-red-700 mt-1">
                  {todayAttendance.length - presentCount} Students
                </div>
              </div>
              <div className="p-4 rounded-2xl bg-blue-50 border border-blue-100">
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

        {/* ========================================================================= */}
        {/* OTHER DEDICATED MODULES: Check-in, Exams, Notices, Reports, Config, Ibadah */}
        {/* ========================================================================= */}
        {['checkin', 'exams', 'notifications', 'reports', 'settings', 'ibadah'].includes(activeModule) && (
          <div className="mt-4 sm:mt-6 bg-white rounded-3xl p-6 sm:p-10 border border-[#E2ECE6] shadow-sm text-center">
            <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#064E3B] flex items-center justify-center mx-auto mb-4 border border-emerald-100">
              {activeModule === 'checkin' && <UserCheck className="w-8 h-8" />}
              {activeModule === 'exams' && <Award className="w-8 h-8" />}
              {activeModule === 'notifications' && <Bell className="w-8 h-8" />}
              {activeModule === 'reports' && <BookOpen className="w-8 h-8" />}
              {activeModule === 'settings' && <Settings className="w-8 h-8" />}
              {activeModule === 'ibadah' && <Heart className="w-8 h-8 text-rose-600" />}
            </div>
            <h3 className="text-xl font-bold text-slate-900 capitalize">
              {activeModule === 'checkin'
                ? 'Teacher Check-in & Biometrics'
                : activeModule === 'settings'
                ? 'Madrasa Configuration & Rules'
                : activeModule === 'ibadah'
                ? 'Ibadah & Daily Spiritual Tracking'
                : `${activeModule} Management`}
            </h3>
            <p className="text-xs text-slate-500 max-w-lg mx-auto mt-2 leading-relaxed">
              Dedicated management console for {madrasa.name}. All records and updates sync continuously with Google Cloud Firestore in real time.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => {
                  setActiveModule('home');
                  setSelectedClassKey(null);
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition"
              >
                Return to Home
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* FEE CREATION MODAL */}
      {/* ========================================================================= */}
      {showFeeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-[#064E3B] flex items-center justify-center font-bold">
                  <DollarSign className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">Create Fee / Installment</h3>
                  <p className="text-[11px] text-slate-500">Issue a new fee for {madrasa.name}</p>
                </div>
              </div>
              <button
                onClick={() => setShowFeeModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateFeeSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Fee / Installment Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Second Installment, Term 2 Exam Fee, Smart Class Maintenance"
                  value={feeTitle}
                  onChange={(e) => setFeeTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-900 outline-none focus:ring-2 focus:ring-[#10B981]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="e.g. 500"
                    value={feeAmount}
                    onChange={(e) => setFeeAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-900 outline-none focus:ring-2 focus:ring-[#10B981]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={feeDueDate}
                    onChange={(e) => setFeeDueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-900 outline-none focus:ring-2 focus:ring-[#10B981]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Description / Notes
                </label>
                <textarea
                  rows="2"
                  placeholder="e.g. Term fee including textbook and smart classroom contribution"
                  value={feeDesc}
                  onChange={(e) => setFeeDesc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-900 outline-none focus:ring-2 focus:ring-[#10B981]"
                />
              </div>

              {/* Class & Division Selector with Checkboxes/Toggles */}
              <div className="bg-emerald-50/60 p-3.5 rounded-2xl border border-emerald-100">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-bold text-emerald-950">
                    Applies to Classes & Divisions *
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSelectAllClassesForFee}
                      className="text-[10px] font-bold text-emerald-800 hover:text-emerald-950 underline cursor-pointer"
                    >
                      Select All
                    </button>
                    <span className="text-slate-300">•</span>
                    <button
                      type="button"
                      onClick={handleDeselectAllClassesForFee}
                      className="text-[10px] font-bold text-slate-500 hover:text-slate-700 underline cursor-pointer"
                    >
                      Deselect All
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-emerald-700 mb-2.5">
                  Select which classes this fee applies to, or uncheck classes you want to exclude (e.g. exam fees for specific classes only).
                </p>

                {assignedClassesList.length === 0 ? (
                  <p className="text-xs text-slate-500 italic">No classes registered in this madrasa yet.</p>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {assignedClassesList.map((cls) => {
                      const isChecked = selectedClassesForFee.includes(cls.key);
                      return (
                        <label
                          key={cls.key}
                          className={`flex items-center gap-2 p-2 rounded-xl border text-xs font-bold cursor-pointer transition select-none ${
                            isChecked
                              ? 'bg-[#064E3B] text-white border-[#064E3B] shadow-2xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => handleToggleClassForFee(cls.key)}
                            className="rounded text-emerald-600 focus:ring-emerald-500"
                          />
                          <span className="truncate">{cls.full_label}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFeeModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={selectedClassesForFee.length === 0}
                  className={`px-5 py-2 rounded-xl text-white font-bold text-xs shadow-md transition flex items-center gap-1.5 ${
                    selectedClassesForFee.length === 0
                      ? 'bg-slate-400 cursor-not-allowed'
                      : 'bg-[#064E3B] hover:bg-[#042F24] cursor-pointer'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Save & Issue Fee</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MOBILE BOTTOM FIXED BAR — EXACT 5 BUTTONS (md:hidden, visible only on small screens) */}
      {/* ========================================================================= */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E2ECE6] shadow-xl">
        <div className="max-w-lg mx-auto px-2 py-1.5 flex items-center justify-around">
          {bottomNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveModule(item.id);
                  setSelectedClassKey(null);
                }}
                className={`relative flex flex-col items-center justify-center py-1.5 px-3 rounded-2xl transition ${
                  isActive
                    ? 'text-[#064E3B] font-black'
                    : 'text-slate-500 hover:text-slate-800 font-semibold'
                }`}
              >
                <div className={`relative p-1 rounded-xl transition ${
                  isActive ? 'bg-emerald-100 text-[#064E3B]' : 'bg-transparent text-slate-500'
                }`}>
                  <Icon className="w-5 h-5 shrink-0" />
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`absolute -top-1 -right-1.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-black flex items-center justify-center text-white leading-none ${item.badgeColor || 'bg-emerald-600'}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className={`text-[10.5px] mt-0.5 tracking-tight ${
                  isActive ? 'text-[#064E3B] font-bold' : 'text-slate-600'
                }`}>
                  {item.label}
                </span>
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] mt-0.5" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
