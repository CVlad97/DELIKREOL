import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

// Only publish an aggregate availability boolean, never a driver's location or contact.
const origins = new Set(['https://delikreol.com', 'https://www.delikreol.com', 'https://cvlad97.github.io', 'http://localhost:5173']);
function headers(req: Request) {
  const origin = req.headers.get('origin') || '';
  return {
    'Access-Control-Allow-Origin': origins.has(origin) ? origin : 'https://delikreol.com',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
  };
}
function reply(req: Request, data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {status, headers: headers(req)});
}
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: headers(req)});
  if (req.method !== 'POST') return reply(req, {error: 'Method not allowed'}, 405);
  try {
    if (Number(req.headers.get('content-length') || '0') > 1024) return reply(req, {error: 'Body too large'}, 413);
    const body = await req.json();
    const commune = typeof body?.commune === 'string' ? body.commune.trim().slice(0, 100) : '';
    if (!commune || !/^[\p{L}\p{M}'’\s-]{2,100}$/u.test(commune)) return reply(req, {error: 'Commune invalide'}, 400);
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) return reply(req, {available: false, error: 'Service indisponible'}, 503);
    const admin = createClient(url, key, {auth: {autoRefreshToken: false, persistSession: false}});
    const date = new Date().toISOString().slice(0, 10);
    const {count, error} = await admin.from('drivers')
      .select('id', {head: true, count: 'exact'})
      .eq('is_active', true).eq('is_available', true).eq('status', 'active')
      .eq('commune', commune).not('user_id', 'is', null)
      .not('insurance_policy_number', 'is', null).gte('insurance_expiry_date', date);
    if (error) { console.error('[delivery-availability] database query failed'); return reply(req, {available: false, error: 'Disponibilité non vérifiable'}, 503); }
    return reply(req, {available: (count || 0) > 0, commune, checked_at: new Date().toISOString()});
  } catch { return reply(req, {available: false, error: 'Requête invalide'}, 400); }
});
