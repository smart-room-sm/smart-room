import React from 'react';
import { X, Printer, Download, Award, School } from 'lucide-react';
import Avatar from './Avatar';
import { computeLetterGrade, formatClassDivisionLabel } from '../utils/analytics';

/**
 * Clean printable & PNG-downloadable Student Mark Card Modal.
 */
export default function MarkCardModal({
  isOpen,
  onClose,
  madrasaName,
  madrasaCode,
  student,
  exam,
  rankInfo // { rank, totalStudents, classAvgPct }
}) {
  if (!isOpen || !student || !exam) return null;

  const markRec = exam.marks?.[student.id] || {};
  const subjects = Array.isArray(exam.subjects) && exam.subjects.length > 0
    ? exam.subjects
    : [{ name: exam.subject || exam.title || 'Assessment', max_marks: Number(exam.max_marks) || 100 }];

  const subjectRows = subjects.map(sub => {
    const subName = sub.name;
    const subMax = Number(sub.max_marks) || 100;
    const subObtained =
      subjects.length === 1 && markRec.subject_marks?.[subName] == null
        ? Number(markRec.obtained || 0)
        : Number(markRec.subject_marks?.[subName] || 0);
    const pct = subMax > 0 ? Math.round((subObtained / subMax) * 100) : 0;
    return {
      name: subName,
      max: subMax,
      obtained: subObtained,
      pct,
      grade: computeLetterGrade(pct)
    };
  });

  const totalMax = subjectRows.reduce((s, r) => s + r.max, 0) || Number(exam.max_marks) || 100;
  const totalObtained =
    markRec.obtained != null && markRec.obtained !== ''
      ? Number(markRec.obtained)
      : subjectRows.reduce((s, r) => s + r.obtained, 0);
  const overallPct = totalMax > 0 ? Math.round((totalObtained / totalMax) * 100) : 0;
  const overallGrade = markRec.grade || computeLetterGrade(overallPct);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPng = async () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 680 + subjectRows.length * 46;
      const ctx = canvas.getContext('2d');

      // Card background
      ctx.fillStyle = '#F8FAF9';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Header gradient
      const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
      grad.addColorStop(0, '#071326');
      grad.addColorStop(0.5, '#042F24');
      grad.addColorStop(1, '#064E3B');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, 160);

      // Header text
      ctx.fillStyle = '#22C55E';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(`SMART ROOM • ${madrasaCode || ''}`, 44, 48);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText(madrasaName || 'Madrasa Mark Card', 44, 88);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = '18px sans-serif';
      ctx.fillText(`${exam.title} (${exam.type === 'class_test' ? 'Class Test' : 'Exam'}) • ${exam.date || ''}`, 44, 126);

      // Student Box
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(44, 190, canvas.width - 88, 120);
      ctx.strokeStyle = '#E2ECE6';
      ctx.lineWidth = 2;
      ctx.strokeRect(44, 190, canvas.width - 88, 120);

      // Student avatar (if base64 image available)
      const drawAvatarPlaceholder = () => {
        ctx.fillStyle = '#064E3B';
        ctx.fillRect(68, 212, 76, 76);
        ctx.fillStyle = '#22C55E';
        ctx.font = 'bold 34px sans-serif';
        ctx.fillText((student.name || 'S').charAt(0).toUpperCase(), 94, 262);
      };

      if (student.photo_url) {
        try {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = reject;
            img.src = student.photo_url;
          });
          ctx.drawImage(img, 68, 212, 76, 76);
        } catch {
          drawAvatarPlaceholder();
        }
      } else {
        drawAvatarPlaceholder();
      }

      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText(student.name || '', 164, 240);

      ctx.fillStyle = '#475569';
      ctx.font = '16px sans-serif';
      ctx.fillText(
        `${formatClassDivisionLabel(student.class_name, student.division)} • Roll #${student.roll_number} • Parent: ${student.parent_name || '-'}`,
        164,
        272
      );

      // Table Header
      let y = 345;
      ctx.fillStyle = '#064E3B';
      ctx.fillRect(44, y, canvas.width - 88, 44);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('Subject', 64, y + 28);
      ctx.fillText('Max Marks', 430, y + 28);
      ctx.fillText('Obtained', 580, y + 28);
      ctx.fillText('Grade', 740, y + 28);

      y += 44;
      subjectRows.forEach((row, i) => {
        ctx.fillStyle = i % 2 === 0 ? '#FFFFFF' : '#F2F8F4';
        ctx.fillRect(44, y, canvas.width - 88, 44);
        ctx.strokeStyle = '#E2ECE6';
        ctx.strokeRect(44, y, canvas.width - 88, 44);

        ctx.fillStyle = '#0F172A';
        ctx.font = '16px sans-serif';
        ctx.fillText(row.name, 64, y + 28);
        ctx.fillText(String(row.max), 450, y + 28);
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(String(row.obtained), 600, y + 28);
        ctx.fillStyle = '#064E3B';
        ctx.fillText(row.grade, 750, y + 28);
        y += 44;
      });

      // Summary Row
      y += 28;
      ctx.fillStyle = '#ECFDF5';
      ctx.fillRect(44, y, canvas.width - 88, 92);
      ctx.strokeStyle = '#10B981';
      ctx.strokeRect(44, y, canvas.width - 88, 92);

      ctx.fillStyle = '#064E3B';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(`Total: ${totalObtained} / ${totalMax} (${overallPct}%)`, 68, y + 40);
      ctx.font = '16px sans-serif';
      ctx.fillText(
        `Overall Grade: ${overallGrade}  •  Class Rank: ${rankInfo?.rank ? `#${rankInfo.rank} of ${rankInfo.totalStudents}` : '-'}  •  Class Avg: ${rankInfo?.classAvgPct != null ? `${rankInfo.classAvgPct}%` : '-'}`,
        68,
        y + 72
      );

      if (markRec.remark) {
        ctx.fillStyle = '#334155';
        ctx.font = 'italic 15px sans-serif';
        ctx.fillText(`Usthad Remark: "${markRec.remark}"`, 44, y + 128);
      }

      const link = document.createElement('a');
      link.download = `${(student.name || 'Student').replace(/\s+/g, '_')}_${(exam.title || 'MarkCard').replace(/\s+/g, '_')}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (e) {
      console.error('Failed downloading mark card:', e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-emerald-200 overflow-hidden my-auto">
        {/* Printable Card Header */}
        <div className="bg-gradient-to-r from-[#071326] via-[#042F24] to-[#064E3B] text-white p-5 relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer print:hidden"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 text-[11px] font-bold text-[#22C55E] uppercase tracking-wider mb-1">
            <School className="w-3.5 h-3.5" />
            <span>{madrasaName || madrasaCode}</span>
          </div>
          <h3 className="text-lg font-black text-white">{exam.title}</h3>
          <p className="text-xs text-emerald-200">
            {exam.type === 'class_test' ? 'Class Test Result' : 'Official Exam Mark Card'} {exam.date ? `• ${exam.date}` : ''}
          </p>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Student Details */}
          <div className="p-3.5 rounded-2xl bg-[#F2F8F4] border border-[#E2ECE6] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Avatar
                src={student.photo_url}
                name={student.name}
                sizeClass="w-12 h-12"
                bgClass="bg-[#064E3B] text-[#22C55E]"
              />
              <div className="min-w-0">
                <div className="font-black text-slate-900 text-sm truncate">{student.name}</div>
                <div className="text-[11px] text-slate-600">
                  {formatClassDivisionLabel(student.class_name, student.division)} • Roll #{student.roll_number}
                </div>
                <div className="text-[10.5px] text-slate-500">Parent: {student.parent_name}</div>
              </div>
            </div>

            {rankInfo?.rank && (
              <div className="px-3 py-1.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-950 text-center shrink-0">
                <div className="text-[9px] font-bold uppercase">Class Rank</div>
                <div className="text-base font-black leading-tight">#{rankInfo.rank}</div>
              </div>
            )}
          </div>

          {/* Subject Table */}
          <div className="rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#064E3B] text-white">
                <tr>
                  <th className="py-2.5 px-3 font-bold">Subject</th>
                  <th className="py-2.5 px-3 font-bold text-center">Max</th>
                  <th className="py-2.5 px-3 font-bold text-center">Obtained</th>
                  <th className="py-2.5 px-3 font-bold text-right">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subjectRows.map((row, idx) => (
                  <tr key={idx} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">{row.name}</td>
                    <td className="py-2.5 px-3 text-center text-slate-500 font-mono">{row.max}</td>
                    <td className="py-2.5 px-3 text-center font-black text-slate-900 font-mono">{row.obtained}</td>
                    <td className="py-2.5 px-3 text-right font-black text-[#064E3B]">{row.grade}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Total Summary */}
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div className="text-[10px] font-bold text-emerald-800 uppercase">Total Marks</div>
              <div className="text-base font-black text-[#064E3B] mt-0.5">
                {totalObtained} / {totalMax}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div className="text-[10px] font-bold text-emerald-800 uppercase">Percentage</div>
              <div className="text-base font-black text-[#064E3B] mt-0.5">{overallPct}%</div>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
              <div className="text-[10px] font-bold text-emerald-800 uppercase">Grade</div>
              <div className="text-base font-black text-[#064E3B] mt-0.5">{overallGrade}</div>
            </div>
          </div>

          {rankInfo?.classAvgPct != null && (
            <div className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
              <span className="flex items-center gap-1.5 font-semibold">
                <Award className="w-4 h-4 text-emerald-600" />
                <span>Class Average</span>
              </span>
              <span className="font-black text-slate-900">{rankInfo.classAvgPct}%</span>
            </div>
          )}

          {markRec.remark && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <span className="font-bold">Usthad Remark:</span> {markRec.remark}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2.5 pt-2 print:hidden">
            <button
              type="button"
              onClick={handlePrint}
              className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Card</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadPng}
              className="flex-1 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#22C55E]" />
              <span>Download PNG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
