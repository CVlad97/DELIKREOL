import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
const edge = readFileSync('supabase/functions/delivery-availability/index.ts', 'utf8');
const checkout = readFileSync('supabase/functions/checkout-order/index.ts', 'utf8');
const cart = readFileSync('src/pages/new/CartPage.tsx', 'utf8');
describe('delivery activation must fail closed', () => {
 it('uses the database status value active for drivers and relays', () => {
   expect(edge).toContain(".eq('status', 'active')");
   expect(checkout).toContain('.eq("status", "active")');
 });
 it('requires active, online, insured authenticated couriers', () => {
   for (const token of ['"drivers"', "'drivers'", 'is_active', 'is_available', 'actif', 'user_id', 'insurance_policy_number', 'insurance_expiry_date']) {
     expect(edge.includes(token) || checkout.includes(token)).toBe(true);
   }
 });
 it('never exposes individual driver records in public availability response', () => {
   expect(edge).not.toContain('driver_phone');
   expect(edge).not.toContain('current_latitude');
   expect(edge).toContain('available: (count || 0) > 0');
 });
 it('blocks unavailable delivery before creating the payment order', () => {
   expect(checkout.indexOf('if (!count) return json(req')).toBeLessThan(checkout.indexOf('create_checkout_order_atomic'));
   expect(checkout).toContain('Commune et adresse précise requises');
 });
 it('requires a current backend availability check and a complete delivery address on checkout', () => {
   expect(cart).toContain("functions.invoke('delivery-availability'");
   expect(cart).toContain('deliveryAddress.trim().length < 10');
 });
});

describe('courier mission authorization', () => {
 it('requires active status, current insurance, own commune and paid order', () => {
   const sql = readFileSync('supabase/migrations/20261204170714_align_driver_active_status.sql', 'utf8');
   for (const token of ["status = 'active'", 'insurance_expiry_date >= current_date', 'o.customer_commune = v_driver.commune', "o.payment_status in ('paid', 'paid_external')", "o.status in ('confirmed', 'preparing', 'ready')"]) expect(sql).toContain(token);
 });
});

describe('public checkout composition persistence', () => {
  it('passes an object, not JSON null, for unconfigured menu options', () => {
    expect(checkout).toContain('selected_options: selectedOptions ?? { appetizers: [], sides: [], drinks: [], sauces: [], condiments: [] }');
  });
});
