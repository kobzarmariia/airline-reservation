import { describe, expect, it, vi } from 'vitest';
import { api } from './api';

describe('api.lookUpBooking', () => {
  it('posts the reservation ID and email in the body, not in the URL', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ reservationId: 'res-1' })));

    const booking = await api.lookUpBooking('res-1', 'ann@example.com');

    expect(booking).toEqual({ reservationId: 'res-1' });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('/api/reservations/lookup');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      reservationId: 'res-1',
      email: 'ann@example.com',
    });
  });
});
