import { useState, useMemo, useEffect, useRef } from'react';
import { useTranslation } from'react-i18next';
import { Link } from'react-router-dom';
import { validateMartiniquePhone, PHONE_ERROR_MESSAGE } from'../../utils/phone';
import { validateEmail } from'../../utils/validation';
import { DELIVERY_FEES, minimumBasketByDistance, remainingToMinimum } from'../../services/pricing';
import { generateOrderId } from'../../utils/orderId';
import { trackPublicView } from'../../services/metricsService';
import { setPageMeta } from'../../services/seo';
import {
 ShoppingCart,
 Plus,
 Minus,
 Trash2,
 MessageCircle,
 MapPin,
 ChefHat,
 Clock,
 Info,
 ArrowLeft,
 Truck,
 Store,
 CheckCircle2,
 AlertCircle,
 FileText,
 CreditCard,
 Banknote,
 Landmark,
 Wallet,
 Copy,
} from'lucide-react';
import { QRCodeSVG } from'qrcode.react';
import { Layout } from'../../components/layout/Layout';
import { useCart } from'../../contexts/CartContext';
import { useToast } from'../../contexts/ToastContext';
import {
 PAYMENT_PROVIDERS,
 buildPaymentReference,
 getPaymentProvider,
 isCustomerSelectablePaymentProvider,
 type PaymentProviderId,
} from'../../config/paymentProviders';
import {
 martiniqueCommunes,
 normalizeCommuneQuery,
} from'../../data/martiniqueCommunes';
import { OrderSummaryByPartner, groupItemsByPartner } from'../../components/OrderSummaryByPartner';
import { isSupabaseConfigured, supabase } from'../../lib/supabase';
import type { Product } from'../../lib/supabase';
import { formatMenuSelection } from'../../types/menu';

interface CartItem extends Product {
 quantity: number;
 cart_line_id: string;
}

const WHATSAPP_NUMBER ='596696653589';
const CHECKOUT_IDEMPOTENCY_STORAGE_KEY = 'delikreol_checkout_idempotency_v1';
const LAST_WHATSAPP_ORDER_STORAGE_KEY = 'delikreol_last_whatsapp_order_v1';
const RELAY_POINTS_ENABLED = import.meta.env.VITE_ENABLE_RELAY_POINTS === 'true';
// Kill-switch explicite; sinon disponibilité uniquement vérifiée par le backend.
const LIVE_DELIVERY_ENABLED = import.meta.env.VITE_ENABLE_LIVE_DELIVERY !== 'false';
export function isDeliveryZoneAvailable(commune: string, enabled: boolean, zones: string[]) {
 return enabled && !!commune.trim() && zones.includes(normalizeCommuneQuery(commune));
}

interface PreparedWhatsAppOrder {
 orderNumber: string;
 whatsappShareUrl: string;
 orderStatusUrl: string;
 savedAt: string;
}

function isSafePreparedWhatsAppUrl(value: string) {
 try {
 const url = new URL(value);
 return url.protocol === 'https:' && url.hostname === 'wa.me' && url.pathname === `/${WHATSAPP_NUMBER}`;
 } catch {
 return false;
 }
}

function isSafeOrderStatusUrl(value: string) {
 return value === '/statut-commande' || value.startsWith('/statut-commande?order=');
}

function loadLastPreparedWhatsAppOrder(): PreparedWhatsAppOrder | null {
 if (typeof window === 'undefined') return null;
 try {
 const raw = sessionStorage.getItem(LAST_WHATSAPP_ORDER_STORAGE_KEY);
 if (!raw) return null;
 const parsed: unknown = JSON.parse(raw);
 if (!parsed || typeof parsed !== 'object') return null;
 const record = parsed as Record<string, unknown>;
 if (typeof record.orderNumber !== 'string' || typeof record.whatsappShareUrl !== 'string' || typeof record.orderStatusUrl !== 'string' || typeof record.savedAt !== 'string') return null;
 if (!isSafePreparedWhatsAppUrl(record.whatsappShareUrl) || !isSafeOrderStatusUrl(record.orderStatusUrl)) return null;
 return {
 orderNumber: record.orderNumber,
 whatsappShareUrl: record.whatsappShareUrl,
 orderStatusUrl: record.orderStatusUrl,
 savedAt: record.savedAt,
 };
 } catch {
 return null;
 }
}

function saveLastPreparedWhatsAppOrder(order: PreparedWhatsAppOrder) {
 try {
 sessionStorage.setItem(LAST_WHATSAPP_ORDER_STORAGE_KEY, JSON.stringify(order));
 } catch {
 // Non bloquant : le bouton reste disponible via l'état React courant.
 }
}

function scrollToField(field: HTMLElement | null) {
 field?.scrollIntoView({ behavior:'smooth', block:'center' });
 window.setTimeout(() => field?.focus(), 250);
}

const CRENEAUX_OPTIONS = [
 { id:'des-que-possible', label:'Dès que possible' },
 { id:'midi', label:'Midi (11h30–13h30)' },
 { id:'apres-midi', label:'Après-midi (14h00–17h00)' },
 { id:'soir', label:'Soir (18h00–20h30)' },
 { id:'autre', label:'Autre créneau à préciser' },
];

function validatePhone(phone: string): boolean {
 if (!phone || phone.trim() ==='0' || phone.trim() ==='') return false;
 const cleaned = phone.replace(/[\s+]/g,'');
 if (cleaned ==='0') return false;
 if (cleaned.length < 8) return false;
 // Martinique: commence par 0696, 0697, 596696, 596697
 const valid = /^(?:0(?:696|697)\d{6}|(?:596)?(?:696|697)\d{6})$/.test(cleaned);
 return valid;
}

function formatPhoneError(): string {
 return'Merci d\'indiquer un numéro WhatsApp valide, par exemple 0696 XX XX XX ou +596 696 XX XX XX.';
}

function buildCartFingerprint(items: CartItem[], mode: string, phone: string, email: string, commune: string, address: string) {
 return JSON.stringify({
 items: items.map((item) => ({ id: item.id, quantity: item.quantity, selected_options: item.selected_options })).sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b))),
 mode,
 phone: phone.replace(/\s+/g, ''),
 email: email.trim().toLowerCase(),
 commune: normalizeCommuneQuery(commune),
 address: address.trim().toLowerCase(),
 });
}

function getStableCheckoutIdempotencyKey(provider: PaymentProviderId, fingerprint: string) {
 try {
 const existing = JSON.parse(localStorage.getItem(CHECKOUT_IDEMPOTENCY_STORAGE_KEY) || '{}');
 const slot = `${provider}:${fingerprint}`;
 if (typeof existing[slot] === 'string' && existing[slot].length >= 16) return existing[slot];
 const nextKey = `public_${provider}_${crypto.randomUUID()}`;
 localStorage.setItem(CHECKOUT_IDEMPOTENCY_STORAGE_KEY, JSON.stringify({ ...existing, [slot]: nextKey }));
 return nextKey;
 } catch {
 return `public_${provider}_${crypto.randomUUID()}`;
 }
}

