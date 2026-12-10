import { validApplicationPhone } from '../../utils/validation';
import { useRef, useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Truck, Send, MessageCircle, CheckCircle2, AlertTriangle, MapPin, ShieldCheck } from 'lucide-react';
import { Layout } from '../../components/layout/Layout';
import { martiniqueCommunes } from '../../data/martiniqueCommunes';
import { useToast } from '../../contexts/ToastContext';
import { supabase, isDemoMode, isSupabaseConfigured } from '../../lib/supabase';

const WHATSAPP_NUMBER = '596696653589';
const TRANSPORT_MODES = ['Voiture', 'Scooter', 'Vélo', 'Autre'];

type DriverFormData = {
  nom: string;
  telephone: string;
  whatsapp: string;
  email: string;
  commune: string;
  zonesAcceptees: string[];
  moyenTransport: string;
  disponibilite: string;
  horaires: string;
  experienceLivraison: string;
  siret: string;
  acceptsIndependentStatus: boolean;
  acceptsServiceCharter: boolean;
};

const initialFormData: DriverFormData = {
  nom: '',
  telephone: '',
  whatsapp: '',
  email: '',
  commune: '',
  zonesAcceptees: [],
  moyenTransport: '',
  disponibilite: '',
  horaires: '',
  experienceLivraison: '',
  siret: '',
  acceptsIndependentStatus: false,
  acceptsServiceCharter: false,
};

const STEPS = ['Coordonnées', 'Zones', 'Transport', 'Engagements'];

const cardClass = 'rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6';
const labelClass = 'block text-sm font-semibold text-foreground';
const hintClass = 'text-xs leading-relaxed text-muted-foreground';
const inputClass =
  'min-h-12 w-full rounded-xl border border-input bg-background px-4 py-3 text-base text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm';
const primaryButtonClass =
  'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-soft transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60';
const whatsappButtonClass =
  'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-success px-6 py-3 text-sm font-bold text-success-foreground shadow-soft transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const secondaryButtonClass =
  'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-border-strong/60 bg-background px-6 py-3 text-sm font-bold text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

function StepTitle({ step, id, title, hint }: { step: number; id: string; title: string; hint?: string }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-black text-primary ring-1 ring-primary/25">
        {step}
      </span>
      <div className="min-w-0">
        <h2 id={id} className="text-base font-black tracking-tight text-foreground">{title}</h2>
        <p className={hintClass}>{hint ?? `Étape ${step} sur ${STEPS.length}`}</p>
      </div>
    </div>
  );
}

