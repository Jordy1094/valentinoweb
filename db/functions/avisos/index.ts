// Valentino · Avisos al celular (Edge Function "avisos")
// 1) La llaman los disparadores de la base (paso 10) cuando hay una reserva, un domicilio, un cambio o cancelación del paciente,
//    o un mensaje nuevo en el chat. Solo recibe tabla + id: los datos se vuelven a leer de la base, así nadie puede inventarlos.
//    Cada cosa se avisa una sola vez (tabla push_log).
// 2) Cuando el consultorio responde en el chat y el paciente dejó correo, le manda "Te respondimos" (máximo uno cada 30 min,
//    y solo si el paciente no lo leyó en el primer minuto).
// 3) El panel la usa para pedir la llave pública ("clave") y para mandar un aviso de prueba ("prueba").
// Configuración: Verify JWT = OFF. Usa los secrets que ya existen: BREVO_API_KEY, REMITENTE_CORREO, WEB_URL.
import webpush from 'npm:web-push@3.6.7';

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };
const URL_DB = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const BREVO = Deno.env.get('BREVO_API_KEY');
const REMITENTE = { name: 'Valentino', email: Deno.env.get('REMITENTE_CORREO') || 'citas@valentinoperu.com' };
const WEB = (Deno.env.get('WEB_URL') || 'https://pruebas.valentinoperu.com').replace(/\/$/, '');
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };

