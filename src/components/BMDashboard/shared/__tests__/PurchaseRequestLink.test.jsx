import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PurchaseRequestLink from '../PurchaseRequestLink';

describe('PurchaseRequestLink', () => {
  it('shows a visible "Purchase Request" link to the given form', () => {
    render(
      <MemoryRouter>
        <PurchaseRequestLink to="/bmdashboard/tools/purchase" />
      </MemoryRouter>,
    );
    const link = screen.getByRole('link', { name: /purchase request/i });
    expect(link).toHaveAttribute('href', '/bmdashboard/tools/purchase');
  });

  it('accepts a custom label', () => {
    render(
      <MemoryRouter>
        <PurchaseRequestLink to="/bmdashboard/materials/purchase" label="Request Materials" />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: /request materials/i })).toHaveAttribute(
      'href',
      '/bmdashboard/materials/purchase',
    );
  });
});
