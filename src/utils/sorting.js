/**
 * Strict Boys-First then Girls Roll Number Sorting
 * 1. All Boy students first, sorted in ascending numeric Roll Number order (1, 2, 3...)
 * 2. All Girl students next, sorted in ascending numeric Roll Number order (1, 2, 3...)
 */
export function sortStudentsBoysFirst(students = []) {
  return [...students].sort((a, b) => {
    const isBoyA = (a.gender || '').trim().toLowerCase() === 'boy';
    const isBoyB = (b.gender || '').trim().toLowerCase() === 'boy';

    // If one is Boy and other is Girl, Boy comes first
    if (isBoyA && !isBoyB) return -1;
    if (!isBoyA && isBoyB) return 1;

    // Both are same gender: sort strictly by numeric Roll Number ascending
    const rollA = Number(a.roll_number) || 999999;
    const rollB = Number(b.roll_number) || 999999;

    if (rollA !== rollB) {
      return rollA - rollB;
    }

    // Secondary fallback: alphabetical by name
    return (a.name || '').localeCompare(b.name || '');
  });
}

/**
 * Filter students belonging to specific class and division
 */
export function filterClassStudents(students, className, division) {
  if (!students) return [];
  return students.filter(s => {
    const matchClass = (s.class_name || '').trim().toLowerCase() === (className || '').trim().toLowerCase();
    const sDiv = (s.division || 'None').trim().toLowerCase();
    const targetDiv = (division || 'None').trim().toLowerCase();
    const matchDiv = sDiv === targetDiv;
    return matchClass && matchDiv;
  });
}
