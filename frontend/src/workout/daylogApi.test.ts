import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { DaylogCommand } from './utils';

vi.stubEnv("VITE_DAYLOG_API_URL", "http://localhost:9847");
vi.stubEnv("VITE_DAYLOG_API_TOKEN", "test-token");

function mockFetch(status: number, body: unknown) {
  const json = vi.fn().mockResolvedValue(body);
  const text = vi.fn().mockResolvedValue(JSON.stringify(body));
  const ok = status >= 200 && status < 300;
  (globalThis.fetch as ReturnType<typeof vi.fn>) = vi.fn().mockResolvedValue({
    status,
    ok,
    json,
    text,
    headers: new Map(),
  });
}

function createSuccessResponse(body: unknown) {
  return {
    status: 200,
    ok: true,
    json: async () => body,
    text: async () => JSON.stringify(body),
    headers: new Map(),
  };
}

function createErrorResponse(status: number, body: unknown) {
  return {
    status,
    ok: false,
    json: async () => body,
    text: async () => JSON.stringify(body),
    headers: new Map(),
  };
}

const { logField, logExercise, executeDaylogCommands } = await import('./daylogApi');

describe('logField', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('calls the daylog API /log endpoint', async () => {
    mockFetch(200, { ok: true, field: 'weight', value: '175.5' });

    const result = await logField('weight', '175.5');

    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:9847/log',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-token',
        }),
        body: JSON.stringify({ field: 'weight', value: '175.5' }),
      }),
    );
    expect(result).toEqual({ ok: true, field: 'weight', value: '175.5' });
  });

  it('throws on network error', async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>) = vi.fn().mockRejectedValue(new Error('fetch failed'));

    await expect(logField('weight', '175.5')).rejects.toThrow('fetch failed');
  });
});

describe('logExercise', () => {
  it('calls the daylog API /log/exercise endpoint', async () => {
    mockFetch(200, { ok: true, exercise: 'squat', sets: '225x5,245x3' });

    const result = await logExercise('squat', '225x5,245x3');

    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:9847/log/exercise',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer test-token',
        }),
        body: JSON.stringify({ name: 'squat', sets: '225x5,245x3' }),
      }),
    );
    expect(result).toEqual({ ok: true, exercise: 'squat', sets: '225x5,245x3' });
  });
});

describe('executeDaylogCommands', () => {
  it('executes commands in parallel and returns results', async () => {
    let callCount = 0;
    (globalThis.fetch as ReturnType<typeof vi.fn>) = vi.fn().mockImplementation(async () => {
      callCount++;
      return createSuccessResponse({ ok: true });
    });

    const commands: DaylogCommand[] = [
      { type: 'exercise', name: 'squat', sets: '100x5' },
      { type: 'exercise', name: 'bench', sets: '80x5' },
    ];

    const results = await executeDaylogCommands(commands);

    expect(results).toEqual({
      successCount: 2,
      failureCount: 0,
      failures: [],
      allNetworkErrors: false,
    });
  });

  it('handles network errors gracefully', async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>) = vi.fn().mockRejectedValue(new Error('Failed to fetch'));

    const commands: DaylogCommand[] = [{ type: 'exercise', name: 'squat', sets: '100x5' }];

    const results = await executeDaylogCommands(commands);

    expect(results.failureCount).toBe(1);
    expect(results.failures).toContainEqual(
      expect.objectContaining({ error: expect.any(String) }),
    );
  });

  it('handles partial failures (some succeed, some fail)', async () => {
    let callCount = 0;
    (globalThis.fetch as ReturnType<typeof vi.fn>) = vi.fn().mockImplementation(async () => {
      callCount++;
      if (callCount === 1) {
        return createSuccessResponse({ ok: true });
      }
      return createErrorResponse(500, { ok: false, error: 'internal error' });
    });

    const commands: DaylogCommand[] = [
      { type: 'exercise', name: 'squat', sets: '100x5' },
      { type: 'exercise', name: 'bench', sets: '80x5' },
    ];

    const results = await executeDaylogCommands(commands);

    expect(results.successCount).toBe(1);
    expect(results.failureCount).toBe(1);
  });

  it('returns empty results for empty commands array', async () => {
    const results = await executeDaylogCommands([]);

    expect(results).toEqual({
      successCount: 0,
      failureCount: 0,
      failures: [],
      allNetworkErrors: false,
    });
  });

  it('handles treadmill commands', async () => {
    mockFetch(200, { ok: true, field: 'treadmill', value: '30' });

    const commands: DaylogCommand[] = [{ type: 'treadmill', name: 'treadmill', sets: '30' }];

    const results = await executeDaylogCommands(commands);

    expect(results.successCount).toBe(1);
    expect(results.failureCount).toBe(0);
  });

  it('detects when all failures are network errors (server not running)', async () => {
    (globalThis.fetch as ReturnType<typeof vi.fn>) = vi.fn().mockRejectedValue(new Error('Failed to fetch'));

    const commands: DaylogCommand[] = [{ type: 'exercise', name: 'squat', sets: '100x5' }];

    const results = await executeDaylogCommands(commands);

    expect(results.allNetworkErrors).toBe(true);
  });

  it('returns false for allNetworkErrors when only some are network errors', async () => {
    let callCount = 0;
    (globalThis.fetch as ReturnType<typeof vi.fn>) = vi.fn().mockImplementation(async () => {
      callCount++;
      if (callCount === 1) {
        throw new Error('Failed to fetch');
      }
      return createErrorResponse(500, { ok: false, error: 'internal error' });
    });

    const commands: DaylogCommand[] = [
      { type: 'exercise', name: 'squat', sets: '100x5' },
      { type: 'exercise', name: 'bench', sets: '80x5' },
    ];

    const results = await executeDaylogCommands(commands);

    expect(results.allNetworkErrors).toBe(false);
  });
});
