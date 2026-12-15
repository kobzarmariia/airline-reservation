import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, type BookingDetails, type BookingStatus } from '../api';
import { formatDateTime, formatMinor } from '../format';
import { BookingLookup } from './BookingLookup';

const reservationId = '3f2b8c1e-5d47-4a9b-8e60-1c2d3e4f5a6b';
const email = 'ann@example.com';
const notFoundMessage = 'No booking found. Check the reservation ID and email.';

const confirmed: BookingDetails = {
  reservationId,
  status: 'CONFIRMED',
  paymentDeadline: null,
  totalPriceAmount: 49800,
  totalPriceCurrency: 'USD',
  flight: {
    flightNumber: 'AA100',
    origin: 'JFK',
    destination: 'LAX',
    departureTime: '2027-01-10T09:00:00.000Z',
    arrivalTime: '2027-01-10T15:30:00.000Z',
  },
  // Deliberately in neither name nor seat order.
  passengers: [
    { firstName: 'Zoe', lastName: 'Young', seatNumber: '14C', priceAmount: 29900, priceCurrency: 'USD' },
    { firstName: 'Ann', lastName: 'Lee', seatNumber: '12A', priceAmount: 19900, priceCurrency: 'USD' },
  ],
};

/** Dates can hold special spaces, which Testing Library collapses in the page. */
const dateText = (iso: string) => formatDateTime(iso).replace(/\s+/g, ' ');

const findButton = () => screen.getByRole('button', { name: 'Find booking' });
const findDetails = () => screen.findByRole('region', { name: 'Booking details' });
const queryDetails = () => screen.queryByRole('region', { name: 'Booking details' });

/** The value shown next to a label in the booking. */
function detail(details: HTMLElement, label: string) {
  return within(details).getByText(label, { selector: 'dt' }).nextElementSibling;
}

async function fillAndSubmit(user = userEvent.setup()) {
  render(<BookingLookup />);
  await user.type(screen.getByLabelText('Reservation ID'), reservationId);
  await user.type(screen.getByLabelText('Email'), email);
  await user.click(findButton());
  return user;
}

