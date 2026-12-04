/**
 * Real-time analytics, normalization, scoring, and ranking helpers for SMART ROOM.
 * Zero mock/hardcoded fallback numbers: all metrics strictly reflect live Firestore records.
 */

export const PRAYER_KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const PRAYER_LABELS = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha'
};

export const PRAYER_STATUS_OPTIONS = [
  { value: "Jama'a", label: "Jama'a", points: 20, short: 'J', badgeClass: 'bg-[#064E3B] text-white border-[#064E3B]' },
  { value: "Ada'", label: "Ada'", points: 15, short: 'A', badgeClass: 'bg-[#10B981] text-white border-[#10B981]' },
  { value: "Qala'", label: "Qala'", points: 8, short: 'Q', badgeClass: 'bg-amber-500 text-white border-amber-500' },
  { value: 'Excused', label: 'Excused', points: 10, short: 'E', badgeClass: 'bg-blue-500 text-white border-blue-500' },
  { value: 'Missed', label: 'Missed', points: 0, short: 'M', badgeClass: 'bg-red-100 text-red-700 border-red-200' }
];

export function normalizeClassStr(cls) {
  const raw = (cls || '').toString().replace(/\s+/g, ' ').trim();
  if (!raw) return '';
  const stripped = raw.replace(/^(?:class|std|grade)[\s.\-:]*/i, '').trim();
  const target = stripped || raw;
  const lowerTarget = target.toLowerCase();
  if (lowerTarget === '+1' || lowerTarget === '+2') return target;
  return `Class ${target}`;
}

export function normalizeDivisionStr(div) {
  const raw = (div || '').toString().replace(/\s+/g, ' ').trim();
  if (!raw) return 'None';
  const stripped = raw.replace(/^(?:division|div)[\s.\-:]*/i, '').trim();
  if (!stripped || ['none', 'nil', 'n/a', '-'].includes(stripped.toLowerCase())) return 'None';
  return stripped.toUpperCase();
}

export function isSameClassAndDivision(c1, d1, c2, d2) {
  const nc1 = normalizeClassStr(c1).toLowerCase();
  const nc2 = normalizeClassStr(c2).toLowerCase();
  if (!nc1 || !nc2) return false;
  const nd1 = normalizeDivisionStr(d1).toLowerCase();
  const nd2 = normalizeDivisionStr(d2).toLowerCase();
  return nc1 === nc2 && nd1 === nd2;
}

export function formatClassDivisionLabel(className, division) {
  const cls = normalizeClassStr(className);
  const div = normalizeDivisionStr(division);
  return div && div !== 'None' ? `${cls} Div ${div}` : cls;
}

/**
 * Normalize a prayer value from Firestore (supports both new status strings and legacy booleans).
 */
export function getPrayerStatus(val) {
  if (typeof val === 'string' && PRAYER_STATUS_OPTIONS.some(o => o.value === val)) {
    return val;
  }
  if (val === true) return "Ada'";
  if (val === false || val == null) return 'Missed';
  return 'Missed';
}

export function getPrayerPoints(status) {
  const found = PRAYER_STATUS_OPTIONS.find(o => o.value === status);
  return found ? found.points : 0;
}

export function isPrayerCompleted(val) {
  const st = getPrayerStatus(val);
  return st === "Jama'a" || st === "Ada'" || st === "Qala'" || st === 'Excused';
}

export function isPrayerPerformed(val) {
  const st = getPrayerStatus(val);
  return st === "Jama'a" || st === "Ada'" || st === "Qala'";
}

/**
 * Compute daily Ibadah summary for one Firestore ibadah record.
 */
