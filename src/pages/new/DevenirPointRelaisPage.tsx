import { validApplicationPhone } from '../../utils/validation';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { PackageCheck, Send, MessageCircle, CheckCircle2, Store, Clock } from 'lucide-react';
import { Layout } from '../../components/layout/Layout';
import { martiniqueCommunes } from '../../data/martiniqueCommunes';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';

const WHATSAPP_NUMBER = '596696653589';

const STEPS = ['Établissement', 'Contact', 'Retrait'];

const cardClass = 'rounded-3xl border border-border/70 bg-card p-5 shadow-soft sm:p-6';
const labelClass = 'mb-1.5 block text-sm font-semibold text-foreground';
const hintClass = 'mt-1 text-xs leading-relaxed text-muted-foreground';
const controlClass =
  'min-h-12 w-full rounded-xl border border-input bg-card px-4 py-3 text-base text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/20 sm:text-sm';
const primaryButtonClass =
  'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-soft transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-60';
const whatsappButtonClass =
  'inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-success px-5 py-3 text-sm font-bold text-success-foreground shadow-soft transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const ghostButtonClass =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-border-strong/60 bg-background px-4 py-2.5 text-xs font-bold text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const FIELD_LABELS: Record<string, string> = {
  business_name: 'Établissement',
  manager_name: 'Responsable',
  phone: 'Téléphone',
  whatsapp: 'WhatsApp',
  email: 'Email',
  commune: 'Commune',
  address: 'Adresse',
  opening_hours: 'Horaires',
  capacity: 'Capacité (colis/jour)',
};

function StepTitle({ step, id, title, hint }: { step: number; id: string; title: string; hint: string }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-black text-primary ring-1 ring-primary/25">
        {step}
      </span>
      <div className="min-w-0">
        <h2 id={id} className="text-base font-black tracking-tight text-foreground">{title}</h2>
        <p className={hintClass}>{hint}</p>
      </div>
    </div>
  );
}

