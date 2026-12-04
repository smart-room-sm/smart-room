import React, { useState, useEffect, useRef } from 'react';
import { Trophy, ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import Avatar from './Avatar';
import { formatClassDivisionLabel } from '../utils/analytics';

const HOLD_INTERVAL_MS = 3800;
const INTERACTION_PAUSE_MS = 7000;
const SLIDE_TRANSITION_MS = 720;
const SWIPE_THRESHOLD_PX = 40;

/**
 * Reusable continuous looping Top 3 leaderboard carousel alternating between
 * Class Top 3 and Madrasa-wide Top 3 total scoring with timed transitions and
 * full manual swipe/drag/arrow/indicator navigation.
 */
export default function TopRankingsCarousel({
  classTop3 = [],
  madrasaTop3 = [],
  classLabel = 'Class',
  madrasaLabel = 'Madrasa',
  myClassRank = null,
  myMadrasaRank = null,
  highlightStudentId = null,
  onViewFullRankings = null,
  isActiveView = true
}) {
  // 3-slot conveyor: [Class Top 3, Madrasa Top 3, Class Top 3 loop clone]
  const [slideIndex, setSlideIndex] = useState(0);
  const [instantTrack, setInstantTrack] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const hoverRef = useRef(false);
  const pauseUntilRef = useRef(0);
  const lastAdvanceRef = useRef(0);
  const dragStartXRef = useRef(null);

  const logicalIndex = slideIndex === 1 ? 1 : 0;

  const pauseAutoAdvance = () => {
    const now = Date.now();
    pauseUntilRef.current = now + INTERACTION_PAUSE_MS;
    lastAdvanceRef.current = now;
  };

  const goToLogicalSlide = (targetIdx) => {
    pauseAutoAdvance();
    setInstantTrack(false);
    if (targetIdx === 0) {
      setSlideIndex(prev => (prev === 1 ? 2 : 0));
    } else {
      setSlideIndex(1);
    }
  };

  const stepSlide = (direction) => {
    pauseAutoAdvance();
    setInstantTrack(false);
    setSlideIndex(prev => {
      if (direction > 0) {
        return prev >= 2 ? 1 : prev + 1;
      }
      return prev === 1 ? 0 : 1;
    });
  };

  // Smooth timed hold + slide cadence
  useEffect(() => {
    if (!isActiveView) return;
    lastAdvanceRef.current = Date.now();
    const timer = setInterval(() => {
      if (isDragging || hoverRef.current) return;
      const now = Date.now();
      if (now < pauseUntilRef.current) return;
      if (now - lastAdvanceRef.current >= HOLD_INTERVAL_MS) {
        lastAdvanceRef.current = now;
        setInstantTrack(false);
        setSlideIndex(prev => (prev >= 2 ? 1 : prev + 1));
      }
    }, 250);
    return () => clearInterval(timer);
  }, [isActiveView, isDragging]);

  // Reset invisibly from clone slot (index 2) back to slot 0 after transition completes
  useEffect(() => {
    if (slideIndex !== 2) return;
    const snapTimer = setTimeout(() => {
      setInstantTrack(true);
      setSlideIndex(0);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setInstantTrack(false);
        });
      });
    }, SLIDE_TRANSITION_MS);
    return () => clearTimeout(snapTimer);
  }, [slideIndex]);

  const handlePointerDown = (e) => {
    if (e.target.closest('button')) return;
    dragStartXRef.current = e.clientX;
    setIsDragging(true);
    setInstantTrack(true);
    pauseAutoAdvance();
  };

  const handlePointerMove = (e) => {
    if (!isDragging || dragStartXRef.current === null) return;
    const dx = e.clientX - dragStartXRef.current;
    setDragOffsetPx(Math.max(-140, Math.min(140, dx)));
  };

  const finishDrag = () => {
    if (!isDragging) return;
    const dx = dragOffsetPx;
    dragStartXRef.current = null;
    setIsDragging(false);
    setInstantTrack(false);
    setDragOffsetPx(0);
    pauseAutoAdvance();
    if (dx <= -SWIPE_THRESHOLD_PX) {
      stepSlide(1);
    } else if (dx >= SWIPE_THRESHOLD_PX) {
      stepSlide(-1);
    }
  };

  const slides = [
    {
      key: 'class',
      kind: 'class',
      title: 'Class Top 3',
      subtitle: classLabel || 'Current Class',
      personalRank: myClassRank,
      entries: classTop3,
      emptyText: 'No students enrolled in this class yet.'
    },
    {
      key: 'madrasa',
      kind: 'madrasa',
      title: 'Madrasa Top 3',
      subtitle: `${madrasaLabel} • All Classes`,
      personalRank: myMadrasaRank,
      entries: madrasaTop3,
      emptyText: 'No approved students in this madrasa yet.'
    },
    {
      key: 'class-loop',
      kind: 'class',
      title: 'Class Top 3',
      subtitle: classLabel || 'Current Class',
      personalRank: myClassRank,
      entries: classTop3,
      emptyText: 'No students enrolled in this class yet.'
    }
  ];

  const getRankBadgeClass = (rank, isMe) => {
    if (rank === 1) return 'bg-amber-400 text-slate-950';
    if (rank === 2) return 'bg-slate-200 text-slate-800';
    if (rank === 3) return 'bg-orange-200 text-orange-950';
    return isMe ? 'bg-white/20 text-white' : 'bg-white text-[#064E3B] border border-emerald-200';
  };

  return (
    <div
      className="bg-white rounded-3xl p-4 sm:p-5 border border-[#E2ECE6] shadow-sm select-none"
      onMouseEnter={() => { hoverRef.current = true; }}
      onMouseLeave={() => { hoverRef.current = false; }}
    >
      {/* Showcase Header & Manual Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
              <h2 className="font-black text-slate-900 text-sm sm:text-base">
                {logicalIndex === 0 ? 'Class Top 3 Leaderboard' : 'Madrasa Top 3 Leaderboard'}
              </h2>
            </div>
            <p className="text-[11px] text-slate-500">
              {logicalIndex === 0
                ? `${classLabel} • Total Scoring Rankings`
                : `${madrasaLabel} • Overall Madrasa Total Scoring`}
            </p>
          </div>

          {onViewFullRankings && (
            <button
              type="button"
              onClick={onViewFullRankings}
              className="sm:hidden text-[11px] font-bold text-[#064E3B] hover:underline flex items-center gap-0.5 shrink-0 cursor-pointer"
            >
              <span>Full Ranks</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2">
          {/* Set Switcher Pills */}
          <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => goToLogicalSlide(0)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                logicalIndex === 0
                  ? 'bg-[#064E3B] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Class Top 3
            </button>
            <button
              type="button"
              onClick={() => goToLogicalSlide(1)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                logicalIndex === 1
                  ? 'bg-[#064E3B] text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Madrasa Top 3
            </button>
          </div>

          {/* Prev / Next Arrows */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous ranking set"
              onClick={() => stepSlide(-1)}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-emerald-100 text-slate-700 hover:text-[#064E3B] border border-slate-200 transition cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Next ranking set"
              onClick={() => stepSlide(1)}
              className="p-1.5 rounded-lg bg-slate-100 hover:bg-emerald-100 text-slate-700 hover:text-[#064E3B] border border-slate-200 transition cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {onViewFullRankings && (
            <button
              type="button"
              onClick={onViewFullRankings}
              className="hidden sm:flex text-xs font-bold text-[#064E3B] hover:underline items-center gap-0.5 ml-1 cursor-pointer shrink-0"
            >
              <span>Full Rankings</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Sliding Viewport (Touch / Mouse Swipe Enabled) */}
      <div
        className="overflow-hidden touch-pan-y cursor-grab active:cursor-grabbing rounded-2xl"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onPointerLeave={() => { if (isDragging) finishDrag(); }}
      >
        <div
          className="flex w-[300%]"
          style={{
            transform: `translate3d(calc(-${(slideIndex * 100) / 3}% + ${dragOffsetPx}px), 0, 0)`,
            transition: instantTrack
              ? 'none'
              : 'transform 700ms cubic-bezier(0.22, 1, 0.36, 1)'
          }}
        >
          {slides.map(slide => (
            <div key={slide.key} className="w-1/3 shrink-0 px-0.5">
              {/* Slide Scope Banner */}
              <div className={`mb-2.5 px-3 py-1.5 rounded-xl border flex items-center justify-between gap-2 ${
                slide.kind === 'class'
                  ? 'bg-emerald-50/80 border-emerald-200/80 text-emerald-950'
                  : 'bg-amber-50/80 border-amber-200/80 text-amber-950'
              }`}>
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider shrink-0 ${
                    slide.kind === 'class'
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-amber-400 text-slate-950'
                  }`}>
                    {slide.title}
                  </span>
                  <span className="text-xs font-bold truncate">{slide.subtitle}</span>
                </div>
                {slide.personalRank && (
                  <span className="text-[11px] font-black shrink-0">
                    Your Rank #{slide.personalRank}
                  </span>
                )}
              </div>

              {slide.entries.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center bg-slate-50/70 rounded-2xl border border-slate-100">
                  {slide.emptyText}
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                  {slide.entries.map((entry) => {
                    const isMe = !!highlightStudentId && entry.student.id === highlightStudentId;
                    const studentClassLabel = formatClassDivisionLabel(
                      entry.student.class_name,
                      entry.student.division
                    );

                    return (
                      <div
                        key={`${slide.key}-${entry.student.id}`}
                        className={`p-3.5 rounded-2xl border transition ${
                          isMe
                            ? 'bg-gradient-to-br from-[#064E3B] to-[#042F24] text-white border-emerald-600 shadow-md ring-2 ring-[#22C55E]/60'
                            : entry.rank === 1
                              ? 'bg-gradient-to-br from-amber-50/90 to-white text-slate-900 border-amber-200 shadow-2xs'
                              : 'bg-[#F2F8F4] text-slate-900 border-[#E2ECE6]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar
                              src={entry.student.photo_url}
                              name={entry.student.name}
                              sizeClass="w-9 h-9"
                              textClass="text-xs"
                              bgClass={isMe ? 'bg-[#22C55E] text-[#071326]' : 'bg-[#064E3B] text-[#22C55E]'}
                            />
                            <div className="min-w-0">
                              <div className="font-extrabold text-xs truncate">
                                {entry.student.name} {isMe ? '(You)' : ''}
                              </div>
                              <div className={`text-[10px] font-semibold truncate ${
                                isMe ? 'text-emerald-200' : 'text-slate-500'
                              }`}>
                                {slide.kind === 'madrasa'
                                  ? `${studentClassLabel} • Roll #${entry.student.roll_number || '-'}`
                                  : `Roll #${entry.student.roll_number || '-'}`}
                              </div>
                            </div>
                          </div>

                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-black shrink-0 ${getRankBadgeClass(
                              entry.rank,
                              isMe
                            )}`}
                          >
                            #{entry.rank}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
                          <div className={`p-1.5 rounded-xl ${isMe ? 'bg-white/10' : 'bg-white border border-slate-100'}`}>
                            <div className={isMe ? 'text-emerald-200' : 'text-slate-400'}>Total</div>
                            <div className="font-black text-xs">{entry.totalScore}</div>
                          </div>
                          <div className={`p-1.5 rounded-xl ${isMe ? 'bg-white/10' : 'bg-white border border-slate-100'}`}>
                            <div className={isMe ? 'text-emerald-200' : 'text-slate-400'}>Ibadah</div>
                            <div className="font-black text-xs">{entry.ibadahScore}</div>
                          </div>
                          <div className={`p-1.5 rounded-xl ${isMe ? 'bg-white/10' : 'bg-white border border-slate-100'}`}>
                            <div className={isMe ? 'text-emerald-200' : 'text-slate-400'}>Streak</div>
                            <div className="font-black text-xs inline-flex items-center justify-center gap-0.5">
                              <Flame className={`w-3 h-3 ${isMe ? 'text-amber-300' : 'text-orange-500'}`} />
                              <span>{entry.streak}d</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Indicator Dots */}
      <div className="flex items-center justify-center gap-1.5 mt-3">
        {[
          { idx: 0, label: 'Class Top 3' },
          { idx: 1, label: 'Madrasa Top 3' }
        ].map(dot => (
          <button
            key={dot.idx}
            type="button"
            aria-label={`Show ${dot.label}`}
            onClick={() => goToLogicalSlide(dot.idx)}
            className={`h-1.5 rounded-full transition-all cursor-pointer ${
              logicalIndex === dot.idx
                ? 'w-6 bg-[#064E3B]'
                : 'w-2 bg-slate-300 hover:bg-slate-400'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
