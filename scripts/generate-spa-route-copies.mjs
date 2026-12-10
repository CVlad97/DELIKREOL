#!/usr/bin/env node
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const distDir = join(process.cwd(), 'dist');
const indexPath = join(distDir, 'index.html');

const routes = [
  'accueil-premium',
  'catalogue',
  'traiteurs',
  'panier',
  'compte',
  'devis',
  'approvisionnement',
  'devenir-partenaire',
  'marches-publics',
  'comptabilite',
  'demo',
  'simulation-partenaires',
  'devenir-livreur',
  'devenir-point-relais',
  'points-relais',
  'aide',
  'livraison',
  'actualites',
  'contact',
  'feedback',
  'jobs',
  'offres-cash',
  'connexion',
  'auth/callback',
  'inscription-traiteur',
  'pro',
  'espace-partenaire',
  'espace-partenaire/commandes',
  'espace-livreur',
  'partner-documents',
  'partenaires-plateforme',
  'terminal-partenaire',
  'statut-commande',
  'carte',
  'partenaire',
  'catalogue-partenaire',
  'avis',
  'cgu',
  'cgv',
  'confidentialite',
  'mentions-legales',
  'cookies',
  'remboursement',
  'conditions-partenaires',
  'admin',
  'admin/test-systeme',
  'admin/commandes',
  'admin/catalogue',
  'admin/partenaires',
  'admin/livreurs',
  'admin/points-relais',
  'admin/devis',
  'admin/leads',
  'admin/memoire',
  'admin/parametres',
  'admin/orchestrateur',
  'admin/offres',
  'admin/simulation',
  'admin/dashboard',
  'admin/finance',
  'admin/factures',
  'admin/feedback',
  'admin/messages',
  'admin/applications',
  'admin/caterer-validation',
  'admin/corrections-partenaires',
  'admin/media-traiteurs',
  'admin/acces-pilote',
  'admin/points-relais-v2',
  'admin/analytics',
  'admin/operations',
  'admin/avis',
  'traiteur/langouste-house',
  'traiteur/chef-a-mada',
  'traiteur/cocos-food',
  'traiteur/goute-mwen',
  'traiteur/les-delices-de-ninice',
  'traiteur/saveurs-dafrique',
  'traiteur/snack-save-peyia',
  'traiteur/sweet-family-traiteur-orianne',
];

if (!existsSync(indexPath)) {
  throw new Error(`Missing build entrypoint: ${indexPath}`);
}

for (const route of routes) {
  const outputPath = join(distDir, route, 'index.html');
  mkdirSync(dirname(outputPath), { recursive: true });
  copyFileSync(indexPath, outputPath);
}

console.log(`Generated ${routes.length} static SPA route entr${routes.length === 1 ? 'y' : 'ies'}.`);
