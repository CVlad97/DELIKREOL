import { allowDemo } from './lib/supabase';
import { publicOrdersPaused } from './config/publicOrders';
import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Outlet, Navigate, Link, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PWAUpdatePrompt } from './components/PWAUpdatePrompt';
import { AuthReturnHandler } from './components/AuthReturnHandler';
import { ProtectedAdminRoute } from './components/ProtectedAdminRoute';
import { ProtectedPartnerRoute } from './components/ProtectedPartnerRoute';
import { BackBar } from './components/BackBar';
import { AuthProvider } from './contexts/AuthContext';
import { CartProvider } from './contexts/CartContext';
import { ToastProvider } from './contexts/ToastContext';

const UpdatePage = lazy(() => import('./pages/new/UpdatePage'));
const HomePage = lazy(() => import('./pages/new/HomePage'));
const PremiumHomePage = lazy(() => import('./pages/new/PremiumHomePage'));
const ProSpacePage = lazy(async () => {
  const module = await import('./pages/ProSpacePage');
  return { default: module.ProSpacePage };
});
const ProPartnerPlatformPage = lazy(async () => {
  const module = await import('./pages/new/ProPartnerPlatformPage');
  return { default: module.ProPartnerPlatformPage };
});
const OrderStatusPage = lazy(async () => {
  const module = await import('./pages/OrderStatusPage');
  return { default: module.OrderStatusPage };
});
const DiscoveryMapPage = lazy(async () => {
  const module = await import('./pages/DiscoveryMapPage');
  return { default: module.DiscoveryMapPage };
});
const LoginPage = lazy(() => import('./pages/new/LoginPage'));
const AuthCallbackPage = lazy(() => import('./pages/new/AuthCallbackPage'));
const CataloguePage = lazy(() => import('./pages/new/CataloguePage'));
const ProductDetailPage = lazy(() => import('./pages/new/ProductDetailPage'));
const TraiteursListPage = lazy(() => import('./pages/new/TraiteursListPage'));
const TraiteurDetailPage = lazy(() => import('./pages/new/TraiteurDetailPage'));
const AccountPage = lazy(() => import('./pages/new/ClientAccountPage'));
const CartPage = lazy(() => import('./pages/new/CartPage'));
const DevisPage = lazy(() => import('./pages/new/DevisPage'));
const ApprovisionnementPage = lazy(() => import('./pages/new/ApprovisionnementPage'));
const DevenirPartenairePage = lazy(() => import('./pages/new/DevenirPartenairePage'));
const DemoPage = lazy(() => import('./pages/new/DemoPage'));
const CommercialPresentationPage = lazy(() => import('./pages/new/CommercialPresentationPage'));
const DemoMode = lazy(() => import('./pages/DemoMode'));
const MarchesPublicsPage = lazy(() => import('./pages/new/MarchesPublicsPage'));
const ComptabilitePage = lazy(() => import('./pages/new/ComptabilitePage'));
const DevenirLivreurPage = lazy(() => import('./pages/new/DevenirLivreurPage'));
const DevenirPointRelaisPage = lazy(async () => {
  const module = await import('./pages/new/DevenirPointRelaisPage');
  return { default: module.DevenirPointRelaisPage };
});
const PointsRelaisPage = lazy(() => import('./pages/new/PointsRelaisPage'));
const AidePage = lazy(() => import('./pages/new/AidePage'));
const LivraisonPage = lazy(() => import('./pages/new/LivraisonPage'));
const ActualitesPage = lazy(() => import('./pages/new/ActualitesPage'));
const NotFoundPage = lazy(() => import('./pages/new/NotFoundPage'));
const ContactPage = lazy(() => import('./pages/new/ContactPage'));
const FeedbackPage = lazy(() => import('./pages/new/FeedbackPage'));
const CatererSignupPage = lazy(() => import('./pages/new/CatererSignupPage'));
const PartnerAccessPage = lazy(() => import('./pages/new/PartnerAccessPage'));
const PartnerCatalogPage = lazy(() => import('./pages/new/PartnerCatalogPage'));
const PartnerTerminalPage = lazy(() => import('./pages/new/PartnerTerminalPage'));
const ReviewPage = lazy(() => import('./pages/new/ReviewPage'));
const JobsPage = lazy(() => import('./pages/Jobs'));
const OffresCashPage = lazy(() => import('./pages/OffresCash'));
const PartnerDashboardPage = lazy(async () => {
  const module = await import('./pages/PartnerDashboardPage');
  return { default: module.PartnerDashboardPage };
});
const VendorOrdersPage = lazy(async () => {
  const module = await import('./pages/vendor/VendorOrders');
  return { default: module.VendorOrders };
});

