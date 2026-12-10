import { validApplicationPhone } from '../../utils/validation';
import { useRef, useState, useEffect, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Store,
  Send,
  MessageCircle,
  CheckCircle2,
  Star,
  TrendingUp,
  Shield,
  Megaphone,
  Camera,
  Truck,
  PackageCheck,
} from 'lucide-react';
import { Layout } from '../../components/layout/Layout';
import { martiniqueCommunes } from '../../data/martiniqueCommunes';
import { supabase } from '../../lib/supabase';
import { trackPublicView } from '../../services/metricsService';
import { setPageMeta } from '../../services/seo';

const WHATSAPP_NUMBER = '596696653589';

const ACTIVITY_TYPES = [
  'Traiteur',
  'Snack',
  'Restaurant',
  'Food truck',
  'Pâtisserie',
  'Autre',
];

interface PartnerFormData {
  nomActivite: string;
  nomResponsable: string;
  telephone: string;
  whatsapp: string;
  email: string;
  commune: string;
  typeActivite: string;
  produitsProposés: string;
  horaires: string;
  conditionsRetrait: string;
  zonesPossibles: string;
  photosDisponibles: string;
  besoinAideMenu: boolean;
  message: string;
}

const initialFormData: PartnerFormData = {
  nomActivite: '',
  nomResponsable: '',
  telephone: '',
  whatsapp: '',
  email: '',
  commune: '',
  typeActivite: '',
  produitsProposés: '',
  horaires: '',
  conditionsRetrait: '',
  zonesPossibles: '',
  photosDisponibles: '',
  besoinAideMenu: false,
  message: '',
};

const BENEFITS = [
  {
    icon: TrendingUp,
    title: 'Visibilité immédiate',
    text: 'Présentez votre activité aux visiteurs de la plateforme pendant son développement.',
  },
  {
    icon: Shield,
    title: 'Zéro infrastructure',
    text: 'Pas de site web à créer, pas de système de commande à gérer.',
  },
  {
    icon: Megaphone,
    title: 'Marketing local inclus',
    text: "Visibilité et actions de communication à définir avec l’équipe.",
  },
  {
    icon: Star,
    title: 'Accompagnement personnalisé',
    text: 'Accompagnement possible pour préparer votre espace, sur accord.',
  },
];

const STEPS = [
  { title: 'Votre activité', text: 'Identité, contact et commune.' },
  { title: 'Votre offre', text: 'Plats, horaires, retrait et zones.' },
  { title: 'Validation', text: 'Étude par DELIKREOL puis accès à votre espace.' },
];

const cardClass = 'rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6';
const labelClass = 'block text-sm font-semibold text-foreground';
const hintClass = 'text-xs leading-relaxed text-muted-foreground';
const inputClass =
  'min-h-12 w-full rounded-xl border border-input bg-background px-4 py-3 text-base text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm';
const textareaClass = `${inputClass} resize-y`;
const primaryButtonClass =
  'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3 text-sm font-bold text-primary-foreground shadow-soft transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60';
const whatsappButtonClass =
  'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-success px-6 py-3 text-sm font-bold text-success-foreground shadow-soft transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const secondaryButtonClass =
  'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-border-strong/60 bg-background px-6 py-3 text-sm font-bold text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

function StepTitle({ step, id, title }: { step: number; id: string; title: string }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-black text-primary ring-1 ring-primary/25">
        {step}
      </span>
      <div>
        <h2 id={id} className="text-base font-black tracking-tight text-foreground">
          {title}
        </h2>
        <p className={hintClass}>Étape {step} sur 3</p>
      </div>
    </div>
  );
}

