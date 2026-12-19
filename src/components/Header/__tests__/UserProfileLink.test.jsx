import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import UserProfileLink from '../UserProfileLink';

describe('UserProfileLink', () => {
  it('renders a profile link with the provided profile picture and className', () => {
    render(
      <MemoryRouter>
        <UserProfileLink
          profileRoute="/communityportal/profile"
          displayUserId="user-42"
          profilePic="https://example.com/avatar.png"
          className="custom-link"
        />
      </MemoryRouter>,
    );

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/communityportal/profile/user-42');
    expect(link).toHaveClass('custom-link');

    const img = screen.getByAltText('User profile');
    expect(img).toHaveAttribute('src', 'https://example.com/avatar.png');
  });

  it('falls back to the default header avatar when profilePic is empty', () => {
    render(
      <MemoryRouter>
        <UserProfileLink profileRoute="/profile" displayUserId={7} profilePic="" />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link')).toHaveAttribute('href', '/profile/7');
    expect(screen.getByAltText('User profile')).toHaveAttribute('src', '/pfp-default-header.png');
  });
});
