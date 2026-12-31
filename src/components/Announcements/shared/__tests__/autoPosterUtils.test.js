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

describe('autoPosterUtils', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('formats dates, times, excerpts, and schedule values', () => {
    const date = new Date(2026, 0, 2, 3, 4);

    expect(pad(3)).toBe('03');
    expect(formatDate(date)).toBe('2026-01-02');
    expect(formatTime(date)).toBe('03:04');
    expect(formatDateTime('2026-01-02', '10:30')).not.toBe('Date unavailable');
    expect(formatDateTime('', '10:30')).toBe('Date unavailable');
    expect(formatDateTime('invalid', 'bad')).toBe('invalid');
    expect(formatExcerpt('x'.repeat(141), 'fallback')).toMatch(/…$/);
    expect(formatExcerpt('', 'fallback')).toBe('fallback');

    const normalized = normalizeScheduleDateTime('', '');
    expect(normalized.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(normalized.time).toMatch(/^\d{2}:\d{2}$/);
  });

  it('copies text and handles empty and clipboard error states', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });

    await copyText('Hello', 'Subject');
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('Hello');
    expect(toast.success).toHaveBeenCalledWith('Subject copied to clipboard.');

    await copyText('', 'Subject');
    expect(toast.warn).toHaveBeenCalledWith('Nothing to copy for Subject.');

    navigator.clipboard.writeText.mockRejectedValueOnce(new Error('denied'));
    await copyText('Hello', 'Subject');
    expect(toast.error).toHaveBeenCalledWith('Could not copy subject.');
  });

  it('builds primary, outline, and ghost button styles', () => {
    const palette = {
      primary: '#123456',
      ghostBackground: '#eeeeee',
      ghostText: '#222222',
    };

    expect(buttonStyle('primary', false, palette).backgroundColor).toBe('#123456');
    expect(buttonStyle('outline', true, palette).border).toContain('#3d4d6d');
    expect(buttonStyle('ghost', false, palette).color).toBe('#222222');
  });
});
