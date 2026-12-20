import type { Goal, GoalEntry } from './services/api';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Keeps the entries logged in `year`, in the browser's time zone, like the dates on screen. */
export function entriesInYear(entries: GoalEntry[], year: number) {
  return entries.filter((entry) => new Date(entry.createdAt).getFullYear() === year);
}

/** Numbers each calendar day, so consecutive days differ by exactly 1. */
function dayNumber(entry: GoalEntry) {
  const date = new Date(entry.createdAt);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY;
}

export function countUniqueDays(entries: GoalEntry[]) {
  return new Set(entries.map(dayNumber)).size;
}

function longestStreak(entries: GoalEntry[]) {
  const days = new Set(entries.map(dayNumber));
  let longest = 0;
  for (const day of days) {
    if (days.has(day - 1)) continue;
    let length = 1;
    while (days.has(day + length)) length++;
    longest = Math.max(longest, length);
  }
  return longest;
}

/** The month with the most unique days. On a tie, the earlier month wins. */
function bestMonth(entries: GoalEntry[]) {
  const months = Array.from({ length: 12 }, (_, month) => ({
    month,
    days: countUniqueDays(
      entries.filter((entry) => new Date(entry.createdAt).getMonth() === month),
    ),
  }));
  return months.reduce((best, current) => (current.days > best.days ? current : best));
}

/** Summary of one year across all goals. Returns null when the year has no entries. */
export function summarizeYear(goals: Goal[], year: number) {
  const perGoal = goals.map((goal) => {
    const entries = entriesInYear(goal.entries ?? [], year);
    return {
      id: goal.id,
      title: goal.title,
      type: goal.type,
      entries,
      days: countUniqueDays(entries),
      minutes: entries.reduce((total, entry) => total + (entry.value ?? 0), 0),
    };
  });
  const allEntries = perGoal.flatMap((goal) => goal.entries);
  if (allEntries.length === 0) return null;

  return {
    activeDays: countUniqueDays(allEntries),
    daysInYear: (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / MS_PER_DAY,
    longestStreak: longestStreak(allEntries),
    bestMonth: bestMonth(allEntries),
    goals: perGoal,
  };
}