/**
 * Construit le message WhatsApp complet pour une commande.
 * Inclut le n° de commande pour dédoublonnage côté partenaire.
 */
function buildWhatsAppOrderMessage(params: {
 items: CartItem[];
 total: number;
 mode:'retrait' |'relais' |'livraison';
 commune: string;
 creneauText: string;
 deliveryAddress: string;
 notes: string;
 traiteurs: string[];
 phone: string;
 orderId: string;
 paymentLabel?: string;
 paymentReference?: string;
}): string {
 const { items, total, mode, commune, creneauText, deliveryAddress, notes, traiteurs, phone, orderId, paymentLabel, paymentReference } = params;
 const modeFee = DELIVERY_FEES[mode]?.fee || 0;
 const partnerGroups = groupItemsByPartner(items);
 const productList = partnerGroups
 .map((group) => {
 const lines = group.items
 .map(
 (item) => {
 const composition = formatMenuSelection(item.selected_options);
 return ` • ${item.name} x${item.quantity} — ${(item.price * item.quantity).toFixed(2)}€${composition.length ? `\n   ${composition.join('\n   ')}` : ''}`;
 }
 )
 .join('\n');
 const header = partnerGroups.length > 1
 ? `🏪 ${group.name} (sous-total ${group.subtotal.toFixed(2)}€) :\n`
 :'';
 return `${header}${lines}`;
 })
 .join('\n\n');

 const traiteurText = traiteurs.length > 0 ? traiteurs.join(',') :'Non précisé';

 const lines = ['Bonjour 👋 Nouvelle commande DeliKreol.',
 `📋 Commande n° ${orderId}`,'','Produits :',
 productList,'',
 `Total : ${(total + modeFee).toFixed(2).replace('.',',')} € (dont ${modeFee.toFixed(2).replace('.',',')} € de ${mode ==='retrait' ?'retrait' : mode ==='relais' ?'point relais' :'livraison'})`,
 `Commune : ${commune ||'Non précisée'}`,
 mode === 'livraison' ? `Adresse : ${deliveryAddress}` : '',
 `Type : ${mode ==='retrait' ?'Retrait' : mode ==='relais' ?'Point relais' :'Livraison'}`,
 `Créneau(x) souhaité(s) : ${creneauText ||'Non précisé'}`,
 `Traiteur : ${traiteurText}`,
 `Paiement souhaité : ${paymentLabel ||'À confirmer'}`,
 paymentReference ? `Référence paiement : ${paymentReference}` :'',
 phone ? `Téléphone : ${phone}` :'','',
 mode ==='livraison'
 ? `Livraison sous réserve de confirmation du livreur et de son secteur.`
 :'',
 notes ? `\nMessage : ${notes}` :'','','Merci de confirmer la disponibilité avec le prestataire.',
 ]
 .filter(Boolean)
 .join('\n');

 return lines;
}

