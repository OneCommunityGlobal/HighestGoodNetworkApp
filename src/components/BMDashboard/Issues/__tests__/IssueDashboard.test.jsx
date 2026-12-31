import { render, screen, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { toast } from 'react-toastify';
import { jsPDF } from 'jspdf';
import IssueDashboard from '../IssueDashboard';
import {
  copyIssue,
  deleteIssue,
  fetchAllIssues,
  renameIssue,
} from '../../../../actions/bmdashboard/issueActions';

// IssueHeader needs auth, projects and a router; it has its own concerns, so it is stubbed here.
vi.mock('../IssueHeader', () => ({ default: () => <div data-testid="issue-header" /> }));

vi.mock('../../../../actions/bmdashboard/issueActions', () => ({
  fetchAllIssues: vi.fn(() => ({ type: 'FETCH_ALL_ISSUES' })),
  renameIssue: vi.fn((id, name) => ({ type: 'RENAME_ISSUE', id, name })),
  copyIssue: vi.fn(id => ({ type: 'COPY_ISSUE', id })),
  deleteIssue: vi.fn(id => ({ type: 'DELETE_ISSUE', id })),
}));

vi.mock('react-toastify', () => ({ toast: { info: vi.fn(), success: vi.fn() } }));

vi.mock('jspdf', () => ({ jsPDF: vi.fn() }));

const NOW = new Date('2026-06-15T12:00:00Z');
const ago = ms => new Date(NOW.getTime() - ms).toISOString();
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const mockStore = configureMockStore([]);

const makeIssue = (id, overrides = {}) => ({
  _id: id,
  name: `Issue ${id}`,
  openDate: ago(2 * DAY),
  category: 'Safety',
  assignedTo: { firstName: 'Ada', lastName: 'Lovelace' },
  totalCost: 120,
  ...overrides,
});

const renderDashboard = ({ issues, darkMode = false } = {}) => {
  const state = { theme: { darkMode } };
  if (issues !== undefined) state.bmIssues = issues;
  const store = mockStore(state);
  const view = render(
    <Provider store={store}>
      <IssueDashboard />
    </Provider>,
  );
  return { store, ...view };
};

const bodyRows = () => within(screen.getAllByRole('rowgroup')[1]).getAllByRole('row');
const openActions = rowIndex =>
  fireEvent.click(screen.getAllByRole('button', { name: 'Actions menu' })[rowIndex]);
const openExport = () => fireEvent.click(screen.getByRole('button', { name: /Export/ }));

let pdfDoc;
let clickedLinks;
let blobs;

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);

  pdfDoc = {
    // 5pt per character, so long text has to be truncated to fit its column
    getTextWidth: vi.fn(text => String(text).length * 5),
    setFontSize: vi.fn(),
    text: vi.fn(),
    addPage: vi.fn(),
    save: vi.fn(),
    internal: { pageSize: { getHeight: () => 842 } },
  };
  jsPDF.mockImplementation(function MockJsPDF() {
    return pdfDoc;
  });

  blobs = [];
  vi.stubGlobal(
    'Blob',
    class FakeBlob {
      constructor(parts, options) {
        this.parts = parts;
        this.type = options?.type;
        blobs.push(this);
      }
    },
  );
  URL.createObjectURL = vi.fn(() => 'blob:issues');
  URL.revokeObjectURL = vi.fn();

  clickedLinks = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function recordClick() {
    clickedLinks.push({ href: this.href, download: this.download });
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('IssueDashboard', () => {
  describe('table', () => {
    it('fetches issues on mount and renders the header and title', () => {
      const { store } = renderDashboard({ issues: [makeIssue('1')] });

      expect(fetchAllIssues).toHaveBeenCalledTimes(1);
      expect(store.getActions()).toContainEqual({ type: 'FETCH_ALL_ISSUES' });
      expect(screen.getByTestId('issue-header')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Issue Dashboard' })).toBeInTheDocument();
    });

    it('shows name, open since, category, person and cost for each issue', () => {
      renderDashboard({
        issues: [
          makeIssue('1', { category: ['Safety', 'Electrical'], totalCost: 250 }),
          makeIssue('2', {
            openDate: undefined,
            category: undefined,
            assignedTo: null,
            totalCost: null,
          }),
          makeIssue('3', { category: 'Plumbing', totalCost: 0 }),
        ],
      });

      const [first, second, third] = bodyRows().map(row =>
        within(row)
          .getAllByRole('cell')
          .slice(0, 5)
          .map(cell => cell.textContent),
      );
      expect(first).toEqual(['Issue 1', '2d', 'Safety, Electrical', 'Ada Lovelace', '$250']);
      expect(second).toEqual(['Issue 2', '-', '-', 'Unassigned', 'N/A']);
      // A real zero cost is still shown as a cost, not N/A
      expect(third).toEqual(['Issue 3', '2d', 'Plumbing', 'Ada Lovelace', '$0']);
    });

    it.each([
      ['seconds', 30 * SECOND, '30s'],
      ['minutes', 5 * MINUTE, '5m'],
      ['hours', 3 * HOUR, '3h'],
      ['days', 2 * DAY, '2d'],
      ['weeks', 15 * DAY, '2w'],
      ['months', 60 * DAY, '2mo'],
    ])('shows how long an issue has been open in %s', (_unit, age, expected) => {
      renderDashboard({ issues: [makeIssue('1', { openDate: ago(age) })] });

      expect(within(bodyRows()[0]).getAllByRole('cell')[1]).toHaveTextContent(expected);
    });

    it('documents: an issue open 28-29 days shows "0mo" (weeks round to 4, months to 0)', () => {
      renderDashboard({ issues: [makeIssue('1', { openDate: ago(28 * DAY) })] });

      expect(within(bodyRows()[0]).getAllByRole('cell')[1]).toHaveTextContent('0mo');
    });

    it('documents: the table shows "undefined" when the assignee has no last name', () => {
      renderDashboard({ issues: [makeIssue('1', { assignedTo: { firstName: 'Ada' } })] });

      expect(within(bodyRows()[0]).getAllByRole('cell')[3]).toHaveTextContent('Ada undefined');
    });

    it('shows an empty message when there are no issues, also when bmIssues is missing', () => {
      renderDashboard();

      expect(screen.getByText('No issues found. Create one to get started.')).toHaveClass(
        'text-muted',
      );
      expect(screen.getByText('Showing 0 of 0 issues')).toBeInTheDocument();
    });

    it('shows the empty message in light text in dark mode', () => {
      renderDashboard({ issues: [], darkMode: true });

      expect(screen.getByText('No issues found. Create one to get started.')).toHaveClass(
        'text-light',
      );
    });
  });

  describe('pagination', () => {
    const sevenIssues = Array.from({ length: 7 }, (_, i) => makeIssue(String(i + 1)));

    it('shows 5 issues per page and moves between pages without going past the ends', () => {
      renderDashboard({ issues: sevenIssues });
      const previous = screen.getByRole('button', { name: 'Previous' });
      const next = screen.getByRole('button', { name: 'Next' });

      expect(screen.getByText('Showing 5 of 7 issues')).toBeInTheDocument();
      expect(bodyRows()[0]).toHaveTextContent('Issue 1');
      expect(previous.parentElement).toHaveClass('disabled'); // eslint-disable-line testing-library/no-node-access

      fireEvent.click(previous);
      expect(bodyRows()[0]).toHaveTextContent('Issue 1');

      fireEvent.click(next);
      expect(screen.getByText('Showing 2 of 7 issues')).toBeInTheDocument();
      expect(bodyRows().map(row => row.cells[0].textContent)).toEqual(['Issue 6', 'Issue 7']);
      expect(next.parentElement).toHaveClass('disabled'); // eslint-disable-line testing-library/no-node-access

      fireEvent.click(next);
      expect(screen.getByText('Showing 2 of 7 issues')).toBeInTheDocument();

      fireEvent.click(previous);
      expect(screen.getByText('Showing 5 of 7 issues')).toBeInTheDocument();
    });

    it('documents: with no issues, Next moves to page 0 because totalPages is 0', () => {
      renderDashboard({ issues: [] });
      const previous = screen.getByRole('button', { name: 'Previous' });

      expect(previous.parentElement).toHaveClass('disabled'); // eslint-disable-line testing-library/no-node-access
      fireEvent.click(screen.getByRole('button', { name: 'Next' }));
      // Page 0 is not page 1, so Previous is no longer marked disabled
      expect(previous.parentElement).not.toHaveClass('disabled'); // eslint-disable-line testing-library/no-node-access
    });
  });

  describe('row actions', () => {
    it('toggles the actions menu and marks the menu on the last row', () => {
      renderDashboard({ issues: [makeIssue('1'), makeIssue('2')] });

      openActions(0);
      const firstMenu = screen.getByRole('button', { name: 'Rename' }).parentElement; // eslint-disable-line testing-library/no-node-access
      expect(firstMenu).toHaveClass('issue-dashboard-dropdown-menu', 'show');
      expect(firstMenu.className).not.toContain('last-row-menu');

      openActions(0);
      expect(screen.queryByRole('button', { name: 'Rename' })).not.toBeInTheDocument();

      openActions(1);
      const lastMenu = screen.getByRole('button', { name: 'Rename' }).parentElement; // eslint-disable-line testing-library/no-node-access
      expect(lastMenu.className).toContain('last-row-menu');
    });

    it('renames an issue with the trimmed name and ignores a blank name', () => {
      const { store } = renderDashboard({ issues: [makeIssue('1')] });

      openActions(0);
      fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
      expect(screen.getByRole('heading', { name: 'Rename Issue' })).toBeInTheDocument();
      const input = screen.getByRole('textbox');
      expect(input).toHaveValue('Issue 1');

      fireEvent.change(input, { target: { value: '   ' } });
      fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
      expect(renameIssue).not.toHaveBeenCalled();
      expect(screen.getByRole('heading', { name: 'Rename Issue' })).toBeInTheDocument();

      fireEvent.change(input, { target: { value: '  Leaking roof  ' } });
      fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
      expect(renameIssue).toHaveBeenCalledWith('1', 'Leaking roof');
      expect(store.getActions()).toContainEqual({
        type: 'RENAME_ISSUE',
        id: '1',
        name: 'Leaking roof',
      });
      expect(screen.queryByRole('heading', { name: 'Rename Issue' })).not.toBeInTheDocument();
    });

    it('closes the rename dialog on Cancel without renaming', () => {
      renderDashboard({ issues: [makeIssue('1')] });

      openActions(0);
      fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      expect(screen.queryByRole('heading', { name: 'Rename Issue' })).not.toBeInTheDocument();
      expect(renameIssue).not.toHaveBeenCalled();
    });

    it.each([
      ['Copy', 'Confirm Copy', 'copy', copyIssue, 'COPY_ISSUE'],
      ['Delete', 'Confirm Delete', 'delete', deleteIssue, 'DELETE_ISSUE'],
    ])(
      '%s asks for confirmation, then dispatches for that issue',
      (action, title, verb, creator, type) => {
        const { store } = renderDashboard({ issues: [makeIssue('1'), makeIssue('2')] });

        openActions(1);
        fireEvent.click(screen.getByRole('button', { name: action }));
        expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
        expect(
          screen.getByText(`Are you sure you want to ${verb}`, { exact: false }),
        ).toHaveTextContent(`Are you sure you want to ${verb} Issue 2?`);

        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        expect(screen.queryByRole('heading', { name: title })).not.toBeInTheDocument();
        expect(creator).not.toHaveBeenCalled();

        openActions(1);
        fireEvent.click(screen.getByRole('button', { name: action }));
        fireEvent.click(screen.getByRole('button', { name: action }));

        expect(creator).toHaveBeenCalledWith('2');
        expect(store.getActions()).toContainEqual({ type, id: '2' });
        expect(screen.queryByRole('heading', { name: title })).not.toBeInTheDocument();
      },
    );
  });

  describe('export', () => {
    const exportIssues = [
      makeIssue('1', {
        name: 'Pipe "A", burst',
        status: 'open',
        priority: 'High',
        createdDate: '2026-06-01T00:00:00Z',
        updatedDate: '2026-06-02T00:00:00Z',
      }),
      {
        _id: '2',
        issueName: 'Alt name',
        state: 'closed',
        severity: 'Low',
        assignedTo: { lastName: 'Only' },
        createdAt: 'not a date',
        updatedAt: '2026-06-03T00:00:00Z',
      },
      {
        _id: '3',
        issueStatus: 'pending',
        issuePriority: 'Medium',
        assignedToName: 'Grace Hopper',
        openDate: '2026-05-01T00:00:00Z',
        lastUpdated: '2026-06-04T00:00:00Z',
      },
      { _id: '4', assignee: 'Linus', dateCreated: '2026-04-01T00:00:00Z' },
      { _id: '5', assignedTo: {} },
      { _id: '6' },
    ];
    const date = value => new Date(value).toLocaleDateString();

    it('exports every issue as CSV with escaped values and field fallbacks', () => {
      renderDashboard({ issues: exportIssues });

      openExport();
      fireEvent.click(screen.getByRole('menuitem', { name: 'Export as CSV' }));

      expect(blobs).toHaveLength(1);
      expect(blobs[0].type).toBe('text/csv;charset=utf-8;');
      expect(blobs[0].parts[0].split('\n')).toEqual([
        '"Issue Name","Status","Priority","Assigned User","Created Date","Last Updated"',
        `"Pipe ""A"", burst","open","High","Ada Lovelace","${date('2026-06-01T00:00:00Z')}","${date(
          '2026-06-02T00:00:00Z',
        )}"`,
        `"Alt name","closed","Low","Only","not a date","${date('2026-06-03T00:00:00Z')}"`,
        `"-","pending","Medium","Grace Hopper","${date('2026-05-01T00:00:00Z')}","${date(
          '2026-06-04T00:00:00Z',
        )}"`,
        `"-","-","-","Linus","${date('2026-04-01T00:00:00Z')}","-"`,
        '"-","-","-","-","-","-"',
        '"-","-","-","Unassigned","-","-"',
      ]);
      expect(clickedLinks).toEqual([
        { href: 'blob:issues', download: 'issues-export-2026-06-15.csv' },
      ]);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:issues');
      expect(toast.success).toHaveBeenCalledWith('Issue export generated (CSV).');
    });

    it('exports a PDF with headers, truncated long values and the dated file name', () => {
      renderDashboard({
        issues: [makeIssue('1', { name: 'A very long issue name that will not fit its column' })],
      });

      openExport();
      fireEvent.click(screen.getByRole('menuitem', { name: 'Export as PDF' }));

      expect(jsPDF).toHaveBeenCalledWith({ orientation: 'portrait', unit: 'pt', format: 'a4' });
      expect(pdfDoc.text).toHaveBeenCalledWith('Issue Export', 40, 30);
      expect(pdfDoc.text).toHaveBeenCalledWith('Issue Name', 40, 50);
      expect(pdfDoc.text).toHaveBeenCalledWith('Last Updated', 530, 50);
      const nameCell = pdfDoc.text.mock.calls.find(([, x, y]) => x === 40 && y === 68)[0];
      expect(nameCell.endsWith('…')).toBe(true);
      expect(nameCell.length * 5).toBeLessThanOrEqual(156);
      expect(pdfDoc.text).toHaveBeenCalledWith('Ada Lovelace', 340, 68);
      expect(pdfDoc.addPage).not.toHaveBeenCalled();
      expect(pdfDoc.save).toHaveBeenCalledWith('issues-export-2026-06-15.pdf');
      expect(toast.success).toHaveBeenCalledWith('Issue export generated (PDF).');
    });

    it('starts a new PDF page when the rows reach the bottom margin', () => {
      pdfDoc.internal.pageSize.getHeight = () => 100;
      renderDashboard({ issues: [makeIssue('1'), makeIssue('2')] });

      openExport();
      fireEvent.click(screen.getByRole('menuitem', { name: 'Export as PDF' }));

      expect(pdfDoc.addPage).toHaveBeenCalledTimes(2);
      expect(pdfDoc.text).toHaveBeenCalledWith('Issue 1', 40, 50);
    });

    it('shortens text to just an ellipsis when nothing fits the column', () => {
      pdfDoc.getTextWidth.mockReturnValue(1000);
      renderDashboard({ issues: [makeIssue('1')] });

      openExport();
      fireEvent.click(screen.getByRole('menuitem', { name: 'Export as PDF' }));

      expect(pdfDoc.text).toHaveBeenCalledWith('…', 40, 50);
      expect(pdfDoc.save).toHaveBeenCalled();
    });

    it.each(['Export as CSV', 'Export as PDF'])(
      '%s with no issues shows a message and creates no file',
      item => {
        renderDashboard({ issues: [] });

        openExport();
        fireEvent.click(screen.getByRole('menuitem', { name: item }));

        expect(toast.info).toHaveBeenCalledWith('No issues available to export.');
        expect(blobs).toHaveLength(0);
        expect(jsPDF).not.toHaveBeenCalled();
        expect(toast.success).not.toHaveBeenCalled();
      },
    );
  });

  // CSS-module class names are not generated in unit tests, so only the global theme classes are checked.
  /* eslint-disable testing-library/no-node-access, testing-library/no-container */
  describe('dark mode', () => {
    it('uses the dark classes for the page, table, menu, export menu and dialogs', () => {
      const { container } = renderDashboard({ issues: [makeIssue('1')], darkMode: true });

      expect(container.firstChild).toHaveClass('bg-oxford-blue', 'text-light');
      expect(screen.getByRole('table')).toHaveClass('table-dark');
      expect(screen.getByRole('button', { name: 'Previous' })).toHaveClass('bg-dark');
      expect(screen.getByText('Issue 1')).toHaveClass('text-light');

      openExport();
      expect(screen.getByRole('menuitem', { name: 'Export as CSV' })).toBeInTheDocument();

      openActions(0);
      expect(screen.getByRole('button', { name: 'Delete' })).toHaveClass('text-danger');

      ['Rename', 'Copy', 'Delete'].forEach(action => {
        fireEvent.click(screen.getByRole('button', { name: action }));
        expect(screen.getByRole('heading', { level: 5 }).closest('.modal-content')).toHaveClass(
          'bg-oxford-blue',
          'text-light',
        );
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
        openActions(0);
      });
    });

    it('uses the light classes by default', () => {
      const { container } = renderDashboard({ issues: [makeIssue('1')] });

      expect(container.firstChild).toHaveClass('bg-light', 'text-dark');
      expect(screen.getByRole('table')).not.toHaveClass('table-dark');
      expect(screen.getByText('Issue 1')).toHaveClass('text-dark');
      openActions(0);
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
      expect(
        screen.getByRole('heading', { name: 'Confirm Delete' }).closest('.modal-content'),
      ).toHaveClass('bg-white');
    });
  });
  /* eslint-enable testing-library/no-node-access, testing-library/no-container */
});
