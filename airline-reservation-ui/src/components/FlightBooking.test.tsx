import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { api } from '../api';
import { FlightBooking } from './FlightBooking';

const reservationId = '3f2b8c1e-5d47-4a9b-8e60-1c2d3e4f5a6b';

describe('FlightBooking', () => {
  it('shows the full reservation ID at the payment step', async () => {
    const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
    vi.spyOn(api, 'getSeatMap').mockResolvedValue({
      flightId: 'flight-1',
      flightNumber: 'AA100',
      origin: 'JFK',
      destination: 'LAX',
      departureTime: '2027-01-10T09:00:00.000Z',
      seats: [{ seatNumber: '12A', status: 'AVAILABLE', cabinClass: 'ECONOMY', price: 249 }],
      totalSeats: 1,
      availableSeats: 1,
      heldSeats: 0,
      occupiedSeats: 0,
    });
    vi.spyOn(api, 'holdSeats').mockResolvedValue({
      holdId: 'hold-1',
      flightId: 'flight-1',
      seatNumbers: ['12A'],
      expiresAt,
    });
    vi.spyOn(api, 'createReservation').mockResolvedValue({
      reservationId,
      status: 'PENDING',
      totalPriceAmount: 24900,
      totalPriceCurrency: 'USD',
      holdExpiresAt: expiresAt,
    });
    const user = userEvent.setup();
    render(<FlightBooking flightId="flight-1" />);

    await user.click(await screen.findByTitle(/^12A/));
    await user.click(screen.getByRole('button', { name: 'Hold 1 seat' }));
    await user.type(await screen.findByPlaceholderText('First name'), 'Ann');
    await user.type(screen.getByPlaceholderText('Last name'), 'Lee');
    await user.type(screen.getByPlaceholderText('Email'), 'ann@example.com');
    await user.click(screen.getByRole('button', { name: 'Reserve' }));

    expect(await screen.findByRole('heading', { name: 'Payment' })).toBeInTheDocument();
    expect(screen.getByText(reservationId)).toBeInTheDocument();
  });
});
