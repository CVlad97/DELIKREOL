import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Truck } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { Coords } from '../services/geolocation';

type Props = { commune?: string; coords?: Coords | null };
type Status = 'idle' | 'loading' | 'ready' | 'fallback';

// Backend publishes only availability; never query individual drivers or their location from the browser.
export function DeliveryAvailability({ commune }: Props) {
  const [status, setStatus] = useState<Status>('idle');
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setAvailable(false);
    if (!commune?.trim()) { setStatus('idle'); return; }
    if (!isSupabaseConfigured) { setStatus('fallback'); return; }
    setStatus('loading');
    const check = async () => {
      try {
        const { data, error } = await supabase.functions.invoke('delivery-availability', {body: {commune: commune.trim()}});
        if (cancelled) return;
        setAvailable(!error && data?.available === true);
        setStatus(error ? 'fallback' : 'ready');
      } catch {
        if (!cancelled) {setAvailable(false);setStatus('fallback');}
      }
    };
    void check();
    const interval = window.setInterval(() => {void check();}, 30000);
    return () => {cancelled = true;window.clearInterval(interval);};
  }, [commune]);

  if (status === 'idle') return null;
  if (status === 'loading') return <div role="status" className="mt-4 rounded-2xl border border-border bg-card p-4 text-sm text-foreground">Vérification des livreurs disponibles…</div>;
  if (status !== 'ready' || !available) return (
    <div role="status" className="mt-4 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-950">
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <span>Aucun livreur confirmé pour cette commune. Le Click &amp; Collect reste disponible chez les traiteurs actifs.</span>
    </div>
  );
  return <div role="status" className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-sm font-semibold text-emerald-950"><CheckCircle2 className="h-5 w-5" aria-hidden="true" /><Truck className="h-5 w-5" aria-hidden="true" /> Un livreur est actuellement disponible dans cette commune. Livraison à confirmer lors de la commande.</div>;
}
