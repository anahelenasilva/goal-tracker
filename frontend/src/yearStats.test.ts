import { describe, expect, it } from 'vitest';
import type { Goal, GoalEntry } from './services/api';
import { entriesInYear, summarizeYear } from './yearStats';

/** Builds an entry from local date parts, so the tests pass in any time zone. */
function entry(date: Date, value: number | null = null): GoalEntry {
  return { id: date.toISOString(), goalId: 'g', value, createdAt: date.toISOString() };
}

function goal(type: Goal['type'], entries: GoalEntry[]): Goal {
  return { id: type, userId: 'u', title: type, type, createdAt: '2026-01-01T00:00:00Z', entries };
}

describe('entriesInYear', () => {
  it('splits New Year\'s Eve and New Year\'s Day by local time', () => {
    const eve = entry(new Date(2026, 11, 31, 23, 59));
    const newYear = entry(new Date(2027, 0, 1, 0, 0));

    expect(entriesInYear([newYear, eve], 2026)).toEqual([eve]);
    expect(entriesInYear([newYear, eve], 2027)).toEqual([newYear]);
  });
});

describe('summarizeYear', () => {
  it('returns null when the year has no entries', () => {
    const goals = [goal('exercise', [entry(new Date(2027, 0, 1, 12))])];
    expect(summarizeYear(goals, 2026)).toBeNull();
  });

  it('counts a day with both goals as one active day', () => {
    const summary = summarizeYear(
      [
        goal('exercise', [entry(new Date(2026, 2, 1, 8)), entry(new Date(2026, 2, 5, 8))]),
        goal('treadmill', [entry(new Date(2026, 2, 1, 19), 30)]),
      ],
      2026,
    );
    expect(summary?.activeDays).toBe(2);
  });

  it('adds up treadmill minutes from that year only', () => {
    const summary = summarizeYear(
      [
        goal('treadmill', [
          entry(new Date(2026, 2, 1, 12), 30),
          entry(new Date(2026, 2, 2, 12), 12.5),
          entry(new Date(2027, 0, 1, 12), 99),
        ]),
      ],
      2026,
    );
    expect(summary?.goals[0]).toMatchObject({ days: 2, minutes: 42.5 });
  });

  it('finds the longest streak across a month change and across goals', () => {
    const summary = summarizeYear(
      [
        goal('exercise', [
          entry(new Date(2026, 5, 10, 12)),
          entry(new Date(2026, 3, 30, 22)),
          entry(new Date(2026, 4, 2, 6)),
        ]),
        goal('treadmill', [entry(new Date(2026, 4, 1, 12), 20)]),
      ],
      2026,
    );
    expect(summary?.longestStreak).toBe(3);
  });

  it('picks the month with the most active days', () => {
    const summary = summarizeYear(
      [
        goal('exercise', [
          entry(new Date(2026, 0, 3, 12)),
          entry(new Date(2026, 8, 3, 12)),
          entry(new Date(2026, 8, 9, 12)),
        ]),
      ],
      2026,
    );
    expect(summary?.bestMonth).toEqual({ month: 8, days: 2 });
  });
});
