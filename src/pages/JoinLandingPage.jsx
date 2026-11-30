import React, { useState, useEffect } from 'react';
import { useData } from '../context/DataContext';
import { BrandLogo } from '../components/BrandLogo';
import {
  UserCheck, GraduationCap, School, Plus, Trash2, CheckCircle2,
  Phone, ArrowRight, Sparkles, AlertCircle, Clock, Search, LogIn, RefreshCw
} from 'lucide-react';
import confetti from 'canvas-confetti';

// Normalization helpers for robust matching
function normalizePhone(p) {
  if (!p) return '';
  const digits = p.replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

function normalizeName(n) {
  if (!n) return '';
  return n.trim().toLowerCase().replace(/\s+/g, ' ');
}

export default function JoinLandingPage({ madrasaCode, onNavigate }) {
  const {
    madrasas,
    teachers,
    students,
    registerUsthad,
    registerStudent,
    showToast
  } = useData();

  // Find madrasa
  const currentMadrasa = madrasas.find(
    m => (m.code || '').trim().toUpperCase() === (madrasaCode || '').trim().toUpperCase()
  );

  // Active role choice: 'usthad' or 'student'
  const [roleChoice, setRoleChoice] = useState('student');

  // Sub-toggle for each role: 'new' (New Join) or 'already' (Already Joined)
  const [usthadMode, setUsthadMode] = useState('new'); // 'new' | 'already'
  const [studentMode, setStudentMode] = useState('new'); // 'new' | 'already'

  // Success screen after submitting a New Join form
  const [submittedSuccess, setSubmittedSuccess] = useState(null);

  // "Already Joined" form fields
  const [alreadyName, setAlreadyName] = useState('');
  const [alreadyPhone, setAlreadyPhone] = useState('');
  const [lookupResult, setLookupResult] = useState(null); // { type: 'usthad'|'student', status: 'approved'|'pending'|'not_found', record: ... }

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

  // Filter teachers belonging to this madrasa (excluding removed)
  const madrasaTeachers = teachers.filter(t => 
    (t.madrasa_code || '').trim().toUpperCase() === (madrasaCode || '').trim().toUpperCase() &&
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

  // Submit Usthad New Registration
  const handleSubmitUsthad = async (e) => {
    e.preventDefault();
    if (!usthadName || !usthadFatherName || !usthadPhone) {
      showToast('Please fill all required Usthad details', 'error');
      return;
    }

    const payload = {
      madrasa_code: madrasaCode.toUpperCase(),
      name: usthadName.trim(),
      father_name: usthadFatherName.trim(),
      phone: usthadPhone.trim(),
      classes: usthadClasses,
      approvalStatus: 'Pending',
      status: 'Pending'
    };

    const res = await registerUsthad(payload);
    if (res.success) {
      confetti({ particleCount: 70, spread: 60 });
      setSubmittedSuccess({
        type: 'usthad',
        name: usthadName,
        classes: usthadClasses
      });
    }
  };

  // Submit Student New Registration
  const handleSubmitStudent = async (e) => {
    e.preventDefault();
    if (!studentName || !parentName || !studentPhone || !rollNumber) {
      showToast('Please fill all required student details', 'error');
      return;
    }

    if (!selectedClass || availableClasses.length === 0) {
      showToast('No assigned class is available to enroll. Please contact the Madrasa.', 'error');
      return;
    }

    const payload = {
      madrasa_code: madrasaCode.toUpperCase(),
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
      confetti({ particleCount: 80, spread: 70 });
      setSubmittedSuccess({
        type: 'student',
        name: studentName,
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

    const normQueryName = normalizeName(alreadyName);
    const normQueryPhone = normalizePhone(alreadyPhone);

    if (!normQueryName || !normQueryPhone) {
      showToast('Please enter both Name and Phone Number to look up your record', 'error');
      return;
    }

    if (roleChoice === 'usthad') {
      const match = teachers.find(t => {
        const matchMadrasa = (t.madrasa_code || '').trim().toUpperCase() === madrasaCode.trim().toUpperCase();
        if (!matchMadrasa) return false;

        const tName = normalizeName(t.name);
        const tPhone = normalizePhone(t.phone);

        const phoneMatches = tPhone && normQueryPhone && (tPhone === normQueryPhone || tPhone.endsWith(normQueryPhone) || normQueryPhone.endsWith(tPhone));
        const nameMatches = tName.includes(normQueryName) || normQueryName.includes(tName);

        return phoneMatches && nameMatches;
      });

      if (match) {
        if (match.approvalStatus === 'Approved') {
          setLookupResult({ type: 'usthad', status: 'approved', record: match });
          showToast(`Welcome back, Usthad ${match.name}!`);
        } else {
          setLookupResult({ type: 'usthad', status: 'pending', record: match });
        }
      } else {
        setLookupResult({ type: 'usthad', status: 'not_found' });
      }
    } else {
      // Student lookup
      const match = students.find(s => {
        const matchMadrasa = (s.madrasa_code || '').trim().toUpperCase() === madrasaCode.trim().toUpperCase();
        if (!matchMadrasa) return false;

        const sName = normalizeName(s.name);
        const sPhone = normalizePhone(s.phone);

        const phoneMatches = sPhone && normQueryPhone && (sPhone === normQueryPhone || sPhone.endsWith(normQueryPhone) || normQueryPhone.endsWith(sPhone));
        const nameMatches = sName.includes(normQueryName) || normQueryName.includes(sName);

        return phoneMatches && nameMatches;
      });

      if (match) {
        if (match.approvalStatus === 'Approved') {
          setLookupResult({ type: 'student', status: 'approved', record: match });
          showToast(`Welcome back, ${match.name}!`);
        } else {
          setLookupResult({ type: 'student', status: 'pending', record: match });
        }
      } else {
        setLookupResult({ type: 'student', status: 'not_found' });
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#071326] via-[#042F24] to-[#064E3B] py-8 sm:py-12 px-3 sm:px-6">
      <div className="max-w-2xl mx-auto">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="inline-flex justify-center mb-3">
            <BrandLogo size={42} variant="dark" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Institutional Registration & Join Portal
          </h1>
          <p className="text-emerald-200/90 text-xs sm:text-sm mt-1">
            Official portal for {currentMadrasa?.name || madrasaCode}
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
                onClick={() => setSubmittedSuccess(null)}
                className="px-6 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs hover:bg-slate-50 transition"
              >
                Submit Another Registration
              </button>
            </div>
          </div>
        ) : (
          /* Main Form Card */
          <div className="bg-white rounded-3xl p-5 sm:p-8 shadow-2xl border border-emerald-900/30">
            {/* Auto-filled & Locked Madrasa Header */}
            <div className="p-4 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] mb-5 flex items-center justify-between">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400">Institutional Registry</span>
                <h2 className="text-base font-extrabold text-slate-900 leading-tight">
                  {currentMadrasa?.name || `Madrasa (${madrasaCode})`}
                </h2>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase font-bold text-slate-400">Madrasa Code</span>
                <div className="font-mono font-black text-emerald-800 text-sm">{madrasaCode}</div>
              </div>
            </div>

            {/* Primary Role Choice Switcher: "Usthad" vs "Are you a Student?" */}
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-100 mb-5">
              <button
                type="button"
                onClick={() => {
                  setRoleChoice('usthad');
                  setLookupResult(null);
                }}
                className={`py-2.5 px-3 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 ${
                  roleChoice === 'usthad'
                    ? 'bg-[#064E3B] text-white shadow-md'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                <span>Usthad</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRoleChoice('student');
                  setLookupResult(null);
                }}
                className={`py-2.5 px-3 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 ${
                  roleChoice === 'student'
                    ? 'bg-[#064E3B] text-white shadow-md'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GraduationCap className="w-4 h-4" />
                <span>Are you a Student?</span>
              </button>
            </div>

            {/* SUB-TOGGLE: "New Join" vs "Already Joined" */}
            <div className="flex items-center justify-center gap-2 mb-6">
              <button
                type="button"
                onClick={() => {
                  if (roleChoice === 'usthad') setUsthadMode('new');
                  else setStudentMode('new');
                  setLookupResult(null);
                }}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition border ${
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
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition border ${
                  (roleChoice === 'usthad' ? usthadMode : studentMode) === 'already'
                    ? 'bg-[#064E3B] text-white border-[#064E3B] shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                ✓ Already Joined
              </button>
            </div>

            {/* SECTION A: USTHAD SECTION */}
            {roleChoice === 'usthad' && (
              <>
                {/* 1. USTHAD "ALREADY JOINED" FLOW */}
                {usthadMode === 'already' && (
                  <div className="space-y-4 text-xs">
                    <div className="border-b border-slate-100 pb-2">
                      <h3 className="font-bold text-slate-900 text-sm">Usthad Portal Access (Already Joined)</h3>
                      <p className="text-slate-500 text-[11px]">
                        Enter your registered Name and Phone Number to verify your approval status and access your Usthad portal.
                      </p>
                    </div>

                    <form onSubmit={handleAlreadyJoinedLookup} className="space-y-3">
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
                              onClick={() => onNavigate({
                                view: 'teacher',
                                madrasaCode: madrasaCode,
                                teacherId: lookupResult.record.id
                              })}
                              className="w-full py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-1.5"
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
                              Your registration was submitted successfully. <strong>Sadar Usthad ({currentMadrasa?.sadar_name || 'Madrasa Admin'})</strong> has not approved your profile yet. Once approved, you can enter your portal.
                            </p>

                            <div className="bg-white p-3 rounded-xl border border-amber-200 text-slate-700 text-xs space-y-1">
                              <div>Submitted Name: <strong className="text-slate-900">{lookupResult.record.name}</strong></div>
                              <div>Phone: {lookupResult.record.phone}</div>
                              <div>Requested Classes: {lookupResult.record.classes?.map(c => `${c.class_name} ${c.division || ''}`).join(', ')}</div>
                            </div>
                          </div>
                        )}

                        {/* CASE 3: NOT FOUND / REMOVED */}
                        {lookupResult.status === 'not_found' && (
                          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 space-y-3 text-center">
                            <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
                            <div>
                              <h4 className="font-bold text-red-950 text-xs sm:text-sm">No Active Usthad Record Found</h4>
                              <p className="text-[11px] text-red-700 mt-1">
                                No Usthad profile was found matching "{alreadyName}" and "{alreadyPhone}" for Madrasa {madrasaCode}. The profile may not exist or was removed.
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">Madrasa Name (Auto)</label>
                        <input
                          type="text"
                          readOnly
                          disabled
                          value={currentMadrasa?.name || madrasaCode}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 font-medium cursor-not-allowed select-none"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">Madrasa Code (Auto)</label>
                        <input
                          type="text"
                          readOnly
                          disabled
                          value={madrasaCode}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-emerald-800 font-mono font-bold cursor-not-allowed select-none"
                        />
                      </div>
                    </div>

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
                      className="w-full py-3 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 mt-4"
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
                        Enter your registered Student Name and Phone Number to check your status and access your portal.
                      </p>
                    </div>

                    <form onSubmit={handleAlreadyJoinedLookup} className="space-y-3">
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
                              onClick={() => onNavigate({
                                view: 'student',
                                madrasaCode: madrasaCode,
                                studentId: lookupResult.record.id
                              })}
                              className="w-full py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-1.5"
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
                              Your request has been registered and delivered to your Class Usthad for acceptance. You will be able to access your student portal once accepted.
                            </p>

                            <div className="bg-white p-3 rounded-xl border border-amber-200 text-slate-700 text-xs space-y-1">
                              <div>Student Name: <strong className="text-slate-900">{lookupResult.record.name}</strong></div>
                              <div>Class & Div: {lookupResult.record.class_name} {lookupResult.record.division || ''} (Roll #{lookupResult.record.roll_number})</div>
                              <div>Parent: {lookupResult.record.parent_name}</div>
                            </div>
                          </div>
                        )}

                        {/* CASE 3: NOT FOUND / REMOVED */}
                        {lookupResult.status === 'not_found' && (
                          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 space-y-3 text-center">
                            <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
                            <div>
                              <h4 className="font-bold text-red-950 text-xs sm:text-sm">No Active Student Record Found</h4>
                              <p className="text-[11px] text-red-700 mt-1">
                                No student profile was found matching "{alreadyName}" and "{alreadyPhone}" for Madrasa {madrasaCode}. The profile may not exist or was removed.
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">Madrasa Name (Auto)</label>
                        <input
                          type="text"
                          readOnly
                          disabled
                          value={currentMadrasa?.name || madrasaCode}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 font-medium cursor-not-allowed select-none"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-600 mb-1">Madrasa Code (Auto)</label>
                        <input
                          type="text"
                          readOnly
                          disabled
                          value={madrasaCode}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-emerald-800 font-mono font-bold cursor-not-allowed select-none"
                        />
                      </div>
                    </div>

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
                          No Usthads have registered or assigned teaching classes for {currentMadrasa?.name || madrasaCode} yet.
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
                      disabled={availableClasses.length === 0}
                      className={`w-full py-3 rounded-xl text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 mt-4 ${
                        availableClasses.length === 0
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
          </div>
        )}
      </div>
    </div>
  );
}
