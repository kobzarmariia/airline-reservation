import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from './api';
import { App } from './App';

describe('App: My booking', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('links to the booking lookup page next to "Find cheap flights" and opens it in place', async () => {
    const user = userEvent.setup();
    render(<App />);

    const link = screen.getByRole('link', { name: 'My booking' });
    expect(link.previousElementSibling).toBe(
      screen.getByRole('link', { name: 'Find cheap flights' }),
    );
    expect(link).not.toHaveAttribute('target');
    await user.click(link);

    // jsdom can't load pages, so this only renders if the app handled the click.
    expect(screen.getByRole('heading', { name: 'My booking' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/my-booking');
  });

  it('goes back to the start page through the link', async () => {
    window.history.replaceState(null, '', '/my-booking');
    const user = userEvent.setup();
    render(<App />);
    expect(screen.getByRole('heading', { name: 'My booking' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: '← Back to start' }));

    expect(window.location.pathname).toBe('/');
    expect(screen.getByRole('link', { name: 'My booking' })).toBeInTheDocument();
  });

  it('goes back to the start page with the browser Back button after several lookups', async () => {
    const lookUpBooking = vi
      .spyOn(api, 'lookUpBooking')
      .mockRejectedValue(new ApiError(404, 'Not found'));
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('link', { name: 'My booking' }));
    await user.type(screen.getByLabelText('Reservation ID'), 'res-1');
    await user.type(screen.getByLabelText('Email'), 'ann@example.com');
    for (let i = 0; i < 2; i++) {
      await user.click(screen.getByRole('button', { name: 'Find booking' }));
      await screen.findByText(/No booking found/);
    }
    expect(lookUpBooking).toHaveBeenCalledTimes(2);

    window.history.back();

    expect(await screen.findByRole('link', { name: 'My booking' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/');
  });
});
