import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import AssignAtoms from '../AssignAtoms';

vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: selector => selector({ auth: { user: {} }, theme: { darkMode: true } }),
}));
vi.mock('~/actions/educationPortal/atomActions', () => ({ showModal: vi.fn() }));
vi.mock('../../AssignAtomModal', () => ({ default: () => null }));
vi.mock('../../StudentDashboard/NavigationBar', () => ({ default: () => null }));

describe('AssignAtoms dark mode', () => {
  it('applies the dark class to the page background when dark mode is on', () => {
    const { container } = render(<AssignAtoms />);

    // eslint-disable-next-line testing-library/no-node-access
    expect(container.firstChild.className).toMatch(/dark/);
    expect(screen.getByRole('heading', { name: 'Assign Atoms' })).toBeInTheDocument();
  });
});
