// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Goal, GoalEntry } from '../services/api';
import { api } from '../services/api';
import { Dashboard } from './Dashboard';
import { MemoryRouter } from 'react-router-dom';

const entries: GoalEntry[] = [new Date(2027, 0, 1, 12), new Date(2026, 11, 31, 12), new Date(2026, 11, 30, 12)].map(
  (date) => ({ id: date.toISOString(), goalId: 'g', value: null, createdAt: date.toISOString() }),
);
const goal: Goal = {
  id: 'g',
  userId: 'u',
  title: 'exercise',
  type: 'exercise',
  createdAt: '2026-01-01T00:00:00Z',
  entries,
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.spyOn(api, 'getGoals').mockResolvedValue([goal]);
  vi.spyOn(api, 'getGoalEntries').mockResolvedValue({
    entries,
    count: entries.length,
    hasEntryToday: false,
    hasEntryYesterday: false,
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function renderAt(date: Date) {
  vi.setSystemTime(date);
  render(
    <MemoryRouter>
      <Dashboard />
    </MemoryRouter>,
  );
}

describe('Dashboard', () => {
  it('counts only 2027 entries and reviews 2026 once 2027 starts', async () => {
    renderAt(new Date(2027, 0, 1, 13));

    expect(await screen.findByRole('heading', { name: '2027 Goal Tracker' })).toBeInTheDocument();
    expect(await screen.findByText('Fri, Jan 1, 2027')).toBeInTheDocument();
    expect(screen.queryByText('Thu, Dec 31, 2026')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '2026 in review' })).toBeInTheDocument();
  });

  it('keeps showing 2026 without a review until the year ends', async () => {
    renderAt(new Date(2026, 11, 31, 23));

    expect(await screen.findByRole('heading', { name: '2026 Goal Tracker' })).toBeInTheDocument();
    expect(await screen.findByText('Thu, Dec 31, 2026')).toBeInTheDocument();
    expect(screen.queryByText(/in review/)).not.toBeInTheDocument();
  });
});