describe('BookingLookup', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('has two required text fields and a "Find booking" button', () => {
    render(<BookingLookup />);

    expect(screen.getByRole('textbox', { name: 'Reservation ID' })).toBeRequired();
    expect(screen.getByRole('textbox', { name: 'Email' })).toBeRequired();
    expect(findButton()).toBeEnabled();
  });

  it.each([
    { id: '  ', mail: '  ', shown: ['Reservation ID is required.', 'Email is required.'] },
    { id: '  ', mail: email, shown: ['Reservation ID is required.'] },
    { id: reservationId, mail: '  ', shown: ['Email is required.'] },
  ])('names the empty fields and sends nothing: $shown', async ({ id, mail, shown }) => {
    const lookUpBooking = vi.spyOn(api, 'lookUpBooking').mockResolvedValue(confirmed);
    const user = userEvent.setup();
    render(<BookingLookup />);

    await user.type(screen.getByLabelText('Reservation ID'), id);
    await user.type(screen.getByLabelText('Email'), mail);
    await user.click(findButton());

    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(shown);
    expect(lookUpBooking).not.toHaveBeenCalled();
  });

  it('looks up the trimmed values and keeps them out of the page URL', async () => {
    const lookUpBooking = vi.spyOn(api, 'lookUpBooking').mockResolvedValue(confirmed);
    const urlBefore = window.location.href;
    const user = userEvent.setup();
    render(<BookingLookup />);

    await user.type(screen.getByLabelText('Reservation ID'), `  ${reservationId} `);
    await user.type(screen.getByLabelText('Email'), ` ${email}  `);
    await user.click(findButton());
    await findDetails();

    expect(lookUpBooking).toHaveBeenCalledExactlyOnceWith(reservationId, email);
    expect(window.location.href).toBe(urlBefore);
  });

  it.each<[BookingStatus, string]>([
    ['PENDING', 'Pending'],
    ['CONFIRMED', 'Confirmed'],
    ['CANCELLED', 'Cancelled'],
    ['EXPIRED', 'Expired'],
  ])('shows the reservation ID, total price and status of a %s booking', async (status, label) => {
    vi.spyOn(api, 'lookUpBooking').mockResolvedValue({ ...confirmed, status });
    await fillAndSubmit();

    const details = await findDetails();
    expect(detail(details, 'Reservation ID')).toHaveTextContent(reservationId);
    expect(detail(details, 'Status')?.textContent).toBe(label);
    expect(detail(details, 'Total price')?.textContent).toBe(formatMinor(49800, 'USD'));
  });

  it.each([
    ['upcoming', '2999-01-10T09:00:00.000Z', '2999-01-10T15:30:00.000Z'],
    ['departed', '2020-01-10T09:00:00.000Z', '2020-01-10T15:30:00.000Z'],
  ])('shows the details of an %s flight', async (_, departureTime, arrivalTime) => {
    vi.spyOn(api, 'lookUpBooking').mockResolvedValue({
      ...confirmed,
      flight: { ...confirmed.flight, departureTime, arrivalTime },
    });
    await fillAndSubmit();

    const details = await findDetails();
    expect(detail(details, 'Flight')).toHaveTextContent('AA100');
    expect(detail(details, 'Route')).toHaveTextContent('JFK → LAX');
    expect(detail(details, 'Departure')).toHaveTextContent(dateText(departureTime));
    expect(detail(details, 'Arrival')).toHaveTextContent(dateText(arrivalTime));
  });

  it('lists the passengers in the order they were returned', async () => {
    vi.spyOn(api, 'lookUpBooking').mockResolvedValue(confirmed);
    await fillAndSubmit();

    const rows = within(await findDetails()).getAllByRole('row').slice(1);
    const cells = rows.map((row) =>
      within(row).getAllByRole('cell').map((cell) => cell.textContent),
    );
    expect(cells).toEqual([
      ['Zoe', 'Young', '14C', formatMinor(29900, 'USD')],
      ['Ann', 'Lee', '12A', formatMinor(19900, 'USD')],
    ]);
  });

  it('shows the payment deadline when there is one', async () => {
    const paymentDeadline = new Date(Date.now() + 10 * 60_000).toISOString();
    vi.spyOn(api, 'lookUpBooking').mockResolvedValue({
      ...confirmed,
      status: 'PENDING',
      paymentDeadline,
    });
    await fillAndSubmit();

    expect(
      within(await findDetails()).getByText(`Pay by ${dateText(paymentDeadline)}`),
    ).toBeInTheDocument();
  });

  it('shows no payment deadline when there is none', async () => {
    vi.spyOn(api, 'lookUpBooking').mockResolvedValue(confirmed);
    await fillAndSubmit();

    expect(within(await findDetails()).queryByText(/Pay by/)).not.toBeInTheDocument();
  });

  it('turns a Pending booking into Expired when its deadline passes', async () => {
    // Timeouts stay real: Testing Library and user-event wait on them.
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    const lookUpBooking = vi.spyOn(api, 'lookUpBooking').mockResolvedValue({
      ...confirmed,
      status: 'PENDING',
      paymentDeadline: new Date(Date.now() + 60_000).toISOString(),
    });
    await fillAndSubmit();
    const details = await findDetails();

    act(() => void vi.advanceTimersByTime(58_000));
    expect(detail(details, 'Status')).toHaveTextContent('Pending');
    expect(within(details).getByText(/Pay by/)).toBeInTheDocument();

    act(() => void vi.advanceTimersByTime(2_000));
    expect(detail(details, 'Status')).toHaveTextContent('Expired');
    expect(within(details).queryByText(/Pay by/)).not.toBeInTheDocument();
    expect(lookUpBooking).toHaveBeenCalledTimes(1);
  });

  it('shows no private data of the booking and keeps the typed email', async () => {
    const withPrivateData = {
      ...confirmed,
      paymentId: 'pay-secret',
      passengers: confirmed.passengers.map((p) => ({
        ...p,
        email: 'private@example.com',
        passportNumber: 'P1234567',
      })),
    };
    vi.spyOn(api, 'lookUpBooking').mockResolvedValue(withPrivateData);
    await fillAndSubmit();
    await findDetails();

    expect(document.body.innerHTML).not.toMatch(/private@example\.com|P1234567|pay-secret/);
    expect(screen.getByLabelText('Email')).toHaveValue(email);
  });

  it('offers no actions on the booking, even when it is unpaid', async () => {
    vi.spyOn(api, 'lookUpBooking').mockResolvedValue({
      ...confirmed,
      status: 'PENDING',
      paymentDeadline: new Date(Date.now() + 10 * 60_000).toISOString(),
    });
    await fillAndSubmit();

    await findDetails();
    expect(screen.getAllByRole('button')).toEqual([findButton()]);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it.each([
    ['a 404', new ApiError(404, 'Reservation not found'), notFoundMessage],
    ['a 500', new ApiError(500, 'Flight is missing'), 'Lookup failed: Flight is missing'],
    ['a 400', new ApiError(400, 'email must be a string'), 'Lookup failed: email must be a string'],
    ['a network error', new TypeError('Failed to fetch'), 'Lookup failed: Failed to fetch'],
  ])('after %s, shows the message, keeps the fields and can retry', async (_, error, message) => {
    const lookUpBooking = vi
      .spyOn(api, 'lookUpBooking')
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce(confirmed);
    const user = await fillAndSubmit();

    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(screen.getByLabelText('Reservation ID')).toHaveValue(reservationId);
    expect(screen.getByLabelText('Email')).toHaveValue(email);

    await user.click(findButton());
    expect(await findDetails()).toBeInTheDocument();
    expect(lookUpBooking).toHaveBeenCalledTimes(2);
    expect(lookUpBooking).toHaveBeenLastCalledWith(reservationId, email);
  });

  it('removes the previous booking or message before the next response arrives', async () => {
    let failSecond!: (err: Error) => void;
    const lookUpBooking = vi
      .spyOn(api, 'lookUpBooking')
      .mockResolvedValueOnce(confirmed)
      .mockReturnValueOnce(new Promise((_, reject) => (failSecond = reject)))
      .mockReturnValueOnce(new Promise(() => {}));
    const user = await fillAndSubmit();
    await findDetails();

    await user.click(findButton());
    expect(lookUpBooking).toHaveBeenCalledTimes(2);
    expect(queryDetails()).not.toBeInTheDocument();

    failSecond(new ApiError(404, 'Reservation not found'));
    await screen.findByText(notFoundMessage);

    await user.click(findButton());
    expect(lookUpBooking).toHaveBeenCalledTimes(3);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