const out = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...CORS } });
const db = (path: string, init: RequestInit = {}) =>
  fetch(`${URL_DB}/rest/v1/${path}`, { ...init, headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
const uno = async (path: string) => { const r = await db(path); const j = await r.json(); return Array.isArray(j) ? j[0] : null; };
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const corto = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
const pila = (n: string) => String(n || '').trim().split(/\s+/)[0] || 'Paciente';

// "Hoy 6:00 p. m." / "Mañana 5:00 p. m." / "Mié 17, 6:00 p. m."
function cuando(iso: string) {
  const tz = 'America/Lima', d = new Date(iso);
  const dia = (x: Date) => x.toLocaleDateString('en-CA', { timeZone: tz });
  const hoy = dia(new Date()), man = dia(new Date(Date.now() + 864e5));
  const h = new Intl.DateTimeFormat('es-PE', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(d)
    .replace(/\s?a\.?\s?m\.?/i, ' a. m.').replace(/\s?p\.?\s?m\.?/i, ' p. m.');
  if (dia(d) === hoy) return `Hoy ${h}`;
  if (dia(d) === man) return `Mañana ${h}`;
  const f = new Intl.DateTimeFormat('es-PE', { timeZone: tz, weekday: 'short', day: 'numeric' }).format(d).replace('.', '');
  return `${f.charAt(0).toUpperCase() + f.slice(1)}, ${h}`;
}

// una sola vez por clave
async function primeraVez(clave: string) {
  const r = await db('push_log', { method: 'POST', headers: { Prefer: 'return=representation,resolution=ignore-duplicates' }, body: JSON.stringify({ clave }) });
  const j = await r.json().catch(() => []);
  return r.ok && Array.isArray(j) && j.length > 0;
}

// llaves VAPID: se crean la primera vez y quedan guardadas en la base
let VAPID: { publica: string; privada: string } | null = null;
async function llaves() {
  if (VAPID) return VAPID;
  let v = await uno('push_vapid?id=eq.1&select=publica,privada');
  if (!v) {
    const k = webpush.generateVAPIDKeys();
    await db('push_vapid', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates' }, body: JSON.stringify({ id: 1, publica: k.publicKey, privada: k.privateKey }) });
    v = await uno('push_vapid?id=eq.1&select=publica,privada');
  }
  VAPID = v;
  return v!;
}

type Aviso = { t: string; b: string; u: string; tag: string };
async function avisar(tipo: string | null, aviso: Aviso, soloUsuario?: string) {
  const v = await llaves();
  let q = 'push_subs?activo=eq.true&select=id,endpoint,p256dh,auth,tipos';
  if (soloUsuario) q += `&user_id=eq.${soloUsuario}`;
  const subs = await db(q).then((r) => r.json()).catch(() => []);
  let enviados = 0;
  for (const s of Array.isArray(subs) ? subs : []) {
    if (tipo && s.tipos && s.tipos[tipo] === false) continue;
    try {
      const det = webpush.generateRequestDetails({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(aviso), {
        TTL: 43200, urgency: 'high', topic: aviso.tag.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32),
        vapidDetails: { subject: `mailto:${REMITENTE.email}`, publicKey: v.publica, privateKey: v.privada },
      });
      const r = await fetch(det.endpoint, { method: det.method, headers: det.headers as Record<string, string>, body: det.body });
      if (r.status === 404 || r.status === 410) await db(`push_subs?id=eq.${s.id}`, { method: 'DELETE' }); // el equipo quitó el permiso
      else if (r.ok) { enviados++; await db(`push_subs?id=eq.${s.id}`, { method: 'PATCH', body: JSON.stringify({ ultimo_envio: new Date().toISOString() }) }); }
      else console.log('aviso rechazado', r.status, await r.text().catch(() => ''));
    } catch (e) { console.log('aviso falló', String(e)); }
  }
  return enviados;
}

// ---------- reservas, domicilios, cambios y cancelaciones ----------
async function cita(id: string, op: string) {
  const c = await uno(`citas?id=eq.${id}&select=id,nombre,inicio,estado,modalidad,nota,servicios(nombre)`);
  if (!c) return;
  const serv = c.servicios?.nombre || 'Cita', quien = pila(c.nombre);
  const fecha = Date.parse(c.inicio);
  if (op === 'INSERT') {
    if (!(await primeraVez(`cita:${id}:nueva`))) return;
    await primeraVez(`cita:${id}:fecha:${fecha}`);
    if (c.estado === 'pendiente') return avisar('domicilios', { t: 'Nueva solicitud a domicilio', b: `${quien} · ${serv} · ${cuando(c.inicio)} · Toca para aprobar o rechazar`, u: '/panel/', tag: `cita-${id}` });
    return avisar('reservas', { t: 'Nueva reserva', b: `${quien} · ${serv} · ${cuando(c.inicio)}`, u: '/panel/', tag: `cita-${id}` });
  }
  if (c.estado === 'cancelada' && /por el paciente/i.test(c.nota || '')) {
    if (!(await primeraVez(`cita:${id}:cancelada`))) return;
    return avisar('cancelaciones', { t: 'Cita cancelada', b: `${quien} canceló su cita de ${cuando(c.inicio)} (${serv}). El horario quedó libre.`, u: '/panel/', tag: `cita-${id}` });
  }
  if (['confirmada', 'pendiente'].includes(c.estado)) {
    // solo si la fecha es nueva (aprobar un domicilio no es un cambio)
    if (!(await primeraVez(`cita:${id}:fecha:${fecha}`))) return;
    return avisar('cancelaciones', { t: 'Cita cambiada', b: `${quien} cambió su cita a ${cuando(c.inicio)} (${serv}).`, u: '/panel/', tag: `cita-${id}` });
  }
}

// ---------- chat ----------
const marco = (titulo: string, cuerpo: string) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta http-equiv="Content-Language" content="es"></head><body style="margin:0;background:#eef3f1;font-family:Arial,Helvetica,sans-serif;color:#17332c">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3f1;padding:24px 10px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td style="background:#0d3b32;padding:22px 26px;color:#ffffff"><div style="font-family:Georgia,serif;font-size:24px;letter-spacing:4px">VALENTINO</div>
<div style="font-size:12px;color:#c8a96a;letter-spacing:1px;margin-top:4px">PODOLOGÍA E INYECTABLES</div></td></tr>
<tr><td style="padding:26px"><h1 style="font-family:Georgia,serif;font-weight:normal;font-size:24px;margin:0 0 16px;color:#0d3b32">${titulo}</h1>${cuerpo}</td></tr>
<tr><td style="padding:16px 26px;background:#f6f9f8;font-size:12px;color:#6b7f79">Te escribimos porque nos dejaste tu correo en el chat de la web de Valentino. Si no fuiste tú, ignora este mensaje.</td></tr>
</table></td></tr></table></body></html>`;

async function correoRespuesta(hiloId: string, texto: string) {
  if (!BREVO) return;
  await new Promise((r) => setTimeout(r, 60000)); // si el paciente está en el chat, lo lee ahí y no hace falta el correo
  const h = await uno(`chat_hilos?id=eq.${hiloId}&select=id,token,nombre,correo,bloqueado,pac_sin_leer,aviso_correo_en`);
  if (!h || !h.correo || h.bloqueado || !h.pac_sin_leer) return;
  const hace30 = new Date(Date.now() - 30 * 60e3).toISOString();
  const r = await db(`chat_hilos?id=eq.${hiloId}&or=(aviso_correo_en.is.null,aviso_correo_en.lt.${hace30})`, {
    method: 'PATCH', headers: { Prefer: 'return=minimal,count=exact' }, body: JSON.stringify({ aviso_correo_en: new Date().toISOString(), aviso_correo_pend: false }),
  });
  if (!r.ok || !/\/[1-9]/.test(r.headers.get('content-range') || '')) return; // ya se avisó hace poco
  const link = `${WEB}/?chat=${h.token}`;
  const html = marco(`Hola ${esc(pila(h.nombre))}, te respondimos`, `
    <p style="font-size:15px;line-height:1.6;margin:0 0 14px">Respondimos tu mensaje en el chat de la web:</p>
    <div style="background:#f1f6f4;border-radius:14px;padding:14px 16px;font-size:15px;line-height:1.55;margin:0 0 20px">${esc(corto(texto, 600)).replace(/\n/g, '<br>')}<div style="font-size:12px;color:#6b7f79;margin-top:8px">Consultorio Valentino</div></div>
    <p style="margin:0 0 22px"><a href="${link}" style="display:inline-block;background:#0d3b32;color:#ffffff;text-decoration:none;font-weight:bold;font-size:16px;padding:14px 22px;border-radius:999px">Ver la conversación</a></p>
    <p style="font-size:13px;color:#6b7f79;margin:0">Para seguir conversando, toca el botón. No respondas a este correo.</p>`);
  await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST', headers: { 'api-key': BREVO, 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: REMITENTE, to: [{ email: h.correo, name: pila(h.nombre) }], subject: 'Te respondimos en el chat · Valentino', htmlContent: html,
      textContent: `Hola ${pila(h.nombre)}, te respondimos en el chat de Valentino:\n\n${corto(texto, 600)}\n\nVer la conversación: ${link}`, headers: { 'Content-Language': 'es' } }),
  }).then((x) => console.log('correo chat', x.status)).catch((e) => console.log('correo chat falló', String(e)));
}

async function mensaje(id: number) {
  const m = await uno(`chat_mensajes?id=eq.${id}&select=id,hilo,de,texto,fuera_horario`);
  if (!m) return;
  if (m.de === 'cons') { if (await primeraVez(`msg:${id}`)) await correoRespuesta(m.hilo, m.texto); return; }
  if (!(await primeraVez(`msg:${id}`))) return;
  const h = await uno(`chat_hilos?id=eq.${m.hilo}&select=nombre,bloqueado`);
  if (!h || h.bloqueado) return;
  await avisar('chat', { t: m.fuera_horario ? 'Mensaje dejado fuera de horario' : 'Nuevo mensaje en el chat', b: `${pila(h.nombre)}: ${corto(m.texto, 140)}`, u: '/panel/#chat', tag: `chat-${m.hilo}` });
}

// ¿quién llama desde el panel? (solo equipo)
async function delEquipo(req: Request) {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!tok || tok === SERVICE) return null;
  const u = await fetch(`${URL_DB}/auth/v1/user`, { headers: { apikey: SERVICE, Authorization: `Bearer ${tok}` } }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!u?.id) return null;
  return (await uno(`equipo?user_id=eq.${u.id}&select=user_id`)) ? u.id as string : null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return out({ error: 'solo POST' }, 405);
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { /* vacío */ }

  if (b.accion === 'clave') return out({ clave: (await llaves()).publica });
  if (b.accion === 'prueba') {
    const uid = await delEquipo(req);
    if (!uid) return out({ error: 'Solo el equipo del consultorio' }, 401);
    if (!(await primeraVez(`prueba:${uid}:${Math.floor(Date.now() / 20000)}`))) return out({ error: 'Espera unos segundos antes de otra prueba' }, 429);
    const n = await avisar(null, { t: 'Valentino · Aviso de prueba', b: 'Así te llegarán las reservas y los mensajes del chat. ✓', u: '/panel/', tag: 'prueba' }, uid);
    return out({ enviados: n });
  }

  const tabla = String(b.tabla || ''), op = String(b.op || ''), id = String(b.id || '');
  if (!id || !/^[0-9a-f-]{1,36}$/i.test(id)) return out({ error: 'falta id' }, 400);
  const tarea = tabla === 'citas' ? cita(id, op) : tabla === 'chat_mensajes' ? mensaje(Number(id)) : Promise.resolve();
  EdgeRuntime.waitUntil(tarea.catch((e) => console.log('avisos error', String(e))));
  return out({ ok: true });
});
