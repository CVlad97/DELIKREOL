// Existing partner-supplied identity assets only; no fabricated logos.
export const PARTNER_IDENTITY_FILES: Readonly<Record<string, string>> = {
  'chef-a-mada': 'vendors/chef-a-mada/logo.jpg',
  'les-delices-de-ninice': 'vendors/ninice/logo-les-delices-de-ninice.webp',
  'saveurs-dafrique': 'vendors/saveurs-afrique/logo-officiel-20261123.jpg',
  'sweet-family-traiteur-orianne': 'vendors/sweet-family/identite-extraite-menu-20260627.webp',
  'snack-save-peyia': 'vendors/save-peyia/identite-extraite-menu-20260710.webp',
  'langouste-house': 'vendors/langouste-house/bandeau-original.jpg',
};
export function partnerIdentityUrl(slug: string): string | null {
  const file = PARTNER_IDENTITY_FILES[slug];
  return file ? `${import.meta.env.BASE_URL}${file}` : null;
}
