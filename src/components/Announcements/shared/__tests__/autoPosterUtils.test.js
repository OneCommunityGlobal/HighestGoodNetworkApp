import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'react-toastify';
import {
  buttonStyle,
  copyText,
  formatDate,
  formatDateTime,
  formatExcerpt,
  formatTime,
  normalizeScheduleDateTime,
  pad,
} from '../autoPosterUtils';

vi.mock('react-toastify', () => ({
  toast: { success: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

describe('autoPosterUtils', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('pads and formats local dates and times', () => {
    const date = new Date(2026, 0, 5, 7, 3);

    expect(pad(4)).toBe('04');
    expect(formatDate(date)).toBe('2026-01-05');
    expect(formatTime(date)).toBe('07:03');
  });

  it('formats a date and time for display, with fallbacks for missing or invalid values', () => {
    expect(formatDateTime('', '10:00')).toBe('Date unavailable');
    expect(formatDateTime('not-a-date', '10:00')).toBe('not-a-date');
    expect(formatDateTime('2026-01-05', '10:30')).toBe(
      new Date('2026-01-05T10:30').toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      }),
    );
    expect(formatDateTime('2026-01-05')).toBe(
      new Date('2026-01-05T00:00').toLocaleString(undefined, { dateStyle: 'medium' }),
    );
  });

  describe('normalizeScheduleDateTime', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2026, 5, 15, 12, 30));
    });

    it('moves past dates and times up to now', () => {
      expect(normalizeScheduleDateTime('2026-06-14', '09:00')).toEqual({
        date: '2026-06-15',
        time: '12:30',
      });
      expect(normalizeScheduleDateTime('', '')).toEqual({ date: '2026-06-15', time: '12:30' });
    });

    it('keeps future dates and times', () => {
      expect(normalizeScheduleDateTime('2026-06-15', '18:00')).toEqual({
        date: '2026-06-15',
        time: '18:00',
      });
      expect(normalizeScheduleDateTime('2026-06-16', '09:00')).toEqual({
        date: '2026-06-16',
        time: '09:00',
      });
    });
  });

  it('shortens long content and uses the fallback for empty content', () => {
    expect(formatExcerpt('Short', 'None')).toBe('Short');
    expect(formatExcerpt('', 'None')).toBe('None');
    expect(formatExcerpt('a'.repeat(141), 'None')).toBe(`${'a'.repeat(140)}…`);
  });

  it('copies text and reports empty or failed copies', async () => {
    const writeText = vi.fn().mockResolvedValue();
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    await copyText('   ', 'Tags');
    expect(writeText).not.toHaveBeenCalled();
    expect(toast.warn).toHaveBeenCalledWith('Nothing to copy for Tags.');

    await copyText('hello', 'Subject');
    expect(writeText).toHaveBeenCalledWith('hello');
    expect(toast.success).toHaveBeenCalledWith('Subject copied to clipboard.');

    writeText.mockRejectedValueOnce(new Error('denied'));
    await copyText('hello', 'Subject');
    expect(toast.error).toHaveBeenCalledWith('Could not copy subject.');
  });

  it('returns button colors for each variant and theme', () => {
    const palette = { primary: '#111111', ghostBackground: '#eeeeee', ghostText: '#222222' };

    expect(buttonStyle('primary', false, palette)).toMatchObject({
      backgroundColor: '#111111',
      color: '#fff',
    });
    expect(buttonStyle('outline', false, palette)).toMatchObject({
      color: '#111111',
      border: '1px solid #111111',
    });
    expect(buttonStyle('outline', true, palette).color).toBe('#9bb5ff');
    expect(buttonStyle('ghost', false, palette)).toMatchObject({
      backgroundColor: '#eeeeee',
      color: '#222222',
    });
    expect(buttonStyle('ghost', true, palette).backgroundColor).toBe('#1c2b44');
  });
});