export default function DevenirLivreurPage() {
  const [form, setForm] = useState<DriverFormData>(initialFormData);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedInSupabase, setSavedInSupabase] = useState(false);
  const { showSuccess } = useToast();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleZoneToggle = (communeName: string) => {
    setForm((prev) => {
      const zones = prev.zonesAcceptees.includes(communeName)
        ? prev.zonesAcceptees.filter((z) => z !== communeName)
        : [...prev.zonesAcceptees, communeName];
      return { ...prev, zonesAcceptees: zones };
    });
  };

  const buildWhatsAppMessage = () => {
    const lines = [
      '🚚 *Candidature livreur — DeliKreol*',
      '',
      `👤 Nom : ${form.nom}`,
      `📞 Tél : ${form.telephone}`,
      form.whatsapp ? `💬 WhatsApp : ${form.whatsapp}` : '',
      form.email ? `📧 Email : ${form.email}` : '',
      `📍 Commune : ${form.commune}`,
      `🗺️ Zones : ${form.zonesAcceptees.join(', ') || 'Non précisé'}`,
      `🚗 Transport : ${form.moyenTransport}`,
      form.disponibilite ? `📅 Disponibilité : ${form.disponibilite}` : '',
      form.horaires ? `🕐 Horaires : ${form.horaires}` : '',
      form.experienceLivraison ? `💼 Expérience : ${form.experienceLivraison}` : '',
      form.siret ? `🧾 SIRET : ${form.siret}` : '',
      `🤝 Statut indépendant accepté : ${form.acceptsIndependentStatus ? 'Oui' : 'Non'}`,
      `📜 Charte de service acceptée : ${form.acceptsServiceCharter ? 'Oui' : 'Non'}`,
    ];
    return lines.filter(Boolean).join('\n');
  };

  const saveLocalCopy = () => {
    const existing = JSON.parse(localStorage.getItem('delikreol_driver_applications') || '[]');
    existing.push({
      ...form,
      name: form.nom,
      phone: form.telephone,
      transportMode: form.moyenTransport,
      id: `driver_${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: 'candidat',
    });
    localStorage.setItem('delikreol_driver_applications', JSON.stringify(existing));
  };

  const submissionInFlight = useRef(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submissionInFlight.current) return;
    setError(null);
    if (form.nom.trim().length < 2 || !validApplicationPhone(form.telephone)) {
      setError("Indiquez votre nom et un numéro de téléphone valide.");
      return;
    }
    submissionInFlight.current = true;
    setSubmitting(true);

    try {
      if (isSupabaseConfigured && !isDemoMode) {
        const { error: dbError } = await supabase.from('driver_applications').insert({
          name: form.nom.trim(),
          phone: form.telephone.trim(),
          whatsapp: form.whatsapp.trim() || null,
          email: form.email.trim() || null,
          commune: form.commune,
          zones_acceptees: form.zonesAcceptees,
          transport_mode: form.moyenTransport,
          disponibilite: form.disponibilite || null,
          horaires: form.horaires || null,
          experience_livraison: form.experienceLivraison || null,
          siret: form.siret.trim() || null,
          accepts_independent_status: form.acceptsIndependentStatus,
          accepts_service_charter: form.acceptsServiceCharter,
          consent_at: new Date().toISOString(),
          status: 'candidat',
        });

        if (dbError) throw dbError;
        setSavedInSupabase(true);
      } else {
        saveLocalCopy();
      }

      setSubmitted(true);
      showSuccess(isSupabaseConfigured && !isDemoMode ? 'Candidature transmise.' : 'Brouillon enregistré sur cet appareil. Envoyez-le par WhatsApp.');
    } catch (err: any) {
      console.warn('[Driver application] Supabase insert failed', err);
      setError('La candidature n’a pas été enregistrée. Réessayez ou envoyez-la par WhatsApp.');
    } finally {
      submissionInFlight.current = false;
      setSubmitting(false);
    }
  };

  const openWhatsApp = () => {
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(buildWhatsAppMessage())}`, '_blank', 'noopener,noreferrer');
  };

  if (submitted) {
    return (
      <Layout>
        <div className="mx-auto w-full max-w-lg px-4 pb-16 pt-10 text-center sm:pt-16">
          <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-card p-7 shadow-soft">
            <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-44 w-44 rounded-full bg-success/15 blur-3xl" />
            <div className="relative space-y-5">
              <div className="mx-auto inline-flex rounded-2xl bg-success/10 p-4 text-success ring-1 ring-success/25">
                {savedInSupabase ? <CheckCircle2 size={40} aria-hidden /> : <MessageCircle size={40} aria-hidden />}
              </div>
              <h2 className="font-display text-2xl font-black tracking-tight text-foreground">
                {savedInSupabase ? 'Candidature transmise' : 'Candidature à envoyer'}
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {savedInSupabase ? 'La candidature est enregistrée dans l’admin DeliKreol.' : 'La candidature est enregistrée sur cet appareil uniquement. Envoyez-la par WhatsApp pour que notre équipe la reçoive.'}
              </p>
              {error && <div className="rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground">{error}</div>}
              <div className="space-y-2.5 pt-2">
                <button onClick={openWhatsApp} className={whatsappButtonClass}>
                  <MessageCircle size={18} aria-hidden /> Envoyer aussi par WhatsApp
                </button>
                <Link to="/" className={secondaryButtonClass}>Retour accueil</Link>
              </div>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6 sm:px-5 md:pt-10">
        {/* En-tête */}
        <header className="relative overflow-hidden rounded-3xl border border-border/70 bg-card/85 p-6 shadow-soft sm:p-8">
          <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-success/15 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-16 h-48 w-48 rounded-full bg-secondary/10 blur-3xl" />
          <div className="relative space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-success/25 bg-success/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-success">
              <Truck size={13} aria-hidden /> Candidature livreur
            </span>
            <h1 className="font-display text-3xl font-black leading-[1.1] tracking-tight text-foreground sm:text-4xl">
              Devenir livreur DeliKreol
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Vous choisissez vos zones et vos disponibilités. La candidature est étudiée avant toute activation.
            </p>
            <div className="flex gap-3 rounded-2xl border border-secondary/30 bg-secondary/10 p-4">
              <AlertTriangle size={20} className="mt-0.5 shrink-0 text-secondary" aria-hidden />
              <p className="text-sm leading-relaxed text-foreground">Les livreurs sont validés progressivement selon les zones, disponibilités et documents.</p>
            </div>
          </div>
        </header>

        {/* Étapes */}
        <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Étapes de la candidature">
          {STEPS.map((step, index) => (
            <li key={step} className="flex items-center gap-2 rounded-2xl border border-border/70 bg-card/70 px-3 py-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-black text-foreground">
                {index + 1}
              </span>
              <span className="truncate text-[11px] font-bold text-foreground">{step}</span>
            </li>
          ))}
        </ol>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" aria-describedby="livreur-aide">
          <p id="livreur-aide" className="text-xs leading-relaxed text-muted-foreground">
            Les champs marqués d’un astérisque sont obligatoires. Vos réponses servent à étudier votre candidature.
          </p>

          {/* Étape 1 */}
          <section className={cardClass} aria-labelledby="etape-coordonnees">
            <StepTitle step={1} id="etape-coordonnees" title="Coordonnées" hint="Qui êtes-vous et où êtes-vous basé ?" />
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="nom" className={labelClass}>Nom complet <span className="text-primary" aria-hidden="true">*</span></label>
                  <input id="nom" name="nom" type="text" required autoComplete="name" value={form.nom} onChange={handleChange} className={inputClass} placeholder="Marie Joseph" />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="telephone" className={labelClass}>Téléphone <span className="text-primary" aria-hidden="true">*</span></label>
                  <input id="telephone" name="telephone" type="tel" inputMode="tel" required autoComplete="tel" value={form.telephone} onChange={handleChange} className={inputClass} placeholder="0696 XX XX XX" />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="whatsapp" className={labelClass}>WhatsApp</label>
                  <input id="whatsapp" name="whatsapp" type="tel" inputMode="tel" value={form.whatsapp} onChange={handleChange} className={inputClass} placeholder="Si différent du téléphone" />
                  <p className={hintClass}>Facultatif.</p>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="email" className={labelClass}>Email</label>
                  <input id="email" name="email" type="email" autoComplete="email" value={form.email} onChange={handleChange} className={inputClass} placeholder="marie@exemple.mq" />
                  <p className={hintClass}>Facultatif, pour le suivi du dossier.</p>
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="commune" className={labelClass}>Commune de rattachement <span className="text-primary" aria-hidden="true">*</span></label>
                <select id="commune" name="commune" required value={form.commune} onChange={handleChange} className={inputClass}>
                  <option value="">— Votre commune —</option>
                  {martiniqueCommunes.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                </select>
              </div>
            </div>
          </section>

          {/* Étape 2 */}
          <section className={cardClass} aria-labelledby="etape-zones">
            <StepTitle
              step={2}
              id="etape-zones"
              title="Zones acceptées"
              hint={form.zonesAcceptees.length > 0 ? `${form.zonesAcceptees.length} zone${form.zonesAcceptees.length > 1 ? 's' : ''} sélectionnée${form.zonesAcceptees.length > 1 ? 's' : ''}` : 'Sélectionnez les communes où vous pouvez livrer.'}
            />
            <fieldset>
              <legend className="sr-only">Communes où vous acceptez des livraisons</legend>
              <div className="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 md:grid-cols-3">
                {martiniqueCommunes.map((c) => {
                  const active = form.zonesAcceptees.includes(c.name);
                  return (
                    <label
                      key={c.name}
                      className={`flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${active ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-background text-foreground hover:bg-muted'}`}
                    >
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => handleZoneToggle(c.name)}
                        className="h-4 w-4 shrink-0 accent-primary focus-visible:ring-2 focus-visible:ring-ring"
                      />
                      <span className="truncate">{c.name}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </section>

          {/* Étape 3 */}
          <section className={cardClass} aria-labelledby="etape-transport">
            <StepTitle step={3} id="etape-transport" title="Transport et disponibilité" hint="Comment et quand pouvez-vous livrer ?" />
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="moyenTransport" className={labelClass}>Moyen de transport <span className="text-primary" aria-hidden="true">*</span></label>
                <select id="moyenTransport" name="moyenTransport" required value={form.moyenTransport} onChange={handleChange} className={inputClass}>
                  <option value="">— Moyen de transport —</option>
                  {TRANSPORT_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="disponibilite" className={labelClass}>Disponibilité</label>
                  <input id="disponibilite" name="disponibilite" value={form.disponibilite} onChange={handleChange} className={inputClass} placeholder="Semaine, week-end, soir…" />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="horaires" className={labelClass}>Horaires possibles</label>
                  <input id="horaires" name="horaires" value={form.horaires} onChange={handleChange} className={inputClass} placeholder="ex : 11h–14h et 18h–21h" />
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="experienceLivraison" className={labelClass}>Expérience livraison / remarques</label>
                <textarea id="experienceLivraison" name="experienceLivraison" rows={4} value={form.experienceLivraison} onChange={handleChange} className={`${inputClass} resize-y`} placeholder="Expériences passées, véhicule, contraintes…" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="siret" className={labelClass}>SIRET</label>
                <input id="siret" name="siret" inputMode="numeric" value={form.siret} onChange={handleChange} className={inputClass} placeholder="SIRET de votre activité indépendante (si déjà obtenu)" />
                <p className={hintClass}>Facultatif si votre activité n’est pas encore immatriculée.</p>
              </div>
            </div>
          </section>

          {/* Étape 4 */}
          <section className={`${cardClass} border-success/30 bg-success/[0.05]`} aria-labelledby="etape-engagements">
            <StepTitle step={4} id="etape-engagements" title="Cadre prestataire indépendant" hint="Deux confirmations obligatoires avant l’envoi." />
            <div className="space-y-3">
              <div className="flex gap-3 rounded-2xl border border-success/25 bg-card p-4">
                <ShieldCheck size={18} className="mt-0.5 shrink-0 text-success" aria-hidden />
                <p className="text-sm leading-relaxed text-foreground">
                  DeliKreol référence des prestataires de livraison indépendants, pas des salariés. Vous restez libre d’accepter ou refuser une mission, de choisir vos zones et disponibilités, sans exclusivité ni horaires imposés. Avant activation commerciale, les justificatifs professionnels et assurances nécessaires doivent être valides.
                </p>
              </div>
              <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-2xl border border-border bg-card p-4">
                <input
                  required
                  type="checkbox"
                  checked={form.acceptsIndependentStatus}
                  onChange={(e) => setForm((prev) => ({ ...prev, acceptsIndependentStatus: e.target.checked }))}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-success focus-visible:ring-2 focus-visible:ring-ring"
                />
                <span className="text-sm font-semibold leading-snug text-foreground">
                  Je confirme candidater comme prestataire indépendant et comprendre qu’aucun contrat de travail, horaire imposé ou exclusivité n’est créé par cette candidature.
                </span>
              </label>
              <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-2xl border border-border bg-card p-4">
                <input
                  required
                  type="checkbox"
                  checked={form.acceptsServiceCharter}
                  onChange={(e) => setForm((prev) => ({ ...prev, acceptsServiceCharter: e.target.checked }))}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-success focus-visible:ring-2 focus-visible:ring-ring"
                />
                <span className="text-sm font-semibold leading-snug text-foreground">
                  J’accepte la charte de service : sécurité, respect du Code de la route, soin des commandes, preuve de remise et protection des données clients.
                </span>
              </label>
            </div>
          </section>

          {error && (
            <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-sm font-semibold text-foreground">
              {error}
            </div>
          )}

          <div className="space-y-2.5 rounded-3xl border border-border/70 bg-card p-4 shadow-soft sm:p-5">
            <button type="submit" disabled={submitting} className={primaryButtonClass}>
              <Send size={17} aria-hidden /> {submitting ? 'Envoi…' : 'Envoyer la candidature'}
            </button>
            <button type="button" onClick={openWhatsApp} className={whatsappButtonClass}>
              <MessageCircle size={17} aria-hidden /> WhatsApp direct
            </button>
            <p className="pt-1 text-center text-[11px] leading-relaxed text-muted-foreground">
              <Link to="/connexion?next=/espace-livreur" className="font-bold text-primary underline underline-offset-2">Se connecter à mon espace livreur</Link>
              <span className="mx-1.5" aria-hidden>·</span>
              <Link to="/devenir-partenaire#parcours-reseau" className="font-bold text-foreground underline underline-offset-2">Voir les autres parcours</Link>
            </p>
            <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-muted-foreground">
              <MapPin size={12} aria-hidden /> Martinique · candidature sans engagement
            </p>
          </div>
        </form>
      </div>
    </Layout>
  );
}
