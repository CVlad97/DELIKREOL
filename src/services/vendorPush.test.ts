import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { disableVendorPush, refreshVendorPushStatus } from './vendorPush';

const mocks = vi.hoisted(() => {
  const vendor = { select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn() };
  const enrollment = { select: vi.fn(), update: vi.fn(), eq: vi.fn(), is: vi.fn(), maybeSingle: vi.fn() };
  const getUser = vi.fn();
  const from = vi.fn((table: string) => table === 'vendors' ? vendor : enrollment);
  return { vendor, enrollment, getUser, from };
});

vi.mock('../lib/supabase', () => ({ supabase: { auth: { getUser: mocks.getUser }, from: mocks.from } }));

const endpoint = 'https://push.example.invalid/device';
const unsubscribe = vi.fn();

describe('vendor push enrollment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('PushManager', function PushManager() {});
    vi.stubGlobal('Notification', { permission: 'granted' });
    vi.stubGlobal('navigator', {
      serviceWorker: {
        ready: Promise.resolve({ pushManager: { getSubscription: async () => ({ endpoint, unsubscribe }) } }),
      },
    });
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'vendor-user' } }, error: null });
    mocks.vendor.select.mockReturnThis();
    mocks.vendor.eq.mockReturnThis();
    mocks.vendor.maybeSingle.mockResolvedValue({ data: { id: 'vendor-id' }, error: null });
    mocks.enrollment.select.mockReturnThis();
    mocks.enrollment.eq.mockReturnThis();
    mocks.enrollment.is.mockReturnThis();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('only reports an active enrollment confirmed by the backend', async () => {
    mocks.enrollment.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
    await expect(refreshVendorPushStatus()).resolves.toBe('granted');
    expect(mocks.enrollment.eq).toHaveBeenCalledWith('endpoint', endpoint);
    expect(mocks.enrollment.eq).toHaveBeenCalledWith('user_id', 'vendor-user');
    expect(mocks.enrollment.is).toHaveBeenCalledWith('disabled_at', null);

    mocks.enrollment.maybeSingle.mockResolvedValueOnce({ data: { id: 'active-enrollment' }, error: null });
    await expect(refreshVendorPushStatus()).resolves.toBe('subscribed');
  });

  it('preserves the local subscription when backend deactivation fails', async () => {
    const error = new Error('Backend unavailable');
    mocks.enrollment.update.mockReturnValueOnce({
      eq: () => ({ eq: () => ({ eq: async () => ({ error }) }) }),
    });
    await expect(disableVendorPush()).rejects.toThrow('Backend unavailable');
    expect(unsubscribe).not.toHaveBeenCalled();
  });
});
