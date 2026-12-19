import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { vi } from 'vitest';
import PRPromotionsPage from '../PRPromotionsPage';
import pageStyles from '../PromotionsPage.module.css';
import modalStyles from '../DisplayBox.module.css';
import { getPromotionPending } from '../../../actions/promotionActions';

vi.mock('../../../actions/promotionActions', () => ({
  getPromotionPending: vi.fn(),
  postPromotionEligibility: vi.fn(),
}));

vi.mock('react-toastify', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

const mockStore = configureMockStore([]);

function renderPage(darkMode = false) {
  const store = mockStore({
    auth: { user: { userid: 'aaaaaaaaaaaaaaaaaaaaaaaa', role: 'Administrator' } },
    theme: { darkMode },
  });

  return render(
    <Provider store={store}>
      <PRPromotionsPage />
    </Provider>,
  );
}

describe('PRPromotionsPage dark mode support', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getPromotionPending.mockResolvedValue([
      {
        reviewerId: '637af0c0fb9bbc1e308cff01',
        prReviewer: 'Akshay Jayaram',
        teamCode: 'ABC12',
        teamLeaderName: 'Chris Martinez',
        weeklyPRs: [{ week: '2026-W31', count: 7 }],
      },
    ]);
  });

  it('renders light mode styles by default', () => {
    renderPage(false);

    const heading = screen.getByRole('heading', { name: 'Promotions Page' });
    expect(heading.className).toContain(pageStyles.heading);
    expect(heading.className).not.toContain(pageStyles.headingDark);
    expect(screen.getByRole('button', { name: 'Promote ?' })).toBeInTheDocument();
  });

  it('renders dark mode styles on the page and opens DisplayBox in dark mode', async () => {
    renderPage(true);

    const heading = screen.getByRole('heading', { name: 'Promotions Page' });
    expect(heading.className).toContain(pageStyles.headingDark);

    await userEvent.click(screen.getByRole('button', { name: 'Promote ?' }));

    expect(await screen.findByText('Akshay Jayaram')).toBeInTheDocument();
    expect(screen.getByRole('dialog').className).toContain(modalStyles.popupDark);
    expect(screen.getByRole('table').className).toContain(modalStyles.popupTableDark);

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
