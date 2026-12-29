import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { getStudents } from '../../../../../../services/studentGroupsService';
import ReportExportPanel from '../ReportExportPanel';

vi.mock('../../../../../../services/studentGroupsService', () => ({ getStudents: vi.fn() }));

const mockStore = configureMockStore([]);
const renderPanel = () =>
  render(
    <Provider
      store={mockStore({
        theme: { darkMode: false },
        auth: { user: { userid: 'educator-1' } },
        userProfile: {},
      })}
    >
      <ReportExportPanel />
    </Provider>,
  );

const downloadButton = () => screen.getByRole('button', { name: /download student report/i });

describe('ReportExportPanel', () => {
  beforeEach(() => {
    getStudents.mockReset();
  });

  it('lists real students sorted by name and keeps download disabled until one is picked', async () => {
    getStudents.mockResolvedValue([
      { id: '65f0000000000000000000b2', displayName: 'Zoe Park' },
      { id: '65f0000000000000000000a1', displayName: 'Ada Lovelace' },
    ]);
    renderPanel();

    const options = await screen.findAllByRole('option', { name: /Lovelace|Park/ });
    expect(options.map(o => o.textContent)).toEqual(['Ada Lovelace', 'Zoe Park']);
    expect(downloadButton()).toBeDisabled();
    expect(screen.getByText('Select a student to enable the download.')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Student to export'), {
      target: { value: '65f0000000000000000000a1' },
    });
    expect(downloadButton()).toBeEnabled();
  });

  it('shows an error when the student list cannot be loaded', async () => {
    getStudents.mockRejectedValue(new Error('network'));
    renderPanel();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the student list');
    expect(screen.getByLabelText('Student to export')).toBeDisabled();
    expect(downloadButton()).toBeDisabled();
  });
});
