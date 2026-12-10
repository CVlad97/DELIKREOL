import { partnerIdentityUrl } from '../../data/partnerIdentity';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChefHat,
  Gift,
  Heart,
  Leaf,
  MapPin,
  Navigation,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  Utensils,
  Clock3,
} from 'lucide-react';
import { DeliveryAvailability } from '../../components/DeliveryAvailability';
import { Layout } from '../../components/layout/Layout';
import { publicOrdersPaused } from '../../config/publicOrders';
import { martiniqueCommunes } from '../../data/martiniqueCommunes';
import { mockProducts } from '../../data/mockCatalog';
import {
  PUBLIC_HIDDEN_PRODUCT_TRAITEURS,
  PUBLIC_HIDDEN_TRAITEURS,
  formatEuro,
  traiteurSpaces,
} from '../../data/traiteurs';
import { isUsableThumbnail } from '../../services/catalogImageResolver';
import { trackPublicView } from '../../services/metricsService';
import { setPageMeta } from '../../services/seo';
import { calculateDistanceKm, type Coords } from '../../services/geolocation';
import { resolveTraiteurCoords } from '../../services/partnerGeo';

const HOME_PARTNER_ORDER = [
  "Snack Savè Peyi'A",
  'Les Delices de Ninice',
  'Gouté Mwen',
  "Saveurs d'Afrique",
  "Coco's Food",
];

const HOME_PRODUCT_ORDER = [
  'Colombo de poulet',
  'Panini saumon',
  'Jus de maracuja',
  'Riz djon djon',
  'Entrecôte',
  'Crevettes grillées',
];

function publicAsset(path: string) {
  const base = import.meta.env.BASE_URL || '/';
  return `${base}${path.replace(/^\//, '')}`;
}

function safeImage(src?: string | null) {
  return src || publicAsset('branding/hero-tropical.png');
}

