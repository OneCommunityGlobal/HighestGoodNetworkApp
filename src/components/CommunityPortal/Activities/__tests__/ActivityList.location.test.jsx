import { fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { createStore } from 'redux';
import { vi } from 'vitest';
import axios from 'axios';
import ActivityList from '../ActivityList';

const events = [
  'Tech Hub',
  'Community Center',
  'Botanical Garden',
  'Culinary School',
  'City Park',
  'Library',
  ...Array.from({ length: 12 }, (_, i) => `Community Hall ${i + 1}`),
  'Community Center',
].map((location, i) => ({
  _id: String(i + 1).padStart(24, '0'),
  title: `Activity ${i + 1}`,
  type: i % 2 ? 'Social' : 'Fitness',
  startTime: '2026-11-13T10:00:00',
  location,
  description: 'Isolated activity fixture',
}));

async function openList(darkMode = false) {
  const store = createStore((state = { theme: { darkMode } }) => state);
  render(
    <Provider store={store}>
      <MemoryRouter>
        <ActivityList />
      </MemoryRouter>
    </Provider>,
  );
  await screen.findByRole('button', { name: 'View details for Activity 1' });
  return screen.getByRole('textbox', { name: /Location:/i });
}

const suggestionValues = () =>
  within(screen.getByLabelText('Location suggestions'))
    .getAllByRole('option')
    .filter(option => !option.disabled)
    .map(option => option.value);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-12T12:00:00'));
  axios.get.mockResolvedValue({ data: { events } });
});
afterEach(() => vi.useRealTimers());

describe('Activity List location suggestions', () => {
  test('loads the API event and preserves its identity in the registration link', async () => {
    await openList();
    fireEvent.click(screen.getByRole('button', { name: 'View details for Activity 6' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Isolated activity fixture');
    expect(within(dialog).getByRole('link', { name: 'Registration Details' })).toHaveAttribute(
      'href',
      `/communityportal/Activities/Register/${events[5]._id}`,
    );
  });

  test('prioritizes starts-with matches and excludes middle matches when prefixes exist', async () => {
    fireEvent.change(await openList(), { target: { value: 'C' } });
    const values = suggestionValues();
    expect(values).toContain('Community Center');
    expect(values).toContain('Culinary School');
    expect(values).toContain('City Park');
    expect(values).not.toContain('Tech Hub');
    expect(values).not.toContain('Botanical Garden');
  });

  test('caps suggestions at ten unique locations', async () => {
    fireEvent.change(await openList(), { target: { value: 'Community' } });
    const values = suggestionValues();
    expect(values).toHaveLength(10);
    expect(new Set(values).size).toBe(10);
  });

  test('normalizes surrounding whitespace and capitalization', async () => {
    fireEvent.change(await openList(), { target: { value: '  liB  ' } });
    expect(suggestionValues()).toEqual(['Library']);
  });

  test('does not suggest everything for whitespace-only input', async () => {
    fireEvent.change(await openList(), { target: { value: '   ' } });
    expect(screen.queryByLabelText('Location suggestions')).not.toBeInTheDocument();
  });

  test('preserves typo-tolerant suggestions when no prefix matches', async () => {
    const input = await openList();
    fireEvent.change(input, { target: { value: 'Libary' } });
    expect(suggestionValues()).toContain('Library');
    expect(input).toHaveValue('Libary');
    expect(screen.getByRole('button', { name: 'View details for Activity 6' })).toBeInTheDocument();
  });

  test('does not silently preselect a result before the user chooses it', async () => {
    fireEvent.change(await openList(), { target: { value: 'Lib' } });
    expect(screen.getByLabelText('Location suggestions')).toHaveValue('');
  });

  test.each([false, true])(
    'selects a location, combines filters and clears in darkMode=%s',
    async darkMode => {
      const input = await openList(darkMode);
      fireEvent.change(input, { target: { value: 'Lib' } });
      fireEvent.change(screen.getByLabelText('Location suggestions'), {
        target: { value: 'Library' },
      });
      expect(input).toHaveValue('Library');
      expect(screen.queryByLabelText('Location suggestions')).not.toBeInTheDocument();
      fireEvent.change(screen.getByLabelText(/Type:/i), { target: { value: 'Fitness' } });
      expect(screen.getByText('No activities found')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Clear All' }));
      expect(input).toHaveValue('');
      expect(screen.getByLabelText(/Type:/i)).toHaveValue('');
      expect(screen.queryByLabelText('Location suggestions')).not.toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'View details for Activity 1' }),
      ).toBeInTheDocument();
    },
  );

  test('keeps unmatched manual text and presents an empty result', async () => {
    const input = await openList();
    fireEvent.change(input, { target: { value: 'ZZZZZZZZZZZ' } });
    expect(input).toHaveValue('ZZZZZZZZZZZ');
    expect(screen.queryByLabelText('Location suggestions')).not.toBeInTheDocument();
    expect(screen.getByText('No activities found')).toBeInTheDocument();
  });
});
