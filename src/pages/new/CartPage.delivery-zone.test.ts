import { describe, it, expect } from 'vitest';
import { isDeliveryZoneAvailable } from './CartPage';
import { normalizeCommuneQuery } from '../../data/martiniqueCommunes';
describe('delivery coverage', () => {
 const zones = ['Rivière-Pilote'].map(normalizeCommuneQuery);
 it('allows an active commune', () => expect(isDeliveryZoneAvailable('Rivière-Pilote', true, zones)).toBe(true));
 it('blocks an uncovered commune', () => expect(isDeliveryZoneAvailable('Ducos', true, zones)).toBe(false));
 it('blocks when disabled', () => expect(isDeliveryZoneAvailable('Rivière-Pilote', false, zones)).toBe(false));
 it('blocks empty coverage and empty commune', () => {expect(isDeliveryZoneAvailable('Rivière-Pilote', true, [])).toBe(false);expect(isDeliveryZoneAvailable('', true, zones)).toBe(false);});
});
