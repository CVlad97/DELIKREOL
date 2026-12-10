import { useEffect, useState } from'react';
import { supabase } from'../../lib/supabase';
import { useToast } from'../../contexts/ToastContext';
import {
 Loader,
 MessageCircle,
 CheckCircle2,
 Phone,
 Mail,
 MapPin,
 Calendar,
 Store,
 User,
} from'lucide-react';

interface PartnerApplication {
 id: string;
 contact_name: string | null;
 business_name: string;
 email: string | null;
 phone: string;
 commune: string;
 activity_type: string;
 details: { message?: string } | null;
 status: string | null;
 created_at: string;
}

const NEW_STATUSES = ['new', 'pending', 'pending_review', 'a_verifier'];
const VALIDATED_STATUSES = ['validated', 'accepted', 'integrated'];

function statusGroup(status: string | null) {
 if (status === null || NEW_STATUSES.includes(status)) return 'new';
 if (VALIDATED_STATUSES.includes(status)) return 'validated';
 if (status === 'rejected' || status === 'refused') return 'rejected';
 return status;
}

const STATUS_CONFIG: Record<string, { label: string; class: string }> = {
 new: { label:'Nouveau', class:'badge badge-warning' },
 contacted: { label:'Contacté', class:'badge badge-info' },
 validated: { label:'Validé', class:'badge badge-success' },
 rejected: { label:'Refusé', class:'badge badge-warning' },
};

const WHATSAPP_BASE ='596696653589';