export function computeDailyIbadahMetrics(record) {
  if (!record) {
    return {
      prayersCount: 0,
      jamaaCount: 0,
      prayerPoints: 0,
      quranPages: 0,
      swalathCount: 0,
      bookReadingCount: 0,
      score: 0,
      completionRate: 0
    };
  }

  let prayersCount = 0;
  let jamaaCount = 0;
  let prayerPoints = 0;
  let nonMissedCount = 0;

  PRAYER_KEYS.forEach((key) => {
    const status = getPrayerStatus(record[key]);
    prayerPoints += getPrayerPoints(status);
    if (status === "Jama'a") jamaaCount++;
    if (status === "Jama'a" || status === "Ada'" || status === "Qala'") prayersCount++;
    if (status !== 'Missed') nonMissedCount++;
  });

  const quranPages = Math.max(0, Number(record.quran_pages) || 0);
  const swalathCount = Math.max(0, Number(record.swalath_count) || 0);
  const bookReadingCount = Math.max(0, Number(record.book_reading_count) || 0);

  // Extras points: Quran 2 pts/page (up to 20 daily bonus), Swalath 1 pt per 10 (up to 15), Book Reading 4 pts/book (up to 15)
  const quranBonus = Math.min(20, quranPages * 2);
  const swalathBonus = Math.min(15, Math.floor(swalathCount / 10));
  const bookBonus = Math.min(15, bookReadingCount * 4);
  const azkarBonus = record.azkar ? 5 : 0;

  const score = prayerPoints + quranBonus + swalathBonus + bookBonus + azkarBonus;
  const completionRate = Math.round((nonMissedCount / 5) * 100);

  return {
    prayersCount,
    jamaaCount,
    prayerPoints,
    quranPages,
    swalathCount,
    bookReadingCount,
    score,
    completionRate
  };
}

/**
 * Compute Date range bounds (YYYY-MM-DD) for analytics period filters.
 */
export function getPeriodDateRange(period, customStart = '', customEnd = '', referenceDate = null) {
  const now = referenceDate ? new Date(`${referenceDate}T12:00:00`) : new Date();
  const toYMD = (d) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const today = toYMD(now);

  if (period === 'all_time') {
    return { startDate: '1970-01-01', endDate: '9999-12-31', expectedDays: null };
  }

  if (period === 'daily') {
    const target = referenceDate || today;
    return { startDate: target, endDate: target, expectedDays: 1 };
  }

  if (period === 'last_7_days' || period === 'weekly') {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { startDate: toYMD(start), endDate: today, expectedDays: 7 };
  }

  if (period === 'this_month' || period === 'monthly') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    const diffDays = Math.max(1, now.getDate());
    return { startDate: toYMD(start), endDate: today, expectedDays: diffDays };
  }

  if (period === 'last_month') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { startDate: toYMD(start), endDate: toYMD(end), expectedDays: end.getDate() };
  }

  if (period === 'custom' && customStart && customEnd) {
    const s = customStart <= customEnd ? customStart : customEnd;
    const e = customStart <= customEnd ? customEnd : customStart;
    const d1 = new Date(`${s}T00:00:00`);
    const d2 = new Date(`${e}T00:00:00`);
    const days = Math.max(1, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)) + 1);
    return { startDate: s, endDate: e, expectedDays: days };
  }

  const start = new Date(now);
  start.setDate(start.getDate() - 6);
  return { startDate: toYMD(start), endDate: today, expectedDays: 7 };
}

/**
 * Compute consecutive daily Ibadah streak from a student's all-time ibadahRecords.
 */
