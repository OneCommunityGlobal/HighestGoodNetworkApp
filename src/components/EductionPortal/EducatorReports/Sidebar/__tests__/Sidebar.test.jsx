import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { MemoryRouter } from 'react-router-dom';
import Sidebar from '../Sidebar';

const { mockState } = vi.hoisted(() => ({ mockState: { current: {} } }));

vi.mock('react-redux', () => ({
  useSelector: selector => selector(mockState.current),
}));
vi.mock('../../../../Header/DarkModeButton', () => ({
  default: () => <button type="button">Dark Mode</button>,
}));

const renderAt = (path, state) => {
  mockState.current = state;
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Sidebar />
    </MemoryRouter>,
  );
};

describe('Sidebar', () => {
  it("shows the user's first name and the three menu links", () => {
    renderAt('/educator/reports', {
      theme: { darkMode: false },
      auth: { user: { firstName: 'Jae' } },
    });

    expect(screen.getByText('Jae')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Education Portal/ })).toHaveAttribute(
      'href',
      '/educationportal',
    );
    expect(screen.getByRole('link', { name: /Reports/ })).toHaveAttribute(
      'href',
      '/educator/reports',
    );
    expect(screen.getByRole('link', { name: /Groups/ })).toHaveAttribute(
      'href',
      '/educator/groups',
    );
    expect(screen.getByRole('button', { name: 'Dark Mode' })).toBeInTheDocument();
  });

  it('marks only the current page link as active', () => {
    renderAt('/educator/reports', {
      theme: { darkMode: false },
      auth: { user: { firstName: 'Jae' } },
    });

    const reports = screen.getByRole('link', { name: /Reports/ });
    const groups = screen.getByRole('link', { name: /Groups/ });
    const portal = screen.getByRole('link', { name: /Education Portal/ });
    expect(reports.className).not.toBe(groups.className);
    expect(groups.className).toBe(portal.className);
  });

  it('falls back to "Educator" when there is no user', () => {
    renderAt('/educator/groups', { theme: { darkMode: true }, auth: { user: null } });

    expect(screen.getByText('Educator')).toBeInTheDocument();
  });
});
