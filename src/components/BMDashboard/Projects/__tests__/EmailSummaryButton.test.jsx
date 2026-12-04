import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { Router } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import ProjectsList from '../ProjectsList';
import { createProjectSummariesPdf, exportProjectSummaries } from '../exportProjectSummaries';

vi.mock('../exportProjectSummaries', () => ({
  createProjectSummariesPdf: vi.fn(),
  exportProjectSummaries: vi.fn(),
}));
vi.mock('react-select', () => ({ default: () => <div>Select projects</div> }));
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }) => <div>{children}</div>,
  LineChart: ({ children }) => <div>{children}</div>,
  Line: () => null,
}));

const projects = [
  { _id: 'alpha', name: 'Alpha & Garden', members: [] },
  { _id: 'beta', name: 'Beta', members: [{}, {}] },
];

function setup(search = '', projectList = projects) {
  const history = createMemoryHistory({ initialEntries: [`/bmdashboard${search}#section`] });
  const store = createStore(() => ({ bmProjects: projectList, theme: { darkMode: true } }));
  render(
    <Provider store={store}>
      <Router history={history}>
        <ProjectsList />
      </Router>
    </Provider>,
  );
  return history;
}

function nativeApis({ canShare = vi.fn(() => true), share = vi.fn().mockResolvedValue() } = {}) {
  vi.stubGlobal('navigator', {
    canShare,
    share,
    clipboard: { writeText: vi.fn().mockResolvedValue() },
  });
  createProjectSummariesPdf.mockResolvedValue({
    blob: new Blob(['pdf'], { type: 'application/pdf' }),
    filename: 'summary.pdf',
  });
  return { canShare, share };
}

