import { langousteHouseGallery } from '../../data/langousteHouseGallery';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ChefHat,
  Clock,
  ExternalLink,
  Instagram,
  MapPin,
  MessageCircle,
  ShoppingCart,
  Star,
} from 'lucide-react';
import { Layout } from '../../components/layout/Layout';
import { BackBar } from '../../components/BackBar';
import { ProductThumbnail } from '../../components/ProductThumbnail';
import { SmartImage } from '../../components/SmartImage';
import { ReviewSection } from '../../components/ReviewSection';
import { useCart } from '../../contexts/CartContext';
import { useToast } from '../../contexts/ToastContext';
import { formatEuro, getTraiteurSpaceBySlug, PUBLIC_HIDDEN_PRODUCT_TRAITEURS } from '../../data/traiteurs';
import { getThumbnailPlaceholder, isUsableThumbnail, resolveProductThumbnail } from '../../services/catalogImageResolver';
import { trackPublicView } from '../../services/metricsService';
import { loadPublicCatalog, type PublicCatalogProduct } from '../../services/publicCatalogService';
import { setPageMeta } from '../../services/seo';
import { getVendorBySlug } from '../../services/vendorsService';
import { socialLabel, type SocialLinkSet } from '../../utils/socialLinks';
import type { Product } from '../../types';

// Identités réellement présentes dans le dépôt ; ne jamais attribuer un logo fictif.
const VERIFIED_PARTNER_LOGO_FILES: Record<string, string> = {
  'les-delices-de-ninice': 'vendors/ninice/logo-les-delices-de-ninice.webp',
  'saveurs-dafrique': 'vendors/saveurs-afrique/logo-officiel-20261123.jpg',
  'sweet-family-traiteur-orianne': 'vendors/sweet-family/identite-extraite-menu-20260627.webp',
  'snack-save-peyia': 'vendors/save-peyia/identite-extraite-menu-20260710.webp',
  'chef-a-mada': 'vendors/chef-a-mada/logo.jpg',
};
const PARTNER_SIGNATURE_STYLES: Record<string, string> = {
  'les-delices-de-ninice': 'border-[#d48f32] bg-[#5d154b]',
  'saveurs-dafrique': 'border-[#c88c43] bg-[#482719]',
  'cocos-food': 'border-[#b37c43] bg-[#301e15]',
  'sweet-family-traiteur-orianne': 'border-[#c77992] bg-[#571e3e]',
  'snack-save-peyia': 'border-[#a3a35b] bg-[#244a35]',
  'goute-mwen': 'border-[#e6b35f] bg-[#5d2e70]',
  'chef-a-mada': 'border-[#dc9b48] bg-[#5f251e]',
};

const WHATSAPP_NUMBER = '596696653589';
const MADA_BADGE_TRAITEURS = new Set([
  "Saveurs d'Afrique",
  'Les Delices de Ninice',
  'Sweet Family Traiteur Orianne',
]);

function slugify(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function uniqueImages(images: Array<string | null | undefined>): string[] {
  return Array.from(new Set(images.filter((image): image is string => Boolean(image))));
}

function SocialLinks({ links }: { links: SocialLinkSet }) {
  const items = [
    links.instagram ? { kind: 'instagram' as const, href: links.instagram, icon: <Instagram className="h-4 w-4" /> } : null,
    links.facebook ? { kind: 'facebook' as const, href: links.facebook, icon: <ExternalLink className="h-4 w-4" /> } : null,
    links.website ? { kind: 'website' as const, href: links.website, icon: <ExternalLink className="h-4 w-4" /> } : null,
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));

  if (items.length === 0) return null;

  return (
    <div className="mt-5 flex flex-wrap gap-2" aria-label="Liens sociaux du partenaire">
      {items.map((item) => (
        <a
          key={item.href}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-black text-white transition hover:bg-white/20"
        >
          {item.icon}
          {socialLabel(item.kind, item.href)}
        </a>
      ))}
    </div>
  );
}

