import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Home } from 'lucide-react';

/**
 * Barre de navigation retour — s'affiche en haut de chaque page.
 * Un enfant doit pouvoir naviguer facilement.
 */
export function BackBar({ label, backTo }: { label?: string; backTo?: string }) {
  const navigate = useNavigate();

  return (
    <div className="flex items-center justify-between gap-3 mb-6">
      <button type="button"
        onClick={() => backTo ? navigate(backTo) : navigate(-1)}
        className="inline-flex items-center gap-2 min-h-10 text-sm font-semibold text-muted-foreground hover:text-primary transition-colors px-3 py-2 rounded-xl hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <ArrowLeft className="w-4 h-4" />
        {label || 'Retour'}
      </button>
      {backTo !== "/" && <Link
        to="/"
        className="inline-flex items-center gap-1.5 min-h-10 text-xs font-semibold text-muted-foreground hover:text-primary transition-colors px-3 py-2 rounded-xl hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <Home className="w-3.5 h-3.5" />
        Accueil
      </Link>}
    </div>
  );
}