describe('Email Summary', () => {
  let anchorClick;
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockResolvedValue() } });
    anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    exportProjectSummaries.mockResolvedValue();
  });
  afterEach(() => {
    anchorClick.mockRestore();
    vi.unstubAllGlobals();
  });

  it.each(['', '?bmProject=missing'])(
    'requires an explicit valid project selection (%s)',
    search => {
      setup(search);
      expect(screen.getByRole('button', { name: 'Email Summary' })).toBeDisabled();
      expect(screen.getByText('Select at least one project to email.')).toBeInTheDocument();
      expect(anchorClick).not.toHaveBeenCalled();
    },
  );

  it('opens a correctly encoded composer for only the selected project without URL parameters', () => {
    const history = setup(
      '?bmProject=alpha&statusStartDate=2024-01-01&statusEndDate=2024-02-01&kpiStartDate=2023-02-01&kpiEndDate=2023-03-01&kpiTrendDays=7&token=secret',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Email Summary' }));
    expect(anchorClick).toHaveBeenCalledTimes(1);
    const link = anchorClick.mock.instances[0];
    expect(link.isConnected).toBe(false);
    expect(link.getAttribute('href')).toContain('Alpha%20%26%20Garden');
    const params = new URLSearchParams(link.getAttribute('href').slice('mailto:?'.length));
    const body = params.get('body');
    expect(params.get('subject')).toBe('Building Management KPI Summary');
    expect(body).toContain('Alpha & Garden Summary');
    expect(body).not.toContain('Beta Summary');
    expect(body).toContain('Members: 0 [Available]');
    expect(body).toContain('Hours: N/A [Unavailable]');
    expect(body).toContain('Reliable total project hours are not available.');
    expect(body).toContain('Current dashboard snapshot');
    expect(body).toMatch(/Generated: \d{4}-\d\d-\d\dT/);
    expect(body).not.toContain('2024-01-01');
    expect(body).not.toContain('2023-02-01');
    expect(body).not.toContain('token');
    expect(body).not.toContain('secret');
    expect(screen.getByText(/No PDF is attached/)).toBeInTheDocument();
    expect(history.location.search).toContain('bmProject=alpha');
    expect(history.location.hash).toBe('#section');
  });

  it('uses the safe manual fallback for a URL that is too long', async () => {
    setup('?bmProject=alpha', [{ ...projects[0], name: 'Long project '.repeat(200) }]);
    fireEvent.click(screen.getByRole('button', { name: 'Email Summary' }));
    expect(anchorClick).not.toHaveBeenCalled();
    expect(screen.getByText(/too large for an email link/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open email composer' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Copy summary' }));
    await screen.findByText('Summary copied. Paste it into your email.');
    expect(navigator.clipboard.writeText).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Download PDF for manual attachment' }));
    await screen.findByText('PDF download started. Attach it manually in your email.');
    const options = exportProjectSummaries.mock.calls[0][0];
    expect(options.summaries).toHaveLength(1);
    expect(options.includeAvailability).toBe(true);
    expect(options.reportContext).toContain('Current dashboard snapshot');
  });

  it('prepares and shares a PDF only after a separate user action', async () => {
    const { canShare, share } = nativeApis();
    setup('?bmProject=alpha');
    fireEvent.click(screen.getByRole('button', { name: 'Email Summary' }));
    const button = await screen.findByRole('button', { name: 'Share PDF' });
    expect(share).not.toHaveBeenCalled();
    expect(canShare).toHaveBeenCalledOnce();
    const pdfInput = createProjectSummariesPdf.mock.calls[0][0];
    expect(pdfInput.summaries).toHaveLength(1);
    expect(pdfInput.summaries[0]).toHaveAttribute('data-project-id', 'alpha');
    expect(pdfInput.reportContext).toContain('Current dashboard snapshot');
    fireEvent.click(button);
    await screen.findByText('The share sheet closed. Check your selected app to finish sending.');
    const payload = share.mock.calls[0][0];
    expect(payload.files).toHaveLength(1);
    expect(payload.files[0]).toBeInstanceOf(File);
    expect(payload.files[0].type).toBe('application/pdf');
    expect(payload.text).toContain('Alpha & Garden Summary');
    expect(payload.text).not.toContain('Beta Summary');
    expect(anchorClick).not.toHaveBeenCalled();
  });

  it('uses the composer when native file sharing is unsupported', async () => {
    const { share } = nativeApis({ canShare: vi.fn(() => false) });
    setup('?bmProject=beta');
    fireEvent.click(screen.getByRole('button', { name: 'Email Summary' }));
    await screen.findByText(/No PDF is attached/);
    expect(share).not.toHaveBeenCalled();
    expect(anchorClick).toHaveBeenCalledOnce();
    expect(screen.getByRole('link', { name: 'Open email composer' })).toBeInTheDocument();
  });

  it('shares multiple selected projects but excludes other displayed data', async () => {
    const { share } = nativeApis();
    setup('?bmProject=alpha&bmProject=beta', [
      ...projects,
      { _id: 'gamma', name: 'Gamma', members: [] },
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Email Summary' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Share PDF' }));
    await screen.findByText('The share sheet closed. Check your selected app to finish sending.');
    const payload = share.mock.calls[0][0];
    expect(payload.text).toContain('Alpha & Garden Summary');
    expect(payload.text).toContain('Beta Summary');
    expect(payload.text).not.toContain('Gamma Summary');
    expect(createProjectSummariesPdf.mock.calls[0][0].summaries).toHaveLength(2);
  });

  it('surfaces canShare API errors and falls back to the email composer', async () => {
    nativeApis({
      canShare: vi.fn(() => {
        throw new Error('share capability unavailable');
      }),
    });
    setup('?bmProject=beta');
    fireEvent.click(screen.getByRole('button', { name: 'Email Summary' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('share capability unavailable');
    expect(anchorClick).toHaveBeenCalledOnce();
    expect(screen.getByRole('link', { name: 'Open email composer' })).toBeInTheDocument();
  });

  it('handles native share cancellation without opening an email or claiming success', async () => {
    const cancel = Object.assign(new Error('canceled'), { name: 'AbortError' });
    nativeApis({ share: vi.fn().mockRejectedValue(cancel) });
    setup('?bmProject=beta');
    fireEvent.click(screen.getByRole('button', { name: 'Email Summary' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Share PDF' }));
    await screen.findByText('Sharing canceled.');
    expect(anchorClick).not.toHaveBeenCalled();
    expect(screen.queryByText(/The share sheet closed/)).not.toBeInTheDocument();
  });

  it('surfaces PDF generation failures while providing email and copy alternatives', async () => {
    nativeApis();
    createProjectSummariesPdf.mockRejectedValue(new Error('capture failed'));
    setup('?bmProject=beta');
    fireEvent.click(screen.getByRole('button', { name: 'Email Summary' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('capture failed');
    expect(anchorClick).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Copy summary' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Share PDF' })).not.toBeInTheDocument();
  });

  it('reports share API errors without sending or opening another app automatically', async () => {
    nativeApis({ share: vi.fn().mockRejectedValue(new Error('permission denied')) });
    setup('?bmProject=beta');
    fireEvent.click(screen.getByRole('button', { name: 'Email Summary' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Share PDF' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('permission denied');
    expect(anchorClick).not.toHaveBeenCalled();
    expect(screen.getByRole('link', { name: 'Open email composer' })).toBeInTheDocument();
  });

  it('exposes manual text when clipboard and composer fail', async () => {
    navigator.clipboard.writeText.mockRejectedValue(new Error('clipboard denied'));
    anchorClick.mockImplementation(() => {
      throw new Error('no email handler');
    });
    setup('?bmProject=beta');
    fireEvent.click(screen.getByRole('button', { name: 'Email Summary' }));
    expect(screen.getByRole('alert')).toHaveTextContent('no email handler');
    fireEvent.click(screen.getByRole('button', { name: 'Copy summary' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('clipboard denied'));
    fireEvent.click(screen.getByText('View summary for manual copying'));
    const copied = navigator.clipboard.writeText.mock.calls[0][0];
    expect(copied).toContain('Beta Summary');
    expect(screen.getByRole('textbox', { name: 'Summary text to copy' })).toHaveValue(
      copied.replace(/\r\n/g, '\n'),
    );
  });

  it('discards an in-flight PDF if the project selection changes', async () => {
    const { share } = nativeApis();
    let finish;
    createProjectSummariesPdf.mockReturnValue(
      new Promise(resolve => {
        finish = resolve;
      }),
    );
    const history = setup('?bmProject=alpha');
    fireEvent.click(screen.getByRole('button', { name: 'Email Summary' }));
    act(() => history.push('/bmdashboard?bmProject=beta'));
    await act(async () => {
      finish({ blob: new Blob(['pdf'], { type: 'application/pdf' }), filename: 'summary.pdf' });
    });
    expect(screen.queryByRole('button', { name: 'Share PDF' })).not.toBeInTheDocument();
    expect(share).not.toHaveBeenCalled();
    expect(anchorClick).not.toHaveBeenCalled();
  });

  it('removes a prepared PDF when the selected project changes', async () => {
    const { share } = nativeApis();
    const history = setup('?bmProject=alpha');
    fireEvent.click(screen.getByRole('button', { name: 'Email Summary' }));
    await screen.findByRole('button', { name: 'Share PDF' });
    act(() => history.push('/bmdashboard?bmProject=beta'));
    expect(screen.queryByRole('button', { name: 'Share PDF' })).not.toBeInTheDocument();
    expect(share).not.toHaveBeenCalled();
    expect(anchorClick).not.toHaveBeenCalled();
  });

  it('does not open the composer or share a PDF if card data changes during preparation', async () => {
    const { share } = nativeApis({ canShare: vi.fn(() => false) });
    let finish;
    createProjectSummariesPdf.mockReturnValue(
      new Promise(resolve => {
        finish = resolve;
      }),
    );
    setup('?bmProject=alpha');
    fireEvent.click(screen.getByRole('button', { name: 'Email Summary' }));
    screen
      .getByRole('article', { name: 'Hours' })
      .setAttribute('data-kpi-reason', 'New information');
    await act(async () => {
      finish({ blob: new Blob(['pdf'], { type: 'application/pdf' }), filename: 'summary.pdf' });
    });
    expect(screen.getByRole('alert')).toHaveTextContent('summary changed');
    expect(share).not.toHaveBeenCalled();
    expect(anchorClick).not.toHaveBeenCalled();
  });
});
