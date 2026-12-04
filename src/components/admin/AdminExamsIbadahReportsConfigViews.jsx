import React, { useState } from 'react';
import Avatar from '../Avatar';
import MarkCardModal from '../MarkCardModal';
import RankPosterModal from '../RankPosterModal';
import IbadahIcon from '../IbadahIcon';
import {
  Award, Plus, Trophy, Save, Trash2, BookOpen,
  Bell, Send, Settings, Download, Printer, Share2,
  Check, Eye
} from 'lucide-react';
import {
  isSameClassAndDivision,
  computeClassRankings,
  computeDailyIbadahMetrics,
  computeLetterGrade,
  getPeriodDateRange
} from '../../utils/analytics';

/**
 * 1. EXAMS MANAGEMENT & MARK CARDS / RANK POSTERS
 */
export function AdminExamsView({
  madrasa,
  assignedClassesList = [],
  approvedStudents = [],
  exams = [],
  createExam,
  updateExamMarks,
  updateExamStatus,
  deleteExam
}) {
  const todayStr = new Date().toISOString().split('T')[0];
  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState('');
  const [selectedClassKey, setSelectedClassKey] = useState(assignedClassesList[0]?.key || '');
  const [date, setDate] = useState(todayStr);
  const [subjectsText, setSubjectsText] = useState('Quran, Fiqh, Aqeedah, Arabic');
  const [maxMarksPerSub, setMaxMarksPerSub] = useState('50');
  const [workflowStatus, setWorkflowStatus] = useState('Mark Entry Open'); // 'Draft' | 'Mark Entry Open' | 'Published'

  const [editingExamId, setEditingExamId] = useState(null);
  const [marksDraft, setMarksDraft] = useState({});
  const [markCardPreview, setMarkCardPreview] = useState(null);
  const [rankPosterExam, setRankPosterExam] = useState(null);

  const madrasaExams = exams
    .filter(ex => ex.madrasa_code === madrasa.code)
    .sort((a, b) => (b.date || b.created_at || '').localeCompare(a.date || a.created_at || ''));

  const handleCreate = async (e) => {
    e.preventDefault();
    const clsItem = assignedClassesList.find(c => c.key === selectedClassKey) || assignedClassesList[0];
    if (!title.trim() || !clsItem) return;

    const parsedSubs = subjectsText
      .split(',')
      .map(s => s.trim())
      .filter(Boolean)
      .map(name => ({ name, max_marks: Number(maxMarksPerSub) || 50 }));

    const subjects = parsedSubs.length > 0 ? parsedSubs : [{ name: 'General', max_marks: Number(maxMarksPerSub) || 100 }];
    const totalMax = subjects.reduce((s, x) => s + x.max_marks, 0);

    const res = await createExam({
      madrasa_code: madrasa.code,
      class_name: clsItem.class_name,
      division: clsItem.division,
      type: 'exam',
      title: title.trim(),
      subject: subjects.map(s => s.name).join(', '),
      date,
      max_marks: totalMax,
      subjects,
      workflow_status: workflowStatus,
      published: workflowStatus === 'Published',
      created_by: madrasa.sadar_name || 'Sadar Usthad'
    });

    if (res.success) {
      setShowModal(false);
      setTitle('');
    }
  };

  const getExamStudents = (exam) =>
    approvedStudents.filter(st =>
      isSameClassAndDivision(st.class_name, st.division, exam.class_name, exam.division)
    );

  const openEditor = (exam) => {
    setEditingExamId(exam.id);
    const next = {};
    getExamStudents(exam).forEach(st => {
      const m = exam.marks?.[st.id] || {};
      next[st.id] = {
        obtained: m.obtained ?? '',
        subject_marks: m.subject_marks || {},
        remark: m.remark || ''
      };
    });
    setMarksDraft(next);
  };

  const handleSaveMarks = async (exam) => {
    const cleanMarks = {};
    const maxMarks = Number(exam.max_marks) || 100;
    const subjects = Array.isArray(exam.subjects) && exam.subjects.length > 0 ? exam.subjects : null;

    getExamStudents(exam).forEach(st => {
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

    await updateExamMarks(exam.id, cleanMarks);
    setEditingExamId(null);
  };

  const buildRankEntries = (exam) => {
    const maxMarks = Number(exam.max_marks) || 100;
    return getExamStudents(exam)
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
      .map((e, i) => ({ ...e, rank: i + 1 }));
  };

  return (
    <div className="mt-4 sm:mt-6 space-y-5">
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-black text-slate-900">Exams, Marks & Mark Cards</h3>
          <p className="text-xs text-slate-500">Create exams, manage Draft / Mark Entry Open / Published states & print Mark Cards.</p>
        </div>
        <button
          onClick={() => {
            setSelectedClassKey(assignedClassesList[0]?.key || '');
            setShowModal(true);
          }}
          disabled={assignedClassesList.length === 0}
          className="px-4 py-2 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          <span>Create Exam</span>
        </button>
      </div>

      {madrasaExams.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 text-center text-slate-400 border border-[#E2ECE6] text-xs">
          No exams or class tests created yet for this madrasa.
        </div>
      ) : (
        <div className="space-y-4">
          {madrasaExams.map(ex => {
            const status = ex.workflow_status || (ex.published !== false ? 'Published' : 'Draft');
            const isEditing = editingExamId === ex.id;
            const examStudents = getExamStudents(ex);
            const subjects = Array.isArray(ex.subjects) && ex.subjects.length > 0 ? ex.subjects : null;
            const rankedList = buildRankEntries(ex);

            return (
              <div key={ex.id} className="bg-white rounded-3xl p-5 border border-[#E2ECE6] shadow-sm space-y-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-[#064E3B] text-[10px] font-black">
                        {ex.class_name} {ex.division && ex.division !== 'None' ? `Div ${ex.division}` : ''}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                        {ex.type === 'class_test' ? 'Class Test' : 'Exam'} • Max {ex.max_marks}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500">{ex.date}</span>
                    </div>
                    <h4 className="font-black text-slate-900 text-base mt-1">{ex.title}</h4>
                    <p className="text-xs text-slate-500">{ex.subject}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={status}
                      onChange={(e) => updateExamStatus(ex.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50"
                    >
                      <option value="Draft">Draft</option>
                      <option value="Mark Entry Open">Mark Entry Open</option>
                      <option value="Published">Published</option>
                    </select>
                    <button
                      onClick={() => isEditing ? setEditingExamId(null) : openEditor(ex)}
                      className="px-3 py-1.5 rounded-xl bg-[#064E3B] text-white font-bold text-xs cursor-pointer"
                    >
                      {isEditing ? 'Close Marks' : 'Enter / View Marks'}
                    </button>
                    <button
                      onClick={() => setRankPosterExam(ex)}
                      className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-950 border border-amber-300 font-bold text-xs flex items-center gap-1 cursor-pointer"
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

                {isEditing && (
                  <div className="p-4 rounded-2xl bg-[#F2F8F4] border border-emerald-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-xs text-slate-900">Marks Entry Sheet ({examStudents.length} Students)</span>
                      <button
                        onClick={() => handleSaveMarks(ex)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#22C55E] text-[#071326] font-black text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save Marks</span>
                      </button>
                    </div>
                    <div className="divide-y divide-emerald-100">
                      {examStudents.map(st => {
                        const draft = marksDraft[st.id] || { obtained: '', subject_marks: {}, remark: '' };
                        return (
                          <div key={st.id} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-slate-900">#{st.roll_number} {st.name}</span>
                            <div className="flex flex-wrap items-center gap-2">
                              {subjects && subjects.length > 1 ? (
                                subjects.map(sub => (
                                  <label key={sub.name} className="flex items-center gap-1">
                                    <span className="text-[11px] text-slate-600">{sub.name}:</span>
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
                                      className="w-14 px-2 py-1 rounded-lg border border-slate-200 bg-white font-mono font-bold"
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
                                  className="w-20 px-2 py-1 rounded-lg border border-slate-200 bg-white font-mono font-bold"
                                />
                              )}
                              <input
                                type="text"
                                placeholder="Remark..."
                                value={draft.remark}
                                onChange={(e) => setMarksDraft(p => ({ ...p, [st.id]: { ...draft, remark: e.target.value } }))}
                                className="w-28 px-2 py-1 rounded-lg border border-slate-200 bg-white"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {rankedList.length > 0 && !isEditing && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                    {rankedList.map(r => (
                      <button
                        key={r.student.id}
                        onClick={() => setMarkCardPreview({
                          exam: ex,
                          student: r.student,
                          rankInfo: {
                            rank: r.rank,
                            totalStudents: rankedList.length,
                            classAvgPct: Math.round(rankedList.reduce((s, x) => s + x.pct, 0) / rankedList.length)
                          }
                        })}
                        className="px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-bold text-slate-800 flex items-center gap-1 cursor-pointer"
                      >
                        <span className="text-[#064E3B] font-black">#{r.rank}</span>
                        <span>{r.student.name}</span>
                        <span className="text-[10px] font-mono text-emerald-700">({r.pct}%)</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100">
            <h3 className="font-extrabold text-slate-900 text-base mb-4">Create Exam</h3>
            <form onSubmit={handleCreate} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Exam Name *</label>
                <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Half-Yearly Examination" className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Class & Division *</label>
                  <select value={selectedClassKey} onChange={(e) => setSelectedClassKey(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                    {assignedClassesList.map(c => (
                      <option key={c.key} value={c.key}>{c.full_label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Exam Date *</label>
                  <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Subjects (comma-separated)</label>
                  <input type="text" value={subjectsText} onChange={(e) => setSubjectsText(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Max Marks / Subject</label>
                  <input type="number" min="1" value={maxMarksPerSub} onChange={(e) => setMaxMarksPerSub(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Status</label>
                <select value={workflowStatus} onChange={(e) => setWorkflowStatus(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                  <option value="Draft">Draft</option>
                  <option value="Mark Entry Open">Mark Entry Open</option>
                  <option value="Published">Published</option>
                </select>
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 py-2.5 rounded-xl bg-slate-100 font-bold cursor-pointer">Cancel</button>
                <button type="submit" className="flex-1 py-2.5 rounded-xl bg-[#064E3B] text-white font-bold cursor-pointer">Create Exam</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <MarkCardModal
        isOpen={!!markCardPreview}
        onClose={() => setMarkCardPreview(null)}
        madrasaName={madrasa.name}
        madrasaCode={madrasa.code}
        student={markCardPreview?.student}
        exam={markCardPreview?.exam}
        rankInfo={markCardPreview?.rankInfo}
      />

      <RankPosterModal
        isOpen={!!rankPosterExam}
        onClose={() => setRankPosterExam(null)}
        madrasaName={madrasa.name}
        madrasaCode={madrasa.code}
        className={rankPosterExam?.class_name || ''}
        division={rankPosterExam?.division || 'None'}
        title={rankPosterExam?.title || 'Exam Rank Poster'}
        subtitle={rankPosterExam ? `${rankPosterExam.date || ''}` : ''}
        entries={rankPosterExam ? buildRankEntries(rankPosterExam) : []}
      />
    </div>
  );
}

/**
 * 2. IBADAH & PERFORMANCE RANKING VIEW
 */
export function AdminIbadahRankingView({
  madrasa,
  assignedClassesList = [],
  approvedStudents = [],
  ibadahRecords = [],
  attendance = [],
  homework = [],
  exams = []
}) {
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedClassKey, setSelectedClassKey] = useState(assignedClassesList[0]?.key || 'all');
  const [period, setPeriod] = useState('last_7_days');
  const [customStart, setCustomStart] = useState(todayStr);
  const [customEnd, setCustomEnd] = useState(todayStr);
  const [rankingTab, setRankingTab] = useState('overall'); // 'overall' | 'ibadah'
  const [showPoster, setShowPoster] = useState(false);

  const selectedCls = selectedClassKey === 'all'
    ? null
    : assignedClassesList.find(c => c.key === selectedClassKey);

  const targetStudents = selectedCls
    ? approvedStudents.filter(st => isSameClassAndDivision(st.class_name, st.division, selectedCls.class_name, selectedCls.division))
    : approvedStudents;

  const rankings = computeClassRankings({
    students: targetStudents,
    ibadahRecords,
    attendance,
    homework,
    exams,
    madrasaCode: madrasa.code,
    className: selectedCls?.class_name || '',
    division: selectedCls?.division || 'None',
    period,
    customStart,
    customEnd
  });

  const activeList = rankingTab === 'overall' ? rankings.overallLeaderboard : rankings.ibadahLeaderboard;

  return (
    <div className="mt-4 sm:mt-6 space-y-5">
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <IbadahIcon className="w-5 h-5 text-[#064E3B] shrink-0" />
              <span>Ibadah & Performance Rankings</span>
            </h3>
            <p className="text-xs text-slate-500">{rankings.startDate} to {rankings.endDate} • Real-time Firestore leaderboard</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={selectedClassKey}
              onChange={(e) => setSelectedClassKey(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
            >
              <option value="all">All Classes Combined</option>
              {assignedClassesList.map(c => (
                <option key={c.key} value={c.key}>{c.full_label}</option>
              ))}
            </select>
            <button
              onClick={() => setShowPoster(true)}
              className="px-3.5 py-1.5 rounded-xl bg-amber-100 text-amber-950 border border-amber-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>Rank Poster</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'last_7_days', label: 'Last 7 Days' },
            { id: 'this_month', label: 'This Month' },
            { id: 'last_month', label: 'Last Month' },
            { id: 'custom', label: 'Custom' }
          ].map(p => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                period === p.id ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
          {period === 'custom' && (
            <div className="flex items-center gap-1.5 text-xs">
              <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="px-2 py-1 rounded-lg border border-slate-200" />
              <span>to</span>
              <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="px-2 py-1 rounded-lg border border-slate-200" />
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

        {activeList.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">No enrolled students found for ranking.</p>
        ) : (
          <div className="space-y-2.5">
            {activeList.map(entry => (
              <div key={entry.student.id} className="p-3.5 rounded-2xl border border-slate-200 bg-[#F8FAF9] flex items-center justify-between gap-3">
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
                      {entry.student.class_name} {entry.student.division !== 'None' ? `Div ${entry.student.division}` : ''} •{' '}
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
        )}
      </div>

      <RankPosterModal
        isOpen={showPoster}
        onClose={() => setShowPoster(false)}
        madrasaName={madrasa.name}
        madrasaCode={madrasa.code}
        className={selectedCls?.class_name || 'All Classes'}
        division={selectedCls?.division || 'None'}
        title={rankingTab === 'overall' ? 'Overall Best Students' : 'Best Ibadah Performance'}
        subtitle={`${rankings.startDate} to ${rankings.endDate}`}
        entries={activeList.map(e => ({
          rank: e.rank,
          student: e.student,
          scoreLabel: rankingTab === 'overall' ? `${e.overallScore}%` : `${e.ibadahScore} pts`,
          detailLabel: `${e.student.class_name} • Streak: ${e.streak}d • Consistency: ${e.consistency}%`
        }))}
      />
    </div>
  );
}

/**
 * 3. INSTITUTIONAL REPORTS VIEW
 */
export function AdminReportsView({
  madrasa,
  activeTeachers = [],
  pendingTeachers = [],
  approvedStudents = [],
  pendingStudents = [],
  attendance = [],
  homework = [],
  ibadahRecords = [],
  teacherCheckIns = [],
  showToast
}) {
  const [reportTab, setReportTab] = useState('portal_access'); // 'portal_access' | 'attendance' | 'homework' | 'ibadah' | 'faculty_diligence'

  const madrasaAtt = attendance.filter(a => a.madrasa_code === madrasa.code);
  const madrasaHw = homework.filter(h => h.madrasa_code === madrasa.code);
  const madrasaIbadah = ibadahRecords.filter(ib => ib.madrasa_code === madrasa.code);
  const madrasaCheckIns = teacherCheckIns.filter(c => c.madrasa_code === madrasa.code);

  const exportCsv = () => {
    let csv = '';
    if (reportTab === 'portal_access') {
      csv = ['Role,Name,Status,Phone,Classes/Class'].concat(
        activeTeachers.map(t => `Usthad,"${t.name}",Approved,"${t.phone}","${(t.classes || []).map(c => c.class_name).join(';')}"`),
        approvedStudents.map(s => `Student,"${s.name}",Approved,"${s.phone}","${s.class_name} ${s.division || ''}"`)
      ).join('\n');
    } else if (reportTab === 'attendance') {
      csv = ['Date,Student,Class,Status,ArrivalTime'].concat(
        madrasaAtt.map(a => `${a.date},"${approvedStudents.find(s => s.id === a.student_id)?.name || a.student_id}","${a.class_name}",${a.status},${a.arrival_time || ''}`)
      ).join('\n');
    } else if (reportTab === 'faculty_diligence') {
      csv = ['Usthad,Phone,DaysCheckedIn'].concat(
        activeTeachers.map(t => `"${t.name}","${t.phone}",${madrasaCheckIns.filter(c => c.teacher_id === t.id).length}`)
      ).join('\n');
    } else {
      csv = `Report,${reportTab}\nMadrasa,"${madrasa.name}"\nCode,${madrasa.code}`;
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${madrasa.code}_${reportTab}_report.csv`;
    a.click();
    showToast('CSV report downloaded!');
  };

  const handleShareWhatsApp = () => {
    const summary = `*${madrasa.name} (${madrasa.code})*\nInstitutional Report: ${reportTab.replace('_', ' ').toUpperCase()}\nActive Usthads: ${activeTeachers.length}\nApproved Students: ${approvedStudents.length}\nAttendance Logs: ${madrasaAtt.length}\nIbadah Logs: ${madrasaIbadah.length}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(summary)}`, '_blank');
  };

  return (
    <div className="mt-4 sm:mt-6 bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-5">
      {/* Print-ready Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <div className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
            {madrasa.name} • Code: {madrasa.code}
          </div>
          <h3 className="text-lg font-black text-slate-900">Institutional Reports</h3>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button onClick={exportCsv} className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#064E3B] font-bold text-xs flex items-center gap-1 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> <span>CSV</span>
          </button>
          <button onClick={() => window.print()} className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 font-bold text-xs flex items-center gap-1 cursor-pointer">
            <Printer className="w-3.5 h-3.5" /> <span>Print / PDF</span>
          </button>
          <button onClick={handleShareWhatsApp} className="px-3 py-1.5 rounded-xl bg-[#22C55E] text-[#071326] font-black text-xs flex items-center gap-1 cursor-pointer">
            <Share2 className="w-3.5 h-3.5" /> <span>WhatsApp</span>
          </button>
        </div>
      </div>

      {/* Report Category Tabs */}
      <div className="flex flex-wrap gap-1.5 print:hidden">
        {[
          { id: 'portal_access', label: 'Portal Access' },
          { id: 'attendance', label: 'Attendance' },
          { id: 'homework', label: 'Homework' },
          { id: 'ibadah', label: 'Ibadah' },
          { id: 'faculty_diligence', label: 'Faculty Diligence' }
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setReportTab(t.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
              reportTab === t.id ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-slate-50 text-slate-700 border-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {reportTab === 'portal_access' && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
            <div className="text-[11px] font-bold text-emerald-800">Active Usthads</div>
            <div className="text-2xl font-black text-[#064E3B]">{activeTeachers.length}</div>
          </div>
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
            <div className="text-[11px] font-bold text-amber-800">Pending Usthads</div>
            <div className="text-2xl font-black text-amber-800">{pendingTeachers.length}</div>
          </div>
          <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200">
            <div className="text-[11px] font-bold text-blue-800">Approved Students</div>
            <div className="text-2xl font-black text-blue-950">{approvedStudents.length}</div>
          </div>
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold text-slate-600">Pending Students</div>
            <div className="text-2xl font-black text-slate-900">{pendingStudents.length}</div>
          </div>
        </div>
      )}

      {reportTab === 'attendance' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
            <div className="text-[11px] font-bold text-emerald-800">Total Attendance Marks</div>
            <div className="text-2xl font-black text-[#064E3B]">{madrasaAtt.length}</div>
          </div>
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
            <div className="text-[11px] font-bold text-emerald-800">Present / Late Count</div>
            <div className="text-2xl font-black text-[#064E3B]">{madrasaAtt.filter(a => a.status === 'Present' || a.status === 'Late').length}</div>
          </div>
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200">
            <div className="text-[11px] font-bold text-red-800">Absent Count</div>
            <div className="text-2xl font-black text-red-700">{madrasaAtt.filter(a => a.status === 'Absent').length}</div>
          </div>
        </div>
      )}

      {reportTab === 'homework' && (
        <div className="space-y-3">
          <div className="text-xs text-slate-600 font-bold">Total Homework Assignments Published: {madrasaHw.length}</div>
          {madrasaHw.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No homework records yet.</p>
          ) : (
            <div className="space-y-2">
              {madrasaHw.map(hw => {
                const subs = Object.values(hw.submissions || {});
                const checked = subs.filter(s => s.status === 'Checked').length;
                return (
                  <div key={hw.id} className="p-3 rounded-xl bg-[#F2F8F4] border border-[#E2ECE6] flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-slate-900">{hw.title}</span>
                      <span className="text-slate-500 ml-2">({hw.class_name})</span>
                    </div>
                    <span className="font-bold text-[#064E3B]">{checked} Checked</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {reportTab === 'ibadah' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
            <div className="text-[11px] font-bold text-emerald-800">Total Ibadah Submissions</div>
            <div className="text-2xl font-black text-[#064E3B]">{madrasaIbadah.length}</div>
          </div>
          <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200">
            <div className="text-[11px] font-bold text-blue-800">Total Quran Pages Logged</div>
            <div className="text-2xl font-black text-blue-900">
              {madrasaIbadah.reduce((s, r) => s + (Number(r.quran_pages) || 0), 0)}
            </div>
          </div>
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
            <div className="text-[11px] font-bold text-amber-800">Avg Daily Score</div>
            <div className="text-2xl font-black text-amber-900">
              {madrasaIbadah.length > 0
                ? Math.round(madrasaIbadah.reduce((s, r) => s + computeDailyIbadahMetrics(r).score, 0) / madrasaIbadah.length)
                : 0}
            </div>
          </div>
        </div>
      )}

      {reportTab === 'faculty_diligence' && (
        <div className="space-y-2.5">
          {activeTeachers.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No active Usthads yet.</p>
          ) : (
            activeTeachers.map(tch => {
              const logs = madrasaCheckIns.filter(c => c.teacher_id === tch.id);
              return (
                <div key={tch.id} className="p-3.5 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5">
                    <Avatar src={tch.photo_url} name={tch.name} sizeClass="w-8 h-8" textClass="text-xs" />
                    <div>
                      <div className="font-bold text-slate-900">{tch.name}</div>
                      <div className="text-[11px] text-slate-500">{tch.phone}</div>
                    </div>
                  </div>
                  <span className="font-black text-[#064E3B]">{logs.length} Day(s) Checked In</span>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

/**
 * 4. NOTIFICATIONS & NOTICES VIEW
 */
export function AdminNoticesView({
  madrasa,
  assignedClassesList = [],
  announcements = [],
  addAnnouncement,
  deleteAnnouncement
}) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [targetRole, setTargetRole] = useState('All'); // 'All' | 'Teachers Only' | 'Parents & Students'
  const [targetClass, setTargetClass] = useState('all');

  const madrasaNotices = announcements
    .filter(a => !a.madrasa_code || a.madrasa_code === madrasa.code)
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));

  const handleSend = async (e) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    const res = await addAnnouncement({
      madrasa_code: madrasa.code,
      title: title.trim(),
      message: message.trim(),
      target_role: targetRole,
      target_class: targetClass,
      sender: madrasa.sadar_name || 'Sadar Usthad'
    });
    if (res.success) {
      setTitle('');
      setMessage('');
    }
  };

  return (
    <div className="mt-4 sm:mt-6 space-y-5">
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm">
        <h3 className="text-lg font-black text-slate-900 flex items-center gap-2 mb-1">
          <Bell className="w-5 h-5 text-emerald-600" />
          <span>Send Madrasa Notification / Notice</span>
        </h3>
        <p className="text-xs text-slate-500 mb-4">Broadcast announcements to teachers, parents, or specific classes.</p>

        <form onSubmit={handleSend} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Target Role</label>
              <select value={targetRole} onChange={(e) => setTargetRole(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="All">All (Teachers, Parents & Students)</option>
                <option value="Teachers Only">Teachers Only</option>
                <option value="Parents & Students">Parents & Students</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Class Filter (Optional)</label>
              <select value={targetClass} onChange={(e) => setTargetClass(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
                <option value="all">All Classes</option>
                {assignedClassesList.map(c => (
                  <option key={c.key} value={c.full_label}>{c.full_label}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Notice Title *</label>
            <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Holiday Notice / Parent Meeting" className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Message *</label>
            <textarea rows={3} required value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write notice details..." className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#064E3B] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer">
            <Send className="w-3.5 h-3.5 text-[#22C55E]" />
            <span>Broadcast Notice</span>
          </button>
        </form>
      </div>

      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-3">
        <h4 className="font-extrabold text-slate-900 text-sm">Sent Notices ({madrasaNotices.length})</h4>
        {madrasaNotices.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">No notices sent yet.</p>
        ) : (
          <div className="space-y-2.5">
            {madrasaNotices.map(n => (
              <div key={n.id} className="p-4 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-slate-900 text-sm">{n.title}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-[#064E3B] text-[10px] font-bold">
                      {n.target_role || 'All'} {n.target_class && n.target_class !== 'all' ? `• ${n.target_class}` : ''}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 mt-1">{n.message}</p>
                </div>
                {n.madrasa_code === madrasa.code && (
                  <button onClick={() => deleteAnnouncement(n.id)} className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 cursor-pointer shrink-0">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * 5. MADRASA CONFIGURATION VIEW (Zero password-change fields!)
 */
export function AdminConfigView({ madrasa, updateMadrasa }) {
  const [name, setName] = useState(madrasa.name || '');
  const [district, setDistrict] = useState(madrasa.district || '');
  const [sadarName, setSadarName] = useState(madrasa.sadar_name || '');
  const [phone, setPhone] = useState(madrasa.phone || '');
  const [academicYear, setAcademicYear] = useState(madrasa.academic_year || '2026-2027');
  const [sessionStart, setSessionStart] = useState(madrasa.session_start_time || '07:00');
  const [sessionEnd, setSessionEnd] = useState(madrasa.session_end_time || '09:00');
  const [attendanceMode, setAttendanceMode] = useState(madrasa.attendance_mode || 'detailed');
  const [ibadahAlert, setIbadahAlert] = useState(madrasa.ibadah_alert_enabled !== false);
  const [portalModules, setPortalModules] = useState({
    ibadah: madrasa.portal_modules?.ibadah !== false,
    attendance: madrasa.portal_modules?.attendance !== false,
    homework: madrasa.portal_modules?.homework !== false,
    fees: madrasa.portal_modules?.fees !== false,
    exams: madrasa.portal_modules?.exams !== false,
    diary: madrasa.portal_modules?.diary !== false,
    leave: madrasa.portal_modules?.leave !== false,
    ranking: madrasa.portal_modules?.ranking !== false
  });
  const [saving, setSaving] = useState(false);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSaving(true);
    await updateMadrasa(madrasa.id || madrasa.code, {
      name: name.trim(),
      district: district.trim(),
      sadar_name: sadarName.trim(),
      phone: phone.trim(),
      academic_year: academicYear.trim(),
      session_start_time: sessionStart,
      session_end_time: sessionEnd,
      attendance_mode: attendanceMode,
      ibadah_alert_enabled: ibadahAlert,
      portal_modules: portalModules
    });
    setSaving(false);
  };

  const toggleModule = (mod) => {
    setPortalModules(prev => ({ ...prev, [mod]: !prev[mod] }));
  };

  return (
    <form onSubmit={handleSaveConfig} className="mt-4 sm:mt-6 bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-6 text-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div>
          <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <Settings className="w-5 h-5 text-emerald-600" />
            <span>Madrasa Configuration</span>
          </h3>
          <p className="text-slate-500">General institution info, attendance mode, Ibadah alerts & Student Portal visibility.</p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold shadow-sm flex items-center gap-1.5 cursor-pointer"
        >
          <Save className="w-4 h-4 text-[#22C55E]" />
          <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
        </button>
      </div>

      {/* General Info */}
      <div className="space-y-3">
        <h4 className="font-extrabold text-slate-900 text-sm">General Information</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Madrasa Name</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">District</label>
            <input type="text" required value={district} onChange={(e) => setDistrict(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Sadar Usthad Name</label>
            <input type="text" required value={sadarName} onChange={(e) => setSadarName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Contact Phone</label>
            <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 outline-none" />
          </div>
        </div>
      </div>

      {/* Management & Rules */}
      <div className="space-y-3 pt-4 border-t border-slate-100">
        <h4 className="font-extrabold text-slate-900 text-sm">Management, Attendance & Ibadah Rules</h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Academic Year</label>
            <input type="text" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Session Start Time</label>
            <input type="time" value={sessionStart} onChange={(e) => setSessionStart(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
          </div>
          <div>
            <label className="block font-bold text-slate-700 mb-1">Session End Time</label>
            <input type="time" value={sessionEnd} onChange={(e) => setSessionEnd(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div className="p-3.5 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6]">
            <label className="block font-bold text-slate-800 mb-1.5">Attendance Mode</label>
            <select value={attendanceMode} onChange={(e) => setAttendanceMode(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold">
              <option value="detailed">Detailed (Present, Absent, Late, Excused, Leave, Sick)</option>
              <option value="standard">Standard (Present / Absent)</option>
            </select>
          </div>

          <label className="p-3.5 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] flex items-center justify-between cursor-pointer">
            <div>
              <div className="font-bold text-slate-800">Daily Ibadah Alert</div>
              <div className="text-[11px] text-slate-500">Show daily Ibadah tracking reminders to students</div>
            </div>
            <input type="checkbox" checked={ibadahAlert} onChange={(e) => setIbadahAlert(e.target.checked)} className="w-5 h-5 accent-[#064E3B]" />
          </label>
        </div>
      </div>

      {/* Parent/Student Portal Module Visibility */}
      <div className="space-y-3 pt-4 border-t border-slate-100">
        <h4 className="font-extrabold text-slate-900 text-sm">Parent / Student Portal Module Visibility</h4>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {Object.entries(portalModules).map(([modKey, enabled]) => (
            <label
              key={modKey}
              className={`p-3 rounded-2xl border flex items-center justify-between cursor-pointer font-bold capitalize ${
                enabled ? 'bg-emerald-50 border-emerald-300 text-[#064E3B]' : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}
            >
              <span>{modKey}</span>
              <input type="checkbox" checked={enabled} onChange={() => toggleModule(modKey)} className="accent-[#064E3B]" />
            </label>
          ))}
        </div>
      </div>
    </form>
  );
}