const basePath = import.meta.env.VITE_BASE_PATH || import.meta.env.BASE_URL || '/';
const routerBaseName = basePath === '/' ? undefined : basePath.replace(/\/$/, '');

const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const AdminSystemTest = lazy(() => import('./pages/admin/AdminSystemTest'));
const AdminCommandes = lazy(() => import('./pages/admin/AdminCommandes'));
const AdminCatalog = lazy(() => import('./pages/admin/AdminCatalog'));
const AdminPartners = lazy(() => import('./pages/admin/AdminPartners'));
const AdminLivreurs = lazy(() => import('./pages/admin/AdminLivreurs'));
const AdminRelais = lazy(() => import('./pages/admin/AdminRelais'));
const AdminDevis = lazy(() => import('./pages/admin/AdminDevis'));
const AdminLeads = lazy(() => import('./pages/admin/AdminLeads'));
const AdminMemoire = lazy(() => import('./pages/admin/AdminMemoire'));
const AdminParametres = lazy(() => import('./pages/admin/AdminParametres'));
const AdminOrchestrateur = lazy(() => import('./pages/admin/AdminOrchestrateur'));
const AdminOffres = lazy(() => import('./pages/admin/AdminOffres'));
const AdminSimulation = lazy(() => import('./pages/admin/AdminSimulation'));
const AdminCatererValidation = lazy(() => import('./pages/admin/AdminCatererValidation'));
const AdminFinance = lazy(() => import('./pages/admin/AdminFinance'));
const AdminFeedback = lazy(() => import('./pages/admin/AdminFeedback'));
const AdminContactMessages = lazy(() => import('./pages/admin/ContactMessages'));
const AdminPilotAccess = lazy(() => import('./pages/admin/AdminPilotAccess'));
const AdminTraiteurMedia = lazy(() => import('./pages/admin/AdminTraiteurMedia'));
const AdminPartnerCorrections = lazy(() => import('./pages/admin/AdminPartnerCorrections'));
const AdminPointsRelais = lazy(() => import('./pages/admin/AdminPointsRelais'));
const AdminAnalytics = lazy(() => import('./pages/admin/AdminAnalytics'));
const AdminOperations = lazy(() => import('./pages/admin/AdminOperations'));
const AdminReviews = lazy(() => import('./pages/admin/AdminReviews'));
const AdminInvoices = lazy(() => import('./pages/admin/AdminInvoices'));
const AdminPartnersApplications = lazy(() => import('./pages/admin/AdminPartnersApplications'));
const TermsOfService = lazy(() => import('./pages/legal/TermsOfService'));
const PrivacyPolicy = lazy(() => import('./pages/legal/PrivacyPolicy'));
const CGVPage = lazy(() => import('./pages/legal/CGVPage'));
const CookiesPage = lazy(() => import('./pages/legal/CookiesPage'));
const LegalMentionsPage = lazy(async () => {
  const module = await import('./pages/LegalMentionsPage');
  return { default: module.LegalMentionsPage };
});
const RemoursementPage = lazy(() => import('./pages/legal/RemoursementPage'));
const PartnerTermsPage = lazy(() => import('./pages/legal/PartnerTermsPage'));

function PageLoader() {
  return <div className="flex items-center justify-center min-h-[60vh]"><div className="flex flex-col items-center gap-4"><div className="w-10 h-10 rounded-full border-3 border-primary/20 border-t-primary animate-spin" /><p className="text-sm text-muted-foreground">Chargement…</p></div></div>;
}

const ROUTES_WITH_OWN_BACKBAR = [
  /^\/catalogue\/?$/,
  /^\/produit\/[^/]+\/?$/,
  /^\/traiteurs\/?$/,
  /^\/traiteur\/[^/]+\/?$/,
  /^\/compte\/?$/,
  /^\/devis\/?$/,
  /^\/livraison\/?$/,
  /^\/contact\/?$/,
  /^\/aide\/?$/,
  /^\/actualites\/?$/,
  /^\/partenaire\/?$/,
];

