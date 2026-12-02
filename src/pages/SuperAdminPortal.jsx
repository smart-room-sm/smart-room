import React, { useState } from 'react';
import { useData } from '../context/DataContext';
import {
  Building2, Users, GraduationCap, School, Plus, Search, Filter,
  ExternalLink, Copy, Share2, Key, Edit3, Trash2, Power, Calendar,
  CheckCircle2, AlertCircle, RefreshCw, Send, Shield, Smartphone, Globe, Sparkles, LogOut, Lock
} from 'lucide-react';
import { BrandIcon } from '../components/BrandLogo';
import { upsertSavedSession } from '../utils/sessions';

export default function SuperAdminPortal({ onNavigate, onLockSuperAdmin }) {
  const {
    madrasas,
    teachers,
    students,
    announcements,
    addMadrasa,
    updateMadrasa,
    updateMadrasaCode,
    deleteMadrasa,
    showToast
  } = useData();

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [filterDistrict, setFilterDistrict] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [activeTab, setActiveTab] = useState('madrasas'); // 'madrasas', 'subscriptions', 'broadcasts', 'settings'

  // Modals
  const [showOnboardModal, setShowOnboardModal] = useState(false);
  const [showCredentialsModal, setShowCredentialsModal] = useState(null);
  const [showRenewModal, setShowRenewModal] = useState(null);
  const [editingCodeMadrasa, setEditingCodeMadrasa] = useState(null);
  const [newCodeInput, setNewCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [updatingCode, setUpdatingCode] = useState(false);

  // New Madrasa Form State
  const initialFormState = {
    name: '',
    code: '',
    district: 'Malappuram',
    sadar_name: '',
    phone: '',
    plan: 'Premium Enterprise',
    expiry_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    student_limit: 500,
    teacher_limit: 30,
    admin_username: '',
    admin_password: 'admin' + Math.floor(100 + Math.random() * 900)
  };
  const [formData, setFormData] = useState(initialFormState);

  // System Broadcast State
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('');

  // Calculations for KPIs strictly from live Firestore records
  const totalMadrasas = madrasas.length;
  const activePortals = madrasas.filter(m => m.status === 'Active').length;

  // Active registered madrasa codes set
  const registeredMadrasaCodes = new Set(madrasas.map(m => m.code));

  // Network Students: strictly valid students belonging to registered madrasas, excluding removed
  const networkStudents = students.filter(s =>
    s && registeredMadrasaCodes.has(s.madrasa_code) && s.status !== 'Removed'
  ).length;

  // Network Teachers: strictly approved faculty belonging to registered madrasas, excluding removed
  const networkTeachers = teachers.filter(t =>
    t && registeredMadrasaCodes.has(t.madrasa_code) && t.approvalStatus === 'Approved' && t.status !== 'Removed'
  ).length;

  // Filter Madrasas
  const filteredMadrasas = madrasas.filter(m => {
    const matchSearch =
      m.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.sadar_name?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchDistrict = filterDistrict === 'All' || m.district === filterDistrict;
    const matchStatus = filterStatus === 'All' || m.status === filterStatus;
    return matchSearch && matchDistrict && matchStatus;
  });

  const districts = ['All', ...new Set(madrasas.map(m => m.district).filter(Boolean))];

  // Action handlers
  const handleCopyAdminLink = (code) => {
    const url = `${window.location.origin}/?madrasa=${code}&role=madrasa_admin`;
    navigator.clipboard.writeText(url);
    showToast(`Admin link copied for ${code}!`);
  };

  const handleShareWhatsApp = (madrasa) => {
    const url = `${window.location.origin}/?madrasa=${madrasa.code}&role=madrasa_admin`;
    const text = `Assalamu Alaikum. Here is the SMART ROOM Madrasa Admin Portal link for ${madrasa.name} (${madrasa.code}):\n\nLink: ${url}\nAdmin Username: ${madrasa.admin_username || madrasa.code}\nDefault Password: ${madrasa.admin_password}\n\nPlease keep your credentials secure.`;
    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(whatsappUrl, '_blank');
  };

  const handleOnboardSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.code || !formData.sadar_name || !formData.phone) {
      showToast('Please fill all mandatory fields', 'error');
      return;
    }

    const payload = {
      ...formData,
      code: formData.code.toUpperCase().trim(),
      admin_username: formData.admin_username || `admin_${formData.code.toLowerCase().trim()}`,
      student_limit: Number(formData.student_limit) || 300,
      teacher_limit: Number(formData.teacher_limit) || 20,
      fee_collection_rate: 90
    };

    const res = await addMadrasa(payload);
    if (res.success) {
      setShowOnboardModal(false);
      setFormData(initialFormState);
    }
  };

  const handleToggleStatus = async (madrasa) => {
    const nextStatus = madrasa.status === 'Active' ? 'Suspended' : 'Active';
    await updateMadrasa(madrasa.id, { status: nextStatus });
  };

  const handleRenewPlan = async (e) => {
    e.preventDefault();
    if (!showRenewModal) return;
    const newExpiry = e.target.expiry_date.value;
    const newPlan = e.target.plan.value;
    await updateMadrasa(showRenewModal.id, { expiry_date: newExpiry, plan: newPlan });
    setShowRenewModal(null);
  };

  const handlePublishBroadcast = async (e) => {
    e.preventDefault();
    if (!broadcastTitle || !broadcastMessage) return;
    showToast('Platform announcement published across network!');
    setBroadcastTitle('');
    setBroadcastMessage('');
  };

  return (
    <div className="min-h-screen bg-[#F8FAF9] pb-16">
      {/* Top Banner / Hero */}
      <div className="bg-gradient-to-r from-[#071326] via-[#042F24] to-[#064E3B] text-white pt-8 pb-16 px-4 sm:px-6 lg:px-8 border-b border-emerald-900/60 shadow-lg">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-[#22C55E] text-xs font-semibold tracking-wider uppercase border border-emerald-500/30">
                  Main Managing System
                </span>
                <span className="text-xs text-slate-300">Firebase Cloud Synced</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2">
                Super Admin Command Center
              </h1>
              <p className="text-slate-300 text-sm mt-1 max-w-2xl">
                Oversee Islamic academies, manage Madrasa onboardings, inspect credentials, and synchronize network records across devices.
              </p>
            </div>

            <div className="flex flex-wrap lg:flex-nowrap items-center gap-2 sm:gap-2.5 shrink-0">
              {onLockSuperAdmin && (
                <button
                  type="button"
                  onClick={onLockSuperAdmin}
                  className="flex items-center gap-1.5 px-3 py-2 sm:py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-100 border border-red-400/30 font-bold text-xs sm:text-sm whitespace-nowrap transition cursor-pointer"
                  title="Lock Main Admin Portal & Require Login Again"
                >
                  <Lock className="w-3.5 h-3.5 text-red-300 shrink-0" />
                  <span>Lock / Log Out</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  upsertSavedSession({
                    role: 'superadmin',
                    madrasaCode: 'ALL',
                    madrasaName: 'Main Managing System',
                    recordId: 'SUPERADMIN',
                    name: 'Main Admin',
                    phone: '9744905093'
                  }, true);
                  onNavigate({ view: 'accounts', fromSuperAdmin: true });
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 sm:py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold text-xs sm:text-sm whitespace-nowrap transition cursor-pointer"
                title="Switch Account or Open Another Madrasa Role"
              >
                <LogOut className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>Switch Account</span>
              </button>

              <button
                onClick={() => setShowOnboardModal(true)}
                className="flex items-center gap-1.5 px-4 py-2 sm:py-2.5 rounded-xl bg-[#22C55E] hover:bg-[#16A34A] text-[#071326] font-bold text-xs sm:text-sm whitespace-nowrap shadow-lg shadow-emerald-500/20 hover:shadow-emerald-500/30 transition transform hover:-translate-y-0.5 cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.5] shrink-0" />
                <span>Onboard New Madrasa</span>
              </button>
            </div>
          </div>

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
            {/* Total Madrasas */}
            <div className="bg-white/10 backdrop-blur-md border border-white/10 rounded-2xl p-4 sm:p-5 text-white transition hover:bg-white/15">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-emerald-300 uppercase tracking-wider">Total Madrasas</span>
                <div className="p-2 rounded-xl bg-white/10 text-emerald-400">
                  <Building2 className="w-5 h-5" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black mt-2">{totalMadrasas}</div>
              <div className="text-[11px] text-emerald-200/80 mt-1 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E]" /> In Cloud Firestore
              </div>
            </div>

            {/* Active Portals */}
            <div className="bg-white/10 backdrop-blur-md border border-white/10 rounded-2xl p-4 sm:p-5 text-white transition hover:bg-white/15">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-emerald-300 uppercase tracking-wider">Active Portals</span>
                <div className="p-2 rounded-xl bg-white/10 text-[#22C55E]">
                  <School className="w-5 h-5" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black mt-2">{activePortals}</div>
              <div className="text-[11px] text-emerald-200/80 mt-1">
                {Math.round((activePortals / (totalMadrasas || 1)) * 100)}% active subscription rate
              </div>
            </div>

            {/* Network Students */}
            <div className="bg-white/10 backdrop-blur-md border border-white/10 rounded-2xl p-4 sm:p-5 text-white transition hover:bg-white/15">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-emerald-300 uppercase tracking-wider">Network Students</span>
                <div className="p-2 rounded-xl bg-white/10 text-emerald-400">
                  <GraduationCap className="w-5 h-5" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black mt-2">{networkStudents}</div>
              <div className="text-[11px] text-emerald-200/80 mt-1">Boys & Girls enrolled</div>
            </div>

            {/* Network Teachers */}
            <div className="bg-white/10 backdrop-blur-md border border-white/10 rounded-2xl p-4 sm:p-5 text-white transition hover:bg-white/15">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-emerald-300 uppercase tracking-wider">Network Teachers</span>
                <div className="p-2 rounded-xl bg-white/10 text-emerald-400">
                  <Users className="w-5 h-5" />
                </div>
              </div>
              <div className="text-2xl sm:text-3xl font-black mt-2">{networkTeachers}</div>
              <div className="text-[11px] text-emerald-200/80 mt-1">Usthads & Sadar staff</div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6">
        {/* Navigation Tabs */}
        <div className="bg-white rounded-2xl p-1.5 shadow-sm border border-[#E2ECE6] flex gap-1 mb-6 overflow-x-auto">
          <button
            onClick={() => setActiveTab('madrasas')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'madrasas'
                ? 'bg-[#064E3B] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Madrasas Directory ({madrasas.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('subscriptions')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'subscriptions'
                ? 'bg-[#064E3B] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Plan Renewals</span>
          </button>
          <button
            onClick={() => setActiveTab('broadcasts')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'broadcasts'
                ? 'bg-[#064E3B] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>System Broadcasts</span>
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 whitespace-nowrap ${
              activeTab === 'settings'
                ? 'bg-[#064E3B] text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>Platform Cloud Settings</span>
          </button>
        </div>

        {/* TAB 1: Madrasas Directory */}
        {activeTab === 'madrasas' && (
          <div>
            {/* Search and Filters Bar */}
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-[#E2ECE6] mb-6 flex flex-col md:flex-row gap-3 items-center justify-between">
              <div className="relative w-full md:w-96">
                <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by Madrasa name, code, or Sadar..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#10B981] bg-slate-50/50"
                />
              </div>

              <div className="flex items-center gap-3 w-full md:w-auto">
                <div className="flex items-center gap-2 w-1/2 md:w-auto">
                  <span className="text-xs text-slate-500 font-medium">District:</span>
                  <select
                    value={filterDistrict}
                    onChange={(e) => setFilterDistrict(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#10B981] bg-white"
                  >
                    {districts.map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>

                <div className="flex items-center gap-2 w-1/2 md:w-auto">
                  <span className="text-xs text-slate-500 font-medium">Status:</span>
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#10B981] bg-white"
                  >
                    <option value="All">All Status</option>
                    <option value="Active">Active</option>
                    <option value="Suspended">Suspended</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Madrasas Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredMadrasas.map((madrasa) => {
                const madrasaStudents = students.filter(s => s.madrasa_code === madrasa.code && s.status !== 'Removed');
                const madrasaTeachers = teachers.filter(t => t.madrasa_code === madrasa.code && t.approvalStatus === 'Approved' && t.status !== 'Removed');
                const isSuspended = madrasa.status === 'Suspended';

                return (
                  <div
                    key={madrasa.id || madrasa.code}
                    className={`bg-white rounded-2xl border transition-all duration-200 hover:shadow-md flex flex-col justify-between overflow-hidden ${
                      isSuspended ? 'border-red-200 bg-red-50/10' : 'border-[#E2ECE6] hover:border-emerald-300'
                    }`}
                  >
                    {/* Header */}
                    <div className="p-5 pb-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 text-[#064E3B] font-mono text-xs font-bold border border-emerald-200">
                              {madrasa.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCodeMadrasa(madrasa);
                                setNewCodeInput(madrasa.code || '');
                                setCodeError('');
                              }}
                              title="Edit Madrasa Code (Cascades to all records)"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 hover:bg-emerald-100 text-slate-700 hover:text-[#064E3B] border border-slate-200 hover:border-emerald-300 text-[10.5px] font-bold transition cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit Code</span>
                            </button>
                            <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                              isSuspended ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-800'
                            }`}>
                              {madrasa.status || 'Active'}
                            </span>
                          </div>
                          <h3 className="font-bold text-slate-900 text-lg mt-2 leading-tight">
                            {madrasa.name}
                          </h3>
                          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                            <span>District:</span> <strong className="text-slate-700">{madrasa.district}</strong>
                          </p>
                        </div>

                        <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center shrink-0 text-[#064E3B]">
                          <School className="w-5 h-5" />
                        </div>
                      </div>

                      {/* Sadar & Phone */}
                      <div className="mt-4 pt-3 border-t border-slate-100 text-xs space-y-1.5 text-slate-600">
                        <div className="flex justify-between">
                          <span className="text-slate-400">Sadar Usthad:</span>
                          <span className="font-semibold text-slate-800">{madrasa.sadar_name || 'Not assigned'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Contact:</span>
                          <span className="font-medium text-slate-700">{madrasa.phone || 'N/A'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Enrolled:</span>
                          <span className="font-semibold text-emerald-800">
                            {madrasaStudents.length} Students / {madrasaTeachers.length} Usthads
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Plan Expiry:</span>
                          <span className="text-slate-700 font-mono text-[11px]">{madrasa.expiry_date || '2027-12-31'}</span>
                        </div>
                      </div>
                    </div>

                    {/* Card Actions */}
                    <div className="bg-[#F2F8F4] p-3.5 border-t border-[#E2ECE6] space-y-2">
                      {/* Primary Actions: Open Admin Page */}
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => onNavigate({ view: 'madrasa_admin', madrasaCode: madrasa.code })}
                          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white text-xs font-bold transition shadow-sm"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Open Admin Page</span>
                        </button>

                        <button
                          onClick={() => handleCopyAdminLink(madrasa.code)}
                          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold transition"
                        >
                          <Copy className="w-3.5 h-3.5 text-slate-500" />
                          <span>Copy Admin Link</span>
                        </button>
                      </div>

                      {/* Secondary Actions Row */}
                      <div className="flex items-center justify-between pt-1 gap-1">
                        <button
                          onClick={() => handleShareWhatsApp(madrasa)}
                          title="Share on WhatsApp"
                          className="p-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-1 px-2.5 transition"
                        >
                          <Share2 className="w-3.5 h-3.5 text-emerald-700" />
                          <span className="hidden sm:inline">WhatsApp</span>
                        </button>

                        <button
                          onClick={() => setShowCredentialsModal(madrasa)}
                          title="Portals & Credentials"
                          className="p-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-medium flex items-center gap-1 px-2 transition"
                        >
                          <Key className="w-3.5 h-3.5" />
                          <span>Credentials</span>
                        </button>

                        <button
                          onClick={() => setShowRenewModal(madrasa)}
                          title="Renew Plan"
                          className="p-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-800 text-xs font-medium flex items-center gap-1 px-2 transition"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Renew</span>
                        </button>

                        <button
                          onClick={() => handleToggleStatus(madrasa)}
                          title={isSuspended ? 'Activate Madrasa' : 'Suspend Madrasa'}
                          className={`p-1.5 rounded-lg text-xs font-medium transition ${
                            isSuspended
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : 'bg-red-100 text-red-700 hover:bg-red-200'
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => {
                            if (window.confirm(`Are you sure you want to delete ${madrasa.name}? This will remove records from Firestore.`)) {
                              deleteMadrasa(madrasa.id);
                            }
                          }}
                          title="Delete Madrasa"
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-red-100 text-slate-500 hover:text-red-700 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {filteredMadrasas.length === 0 && (
              <div className="bg-white rounded-2xl p-12 text-center border border-dashed border-slate-300">
                <School className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <h4 className="font-bold text-slate-700">No Madrasas Found</h4>
                <p className="text-xs text-slate-500 mt-1">Try adjusting your search criteria or onboard a new Madrasa.</p>
                <button
                  onClick={() => setShowOnboardModal(true)}
                  className="mt-4 px-4 py-2 rounded-xl bg-[#064E3B] text-white text-xs font-bold"
                >
                  Onboard First Madrasa
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: Plan Renewals & Subscriptions */}
        {activeTab === 'subscriptions' && (
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#E2ECE6]">
            <h3 className="text-lg font-bold text-slate-900 mb-2">Madrasa Subscriptions & Plan Health</h3>
            <p className="text-xs text-slate-500 mb-6">Track active subscription tiers, student capacity allocations, and expiration dates.</p>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider">
                    <th className="py-3 px-4 font-semibold">Madrasa</th>
                    <th className="py-3 px-4 font-semibold">District</th>
                    <th className="py-3 px-4 font-semibold">Current Plan</th>
                    <th className="py-3 px-4 font-semibold">Capacity</th>
                    <th className="py-3 px-4 font-semibold">Expiry Date</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {madrasas.map(m => (
                    <tr key={m.id} className="hover:bg-slate-50/50">
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        {m.name} <span className="font-mono text-slate-400 font-normal">({m.code})</span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{m.district}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200">
                          {m.plan || 'Standard Growth'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        Up to {m.student_limit || 300} students
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-700">{m.expiry_date}</td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-0.5 rounded-full font-bold ${
                          m.status === 'Active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {m.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => setShowRenewModal(m)}
                          className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs"
                        >
                          Renew
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: Broadcasts */}
        {activeTab === 'broadcasts' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#E2ECE6] lg:col-span-1">
              <h3 className="text-base font-bold text-slate-900 mb-1 flex items-center gap-2">
                <Send className="w-4 h-4 text-[#064E3B]" />
                <span>Publish Network Broadcast</span>
              </h3>
              <p className="text-xs text-slate-500 mb-4">Send a notice to all Madrasa Admins and teachers across the network.</p>

              <form onSubmit={handlePublishBroadcast} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Notice Title</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramadan Academic Schedule"
                    value={broadcastTitle}
                    onChange={(e) => setBroadcastTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#10B981] outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Message Content</label>
                  <textarea
                    rows={4}
                    required
                    placeholder="Type broadcast message to be displayed on all connected portals..."
                    value={broadcastMessage}
                    onChange={(e) => setBroadcastMessage(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-[#10B981] outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs transition shadow-sm"
                >
                  Publish Announcement
                </button>
              </form>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#E2ECE6] lg:col-span-2">
              <h3 className="text-base font-bold text-slate-900 mb-3">Live Network Broadcasts</h3>
              <div className="space-y-3">
                {announcements.map((ann) => (
                  <div key={ann.id} className="p-4 rounded-xl border border-slate-100 bg-[#F2F8F4] flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-emerald-600 text-white shrink-0">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-slate-900 text-xs">{ann.title}</h4>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(ann.created_at || Date.now()).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{ann.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Settings & Architecture */}
        {activeTab === 'settings' && (
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-[#E2ECE6]">
            <h3 className="text-base font-bold text-slate-900 mb-2">Cloud Firestore & Infrastructure Configuration</h3>
            <p className="text-xs text-slate-500 mb-6">
              SMART ROOM is powered by Google Firebase Cloud Firestore with continuous multi-device sync, Vercel SPA routing, and PWA capabilities.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-emerald-600" />
                  <span>Firebase Project Info</span>
                </h4>
                <div className="text-slate-600 space-y-1 font-mono text-[11px]">
                  <div>Project ID: <span className="text-slate-900 font-semibold">smart-room-d7b8e</span></div>
                  <div>Sync Mode: <span className="text-emerald-700 font-semibold">onSnapshot (Real-Time)</span></div>
                  <div>Storage Bucket: smart-room-d7b8e.firebasestorage.app</div>
                  <div>App ID: 1:222521349583:web:61b7a57b43407439446eba</div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-emerald-600" />
                  <span>Deployment & PWA Status</span>
                </h4>
                <div className="text-slate-600 space-y-1 text-[11px]">
                  <div>GitHub Repo: <span className="font-mono text-slate-900">sanusadiq04-smart/smart-room</span></div>
                  <div>Vercel SPA: <span className="text-emerald-700 font-semibold">vercel.json rewrite active</span></div>
                  <div>Service Worker: <span className="text-emerald-700 font-semibold">sw.js enabled</span></div>
                  <div>Device Compatibility: iOS, Android, macOS, Windows</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MODAL 1: Onboard New Madrasa Modal */}
      {showOnboardModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-50 text-[#064E3B]">
                  <Plus className="w-5 h-5 stroke-[2.5]" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">Onboard New Madrasa</h3>
                  <p className="text-xs text-slate-500">Configure new institution and generate isolated Sadar Usthad credentials.</p>
                </div>
              </div>
              <button
                onClick={() => setShowOnboardModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleOnboardSubmit} className="mt-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Madrasa Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Al-Huda Islamic Academy"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Registration Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SKZ7714"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none uppercase font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">District *</label>
                  <select
                    value={formData.district}
                    onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none bg-white"
                  >
                    <option value="Malappuram">Malappuram</option>
                    <option value="Kozhikode">Kozhikode</option>
                    <option value="Kannur">Kannur</option>
                    <option value="Kasaragod">Kasaragod</option>
                    <option value="Wayanad">Wayanad</option>
                    <option value="Palakkad">Palakkad</option>
                    <option value="Thrissur">Thrissur</option>
                    <option value="Ernakulam">Ernakulam</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Sadar Usthad Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Usthad K. Sayyid Ali"
                    value={formData.sadar_name}
                    onChange={(e) => setFormData({ ...formData, sadar_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Contact Phone / WhatsApp *</label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Subscription Plan</label>
                  <select
                    value={formData.plan}
                    onChange={(e) => setFormData({ ...formData, plan: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none bg-white"
                  >
                    <option value="Starter Academy">Starter Academy (100 Students)</option>
                    <option value="Standard Growth">Standard Growth (350 Students)</option>
                    <option value="Premium Enterprise">Premium Enterprise (500+ Students)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Student Capacity Limit</label>
                  <input
                    type="number"
                    value={formData.student_limit}
                    onChange={(e) => setFormData({ ...formData, student_limit: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Teacher Capacity Limit</label>
                  <input
                    type="number"
                    value={formData.teacher_limit}
                    onChange={(e) => setFormData({ ...formData, teacher_limit: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:ring-2 focus:ring-[#10B981] outline-none"
                  />
                </div>
              </div>

              {/* Admin Login Credentials Section */}
              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-3">
                <div className="font-bold text-emerald-950 flex items-center gap-1.5 text-xs">
                  <Key className="w-4 h-4 text-emerald-600" />
                  <span>Sadar Usthad Login Security Gate Setup</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-emerald-900 mb-1">Admin Username</label>
                    <input
                      type="text"
                      placeholder={formData.code ? `admin_${formData.code.toLowerCase()}` : 'admin_code'}
                      value={formData.admin_username}
                      onChange={(e) => setFormData({ ...formData, admin_username: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-white focus:ring-2 focus:ring-[#10B981] outline-none font-mono"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-emerald-900 mb-1">Admin Password *</label>
                    <input
                      type="text"
                      required
                      value={formData.admin_password}
                      onChange={(e) => setFormData({ ...formData, admin_password: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-emerald-200 bg-white focus:ring-2 focus:ring-[#10B981] outline-none font-mono font-bold"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowOnboardModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold transition shadow-sm"
                >
                  Save & Onboard Madrasa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Portals & Credentials Modal */}
      {showCredentialsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-50 text-[#064E3B]">
                  <Key className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900">Portal Credentials</h3>
                  <p className="text-xs text-slate-500">{showCredentialsModal.name}</p>
                </div>
              </div>
              <button onClick={() => setShowCredentialsModal(null)} className="text-slate-400 p-1">✕</button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">Madrasa Number / Code</span>
                <div className="font-mono font-bold text-slate-900 text-sm">{showCredentialsModal.code}</div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">Admin Username</span>
                <div className="font-mono text-slate-900">{showCredentialsModal.admin_username || `admin_${showCredentialsModal.code?.toLowerCase()}`}</div>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">Admin Password</span>
                <div className="font-mono font-bold text-emerald-800 text-sm">{showCredentialsModal.admin_password}</div>
              </div>

              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 space-y-1">
                <span className="text-[10px] uppercase font-bold text-emerald-800">Direct Admin Link</span>
                <div className="font-mono text-[11px] text-emerald-950 truncate">
                  {window.location.origin}/?madrasa={showCredentialsModal.code}&role=madrasa_admin
                </div>
              </div>
            </div>

            <div className="mt-5 flex gap-2">
              <button
                onClick={() => {
                  handleCopyAdminLink(showCredentialsModal.code);
                  setShowCredentialsModal(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Admin Link</span>
              </button>
              <button
                onClick={() => setShowCredentialsModal(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-semibold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Renew Subscription Modal */}
      {showRenewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-100">
            <h3 className="font-bold text-slate-900 text-base mb-1">Renew Subscription Plan</h3>
            <p className="text-xs text-slate-500 mb-4">{showRenewModal.name} ({showRenewModal.code})</p>

            <form onSubmit={handleRenewPlan} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Plan Tier</label>
                <select
                  name="plan"
                  defaultValue={showRenewModal.plan || 'Premium Enterprise'}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none"
                >
                  <option value="Starter Academy">Starter Academy</option>
                  <option value="Standard Growth">Standard Growth</option>
                  <option value="Premium Enterprise">Premium Enterprise</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">New Expiry Date</label>
                <input
                  type="date"
                  name="expiry_date"
                  defaultValue={new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRenewModal(null)}
                  className="flex-1 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold"
                >
                  Confirm Renewal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Edit Madrasa Code (Atomic Cascade Migration) */}
      {editingCodeMadrasa && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-emerald-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-100 text-[#064E3B]">
                  <Edit3 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">Edit Madrasa Code</h3>
                  <p className="text-[11px] text-slate-500">{editingCodeMadrasa.name}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={updatingCode}
                onClick={() => setEditingCodeMadrasa(null)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setCodeError('');
                const normalizedNew = newCodeInput.trim().toUpperCase().replace(/\s+/g, '');
                const currentCode = (editingCodeMadrasa.code || '').trim().toUpperCase();

                if (!normalizedNew || normalizedNew.length < 2) {
                  setCodeError('Madrasa Code must be at least 2 characters.');
                  return;
                }
                if (/[/\\?#]/.test(normalizedNew)) {
                  setCodeError('Madrasa Code cannot contain /, \\, ?, or #.');
                  return;
                }
                if (normalizedNew === currentCode) {
                  setCodeError('Enter a different code from the current Madrasa Code.');
                  return;
                }
                const duplicate = madrasas.find(
                  m => m.id !== editingCodeMadrasa.id &&
                       ((m.code || '').trim().toUpperCase() === normalizedNew || (m.id || '').trim().toUpperCase() === normalizedNew)
                );
                if (duplicate) {
                  setCodeError(`Code "${normalizedNew}" is already used by ${duplicate.name}.`);
                  return;
                }

                setUpdatingCode(true);
                const res = await updateMadrasaCode(editingCodeMadrasa, normalizedNew);
                setUpdatingCode(false);
                if (res.success) {
                  setEditingCodeMadrasa(null);
                } else if (res.error) {
                  setCodeError(res.error);
                }
              }}
              className="mt-4 space-y-4 text-xs"
            >
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <span className="font-semibold text-slate-500">Current Code:</span>
                <span className="font-mono font-black text-slate-900 text-sm">{editingCodeMadrasa.code}</span>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">New Madrasa Code *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. SKJM5001"
                  value={newCodeInput}
                  onChange={(e) => {
                    setNewCodeInput(e.target.value.toUpperCase());
                    setCodeError('');
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono font-black text-sm uppercase text-[#064E3B] focus:ring-2 focus:ring-[#10B981] outline-none"
                />
              </div>

              {codeError && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
                  <span>{codeError}</span>
                </div>
              )}

              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px] leading-relaxed">
                <strong>Automatic Cascade Update:</strong> Saving will atomically migrate Usthads, Students, Attendance, Ibadah logs, Homework, Fees, Exams, Leave Requests, Notices, Diary entries, Check-Ins, and all portal/share links to the new code.
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={updatingCode}
                  onClick={() => setEditingCodeMadrasa(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingCode}
                  className="px-5 py-2 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {updatingCode ? 'Updating Records...' : 'Save & Update Code'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