export function TraiteurDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { addItem } = useCart();
  const { showSuccess } = useToast();

  const [traiteur, setTraiteur] = useState(() => (slug ? getTraiteurSpaceBySlug(slug) || null : null));
  const [vendorLoading, setVendorLoading] = useState(true);
  const [liveProducts, setLiveProducts] = useState<PublicCatalogProduct[]>([]);

  useEffect(() => {
    let active = true;
    const fallback = slug ? getTraiteurSpaceBySlug(slug) || null : null;
    setTraiteur(fallback);
    setVendorLoading(true);
    if (!slug) {
      setVendorLoading(false);
      return () => { active = false; };
    }

    void getVendorBySlug(slug)
      .then(({ vendor }) => {
        if (active) setTraiteur(vendor || fallback);
      })
      .finally(() => {
        if (active) setVendorLoading(false);
      });

    return () => { active = false; };
  }, [slug]);

  useEffect(() => {
    let active = true;
    if (!traiteur) {
      setLiveProducts([]);
      return () => { active = false; };
    }

    void loadPublicCatalog().then(({ products }) => {
      if (!active) return;
      const target = slugify(traiteur.name);
      setLiveProducts(products.filter((product) => slugify(product.vendor_name) === target));
    });

    return () => { active = false; };
  }, [traiteur]);

  useEffect(() => {
    if (!traiteur) {
      setPageMeta('Traiteur introuvable — DeliKreol', 'Cette fiche partenaire n’est pas disponible.');
      trackPublicView();
      return;
    }

    const commune = traiteur.commune || traiteur.zone || 'Martinique';
    setPageMeta(
      `${traiteur.name} — ${commune} — DeliKreol`,
      `${traiteur.name} à ${commune}. ${traiteur.description || traiteur.offer}`,
      `${traiteur.name}, ${commune}, livraison Martinique, cuisine locale`,
    );
    trackPublicView();
  }, [traiteur]);

  if (vendorLoading && !traiteur) {
    return (
      <Layout>
        <main className="flex min-h-[60vh] items-center justify-center px-4">
          <p className="font-bold text-muted-foreground">Chargement de la vitrine…</p>
        </main>
      </Layout>
    );
  }

  if (!traiteur) {
    return (
      <Layout>
        <main className="flex min-h-[60vh] items-center justify-center px-4">
          <div className="text-center">
            <AlertTriangle className="mx-auto mb-4 h-12 w-12 text-secondary" />
            <h1 className="text-2xl font-black">Traiteur introuvable</h1>
            <p className="mt-2 text-muted-foreground">Cette fiche n’est pas encore disponible.</p>
            <Link to="/traiteurs" className="mt-6 inline-flex rounded-xl bg-primary px-5 py-3 font-bold text-primary-foreground">
              Voir tous les traiteurs
            </Link>
          </div>
        </main>
      </Layout>
    );
  }

  const databaseMenuItems = liveProducts.map((product) => ({
    name: product.name,
    description: product.description,
    category: product.category,
    price: product.price ?? 0,
    image: product.image_url || undefined,
    isSignature: product.is_signature,
    available: product.available,
  }));
  const menuItems = PUBLIC_HIDDEN_PRODUCT_TRAITEURS.has(traiteur.name)
    ? []
    : databaseMenuItems.length > 0
      ? databaseMenuItems.filter((item) => isUsableThumbnail(item.image))
      : (traiteur.menuItems || []).filter((item) => isUsableThumbnail(item.image));
  const isChefMada = traiteur.slug === 'chef-a-mada';
  const showMadaBadge = MADA_BADGE_TRAITEURS.has(traiteur.name);
  const isLangousteHouse = traiteur.slug === 'langouste-house';
  const identityLogoFile = VERIFIED_PARTNER_LOGO_FILES[traiteur.slug] || null;
  const identityStyle = PARTNER_SIGNATURE_STYLES[traiteur.slug] || 'border-[#bd985f] bg-[#30261d]';
  const langousteCaptions = langousteHouseGallery.map(({ caption }) => caption);
  const isGouteMwen = traiteur.slug === 'goute-mwen';
  const useContainedHero = isGouteMwen;
  const firstProductImage = menuItems.find((item) => Boolean(item.image))?.image || null;
  const galleryImages = uniqueImages([
    traiteur.heroImage,
    ...(traiteur.galleryImages || []),
    ...menuItems.map((item) => item.image),
  ]);
  const legacyHeroSuffix = `/hero.${'jpg'}`;
  const heroImage = isGouteMwen
    ? firstProductImage || galleryImages.find((image) => !image.endsWith(legacyHeroSuffix)) || traiteur.heroImage
    : traiteur.heroImage || firstProductImage || traiteur.galleryImages?.[0];
  const partnerFallback = heroImage || traiteur.galleryImages?.[0] || traiteur.portraitImage || getThumbnailPlaceholder();
  const isVerified = traiteur.status === 'public confirmé';
  const visibleStartingAt = menuItems.length
    ? menuItems.reduce((lowest, item) => Math.min(lowest, item.price), Number.POSITIVE_INFINITY)
    : 0;

  const handleAddToCart = (item: (typeof menuItems)[number]) => {
    const thumbnail = resolveProductThumbnail({
      src: item.image,
      partnerImage: partnerFallback,
      name: item.name,
      vendor: traiteur.name,
      category: item.category,
    });

    const product: Product = {
      id: `${traiteur.slug}-${slugify(item.name)}`,
      vendor_id: traiteur.name,
      name: item.name,
      description: item.description || null,
      category: item.category || 'Plats',
      price: item.price,
      image_url: thumbnail.src,
      is_available: true,
      stock_quantity: null,
      created_at: new Date().toISOString(),
    };

    addItem(product);
    showSuccess(`${item.name} ajouté au panier`);
  };

  const devisMessage = encodeURIComponent(
    `Bonjour DeliKreol, je souhaite commander chez ${traiteur.name}.\n` +
    `Date souhaitée :\nQuantité :\nRetrait ou livraison :\nAdresse :`,
  );

  return (
    <Layout>
      <BackBar label="Traiteurs" backTo="/traiteurs" />
      <main className="pb-24 sm:pb-12">
        <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8">
          <section className="relative overflow-hidden rounded-[2rem] bg-neutral-950 shadow-xl">
            {heroImage ? (
              <SmartImage
                src={heroImage}
                fallbackSrc={partnerFallback}
                finalFallbackSrc={getThumbnailPlaceholder()}
                alt={`${traiteur.name} — visuel principal`}
                kind={useContainedHero ? 'packaging' : 'ambient'}
                fit={useContainedHero ? 'contain' : 'cover'}
                aspectRatio="16 / 8"
                priority
                containerClassName="w-full min-h-[360px] sm:min-h-[430px]"
                imgClassName="product-photo-natural"
              />
            ) : (
              <div className="flex min-h-[360px] w-full items-center justify-center bg-gradient-to-br from-neutral-950 via-primary/30 to-neutral-900 sm:min-h-[430px]">
                <ChefHat className="h-24 w-24 text-white/20" aria-hidden="true" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-8 lg:p-10">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {isVerified && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-success/90 px-3 py-1 text-xs font-bold">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Partenaire référencé
                  </span>
                )}
                <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold backdrop-blur">
                  {traiteur.photoStatus === 'confirmée' ? 'Photos validées' : 'Visuels en validation'}
                </span>
                {showMadaBadge && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/95 px-3 py-1 text-xs font-black text-primary shadow-sm">
                    <img
                      loading="lazy"
                      src={`${import.meta.env.BASE_URL}vendors/chef-a-mada/logo.jpg`}
                      alt="Écusson Chef à Mada"
                      className="h-5 w-5 rounded-full object-contain"
                    />
                    Écusson Chef à Mada
                  </span>
                )}
                {isChefMada && (
                  <span className="rounded-full bg-secondary px-3 py-1 text-xs font-black text-secondary-foreground">
                    Livraison planifiée uniquement sur devis
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="max-w-3xl">
                  {isLangousteHouse && (
                    <div className="mb-4 inline-flex max-w-[280px] rounded-xl border-2 border-[#ff7900] bg-white p-2 shadow-2xl sm:max-w-[380px]" aria-label="Identité visuelle fournie par Langouste House">
                      <img
                        src={`${import.meta.env.BASE_URL}vendors/langouste-house/bandeau-original.jpg`}
                        alt="Bandeau original Langouste House transmis par Charles, conservé sans modification"
                        className="max-h-28 w-full object-contain sm:max-h-36"
                      />
                    </div>
                  )}
                  <h1 className="text-3xl font-black tracking-tight sm:text-5xl">{traiteur.name}</h1>
                  <p className="mt-2 max-w-2xl text-sm text-white/90 sm:text-lg">
                    {traiteur.promise || traiteur.offer}
                  </p>
                </div>
                <div className="shrink-0 rounded-2xl bg-white px-5 py-3 text-neutral-950 shadow-lg">
                  <p className="text-xs font-bold uppercase tracking-wide text-neutral-500">À partir de</p>
                  <p className="text-3xl font-black text-primary">
                    {visibleStartingAt > 0 ? formatEuro(visibleStartingAt) : 'Sur devis'}
                    {isLangousteHouse && <span className="block text-sm font-semibold">/ 100 g de langouste entière</span>}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {!isLangousteHouse && (
            <section className={`mt-6 flex flex-col gap-4 rounded-2xl border p-5 text-white shadow-lg sm:flex-row sm:items-center sm:p-6 ${identityStyle}`} aria-label={`Univers de ${traiteur.name}`}>
              {identityLogoFile ? (
                <div className="flex h-28 w-36 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-3 shadow-lg">
                  <img src={`${import.meta.env.BASE_URL}${identityLogoFile}`} alt={`Identité visuelle de ${traiteur.name}`} loading="lazy" className="h-full w-full object-contain" />
                </div>
              ) : traiteur.portraitImage && traiteur.slug !== 'goute-mwen' ? (
                <img src={traiteur.portraitImage} alt={`Photo de présentation de ${traiteur.name}`} loading="lazy" className="h-28 w-36 shrink-0 rounded-xl bg-white/10 object-cover" />
              ) : null}
              <div>
                <h2 className="text-xl font-black sm:text-2xl">L’univers de {traiteur.name}</h2>
                <p className="mt-2 max-w-3xl text-sm leading-6 text-white/90">{traiteur.specialty || traiteur.offer}</p>
                <p className="mt-2 text-xs text-white/75">Consultez les photos et les plats de ce partenaire ; les offres et disponibilités restent soumises à confirmation.</p>
              </div>
            </section>
          )}
          {isLangousteHouse && (
            <section className="mt-6 overflow-hidden rounded-[1.75rem] border border-[#f47719]/40 bg-[#141414] text-white shadow-2xl" aria-label="Langouste House — présentation partenaire">
              <div className="grid items-stretch lg:grid-cols-[1.12fr_.88fr]">
                <div className="flex flex-col justify-center p-5 sm:p-8 lg:p-10">
                  <p className="text-xs font-extrabold uppercase tracking-[.24em] text-[#ff982f]">DELIKREOL × Langouste House</p>
                  <div className="mt-5 w-full max-w-[450px] overflow-hidden rounded-xl border border-white/15 bg-white p-2 shadow-xl">
                    <img src={`${import.meta.env.BASE_URL}vendors/langouste-house/bandeau-original.jpg`} alt="Bandeau original fourni pour Langouste House, sans modification" className="h-auto w-full object-contain" loading="eager" />
                  </div>
                  <h2 className="mt-6 text-2xl font-black leading-tight sm:text-4xl">La mer à l’honneur, à Fond Lahaye</h2>
                  <p className="mt-4 max-w-xl text-sm leading-7 text-white/75 sm:text-base">Découvrez la terrasse sur la plage, le traiteur et le mareyage de Langouste House. Retrouvez les photos du partenaire et consultez sa carte avant de prendre contact.</p>
                  <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                      { label: 'Terrasse', anchor: 'terrasse' },
                      { label: 'Traiteur', anchor: 'traiteur' },
                      { label: 'Mareyage', anchor: 'mareyage' },
                      { label: 'Contact', anchor: 'contact' },
                    ].map(({ label, anchor }) => (
                      <a key={anchor} href={`/langouste-house/?tab=${anchor}`} className="rounded-xl border border-[#ff7900]/50 bg-white/5 px-3 py-3 text-center text-sm font-bold text-white transition hover:border-[#ff7900] hover:bg-[#ff7900]/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ff7900]">{label}</a>
                    ))}
                  </div>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <a href="/langouste-house/" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#ff7900] px-6 py-3 text-sm font-black text-[#111] transition hover:bg-[#ff9a3d]">Découvrir la carte et la vitrine</a>
                    <a href="#catalogue" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-white/40 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/10">Voir les produits référencés</a>
                  </div>
                  <p className="mt-4 text-xs leading-5 text-white/60">Carte et prix à confirmer avec le partenaire. Les commandes en ligne ne sont pas encore ouvertes.</p>
                </div>
                <div className="grid min-h-[360px] grid-cols-2 gap-2 bg-[#211913] p-2 sm:min-h-[460px]">
                  <img src={`${import.meta.env.BASE_URL}vendors/langouste-house/langouste-entiere-bbq.jpg`} alt="Langouste grillée, photo du dossier partenaire" loading="lazy" className="col-span-2 h-56 w-full rounded-xl object-cover sm:h-72 lg:h-full" />
                  <img src={`${import.meta.env.BASE_URL}vendors/langouste-house/terrasse.jpg`} alt="Terrasse Langouste House" loading="lazy" className="h-36 w-full rounded-xl object-cover lg:hidden" />
                  <img src={`${import.meta.env.BASE_URL}vendors/langouste-house/plateau-langoustes-pochees.jpg`} alt="Plateau de langoustes" loading="lazy" className="h-36 w-full rounded-xl object-cover lg:hidden" />
                </div>
              </div>
            </section>
          )}
          {traiteur.name === 'Langouste House' && (
            <section className="mt-6 rounded-2xl border border-border bg-card p-4" aria-label="Photos de Langouste House">
              <h2 className="text-xl font-bold">En images chez Langouste House</h2>
              <p className="mt-2 text-sm text-muted-foreground">Photos transmises par Charles. Aperçu du lieu et des préparations ; les plats présentés ne sont pas tous proposés dans la carte ci-dessous. Disponibilités à confirmer.</p>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {traiteur.galleryImages.map((image, index) => (
                  <figure key={image}><a href={image} target="_blank" rel="noopener noreferrer" aria-label={`Agrandir : ${langousteCaptions[index] || "photo de Langouste House"}`}><img src={image} alt={langousteCaptions[index] || "Photo de Langouste House"} loading="lazy" className="h-48 w-full rounded-xl bg-secondary/10 object-contain" /></a><figcaption className="mt-2 text-sm text-muted-foreground">{langousteCaptions[index]}</figcaption></figure>
                ))}
              </div>
            </section>
          )}

          <section className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-2xl font-black text-foreground">{menuItems.length}</p>
              <p className="text-xs text-muted-foreground">références catalogue</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-2xl font-black text-foreground">
                {visibleStartingAt > 0 ? formatEuro(visibleStartingAt) : 'Devis'}
              </p>
              <p className="text-xs text-muted-foreground">{isLangousteHouse ? 'par 100 g de langouste entière' : 'prix de départ'}</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="inline-flex items-center gap-1 text-sm font-black text-foreground">
                <MapPin className="h-4 w-4 text-primary" /> {traiteur.commune || traiteur.zone || 'Martinique'}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">zone de service</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="inline-flex items-center gap-1 text-sm font-black text-foreground">
                <Clock className="h-4 w-4 text-primary" /> {traiteur.turnaround || 'À confirmer'}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">préparation</p>
            </div>
          </section>

          <section className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_.65fr]">
            <div className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
              <p className="text-xs font-black uppercase tracking-[0.2em] text-primary">La marque</p>
              <h2 className="mt-2 text-2xl font-black sm:text-3xl">Une histoire locale, une offre lisible</h2>
              <p className="mt-4 whitespace-pre-line leading-relaxed text-muted-foreground">
                {traiteur.story || traiteur.description || traiteur.offer}
              </p>
              {traiteur.highlights?.length > 0 && (
                <div className="mt-6 flex flex-wrap gap-2">
                  {traiteur.highlights.slice(0, 6).map((highlight) => (
                    <span key={highlight} className="rounded-full bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary">
                      {highlight}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <aside className="h-fit rounded-3xl bg-neutral-950 p-6 text-white shadow-sm sm:p-8">
              <p className="text-xs font-black uppercase tracking-[0.2em] text-secondary">Commander</p>
              <h2 className="mt-2 text-2xl font-black">Envie de goûter ?</h2>
              <p className="mt-2 text-sm text-white/70">
                {isLangousteHouse ? 'Découvrez la carte prévisionnelle et contactez DeliKreol pour vérifier les disponibilités. Les commandes en ligne ne sont pas encore ouvertes.' : isChefMada
                  ? 'Cette vitrine regroupe des plats partenaires. Les commandes passent uniquement par devis et créneau planifié.'
                  : 'Ajoutez les produits au panier ou vérifiez les disponibilités avec DeliKreol.'}
              </p>
              <SocialLinks links={traiteur.socialLinks} />
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}?text=${devisMessage}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-success px-4 py-3 font-black text-success-foreground"
              >
                <MessageCircle className="h-5 w-5" /> Vérifier les disponibilités
              </a>
              {!isChefMada && !isLangousteHouse && (
                <Link
                  to="/panier"
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 font-black text-neutral-950"
                >
                  <ShoppingCart className="h-5 w-5" /> Voir mon panier
                </Link>
              )}
            </aside>
          </section>

          {isLangousteHouse && <section className="mt-8 rounded-2xl border border-border bg-card p-6" aria-label="Informations pratiques">
            <h2 className="text-2xl font-bold">Préparer votre visite</h2>
            <p className="mt-3">14 rue Chery Rosette, boulevard des Pêcheurs, Fond Lahaye, 97233 Schœlcher.</p>
            <p className="mt-2">La carte réunit bisque, accras, salades, langoustes entières, queues de langouste et deux plateaux. Les références au poids sont facturées par tranche de 100 g.</p>
            <p className="mt-2 text-sm text-muted-foreground">Carte prévisionnelle du 22 octobre 2026. Faites confirmer le prix final, les portions, les allergènes et les possibilités de retrait avant de vous déplacer.</p>
            <a className="mt-4 inline-block font-semibold text-primary underline" href="https://www.langouste-house.com/" target="_blank" rel="noopener noreferrer">Consulter le site de Langouste House</a>
          </section>}

          <section className="mt-12 border-t border-border pt-10" id="catalogue">
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.2em] text-primary">Catalogue</p>
                <h2 className="text-3xl font-black">{isGouteMwen ? 'Les parfums' : 'Les produits'}</h2>
              </div>
              <p className="text-sm text-muted-foreground">
                {isChefMada
                  ? 'Sélection mutualisée disponible uniquement en livraison planifiée sur devis.'
                  : 'Prix et disponibilité confirmés au moment de la commande.'}
              </p>
            </div>

            {menuItems.length > 0 ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4" data-partner-catalogue="true">
                {menuItems.map((item) => (
                  <article
                    key={`${traiteur.slug}-${item.name}`}
                    className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg"
                  >
                    {'isSignature' in item && item.isSignature && <span className="absolute left-3 top-3 z-20 inline-flex items-center gap-1 rounded-full bg-amber-400 px-3 py-1 text-xs font-black text-amber-950 shadow"><Star className="h-3.5 w-3.5 fill-current" /> Produit signature</span>}
                    <ProductThumbnail
                      src={item.image}
                      partnerImage={partnerFallback}
                      productName={item.name}
                      vendorName={traiteur.name}
                      category={item.category}
                      aspectRatio="1 / 1"
                      containerClassName="w-full bg-white"
                      imgClassName="transition-transform duration-500 group-hover:scale-[1.03]"
                      showBadge
                    />
                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className={`${isLangousteHouse ? "" : "line-clamp-2"} min-h-[2.75rem] font-black leading-tight`}>
                          {String(item.name ?? 'Produit local').replace(/^Gouté Mwen\s*[—-]\s*/i, '')}
                        </h3>
                        <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-sm font-black text-primary">
                          {item.price > 0 ? formatEuro(item.price) : 'Devis'}
                          {item.name.includes('prix / 100 g') && <span className="block text-center text-xs font-semibold">/ 100 g</span>}
                        </span>
                      </div>
                      <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">
                        {item.description || 'Description à confirmer avec le prestataire.'}
                      </p>
                      {isChefMada ? (
                        <Link
                          to="/devis"
                          className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-black text-primary-foreground transition hover:bg-primary"
                        >
                          Demander un devis
                        </Link>
                      ) : item.available === false ? (
                        <button
                          type="button"
                          disabled
                          className="mt-auto inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-muted px-3 py-2.5 text-sm font-black text-muted-foreground"
                        >
                          À compléter avec le traiteur
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAddToCart(item)}
                          className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2.5 text-sm font-black text-primary-foreground transition hover:bg-primary"
                        >
                          <ShoppingCart className="h-4 w-4" /> Ajouter
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl bg-muted/30 py-12 text-center">
                <ChefHat className="mx-auto mb-3 h-12 w-12 text-muted-foreground/30" />
                <p className="text-muted-foreground">Le catalogue est en cours de préparation.</p>
              </div>
            )}
          </section>

          <section className="mt-12">
            <ReviewSection traiteurSlug={traiteur.slug} traiteurName={traiteur.name} />
          </section>
        </div>

        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 p-3 backdrop-blur sm:hidden">
          <div className="mx-auto flex max-w-md gap-2">
            {!isChefMada && !isLangousteHouse && (
              <Link to="/panier" className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 font-black text-primary-foreground">
                <ShoppingCart className="h-4 w-4" /> Panier
              </Link>
            )}
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}?text=${devisMessage}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-success px-4 py-3 font-black text-success-foreground"
            >
              <MessageCircle className="h-4 w-4" /> WhatsApp
            </a>
          </div>
        </div>

      </main>
    </Layout>
  );
}

export default TraiteurDetailPage;