export default function CartPage() {
 const { t } = useTranslation();
 const { items, updateQuantity, removeItem, clearCart, total, itemCount } = useCart();
 const { showSuccess, showError } = useToast();
 const initialPreparedOrder = useMemo(() => loadLastPreparedWhatsAppOrder(), []);

 const [commune, setCommune] = useState('');
 const [communeSuggestions, setCommuneSuggestions] = useState<string[]>([]);
 const [showSuggestions, setShowSuggestions] = useState(false);
 const [mode, setMode] = useState<'retrait' |'relais' |'livraison'>('retrait');
 const [deliveryAddress, setDeliveryAddress] = useState('');
 const [verifiedDeliveryCommunes, setVerifiedDeliveryCommunes] = useState<string[]>([]);
 const deliveryAvailable = isDeliveryZoneAvailable(commune, LIVE_DELIVERY_ENABLED, verifiedDeliveryCommunes);
 useEffect(() => {
   let cancelled = false;
   setVerifiedDeliveryCommunes([]);
   if (!LIVE_DELIVERY_ENABLED || !isSupabaseConfigured || !commune.trim()) return;
   const check = async () => {
     try {
       const { data, error } = await supabase.functions.invoke('delivery-availability', { body: { commune: commune.trim() } });
       if (!cancelled) setVerifiedDeliveryCommunes(!error && data?.available === true ? [commune.trim()] : []);
     } catch { if (!cancelled) setVerifiedDeliveryCommunes([]); }
   };
   const timer = window.setTimeout(() => { void check(); }, 350);
   const interval = window.setInterval(() => { void check(); }, 30000);
   return () => { cancelled = true; window.clearTimeout(timer); window.clearInterval(interval); };
 }, [commune]);
 useEffect(() => { if (mode === 'livraison' && !deliveryAvailable) setMode('retrait'); }, [mode, deliveryAvailable]);
 const [selectedCreneaux, setSelectedCreneaux] = useState<string[]>([]);
 const [autreCreneau, setAutreCreneau] = useState('');
 const [notes, setNotes] = useState('');
 const [phone, setPhone] = useState('');
 const [email, setEmail] = useState('');
 const [phoneError, setPhoneError] = useState('');
 const [messageSent, setMessageSent] = useState(Boolean(initialPreparedOrder));
 const [preparedMessage, setPreparedMessage] = useState(initialPreparedOrder ? 'Votre demande WhatsApp est prête. Vous pouvez la rouvrir ci-dessous.' : '');
 const [orderNumber, setOrderNumber] = useState(initialPreparedOrder?.orderNumber || '');
 const [whatsappShareUrl, setWhatsappShareUrl] = useState(initialPreparedOrder?.whatsappShareUrl || '');
 const [orderStatusUrl, setOrderStatusUrl] = useState(initialPreparedOrder?.orderStatusUrl || '/statut-commande');
 const [checkoutStatus, setCheckoutStatus] = useState<'idle' |'processing' |'success' |'error'>('idle');
 const [savedField, setSavedField] = useState<string | null>(null);
 const [paymentProvider, setPaymentProvider] = useState<PaymentProviderId>(() => PAYMENT_PROVIDERS.find((provider) => isCustomerSelectablePaymentProvider(provider.id))?.id ?? 'cash_on_delivery');
 const [paymentProofUrl, setPaymentProofUrl] = useState('');
 const [paymentExternalId, setPaymentExternalId] = useState('');
 const panierRef = useRef<HTMLDivElement>(null);
 const phoneInputRef = useRef<HTMLInputElement>(null);
 const selectedPaymentProvider = getPaymentProvider(paymentProvider);
 const orderTotal = total + (DELIVERY_FEES[mode]?.fee || 0);
 // Aucune distance partenaire-client vérifiée dans ce formulaire : seuil prudent de 30 € en livraison.
 const minimumBasket = mode === 'livraison' ? minimumBasketByDistance(null) : 0;
 const minimumRemaining = mode === 'livraison' ? remainingToMinimum(total, null) : 0;

 useEffect(() => {
 if (panierRef.current) {
 panierRef.current.scrollIntoView({ behavior:'smooth', block:'start' });
 }
 }, []);

 const flashSaved = (field: string) => {
 setSavedField(field);
 setTimeout(() => setSavedField(null), 1500);
 };

 const handleClearCart = () => {
 clearCart();
 setMessageSent(false);
 setPreparedMessage('');
 sessionStorage.removeItem(LAST_WHATSAPP_ORDER_STORAGE_KEY);
 setCommune('');
 setDeliveryAddress('');
 setCreneau('');
 setSelectedCreneaux([]);
 setAutreCreneau('');
 setNotes('');
 setPhone('');
 setPhoneError('');
 setPaymentProvider('cash_on_delivery');
 setPaymentProofUrl('');
 setPaymentExternalId('');
 showSuccess('Panier vidé');
 };

 const toggleCreneau = (id: string) => {
 setSelectedCreneaux((prev) =>
 prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
 );
 };

 const getCreneauText = () => {
 const labels = selectedCreneaux
 .filter((id) => id !=='autre')
 .map((id) => CRENEAUX_OPTIONS.find((o) => o.id === id)?.label || id);
 if (selectedCreneaux.includes('autre') && autreCreneau.trim()) {
 labels.push(autreCreneau.trim());
 }
 return labels.length > 0 ? labels.join(',') :'';
 };

 const setCreneau = (val: string) => {}; // compat

 // Commune autocomplete
 const handleCommuneInput = (value: string) => {
 setCommune(value);
 if (value.trim().length >= 2) {
 const q = normalizeCommuneQuery(value);
 const matches = martiniqueCommunes
 .filter((c) => {
 const names = [c.name, ...c.aliases].map(normalizeCommuneQuery);
 return names.some((n) => n.includes(q));
 })
 .map((c) => c.name)
 .slice(0, 6);
 setCommuneSuggestions(matches);
 setShowSuggestions(matches.length > 0);
 } else {
 setCommuneSuggestions([]);
 setShowSuggestions(false);
 }
 };

 const selectCommune = (name: string) => {
 setCommune(name);
 setCommuneSuggestions([]);
 setShowSuggestions(false);
 };

 // Get unique vendor names from cart
 const traiteurs = useMemo(() => {
 const vendorSet = new Set<string>();
 items.forEach((item) => {
 if (item.vendor_id) vendorSet.add(item.vendor_id);
 if (item.vendor?.business_name) vendorSet.add(item.vendor.business_name);
 });
 return Array.from(vendorSet);
 }, [items]);

 const hasMultipleVendors = traiteurs.length > 1;

 const createPublicOrder = async (provider: PaymentProviderId) => {
 const deliveryFee = DELIVERY_FEES[mode]?.fee || 0;
 const fingerprint = buildCartFingerprint(items, mode, phone, email, commune, mode === 'livraison' ? deliveryAddress : '');
 const idempotencyKey = getStableCheckoutIdempotencyKey(provider, fingerprint);
 const provisionalOrderNumber = generateOrderId();
 const paymentReference = buildPaymentReference(provisionalOrderNumber, provider);
 const { data, error } = await supabase.functions.invoke('checkout-order', {
 body: {
 idempotency_key: idempotencyKey,
 items: items.map((item) => ({
 id: item.id,
 quantity: item.quantity,
 selected_options: item.selected_options,
 })),
 commune,
 mode,
 address: mode === 'livraison' ? deliveryAddress.trim() : undefined,
 phone,
 email,
 notes,
 creneaux: getCreneauText(),
 payment_provider: provider,
 payment_reference: paymentReference,
 payment_external_id: paymentExternalId.trim() || undefined,
 payment_proof_url: paymentProofUrl.trim() || undefined,
 },
 });

 if (error) throw error;
 if (!data?.order?.id || !data?.order?.order_number) {
 throw new Error(data?.error ||'Commande non créée');
 }
 return data.order as { id: string; order_number: string; tracking_token?: string };
 };

 const createSumUpCheckout = async (orderId: string, trackingToken: string) => {
 const { data, error } = await supabase.functions.invoke('create-sumup-checkout', {
 body: { order_id: orderId, tracking_token: trackingToken, email: email.trim(), phone },
 });
 if (error) throw error;
 const paymentUrl = typeof data?.payment_url === 'string' ? data.payment_url : '';
 if (!paymentUrl) throw new Error(data?.error || 'Lien de paiement SumUp indisponible');
 const url = new URL(paymentUrl);
 const host = url.hostname.toLowerCase();
 if (url.protocol !== 'https:' || !(host === 'sumup.com' || host.endsWith('.sumup.com'))) {
 throw new Error('URL de paiement SumUp invalide');
 }
 return paymentUrl;
 };

 const validateOrderForm = () => {
 if (mode === 'livraison' && !deliveryAvailable) { showError('Livraison indisponible dans cette commune. Choisissez le Click & Collect.'); return false; }
 if (mode === 'livraison' && deliveryAddress.trim().length < 10) { showError('Merci d’indiquer une adresse de livraison précise (rue, bâtiment, repère).'); return false; }
 // Panier vide
 if (items.length === 0) {
 showError('Votre panier est vide. Ajoutez un plat avant de préparer une demande.');
 return false;
 }
 if (!isCustomerSelectablePaymentProvider(paymentProvider)) {
 showError('Aucun moyen de paiement disponible. Contactez DELIKREOL avant de confirmer une commande.');
 return false;
 }
 // Anti-double-click
 if (checkoutStatus ==='processing') {
 return false;
 }
 if (minimumRemaining > 0) {
 showError(`Panier minimum de ${minimumBasket} € pour une livraison sans distance vérifiée. Ajoutez ${minimumRemaining.toFixed(2).replace('.', ',')} € ou choisissez le retrait.`);
 return false;
 }
 // Validate phone — obligatoire
 if (!phone || !validateMartiniquePhone(phone)) {
 setPhoneError("Merci d'indiquer un numéro WhatsApp valide, ex : 0696 XX XX XX");
 scrollToField(phoneInputRef.current);
 return false;
 }
 // Email valide si fourni ; obligatoire pour un paiement SumUp invité
 if (paymentProvider === 'sumup' && !email.trim()) {
 showError("Une adresse email est requise pour le paiement sécurisé SumUp.");
 return false;
 }
 if (email && !validateEmail(email)) {
 showError("Merci d'indiquer une adresse email valide.");
 return false;
 }
 // Block multi-traiteur
 if (hasMultipleVendors) {
 showError('Pour cette version test, merci de passer une commande par partenaire. Le panier multi-traiteur arrive bientôt.');
 return false;
 }
 if (paymentProvider ==='crypto_wallet' && !paymentExternalId.trim()) {
 showError('Pour le paiement crypto, renseignez le hash de transaction avant validation.');
 return false;
 }
 setPhoneError('');
 return true;
 };

 const handleWhatsAppClick = async () => {
 if (!validateOrderForm()) return;
 setCheckoutStatus('processing');

 // Générer ID commande
 let orderNumber = generateOrderId();
 let trackingToken ='';
 const orderUuid = crypto.randomUUID();
 const deliveryFee = DELIVERY_FEES[mode]?.fee || 0;

 // Construire la commande
 const order: {
 id: string;
 order_number: string;
 [key: string]: unknown;
 } = {
 id: orderUuid,
 order_number: orderNumber,
 customer_phone: phone,
 customer_email: email || null,
 items: items.map((item) => ({
 id: item.id,
 name: item.name,
 quantity: item.quantity,
 unit_price: item.price,
 vendor_name: item.vendor?.business_name || item.vendor_id || null,
 selected_options: item.selected_options,
 })),
 subtotal: total,
 total_amount: total + deliveryFee,
 delivery_fee: deliveryFee,
 delivery_type: mode,
 address: mode === 'livraison' ? deliveryAddress.trim() : null,
 commune,
 creneaux: getCreneauText(),
 notes,
 source:'public_checkout',
 payment_status:'pending',
 payment_provider: paymentProvider,
 payment_reference: buildPaymentReference(orderNumber, paymentProvider),
 payment_external_id: paymentExternalId.trim() || null,
 payment_proof_url: paymentProofUrl.trim() || null,
 invoice_status:'draft',
 qonto_status:'pending_reconciliation',
 delivery_status:'pending',
 status:'pending',
 created_at: new Date().toISOString(),
 };

 // Sauvegarder en local (fallback uniquement si Supabase échoue)
 const saveLocal = () => {
 try {
 const localOrders = JSON.parse(localStorage.getItem('delikreol_local_orders_v1') ||'[]');
 localOrders.push(order);
 localStorage.setItem('delikreol_local_orders_v1', JSON.stringify(localOrders));
 } catch (e) {
 console.warn('[DELIKREOL] Échec sauvegarde locale:', e);
 }
 };

 try {
 if (isSupabaseConfigured) {
 const createdOrder = await createPublicOrder(paymentProvider);
 orderNumber = createdOrder.order_number;
 order.order_number = orderNumber;
 order.id = createdOrder.id;
 trackingToken = createdOrder.tracking_token ||'';
 order.payment_reference = buildPaymentReference(orderNumber, paymentProvider);
 } else {
 saveLocal();
 }
 } catch (err) {
 console.error('[DELIKREOL] Échec enregistrement Supabase:', err);
 setCheckoutStatus('error');
 showError("La commande n'a pas pu être enregistrée. Votre panier est conservé : réessayez dans un instant.");
 return;
 }

 if (paymentProvider === 'sumup') {
 try {
 if (!trackingToken) throw new Error('Jeton de suivi manquant');
 const paymentUrl = await createSumUpCheckout(String(order.id), trackingToken);
 setOrderNumber(orderNumber);
 setOrderStatusUrl(trackingToken ? `/statut-commande?order=${encodeURIComponent(trackingToken)}` : '/statut-commande');
 setCheckoutStatus('success');
 window.location.assign(paymentUrl);
 return;
 } catch (err) {
 console.error('[DELIKREOL] Échec checkout SumUp:', err);
 setCheckoutStatus('error');
 showError("Le paiement SumUp n'a pas pu démarrer. Votre commande est conservée ; réessayez ou choisissez un autre moyen de paiement.");
 return;
 }
 }

 const confirmedWhatsappText = buildWhatsAppOrderMessage({
 items,
 total,
 mode,
 commune,
 creneauText: getCreneauText(),
 deliveryAddress: mode === 'livraison' ? deliveryAddress.trim() : '',
 notes,
 traiteurs,
 phone,
 orderId: orderNumber,
 paymentLabel: selectedPaymentProvider.label,
 paymentReference: buildPaymentReference(orderNumber, paymentProvider),
 });
 const confirmedWhatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(confirmedWhatsappText)}`;
 const confirmedOrderStatusUrl = trackingToken ? `/statut-commande?order=${encodeURIComponent(trackingToken)}` :'/statut-commande';
 setOrderNumber(orderNumber);
 setWhatsappShareUrl(confirmedWhatsappUrl);
 setOrderStatusUrl(confirmedOrderStatusUrl);
 saveLastPreparedWhatsAppOrder({
 orderNumber,
 whatsappShareUrl: confirmedWhatsappUrl,
 orderStatusUrl: confirmedOrderStatusUrl,
 savedAt: new Date().toISOString(),
 });
 window.open(confirmedWhatsappUrl,'_blank','noopener,noreferrer');

 setCheckoutStatus('success');
 setMessageSent(true);
 clearCart();
 setPreparedMessage(`Demande préparée — à confirmer sur WhatsApp.`);
 showSuccess('Demande préparée — à confirmer sur WhatsApp.');
 };

 const copyPaymentInfo = async (label: string, value?: string) => {
 if (!value) return;
 try {
 await navigator.clipboard.writeText(value);
 showSuccess(`${label} copié`);
 } catch {
 showError(`Copie impossible. ${label} : ${value}`);
 }
 };

 useEffect(() => {
 document.title = `Panier (${itemCount}) — DeliKreol`;
 setPageMeta(`Panier (${itemCount}) — DeliKreol | Commande plats créoles`,'Votre panier DeliKreol. Commandez vos plats créoles en Martinique. Livraison et retrait.');
 trackPublicView();
 }, [itemCount]);

 // Empty state
 if (items.length === 0 && !messageSent) {
 return (
 <Layout>
 <div className="min-h-[60vh] flex items-center justify-center bg-[#FFFBF0]">
 <div className="text-center px-4 max-w-md mx-auto">
 <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-primary/[0.15] mb-6">
 <ShoppingCart className="w-10 h-10 text-primary/400" />
 </div>
 <h1 className="text-2xl font-black text-foreground mb-3">{t('cart.empty')}</h1>
 <p className="text-muted-foreground mb-8 leading-relaxed">
 Ajoutez un plat pour préparer une commande. Parcourez notre catalogue de traiteurs martiniquais.
 </p>
 <Link
 to="/catalogue"
 className="inline-flex items-center gap-2 px-8 py-3.5 bg-primary hover:bg-primary text-white font-bold rounded-2xl transition-all hover:scale-105 shadow-lg shadow-primary/200"
 >
 <ArrowLeft className="w-4 h-4" />
 {t('home.hero_cta')}
 </Link>
 </div>
 </div>
 </Layout>
 );
 }

 // Success state
 if (messageSent && items.length === 0) {
 return (
 <Layout>
 <div className="min-h-[60vh] flex items-center justify-center bg-[#FFFBF0]">
 <div className="text-center px-4 max-w-md mx-auto">
 <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-green-100 mb-6">
 <CheckCircle2 className="w-10 h-10 text-green-500" />
 </div>
 <h1 className="text-2xl font-black text-foreground mb-3">Demande préparée ! 🎉</h1>
 {orderNumber && (
 <p className="text-3xl font-black text-primary mb-2 font-mono">{orderNumber}</p>
 )}
 <p className="text-muted-foreground mb-4 leading-relaxed">
 {preparedMessage}
 </p>
 <p className="text-sm text-muted-foreground mb-8">
 Besoin d'aide ? Contactez-nous sur WhatsApp.
 </p>
 <div className="flex flex-col gap-3">
 {whatsappShareUrl && (
 <a
 href={whatsappShareUrl}
 target="_blank"
 rel="noopener noreferrer"
 className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-primary hover:bg-primary text-white font-bold rounded-2xl transition-all hover:scale-105 shadow-lg shadow-primary/200"
 >
 <MessageCircle className="w-5 h-5" fill="white" />
 Ouvrir ma demande WhatsApp
 </a>
 )}
 <Link
 to={orderStatusUrl}
 className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-card text-primary font-bold rounded-2xl border-2 border-primary/200 transition-all hover:scale-105"
 >
 Voir le statut
 </Link>
 <a
 href={`https://wa.me/596696653589?text=${encodeURIComponent(`Bonjour, j'ai besoin d'aide pour ma commande ${orderNumber}.`)}`}
 target="_blank"
 rel="noopener noreferrer"
 className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-green-500 hover:bg-green-600 text-white font-bold rounded-2xl transition-all hover:scale-105"
 >
 <MessageCircle className="w-5 h-5" fill="white" />
 Support commande
 </a>
 <Link
 to="/catalogue"
 className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-card text-primary font-bold rounded-2xl border-2 border-primary/200 transition-all hover:scale-105"
 >
 Continuer mes achats
 </Link>
 </div>
 </div>
 </div>
 </Layout>
 );
 }

 const creneauText = getCreneauText();

 return (
 <Layout>
 <div className="bg-[#FFFBF0] min-h-screen pb-28 lg:pb-0">
 {/* Header */}
 <div className="bg-gradient-to-r from-primary to-secondary text-white">
 <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
 <div className="flex items-center gap-3">
 <ShoppingCart className="w-7 h-7" />
 <div>
 <h1 className="text-2xl md:text-3xl font-black">{t('cart.title')}</h1>
 <p className="text-primary/100 text-sm">
 {itemCount} {itemCount === 1 ?'article' :'articles'}
 </p>
 </div>
 </div>
 </div>
 </div>

 {/* Success banner after WhatsApp */}
 {messageSent && (
 <div className="bg-green-50 border-b border-green-200">
 <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
 <div className="flex items-start gap-3">
 <CheckCircle2 className="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" />
 <div>
 <p className="font-bold text-green-800 text-sm">
 Demande préparée — à confirmer sur WhatsApp.
 </p>
 <p className="text-green-700 text-sm">
 La demande est prête. Elle reste à confirmer sur WhatsApp avant préparation.
 </p>
 </div>
 </div>
 </div>
 </div>
 )}

 <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
 <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
 {/* Cart items */}
 <div className="lg:col-span-2 space-y-4" ref={panierRef}>
 <div className="flex items-center justify-between mb-2">
 <h2 className="text-lg font-bold text-foreground">Articles</h2>
 <button
 onClick={handleClearCart}
 className="text-sm text-red-500 hover:text-red-600 font-medium flex items-center gap-1"
 >
 <Trash2 className="w-3.5 h-3.5" />
 Vider le panier
 </button>
 </div>

 {items.map((item) => (
 <div
 key={item.cart_line_id}
 className="bg-card rounded-2xl border border-primary/100 p-4 flex gap-4 group hover:border-primary/200 transition-all"
 >
 {/* Image */}
 <div className="w-20 h-20 md:w-24 md:h-24 rounded-xl overflow-hidden bg-primary/[0.08] flex-shrink-0">
 {item.image_url ? (
 <img loading="lazy"
 src={item.image_url}
 alt={item.name}
 className="w-full h-full object-cover"
 />
 ) : (
 <div className="w-full h-full flex items-center justify-center text-muted-foreground">
 <ChefHat className="w-8 h-8" />
 </div>
 )}
 </div>

 {/* Info */}
 <div className="flex-1 min-w-0">
 <h3 className="font-bold text-foreground text-base truncate">{item.name}</h3>
 <p className="text-sm text-muted-foreground">{item.vendor_id}</p>
 {formatMenuSelection(item.selected_options).map((line) => (
 <p key={line} className="mt-1 text-xs font-semibold text-foreground">{line}</p>
 ))}
 <p className="text-lg font-black text-primary mt-1">
 {item.price.toFixed(2)} €
 </p>
 </div>

 {/* Quantity & Remove */}
 <div className="flex flex-col items-end justify-between">
 <button
 onClick={() => {
 removeItem(item.cart_line_id);
 showSuccess(`${item.name} retiré`);
 }}
 className="p-1.5 text-muted-foreground hover:text-red-500 transition-colors"
 title="Retirer"
 >
 <Trash2 className="w-4 h-4" />
 </button>
 <div className="flex items-center gap-2 bg-muted rounded-xl px-1 py-1">
 <button
 onClick={() => updateQuantity(item.cart_line_id, item.quantity - 1)}
 className="w-8 h-8 rounded-lg bg-card border border-input flex items-center justify-center hover:border-primary/300 transition-colors"
 >
 <Minus className="w-3.5 h-3.5" />
 </button>
 <span className="w-8 text-center font-bold text-sm">{item.quantity}</span>
 <button
 onClick={() => updateQuantity(item.cart_line_id, item.quantity + 1)}
 className="w-8 h-8 rounded-lg bg-card border border-input flex items-center justify-center hover:border-primary/300 transition-colors"
 >
 <Plus className="w-3.5 h-3.5" />
 </button>
 </div>
 <span className="text-sm font-bold text-foreground">
 {(item.price * item.quantity).toFixed(2)} €
 </span>
 </div>
 </div>
 ))}

 <Link
 to="/catalogue"
 className="inline-flex items-center gap-2 text-sm text-primary hover:text-primary/700 font-semibold mt-2"
 >
 <ArrowLeft className="w-4 h-4" />
 Continuer mes achats
 </Link>
 </div>

 {/* Order summary / WhatsApp form */}
 <div className="space-y-4">
 {/* Subtotal + Delivery */}
 <div className="bg-card rounded-2xl border border-primary/100 p-6">
 <h2 className="text-lg font-bold text-foreground mb-4">Résumé</h2>
 <div className="space-y-3 mb-4">
 <div className="flex justify-between text-sm">
 <span className="text-muted-foreground">Sous-total ({itemCount} articles)</span>
 <span className="font-bold text-foreground">{total.toFixed(2).replace('.',',')} €</span>
 </div>
 <div className="flex justify-between text-sm">
 <span className="text-muted-foreground">
 {mode ==='retrait' ?'Frais retrait' : mode ==='relais' ?'Frais point relais' :'Frais livraison'}
 </span>
 <span className="text-muted-foreground text-xs">
 {mode ==='retrait' ?'Gratuit' : `${(DELIVERY_FEES[mode]?.fee || 0).toFixed(2).replace('.',',')} €`}
 </span>
 </div>
 {mode === 'livraison' && (
 <div className="text-xs text-secondary bg-secondary/10 rounded-lg px-3 py-2" role="status">
 Panier minimum selon la distance : 15 € jusqu’à 3 km, 20 € de 3 à 10 km, 30 € au-delà.
 Sans distance vérifiée, le seuil prudent de 30 € s'applique. {minimumRemaining > 0 ? `Il manque ${minimumRemaining.toFixed(2).replace('.', ',')} €.` : 'Minimum atteint.'}
 Livraison programmée et frais définitifs soumis à confirmation.
 </div>
 )}
 <hr className="border-primary/100" />
 <div className="flex justify-between">
 <span className="font-bold text-foreground">{t('cart.total')} estimé</span>
 <span className="text-2xl font-black text-primary">
 {orderTotal.toFixed(2).replace('.',',')} €
 </span>
 </div>
 <p className="text-xs text-muted-foreground">
 Total final confirmé après vérification par WhatsApp.
 </p>
 </div>
 </div>

 {/* Récapitulatif par partenaire */}
 <OrderSummaryByPartner items={items} />

 {/* Paiement info card */}
 <div className="bg-card rounded-2xl border border-primary/100 p-6">
 <h3 className="text-sm font-bold text-foreground mb-3 flex items-center gap-2">
 <CreditCard className="w-4 h-4" />
 Paiement
 </h3>
 <p className="text-xs text-muted-foreground leading-relaxed">
 {isCustomerSelectablePaymentProvider(paymentProvider)
 ? paymentProvider === 'sumup'
 ? 'Après confirmation, vous serez redirigé vers le paiement sécurisé SumUp. Le statut payé nécessite une confirmation serveur.'
 : selectedPaymentProvider.description
 : 'Aucun moyen de paiement disponible. Contactez DELIKREOL avant de confirmer une commande.'}
 </p>
 </div>

 {/* Payment provider */}
 <div className="bg-card rounded-2xl border border-primary/100 p-6 space-y-4">
 <h2 className="text-lg font-bold text-foreground">Confirmation ou paiement</h2>
 <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
 {PAYMENT_PROVIDERS.filter((provider) => isCustomerSelectablePaymentProvider(provider.id)).map((provider) => {
 const active = paymentProvider === provider.id;
 const Icon = provider.id ==='request_only' ? MessageCircle : provider.id ==='sumup' ? CreditCard : provider.id ==='cash_on_delivery' ? Banknote : provider.id ==='crypto_wallet' ? Wallet : Landmark;
 return (
 <button
 key={provider.id}
 type="button"
 onClick={() => setPaymentProvider(provider.id)}
 className={`rounded-2xl border-2 p-4 text-left transition-all ${
 active ?'border-primary bg-primary/[0.08]' :'border-input bg-card hover:border-primary/40'
 }`}
 >
 <div className="flex items-start gap-3">
 <div className={`rounded-xl p-2 ${active ?'bg-primary/[0.15] text-primary' :'bg-muted text-muted-foreground'}`}>
 <Icon className="h-5 w-5" />
 </div>
 <div>
 <p className="font-black text-foreground">{provider.shortLabel}</p>
 <p className="text-xs leading-relaxed text-muted-foreground">{provider.description}</p>
 </div>
 </div>
 </button>
 );
 })}
 </div>

 {(paymentProvider ==='qonto_transfer' || paymentProvider ==='revolut_transfer') && (
 <div className="rounded-2xl border border-primary/20 bg-primary/[0.04] p-4 text-sm">
 <p className="font-black text-foreground">{selectedPaymentProvider.label}</p>
 <p className="mt-1 text-xs text-muted-foreground">Référence à indiquer : générée automatiquement après validation de la commande.</p>
 <div className="mt-3 grid gap-2">
 <button type="button" onClick={() => copyPaymentInfo('Bénéficiaire', selectedPaymentProvider.accountName)} className="flex items-center justify-between rounded-xl bg-card px-3 py-2 text-left">
 <span><span className="block text-xs text-muted-foreground">Bénéficiaire</span><strong>{selectedPaymentProvider.accountName ||'À confirmer sur WhatsApp'}</strong></span><Copy className="h-4 w-4 text-primary" />
 </button>
 <button type="button" onClick={() => copyPaymentInfo('IBAN', selectedPaymentProvider.iban)} className="flex items-center justify-between rounded-xl bg-card px-3 py-2 text-left">
 <span><span className="block text-xs text-muted-foreground">IBAN</span><strong>{selectedPaymentProvider.iban ||'À renseigner côté configuration publique'}</strong></span><Copy className="h-4 w-4 text-primary" />
 </button>
 <button type="button" onClick={() => copyPaymentInfo('BIC', selectedPaymentProvider.bic)} className="flex items-center justify-between rounded-xl bg-card px-3 py-2 text-left">
 <span><span className="block text-xs text-muted-foreground">BIC</span><strong>{selectedPaymentProvider.bic ||'À renseigner côté configuration publique'}</strong></span><Copy className="h-4 w-4 text-primary" />
 </button>
 </div>
 <label className="mt-3 block">
 <span className="text-xs font-black uppercase tracking-[0.18em] text-muted-foreground">Preuve de virement optionnelle</span>
 <input value={paymentProofUrl} onChange={(event) => setPaymentProofUrl(event.target.value)} placeholder="Lien photo/reçu ou note de preuve" className="mt-2 w-full rounded-xl border border-input px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/30" />
 </label>
 </div>
 )}

 {paymentProvider === 'sumup' && (
 <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
 Paiement sécurisé hébergé par SumUp. Après création de la commande, vous serez redirigé vers SumUp ; le statut payé sera confirmé côté serveur.
 </div>
 )}

 {paymentProvider ==='cash_on_delivery' && isCustomerSelectablePaymentProvider(paymentProvider) && (
 <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
 Paiement à la livraison sélectionné. La préparation reste soumise à validation du partenaire sur WhatsApp.
 </div>
 )}

 {paymentProvider ==='crypto_wallet' && (
 <div className="rounded-2xl border border-primary/20 bg-primary/[0.04] p-4 text-sm">
 <p className="font-black text-foreground">USDT {selectedPaymentProvider.network ==='solana' ?'Solana' :'Polygon'}</p>
 <p className="mt-1 text-xs text-muted-foreground">Aucune clé privée n’est stockée. Validation manuelle du hash au départ.</p>
 {selectedPaymentProvider.walletAddress ? (
 <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
 <div className="rounded-xl bg-card p-3">
 <QRCodeSVG value={selectedPaymentProvider.walletAddress} size={112} />
 </div>
 <button type="button" onClick={() => copyPaymentInfo('Adresse wallet', selectedPaymentProvider.walletAddress)} className="flex-1 rounded-xl bg-card px-3 py-2 text-left">
 <span className="block text-xs text-muted-foreground">Adresse wallet</span>
 <strong className="break-all text-xs">{selectedPaymentProvider.walletAddress}</strong>
 </button>
 </div>
 ) : (
 <p className="mt-2 rounded-xl bg-card p-3 text-xs text-red-700">Wallet non configuré : choisissez Qonto, Revolut ou paiement à la livraison.</p>
 )}
 <label className="mt-3 block">
 <span className="text-xs font-black uppercase tracking-[0.18em] text-muted-foreground">Hash de transaction</span>
 <input value={paymentExternalId} onChange={(event) => setPaymentExternalId(event.target.value)} placeholder="0x... ou signature Solana" className="mt-2 w-full rounded-xl border border-input px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/30" />
 </label>
	 </div>
	 )}
	 </div>

	 {/* Delivery info */}
	 <div className="bg-card rounded-2xl border border-primary/100 p-6 space-y-4">
 <h2 className="text-lg font-bold text-foreground">Informations de commande</h2>

 {/* Multi-traiteur warning */}
 {hasMultipleVendors && (
 <div className="flex items-start gap-3 bg-secondary/10 border border-secondary/30 rounded-xl p-4">
 <AlertCircle className="w-5 h-5 text-secondary flex-shrink-0 mt-0.5" />
 <div className="text-sm">
 <p className="font-bold text-secondary">Panier multi-partenaires</p>
 <p className="text-secondary">
 Pour cette version test, merci de valider une commande par partenaire. Le panier multi-traiteur arrive bientôt.
 </p>
 </div>
 </div>
 )}

 {/* Téléphone */}
 <div>
 <label className="block text-sm font-bold text-foreground mb-1.5">
 <MessageCircle className="w-4 h-4 inline mr-1" />
 Téléphone WhatsApp
 </label>
 <input
 ref={phoneInputRef}
 type="tel"
 inputMode="tel"
 autoComplete="tel"
 aria-invalid={Boolean(phoneError)}
 aria-describedby="cart-phone-help cart-phone-error"
 value={phone}
 onChange={(e) => {
 setPhone(e.target.value);
 setPhoneError('');
 }}
 onBlur={() => phone.trim() && flashSaved('phone')}
 placeholder="0696 XX XX XX"
 className={`w-full bg-card text-foreground px-3 py-2.5 rounded-xl border text-sm outline-none ${
 phoneError
 ?'border-red-400 focus:border-red-500 focus:ring-2 focus:ring-red-100'
 :'border-input focus:border-primary/400 focus:ring-2 focus:ring-ring/30'
 }`}
 />
 <p id="cart-phone-help" className="mt-1 text-xs leading-relaxed text-muted-foreground">
 Indiquez le WhatsApp qui servira à confirmer la commande avec le traiteur. Exemple : 0696 12 34 56.
 </p>
 {savedField ==='phone' && (
 <span className="inline-flex items-center gap-1 text-xs text-success font-semibold mt-1 animate-pulse">
 ✓ Enregistré
 </span>
 )}
 {phoneError && (
 <p id="cart-phone-error" className="text-xs text-red-500 mt-1">{phoneError}</p>
 )}
 </div>

 {/* Email */}
 <div>
 <label className="block text-sm font-bold text-foreground mb-1.5">
 Email
 </label>
 <input
 type="email"
 value={email}
 onChange={(e) => setEmail(e.target.value)}
 onBlur={() => email.trim() && flashSaved('email')}
 placeholder="nom@exemple.fr"
 className="w-full bg-card text-foreground px-3 py-2.5 rounded-xl border border-input focus:border-primary/400 focus:ring-2 focus:ring-ring/30 text-sm outline-none"
 />
 {savedField ==='email' && (
 <span className="inline-flex items-center gap-1 text-xs text-success font-semibold mt-1 animate-pulse">
 ✓ Enregistré
 </span>
 )}
 </div>

 {/* Commune */}
 <div className="relative">
 <label className="block text-sm font-bold text-foreground mb-1.5">
 <MapPin className="w-4 h-4 inline mr-1" />
 Votre commune
 </label>
 <input
 type="text"
 value={commune}
 onChange={(e) => handleCommuneInput(e.target.value)}
 onFocus={() => communeSuggestions.length > 0 && setShowSuggestions(true)}
 onBlur={() => {
 setTimeout(() => setShowSuggestions(false), 200);
 if (commune.trim()) flashSaved('commune');
 }}
 placeholder="Fort-de-France, Lamentin..."
 className="w-full bg-card text-foreground px-3 py-2.5 rounded-xl border border-input focus:border-primary/400 focus:ring-2 focus:ring-ring/30 text-sm outline-none"
 />
 {savedField ==='commune' && (
 <span className="inline-flex items-center gap-1 text-xs text-success font-semibold mt-1 animate-pulse">
 ✓ Enregistré
 </span>
 )}
 {showSuggestions && communeSuggestions.length > 0 && (
 <div className="absolute z-10 w-full mt-1 bg-card border border-primary/200 rounded-xl shadow-lg max-h-48 overflow-y-auto">
 {communeSuggestions.map((name) => (
 <button
 key={name}
 type="button"
 onMouseDown={() => selectCommune(name)}
 className="w-full text-left px-4 py-2.5 text-sm hover:bg-primary/[0.08] transition-colors first:rounded-t-xl last:rounded-b-xl"
 >
 <MapPin className="w-3 h-3 inline mr-2 text-primary/400" />
 {name}
 </button>
 ))}
 </div>
 )}
 </div>

 {/* Mode */}
 <div>
 <label className="block text-sm font-bold text-foreground mb-1.5">Mode</label>
 <div className="grid grid-cols-3 gap-2">
 <button
 onClick={() => setMode('retrait')}
 className={`flex items-center justify-center gap-2 px-3 py-3 rounded-xl text-sm font-semibold transition-all ${
 mode ==='retrait'
 ?'bg-primary text-white shadow-md'
 :'bg-muted text-muted-foreground border border-input hover:border-primary/300'
 }`}
 >
 <Store className="w-4 h-4" />
 Click & Collect {total > 0 ? `${total.toFixed(2).replace('.',',')} €` :''}
 </button>
 <button
 disabled={!RELAY_POINTS_ENABLED}
 onClick={() => { if (RELAY_POINTS_ENABLED) setMode('relais'); }}
 className={`flex items-center justify-center gap-2 px-3 py-3 rounded-xl text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
 mode ==='relais'
 ?'bg-primary text-white shadow-md'
 :'bg-muted text-muted-foreground border border-input hover:border-primary/300'
 }`}
 >
 <Store className="w-4 h-4" />
 {RELAY_POINTS_ENABLED ? 'Relais +2,50€' : 'Relais bientôt'}
 </button>
 <button
 disabled={!deliveryAvailable}
 onClick={() => { if (deliveryAvailable) setMode('livraison'); }}
 className={`flex items-center justify-center gap-2 px-3 py-3 rounded-xl text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
 mode ==='livraison'
 ?'bg-primary text-white shadow-md'
 :'bg-muted text-muted-foreground border border-input hover:border-primary/300'
 }`}
 >
 <Truck className="w-4 h-4" />
 {deliveryAvailable ? 'Livraison +4€' : 'Livraison indisponible'}
 </button>
 </div>
 {!deliveryAvailable && (
 <p className="mt-2 text-xs font-semibold text-amber-800">Click & Collect disponible chez le traiteur. La livraison est proposée uniquement dans les communes couvertes par notre réseau actif.</p>
 )}
 </div>
 {mode === 'livraison' && (
   <div className="mt-3">
     <label htmlFor="delivery-address" className="mb-1.5 block text-sm font-bold text-foreground">Adresse précise de livraison *</label>
     <textarea id="delivery-address" value={deliveryAddress} onChange={(event) => setDeliveryAddress(event.target.value)} maxLength={240} rows={3} placeholder="Rue, résidence, étage, point de repère" className="w-full rounded-xl border border-input bg-card p-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30" />
     <p className="mt-1 text-xs text-muted-foreground">L’adresse est utilisée uniquement pour préparer la livraison.</p>
   </div>
 )}

 {/* Créneaux - checkboxes */}
 <div>
 <label className="block text-sm font-bold text-foreground mb-1.5">
 <Clock className="w-4 h-4 inline mr-1" />
 Créneau(x) souhaité(s)
 </label>
 <p className="text-xs text-muted-foreground mb-2">
 Choisissez un ou plusieurs créneaux possibles :
 </p>
 <div className="space-y-2">
 {CRENEAUX_OPTIONS.map((option) => (
 <label
 key={option.id}
 className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-input hover:border-primary/300 cursor-pointer transition-all text-sm"
 >
 <input
 type="checkbox"
 checked={selectedCreneaux.includes(option.id)}
 onChange={() => toggleCreneau(option.id)}
 className="w-4 h-4 accent-primary"
 />
 {option.label}
 </label>
 ))}
 {selectedCreneaux.includes('autre') && (
 <input
 type="text"
 value={autreCreneau}
 onChange={(e) => setAutreCreneau(e.target.value)}
 placeholder="Précisez votre créneau..."
 className="w-full bg-card text-foreground px-3 py-2 rounded-xl border border-primary/200 focus:border-primary/400 text-sm outline-none mt-1"
 />
 )}
 </div>
 </div>

 {/* Notes */}
 <div>
 <label className="block text-sm font-bold text-foreground mb-1.5">
 <FileText className="w-4 h-4 inline mr-1" />
 Notes (optionnel)
 </label>
 <textarea
 value={notes}
 onChange={(e) => setNotes(e.target.value)}
 onBlur={() => notes.trim() && flashSaved('notes')}
 placeholder="Allergies, préférences, instructions spéciales..."
 rows={3}
 className="w-full bg-card text-foreground px-3 py-2.5 rounded-xl border border-input focus:border-primary/400 focus:ring-2 focus:ring-ring/30 text-sm outline-none resize-none"
 />
 {savedField ==='notes' && (
 <span className="inline-flex items-center gap-1 text-xs text-success font-semibold mt-1 animate-pulse">
 ✓ Enregistré
 </span>
 )}
 </div>
 </div>

 {/* Boutons de commande */}
 {checkoutStatus ==='processing' ? (
 <div className="w-full flex items-center justify-center gap-3 px-6 py-4 bg-primary text-white font-bold rounded-2xl text-lg">
 Enregistrement en cours...
 </div>
 ) : (
 <button
 onClick={handleWhatsAppClick}
 disabled={!isCustomerSelectablePaymentProvider(paymentProvider)}
 className="w-full flex items-center justify-center gap-3 px-6 py-4 bg-primary hover:bg-primary text-white font-bold rounded-2xl transition-all hover:scale-[1.02] shadow-lg shadow-primary/200 text-lg"
 >
 {paymentProvider === 'sumup' ? <CreditCard className="w-6 h-6" /> : <MessageCircle className="w-6 h-6" />}
 {paymentProvider === 'sumup' ? `Payer avec SumUp · ${orderTotal.toFixed(2).replace('.', ',')} €` : `${t('cart.checkout')} WhatsApp`}
 </button>
 )}
 <p className="text-xs text-center text-muted-foreground">
 {paymentProvider === 'sumup' ? 'Paiement carte traité sur la page sécurisée SumUp ; confirmation serveur avant statut payé.' : 'Demande à confirmer : aucun débit carte n’est lancé par le site. Le paiement est validé selon le moyen choisi.'}
 </p>
 </div>
 </div>
 </div>
 </div>
 <div className="fixed inset-x-0 bottom-0 z-40 border-t border-primary/20 bg-card/95 px-4 py-3 shadow-[0_-8px_24px_rgba(0,0,0,0.10)] backdrop-blur lg:hidden">
 <button
 type="button"
 onClick={handleWhatsAppClick}
 disabled={checkoutStatus ==='processing' || !isCustomerSelectablePaymentProvider(paymentProvider)}
 className="flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-primary px-5 py-3 text-base font-black text-white shadow-lg shadow-primary/200 transition-all disabled:cursor-not-allowed disabled:opacity-70"
 >
 {paymentProvider === 'sumup' ? <CreditCard className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
 {checkoutStatus ==='processing' ? 'Préparation...' : paymentProvider === 'sumup' ? `Payer avec SumUp · ${orderTotal.toFixed(2).replace('.', ',')} €` : `Confirmer WhatsApp · ${orderTotal.toFixed(2).replace('.', ',')} €`}
 </button>
 <p className="mt-1 text-center text-[11px] font-medium text-muted-foreground">
 {paymentProvider === 'sumup' ? 'Vous serez redirigé vers le checkout sécurisé SumUp.' : 'Aucun débit carte : validation finale selon le moyen choisi.'}
 </p>
 </div>
 </Layout>
 );
}
