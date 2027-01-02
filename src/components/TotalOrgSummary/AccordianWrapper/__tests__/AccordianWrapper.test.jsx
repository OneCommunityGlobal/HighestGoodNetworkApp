import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as reactRedux from 'react-redux';
import AccordianWrapper from '../AccordianWrapper';

vi.mock('react-redux', async importOriginal => {
  const actual = await importOriginal();
  return { ...actual, useSelector: vi.fn() };
});

beforeEach(() => {
  reactRedux.useSelector.mockReturnValue(false);
});

describe('AccordianWrapper', () => {
  it('renders the title and children, collapse arrow intact, when no onHide is given', () => {
    render(
      <AccordianWrapper title="Volunteer Status">
        <p>content</p>
      </AccordianWrapper>,
    );

    expect(screen.getByText('Volunteer Status')).toBeInTheDocument();
    expect(screen.getByText('content')).toBeInTheDocument();
    expect(screen.queryByTitle('Hide section')).not.toBeInTheDocument();
  });

  it('shows a hide button next to the title when onHide is given', () => {
    const onHide = vi.fn();
    render(
      <AccordianWrapper title="Volunteer Status" onHide={onHide}>
        <p>content</p>
      </AccordianWrapper>,
    );

    expect(screen.getByText('Volunteer Status')).toBeInTheDocument();
    expect(screen.getByTitle('Hide section')).toBeInTheDocument();
  });

  it('calls onHide without toggling the section collapsed when the hide button is clicked', () => {
    const onHide = vi.fn();
    render(
      <AccordianWrapper title="Volunteer Status" onHide={onHide}>
        <p>content</p>
      </AccordianWrapper>,
    );

    fireEvent.click(screen.getByTitle('Hide section'));

    expect(onHide).toHaveBeenCalledTimes(1);
    expect(screen.getByText('content')).toBeInTheDocument();
  });

  it('marks the hide button to be left out of Download Website Images / Save as PDF captures', () => {
    render(
      <AccordianWrapper title="Volunteer Status" onHide={vi.fn()}>
        <p>content</p>
      </AccordianWrapper>,
    );

    expect(screen.getByTitle('Hide section')).toHaveAttribute('data-pdf-hide');
  });
});
