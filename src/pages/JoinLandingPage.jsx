import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import { BrandLogo } from '../components/BrandLogo';
import {
  UserCheck, GraduationCap, School, Plus, Trash2, CheckCircle2,
  Phone, ArrowRight, Sparkles, AlertCircle
} from 'lucide-react';
import confetti from 'canvas-confetti';

export default function JoinLandingPage({ madrasaCode, onNavigate }) {
  const { madrasas, teachers, registerUsthad, registerStudent, showToast } = useData();

  // Find madrasa
  const currentMadrasa = madrasas.find(
    m => (m.code || '').trim().toUpperCase() === (madrasaCode || '').trim().toUpperCase()
  );

  // Active form choice: 'usthad' or 'student'
  const [roleChoice, setRoleChoice] = useState('student');
  const [submittedSuccess, setSubmittedSuccess] = useState(null); // { type: 'usthad'|'student', data }

  // Usthad Form State
  const [usthadName, setUsthadName] = useState('');
  const [usthadFatherName, setUsthadFatherName] = useState('');
  const [usthadPhone, setUsthadPhone] = useState('');
  const [usthadClasses, setUsthadClasses] = useState([
    { class_name: 'Class 5', division: 'A' }
  ]);

  // Student Form State
  const [studentName, setStudentName] = useState('');
  const [parentName, setParentName] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [gender, setGender] = useState('Boy');
  const [selectedClass, setSelectedClass] = useState('Class 5');
  const [selectedDivision, setSelectedDivision] = useState('A');
  const [rollNumber, setRollNumber] = useState('1');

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

  // Submit Usthad Form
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

  // Submit Student Form
  const handleSubmitStudent = async (e) => {
    e.preventDefault();
    if (!studentName || !parentName || !studentPhone || !rollNumber) {
      showToast('Please fill all required student details', 'error');
      return;
    }

    const payload = {
      madrasa_code: madrasaCode.toUpperCase(),
      name: studentName.trim(),
      parent_name: parentName.trim(),
      phone: studentPhone.trim(),
      gender: gender,
      class_name: selectedClass,
      division: selectedDivision,
      roll_number: Number(rollNumber)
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
        assignedUsthad: res.assignedTeacher
      });
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#071326] via-[#042F24] to-[#064E3B] py-10 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto">
        {/* Brand Header */}
        <div className="text-center mb-6">
          <div className="inline-flex justify-center mb-3">
            <BrandLogo size={42} variant="dark" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Institutional Registration Portal
          </h1>
          <p className="text-emerald-200/90 text-xs sm:text-sm mt-1">
            Official enrollment link for {currentMadrasa?.name || madrasaCode}
          </p>
        </div>

        {/* Success Screen after submission */}
        {submittedSuccess ? (
          <div className="bg-white rounded-3xl p-8 shadow-2xl text-center border border-emerald-300">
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
                    {submittedSuccess.assignedUsthad ? submittedSuccess.assignedUsthad.name : 'Class Usthad (Darul Huda)'}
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
              <button
                onClick={() => onNavigate({ view: 'superadmin' })}
                className="px-6 py-2.5 rounded-xl bg-[#064E3B] text-white font-bold text-xs hover:bg-[#042F24] transition shadow-md"
              >
                Return to Home Hub
              </button>
            </div>
          </div>
        ) : (
          /* Main Form Card */
          <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-emerald-900/30">
            {/* Auto-filled & Locked Madrasa Header */}
            <div className="p-4 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] mb-6 flex items-center justify-between">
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

            {/* Role Choice Switcher: "Usthad" vs "Are you a Student?" */}
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-100 mb-6">
              <button
                type="button"
                onClick={() => setRoleChoice('usthad')}
                className={`py-3 px-4 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 ${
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
                onClick={() => setRoleChoice('student')}
                className={`py-3 px-4 rounded-xl font-bold text-xs transition flex items-center justify-center gap-2 ${
                  roleChoice === 'student'
                    ? 'bg-[#064E3B] text-white shadow-md'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <GraduationCap className="w-4 h-4" />
                <span>Are you a Student?</span>
              </button>
            </div>

            {/* FORM 1: USTHAD REGISTRATION */}
            {roleChoice === 'usthad' && (
              <form onSubmit={handleSubmitUsthad} className="space-y-4 text-xs">
                <div className="border-b border-slate-100 pb-2">
                  <h3 className="font-bold text-slate-900 text-sm">Usthad Registration & Class Assignment</h3>
                  <p className="text-slate-500 text-[11px]">
                    Register your details. Sadar Usthad will approve and activate your teaching portal.
                  </p>
                </div>

                {/* Auto-filled & locked Madrasa fields */}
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
                    <label className="block font-semibold text-slate-600 mb-1">Madrasa Number / Code (Auto)</label>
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
                            {['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'].map(c => (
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

            {/* FORM 2: STUDENT REGISTRATION */}
            {roleChoice === 'student' && (
              <form onSubmit={handleSubmitStudent} className="space-y-4 text-xs">
                <div className="border-b border-slate-100 pb-2">
                  <h3 className="font-bold text-slate-900 text-sm">Student Enrollment Form</h3>
                  <p className="text-slate-500 text-[11px]">
                    Automatic Usthad assignment based on your selected Class & Division.
                  </p>
                </div>

                {/* Auto-filled & locked Madrasa fields */}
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
                    <label className="block font-semibold text-slate-600 mb-1">Madrasa Number / Code (Auto)</label>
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

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Class *</label>
                    <select
                      value={selectedClass}
                      onChange={(e) => setSelectedClass(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium outline-none"
                    >
                      {['Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'].map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Division *</label>
                    <select
                      value={selectedDivision}
                      onChange={(e) => setSelectedDivision(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium outline-none"
                    >
                      <option value="A">Division A</option>
                      <option value="B">Division B</option>
                      <option value="C">Division C</option>
                      <option value="D">Division D</option>
                      <option value="None">No Division</option>
                    </select>
                  </div>

                  {/* Class Roll Number (numeric, e.g. 1, 2, 3...) */}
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
                  </div>
                </div>

                {/* Auto Teacher Match Note */}
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100 flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <p className="text-[11px] text-emerald-800 leading-snug">
                    <strong>Auto-matching active:</strong> You do not need to manually select an Usthad. The system will match {selectedClass} {selectedDivision !== 'None' ? `Div ${selectedDivision}` : ''} to the assigned teacher and deliver an approval request directly to their portal.
                  </p>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 mt-4"
                >
                  <span>Submit Student Registration</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
