import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { GoalColumn } from '../components/GoalColumn';
import { Timeline, type TimelineRef } from '../components/Timeline';
import { YearRetrospective } from '../components/YearRetrospective';
import type { Goal } from '../services/api';
import { api } from '../services/api';
import { countUniqueDays, entriesInYear } from '../yearStats';

export function Dashboard() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const timelineRef = useRef<TimelineRef>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      setGoals(await api.getGoals());
    } catch (err) {
      setError('Failed to load data');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleEntryAdded = async () => {
    try {
      setGoals(await api.getGoals());
      await timelineRef.current?.refresh();
    } catch (err) {
      console.error('Failed to refresh data after entry added:', err);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-xl text-gray-300">Loading...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-xl text-red-400">{error}</div>
      </div>
    );
  }

  const year = new Date().getFullYear();
  const totalDays = countUniqueDays(
    entriesInYear(goals.flatMap((goal) => goal.entries ?? []), year),
  );

  return (
    <div className="min-h-screen bg-gray-950 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <h1 className="text-2xl sm:text-4xl font-bold text-white">
            {year} Goal Tracker
          </h1>
          <Link
            to="/workout"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors text-center"
          >
            Workout Tracker
          </Link>
        </div>

        <p className="text-xl text-gray-400 mb-8 text-center">
          Unique days in {year}: <span className="font-semibold text-gray-200">{totalDays}</span>
        </p>

        <Timeline ref={timelineRef} />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[...goals]
            .sort((a, b) => Number(b.type === 'exercise') - Number(a.type === 'exercise'))
            .map((goal) => (
              <GoalColumn key={goal.id} goal={goal} year={year} onEntryAdded={handleEntryAdded} />
            ))}
        </div>

        <YearRetrospective goals={goals} year={year - 1} />
      </div>
    </div>
  );
}
