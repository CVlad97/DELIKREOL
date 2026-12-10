import { useEffect, useState } from'react';
import { Link } from'react-router-dom';
import {
 ShoppingCart, ChefHat, Truck, MapPin, FileText,
 Target, AlertTriangle, ImageOff, Package, CheckCircle2,
 DollarSign, CalendarDays, Users, Bike,
} from'lucide-react';
import { PARTNER_PLANS } from'../../services/pricing';
import { isDemoMode, supabase } from'../../lib/supabase';

function loadFromStorage(key: string): any[] {
 try { return JSON.parse(localStorage.getItem(key) ||'[]'); }
 catch { return []; }
}

function formatMetric(value: number | null) {
 return value ?? '—';
}

/* ─── Composant candidatures récentes ─── */
type LatestApplication = {
 id: string;
 businessName: string;
 contactName: string;
 commune: string;
 phone: string;
 createdAt: string;
 kind: 'partner' | 'driver' | 'relay';
};

function LatestApplications() {
 const [apps, setApps] = useState<LatestApplication[]>([]);
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);

 useEffect(() => {
 const load = async () => {
 const [partners, drivers, relays] = await Promise.all([
 supabase.from('partner_applications').select('id,business_name,contact_name,commune,phone,created_at').order('created_at', { ascending: false }).limit(5),
 supabase.from('driver_applications').select('id,name,commune,phone,created_at').order('created_at', { ascending: false }).limit(5),
 supabase.from('relay_point_applications').select('id,business_name,manager_name,commune,phone,created_at').order('created_at', { ascending: false }).limit(5),
 ]);

 const failed = [partners, drivers, relays].filter((result) => result.error).length;
 setError(failed ? (failed === 3 ? 'Impossible de charger les candidatures.' : 'Certaines candidatures sont temporairement indisponibles.') : null);
 setLoading(false);

 const combined: LatestApplication[] = [
 ...(partners.data || []).map((app) => ({ id: app.id, businessName: app.business_name || 'Partenaire', contactName: app.contact_name || '', commune: app.commune || '', phone: app.phone || '', createdAt: app.created_at, kind: 'partner' as const })),
 ...(drivers.data || []).map((app) => ({ id: app.id, businessName: app.name || 'Livreur', contactName: app.name || '', commune: app.commune || '', phone: app.phone || '', createdAt: app.created_at, kind: 'driver' as const })),
 ...(relays.data || []).map((app) => ({ id: app.id, businessName: app.business_name || 'Point relais', contactName: app.manager_name || '', commune: app.commune || '', phone: app.phone || '', createdAt: app.created_at, kind: 'relay' as const })),
 ];
 setApps(combined.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5));
 };
 void load();
 const interval = window.setInterval(() => void load(), 30000);
 return () => window.clearInterval(interval);
 }, []);

 if (loading) return <p className="text-sm text-muted-foreground">Chargement des candidatures…</p>;

 if (apps.length === 0) {
 if (error) return <p role="alert" className="text-sm text-destructive">{error}</p>;
 return <p className="text-sm text-muted-foreground italic">Aucune candidature pour le moment</p>;
 }

 return (
 <div className="space-y-3">
 {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
 {apps.map((app) => (
 <div key={`${app.kind}-${app.id}`} className="text-sm p-3 bg-muted rounded-xl flex items-center justify-between gap-2">
 <div className="min-w-0 flex-1">
 <p className="font-semibold text-foreground truncate">{app.businessName}</p>
 <p className="text-xs text-muted-foreground truncate">
 {app.kind === 'partner' ? 'Partenaire' : app.kind === 'driver' ? 'Livreur' : 'Point relais'}
 {app.contactName ? ` • ${app.contactName}` : ''}{app.commune ? ` • ${app.commune}` : ''}{app.phone ? ` • ${app.phone}` : ''}
 </p>
 </div>
 <span className="text-[10px] text-muted-foreground whitespace-nowrap shrink-0">
 {new Date(app.createdAt).toLocaleDateString('fr-FR')}
 </span>
 </div>
 ))}
 <Link
 to="/admin/applications"
 className="mt-3 inline-block text-xs text-primary font-semibold hover:underline"
 >
 Voir toutes les candidatures →
 </Link>
 </div>
 );
}