export function DevenirPointRelaisPage() {
  const { user, profile } = useAuth();
  const [linkedVendor, setLinkedVendor] = useState(false);
  const [form, setForm] = useState({ business_name: '', manager_name: '', phone: '', whatsapp: '', email: '', commune: '', address: '', opening_hours: '', capacity: '' });
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // Un traiteur connecté conserve son compte. On préremplit sa candidature
  // relais à partir de sa fiche, sans changer ses droits ni activer le relais.
  useEffect(() => {
    if (!user?.id) return;
    let mounted = true;
    void supabase.from('vendors')
      .select('business_name,name,phone,whatsapp,email,commune,address')
      .eq('user_id', user.id).limit(1).maybeSingle()
      .then(({ data, error }) => {
        if (!mounted || error || !data) return;
        setLinkedVendor(true);
        setForm(current => ({
          ...current,
          business_name: current.business_name || data.business_name || data.name || '',
          manager_name: current.manager_name || profile?.full_name || '',
          phone: current.phone || data.phone || '',
          whatsapp: current.whatsapp || data.whatsapp || '',
          email: current.email || data.email || user.email || '',
          commune: current.commune || data.commune || '',
          address: current.address || data.address || '',
        }));
      });
    return () => { mounted = false; };
  }, [user?.id, user?.email, profile?.full_name]);

  const whatsappUrl = () => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(['Bonjour, je souhaite devenir point relais DELIKREOL.', ...Object.entries(form).filter(([,v]) => v.trim()).map(([k,v]) => `${FIELD_LABELS[k] ?? k} : ${v}`)].join('\n'))}`;

  const handleChange = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const submissionInFlight = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submissionInFlight.current) return;
    setError('');
    if (form.business_name.trim().length < 2 || form.manager_name.trim().length < 2 || !form.phone || !form.commune) { setError('Nom de l’établissement, responsable, téléphone et commune requis'); return; }
    if (!validApplicationPhone(form.phone)) { setError('Indiquez un numéro de téléphone valide'); return; }
    submissionInFlight.current = true;
    setSubmitting(true);
    try {
      if (supabase) {
        const { error: dbErr } = await supabase.from('relay_point_applications').insert([{ ...form, business_name: form.business_name.trim(), manager_name: form.manager_name.trim(), place_name: form.business_name.trim(), owner_name: form.manager_name.trim() }]);
        if (dbErr) throw dbErr;
      } else throw new Error('supabase non disponible');
      setSent(true);
    } catch {
      setError('Votre candidature n’a pas été enregistrée. Transmettez-la directement par WhatsApp.');
    } finally {
      submissionInFlight.current = false;
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <Layout>
        <div className="mx-auto w-full max-w-lg px-4 pb-16 pt-10 text-center sm:pt-16">
          <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-card p-7 shadow-soft">
            <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-44 w-44 rounded-full bg-success/15 blur-3xl" />
            <div className="relative space-y-5">
              <div className="mx-auto inline-flex rounded-2xl bg-success/10 p-4 text-success ring-1 ring-success/25">
                <CheckCircle2 size={40} aria-hidden />
              </div>
              <h1 className="font-display text-2xl font-black tracking-tight text-foreground">Merci pour votre candidature</h1>
              <p className="text-sm leading-relaxed text-muted-foreground">Votre candidature sera examinée avant toute activation du point relais.</p>
              <p className="text-sm leading-relaxed text-muted-foreground">Vous avez une question ? Contactez-nous sur WhatsApp.</p>
              <div className="space-y-2.5 pt-2">
                <a href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('Bonjour, je viens de candidater comme point relais DELIKREOL.')}`} target="_blank" rel="noopener noreferrer" className={whatsappButtonClass}>
                  <MessageCircle size={18} aria-hidden /> Nous contacter
                </a>
                <Link to="/" className={ghostButtonClass}>Retour à l’accueil</Link>
              </div>
            </div>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="mx-auto w-full max-w-xl px-4 pb-16 pt-6 sm:px-5 md:pt-10">
        {/* En-tête */}
        <header className="relative overflow-hidden rounded-3xl border border-border/70 bg-card/85 p-6 shadow-soft sm:p-7">
          <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-52 w-52 rounded-full bg-success/15 blur-3xl" />
          <div className="relative space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-success/25 bg-success/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-success">
              <PackageCheck size={13} aria-hidden /> Réseau relais
            </span>
            <h1 className="font-display text-3xl font-black leading-[1.1] tracking-tight text-foreground">Devenir point relais</h1>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Proposez votre commerce ou votre activité de traiteur comme point de retrait Click & Collect DELIKREOL.
            </p>
          </div>
        </header>

        {linkedVendor && (
          <div className="mt-4 rounded-2xl border border-success/30 bg-success/10 p-4 text-sm text-foreground">
            <p className="font-bold">Vous êtes déjà traiteur DELIKREOL.</p>
            <p className="mt-1">Vous pouvez candidater comme point relais avec ce même compte. Vos plats, vos accès et votre retrait actuel sont conservés. Le relais d’autres commandes sera activé après contrôle des horaires, de la capacité et des conditions de conservation.</p>
          </div>
        )}

        {/* Étapes + accès */}
        <ol className="mt-4 grid grid-cols-3 gap-2" aria-label="Étapes de la candidature">
          {STEPS.map((step, index) => (
            <li key={step} className="flex items-center gap-2 rounded-2xl border border-border/70 bg-card/70 px-2.5 py-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-black text-foreground">{index + 1}</span>
              <span className="truncate text-[11px] font-bold text-foreground">{step}</span>
            </li>
          ))}
        </ol>

        <div className="mt-4 flex flex-wrap gap-2">
          <Link to="/connexion?next=/espace-relais" className={ghostButtonClass}>
            <Store size={14} aria-hidden /> Déjà partenaire ? Se connecter
          </Link>
          <Link to="/devenir-partenaire#parcours-reseau" className={ghostButtonClass}>Voir les autres parcours</Link>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" aria-describedby="relais-aide">
          <p id="relais-aide" className="text-xs leading-relaxed text-muted-foreground">
            Les champs marqués d’un astérisque sont obligatoires. Un traiteur peut aussi devenir point relais Click & Collect, sans deuxième compte, après validation de son établissement et de la capacité de conservation.
          </p>

          {/* Étape 1 — établissement */}
          <section className={`${cardClass} bg-muted/30`} aria-labelledby="etape-etablissement">
            <StepTitle step={1} id="etape-etablissement" title="Votre établissement" hint="Étape 1 sur 3" />
            <div>
              <label htmlFor="business_name" className={labelClass}>Nom de l'établissement <span className="text-primary" aria-hidden="true">*</span></label>
              <input id="business_name" autoComplete="organization" value={form.business_name} onChange={e => handleChange('business_name', e.target.value)} className={controlClass} placeholder="Épicerie Chez Léa" />
            </div>
          </section>

          {/* Étape 2 — contact */}
          <section className={`${cardClass} bg-muted/30`} aria-labelledby="etape-contact">
            <StepTitle step={2} id="etape-contact" title="Votre contact" hint="Étape 2 sur 3" />
            <div className="space-y-4">
              <div>
                <label htmlFor="manager_name" className={labelClass}>Responsable <span className="text-primary" aria-hidden="true">*</span></label>
                <input id="manager_name" required autoComplete="name" value={form.manager_name} onChange={e => handleChange('manager_name', e.target.value)} className={controlClass} placeholder="Nom du responsable" />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="phone" className={labelClass}>Téléphone <span className="text-primary" aria-hidden="true">*</span></label>
                  <input id="phone" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={e => handleChange('phone', e.target.value)} placeholder="0696 XX XX XX" className={controlClass} />
                  <p className={hintClass}>Numéro Martinique (0696/0697).</p>
                </div>
                <div>
                  <label htmlFor="whatsapp" className={labelClass}>WhatsApp</label>
                  <input id="whatsapp" type="tel" inputMode="tel" value={form.whatsapp} onChange={e => handleChange('whatsapp', e.target.value)} placeholder="0696…" className={controlClass} />
                  <p className={hintClass}>Facultatif.</p>
                </div>
              </div>
              <div>
                <label htmlFor="email" className={labelClass}>Email</label>
                <input id="email" type="email" autoComplete="email" value={form.email} onChange={e => handleChange('email', e.target.value)} className={controlClass} placeholder="contact@exemple.mq" />
              </div>
            </div>
          </section>

          {/* Étape 3 — retrait */}
          <section className={`${cardClass} bg-muted/30`} aria-labelledby="etape-retrait">
            <StepTitle step={3} id="etape-retrait" title="Retrait et capacité d’accueil" hint="Étape 3 sur 3" />
            <div className="space-y-4">
              <div>
                <label htmlFor="commune" className={labelClass}>Commune <span className="text-primary" aria-hidden="true">*</span></label>
                <select id="commune" value={form.commune} onChange={e => handleChange('commune', e.target.value)} className={controlClass}>
                  <option value="">Sélectionner une commune</option>
                  {martiniqueCommunes.slice(0, 34).map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="address" className={labelClass}>Adresse</label>
                <input id="address" autoComplete="street-address" value={form.address} onChange={e => handleChange('address', e.target.value)} className={controlClass} placeholder="Rue, quartier, ville" />
              </div>
              <div>
                <label htmlFor="opening_hours" className={labelClass}><Clock size={14} className="mr-1 inline" aria-hidden />Horaires d'ouverture</label>
                <input id="opening_hours" value={form.opening_hours} onChange={e => handleChange('opening_hours', e.target.value)} placeholder="ex : Lun-Sam 8h-19h" className={controlClass} />
              </div>
              <div>
                <label htmlFor="capacity" className={labelClass}>Capacité (colis/jour)</label>
                <input id="capacity" inputMode="numeric" value={form.capacity} onChange={e => handleChange('capacity', e.target.value)} className={controlClass} />
                <p className={hintClass}>Une estimation suffit, elle sera confirmée ensemble.</p>
              </div>
            </div>
          </section>

          {error && <p className="rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-sm font-semibold text-foreground" role="alert">{error}</p>}

          <div className="space-y-2.5 rounded-3xl border border-border/70 bg-card p-4 shadow-soft sm:p-5">
            <button type="submit" disabled={submitting} className={primaryButtonClass}>
              <Send size={17} aria-hidden /> Envoyer ma candidature
            </button>
            <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className={whatsappButtonClass}>
              <MessageCircle size={17} aria-hidden /> Transmettre ma candidature sur WhatsApp
            </a>
          </div>
        </form>
      </div>
    </Layout>
  );
}
