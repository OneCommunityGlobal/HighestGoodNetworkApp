import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { describe, expect, it } from 'vitest';
import EventParticipationHeader from '../EventParticipationHeader';
import styles from '../Participation.module.css';

function renderHeader({ darkMode = false, auth = {} } = {}) {
  const store = configureStore({
    reducer: { theme: () => ({ darkMode }), auth: () => auth },
  });

  render(
    <Provider store={store}>
      <EventParticipationHeader />
    </Provider>,
  );
}

describe('EventParticipationHeader', () => {
  it('displays the report title, introduction, and four overview metrics', () => {
    renderHeader();
    const header = within(screen.getByRole('banner'));

    expect(
      header.getByRole('heading', { name: 'Event Participation Analytics', level: 1 }),
    ).toBeVisible();
    expect(
      header.getByText('Central hub for accessing event participation data and analytics'),
    ).toBeVisible();

    const metrics = [
      ['Total Events', '24'],
      ['Avg Attendance', '35'],
      ['Top Event Type', 'Yoga Class'],
      ['Total Participants', '840'],
    ];

    for (const [label, value] of metrics) {
      expect(header.getByText(label, { selector: `.${styles.metricLabel}` })).toBeVisible();
      expect(header.getByText(value, { selector: `.${styles.metricValue}` })).toBeVisible();
    }
  });

  it('links to the three Participation reports from the navigation landmark', () => {
    renderHeader();
    const navigation = within(screen.getByRole('navigation'));
    const reports = [
      ['Virtual vs. In-Person', 'virtual-vs-inperson'],
      ['Event Value Estimates', 'event-value'],
      ['Participation Trends', 'trends'],
    ];

    for (const [name, path] of reports) {
      expect(navigation.getByRole('link', { name })).toHaveAttribute(
        'href',
        `/communityportal/reports/participation/${path}`,
      );
    }
  });

  it.each([false, true])('uses the expected header styles with dark mode set to %s', darkMode => {
    renderHeader({ darkMode });
    const banner = screen.getByRole('banner');
    const heading = within(banner).getByRole('heading', { level: 1 });

    expect(banner).toHaveClass(styles.participationHeader);
    expect(heading).toHaveClass(styles.mainTitle);
    if (darkMode) {
      expect(banner).toHaveClass(styles.participationHeaderDark);
      expect(heading).toHaveClass(styles.mainTitleDark);
    } else {
      expect(banner).not.toHaveClass(styles.participationHeaderDark);
      expect(heading).not.toHaveClass(styles.mainTitleDark);
    }
  });
});

describe('EventParticipationHeader - profile picture', () => {
  it("shows the user's photo with an accessible name", () => {
    renderHeader({ auth: { firstName: 'Gayatri', profilePic: 'https://example.com/me.png' } });
    const avatar = screen.getByRole('img', { name: "Gayatri's profile picture" });
    expect(avatar).toHaveAttribute('src', 'https://example.com/me.png');
  });

  it('falls back to the default avatar when there is no photo', () => {
    renderHeader();
    const avatar = screen.getByRole('img', { name: 'Profile picture' });
    expect(avatar).toHaveAttribute('src', '/pfp-default-header.png');
  });

  it('falls back to the default avatar when the photo fails to load', () => {
    renderHeader({ auth: { firstName: 'Gayatri', profilePic: 'https://example.com/broken.png' } });
    const avatar = screen.getByRole('img', { name: "Gayatri's profile picture" });
    fireEvent.error(avatar);
    expect(avatar).toHaveAttribute('src', '/pfp-default-header.png');
  });
});
