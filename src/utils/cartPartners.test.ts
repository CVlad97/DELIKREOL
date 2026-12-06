import { describe, expect, it } from 'vitest';
import { getCartPartnerNames } from './cartPartners';

describe('cart partner grouping', () => {
  const sameVendorId = 'c0d0a000-0000-4000-8000-000000000001';
  it('does not count the vendor id and business name as two caterers', () => {
    expect(getCartPartnerNames([{vendor_id: sameVendorId, vendor:{business_name: "Coco's Food"}}])).toEqual(["Coco's Food"]);
  });
  it('keeps multiple products from one caterer in one order', () => {
    expect(getCartPartnerNames([{vendor_id: sameVendorId, vendor:{business_name: "Coco's Food"}},{vendor_id: sameVendorId}])).toHaveLength(1);
  });
  it('rejects combining two different caterers', () => {
    expect(getCartPartnerNames([{vendor_id: sameVendorId},{vendor_id:'another-vendor-id'}])).toHaveLength(2);
  });
});
