import { render } from '@testing-library/react';
import { toast } from 'react-toastify';
import toastMissingNeeds from '../missingNeedsToast';

vi.mock('react-toastify', () => ({ toast: { error: vi.fn() } }));

// Text of the last red message
const shownText = () => render(toast.error.mock.calls.at(-1)[0]).container.textContent;

describe('toastMissingNeeds', () => {
  beforeEach(() => toast.error.mockClear());

  it('asks for one permission when one is missing', () => {
    toastMissingNeeds([{ key: 'postRole', missing: ['putRole'], any: false }]);
    expect(shownText()).toContain('Please add the missing permission and try again.');
  });

  it('asks for permissions when one line is missing two', () => {
    toastMissingNeeds([
      {
        key: 'issueBlueSquare',
        missing: ['issueTrackingWarnings', 'addInfringements'],
        any: false,
      },
    ]);
    expect(shownText()).toContain('Please add the missing permissions and try again.');
  });

  it('asks for one permission when two lines miss the same one', () => {
    toastMissingNeeds([
      { key: 'addInfringements', missing: ['putUserProfile'], any: false },
      { key: 'editInfringements', missing: ['putUserProfile'], any: false },
    ]);
    expect(shownText()).toContain('Please add the missing permission and try again.');
  });

  it('counts a "one of" line as one permission to add', () => {
    toastMissingNeeds([
      { key: 'getJobReports', missing: ['getReports', 'getWeeklySummaries'], any: true },
    ]);
    expect(shownText()).toContain('Please add the missing permission and try again.');
  });
});
