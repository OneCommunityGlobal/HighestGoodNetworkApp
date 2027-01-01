import { render, screen } from '@testing-library/react';
import TeamLocationsTable from './TeamLocationsTable';

describe('TeamLocationsTable', () => {
  it('preserves individual contributors and supports missing last names', () => {
    const contributors = [
      {
        _id: '1',
        firstName: 'John',
        lastName: 'Smith',
        isActive: true,
        location: { country: 'United States' },
      },
      {
        _id: '2',
        firstName: 'Jane',
        lastName: 'Brown',
        isActive: true,
        location: { country: 'United States' },
      },
      {
        _id: '3',
        firstName: 'Alex',
        isActive: false,
        location: { country: 'Japan' },
      },
    ];

    render(
      <TeamLocationsTable
        visible
        filteredMapMarkers={contributors}
        setCurrentUser={vi.fn()}
        darkMode={false}
      />,
    );

    expect(screen.getByText('John S.')).toBeInTheDocument();
    expect(screen.getByText('Jane B.')).toBeInTheDocument();
    expect(screen.getByText('Alex')).toBeInTheDocument();
    expect(screen.getAllByText('United States')).toHaveLength(2);
    expect(screen.getByText('Japan')).toBeInTheDocument();
  });
});
