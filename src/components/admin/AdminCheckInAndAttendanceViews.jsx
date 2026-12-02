import React, { useState } from 'react';
import Avatar from '../Avatar';
import { UserCheck, Clock, CheckCircle2, Users, Calendar } from 'lucide-react';
import { getPeriodDateRange, isSameClassAndDivision } from '../../utils/analytics';

/**
 * Live Teacher Check-In / Check-Out logs ("By Day" and "By Teacher").
 */
export function AdminCheckInView({
  madrasa,
  activeTeachers = [],
  teacherCheckIns = []
}) {
  const [subTab, setSubTab] = useState('by_day'); // 'by_day' | 'by_teacher'
  const todayStr = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const madrasaCheckIns = teacherCheckIns.filter(c => c.madrasa_code === madrasa.code);
  const checkInsForDay = madrasaCheckIns.filter(c => c.date === selectedDate);
  const activeTodayCount = madrasaCheckIns.filter(c => c.date === todayStr && c.status === 'Checked In').length;

  return (
    <div className="mt-4 sm:mt-6 space-y-5">
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-emerald-600" />
              <span>Teacher Check-In / Check-Out Logs</span>
            </h3>
            <p className="text-xs text-slate-500">
              Live faculty arrival, check-in/out sessions & attendance logs from Firestore.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSubTab('by_day')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                subTab === 'by_day' ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              By Day
            </button>
            <button
              type="button"
              onClick={() => setSubTab('by_teacher')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                subTab === 'by_teacher' ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              By Teacher
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
            <div className="text-[11px] font-bold text-emerald-800 uppercase">Checked In Now</div>
            <div className="text-2xl font-black text-[#064E3B] mt-0.5">{activeTodayCount}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200">
            <div className="text-[11px] font-bold text-blue-800 uppercase">Logged Today</div>
            <div className="text-2xl font-black text-blue-900 mt-0.5">
              {madrasaCheckIns.filter(c => c.date === todayStr).length} / {activeTeachers.length}
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="text-[11px] font-bold text-slate-600 uppercase">Total Recorded Days</div>
            <div className="text-2xl font-black text-slate-900 mt-0.5">{madrasaCheckIns.length}</div>
          </div>
        </div>
      </div>

      {/* BY DAY */}
      {subTab === 'by_day' && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h4 className="font-extrabold text-slate-900 text-sm">Faculty Sessions on {selectedDate}</h4>
            <input
              type="date"
              value={selectedDate}
              max={todayStr}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-mono font-bold"
            />
          </div>

          {activeTeachers.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">No active Usthads registered yet.</p>
          ) : (
            <div className="space-y-3">
              {activeTeachers.map(tch => {
                const rec = checkInsForDay.find(c => c.teacher_id === tch.id);
                return (
                  <div key={tch.id} className="p-4 rounded-2xl border border-slate-200 bg-[#F8FAF9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar src={tch.photo_url} name={tch.name} sizeClass="w-10 h-10" textClass="text-sm" />
                      <div>
                        <div className="font-extrabold text-slate-900 text-sm">{tch.name}</div>
                        <div className="text-[11px] text-slate-500">{tch.phone}</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {rec ? (
                        <>
                          <span className={`px-2.5 py-1 rounded-full text-[11px] font-black ${
                            rec.status === 'Checked In'
                              ? 'bg-emerald-100 text-[#064E3B] border border-emerald-300'
                              : 'bg-slate-200 text-slate-700'
                          }`}>
                            {rec.status}
                          </span>
                          {(rec.sessions || []).map((s, idx) => (
                            <span key={idx} className="px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-[11px] font-mono">
                              In: <strong className="text-emerald-700">{s.check_in}</strong>
                              {s.check_out ? ` • Out: ${s.check_out}` : ' • Active'}
                            </span>
                          ))}
                        </>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
                          Not Checked In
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

      {/* BY TEACHER */}
      {subTab === 'by_teacher' && (
        <div className="space-y-4">
          {activeTeachers.length === 0 ? (
            <div className="bg-white rounded-3xl p-8 text-center text-xs text-slate-400 border border-[#E2ECE6]">
              No active Usthads registered yet.
            </div>
          ) : (
            activeTeachers.map(tch => {
              const tchLogs = madrasaCheckIns
                .filter(c => c.teacher_id === tch.id)
                .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

              return (
                <div key={tch.id} className="bg-white rounded-3xl p-5 border border-[#E2ECE6] shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Avatar src={tch.photo_url} name={tch.name} sizeClass="w-10 h-10" textClass="text-sm" />
                      <div>
                        <div className="font-extrabold text-slate-900 text-sm">{tch.name}</div>
                        <div className="text-[11px] text-slate-500">{tchLogs.length} logged attendance day(s)</div>
                      </div>
                    </div>
                  </div>

                  {tchLogs.length === 0 ? (
                    <p className="text-xs text-slate-400 py-2">No check-in sessions recorded yet for this Usthad.</p>
                  ) : (
                    <div className="space-y-2">
                      {tchLogs.slice(0, 10).map(log => (
                        <div key={log.id} className="p-3 rounded-xl bg-[#F2F8F4] border border-[#E2ECE6] flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-bold text-slate-900">{log.date}</span>
                          <div className="flex flex-wrap gap-1.5">
                            {(log.sessions || []).map((s, idx) => (
                              <span key={idx} className="px-2 py-0.5 rounded-lg bg-white border border-emerald-200 font-mono text-[11px]">
                                In: {s.check_in}{s.check_out ? ` • Out: ${s.check_out}` : ' • Active'}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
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
 * Student Attendance Analytics View with period filters, class-wise rates, and status breakdown.
 */
export function AdminAttendanceView({
  madrasa,
  attendance = [],
  students = [],
  assignedClassesList = []
}) {
  const [period, setPeriod] = useState('last_7_days'); // 'all_time' | 'last_7_days' | 'this_month' | 'last_month'

  const madrasaAttendance = attendance.filter(a => a.madrasa_code === madrasa.code);
  const range = period === 'all_time' ? null : getPeriodDateRange(period);

  const filteredAttendance = madrasaAttendance.filter(a => {
    if (!range) return true;
    return a.date >= range.startDate && a.date <= range.endDate;
  }).sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const presentCount = filteredAttendance.filter(a => a.status === 'Present').length;
  const absentCount = filteredAttendance.filter(a => a.status === 'Absent').length;
  const lateCount = filteredAttendance.filter(a => a.status === 'Late').length;
  const leaveCount = filteredAttendance.filter(a => a.status === 'Leave' || a.status === 'Excused').length;
  const sickCount = filteredAttendance.filter(a => a.status === 'Sick').length;
  const overallRate = filteredAttendance.length > 0
    ? Math.round(((presentCount + lateCount) / filteredAttendance.length) * 100)
    : 0;

  return (
    <div className="mt-4 sm:mt-6 space-y-5">
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-black text-slate-900">Student Attendance Analytics</h3>
            <p className="text-xs text-slate-500">
              {range ? `${range.startDate} to ${range.endDate}` : 'All Time'} • Live Firestore records
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all_time', label: 'All Time' },
              { id: 'last_7_days', label: 'Last 7 Days' },
              { id: 'this_month', label: 'This Month' },
              { id: 'last_month', label: 'Last Month' }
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
          </div>
        </div>

        {/* Status Breakdown Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-center">
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
            <div className="text-[10px] font-bold text-emerald-800 uppercase">Overall Rate</div>
            <div className="text-xl font-black text-[#064E3B] mt-0.5">{overallRate}%</div>
          </div>
          <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200">
            <div className="text-[10px] font-bold text-emerald-800 uppercase">Present</div>
            <div className="text-xl font-black text-emerald-900 mt-0.5">{presentCount}</div>
          </div>
          <div className="p-3 rounded-2xl bg-red-50 border border-red-200">
            <div className="text-[10px] font-bold text-red-800 uppercase">Absent</div>
            <div className="text-xl font-black text-red-700 mt-0.5">{absentCount}</div>
          </div>
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200">
            <div className="text-[10px] font-bold text-amber-800 uppercase">Late</div>
            <div className="text-xl font-black text-amber-800 mt-0.5">{lateCount}</div>
          </div>
          <div className="p-3 rounded-2xl bg-purple-50 border border-purple-200">
            <div className="text-[10px] font-bold text-purple-800 uppercase">Leave / Exc.</div>
            <div className="text-xl font-black text-purple-800 mt-0.5">{leaveCount}</div>
          </div>
          <div className="p-3 rounded-2xl bg-orange-50 border border-orange-200">
            <div className="text-[10px] font-bold text-orange-800 uppercase">Sick</div>
            <div className="text-xl font-black text-orange-800 mt-0.5">{sickCount}</div>
          </div>
        </div>
      </div>

      {/* Class-Wise Attendance Rates */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-3">
        <h4 className="font-extrabold text-slate-900 text-sm">Class-Wise Attendance Rates</h4>
        {assignedClassesList.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">No assigned classes found.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {assignedClassesList.map(cls => {
              const clsRecords = filteredAttendance.filter(a =>
                isSameClassAndDivision(a.class_name, a.division, cls.class_name, cls.division)
              );
              const clsPresent = clsRecords.filter(a => a.status === 'Present' || a.status === 'Late').length;
              const clsRate = clsRecords.length > 0 ? Math.round((clsPresent / clsRecords.length) * 100) : 0;

              return (
                <div key={cls.key} className="p-4 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] flex items-center justify-between">
                  <div>
                    <div className="font-extrabold text-slate-900 text-sm">{cls.full_label}</div>
                    <div className="text-[11px] text-slate-500">
                      {clsRecords.length} record(s) • Usthad: {cls.usthads.join(', ')}
                    </div>
                  </div>
                  <div className="text-xl font-black text-[#064E3B]">{clsRate}%</div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Log Table */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E2ECE6] shadow-sm space-y-3">
        <h4 className="font-extrabold text-slate-900 text-sm">Recorded Entries ({filteredAttendance.length})</h4>
        {filteredAttendance.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">No attendance records in this selected period.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase font-semibold">
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Student</th>
                  <th className="py-2.5 px-3">Class</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAttendance.slice(0, 40).map(att => {
                  const st = students.find(s => s.id === att.student_id);
                  return (
                    <tr key={att.id}>
                      <td className="py-2.5 px-3 font-mono text-slate-600">{att.date}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{st?.name || att.student_id}</td>
                      <td className="py-2.5 px-3 text-slate-600">{att.class_name} {att.division && att.division !== 'None' ? `Div ${att.division}` : ''}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                          att.status === 'Present'
                            ? 'bg-emerald-100 text-emerald-800'
                            : att.status === 'Absent'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}>
                          {att.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-500">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {att.arrival_time && <span>Arrival: {att.arrival_time}</span>}
                          {att.markedByUsthadName && (
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                                att.isSubstitute
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              }`}
                            >
                              {att.isSubstitute
                                ? `Sub • Marked by ${att.markedByUsthadName}`
                                : `Marked by ${att.markedByUsthadName}`}
                            </span>
                          )}
                          {!att.arrival_time && !att.markedByUsthadName && <span>-</span>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
