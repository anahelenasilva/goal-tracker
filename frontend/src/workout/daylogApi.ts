import type { DaylogCommand } from './utils';

const DAYLOG_API_URL = import.meta.env.VITE_DAYLOG_API_URL || 'http://localhost:9847';
const DAYLOG_API_TOKEN = import.meta.env.VITE_DAYLOG_API_TOKEN;

interface DaylogApiResponse {
  ok: boolean;
  error?: string;
  field?: string;
  value?: string;
  exercise?: string;
  sets?: string;
}

interface ExecutionResults {
  successCount: number;
  failureCount: number;
  failures: Array<{ command: DaylogCommand; error: string }>;
  allNetworkErrors: boolean;
}

function isNetworkError(error: string): boolean {
  return error.includes('Failed to fetch') ||
         error.includes('NetworkError') ||
         error.includes('ECONNREFUSED') ||
         error.includes('fetch failed');
}

function buildHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (DAYLOG_API_TOKEN) {
    headers.Authorization = `Bearer ${DAYLOG_API_TOKEN}`;
  }
  return headers;
}

export async function logField(field: string, value: string): Promise<DaylogApiResponse> {
  const response = await fetch(`${DAYLOG_API_URL}/log`, {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify({ field, value }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({ error: 'unknown error' }));
    throw new Error(`daylog API error: ${data.error || response.statusText}`);
  }

  return response.json();
}

export async function logExercise(name: string, sets: string): Promise<DaylogApiResponse> {
  const response = await fetch(`${DAYLOG_API_URL}/log/exercise`, {
    method: 'POST',
    headers: buildHeaders(),
    body: JSON.stringify({ name, sets }),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({ error: 'unknown error' }));
    throw new Error(`daylog API error: ${data.error || response.statusText}`);
  }

  return response.json();
}

export async function executeDaylogCommands(commands: DaylogCommand[]): Promise<ExecutionResults> {
  if (commands.length === 0) {
    return { successCount: 0, failureCount: 0, failures: [], allNetworkErrors: false };
  }

  const results = await Promise.allSettled(
    commands.map(async (command) => {
      if (command.type === 'exercise') {
        await logExercise(command.name, command.sets);
      } else if (command.type === 'treadmill') {
        await logField('treadmill', command.sets);
      }
      return command;
    }),
  );

  let successCount = 0;
  const failures: Array<{ command: DaylogCommand; error: string }> = [];
  const networkErrors: string[] = [];

  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      successCount++;
    } else {
      const error = result.reason instanceof Error ? result.reason.message : String(result.reason);
      failures.push({
        command: commands[index],
        error,
      });
      if (isNetworkError(error)) {
        networkErrors.push(error);
      }
    }
  });

  return {
    successCount,
    failureCount: failures.length,
    failures,
    allNetworkErrors: networkErrors.length === failures.length && failures.length > 0,
  };
}
