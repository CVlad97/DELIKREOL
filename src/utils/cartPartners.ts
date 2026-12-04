export interface CartPartnerIdentity {
  vendor_id?: string | null;
  vendor?: { id?: string; business_name?: string } | null;
}

export function getCartPartnerNames(items: readonly CartPartnerIdentity[]): string[] {
  const partners = new Map<string, string>();
  for (const item of items) {
    // IDs and names describe the same caterer; never count them separately.
    const identity = (item.vendor_id || item.vendor?.id || item.vendor?.business_name || '').trim();
    if (!identity) continue;
    const label = (item.vendor?.business_name || identity).trim();
    partners.set(identity.toLocaleLowerCase('fr-FR'), label);
  }
  return [...partners.values()];
}