export function normalizePublicPath(pathname: string) {
  const withoutBase = pathname.replace(/^\/DELIKREOL(?=\/|$)/, '') || '/';
  return withoutBase.endsWith('/') && withoutBase.length > 1
    ? withoutBase.slice(0, -1)
    : withoutBase;
}

export function shouldShowGlobalBackBar(pathname: string) {
  const path = normalizePublicPath(pathname);
  if (path === '/' || path.startsWith('/admin')) return false;
  return !ROUTES_WITH_OWN_BACKBAR.some((route) => route.test(path));
}

function GlobalPublicBackBar() {
  const location = useLocation();
  if (!shouldShowGlobalBackBar(location.pathname)) return null;

  return (
    <div className="px-4 pt-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <BackBar backTo="/" />
      </div>
    </div>
  );
}

function RouteScrollManager() {
  const location = useLocation();

  useEffect(() => {
    let frame = 0;
    let secondFrame = 0;

    frame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        if (location.hash) {
          const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
          if (target) {
            target.scrollIntoView({ block: 'start', behavior: 'auto' });
            return;
          }
        }
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      });
    });

    return () => {
      window.cancelAnimationFrame(frame);
      window.cancelAnimationFrame(secondFrame);
    };
  }, [location.pathname, location.search, location.hash]);

  return null;
}

function LayoutWrapper() {
  return <Suspense fallback={<PageLoader />}><GlobalPublicBackBar /><Outlet /></Suspense>;
}

function AdminWrapper() {
  return <ProtectedAdminRoute><Suspense fallback={<PageLoader />}><AdminLayout /></Suspense></ProtectedAdminRoute>;
}

function PartnerWrapper() {
  return <ProtectedPartnerRoute><Suspense fallback={<PageLoader />}><PartnerDashboardPage /></Suspense></ProtectedPartnerRoute>;
}

function PartnerTerminalWrapper() {
  return <ProtectedPartnerRoute><Suspense fallback={<PageLoader />}><PartnerTerminalPage /></Suspense></ProtectedPartnerRoute>;
}

