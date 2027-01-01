import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { getStudents } from '../../../../../../services/studentGroupsService';
import ReportExportPanel from '../ReportExportPanel';
import { getExportClasses } from '../../../../../../services/reportExportService';
import axios from 'axios';

vi.mock('../../../../../../services/studentGroupsService', () => ({ getStudents: vi.fn() }));

vi.mock('../../../../../../services/reportExportService', () => ({ getExportClasses: vi.fn() }));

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
  afterEach(() => vi.restoreAllMocks());
  beforeEach(() => {
    getStudents.mockReset();
    getExportClasses.mockReset();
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

  it('exports the selected student ID rather than the educator ID', async () => {
    const studentId = '65f0000000000000000000a1';
    getStudents.mockResolvedValue([{ id: studentId, displayName: 'Ada' }]);
    const request = vi.spyOn(axios, 'get').mockRejectedValue(new Error('download failed'));
    renderPanel();
    await screen.findByRole('option', { name: 'Ada' });
    fireEvent.change(screen.getByLabelText('Student to export'), { target: { value: studentId } });
    fireEvent.click(downloadButton());
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith(
        expect.stringContaining(`studentId=${studentId}`),
        expect.objectContaining({ responseType: 'blob' }),
      ),
    );
    expect(request.mock.calls[0][0]).toContain('type=student&format=pdf');
    expect(request.mock.calls[0][0]).not.toContain('classId=');
    await screen.findByRole('alert');
  });

  it('shows an error when the student list cannot be loaded', async () => {
    getStudents.mockRejectedValue(new Error('network'));
    renderPanel();

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the student list');
    expect(screen.getByLabelText('Student to export')).toBeDisabled();
    expect(downloadButton()).toBeDisabled();
  });
});

const classDownload = () => screen.getByRole('button', { name: /download class report/i });
const chooseClass = () =>
  fireEvent.change(screen.getByLabelText('Export report for'), { target: { value: 'class' } });

describe('class export', () => {
  beforeEach(() => {
    getStudents.mockResolvedValue([{ id: '65f0000000000000000000a1', displayName: 'Ada' }]);
    getExportClasses.mockReset();
  });
  afterEach(() => vi.restoreAllMocks());

  it('loads classes on demand and sends the selected LessonPlan ID to export', async () => {
    const classId = '65f0000000000000000000c1';
    getExportClasses.mockResolvedValue([{ id: classId, displayName: 'Math' }]);
    const request = vi.spyOn(axios, 'get').mockRejectedValue(new Error('download failed'));
    renderPanel();
    await screen.findByRole('option', { name: 'Ada' });
    expect(getExportClasses).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Student to export'), {
      target: { value: '65f0000000000000000000a1' },
    });
    chooseClass();
    expect(classDownload()).toBeDisabled();
    expect(screen.getByText('Loading class list...')).toBeInTheDocument();
    await screen.findByRole('option', { name: 'Math' });
    expect(classDownload()).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Class to export'), { target: { value: classId } });
    expect(classDownload()).toBeEnabled();
    fireEvent.click(classDownload());
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith(
        expect.stringContaining(`classId=${classId}`),
        expect.objectContaining({ responseType: 'blob' }),
      ),
    );
    expect(request.mock.calls[0][0]).toContain('type=class&format=pdf');
    await screen.findByRole('alert');
    fireEvent.change(screen.getByLabelText('Class to export'), { target: { value: '' } });
    expect(classDownload()).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Export report for'), { target: { value: 'student' } });
    await screen.findByRole('option', { name: 'Ada' });
    expect(downloadButton()).toBeDisabled();
  });

  it('disables downloads for an empty class list', async () => {
    getExportClasses.mockResolvedValue([]);
    renderPanel();
    chooseClass();
    expect(await screen.findByText('No classes available to export.')).toBeInTheDocument();
    expect(screen.getByLabelText('Class to export')).toBeDisabled();
    expect(classDownload()).toBeDisabled();
  });

  it('disables downloads when classes fail to load', async () => {
    getExportClasses.mockRejectedValue(new Error('network'));
    renderPanel();
    chooseClass();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the class list');
    expect(screen.getByLabelText('Class to export')).toBeDisabled();
    expect(classDownload()).toBeDisabled();
  });

  it('ignores a class response after switching back to students', async () => {
    let resolveClasses;
    getExportClasses.mockReturnValue(
      new Promise(resolve => {
        resolveClasses = resolve;
      }),
    );
    renderPanel();
    chooseClass();
    fireEvent.change(screen.getByLabelText('Export report for'), { target: { value: 'student' } });
    await screen.findByRole('option', { name: 'Ada' });
    await act(async () =>
      resolveClasses([{ id: '65f0000000000000000000c1', displayName: 'Math' }]),
    );
    expect(screen.queryByRole('option', { name: 'Math' })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Ada' })).toBeInTheDocument();
  });

  it('handles an empty student list', async () => {
    getStudents.mockResolvedValue([]);
    renderPanel();
    expect(await screen.findByText('No students available to export.')).toBeInTheDocument();
    expect(downloadButton()).toBeDisabled();
  });
});

describe('named report downloads', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each([
    ['student', 'Aisha Cohen', 'Aisha_Cohen', 'pdf'],
    ['class', 'Creative Writing Workshop', 'Creative_Writing_Workshop', 'csv'],
  ])('downloads the selected %s using its display name', async (type, name, filename, format) => {
    const id = '65f0000000000000000000c1';
    getStudents.mockResolvedValue([{ id, displayName: name }]);
    getExportClasses.mockResolvedValue([{ id, displayName: name }]);
    vi.spyOn(axios, 'get').mockResolvedValue({ data: 'report contents' });
    const revokeObjectURL = vi.fn();
    vi.stubGlobal(
      'URL',
      class extends URL {
        static createObjectURL = vi.fn(() => 'blob:report');
        static revokeObjectURL = revokeObjectURL;
      },
    );
    let downloadedName;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function captureDownload() {
      downloadedName = this.download;
    });
    renderPanel();
    if (type === 'class') chooseClass();
    await screen.findByRole('option', { name });
    fireEvent.change(
      screen.getByLabelText(type === 'class' ? 'Class to export' : 'Student to export'),
      {
        target: { value: id },
      },
    );
    fireEvent.change(screen.getByLabelText('Select report export format'), {
      target: { value: format },
    });
    fireEvent.click(type === 'class' ? classDownload() : downloadButton());
    const date = new Date();
    const day = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-');
    await waitFor(() => expect(downloadedName).toBe(`${filename}_${day}.${format}`));
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:report');
  });
});