export function AdminDashboard() {
 const [stats, setStats] = useState<Record<'orders' | 'cateringRequests' | 'partnerApplications' | 'driverApplications' | 'relayApplications' | 'leads', number | null>>({
 orders: null, cateringRequests: null, partnerApplications: null,
 driverApplications: null, relayApplications: null, leads: null,
 });
 const [liveStats, setLiveStats] = useState<Record<'ordersToday' | 'orderValueMonth' | 'activePartners' | 'totalPartners' | 'partnersToVerify' | 'ongoingDeliveries', number | null>>({
 ordersToday: null, orderValueMonth: null, activePartners: null, totalPartners: null, partnersToVerify: null, ongoingDeliveries: null,
 });
 const [countsUnavailable, setCountsUnavailable] = useState(false);
 const [liveUnavailable, setLiveUnavailable] = useState(false);
 const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
 const [releaseVersion, setReleaseVersion] = useState('chargement…');
 const [catalogStats, setCatalogStats] = useState<{ total: number; withoutDescription: number; withoutPrice: number; complete: number } | null>(null);

 useEffect(() => {
 document.title ='Dashboard Admin — DeliKreol';
 void fetch('/release.json', { cache: 'no-store' })
   .then((response) => response.ok ? response.json() : Promise.reject(new Error('release unavailable')))
   .then((payload: { release?: string; commit?: string }) => setReleaseVersion(payload.release || payload.commit || 'inconnue'))
   .catch(() => setReleaseVersion('inconnue'));
 const loadCounts = async () => {
 const [orders, catering, partners, drivers, relays, leads] = await Promise.all([
 supabase.from('orders').select('id', { count: 'exact', head: true }),
 supabase.from('catering_requests').select('id', { count: 'exact', head: true }),
 supabase.from('partner_applications').select('id', { count: 'exact', head: true }),
 supabase.from('driver_applications').select('id', { count: 'exact', head: true }),
 supabase.from('relay_point_applications').select('id', { count: 'exact', head: true }),
 supabase.from('leads').select('id', { count: 'exact', head: true }),
 ]);
 setCountsUnavailable([orders, catering, partners, drivers, relays, leads].some((response) => response.error || response.count == null));
 setStats({
 orders: orders.error && isDemoMode ? loadFromStorage('delikreol_orders').length : orders.count,
 cateringRequests: catering.error && isDemoMode ? loadFromStorage('delikreol_catering_requests').length : catering.count,
 partnerApplications: partners.error && isDemoMode ? loadFromStorage('delikreol_partner_applications').length : partners.count,
 driverApplications: drivers.error && isDemoMode ? loadFromStorage('delikreol_driver_applications').length : drivers.count,
 relayApplications: relays.error && isDemoMode ? loadFromStorage('delikreol_relay_applications').length : relays.count,
 leads: leads.error && isDemoMode ? loadFromStorage('delikreol_leads').length : leads.count,
 });
 };
 void loadCounts();
 const interval = window.setInterval(() => void loadCounts(), 30000);
 const onVisible = () => { if (document.visibilityState === 'visible') void loadCounts(); };
 document.addEventListener('visibilitychange', onVisible);
 return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', onVisible); };
 }, []);

 useEffect(() => {
   let active = true;
   const loadLiveStats = async () => {
     const now = new Date();
     const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
     const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
     const [todayRes, monthRes, vendorsRes, deliveriesRes, productsRes] = await Promise.all([
       supabase.from('orders').select('id', { count: 'exact', head: true }).gte('created_at', startOfDay),
       supabase.from('orders').select('total_amount', { count: 'exact' }).gte('created_at', startOfMonth),
       supabase.from('vendors').select('id,status,is_public,is_active,is_demo', { count: 'exact' }),
       supabase.from('deliveries').select('id', { count: 'exact', head: true }).in('status', ['assigned', 'accepted', 'in_progress', 'picked_up', 'en_route']),
       supabase.from('products').select('id, description, price', { count: 'exact' }),
     ]);
     if (!active) return;
     const monthOrders = monthRes.data ?? [];
     const completeOrderValue = !monthRes.error && monthRes.count === monthOrders.length;
     const orderValue = completeOrderValue
       ? monthOrders.reduce((sum, row) => sum + Number(row.total_amount ?? 0), 0)
       : null;
     const vendorRows = vendorsRes.data ?? [];
     const eligiblePartners = vendorRows.filter((vendor) => !vendor.is_demo);
     const activePublicPartners = eligiblePartners.filter((vendor) => vendor.is_active && vendor.is_public && vendor.status === 'verified');
     const completeVendors = !vendorsRes.error && vendorsRes.count === vendorRows.length;
     const catalog = productsRes.data ?? [];
     const completeCatalog = !productsRes.error && productsRes.count === catalog.length;
     const partial = [todayRes, deliveriesRes].some((result) => result.error || result.count == null)
       || !completeOrderValue || !completeVendors || !completeCatalog;
     setLiveUnavailable(partial);
     setLiveStats({
       ordersToday: todayRes.error ? null : todayRes.count,
       orderValueMonth: orderValue,
       activePartners: completeVendors ? activePublicPartners.length : null,
       totalPartners: completeVendors ? eligiblePartners.length : null,
       partnersToVerify: completeVendors ? eligiblePartners.length - activePublicPartners.length : null,
       ongoingDeliveries: deliveriesRes.error ? null : deliveriesRes.count,
     });
     if (completeCatalog) {
       const hasDescription = (product: (typeof catalog)[number]) => Boolean(product.description && product.description.trim().length >= 10);
       const hasPrice = (product: (typeof catalog)[number]) => product.price != null && Number(product.price) > 0;
       setCatalogStats({
         total: catalog.length,
         withoutDescription: catalog.filter((product) => !hasDescription(product)).length,
         withoutPrice: catalog.filter((product) => !hasPrice(product)).length,
         complete: catalog.filter((product) => hasDescription(product) && hasPrice(product)).length,
       });
     } else {
       setCatalogStats(null);
     }
     if (!partial) setLastRefresh(new Date());
   };
   void loadLiveStats();
   const interval = window.setInterval(() => void loadLiveStats(), 30000);
   const onVisible = () => { if (document.visibilityState === 'visible') void loadLiveStats(); };
   document.addEventListener('visibilitychange', onVisible);
   return () => {
     active = false;
     window.clearInterval(interval);
     document.removeEventListener('visibilitychange', onVisible);
   };
 }, []);

 // Audit live depuis les données réelles
 const productsSansDescription = catalogStats?.withoutDescription ?? null;
 const productsSansPrix = catalogStats?.withoutPrice ?? null;
 const partenairesActifs = liveStats.activePartners;
 const partenairesAVerifier = liveStats.partnersToVerify;
 const totalPartenaires = liveStats.totalPartners;
 const totalProduits = catalogStats?.total ?? null;

 const cards = [
 { label:'Commandes', value: stats.orders, icon: ShoppingCart, color:'text-blue-600 bg-blue-50', link:'/admin/commandes' },
 { label:'Devis traiteur', value: stats.cateringRequests, icon: FileText, color:'text-purple-600 bg-purple-50', link:'/admin/devis' },
 { label:'Candidatures partenaires', value: stats.partnerApplications, icon: ChefHat, color:'text-primary bg-primary/[0.08]', link:'/admin/applications' },
 { label:'Candidatures livreurs', value: stats.driverApplications, icon: Truck, color:'text-success bg-success/10', link:'/admin/livreurs' },
 { label:'Candidatures relais', value: stats.relayApplications, icon: MapPin, color:'text-amber-600 bg-muted', link:'/admin/points-relais' },
 { label:'Leads', value: stats.leads, icon: Target, color:'text-indigo-600 bg-indigo-50', link:'/admin/leads' },
 ];

 /* Cartes alimentées par les données disponibles */
 const quickCards = [
 { label:'Commandes aujourd\'hui', value: liveStats.ordersToday, icon: CalendarDays, color:'text-blue-600 bg-blue-50' },
 { label:'Montant brut des commandes du mois', value: liveStats.orderValueMonth == null ? null : `${liveStats.orderValueMonth.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}`, icon: DollarSign, color:'text-success bg-success/10' },
 { label:'Partenaires actifs', value: liveStats.activePartners, icon: Users, color:'text-primary bg-primary/[0.08]' },
 { label:'Livraisons en cours', value: liveStats.ongoingDeliveries, icon: Bike, color:'text-purple-600 bg-purple-50' },
 ];

 return (
 <div>
 <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-display font-bold">Vue d'ensemble</h1><p className="mt-1 text-xs text-muted-foreground">Données Supabase en direct · actualisation automatique toutes les 30 s</p></div><div className="flex flex-wrap gap-2"><span className="rounded-full border bg-card px-3 py-1 text-[11px] font-bold text-muted-foreground">Version {releaseVersion}</span><span className="rounded-full border bg-card px-3 py-1 text-[11px] font-bold text-muted-foreground">{lastRefresh ? `Mis à jour ${lastRefresh.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'Synchronisation…'}</span></div></div>

 {(countsUnavailable || liveUnavailable) && (
 <p role="alert" className="mb-4 text-sm text-destructive">Certaines données sont temporairement indisponibles. L’actualisation se poursuit automatiquement.</p>
 )}

 {/* Quick stats — 4 cartes clés */}
 <h2 className="sectionTitle text-lg font-display font-bold mb-3 text-foreground">Aperçu du jour</h2>
 <div className="cardGrid grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
 {quickCards.map(card => (
 <div key={card.label} className="card bg-card rounded-2xl border border-border/50 p-5">
 <div className="flex items-center gap-3 mb-2">
 <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${card.color}`}>
 <card.icon className="w-5 h-5" />
 </div>
 <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{card.label}</span>
 </div>
 <p className="text-2xl font-black text-foreground">{card.value ?? '—'}</p>
 </div>
 ))}
 </div>

 {/* Stats cards */}
 <h2 className="sectionTitle text-lg font-display font-bold mb-3 text-foreground">Toutes les données</h2>
 <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
 {cards.map(card => (
 <Link key={card.label} to={card.link} className="bg-card rounded-xl border p-5 hover:shadow-elegant transition-shadow group">
 <div className="flex items-center justify-between mb-3">
 <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${card.color}`}>
 <card.icon className="w-5 h-5" />
 </div>
 <span className="text-3xl font-bold">{card.value ?? '—'}</span>
 </div>
 <p className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">{card.label}</p>
 </Link>
 ))}
 </div>

 {/* Catalogue & Partenaires audit */}
 <div className="grid md:grid-cols-2 gap-4 mb-8">
 {/* Produits */}
 <div className="bg-white rounded-xl border p-5">
 <h2 className="font-semibold flex items-center gap-2 mb-3">
 <Package className="w-5 h-5 text-primary" />
 Produits au catalogue
 </h2>
 <div className="space-y-2 text-sm">
 <div className="flex justify-between"><span>Total produits</span><span className="font-bold">{formatMetric(totalProduits)}</span></div>
 <div className="flex justify-between text-amber-600"><span>⚠️ Descriptions à valider</span><span>{formatMetric(productsSansDescription)}</span></div>
 <div className="flex justify-between text-red-600"><span>❌ Prix à confirmer</span><span>{formatMetric(productsSansPrix)}</span></div>
 <div className="flex justify-between text-success"><span>✅ Produits OK</span><span>{formatMetric(catalogStats?.complete ?? null)}</span></div>
 </div>
 <Link to="/admin/catalogue" className="mt-3 inline-block text-xs text-primary font-semibold hover:underline">Gérer le catalogue →</Link>
 </div>

 {/* Partenaires */}
 <div className="bg-white rounded-xl border p-5">
 <h2 className="font-semibold flex items-center gap-2 mb-3">
 <ChefHat className="w-5 h-5 text-primary" />
 Partenaires
 </h2>
 <div className="space-y-2 text-sm">
 <div className="flex justify-between"><span>Total partenaires</span><span className="font-bold">{formatMetric(totalPartenaires)}</span></div>
 <div className="flex justify-between text-success"><span>✅ Publiés</span><span>{formatMetric(partenairesActifs)}</span></div>
 <div className="flex justify-between text-amber-600"><span>⚠️ À vérifier</span><span>{formatMetric(partenairesAVerifier)}</span></div>
 <div className="flex justify-between"><span>Forfaits disponibles</span><span className="font-bold">{PARTNER_PLANS.length}</span></div>
 </div>
 <Link to="/admin/partenaires" className="mt-3 inline-block text-xs text-primary font-semibold hover:underline">Voir les partenaires →</Link>
 </div>
 </div>

 {/* Dernières candidatures partenaires */}
 <div className="bg-white rounded-xl border p-5 mb-8">
 <h2 className="font-semibold flex items-center gap-2 mb-3">
 <FileText className="w-5 h-5 text-primary" />
 Dernières candidatures
 </h2>
 <LatestApplications />
 </div>

 {/* Alerts */}
 <div className="bg-muted border border-input rounded-xl p-5">
 <h2 className="font-semibold text-muted-foreground flex items-center gap-2 mb-3">
 <AlertTriangle className="w-5 h-5" />
 Actions à faire
 </h2>
 <ul className="space-y-2 text-sm text-muted-foreground">
 {productsSansDescription != null && productsSansDescription > 0 && (
 <li className="flex items-center gap-2"><ImageOff className="w-4 h-4" />{productsSansDescription} produit(s) sans description complète</li>
 )}
 {productsSansPrix != null && productsSansPrix > 0 && (
 <li className="flex items-center gap-2"><AlertTriangle className="w-4 h-4" />{productsSansPrix} produit(s) sans prix défini</li>
 )}
 {partenairesAVerifier != null && partenairesAVerifier > 0 && (
 <li className="flex items-center gap-2"><ChefHat className="w-4 h-4" />{partenairesAVerifier} partenaire(s) à vérifier avant publication</li>
 )}
 {partenairesActifs != null && <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-success" />{partenairesActifs} partenaire(s) publié(s) et actif(s)</li>}
 </ul>
 </div>
 </div>
 );
}

export default AdminDashboard;
