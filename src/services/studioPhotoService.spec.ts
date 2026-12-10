import { describe, expect, it } from 'vitest';
import { studioPhotoUrl } from './studioPhotoService';

describe('photographies studio avec provenance', () => {
  it('ne retouche que les fichiers locaux présents dans le manifeste', () => {
    expect(studioPhotoUrl('/vendors/langouste-house/queues-langoustes-pochees.jpg')).toContain('/studio/vendors/langouste-house/queues-langoustes-pochees.webp');
    expect(studioPhotoUrl('/vendors/save-peyia/drive-reimport/IMG-20260710-WA0005.jpg')).toContain('/studio/vendors/save-peyia/drive-reimport/IMG-20260710-WA0005.webp');
  });
  it('préserve les images distantes, les logos et les placeholders', () => {
    const external = 'https://storage.example.org/vendors/save-peyia/drive-reimport/IMG-20260710-WA0005.jpg';
    expect(studioPhotoUrl(external)).toBe(external);
    expect(studioPhotoUrl('/vendors/coco/logo-officiel-20261204.webp')).toBe('/vendors/coco/logo-officiel-20261204.webp');
    expect(studioPhotoUrl('/vendors/_fallback/photo-a-confirmer.svg')).toBe('/vendors/_fallback/photo-a-confirmer.svg');
  });
});