export function computeStudentStreak(studentIbadahRecords) {
  if (!studentIbadahRecords || studentIbadahRecords.length === 0) return 0;

  const validDates = new Set(
    studentIbadahRecords
      .filter(r => r && r.date && computeDailyIbadahMetrics(r).score > 0)
      .map(r => r.date)
  );
  if (validDates.size === 0) return 0;

  const today = new Date();
  const toYMD = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  const cursor = new Date(today);
  // If user hasn't logged today yet, check starting from yesterday so active streaks don't vanish before save
  if (!validDates.has(toYMD(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }

  let streak = 0;
  while (validDates.has(toYMD(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/**
 * Shared scoring calculation for a list of students in a given date window.
 * Supports either single-class filtering or madrasa-wide per-student class matching.
 */
function buildLeaderboardEntries({
  students = [],
  ibadahRecords = [],
  attendance = [],
  homework = [],
  exams = [],
  madrasaCode,
  period = 'last_7_days',
  customStart = '',
  customEnd = '',
  referenceDate = null
}) {
  const { startDate, endDate, expectedDays } = getPeriodDateRange(period, customStart, customEnd, referenceDate);

  const inRange = (dateStr) => {
    if (period === 'all_time') return true;
    if (!dateStr) return false;
    return dateStr >= startDate && dateStr <= endDate;
  };

  const normMadrasa = (madrasaCode || '').trim().toUpperCase();
  const madrasaHomework = homework.filter(
    hw => (hw.madrasa_code || '').trim().toUpperCase() === normMadrasa
  );
  const madrasaPublishedExams = exams.filter(ex =>
    (ex.madrasa_code || '').trim().toUpperCase() === normMadrasa &&
    ex.published !== false &&
    (!ex.date || inRange(ex.date) || period === 'last_7_days' || period === 'all_time')
  );

  const studentStats = students.map(st => {
    const classHomework = madrasaHomework.filter(hw =>
      isSameClassAndDivision(hw.class_name, hw.division || st.division, st.class_name, st.division)
    );
    const publishedExams = madrasaPublishedExams.filter(ex =>
      isSameClassAndDivision(ex.class_name, ex.division || st.division, st.class_name, st.division)
    );

    const allStudentIbadah = ibadahRecords.filter(ib => ib.student_id === st.id);
    const periodIbadah = allStudentIbadah.filter(ib => inRange(ib.date));

    let totalIbadahScore = 0;
    let totalPrayers = 0;
    let totalQuranPages = 0;
    let totalSwalath = 0;
    let totalBookReading = 0;
    const loggedDaysSet = new Set();

    periodIbadah.forEach(rec => {
      const m = computeDailyIbadahMetrics(rec);
      totalIbadahScore += m.score;
      totalPrayers += m.prayersCount;
      totalQuranPages += m.quranPages;
      totalSwalath += m.swalathCount;
      totalBookReading += m.bookReadingCount;
      if (m.score > 0 && rec.date) loggedDaysSet.add(rec.date);
    });

    const periodAtt = attendance.filter(a => a.student_id === st.id && inRange(a.date));
    const effectiveDays = expectedDays || Math.max(1, loggedDaysSet.size, periodAtt.length, 7);

    const streak = computeStudentStreak(allStudentIbadah);
    const consistency = effectiveDays > 0
      ? Math.min(100, Math.round((loggedDaysSet.size / effectiveDays) * 100))
      : 0;

    // Attendance % and points in period
    const presentCount = periodAtt.filter(a => a.status === 'Present').length;
    const lateCount = periodAtt.filter(a => a.status === 'Late').length;
    const presentLikeCount = presentCount + lateCount;
    const attendancePct = periodAtt.length > 0
      ? Math.round((presentLikeCount / periodAtt.length) * 100)
      : null;
    const attendancePoints = presentCount * 10 + lateCount * 5;

    // Homework completion % and points
    const hwTotal = classHomework.length;
    let hwDone = 0;
    let homeworkPoints = 0;
    classHomework.forEach(hw => {
      const subStatus = hw.submissions?.[st.id]?.status;
      if (subStatus === 'Checked') {
        hwDone++;
        homeworkPoints += 10;
      } else if (subStatus === 'Submitted') {
        hwDone++;
        homeworkPoints += 5;
      }
    });
    const homeworkPct = hwTotal > 0 ? Math.round((hwDone / hwTotal) * 100) : null;

    // Exam average % and points
    let examObtained = 0;
    let examMax = 0;
    publishedExams.forEach(ex => {
      const markRec = ex.marks?.[st.id];
      if (markRec && markRec.obtained !== '' && markRec.obtained != null) {
        examObtained += Number(markRec.obtained) || 0;
        examMax += Number(ex.max_marks) || 100;
      }
    });
    const examPct = examMax > 0 ? Math.round((examObtained / examMax) * 100) : null;
    const examPoints = examPct !== null ? examPct : 0;

    const avgDailyIbadah = periodIbadah.length > 0
      ? Math.min(100, Math.round(totalIbadahScore / effectiveDays))
      : 0;

    const components = [];
    if (attendancePct !== null) components.push({ weight: 0.30, val: attendancePct });
    if (homeworkPct !== null) components.push({ weight: 0.25, val: homeworkPct });
    if (examPct !== null) components.push({ weight: 0.25, val: examPct });
    if (periodIbadah.length > 0) {
      components.push({ weight: 0.20, val: Math.min(100, Math.round((totalIbadahScore / (effectiveDays * 80)) * 100)) });
    }

    let overallScore = 0;
    if (components.length > 0) {
      const totalWeight = components.reduce((s, c) => s + c.weight, 0);
      overallScore = Math.round(
        components.reduce((s, c) => s + (c.val * (c.weight / totalWeight)), 0)
      );
    }

    // Combined cumulative total score across Ibadah, Attendance, Homework, and Exams
    const totalScore = totalIbadahScore + attendancePoints + homeworkPoints + examPoints;

    return {
      student: st,
      ibadahScore: totalIbadahScore,
      totalScore,
      prayersCount: totalPrayers,
      quranPages: totalQuranPages,
      swalathCount: totalSwalath,
      bookReadingCount: totalBookReading,
      streak,
      consistency,
      loggedDays: loggedDaysSet.size,
      avgDailyIbadah,
      attendancePct: attendancePct ?? 0,
      hasAttendanceData: attendancePct !== null,
      homeworkPct: homeworkPct ?? 0,
      hasHomeworkData: homeworkPct !== null,
      examPct: examPct ?? 0,
      hasExamData: examPct !== null,
      overallScore
    };
  });

  const ibadahLeaderboard = [...studentStats]
    .sort((a, b) =>
      b.ibadahScore - a.ibadahScore ||
      b.prayersCount - a.prayersCount ||
      b.quranPages - a.quranPages ||
      (Number(a.student.roll_number) || 0) - (Number(b.student.roll_number) || 0)
    )
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

  const overallLeaderboard = [...studentStats]
    .sort((a, b) =>
      b.overallScore - a.overallScore ||
      b.ibadahScore - a.ibadahScore ||
      b.attendancePct - a.attendancePct ||
      (Number(a.student.roll_number) || 0) - (Number(b.student.roll_number) || 0)
    )
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

  const totalLeaderboard = [...studentStats]
    .sort((a, b) =>
      b.totalScore - a.totalScore ||
      b.overallScore - a.overallScore ||
      b.ibadahScore - a.ibadahScore ||
      b.streak - a.streak ||
      (Number(a.student.roll_number) || 0) - (Number(b.student.roll_number) || 0)
    )
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

  return {
    startDate,
    endDate,
    expectedDays,
    ibadahLeaderboard,
    overallLeaderboard,
    totalLeaderboard
  };
}

/**
 * Compute class Ibadah Leaderboard and Overall Best Student Ranking strictly from live Firestore collections.
 */
export function computeClassRankings({
  students = [],
  ibadahRecords = [],
  attendance = [],
  homework = [],
  exams = [],
  madrasaCode,
  className,
  division,
  period = 'last_7_days',
  customStart = '',
  customEnd = '',
  referenceDate = null
}) {
  const scopedStudents = className
    ? students.filter(st => isSameClassAndDivision(st.class_name, st.division, className, division))
    : students;

  return buildLeaderboardEntries({
    students: scopedStudents,
    ibadahRecords,
    attendance,
    homework,
    exams,
    madrasaCode,
    period,
    customStart,
    customEnd,
    referenceDate
  });
}

/**
 * Compute Madrasa-wide total scoring leaderboard across all active classes in a madrasa.
 */
export function computeMadrasaRankings({
  students = [],
  ibadahRecords = [],
  attendance = [],
  homework = [],
  exams = [],
  madrasaCode,
  period = 'all_time',
  customStart = '',
  customEnd = '',
  referenceDate = null
}) {
  const normMadrasa = (madrasaCode || '').trim().toUpperCase();
  const scopedStudents = students.filter(
    st => (st.madrasa_code || '').trim().toUpperCase() === normMadrasa
  );
  return buildLeaderboardEntries({
    students: scopedStudents,
    ibadahRecords,
    attendance,
    homework,
    exams,
    madrasaCode,
    period,
    customStart,
    customEnd,
    referenceDate
  });
}

export function computeLetterGrade(pct) {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B+';
  if (pct >= 60) return 'B';
  if (pct >= 50) return 'C';
  if (pct >= 40) return 'D';
  return 'Needs Support';
}

/**
 * Collect and sort all unique active classes & divisions in a madrasa
 * from teachers' assignments and enrolled students.
 */
export function collectMadrasaClasses({ teachers = [], students = [], madrasaCode = '' }) {
  const codeUpper = (madrasaCode || '').trim().toUpperCase();
  if (!codeUpper) return [];

  const classMap = new Map();

  const ensureClassEntry = (rawClassName, rawDivName, usthadObj) => {
    if (!rawClassName) return;
    const normalizedClass = normalizeClassStr(rawClassName);
    const normalizedDiv = normalizeDivisionStr(rawDivName);
    const classNum = normalizedClass.replace(/^Class\s*/i, '').trim();
    const key = `${normalizedClass.toLowerCase()}___${normalizedDiv.toLowerCase()}`;

    if (!classMap.has(key)) {
      classMap.set(key, {
        key,
        class_name: normalizedClass,
        raw_class: String(rawClassName).trim(),
        class_number: classNum || String(rawClassName).trim(),
        division: normalizedDiv,
        display_label: normalizedDiv !== 'None' ? `${classNum || rawClassName} ${normalizedDiv}` : (classNum || rawClassName),
        full_label: formatClassDivisionLabel(normalizedClass, normalizedDiv),
        usthads: usthadObj?.name ? [usthadObj.name] : [],
        usthad_ids: usthadObj?.id ? [usthadObj.id] : []
      });
    } else if (usthadObj?.name) {
      const existing = classMap.get(key);
      if (!existing.usthads.includes(usthadObj.name)) {
        existing.usthads.push(usthadObj.name);
        if (usthadObj.id) existing.usthad_ids.push(usthadObj.id);
      }
    }
  };

  teachers.forEach(tch => {
    if (!tch || (tch.madrasa_code || '').trim().toUpperCase() !== codeUpper) return;
    (tch.classes || []).forEach(c => {
      if (c?.class_name) {
        ensureClassEntry(c.class_name, c.division, { id: tch.id, name: tch.name });
      }
    });
  });

  students.forEach(st => {
    if (!st || (st.madrasa_code || '').trim().toUpperCase() !== codeUpper || !st.class_name) return;
    const fallbackUsthad = teachers.find(t => t.id === st.usthad_id);
    ensureClassEntry(
      st.class_name,
      st.division,
      fallbackUsthad ? { id: fallbackUsthad.id, name: fallbackUsthad.name } : null
    );
  });

  const parseClassSortOrder = (item) => {
    const raw = (item.class_number || item.class_name || '').toString().trim();
    if (raw === '+1' || raw === 'Class +1') return 11;
    if (raw === '+2' || raw === 'Class +2') return 12;
    return parseInt(raw.replace(/\D/g, ''), 10) || 0;
  };

  return Array.from(classMap.values()).sort((a, b) => {
    const numA = parseClassSortOrder(a);
    const numB = parseClassSortOrder(b);
    if (numA !== numB) return numA - numB;
    const divA = a.division === 'None' ? '' : a.division;
    const divB = b.division === 'None' ? '' : b.division;
    return divA.localeCompare(divB);
  });
}
