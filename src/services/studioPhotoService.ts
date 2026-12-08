import { STUDIO_PHOTO_PATHS } from '../data/studioPhotoManifest';

/** A local studio version is used only when its original media path is verified. */
export function studioPhotoUrl(source: string): string {
  const trimmed = source.trim();
  if (!trimmed || /^(data:|blob:)/i.test(trimmed)) return source;
  let pathname = trimmed.split(/[?#]/)[0];
  if (/^https?:\/\//i.test(pathname)) {
    try {
      const url = new URL(trimmed);
      if (!['delikreol.com', 'www.delikreol.com'].includes(url.hostname)) return source;
      pathname = url.pathname;
    } catch { return source; }
  }
  const relative = pathname.replace(/^\/+/, '');
  if (!STUDIO_PHOTO_PATHS.has(relative)) return source;
  const base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
  return `${base}studio/${relative.replace(/\.(jpe?g|png)$/i, '.webp')}`;
}
