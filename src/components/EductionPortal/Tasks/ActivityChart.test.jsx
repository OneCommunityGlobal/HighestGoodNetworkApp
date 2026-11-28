import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import ActivityChart from './ActivityChart';

describe('ActivityChart', () => {
  it('uses the correctly named public JPEG asset', () => {
    render(<ActivityChart />);

    expect(screen.getByRole('img', { name: 'Activity chart' })).toHaveAttribute(
      'src',
      `${import.meta.env.BASE_URL}upload_chart.jpg`,
    );
  });

  it('shows an inline chart fallback when the public asset cannot load', () => {
    render(<ActivityChart />);

    fireEvent.error(screen.getByRole('img', { name: 'Activity chart' }));

    expect(screen.queryByRole('img', { name: 'Activity chart' })).not.toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Activity chart unavailable' })).toBeInTheDocument();
    expect(screen.getByText('Activity chart is temporarily unavailable.')).toBeInTheDocument();
  });
});