export function AppRouter() {
  return (
    <ErrorBoundary>
      <BrowserRouter basename={routerBaseName}>
        <AuthProvider>
          <CartProvider>
            <ToastProvider>
              <PWAUpdatePrompt />
              <AuthReturnHandler />
              <RouteScrollManager />
              <Routes>
                <Route element={<LayoutWrapper />}>
                  <Route index element={<HomePage />} />
                  <Route path="mise-a-jour" element={<UpdatePage />} />
                  <Route path="mise-a-jour.html" element={<UpdatePage />} />
                  <Route path="actualiser-app.html" element={<UpdatePage />} />
                  <Route path="accueil-premium" element={<PremiumHomePage />} />
                  <Route path="catalogue" element={<CataloguePage />} />
                  <Route path="produit/:slug" element={<ProductDetailPage />} />
                  <Route path="traiteurs" element={<TraiteursListPage />} />
                  <Route path="traiteur/:slug" element={<TraiteurDetailPage />} />
                  <Route path="panier" element={publicOrdersPaused ? (
                    <main className="mx-auto max-w-xl px-5 py-16">
                      <h1 className="text-3xl font-bold">Les commandes en ligne arrivent bientôt</h1>
                      <p className="mt-4">En attendant, découvrez les traiteurs ou contactez DELIKREOL pour une demande.</p>
                      <Link className="mt-6 mr-5 inline-block font-bold text-primary underline" to="/traiteurs">Découvrir les traiteurs</Link>
                      <Link className="mt-6 inline-block font-bold text-primary underline" to="/contact">Contacter DELIKREOL</Link>
                    </main>
                  ) : <CartPage />} />
                  <Route path="compte" element={<AccountPage />} />
                  <Route path="devis" element={<DevisPage />} />
                  <Route path="approvisionnement" element={<ApprovisionnementPage />} />
                  <Route path="devenir-partenaire" element={<DevenirPartenairePage />} />
                  <Route path="marches-publics" element={<MarchesPublicsPage />} />
                  <Route path="comptabilite" element={<ComptabilitePage />} />
                  <Route path="demo" element={allowDemo ? <DemoPage /> : <Navigate to="/" replace />} />
                  <Route path="presentation" element={<CommercialPresentationPage />} />
                  <Route path="simulation-partenaires" element={allowDemo ? <DemoMode onExit={() => window.location.assign('/catalogue-partenaire')} /> : <Navigate to="/devenir-partenaire" replace />} />
                  <Route path="devenir-livreur" element={<DevenirLivreurPage />} />
                  <Route path="devenir-point-relais" element={<DevenirPointRelaisPage />} />
                  <Route path="points-relais" element={<PointsRelaisPage />} />
                  <Route path="aide" element={<AidePage />} />
                  <Route path="livraison" element={<LivraisonPage />} />
                  <Route path="actualites" element={<ActualitesPage />} />
                  <Route path="contact" element={<ContactPage />} />
                  <Route path="feedback" element={<FeedbackPage />} />
                  <Route path="jobs" element={<JobsPage />} />
                  <Route path="offres-cash" element={<OffresCashPage />} />
                  <Route path="connexion" element={<LoginPage />} />
                  <Route path="auth/callback" element={<AuthCallbackPage />} />
                  <Route path="inscription-traiteur" element={<CatererSignupPage />} />
                  <Route path="pro" element={<ProSpacePage />} />
                  <Route path="partenaires-plateforme" element={<ProPartnerPlatformPage />} />
                  <Route path="statut-commande" element={<OrderStatusPage />} />
                  <Route path="carte" element={<DiscoveryMapPage />} />
                  <Route path="partenaire" element={<PartnerAccessPage />} />
                  <Route path="catalogue-partenaire" element={<PartnerCatalogPage />} />
                  <Route path="espace-partenaire" element={<PartnerWrapper />} />
                  <Route path="espace-partenaire/commandes" element={<ProtectedPartnerRoute><Suspense fallback={<PageLoader />}><VendorOrdersPage /></Suspense></ProtectedPartnerRoute>} />
                  <Route path="espace-livreur" element={<PartnerWrapper />} />
                  <Route path="espace-relais" element={<PartnerWrapper />} />
                  <Route path="partner-documents" element={<PartnerWrapper />} />
                  <Route path="terminal-partenaire" element={<PartnerTerminalWrapper />} />
                  <Route path="avis" element={<ReviewPage />} />
                  <Route path="cgu" element={<TermsOfService />} />
                  <Route path="cgv" element={<CGVPage />} />
                  <Route path="confidentialite" element={<PrivacyPolicy />} />
                  <Route path="mentions-legales" element={<LegalMentionsPage />} />
                  <Route path="cookies" element={<CookiesPage />} />
                  <Route path="remboursement" element={<RemoursementPage />} />
                  <Route path="conditions-partenaires" element={<PartnerTermsPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
                <Route path="admin" element={<AdminWrapper />}>
                  <Route index element={<AdminDashboard />} />
                  <Route path="test-systeme" element={<AdminSystemTest />} />
                  <Route path="commandes" element={<AdminCommandes />} />
                  <Route path="catalogue" element={<AdminCatalog />} />
                  <Route path="partenaires" element={<AdminPartners />} />
                  <Route path="livreurs" element={<AdminLivreurs />} />
                  <Route path="points-relais" element={<AdminRelais />} />
                  <Route path="devis" element={<AdminDevis />} />
                  <Route path="leads" element={<AdminLeads />} />
                  <Route path="memoire" element={<AdminMemoire />} />
                  <Route path="parametres" element={<AdminParametres />} />
                  <Route path="orchestrateur" element={<AdminOrchestrateur />} />
                  <Route path="offres" element={<AdminOffres />} />
                  <Route path="simulation" element={<AdminSimulation />} />
                  <Route path="dashboard" element={<AdminDashboard />} />
                  <Route path="finance" element={<AdminFinance />} />
                  <Route path="factures" element={<AdminInvoices />} />
                  <Route path="feedback" element={<AdminFeedback />} />
                  <Route path="messages" element={<AdminContactMessages />} />
                  <Route path="applications" element={<AdminPartnersApplications />} />
                  <Route path="caterer-validation" element={<AdminCatererValidation />} />
                  <Route path="corrections-partenaires" element={<AdminPartnerCorrections />} />
                  <Route path="media-traiteurs" element={<AdminTraiteurMedia />} />
                  <Route path="acces-pilote" element={<AdminPilotAccess />} />
                  <Route path="points-relais-v2" element={<AdminPointsRelais />} />
                  <Route path="analytics" element={<AdminAnalytics />} />
                  <Route path="operations" element={<AdminOperations />} />
                  <Route path="avis" element={<AdminReviews />} />
                </Route>
              </Routes>
            </ToastProvider>
          </CartProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