export default function DevenirPartenairePage() {
  useEffect(() => { trackPublicView(); setPageMeta('Devenir partenaire — DeliKreol | Traiteur en Martinique', 'Rejoignez DeliKreol comme traiteur partenaire en Martinique. Visibilité, commandes, croissance.'); }, []);
  const [form, setForm] = useState<PartnerFormData>(initialFormData);
  const [submitted, setSubmitted] = useState(false);
  const [submissionError, setSubmissionError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  const buildWhatsAppMessage = (): string => {
    const lines = [
      `🏪 *Candidature partenaire — DeliKreol*`,
      ``,
      `🏷️ Activité : ${form.nomActivite}`,
      `👤 Responsable : ${form.nomResponsable}`,
      `📞 Tél : ${form.telephone}`,
      form.whatsapp ? `💬 WhatsApp : ${form.whatsapp}` : '',
      form.email ? `📧 Email : ${form.email}` : '',
      `📍 Commune : ${form.commune}`,
      `🍽️ Type : ${form.typeActivite}`,
      form.produitsProposés ? `📋 Produits : ${form.produitsProposés}` : '',
      form.horaires ? `🕐 Horaires : ${form.horaires}` : '',
      form.conditionsRetrait ? `🚚 Retrait/livraison : ${form.conditionsRetrait}` : '',
      form.zonesPossibles ? `📍 Zones : ${form.zonesPossibles}` : '',
      `📸 Photos disponibles : ${form.photosDisponibles || 'Non précisé'}`,
      form.besoinAideMenu ? `✅ Besoin aide menu/photo : Oui` : '',
      form.message ? `💬 Message : ${form.message}` : '',
    ];
    return lines.filter(Boolean).join('\n');
  };

  const whatsappUrl = () =>
    `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(buildWhatsAppMessage())}`;

  const submissionInFlight = useRef(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submissionInFlight.current) return;
    setSubmissionError('');
    if (form.nomActivite.trim().length < 2 || form.nomResponsable.trim().length < 2 || !validApplicationPhone(form.telephone)) {
      setSubmissionError('Indiquez le nom de votre activité, le responsable et un numéro de téléphone valide.');
      return;
    }
    submissionInFlight.current = true;
    setSaving(true);
    try {
      // Persist on the real public applications table. Its RLS policy accepts
      // public applications with a valid business name and contact details.
      const { error } = await supabase.from('partner_applications').insert({
        contact_name: form.nomResponsable.trim(),
        business_name: form.nomActivite.trim(),
        phone: form.telephone.trim(),
        whatsapp: form.whatsapp.trim() || null,
        email: form.email.trim() || null,
        commune: form.commune,
        partner_type: 'vendor',
        activity_type: form.typeActivite,
        source: 'public_partner_portal',
        status: 'pending',
        details: {
          produits: form.produitsProposés,
          horaires: form.horaires,
          retrait_livraison: form.conditionsRetrait,
          zones: form.zonesPossibles,
          photos_disponibles: form.photosDisponibles,
          aide_menu: form.besoinAideMenu,
          message: form.message,
        },
      });
      if (error) throw error;
      setSubmitted(true);
    } catch (error) {
      console.error('[DevenirPartenaire] Enregistrement refusé', error);
      setSubmissionError('Votre candidature n’a pas été enregistrée. Utilisez WhatsApp ci-dessous pour transmettre directement votre demande.');
    } finally {
      submissionInFlight.current = false;
      setSaving(false);
    }
  };

  const openWhatsApp = () => {
    window.open(whatsappUrl(), '_blank', 'noopener,noreferrer');
  };

  if (submitted) {
    return (
      <Layout>
        <div className="mx-auto w-full max-w-lg px-4 pb-16 pt-10 text-center sm:pt-16">
          <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-card p-7 shadow-soft">
            <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-44 w-44 rounded-full bg-success/15 blur-3xl" />
            <div className="relative space-y-5">
              <div className="mx-auto inline-flex rounded-2xl bg-success/10 p-4 text-success ring-1 ring-success/25">
                <CheckCircle2 size={40} aria-hidden />
              </div>
              <h2 className="font-display text-2xl font-black tracking-tight text-foreground">Candidature enregistrée</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Votre candidature est enregistrée pour examen. L’activation de votre espace reste soumise à validation.
              </p>
              <p className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-xs font-bold text-foreground">
                Statut : <span className="text-primary">en attente de validation</span>
              </p>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Vous pouvez compléter votre dossier ou contacter l’équipe pour préparer votre catalogue.
              </p>
              <div className="space-y-2.5 pt-2">
                <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className={whatsappButtonClass}>
                  <MessageCircle size={18} aria-hidden />
                  Suivi par WhatsApp
                </a>
                <Link to="/" className={secondaryButtonClass}>
                  Retour à l'accueil
                </Link>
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
          <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-primary/15 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-16 h-48 w-48 rounded-full bg-accent/10 blur-3xl" />
          <div className="relative space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
              <Store size={13} aria-hidden />
              Rejoignez le réseau
            </span>
            <h1 className="font-display text-3xl font-black leading-[1.1] tracking-tight text-foreground sm:text-4xl">
              Devenir partenaire
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              Vous êtes traiteur, restaurateur ou producteur en Martinique ? Rejoignez DeliKreol et
              donnez de la visibilité à votre savoir-faire. Nous nous occupons de la mise en avant,
              des commandes et de la logistique.
            </p>
            <ul className="flex flex-wrap gap-2 pt-1">
              {['Candidature étudiée par DELIKREOL', 'Espace partenaire après validation', 'Suivi par WhatsApp'].map((chip) => (
                <li key={chip} className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-background/70 px-3 py-1.5 text-[11px] font-semibold text-foreground">
                  <CheckCircle2 size={12} className="text-primary" aria-hidden />
                  {chip}
                </li>
              ))}
            </ul>
          </div>
        </header>

        {/* Étapes */}
        <ol className="mt-4 grid gap-2 sm:grid-cols-3" aria-label="Étapes de la candidature">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex items-start gap-3 rounded-2xl border border-border/70 bg-card/70 p-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-black text-foreground">
                {index + 1}
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground">{step.title}</p>
                <p className="text-[11px] leading-snug text-muted-foreground">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>

        {/* Parcours réseau : chaque partenaire possède son inscription et son espace */}
        <section className="mt-8" aria-labelledby="parcours-reseau">
          <div className="mb-4">
            <h2 id="parcours-reseau" className="font-display text-xl font-black tracking-tight text-foreground">Choisissez votre parcours partenaire</h2>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Les candidatures sont étudiées par DELIKREOL. Après validation, connectez-vous avec votre email pour accéder à votre espace.</p>
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-2xl border border-primary/25 bg-card p-4">
              <div className="mb-2 flex items-center gap-2 text-primary"><Store size={19} aria-hidden /><h3 className="text-sm font-bold">Traiteur</h3></div>
              <p className="mb-4 text-xs leading-relaxed text-muted-foreground">Ajoutez vos plats, menus, sauces, garnitures et boissons.</p>
              <div className="flex flex-wrap gap-2">
                <a href="#candidature-partenaire" className="inline-flex min-h-9 items-center justify-center rounded-xl bg-primary px-3 py-2 text-xs font-bold text-primary-foreground transition hover:brightness-95">Candidater</a>
                <Link to="/connexion?next=/espace-partenaire" className="inline-flex min-h-9 items-center justify-center rounded-xl border border-primary/30 px-3 py-2 text-xs font-bold text-primary transition hover:bg-primary/10">Se connecter</Link>
              </div>
            </div>
            <div className="rounded-2xl border border-secondary/25 bg-card p-4">
              <div className="mb-2 flex items-center gap-2 text-secondary"><Truck size={19} aria-hidden /><h3 className="text-sm font-bold">Livreur</h3></div>
              <p className="mb-4 text-xs leading-relaxed text-muted-foreground">Indiquez vos zones, votre véhicule et vos disponibilités.</p>
              <div className="flex flex-wrap gap-2">
                <Link to="/devenir-livreur" className="inline-flex min-h-9 items-center justify-center rounded-xl bg-secondary px-3 py-2 text-xs font-bold text-secondary-foreground transition hover:brightness-95">Candidater</Link>
                <Link to="/connexion?next=/espace-livreur" className="inline-flex min-h-9 items-center justify-center rounded-xl border border-secondary/30 px-3 py-2 text-xs font-bold text-secondary transition hover:bg-secondary/10">Se connecter</Link>
              </div>
            </div>
            <div className="rounded-2xl border border-success/25 bg-card p-4">
              <div className="mb-2 flex items-center gap-2 text-success"><PackageCheck size={19} aria-hidden /><h3 className="text-sm font-bold">Point relais</h3></div>
              <p className="mb-4 text-xs leading-relaxed text-muted-foreground">Proposez votre commerce comme point de retrait.</p>
              <div className="flex flex-wrap gap-2">
                <Link to="/devenir-point-relais" className="inline-flex min-h-9 items-center justify-center rounded-xl bg-success px-3 py-2 text-xs font-bold text-success-foreground transition hover:brightness-95">Candidater</Link>
                <Link to="/connexion?next=/espace-relais" className="inline-flex min-h-9 items-center justify-center rounded-xl border border-success/30 px-3 py-2 text-xs font-bold text-success transition hover:bg-success/10">Se connecter</Link>
              </div>
            </div>
          </div>
        </section>

        {/* Bénéfices */}
        <section className="mt-8 grid gap-2.5 sm:grid-cols-2" aria-label="Ce que vous apporte le réseau">
          {BENEFITS.map((b) => {
            const Icon = b.icon;
            return (
              <div key={b.title} className="flex gap-3 rounded-2xl border border-border/70 bg-card p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Icon size={19} aria-hidden />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-foreground">{b.title}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{b.text}</p>
                </div>
              </div>
            );
          })}
        </section>

        {/* Forfaits partenaires */}
        <section className="mt-8" aria-labelledby="forfaits">
          <h2 id="forfaits" className="font-display text-xl font-black tracking-tight text-foreground">Forfaits DELIKREOL</h2>
          <p className="mb-4 mt-1 text-sm leading-relaxed text-muted-foreground">Pendant la phase pilote, envoyez vos corrections à DELIKREOL par WhatsApp. Nous les appliquons gratuitement avant publication. L'accès modification directe arrivera prochainement.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="relative overflow-hidden rounded-2xl border-2 border-success/40 bg-success/[0.07] p-5">
              <span className="inline-flex items-center rounded-full bg-success px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-success-foreground">Phase pilote</span>
              <h3 className="mt-2 text-lg font-bold text-foreground">Accès autonome</h3>
              <p className="my-1.5 text-3xl font-black text-success">0 €</p>
              <p className="mb-3 text-xs leading-relaxed text-muted-foreground">Envoyez vos corrections à DELIKREOL. Nous les appliquons gratuitement.</p>
              <ul className="space-y-1.5 text-xs text-foreground">
                <li>✅ Corrections gratuites par WhatsApp</li>
                <li>✅ Photos, prix, description, bio</li>
                <li>✅ Accès espace partenaire (prochainement)</li>
                <li>✅ Support par email</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-primary/25 bg-card p-5">
              <h3 className="text-lg font-bold text-foreground">Mise en ligne</h3>
              <p className="my-1.5 text-3xl font-black text-primary">49 €</p>
              <p className="mb-3 text-xs leading-relaxed text-muted-foreground">Import jusqu'à 10 photos + correction descriptions</p>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                <li>📸 Import jusqu'à 10 photos</li>
                <li>✏️ Correction descriptions principales</li>
                <li>🚀 Mise en ligne complète</li>
                <li>✅ Validation avant publication</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-primary/25 bg-card p-5">
              <h3 className="text-lg font-bold text-foreground">Catalogue optimisé</h3>
              <p className="my-1.5 text-3xl font-black text-primary">89 €</p>
              <p className="mb-3 text-xs leading-relaxed text-muted-foreground">Import 25 photos + rédaction complète + bio optimisée</p>
              <ul className="space-y-1.5 text-xs text-muted-foreground">
                <li>📸 Import jusqu'à 25 photos</li>
                <li>✍️ Rédaction descriptions complètes</li>
                <li>📂 Structuration catégories</li>
                <li>🌟 Bio optimisée et fiche vendeuse</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-secondary/30 bg-secondary/[0.08] p-5">
              <h3 className="text-lg font-bold text-foreground">Gestion mensuelle</h3>
              <p className="my-1.5 text-3xl font-black text-secondary">39 €<span className="text-sm font-normal text-muted-foreground">/mois</span></p>
              <p className="mb-3 text-xs leading-relaxed text-muted-foreground">Mise à jour régulière : nouveaux plats, prix, promos</p>
              <ul className="space-y-1.5 text-xs text-foreground">
                <li>🔄 Mise à jour mensuelle</li>
                <li>🍽️ Nouveaux plats et prix</li>
                <li>📸 Photos et promos</li>
                <li>⏰ Disponibilités en temps réel</li>
              </ul>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">💡 Partenaires pilotes existants (Coco's Food, Ninice, Saveurs d'Afrique) : codes accès déjà préparés. Contactez-nous pour les recevoir.</p>
        </section>

        {/* Formulaire */}
        <form
          id="candidature-partenaire"
          onSubmit={handleSubmit}
          className="mt-8 space-y-4 scroll-mt-20"
          aria-describedby="candidature-aide"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-black tracking-tight text-foreground">Votre candidature</h2>
            <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">3 étapes</span>
          </div>
          <p id="candidature-aide" className="text-xs leading-relaxed text-muted-foreground">
            Les champs marqués d’un astérisque sont obligatoires. Vos informations servent uniquement à étudier votre candidature.
          </p>

          {/* Étape 1 — activité */}
          <section className={cardClass} aria-labelledby="etape-activite">
            <StepTitle step={1} id="etape-activite" title="Votre activité" />

            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="nomActivite" className={labelClass}>
                    Nom de l'activité <span className="text-primary" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="nomActivite"
                    name="nomActivite"
                    type="text"
                    required
                    autoComplete="organization"
                    value={form.nomActivite}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="Chez Tatie Rose"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="nomResponsable" className={labelClass}>
                    Nom du responsable <span className="text-primary" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="nomResponsable"
                    name="nomResponsable"
                    type="text"
                    required
                    autoComplete="name"
                    value={form.nomResponsable}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="Rose Martin"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="telephone" className={labelClass}>
                    Téléphone <span className="text-primary" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="telephone"
                    name="telephone"
                    type="tel"
                    inputMode="tel"
                    required
                    autoComplete="tel"
                    value={form.telephone}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="0696 XX XX XX"
                  />
                  <p className={hintClass}>Numéro joignable pour valider le dossier.</p>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="whatsapp" className={labelClass}>WhatsApp</label>
                  <input
                    id="whatsapp"
                    name="whatsapp"
                    type="tel"
                    inputMode="tel"
                    value={form.whatsapp}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="Même numéro ou différent"
                  />
                  <p className={hintClass}>Facultatif, pour un échange plus rapide.</p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="email" className={labelClass}>Email</label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={handleChange}
                    className={inputClass}
                    placeholder="rose@exemple.mq"
                  />
                  <p className={hintClass}>Sert à créer votre accès après validation.</p>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="commune" className={labelClass}>
                    Commune <span className="text-primary" aria-hidden="true">*</span>
                  </label>
                  <select
                    id="commune"
                    name="commune"
                    required
                    value={form.commune}
                    onChange={handleChange}
                    className={inputClass}
                  >
                    <option value="">— Choisir une commune —</option>
                    {martiniqueCommunes.map((c) => (
                      <option key={c.name} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="typeActivite" className={labelClass}>
                  Type d'activité <span className="text-primary" aria-hidden="true">*</span>
                </label>
                <select
                  id="typeActivite"
                  name="typeActivite"
                  required
                  value={form.typeActivite}
                  onChange={handleChange}
                  className={inputClass}
                >
                  <option value="">— Choisir —</option>
                  {ACTIVITY_TYPES.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* Étape 2 — offre */}
          <section className={cardClass} aria-labelledby="etape-offre">
            <StepTitle step={2} id="etape-offre" title="Détails de votre offre" />

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="produitsProposés" className={labelClass}>Produits / plats proposés</label>
                <textarea
                  id="produitsProposés"
                  name="produitsProposés"
                  rows={3}
                  value={form.produitsProposés}
                  onChange={handleChange}
                  className={textareaClass}
                  placeholder="Colombo poulet, accras, bokit, grillades…"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="horaires" className={labelClass}>Horaires d'activité</label>
                  <textarea
                    id="horaires"
                    name="horaires"
                    rows={2}
                    value={form.horaires}
                    onChange={handleChange}
                    className={textareaClass}
                    placeholder="Lundi–Vendredi 10h–14h, Samedi 11h–15h"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="conditionsRetrait" className={labelClass}>Conditions retrait / livraison</label>
                  <textarea
                    id="conditionsRetrait"
                    name="conditionsRetrait"
                    rows={2}
                    value={form.conditionsRetrait}
                    onChange={handleChange}
                    className={textareaClass}
                    placeholder="Retrait sur place, livraison possible…"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="zonesPossibles" className={labelClass}>Zones de livraison possibles</label>
                <textarea
                  id="zonesPossibles"
                  name="zonesPossibles"
                  rows={2}
                  value={form.zonesPossibles}
                  onChange={handleChange}
                  className={textareaClass}
                  placeholder="Fort-de-France, Lamentin, Schœlcher…"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="photosDisponibles" className={labelClass}>
                    <Camera size={14} className="mr-1 inline" aria-hidden />
                    Photos de vos plats disponibles ?
                  </label>
                  <select
                    id="photosDisponibles"
                    name="photosDisponibles"
                    value={form.photosDisponibles}
                    onChange={handleChange}
                    className={inputClass}
                  >
                    <option value="">— Choisir —</option>
                    <option value="Oui">Oui</option>
                    <option value="Non">Non</option>
                  </select>
                </div>
                <label className="flex cursor-pointer items-start gap-3 self-end rounded-xl border border-border/70 bg-muted/50 p-3.5">
                  <input
                    type="checkbox"
                    name="besoinAideMenu"
                    checked={form.besoinAideMenu}
                    onChange={handleChange}
                    className="mt-0.5 h-5 w-5 shrink-0 rounded border-border accent-primary focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <span className="text-sm font-semibold leading-snug text-foreground">
                    J'ai besoin d'aide pour le menu / les photos
                  </span>
                </label>
              </div>
            </div>
          </section>

          {/* Étape 3 — message */}
          <section className={cardClass} aria-labelledby="etape-message">
            <StepTitle step={3} id="etape-message" title="Message et envoi" />
            <div className="space-y-1.5">
              <label htmlFor="message" className={labelClass}>Message complémentaire</label>
              <textarea
                id="message"
                name="message"
                rows={4}
                value={form.message}
                onChange={handleChange}
                className={textareaClass}
                placeholder="Parlez-nous de votre activité, vos projets…"
              />
            </div>
          </section>

          {/* Envoi */}
          {submissionError && (
            <div role="alert" className="space-y-3 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-foreground">
              <p className="font-bold">{submissionError}</p>
              <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-destructive/40 bg-background px-4 py-2 font-bold text-foreground transition hover:bg-muted">
                <MessageCircle size={18} aria-hidden /> Transmettre ma candidature sur WhatsApp
              </a>
            </div>
          )}

          <div className="space-y-2.5 rounded-3xl border border-border/70 bg-card p-4 shadow-soft sm:p-5">
            <button type="submit" disabled={saving} className={primaryButtonClass}>
              <Send size={17} aria-hidden />
              {saving ? 'Enregistrement…' : 'Envoyer ma candidature'}
            </button>
            <button type="button" onClick={openWhatsApp} className={whatsappButtonClass}>
              <MessageCircle size={17} aria-hidden />
              Envoyer par WhatsApp
            </button>
            <p className="pt-1 text-center text-[11px] leading-relaxed text-muted-foreground">
              Vous avez déjà un espace ?{' '}
              <Link to="/connexion?next=/espace-partenaire" className="font-bold text-primary underline underline-offset-2">
                Se connecter
              </Link>
            </p>
          </div>
        </form>
      </div>
    </Layout>
  );
}
