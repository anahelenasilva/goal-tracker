import type { Goal } from '../services/api';
import { summarizeYear } from '../yearStats';

interface YearRetrospectiveProps {
  goals: Goal[];
  year: number;
}

/** Recap card for a finished year. Renders nothing when that year has no entries. */
export function YearRetrospective({ goals, year }: YearRetrospectiveProps) {
  const summary = summarizeYear(goals, year);
  if (!summary) return null;

  const { activeDays, daysInYear, longestStreak, bestMonth } = summary;
  const monthName = new Date(year, bestMonth.month).toLocaleDateString('en-US', { month: 'long' });

  const stats = [
    { label: 'Active days', value: activeDays, detail: `of ${daysInYear}` },
    ...summary.goals.map((goal) => ({
      label: goal.title,
      value: goal.days,
      detail: goal.type === 'treadmill' ? `days, ${goal.minutes.toLocaleString('en-US')} min` : 'days',
    })),
    { label: 'Longest streak', value: longestStreak, detail: 'days in a row' },
    { label: 'Best month', value: monthName, detail: `${bestMonth.days} active days` },
  ];

  return (
    <section className="bg-gray-900 rounded-lg shadow-xl border border-gray-800 p-6 mt-6">
      <h2 className="text-2xl font-bold text-white mb-4">{year} in review</h2>
      <dl className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {stats.map(({ label, value, detail }) => (
          <div key={label} className="p-3 bg-gray-800 rounded border border-gray-700">
            <dt className="text-sm text-gray-400 first-letter:uppercase">{label}</dt>
            <dd className="text-2xl font-semibold text-white">{value}</dd>
            <dd className="text-sm text-gray-400">{detail}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
