import type { GoalEntry } from '../services/api';
import type { Exercise, WorkoutSet } from './types';

export const WEIGHT_UNIT_SUFFIX = 'kg';

export interface DaylogCommand {
  type: 'exercise' | 'treadmill';
  name: string;
  sets: string;
}

export function groupByExercise(sets: WorkoutSet[]): Map<string, { exercise: Exercise; sets: WorkoutSet[] }> {
  const grouped = new Map<string, { exercise: Exercise; sets: WorkoutSet[] }>();

  for (const set of sets) {
    if (!set.exercise) {
      continue;
    }

    const existingGroup = grouped.get(set.exerciseId);
    if (existingGroup) {
      existingGroup.sets.push(set);
      continue;
    }

    grouped.set(set.exerciseId, { exercise: set.exercise, sets: [set] });
  }

  return grouped;
}

export function buildDaylogCommands(sets: WorkoutSet[]): DaylogCommand[] {
  const grouped = groupByExercise(sets);

  const commands: DaylogCommand[] = [];

  for (const group of grouped.values()) {
    const name = toDaylogName(group.exercise);
    const notation = group.sets.map(formatSetNotation).join(',');
    commands.push({ type: 'exercise', name, sets: notation });
  }

  return commands;
}

export function buildTreadmillCommand(entry: GoalEntry): DaylogCommand | null {
  if (entry.value == null) {
    return null;
  }

  return { type: 'treadmill', name: 'treadmill', sets: String(entry.value) };
}

export function getExerciseDisplayName(exercise: Exercise): string {
  return exercise.namePt || exercise.name;
}

export function getExerciseEnglishName(exercise: Exercise): string | null {
  if (exercise.namePt && exercise.namePt !== exercise.name) {
    return exercise.name;
  }
  return null;
}

export function toDaylogName(exercise: Exercise): string {
  const sourceName = exercise.namePt || exercise.name;
  const sanitizedName = sourceName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .replace(/_{2,}/g, '_');

  return sanitizedName || 'unknown';
}

export function formatSetNotation(set: WorkoutSet): string {
  const entry = set.weight != null ? `${set.weight}x${set.reps}` : `0x${set.reps}`;

  if (set.sets > 1) {
    return Array.from({ length: set.sets }, () => entry).join(',');
  }

  return entry;
}

export function generateDaylogCommands(sets: WorkoutSet[]): string {
  const commands = buildDaylogCommands(sets);

  const lines: string[] = [];

  for (const command of commands) {
    lines.push(`pnpm run log ${command.type} ${command.name} ${command.sets}`);
  }

  return lines.join('\n');
}

export function generateTreadmillDaylogCommand(entry: GoalEntry): string | null {
  if (entry.value == null) {
    return null;
  }

  return `pnpm run log treadmill ${entry.value}`;
}
