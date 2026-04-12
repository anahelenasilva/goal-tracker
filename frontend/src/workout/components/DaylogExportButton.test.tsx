// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { WorkoutSet } from '../types';
import type { DaylogCommand } from '../utils';

const mockExecuteDaylogCommands = vi.fn();
const mockedDaylogApi = {
  executeDaylogCommands: mockExecuteDaylogCommands,
};

vi.mock('../daylogApi', () => ({
  executeDaylogCommands: vi.fn((cmds: DaylogCommand[]) =>
    mockedDaylogApi.executeDaylogCommands(cmds),
  ),
}));

function makeSet(overrides: Partial<WorkoutSet> = {}): WorkoutSet {
  return {
    id: 'set-1',
    sessionId: 'sess-1',
    exerciseId: 'ex-1',
    reps: 5,
    sets: 1,
    weight: 80,
    createdAt: '2026-01-01T00:00:00Z',
    exercise: {
      id: 'ex-1',
      name: 'Bench Press',
      namePt: 'Supino Reto',
      category: 'chest',
      isCustom: false,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    },
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetModules();
});

async function renderButton(sets: WorkoutSet[] = [makeSet()]) {
  const { DaylogExportButton } = await import('./DaylogExportButton');
  const result = render(<DaylogExportButton sets={sets} />);
  return { ...result, button: screen.getByRole('button', { name: /daylog/i }) };
}

describe('DaylogExportButton', () => {
  describe('Copy functionality', () => {
    it('opens dialog when clicked', async () => {
      const { button } = await renderButton();
      fireEvent.click(button);
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('shows commands in dialog', async () => {
      const { button } = await renderButton();
      fireEvent.click(button);
      expect(screen.getByText(/pnpm run log exercise supino_reto 80x5/i)).toBeInTheDocument();
    });

    it('copies commands to clipboard when Copy clicked', async () => {
      const mockClipboard = { writeText: vi.fn().mockResolvedValue(undefined) };
      Object.assign(navigator, { clipboard: mockClipboard });

      const { button } = await renderButton();
      fireEvent.click(button);

      const copyButton = screen.getByRole('button', { name: 'Copy' });
      fireEvent.click(copyButton);

      await waitFor(() => {
        expect(mockClipboard.writeText).toHaveBeenCalled();
      });

      await waitFor(() => {
        expect(screen.getByText('Copied!')).toBeInTheDocument();
      });
    });
  });

  describe('Send functionality', () => {
    it('shows Send button when daylog URL is available', async () => {
      const { button } = await renderButton();
      fireEvent.click(button);
      expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
    });

    it('calls executeDaylogCommands with commands when Send clicked', async () => {
      mockExecuteDaylogCommands.mockResolvedValueOnce({
        successCount: 1,
        failureCount: 0,
        failures: [],
        allNetworkErrors: false,
      });

      const { button } = await renderButton();
      fireEvent.click(button);

      const sendButton = screen.getByRole('button', { name: 'Send' });
      fireEvent.click(sendButton);

      await waitFor(() => {
        expect(mockExecuteDaylogCommands).toHaveBeenCalledWith(
          expect.arrayContaining([
            expect.objectContaining({ type: 'exercise', name: 'supino_reto' }),
          ]),
        );
      });
    });

    it('shows Sent! state on success', async () => {
      mockExecuteDaylogCommands.mockResolvedValueOnce({
        successCount: 1,
        failureCount: 0,
        failures: [],
        allNetworkErrors: false,
      });

      const { button } = await renderButton();
      fireEvent.click(button);

      const sendButton = screen.getByRole('button', { name: 'Send' });
      fireEvent.click(sendButton);

      await waitFor(() => {
        expect(screen.getByText('Sent!')).toBeInTheDocument();
      });
    });

    it('shows server-not-running hint when all requests fail with network error', async () => {
      mockExecuteDaylogCommands.mockRejectedValueOnce(new Error('Failed to fetch'));

      const { button } = await renderButton();
      fireEvent.click(button);

      const sendButton = screen.getByRole('button', { name: 'Send' });
      fireEvent.click(sendButton);

      await waitFor(() => {
        expect(screen.getByText(/Daylog server not running/i)).toBeInTheDocument();
      });
    });

    it('shows generic error message for non-network failures', async () => {
      mockExecuteDaylogCommands.mockResolvedValueOnce({
        successCount: 0,
        failureCount: 1,
        allNetworkErrors: false,
      });

      const { button } = await renderButton();
      fireEvent.click(button);

      const sendButton = screen.getByRole('button', { name: 'Send' });
      fireEvent.click(sendButton);

      await waitFor(() => {
        expect(screen.getByText(/Error sending to daylog/i)).toBeInTheDocument();
      });
    });

    it('shows partial failure details', async () => {
      mockExecuteDaylogCommands.mockResolvedValueOnce({
        successCount: 1,
        failureCount: 1,
        allNetworkErrors: false,
      });

      const { button } = await renderButton();
      fireEvent.click(button);

      const sendButton = screen.getByRole('button', { name: 'Send' });
      fireEvent.click(sendButton);

      await waitFor(() => {
        expect(screen.getByText(/Partial: 1 succeeded, 1 failed/i)).toBeInTheDocument();
      });
    });

    it('disables Send button while sending', async () => {
      mockExecuteDaylogCommands.mockImplementationOnce(
        () => new Promise((resolve) => setTimeout(() => resolve({ successCount: 1, failureCount: 0, allNetworkErrors: false }), 500)),
      );

      const { button } = await renderButton();
      fireEvent.click(button);

      const sendButton = screen.getByRole('button', { name: 'Send' });
      fireEvent.click(sendButton);

      expect(sendButton).toHaveAttribute('disabled');
    });
  });
});