export default function AdminPartnersApplications() {
 const [applications, setApplications] = useState<PartnerApplication[]>([]);
 const [loading, setLoading] = useState(true);
 const [loadError, setLoadError] = useState(false);
 const [updating, setUpdating] = useState(false);
 const [filter, setFilter] = useState<'all' |'new' |'contacted' |'validated'>('all');
 const { showToast } = useToast();

 useEffect(() => {
 loadApplications();
 }, []);

 const loadApplications = async () => {
 setLoading(true);
 setLoadError(false);
 try {
 const { data, error } = await supabase
 .from('partner_applications')
 .select('*')
 .order('created_at', { ascending: false });

 if (error) throw error;
 setApplications(data || []);
 } catch (error) {
 console.error('Error loading partner applications:', error);
 setLoadError(true);
 showToast('Erreur lors du chargement des candidatures','error');
 } finally {
 setLoading(false);
 }
 };

 const updateStatus = async (id: string, status:'contacted' |'validated') => {
 setUpdating(true);
 try {
 const { data, error } = await supabase
 .from('partner_applications')
 .update({ status })
 .eq('id', id)
 .select('id,status')
 .maybeSingle();

 if (error || !data) throw error ?? new Error('Aucune candidature modifiée');

 setApplications((current) => current.map((app) => app.id === data.id ? { ...app, status: data.status } : app));
 showToast(
 status ==='contacted'
 ?'Candidature marquée comme contactée'
 :'Candidature validée','success'
 );
 } catch (error) {
 console.error('Error updating application:', error);
 showToast('Statut non enregistré. Réessayez ou vérifiez vos droits administrateur.','error');
 } finally {
 setUpdating(false);
 }
 };

 const getWhatsAppLink = (phone: string | null | undefined) => {
 const cleaned = String(phone ?? '').replace(/[^0-9]/g,'');
 const number = cleaned.startsWith('596') ? cleaned : `596${cleaned.replace(/^0+/,'')}`;
 const app = applications.find((item) => item.phone === phone);
 const name = app?.business_name || app?.contact_name ||'partenaire';
 const message = `Bonjour ${name}, votre dossier partenaire DELIKREOL est enregistré. Pour finaliser votre activation, merci de confirmer vos coordonnées, votre catalogue, vos disponibilités, vos modes retrait/livraison et votre moyen d’encaissement. Ne transmettez aucun mot de passe ni code par WhatsApp. Connexion : https://delikreol.com/connexion/?next=/catalogue-partenaire`;
 return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
 };

 const getWhatsAppSupportLink = () => {
 return `https://wa.me/${WHATSAPP_BASE}`;
 };

 const filteredApplications = applications.filter((app) => {
 if (filter ==='all') return true;
 return statusGroup(app.status) === filter;
 });

 const stats = {
 total: applications.length,
 new: applications.filter((a) => statusGroup(a.status) ==='new').length,
 contacted: applications.filter((a) => a.status ==='contacted').length,
 validated: applications.filter((a) => statusGroup(a.status) ==='validated').length,
 };

 if (loading) {
 return (
 <div className="flex items-center justify-center h-64">
 <Loader className="h-8 w-8 text-success animate-spin" />
 </div>
 );
 }

 return (
 <div className="pageSection">
 <div className="mb-8">
 <h1 className="text-3xl font-bold text-foreground mb-2">Candidatures partenaires</h1>
 <p className="text-muted-foreground">
 Gérez les candidatures reçues via le formulaire"Devenir partenaire" —{''}
 <a
 href={getWhatsAppSupportLink()}
 target="_blank"
 rel="noopener noreferrer"
 className="text-success hover:text-success font-medium"
 >
 contacter le support
 </a>
 </p>
 </div>

 {loadError && (
 <div role="alert" className="mb-6 text-destructive">
 Impossible de charger les candidatures.
 <button type="button" className="ml-3 underline" onClick={() => void loadApplications()}>Réessayer</button>
 </div>
 )}

 {/* Stats cards */}
 <div className="grid grid-cols-2 gap-4 mb-8 lg:grid-cols-4">
 <div className="card">
 <div className="text-sm text-muted-foreground mb-1">Total</div>
 <div className="text-3xl font-bold text-foreground">{stats.total}</div>
 </div>
 <div className="card" style={{ backgroundColor:'#fef3c7', borderColor:'#fbbf24' }}>
 <div className="text-sm text-muted-foreground mb-1">Nouveaux</div>
 <div className="text-3xl font-bold text-amber-900">{stats.new}</div>
 </div>
 <div className="card" style={{ backgroundColor:'#dbeafe', borderColor:'#60a5fa' }}>
 <div className="text-sm text-blue-700 mb-1">Contactés</div>
 <div className="text-3xl font-bold text-blue-900">{stats.contacted}</div>
 </div>
 <div className="card" style={{ backgroundColor:'#d1fae5', borderColor:'#34d399' }}>
 <div className="text-sm text-green-700 mb-1">Validés</div>
 <div className="text-3xl font-bold text-green-900">{stats.validated}</div>
 </div>
 </div>

 {/* Filters */}
 <div className="card mb-6">
 <div className="p-4 border-b border-input">
 <div className="flex gap-2 flex-wrap">
 {(['all','new','contacted','validated'] as const).map((f) => (
 <button
 key={f}
 onClick={() => setFilter(f)}
 className={`btn ${
 filter === f ?'btnPrimary' :''
 }`}
 >
 {f ==='all' && `Toutes (${stats.total})`}
 {f ==='new' && `Nouvelles (${stats.new})`}
 {f ==='contacted' && `Contactées (${stats.contacted})`}
 {f ==='validated' && `Validées (${stats.validated})`}
 </button>
 ))}
 </div>
 </div>

 {/* Applications list */}
 <div className="divide-y divide-gray-200">
 {loadError ? null : filteredApplications.length === 0 ? (
 <div className="p-8 text-center text-muted-foreground">
 Aucune candidature à afficher
 </div>
 ) : (
 filteredApplications.map((app) => {
 const group = statusGroup(app.status);
 const isNew = group === 'new';
 return (
 <div
 key={app.id}
 className={`p-6 transition-colors ${
 isNew ?'bg-muted/50' :'hover:bg-muted'
 }`}
 >
 <div className="flex items-start justify-between">
 <div className="flex-1 min-w-0">
 {/* Header */}
 <div className="flex items-center gap-3 mb-2 flex-wrap">
 <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
 <Store className="h-4 w-4 text-muted-foreground" />
 {app.business_name}
 </h3>
 <span className={`badge ${STATUS_CONFIG[group]?.class ||'badge-warning'}`}>
 {STATUS_CONFIG[group]?.label || app.status}
 </span>
 </div>

 {/* Details */}
 <div className="space-y-1.5">
 <p className="text-sm text-foreground flex items-center gap-2">
 <User className="h-3.5 w-3.5 text-muted-foreground" />
 {app.contact_name || '—'}
 </p>
 <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
 {app.email && (
 <span className="flex items-center gap-1">
 <Mail className="h-3.5 w-3.5" />
 {app.email}
 </span>
 )}
 <span className="flex items-center gap-1">
 <Phone className="h-3.5 w-3.5" />
 {app.phone}
 </span>
 <span className="flex items-center gap-1">
 <MapPin className="h-3.5 w-3.5" />
 {app.commune}
 </span>
 </div>
 <div className="flex items-center gap-4 text-xs text-muted-foreground">
 <span className="flex items-center gap-1">
 <Calendar className="h-3.5 w-3.5" />
 {new Date(app.created_at).toLocaleDateString('fr-FR', {
 day:'numeric',
 month:'long',
 year:'numeric',
 hour:'2-digit',
 minute:'2-digit',
 })}
 </span>
 <span className="text-muted-foreground">|</span>
 <span className="capitalize">{app.activity_type}</span>
 </div>
 </div>

 {/* Description */}
 {app.details?.message && (
 <p className="mt-3 text-sm text-muted-foreground whitespace-pre-wrap bg-muted rounded-lg p-3 border border-input">
 {app.details.message}
 </p>
 )}
 </div>

 {/* Actions */}
 <div className="flex gap-2 ml-4 flex-shrink-0">
 {isNew && (
 <button
 disabled={updating}
 onClick={() => void updateStatus(app.id,'contacted')}
 className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
 title="Marquer comme contacté"
 >
 <Phone className="h-5 w-5" />
 </button>
 )}
 {group ==='contacted' && (
 <button
 disabled={updating}
 onClick={() => void updateStatus(app.id,'validated')}
 className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
 title="Valider le partenaire"
 >
 <CheckCircle2 className="h-5 w-5" />
 </button>
 )}
 <a
 href={getWhatsAppLink(app.phone)}
 target="_blank"
 rel="noopener noreferrer"
 className="p-2 text-success hover:bg-success/10 rounded-lg transition-colors"
 title="Contacter par WhatsApp"
 >
 <MessageCircle className="h-5 w-5" />
 </a>
 </div>
 </div>
 </div>
 );
 })
 )}
 </div>
 </div>

 {/* Footer */}
 <div className="text-center text-xs text-muted-foreground mt-8">
 Contact support :{''}
 <a href={`mailto:contact@delikreol.com`} className="text-success hover:underline">
 contact@delikreol.com
 </a>{''}
 ·{''}
 <a href={getWhatsAppSupportLink()} target="_blank" rel="noopener noreferrer" className="text-success hover:underline">
 WhatsApp
 </a>
 </div>
 </div>
 );
}
