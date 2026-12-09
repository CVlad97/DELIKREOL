import { describe, it, expect, beforeEach } from 'vitest';
import { clearNotifications, notifyOrderConfirmed, notifyOrderPreparing, notifyOrderReady, notifyOrderDelivered, getNotifications } from './notificationService';
describe('local notification fallback', () => {
 beforeEach(clearNotifications);
 it('never reports a local draft as sent or targets a fixed recipient', () => {
  for (const notify of [notifyOrderConfirmed, notifyOrderPreparing, notifyOrderReady, notifyOrderDelivered]) {
   const result = notify('TEST-1');
   expect(result.success).toBe(false);
   expect(result.message).toContain('aucun envoi');
   expect(result.waLink).toMatch(/^https:\/\/wa\.me\/\?text=/);
  }
  expect(getNotifications()).toHaveLength(4);
 });
});
