import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('../lib/publicSupabase', () => ({
  isPublicSupabaseConfigured: true,
  publicSupabase: { from: mockFrom },
}));

import { loadPublicCatalog } from './publicCatalogService';

describe('loadPublicCatalog pilot fallback', () => {
  beforeEach(() => {
    mockFrom.mockImplementation((table: string) => ({
      select: () => ({
        order: async () => ({
          data: table === 'vendors'
            ? [{
                id: 'langouste-vendor',
                business_name: 'Langouste House',
                is_public: true,
                is_demo: false,
                status: 'verified',
                is_active: true,
              }]
            : [],
          error: null,
        }),
      }),
    }));
  });

  it('restores a verified Ninice vendor and real products without adding a placeholder listing', async () => {
    mockFrom.mockImplementation((table: string) => ({
      select: () => ({ order: async () => ({
        data: table === 'vendors'
          ? [{ id: 'ninice-real', business_name: 'Les Delices de Ninice', is_public: true, is_demo: false, status: 'verified', is_active: true }]
          : [{ id: 'ninice-plat-1', vendor_id: 'ninice-real', name: 'Plat authentique Ninice', price: 12, is_public: true, is_available: true, status: 'verified' }],
        error: null,
      }) }),
    }));
    const catalog = await loadPublicCatalog();
    expect(catalog.vendors.some(v => v.business_name === 'Les Delices de Ninice')).toBe(true);
    const ninice = catalog.products.filter(p => p.vendor_name === 'Les Delices de Ninice');
    expect(ninice).toHaveLength(1);
    expect(ninice[0].name).toBe('Plat authentique Ninice');
    expect(catalog.vendors.some(v => v.business_name === "Saveurs d'Afrique")).toBe(false);
  });

  it('keeps the proposed Langouste House menu visible when its vendor exists without product rows', async () => {
    const catalog = await loadPublicCatalog();
    const langousteProducts = catalog.products.filter((product) => product.vendor_name === 'Langouste House');

    expect(langousteProducts).toHaveLength(10);
    expect(langousteProducts[0]).toMatchObject({
      name: 'Bisque de langouste maison (250 g)',
      price: 15,
      available: false,
    });
  });
});
