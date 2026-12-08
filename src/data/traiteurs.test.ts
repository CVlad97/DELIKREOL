import { describe, it, expect } from 'vitest';
import { formatEuro, getTraiteurSpaceBySlug } from './traiteurs';

describe('formatEuro', () => {
  it('should format whole numbers correctly', () => {
    const result = formatEuro(10);
    expect(result).toContain('10');
    expect(result).toContain('€');
    expect(result).not.toContain('NaN');
  });

  it('should format decimal numbers', () => {
    expect(formatEuro(10.5)).toContain('10,50');
    expect(formatEuro(3.99)).toContain('3,99');
    expect(formatEuro(0)).toContain('0');
  });
});

describe('Savè Peyi’A portrait from supplied photo', () => {
  it('resolves the genuine uploaded portrait independently of apostrophe typography', () => {
    const partner = getTraiteurSpaceBySlug('snack-save-peyia');
    expect(partner?.portraitImage).toContain('vendors/save-peyia/portrait-20261204.webp');
    expect(partner?.galleryImages?.length).toBeGreaterThan(0);
  });
});

 it('resolves legacy Save Peyi links to the canonical partner', () => {
   expect(getTraiteurSpaceBySlug('save-peyia')).toBe(getTraiteurSpaceBySlug('snack-save-peyia'));
   expect(getTraiteurSpaceBySlug('save-peyia')).toBeDefined();
 });

it('hides suspended partners from public routes', () => {
 expect(getTraiteurSpaceBySlug('les-delices-de-ninice')).toBeUndefined();
 expect(getTraiteurSpaceBySlug('saveurs-d-afrique')).toBeUndefined();
});
