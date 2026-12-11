import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import axios from 'axios';
import { toast } from 'react-toastify';
import { ENDPOINTS } from '~/utils/URL';
import PromotionEligibility from '../PromotionEligibility';
import styles from '../PromotionEligibility.module.css';

vi.mock('axios');
vi.mock('react-toastify', () => ({
  toast: {
    info: vi.fn(),
    success: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

const createTestStore = ({
  darkMode = false,
  user = { userid: 'admin-1', role: 'Administrator' },
} = {}) =>
  configureStore({
    reducer: {
      theme: () => ({ darkMode }),
      auth: () => ({ user }),
    },
  });

const DEFAULT_GROUPS_RESPONSE = {
  groups: [
    { key: 'all', label: 'All Members' },
    { key: '95xx', label: '95XXPRT Members' },
    { key: '97xx', label: '97XXPRT Members' },
  ],
  warnings: [],
};

const INITIAL_ELIGIBILITY = [
  {
    reviewerId: 'rev-1',
    reviewerName: 'Alice Eligible',
    pledgedHours: 10,
    requiredPRs: 5,
    totalReviews: 12,
    remainingWeeks: 0,
    isNewMember: true,
    weeklyRequirementsMet: true,
  },
  {
    reviewerId: 'rev-2',
    reviewerName: 'Bob Ineligible',
    pledgedHours: 8,
    requiredPRs: 4,
    totalReviews: 3,
    remainingWeeks: 2,
    isNewMember: true,
    weeklyRequirementsMet: false,
  },
  {
    reviewerId: 'rev-3',
    reviewerName: 'Cara Existing',
    pledgedHours: 12,
    requiredPRs: 6,
    totalReviews: 15,
    remainingWeeks: 0,
    isNewMember: false,
    weeklyRequirementsMet: true,
  },
];

describe('PromotionEligibility', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.post.mockImplementation((url, payload) => {
      if (url === ENDPOINTS.REVIEWER_GROUPS) {
        return Promise.resolve({ data: DEFAULT_GROUPS_RESPONSE });
      }
      if (url === ENDPOINTS.PROMOTION_ELIGIBILITY) {
        if (payload?.groupKey === '95xx') {
          return Promise.resolve({
            data: [
              {
                reviewerId: 'rev-95',
                reviewerName: 'Nadia NinetyFive',
                pledgedHours: 10,
                requiredPRs: 5,
                totalReviews: 8,
                remainingWeeks: 0,
                isNewMember: true,
                weeklyRequirementsMet: true,
              },
            ],
          });
        }
        return Promise.resolve({ data: INITIAL_ELIGIBILITY });
      }
      if (url === ENDPOINTS.PROMOTE_MEMBERS) {
        return Promise.resolve({ data: { message: 'Members promoted successfully.' } });
      }
      return Promise.resolve({ data: [] });
    });
  });

  const renderComponent = (options = {}) => {
    const store = createTestStore(options);
    return render(
      <Provider store={store}>
        <PromotionEligibility currentUser={options.currentUser} />
      </Provider>,
    );
  };

  it('loads reviewer groups and eligibility with Redux requestor, and switches member groups cleanly', async () => {
    renderComponent();

    expect(await screen.findByText('Alice Eligible')).toBeInTheDocument();
    expect(screen.getByText('Bob Ineligible')).toBeInTheDocument();
    expect(screen.queryByText('Cara Existing')).not.toBeInTheDocument();

    expect(axios.post).toHaveBeenCalledWith(ENDPOINTS.REVIEWER_GROUPS, {
      requestor: { requestorId: 'admin-1', role: 'Administrator' },
    });
    expect(axios.post).toHaveBeenCalledWith(ENDPOINTS.PROMOTION_ELIGIBILITY, {
      requestor: { requestorId: 'admin-1', role: 'Administrator' },
    });

    fireEvent.change(screen.getByLabelText('Member status filter'), {
      target: { value: 'existing' },
    });

    expect(await screen.findByText('Cara Existing')).toBeInTheDocument();
    expect(screen.queryByText('Alice Eligible')).not.toBeInTheDocument();
  });

  it('implements Review for this week by refreshing live data, showing weekly summary, and filtering results', async () => {
    let callCount = 0;
    axios.post.mockImplementation(url => {
      if (url === ENDPOINTS.REVIEWER_GROUPS) {
        return Promise.resolve({ data: DEFAULT_GROUPS_RESPONSE });
      }
      if (url === ENDPOINTS.PROMOTION_ELIGIBILITY) {
        callCount += 1;
        if (callCount === 1) {
          return Promise.resolve({ data: INITIAL_ELIGIBILITY });
        }
        return Promise.resolve({
          data: [
            INITIAL_ELIGIBILITY[0],
            {
              ...INITIAL_ELIGIBILITY[1],
              totalReviews: 4,
              weeklyRequirementsMet: true,
            },
            {
              reviewerId: 'rev-4',
              reviewerName: 'Dan Missed',
              pledgedHours: 10,
              requiredPRs: 5,
              totalReviews: 1,
              remainingWeeks: 3,
              isNewMember: true,
              weeklyRequirementsMet: false,
            },
          ],
        });
      }
      return Promise.resolve({ data: [] });
    });

    renderComponent();
    expect(await screen.findByText('Alice Eligible')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Review for this week' }));

    const summaryBar = await screen.findByRole('status');
    expect(summaryBar).toHaveTextContent('Reviewed: 3');
    expect(summaryBar).toHaveTextContent('Met Weekly Req: 2');
    expect(summaryBar).toHaveTextContent('Not Met: 1');
    expect(summaryBar).toHaveTextContent('Eligible to Promote: 1');

    expect(toast.info).not.toHaveBeenCalledWith(
      expect.stringContaining('Logic not implemented yet'),
    );
    expect(toast.success).toHaveBeenCalledWith(
      'Reviewed 3 reviewer(s) for this week: 2 met weekly requirement, 1 eligible for promotion.',
    );

    expect(await screen.findByText('Dan Missed')).toBeInTheDocument();

    fireEvent.click(within(summaryBar).getByRole('button', { name: 'Not Met' }));
    expect(screen.getByText('Dan Missed')).toBeInTheDocument();
    expect(screen.queryByText('Alice Eligible')).not.toBeInTheDocument();

    fireEvent.click(within(summaryBar).getByRole('button', { name: 'Eligible to Promote' }));
    expect(screen.getByText('Alice Eligible')).toBeInTheDocument();
    expect(screen.queryByText('Dan Missed')).not.toBeInTheDocument();

    fireEvent.click(within(summaryBar).getByRole('button', { name: 'All' }));
    expect(screen.getByText('Alice Eligible')).toBeInTheDocument();
    expect(screen.getByText('Dan Missed')).toBeInTheDocument();
  });

  it('fetches group-filtered reviewers when Reviewer group filter changes', async () => {
    renderComponent();
    expect(await screen.findByText('Alice Eligible')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Reviewer group filter'), {
      target: { value: '95xx' },
    });

    await waitFor(() =>
      expect(axios.post).toHaveBeenCalledWith(ENDPOINTS.PROMOTION_ELIGIBILITY, {
        requestor: { requestorId: 'admin-1', role: 'Administrator' },
        groupKey: '95xx',
      }),
    );
    expect(await screen.findByText('Nadia NinetyFive')).toBeInTheDocument();
    expect(screen.queryByText('Alice Eligible')).not.toBeInTheDocument();
  });

  it('enforces Promote? checkbox eligibility rules, applies CSS module classes, and processes promotions', async () => {
    renderComponent({ currentUser: { requestorId: 'owner-1', role: 'Owner' } });
    expect(await screen.findByText('Alice Eligible')).toBeInTheDocument();

    const aliceCheckbox = screen.getByRole('checkbox', {
      name: 'Select Alice Eligible for promotion',
    });
    const bobCheckbox = screen.getByRole('checkbox', {
      name: 'Select Bob Ineligible for promotion',
    });

    expect(bobCheckbox).toHaveAttribute('aria-disabled', 'true');
    expect(bobCheckbox.className).toContain(styles.disabled);
    expect(aliceCheckbox).toHaveAttribute('aria-disabled', 'false');

    fireEvent.click(bobCheckbox);
    expect(bobCheckbox).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(aliceCheckbox);
    expect(aliceCheckbox).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('checkbox-indicator-rev-1').className).toContain(styles.checked);

    fireEvent.click(screen.getByRole('button', { name: 'Process Promotions' }));

    await waitFor(() =>
      expect(axios.post).toHaveBeenCalledWith(ENDPOINTS.PROMOTE_MEMBERS, {
        memberIds: ['rev-1'],
        requestor: { requestorId: 'owner-1', role: 'Owner' },
      }),
    );

    expect(toast.success).toHaveBeenCalledWith('Successfully promoted 1 reviewer(s).');
    await waitFor(() => expect(screen.queryByText('Alice Eligible')).not.toBeInTheDocument());
    expect(screen.getByText('Bob Ineligible')).toBeInTheDocument();
  });

  it('applies dark mode CSS module classes and renders error fallback when loading fails', async () => {
    renderComponent({ darkMode: true });
    expect(await screen.findByText('Alice Eligible')).toBeInTheDocument();

    const pageEl = screen.getByTestId('promotion-eligibility-page');
    const containerEl = screen.getByTestId('promotion-eligibility-container');
    expect(pageEl.className).toContain(styles.pageWrapper);
    expect(pageEl.className).toContain(styles.dark);
    expect(containerEl.className).toContain(styles.promo_table_container);
    expect(containerEl.className).toContain(styles.dark);
    expect(screen.getByLabelText('Member status filter').className).toContain(styles.dark);

    axios.post.mockImplementation(url => {
      if (url === ENDPOINTS.PROMOTION_ELIGIBILITY) {
        return Promise.reject(new Error('Network error'));
      }
      return Promise.resolve({ data: DEFAULT_GROUPS_RESPONSE });
    });

    fireEvent.change(screen.getByLabelText('Reviewer group filter'), {
      target: { value: '97xx' },
    });

    expect(await screen.findByText('Failed to load Reviewers.')).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith('Failed to load Reviewers.');
  });
});
