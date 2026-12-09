import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { traiteurSpaces } from '../../src/data/traiteurs';
import {
  getPublicVendors,
  primePublicVendors,
  getVendorBySlug,
  mergeVendorWithStatic,
  type VendorRaw,
} from '../../src/services/vendorsService';

function sparseVendor(overrides: Partial<VendorRaw> = {}): VendorRaw {
  return {
    id: 'vendor-test-id',
    name: 'Gouté Mwen',
    business_name: 'Gouté Mwen',
    description: null,
    logo_url: null,
    address: null,
    zone_label: 'Martinique',
    commune: null,
    phone: null,
    whatsapp: null,
    email: null,
    is_public: true,
    is_active: true,
    is_demo: false,
    status: 'verified',
    hero_image: null,
    portrait_image: null,
    gallery_images: [],
    highlights: [],
    delivery_radius_km: 3,
    photo_status: 'à confirmer',
    public_display_status: 'public à vérifier',
    story: null,
    promise: null,
    specialty: null,
    gradient: null,
    accent: null,
    legal_name: null,
    siret: null,
    planifiable: false,
    enterprise: false,
    ...overrides,
  };
}

describe('vendorsService', () => {
  it('returns the static catalogue when Supabase is not configured', async () => {
    const result = await getPublicVendors();
    expect(result.vendors.length).toBeGreaterThanOrEqual(5);
    expect(result.vendors.some((vendor) => vendor.slug === 'les-delices-de-ninice')).toBe(true);
    expect(result.vendors.some((vendor) => vendor.slug === 'saveurs-dafrique')).toBe(false);
    expect(result.vendors.some((vendor) => vendor.slug === 'goute-mwen')).toBe(true);
  });

  it('preserves validated static content when a Supabase row is sparse', () => {
    const fallback = traiteurSpaces.find((vendor) => vendor.slug === 'goute-mwen');
    expect(fallback).toBeDefined();

    const merged = mergeVendorWithStatic(sparseVendor(), fallback);

    expect(merged).not.toBeNull();
    expect(merged?.slug).toBe('goute-mwen');
    expect(merged?.status).toBe('public confirmé');
    expect(merged?.heroImage).toBe(fallback?.heroImage);
    expect(merged?.galleryImages).toEqual(fallback?.galleryImages);
    expect(merged?.menuItems.length).toBe(fallback?.menuItems.length);
    expect(merged?.story).toBe(fallback?.story);
    expect(merged?.photoStatus).toBe(fallback?.photoStatus);
  });

  it('uses the live Supabase business name and logo on a validated public vendor', () => {
    const fallback = traiteurSpaces.find((vendor) => vendor.slug === 'goute-mwen');
    const merged = mergeVendorWithStatic(
      sparseVendor({
        business_name: 'Gouté Mwen Martinique',
        logo_url: 'https://delikreol.com/vendors/goute-mwen/logo-public.webp',
        public_display_status: 'public confirmé',
      }),
      fallback,
    );

    expect(merged?.name).toBe('Gouté Mwen Martinique');
    expect(merged?.profile.name).toBe('Gouté Mwen Martinique');
    expect(merged?.portraitImage).toBe('https://delikreol.com/vendors/goute-mwen/logo-public.webp');
    expect(merged?.slug).toBe('goute-mwen');
  });

  it('uses populated Supabase editorial fields without losing the static menu', () => {
    const fallback = traiteurSpaces.find((vendor) => vendor.slug === 'goute-mwen');
    const merged = mergeVendorWithStatic(
      sparseVendor({
        description: 'Description publiée depuis Supabase',
        hero_image: 'https://delikreol.com/vendors/goute-mwen/hero.jpg',
        gallery_images: ['https://delikreol.com/vendors/goute-mwen/mangue.jpg'],
        highlights: ['Glaces locales'],
        public_display_status: 'public confirmé',
        photo_status: 'confirmée',
      }),
      fallback,
    );

    expect(merged?.description).toBe('Description publiée depuis Supabase');
    expect(merged?.heroImage).toBe('https://delikreol.com/vendors/goute-mwen/hero.jpg');
    expect(merged?.galleryImages?.[0]).toBe('https://delikreol.com/vendors/goute-mwen/mangue.jpg');
    expect(merged?.galleryImages).toEqual(expect.arrayContaining(fallback?.galleryImages || []));
    expect(merged?.highlights).toEqual(['Glaces locales']);
    expect(merged?.menuItems.length).toBe(fallback?.menuItems.length);
    expect(merged?.photoStatus).toBe('confirmée');
  });


  it('keeps the validated static hero when a remote hero is a logo on a public partner', () => {
    const fallback = traiteurSpaces.find((vendor) => vendor.slug === 'goute-mwen');
    expect(fallback).toBeDefined();
    const merged = mergeVendorWithStatic(
      sparseVendor({
        name: 'Gouté Mwen',
        business_name: 'Gouté Mwen',
        hero_image: 'https://delikreol.com/vendors/goute-mwen/logo.webp',
        gallery_images: ['https://delikreol.com/vendors/goute-mwen/drive-reimport/photo.jpg'],
      }),
      fallback,
    );
    expect(merged?.heroImage).toBe(fallback?.heroImage);
    expect(merged?.galleryImages).toEqual(expect.arrayContaining(fallback?.galleryImages || []));
    expect(merged?.galleryImages).toContain('https://delikreol.com/vendors/goute-mwen/drive-reimport/photo.jpg');
  });

  it('rejects demo or non-public rows', () => {
    expect(mergeVendorWithStatic(sparseVendor({ is_demo: true }))).toBeNull();
    expect(mergeVendorWithStatic(sparseVendor({ is_public: false }))).toBeNull();
    expect(mergeVendorWithStatic(sparseVendor({ is_active: false }))).toBeNull();
  });

  it('keeps locally hidden partners unpublished even when Supabase marks them public', () => {
    const merged = mergeVendorWithStatic(
      sparseVendor({
        name: 'An Tjè Coco',
        business_name: 'An Tjè Coco',
        is_public: true,
        status: 'verified',
        hero_image: 'https://delikreol.com/vendors/an-tje-coco/gallery-05.jpg',
        gallery_images: ['https://delikreol.com/vendors/an-tje-coco/gallery-01.jpg'],
      }),
    );

    expect(merged).toBeNull();
  });

  it('keeps An Tjè Coco draft and Coco media URLs valid in corrective SQL', () => {
    const migration = readFileSync(
      resolve(process.cwd(), 'supabase/migrations/20260720000001_fix_partner_media_publication.sql'),
      'utf8',
    );
    const seed = readFileSync(resolve(process.cwd(), 'supabase/seed.partners.sql'), 'utf8');

    expect(migration).toContain("lower('An Tjè Coco')");
    expect(migration).toContain('is_public = false');
    expect(migration).not.toContain('vendors/an-tje-coco/hero.jpg');
    expect(migration).not.toContain('vendors/an-tje-coco/portrait.jpg');
    expect(migration).toContain('vendors/coco/drive-reimport/IMG-20260526-WA0064.jpg');
    expect(migration).toContain('drop policy if exists "product_photos_public_insert" on storage.objects');
    expect(seed).not.toContain("'/vendors/coco/hero.jpg'");
    expect(seed).not.toContain("'/vendors/coco/portrait.jpg'");
    expect(seed).not.toContain("'/vendors/an-tje-coco/hero.jpg'");
    expect(seed).not.toContain("'/vendors/an-tje-coco/portrait.jpg'");
  });

  it('returns a public vendor by normalized slug and keeps hidden vendors inaccessible', async () => {
    const result = await getVendorBySlug('goute-mwen');
    expect(result.vendor).not.toBeNull();
    expect(result.vendor?.name).toContain('Gouté Mwen');
    expect((await getVendorBySlug('les-delices-de-ninice')).vendor?.name).toContain('Ninice');
    expect((await getVendorBySlug('saveurs-dafrique')).vendor).toBeNull();
  });

  it('does not contain duplicate public vendor slugs', async () => {
    const result = await getPublicVendors();
    const slugs = result.vendors.map((vendor) => vendor.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

it('keeps the published Langouste House preview accessible after catalogue hydration', async () => {
  await primePublicVendors();
  const { vendor } = await getVendorBySlug('langouste-house');
  expect(vendor?.name).toBe('Langouste House');
  expect(vendor?.status).toBe('public à vérifier');
  expect(traiteurSpaces.some(item => item.slug === 'langouste-house')).toBe(true);
});
