import React from 'react';
import { X, Trophy, Printer, Download, Award } from 'lucide-react';
import Avatar from './Avatar';
import { formatClassDivisionLabel } from '../utils/analytics';

/**
 * Clean printable & PNG-downloadable Class Rank Poster Modal for Exams & Performance Ranking.
 */
export default function RankPosterModal({
  isOpen,
  onClose,
  madrasaName,
  madrasaCode,
  className,
  division,
  title = 'Class Rank Holders',
  subtitle = '',
  entries = [] // [{ rank, student, scoreLabel, detailLabel }]
}) {
  if (!isOpen) return null;

  const topEntries = entries.slice(0, 10);

  const handleDownloadPoster = async () => {
    try {
      const rowHeight = 72;
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 240 + Math.max(1, topEntries.length) * rowHeight + 40;
      const ctx = canvas.getContext('2d');

      ctx.fillStyle = '#F8FAF9';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const grad = ctx.createLinearGradient(0, 0, canvas.width, 0);
      grad.addColorStop(0, '#071326');
      grad.addColorStop(0.5, '#042F24');
      grad.addColorStop(1, '#064E3B');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, 165);

      ctx.fillStyle = '#22C55E';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(`${madrasaName || madrasaCode} • ${formatClassDivisionLabel(className, division)}`, 44, 48);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 30px sans-serif';
      ctx.fillText(title, 44, 92);

      if (subtitle) {
        ctx.fillStyle = '#A7F3D0';
        ctx.font = '16px sans-serif';
        ctx.fillText(subtitle, 44, 128);
      }

      let y = 195;
      for (const item of topEntries) {
        ctx.fillStyle = item.rank === 1 ? '#FEF3C7' : '#FFFFFF';
        ctx.fillRect(44, y, canvas.width - 88, 58);
        ctx.strokeStyle = item.rank === 1 ? '#F59E0B' : '#E2ECE6';
        ctx.lineWidth = 2;
        ctx.strokeRect(44, y, canvas.width - 88, 58);

        // Rank circle
        ctx.fillStyle = item.rank <= 3 ? '#F59E0B' : '#064E3B';
        ctx.fillRect(60, y + 11, 38, 36);
        ctx.fillStyle = item.rank <= 3 ? '#071326' : '#FFFFFF';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(`#${item.rank}`, 68, y + 35);

        ctx.fillStyle = '#0F172A';
        ctx.font = 'bold 18px sans-serif';
        ctx.fillText(item.student?.name || '', 116, y + 28);

        ctx.fillStyle = '#64748B';
        ctx.font = '13px sans-serif';
        ctx.fillText(item.detailLabel || `Roll #${item.student?.roll_number || ''}`, 116, y + 48);

        ctx.fillStyle = '#064E3B';
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(item.scoreLabel || '', canvas.width - 66, y + 36);
        ctx.textAlign = 'left';

        y += rowHeight;
      }

      const link = document.createElement('a');
      link.download = `Rank_Poster_${(className || 'Class').replace(/\s+/g, '_')}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (e) {
      console.error('Rank poster download error:', e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-emerald-200 overflow-hidden my-auto">
        <div className="bg-gradient-to-r from-[#071326] via-[#042F24] to-[#064E3B] text-white p-5 relative">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer print:hidden"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2 text-[11px] font-bold text-[#22C55E] uppercase tracking-wider mb-1">
            <Trophy className="w-4 h-4 text-amber-400" />
            <span>{madrasaName || madrasaCode} • {formatClassDivisionLabel(className, division)}</span>
          </div>
          <h3 className="text-lg font-black text-white">{title}</h3>
          {subtitle && <p className="text-xs text-emerald-200 mt-0.5">{subtitle}</p>}
        </div>

        <div className="p-5 space-y-2.5 max-h-[60vh] overflow-y-auto">
          {topEntries.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">No ranked records available yet.</p>
          ) : (
            topEntries.map((item) => (
              <div
                key={item.student?.id || item.rank}
                className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                  item.rank === 1
                    ? 'bg-amber-50 border-amber-300'
                    : item.rank <= 3
                      ? 'bg-emerald-50 border-emerald-200'
                      : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className={`w-8 h-8 rounded-xl font-black text-xs flex items-center justify-center shrink-0 ${
                    item.rank <= 3 ? 'bg-amber-400 text-slate-950' : 'bg-[#064E3B] text-white'
                  }`}>
                    #{item.rank}
                  </span>
                  <Avatar
                    src={item.student?.photo_url}
                    name={item.student?.name}
                    sizeClass="w-10 h-10"
                    textClass="text-sm"
                    bgClass="bg-[#064E3B] text-[#22C55E]"
                  />
                  <div className="min-w-0">
                    <div className="font-extrabold text-slate-900 text-sm truncate">{item.student?.name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{item.detailLabel}</div>
                  </div>
                </div>
                <div className="font-black text-sm text-[#064E3B] shrink-0 flex items-center gap-1">
                  {item.rank === 1 && <Award className="w-4 h-4 text-amber-500" />}
                  <span>{item.scoreLabel}</span>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-4 border-t border-slate-100 flex gap-2.5 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Poster</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPoster}
            className="flex-1 py-2.5 rounded-xl bg-[#064E3B] hover:bg-[#042F24] text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#22C55E]" />
            <span>Download PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
}