export default function HomePage() {
  const navigate = useNavigate();
  const [selectedCommune, setSelectedCommune] = useState('');
  const [geoPosition, setGeoPosition] = useState<Coords | null>(null);
  const [geoFeedback, setGeoFeedback] = useState('');
  const [nearbyProductIndex, setNearbyProductIndex] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const [zoomImage, setZoomImage] = useState<{src: string; name: string} | null>(null);

  useEffect(() => {
    trackPublicView();
    document.title = 'DeliKreol — Traiteurs et cuisine créole en Martinique';
    setPageMeta(
      'DeliKreol — Commandez créole local en Martinique',
      'Commandez des plats créoles maison chez des traiteurs locaux en Martinique. Retrait ou livraison selon disponibilité du partenaire.',
      'DeliKreol, plats créoles Martinique, traiteurs Martinique, livraison repas Martinique'
    );
  }, []);

  const partners = useMemo(() => {
    const visible = traiteurSpaces.filter(
      (partner) => partner.status === 'public confirmé' && !PUBLIC_HIDDEN_TRAITEURS.has(partner.name)
    );
    const selectedOrigin = geoPosition ?? (selectedCommune ? (() => {
      const point = resolveTraiteurCoords(selectedCommune, selectedCommune);
      return point ? { latitude: point.latitude, longitude: point.longitude } : null;
    })() : null);
    const normalizedCommune = selectedCommune.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

    const filtered = visible.filter((partner) => {
      if (!selectedCommune) return true;
      const zone = ((partner.commune || '') + ' ' + (partner.zone || '')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      return zone.includes(normalizedCommune);
    });

    const ordered = HOME_PARTNER_ORDER
      .map((name) => filtered.find((partner) => partner.name === name))
      .filter((partner): partner is NonNullable<typeof partner> => Boolean(partner))
      .concat(filtered.filter((partner) => !HOME_PARTNER_ORDER.includes(partner.name)));

    if (!selectedOrigin) return ordered;
    return [...ordered].sort((a, b) => {
      const aPoint = a.latitude != null && a.longitude != null
        ? { latitude: a.latitude, longitude: a.longitude }
        : resolveTraiteurCoords(a.address, a.commune || a.zone);
      const bPoint = b.latitude != null && b.longitude != null
        ? { latitude: b.latitude, longitude: b.longitude }
        : resolveTraiteurCoords(b.address, b.commune || b.zone);
      const aDistance = aPoint ? calculateDistanceKm(selectedOrigin, aPoint) : Number.POSITIVE_INFINITY;
      const bDistance = bPoint ? calculateDistanceKm(selectedOrigin, bPoint) : Number.POSITIVE_INFINITY;
      return aDistance - bDistance;
    });
  }, [geoPosition, selectedCommune]);

  const spotlightPartner = useMemo(() => {
    return partners.find((partner) => partner.name === 'Les Delices de Ninice') || partners[0] || null;
  }, [partners]);

  const productsNow = useMemo(() => {
    const visible = mockProducts.filter(
      (product) => product.available && !PUBLIC_HIDDEN_PRODUCT_TRAITEURS.has(product.vendor) && isUsableThumbnail(product.image)
    );
    const normalizedCommune = selectedCommune.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const selectedOrigin = geoPosition ?? (selectedCommune ? (() => {
      const point = resolveTraiteurCoords(selectedCommune, selectedCommune);
      return point ? { latitude: point.latitude, longitude: point.longitude } : null;
    })() : null);
    const filtered = visible.filter((product) => {
      if (!selectedCommune) return true;
      const zone = (product.zone || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      return zone.includes(normalizedCommune) || product.vendor.toLowerCase().includes(normalizedCommune);
    });

    const ordered = HOME_PRODUCT_ORDER
      .map((name) => filtered.find((product) => product.name.toLowerCase().includes(name.toLowerCase())))
      .filter((product): product is NonNullable<typeof product> => Boolean(product));
    const featured = filtered.filter((product) => product.featured && !ordered.some((item) => item.id === product.id));
    const others = filtered.filter(
      (product) => !ordered.some((item) => item.id === product.id) && !featured.some((item) => item.id === product.id)
    );
    const result = [...ordered, ...featured, ...others];

    if (!selectedOrigin) return result.slice(0, 4);
    return [...result].sort((a, b) => {
      const aPoint = resolveTraiteurCoords(a.zone, a.zone);
      const bPoint = resolveTraiteurCoords(b.zone, b.zone);
      const aDistance = aPoint ? calculateDistanceKm(selectedOrigin, { latitude: aPoint.latitude, longitude: aPoint.longitude }) : Number.POSITIVE_INFINITY;
      const bDistance = bPoint ? calculateDistanceKm(selectedOrigin, { latitude: bPoint.latitude, longitude: bPoint.longitude }) : Number.POSITIVE_INFINITY;
      return aDistance - bDistance;
    }).slice(0, 4);
  }, [geoPosition, selectedCommune]);

  useEffect(() => {
    setNearbyProductIndex(0);
  }, [productsNow]);

  useEffect(() => {
    if (productsNow.length < 2 || carouselPaused || zoomImage || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = window.setInterval(() => {
      setNearbyProductIndex((current) => (current + 1) % productsNow.length);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [productsNow.length, carouselPaused, zoomImage]);

  const nearbyProduct = productsNow[nearbyProductIndex] || productsNow[0] || null;
  const activePartnerCount = partners.length;
  const availableProductCount = productsNow.length;

  const handleGeolocation = () => {
    if (!navigator.geolocation) {
      setGeoFeedback('Géolocalisation indisponible sur cet appareil.');
      return;
    }

    setGeoFeedback('Recherche de votre position…');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGeoPosition({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        setGeoFeedback('Position détectée. Vérification des livreurs et points relais autour de vous…');
      },
      () => setGeoFeedback('Position non autorisée. Choisissez votre commune pour continuer.'),
      { enableHighAccuracy: false, maximumAge: 300000, timeout: 10000 }
    );
  };

  return (
    <Layout>
      <section className="overflow-hidden bg-[radial-gradient(circle_at_top_left,#fff4df_0%,#fffaf5_38%,#f6fbf5_100%)] text-[#173f32]">
        <div className="border-b border-white/60 bg-[#173f32] px-4 py-2.5 text-center text-sm font-bold text-white shadow-sm">
          <span className="inline-flex items-center gap-2">
            <Clock3 className="h-4 w-4" aria-hidden="true" />
            Préouverture · Le traiteur confirme votre demande avant de préparer.
          </span>
        </div>
        <div className="relative min-h-[480px] border-b border-orange-100/70">
          <img
            src={publicAsset('branding/hero-tropical.png')}
            alt=""
            className="absolute inset-0 z-0 h-full w-full object-cover object-center"
            loading="eager"
            fetchPriority="high"
          />
          <div className="absolute inset-0 z-10 bg-[linear-gradient(90deg,rgba(255,250,245,0.99)_0%,rgba(255,248,237,0.94)_44%,rgba(255,248,237,0.54)_68%,rgba(23,63,50,0.14)_100%)]" />
          <div className="absolute inset-x-0 bottom-0 z-10 h-32 bg-gradient-to-t from-[#fff8ed] to-transparent" />

          <div className="relative z-20 mx-auto grid max-w-[1840px] gap-5 px-5 py-6 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:px-16 lg:py-16">
            <div className="flex max-w-3xl flex-col justify-center">
              <p className="mb-5 inline-flex w-fit items-center gap-2 rounded-full border border-orange-200/80 bg-white/80 px-4 py-2 text-[11px] font-black uppercase tracking-[0.24em] text-[#b74406] shadow-sm backdrop-blur">
                <span className="text-lg">✦</span>
                Retrait chez le traiteur · Livraison selon la commune
              </p>

              <h1 className="max-w-4xl text-4xl font-black leading-[1.02] tracking-[-0.045em] text-[#075846] sm:text-7xl lg:text-[5.7rem]">
                On mange quoi <span className="text-[#d54510]">aujourd’hui ?</span>
              </h1>
              <p className="mt-3 max-w-2xl text-base font-semibold text-[#4b5f55] sm:text-2xl">
                Les saveurs péyi près de chez vous. Composez votre menu, à retirer ou à faire livrer selon disponibilité.
              </p>

              <div className="mt-4 grid max-w-4xl gap-3 rounded-[2rem] bg-white/95 p-2.5 shadow-[0_24px_80px_rgba(70,38,15,0.16)] ring-1 ring-white/80 backdrop-blur-xl md:grid-cols-[1fr_auto_auto]">
                <label className="flex items-center gap-3 rounded-[1.5rem] bg-white px-5 py-4 text-sm font-black text-[#173f32] ring-1 ring-orange-100">
                  <MapPin className="h-5 w-5 text-[#d54510]" aria-hidden="true" />
                  <select
                    className="w-full bg-transparent text-base font-black outline-none"
                    value={selectedCommune}
                    onChange={(event) => {
                      setSelectedCommune(event.target.value);
                      setGeoPosition(null);
                    }}
                    aria-label="Choisir ma commune"
                  >
                    <option value="">Choisir ma commune</option>
                    {martiniqueCommunes.map((commune) => (
                      <option key={commune.name} value={commune.name}>{commune.name}</option>
                    ))}
                  </select>
                </label>

                <Link
                  to={`/catalogue${selectedCommune ? `?commune=${encodeURIComponent(selectedCommune)}` : ''}`}
                  className="inline-flex items-center justify-center gap-3 rounded-[1.5rem] bg-[#cc460f] px-7 py-4 text-base font-black text-white shadow-lg shadow-orange-900/20 transition hover:-translate-y-0.5 hover:bg-[#b83d0c]"
                >
                  {publicOrdersPaused ? 'Découvrir le catalogue' : 'Commander maintenant'}
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </Link>

                <button
                  type="button"
                  onClick={handleGeolocation}
                  className="inline-flex items-center justify-center gap-3 rounded-[1.5rem] bg-white px-6 py-4 text-base font-black text-[#173f32] ring-1 ring-orange-100 transition hover:-translate-y-0.5 hover:ring-[#cc460f]/40"
                >
                  <Navigation className="h-5 w-5 text-[#d54510]" aria-hidden="true" />
                  Géolocalisez-moi
                </button>
              </div>

              {zoomImage && <div role="dialog" aria-modal="true" aria-label={zoomImage.name} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4" onClick={() => setZoomImage(null)} onKeyDown={e => { if(e.key === 'Escape') setZoomImage(null); }}><div className="max-w-3xl" onClick={e => e.stopPropagation()}><button autoFocus type="button" className="mb-2 rounded-full bg-white px-4 py-2 font-bold text-black" onClick={() => setZoomImage(null)}>Fermer ×</button><img src={zoomImage.src} alt={zoomImage.name} className="max-h-[75vh] w-full rounded-xl object-contain" /></div></div>}
              {nearbyProduct && (
                <div className="mt-5 max-w-4xl overflow-hidden rounded-[1.75rem] bg-white/95 shadow-[0_18px_55px_rgba(70,38,15,0.18)] ring-1 ring-orange-100 backdrop-blur" aria-live="polite">
                  <div className="grid min-h-36 grid-cols-[120px_1fr] sm:grid-cols-[180px_1fr]">
                    <button type="button" className="relative min-h-44 overflow-hidden" aria-label={`Agrandir ${nearbyProduct.name}`} onClick={() => setZoomImage({src: safeImage(nearbyProduct.image), name: nearbyProduct.name})}>
                    <img key={nearbyProduct.id} src={safeImage(nearbyProduct.image)} alt={nearbyProduct.name} className="h-full w-full object-cover transition-transform hover:scale-105" />
                    <span className="absolute bottom-2 right-2 rounded-full bg-black/70 px-3 py-1 text-xs text-white">Zoom +</span>
                    </button>
                    <div className="flex min-w-0 flex-col justify-center p-4 sm:p-5">
                      <p className="text-[10px] font-black uppercase tracking-[.18em] text-[#09614f]">
                        {publicOrdersPaused ? 'Découvrir près de chez vous' : 'Commander près de chez vous'}
                      </p>
                      <h2 className="mt-1 truncate text-xl font-black text-[#1e1d1a] sm:text-2xl">{nearbyProduct.name}</h2>
                      <p className="mt-1 text-sm font-bold text-[#6c6157]">
                        {nearbyProduct.vendor} · {nearbyProduct.zone || 'Martinique'}
                      </p>
                      <div className="mt-3 flex items-center justify-between gap-3">
                        <strong className="text-lg text-[#cc460f]">{formatEuro(nearbyProduct.price)}</strong>
                        <button
                          type="button"
                          onClick={() => navigate(`/produit/${nearbyProduct.id}`)}
                          className="inline-flex items-center gap-2 rounded-full bg-[#cc460f] px-4 py-2 text-xs font-black text-white shadow-lg"
                        >
                          Voir le plat <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-center gap-1.5 border-t border-orange-100 py-2" aria-label="Plats proposés">
                    <button type="button" className="mr-2 text-xs font-bold text-[#173f32]" onClick={() => setCarouselPaused(v => !v)}>{carouselPaused ? "Reprendre" : "Pause"}</button>
                    {productsNow.map((product, index) => (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => setNearbyProductIndex(index)}
                        aria-label={`Afficher ${product.name}`}
                        aria-current={index === nearbyProductIndex ? 'true' : undefined}
                        className={`h-2 rounded-full transition-all ${index === nearbyProductIndex ? 'w-7 bg-[#cc460f]' : 'w-2 bg-orange-200'}`}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-6 hidden max-w-2xl gap-3 sm:grid sm:grid-cols-3" aria-label="Indicateurs de lancement DELIKREOL">
                <div className="rounded-2xl bg-white/90 px-4 py-3 shadow-sm ring-1 ring-orange-100">
                  <p className="text-2xl font-black text-[#cc460f]">{activePartnerCount}</p>
                  <p className="text-xs font-black uppercase tracking-wide text-[#4b5f55]">Traiteurs visibles</p>
                </div>
                <div className="rounded-2xl bg-white/90 px-4 py-3 shadow-sm ring-1 ring-orange-100">
                  <p className="text-2xl font-black text-[#cc460f]">{availableProductCount}</p>
                  <p className="text-xs font-black uppercase tracking-wide text-[#4b5f55]">Plats en vitrine</p>
                </div>
                <div className="rounded-2xl bg-white/90 px-4 py-3 shadow-sm ring-1 ring-orange-100">
                  <p className="text-2xl font-black text-[#09614f]">Pilote</p>
                  <p className="text-xs font-black uppercase tracking-wide text-[#4b5f55]">Confirmation traiteur</p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-2 text-xs font-black text-[#173f32] sm:text-sm">
                <span className="rounded-full bg-white/80 px-3 py-2 shadow-sm ring-1 ring-orange-100">🌴 100% esprit péyi</span>
                <span className="rounded-full bg-white/80 px-3 py-2 shadow-sm ring-1 ring-orange-100">🥘 Fait maison</span>
                <span className="rounded-full bg-white/80 px-3 py-2 shadow-sm ring-1 ring-orange-100">📍 Près de chez vous</span>
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                <Link to="/devis" className="inline-flex items-center gap-2 rounded-full bg-[#cc460f] px-4 py-2 text-sm font-black text-white shadow-sm transition hover:-translate-y-0.5" aria-label="Demander un devis traiteur pour un événement ou une entreprise">
                  <ChefHat className="h-4 w-4" aria-hidden="true" /> Devis traiteur &amp; événements
                </Link>
                <Link to="/presentation" className="inline-flex items-center gap-2 rounded-full bg-[#173f32] px-4 py-2 text-sm font-black text-white shadow-sm transition hover:-translate-y-0.5">
                  Voir la démo en 1 minute <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/aide" className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-black text-[#173f32] shadow-sm ring-1 ring-orange-100 transition hover:-translate-y-0.5">
                  {publicOrdersPaused ? 'Une question sur DELIKREOL ?' : 'Besoin d’aide pour commander ?'}
                </Link>
              </div>

              <p className="mt-3 max-w-2xl rounded-2xl bg-white/85 px-4 py-3 text-sm font-bold leading-relaxed text-[#4b5f55] ring-1 ring-orange-100">
                La livraison dépend du traiteur et de votre adresse. Les frais et le créneau sont confirmés avant la commande.
              </p>

              {geoFeedback && <p className="mt-3 text-sm font-semibold text-[#4b5f55]">{geoFeedback}</p>}
              <DeliveryAvailability commune={selectedCommune} coords={geoPosition} />

              <div className="mt-7 grid gap-3 text-sm font-bold text-[#294d41] sm:grid-cols-3">
                <div className="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/80 p-3 shadow-sm backdrop-blur">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-[#09614f] text-white"><Leaf className="h-5 w-5" /></span>
                  Des traiteurs de Martinique
                </div>
                <div className="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/80 p-3 shadow-sm backdrop-blur">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-[#09614f] text-white"><Truck className="h-5 w-5" /></span>
                  Retrait chez le traiteur
                </div>
                <div className="flex items-center gap-3 rounded-2xl border border-white/70 bg-white/80 p-3 shadow-sm backdrop-blur">
                  <span className="grid h-11 w-11 place-items-center rounded-full bg-[#09614f] text-white"><Heart className="h-5 w-5" /></span>
                  Des menus créoles à composer
                </div>
              </div>
            </div>

            <div className="relative hidden min-h-[440px] items-center justify-center lg:flex">
              {nearbyProduct && <article className="w-full max-w-xl overflow-hidden rounded-[2rem] bg-[#173f32] p-3 text-white shadow-2xl">
                <button type="button" className="relative block w-full overflow-hidden rounded-[1.5rem]" onClick={() => setZoomImage({src: safeImage(nearbyProduct.image), name: nearbyProduct.name})} aria-label={`Voir en gros plan ${nearbyProduct.name}`}>
                  <img src={safeImage(nearbyProduct.image)} alt={nearbyProduct.name} className="aspect-[4/3] w-full object-cover" />
                  <span className="absolute bottom-3 right-3 rounded-full bg-black/70 px-4 py-2 text-sm">Zoom +</span>
                </button>
                <div className="flex items-center justify-between gap-3 p-4"><div><p className="text-sm text-white/80">{nearbyProduct.vendor}</p><h2 className="text-2xl font-black">{nearbyProduct.name}</h2></div><Link to={`/produit/${nearbyProduct.id}`} className="rounded-full bg-[#cc460f] px-4 py-3 font-bold text-white">{formatEuro(nearbyProduct.price)}</Link></div>
                <div className="flex justify-center gap-3 pb-3"><button type="button" onClick={() => setNearbyProductIndex(i => (i + productsNow.length - 1) % productsNow.length)} aria-label="Plat précédent">←</button><button type="button" onClick={() => setCarouselPaused(v => !v)}>{carouselPaused ? 'Reprendre' : 'Pause'}</button><button type="button" onClick={() => setNearbyProductIndex(i => (i + 1) % productsNow.length)} aria-label="Plat suivant">→</button></div>
              </article>}
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-[1840px] px-5 pb-12 sm:px-8 lg:px-16">
              <section aria-label="Partenaire pilote mis en avant" className="mt-5 max-w-3xl overflow-hidden rounded-[1.5rem] border border-orange-200 bg-white shadow-sm">
                <div className="grid grid-cols-1 sm:grid-cols-[170px_1fr]">
                  <img src={publicAsset('vendors/langouste-house/bandeau-original.jpg')} alt="Logo Langouste House" loading="lazy" className="h-44 w-full bg-white object-contain p-3 sm:h-full"/>
                  <div className="space-y-2 p-4 sm:p-5">
                    <p className="text-xs font-black uppercase tracking-widest text-[#b84313]">Traiteur et mareyage · offre sur devis</p>
                    <h2 className="text-xl font-black text-[#173f32]">Langouste House · Schœlcher</h2>
                    <p className="text-sm text-[#4b5f55]">Langoustes grillées ou pochées, traiteur et demandes pour événements ou professionnels. Disponibilités, tarifs et livraison à confirmer par l'exploitant.</p>
                    <div className="flex flex-wrap gap-2">
                      <Link to="/traiteur/langouste-house" className="inline-flex rounded-xl bg-[#173f32] px-4 py-2 text-sm font-bold text-white">Découvrir la fiche</Link>
                      <Link to="/devis" className="inline-flex rounded-xl bg-[#cc460f] px-4 py-2 text-sm font-bold text-white">Demander un devis</Link>
                    </div>
                  </div>
                </div>
              </section>

          <section className="pt-8">
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <h2 className="text-3xl font-black text-[#1e1d1a] sm:text-4xl">Nos traiteurs partenaires</h2>
                <p className="mt-1 text-lg font-semibold text-[#6c6157]">Des artisans locaux, passionnés et engagés</p>
              </div>
              <Link to="/traiteurs" className="inline-flex items-center gap-2 text-sm font-black text-[#cc460f]">
                Voir tous les traiteurs <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
              {partners.map((partner) => (
                <Link
                  key={partner.slug}
                  to={`/traiteur/${partner.slug}`}
                  className="group overflow-hidden rounded-[1.6rem] bg-white shadow-sm ring-1 ring-orange-100 transition hover:-translate-y-1 hover:shadow-xl"
                >
                  <div className="relative h-44 overflow-hidden">
                    <img src={safeImage(partner.heroImage || partner.galleryImages[0])} alt={partner.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
                    <span className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-black text-[#1e1d1a] shadow-sm">
                      <MapPin className="h-3.5 w-3.5" /> {partner.commune || partner.zone}
                    </span>
                    {partnerIdentityUrl(partner.slug) ? (
                      <span className="absolute bottom-3 right-3 flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border-2 border-white bg-white p-2 shadow-xl" aria-label={`Logo de ${partner.name}`}>
                        <img src={partnerIdentityUrl(partner.slug)!} alt={`Identité visuelle de ${partner.name}`} className="h-full w-full object-contain" loading="lazy" />
                      </span>
                    ) : (
                      <span className="absolute bottom-3 right-3 flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-white bg-[#173f32] px-1 text-center text-xl font-black text-white shadow-xl" aria-label={`Identité visuelle de ${partner.name}`}>
                        {partner.name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="p-5 pt-7">
                    {(partner.portraitImage || partnerIdentityUrl(partner.slug) || partner.heroImage) && <img src={partner.portraitImage || partnerIdentityUrl(partner.slug) || partner.heroImage || undefined} alt={partner.portraitImage ? `Portrait de ${partner.name}` : `Visuel de ${partner.name}`} className={`mb-3 h-16 w-16 rounded-full ring-2 ring-orange-100 ${partner.portraitImage ? 'object-cover' : 'bg-white object-contain p-1'}`} loading="lazy" onError={e => { const img = e.currentTarget; const fallback = partnerIdentityUrl(partner.slug) || partner.heroImage; if (fallback && img.getAttribute('src') !== fallback) { img.src = fallback; img.alt = `Visuel de ${partner.name}`; img.className = 'mb-3 h-16 w-16 rounded-full bg-white object-contain p-1 ring-2 ring-orange-100'; } else { img.style.display = 'none'; } }} />}
                    <h3 className="text-xl font-black tracking-tight text-[#173f32] transition group-hover:text-[#cc460f]">{partner.name}</h3>
                    <p className="mt-1 min-h-[44px] line-clamp-2 text-sm font-semibold leading-relaxed text-[#6c6157]">{partner.offer}</p>
                    {partner.slug === 'goute-mwen' && <p className="mt-1 text-xs text-[#6c6157]">Illustration fournie · IA</p>}
                    <p className="mt-4 text-sm font-black text-[#cc460f]">{partner.startingAt > 0 ? `À partir de ${formatEuro(partner.startingAt)}` : 'Sur devis'}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <section className="mt-5 grid gap-6 xl:grid-cols-[0.83fr_1fr]">
            {spotlightPartner && (
              <article className="rounded-[2rem] bg-[#eef8ea] p-4 shadow-sm ring-1 ring-emerald-100 sm:p-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-2xl font-black text-[#09614f]"><span>👑</span> Traiteur à l’honneur</h2>
                  <span className="hidden rounded-2xl bg-[#0b7f63] px-4 py-3 text-sm font-black text-white shadow-lg sm:inline-flex"><Gift className="mr-2 h-4 w-4" /> Bons repas à gagner !</span>
                </div>

                <div className="grid gap-5 sm:grid-cols-[260px_1fr]">
                  <img src={safeImage(spotlightPartner.heroImage || spotlightPartner.galleryImages[0])} alt={spotlightPartner.name} className="h-48 w-full rounded-[1.4rem] object-cover sm:h-full" loading="lazy" />
                  <div className="flex flex-col justify-center">
                    <h3 className="text-2xl font-black text-[#173f32]">{spotlightPartner.name}</h3>
                    <p className="mt-1 max-w-lg text-base font-semibold leading-relaxed text-[#4b5f55]">{spotlightPartner.description}</p>
                    <div className="mt-4 flex flex-wrap items-center gap-4 text-sm font-bold text-[#294d41]">
                      <span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4 text-[#09614f]" /> {spotlightPartner.zone}</span>
                      <span className="inline-flex items-center gap-2"><Utensils className="h-4 w-4 text-[#09614f]" /> 30-50 plats/jour</span>
                      <span className="inline-flex items-center gap-2"><Star className="h-4 w-4 fill-[#f5a524] text-[#f5a524]" /> Avis vérifiés à venir</span>
                    </div>
                    <div className="mt-6 flex flex-wrap gap-3">
                      <Link to={`/traiteur/${spotlightPartner.slug}`} className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#cc460f]/30 bg-white px-5 py-3 text-sm font-black text-[#cc460f] transition hover:bg-[#cc460f] hover:text-white">
                        Découvrir ce traiteur <ArrowRight className="h-4 w-4" />
                      </Link>
                      <Link to="/devenir-partenaire" className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-sm font-black text-[#09614f] ring-1 ring-emerald-100">
                        Devenir partenaire
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            )}

            <section className="rounded-[2rem] bg-[#fff8ed]">
              <div className="mb-3 flex items-end justify-between gap-4">
                <div>
                  <h2 className="text-3xl font-black text-[#1e1d1a]">{publicOrdersPaused ? 'À découvrir au catalogue' : 'À commander maintenant'}</h2>
                  <p className="text-base font-semibold text-[#6c6157]">Les meilleures ventes et plats disponibles dès le haut de page</p>
                </div>
                <Link to="/catalogue" className="inline-flex items-center gap-2 text-sm font-black text-[#cc460f]">
                  Voir tout le catalogue <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {productsNow.map((product) => (
                  <article key={product.id} className="group overflow-hidden rounded-[1.4rem] bg-white shadow-sm ring-1 ring-orange-100 transition hover:-translate-y-1 hover:shadow-xl">
                    <button type="button" onClick={() => navigate(`/produit/${product.id}`)} className="block w-full text-left">
                      <img src={safeImage(product.image)} alt={product.name} className="h-44 w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
                    </button>
                    <div className="relative p-4">
                      <p className="text-[10px] font-black uppercase tracking-widest text-[#cc460f]">{product.category}</p>
                      <h3 className="mt-1 line-clamp-2 min-h-[42px] text-base font-black leading-tight text-[#1e1d1a]">{product.name}</h3>
                      <p className="mt-1 text-sm font-black text-[#cc460f]">{formatEuro(product.price)}</p>
                      <button
                        type="button"
                        onClick={() => navigate(`/produit/${product.id}`)}
                        className="absolute bottom-4 right-4 grid h-10 w-10 place-items-center rounded-full bg-[#cc460f] text-white shadow-lg transition hover:scale-105"
                        aria-label={`${publicOrdersPaused ? 'Découvrir' : 'Commander'} ${product.name}`}
                      >
                        <Plus className="h-5 w-5" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </section>

          <section className="mt-10 overflow-hidden rounded-[2.25rem] bg-[linear-gradient(135deg,#173f32_0%,#0a6b55_100%)] p-6 text-white shadow-[0_24px_70px_rgba(23,63,50,0.22)] sm:p-8">
            <div className="grid gap-6 lg:grid-cols-[1.3fr_.7fr] lg:items-center">
              <div>
                <p className="text-xs font-black uppercase tracking-[.2em] text-emerald-200">Approvisionnement local — pilote KopéAgri</p>
                <h2 className="mt-2 text-3xl font-black sm:text-4xl">Du producteur au traiteur, avec une origine mieux tracée</h2>
                <p className="mt-3 max-w-3xl text-base font-semibold leading-relaxed text-emerald-50/90">
                  DELIKREOL teste sa complémentarité avec KopéAgri & Pêche Caraïbes pour aider les traiteurs à identifier des produits locaux disponibles, rapprocher les volumes et organiser progressivement collecte, traçabilité et approvisionnement.
                </p>
                <div className="mt-5 flex flex-wrap gap-2 text-sm font-bold">
                  <span className="rounded-full bg-white/10 px-4 py-2">🌱 Producteurs & pêcheurs</span>
                  <span className="rounded-full bg-white/10 px-4 py-2">📦 Lots & volumes</span>
                  <span className="rounded-full bg-white/10 px-4 py-2">🔎 Traçabilité</span>
                  <span className="rounded-full bg-white/10 px-4 py-2">🥘 Débouché traiteurs</span>
                </div>
              </div>
              <div className="rounded-[1.5rem] bg-white p-5 text-[#173f32]">
                <p className="text-xs font-black uppercase tracking-widest text-[#09614f]">Circuit pilote</p>
                <p className="mt-3 font-black">Producteur → KopéAgri → Traiteur DELIKREOL → Client</p>
                <p className="mt-2 text-sm font-semibold text-[#5c6f66]">Les conditions commerciales, sanitaires, logistiques et contractuelles doivent être validées avant généralisation.</p>
                <a href="https://cvlad97.github.io/kopeagri-caraibes/" target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#09614f] px-5 py-3 text-sm font-black text-white">
                  Découvrir KopéAgri <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            </div>
          </section>

          <section id="services-numeriques" className="mt-8 rounded-[2rem] bg-white p-6 ring-1 ring-emerald-100 sm:p-8">
            <p className="text-xs font-black uppercase tracking-widest text-[#09614f]">Services professionnels · IKABAY SOURCING</p>
            <h2 className="mt-2 text-3xl font-black text-[#173f32]">Votre activité mérite son propre site internet</h2>
            <p className="mt-3 text-[#5c6f66]">Traiteurs, restaurateurs, artisans et commerçants : développez votre présence numérique avec un accompagnement adapté à votre activité.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {['Création de sites vitrines', 'Menus et catalogues numériques', 'Commande en ligne et click & collect', 'WhatsApp Business et relation client', 'Automatisation des tâches', 'Hébergement et maintenance'].map(service => <div key={service} className="rounded-xl bg-emerald-50 p-4 font-bold text-[#173f32]">{service}</div>)}
            </div>
            <p className="mt-4 text-sm text-[#5c6f66]">Prestations sur devis personnalisé. Intégration de la livraison selon couverture et conditions validées.</p>
            <a href="https://wa.me/596696653589?text=Bonjour%2C%20je%20souhaite%20un%20devis%20pour%20un%20service%20num%C3%A9rique." className="mt-5 inline-flex rounded-full bg-[#09614f] px-5 py-3 font-bold text-white">Demander mon devis</a>
          </section>

          <section className="mt-8 grid gap-4 rounded-[2rem] bg-white/90 p-5 shadow-[0_18px_60px_rgba(70,38,15,0.08)] ring-1 ring-orange-100/70 backdrop-blur md:grid-cols-3">
            <div className="flex items-start gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-orange-100 text-[#cc460f]"><ShoppingBag className="h-6 w-6" /></span>
              <div>
                <h3 className="font-black text-[#173f32]">Commande rapide</h3>
                <p className="mt-1 text-sm font-semibold text-[#6c6157]">Sélectionnez votre commune, composez votre plat et confirmez la demande.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-emerald-100 text-[#09614f]"><ShieldCheck className="h-6 w-6" /></span>
              <div>
                <h3 className="font-black text-[#173f32]">Validation partenaire</h3>
                <p className="mt-1 text-sm font-semibold text-[#6c6157]">Les disponibilités, horaires et options de livraison restent confirmés par le traiteur.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-orange-100 text-[#cc460f]"><ChefHat className="h-6 w-6" /></span>
              <div>
                <h3 className="font-black text-[#173f32]">Cuisine locale</h3>
                <p className="mt-1 text-sm font-semibold text-[#6c6157]">Une vitrine claire pour les snacks, traiteurs, livreurs et points relais de Martinique.</p>
              </div>
            </div>
          </section>
        </div>
      </section>
    </Layout>
  );
}
