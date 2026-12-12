// Valentino · Consulta de DNI en RENIEC (vía Decolecta) — Edge Function "reniec"
// La clave DECOLECTA_TOKEN vive solo en Supabase (Secrets). La web nunca la ve.
const URL_DB = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const TOKEN = Deno.env.get('DECOLECTA_TOKEN');
const LIM_IP_HORA = 12;          // consultas nuevas por conexión en una hora
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const out = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const db = (path: string, init: RequestInit = {}) =>
  fetch(`${URL_DB}/rest/v1/${path}`, { ...init, headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
const cap = (s: string) => s.toLowerCase().replace(/(^|\s)\S/g, (m) => m.toUpperCase());

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return out('ok');
  if (req.method !== 'POST') return out({ error: 'Método no permitido' }, 405);
  let dni = '';
  try { dni = String((await req.json()).dni || '').trim(); } catch { /* vacío */ }
  if (!/^\d{8}$/.test(dni)) return out({ error: 'El DNI debe tener 8 números.' }, 400);
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'sin-ip';

  // 1) ¿ya lo consultamos antes? (no gasta saldo)
  const c = await db(`reniec_cache?dni=eq.${dni}&select=nombres,ap_paterno,ap_materno`).then((r) => r.json()).catch(() => []);
  let p = Array.isArray(c) && c[0];

  if (!p) {
    // 2) límite por conexión, para que nadie use la web para averiguar nombres
    const desde = new Date(Date.now() - 3600e3).toISOString();
    const n = await db(`consultas_log?tipo=eq.reniec&ip=eq.${encodeURIComponent(ip)}&creado=gte.${desde}&select=id`, { headers: { Prefer: 'count=exact', Range: '0-0' } });
    const total = Number((n.headers.get('content-range') || '*/0').split('/')[1] || 0);
    if (total >= LIM_IP_HORA) return out({ error: 'Hiciste muchas consultas. Inténtalo de nuevo en una hora.' }, 429);
    await db('consultas_log', { method: 'POST', body: JSON.stringify({ tipo: 'reniec', ip, dni }) });

    // 3) RENIEC
    if (!TOKEN) return out({ error: 'Falta configurar la consulta de DNI.' }, 503);
    const r = await fetch(`https://api.decolecta.com/v1/reniec/dni?numero=${dni}`, { headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' } }).catch(() => null);
    if (!r) return out({ error: 'No pudimos consultar el DNI ahora. Inténtalo en un momento.' }, 503);
    if (r.status === 404 || r.status === 400 || r.status === 422) return out({ error: 'No encontramos ese DNI. Revisa el número.' }, 404);
    if (!r.ok) return out({ error: 'No pudimos consultar el DNI ahora. Inténtalo en un momento.' }, 503);
    const j = await r.json();
    if (!j || !j.first_name) return out({ error: 'No encontramos ese DNI. Revisa el número.' }, 404);
    p = { nombres: j.first_name, ap_paterno: j.first_last_name || '', ap_materno: j.second_last_name || '' };
    await db('reniec_cache', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ dni, ...p }) });
  }
  const nombre = `${p.nombres} ${p.ap_paterno} ${p.ap_materno}`.replace(/\s+/g, ' ').trim();
  return out({ nombre, nombre_bonito: cap(nombre) });
});
