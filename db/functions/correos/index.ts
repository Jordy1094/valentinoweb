// Valentino · Correos de citas (Edge Function "correos")
// La llama un Database Webhook de Supabase al crear o cambiar una cita.
// Del aviso solo se usa el id: la cita se vuelve a leer de la base, así que nadie puede inventar datos.
// Cada estado se avisa una sola vez (columna citas.avisado).
// Secrets: BREVO_API_KEY (clave de Brevo) y AVISO_CORREO (correo del consultorio que recibe avisos).
import qrcode from 'npm:qrcode-generator@1.4.4';

const URL_DB = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const BREVO = Deno.env.get('BREVO_API_KEY');
const AVISO = Deno.env.get('AVISO_CORREO');
const REMITENTE = { name: 'Valentino', email: Deno.env.get('REMITENTE_CORREO') || 'Consultoriovalentino@protonmail.com' };
const DIRECCION = 'Valle Hermosa (II) Mz E Lt 18, Callao';
const WEB = Deno.env.get('WEB_URL') || 'https://pruebas--valentino-podologia.netlify.app';
const MAPS = 'https://www.google.com/maps/search/?api=1&query=2VFJ%2BQ8J%20Callao';

const out = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const db = (path: string, init: RequestInit = {}) =>
  fetch(`${URL_DB}/rest/v1/${path}`, { ...init, headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json', ...(init.headers || {}) } });
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const fechaLima = (iso: string) => {
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', weekday: 'long', day: 'numeric', month: 'long' }).format(d);
  const h = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', hour: 'numeric', minute: '2-digit', hour12: true }).format(d);
  return { fecha: f.charAt(0).toUpperCase() + f.slice(1), hora: h.replace(/\s?a\.?\s?m\.?/i, ' a. m.').replace(/\s?p\.?\s?m\.?/i, ' p. m.') };
};

// QR dibujado con una tabla: se ve en Gmail, Outlook y el celular sin bloquear imágenes.
function qrTabla(texto: string, px = 5) {
  const q = qrcode(0, 'M'); q.addData(texto); q.make();
  const n = q.getModuleCount(), m = 2;
  let rows = '';
  for (let r = -m; r < n + m; r++) {
    let tds = '', run = 0, cur = false;
    const flush = () => { if (run) tds += `<td colspan="${run}" width="${run * px}" height="${px}" style="width:${run * px}px;height:${px}px;padding:0;background:${cur ? '#0d3b32' : '#ffffff'}"></td>`; };
    for (let c = -m; c < n + m; c++) {
      const v = r >= 0 && c >= 0 && r < n && c < n && q.isDark(r, c);
      if (run && v === cur) run++; else { flush(); cur = v; run = 1; }
    }
    flush();
    rows += `<tr style="height:${px}px">${tds}</tr>`;
  }
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin:0 auto;line-height:0;font-size:0">${rows}</table>`;
}

const marco = (titulo: string, cuerpo: string) => `<!doctype html><html lang="es"><body style="margin:0;background:#eef3f1;font-family:Arial,Helvetica,sans-serif;color:#17332c">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef3f1;padding:24px 10px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td style="background:#0d3b32;padding:22px 26px;color:#ffffff">
  <div style="font-family:Georgia,serif;font-size:24px;letter-spacing:4px">VALENTINO</div>
  <div style="font-size:12px;color:#c8a96a;letter-spacing:1px;margin-top:4px">PODOLOGÍA E INYECTABLES</div>
</td></tr>
<tr><td style="padding:26px">
  <h1 style="font-family:Georgia,serif;font-weight:normal;font-size:24px;margin:0 0 16px;color:#0d3b32">${titulo}</h1>
  ${cuerpo}
</td></tr>
<tr><td style="padding:16px 26px;background:#f6f9f8;font-size:12px;color:#6b7f79">Este correo se envió porque reservaste en la web de Valentino. Tus datos solo los ve el consultorio.</td></tr>
</table></td></tr></table></body></html>`;

const fila = (k: string, v: string) => `<tr><td style="padding:7px 0;color:#6b7f79;font-size:14px;width:110px;vertical-align:top">${k}</td><td style="padding:7px 0;font-size:15px;font-weight:bold">${v}</td></tr>`;

function correoPaciente(c: any, svc: string) {
  const { fecha, hora } = fechaLima(c.inicio);
  const nom = esc(String(c.nombre).split(' ')[0]);
  const datos = `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:0 0 18px">
    ${fila('Código', esc(c.codigo))}${fila('Servicio', esc(svc))}${fila('Día', esc(fecha))}${fila('Hora', esc(hora))}
    ${c.modalidad === 'consultorio' ? fila('Lugar', esc(DIRECCION)) : fila('Visita en', esc(c.direccion || ''))}</table>`;
  const link = `${WEB}/?cita=${c.gestion}#reservar`;
  const cambios = `<p style="text-align:center;margin:22px 0 6px"><a href="${link}" style="display:inline-block;border:1px solid #0d3b32;color:#0d3b32;text-decoration:none;padding:11px 20px;border-radius:30px;font-size:15px">Cambiar o cancelar mi cita</a></p>
    <p style="text-align:center;font-size:12px;color:#6b7f79;margin:0">Puedes cambiarla una vez o cancelarla hasta 3 horas antes. Este enlace es solo tuyo: no lo compartas.</p>`;
  const cambiada = c.cambios > 0;

  if (c.modalidad === 'consultorio' && c.estado === 'confirmada') {
    return {
      asunto: cambiada ? `Tu cita fue cambiada · ${c.codigo}` : `Tu cita está confirmada · ${c.codigo}`,
      html: marco(cambiada ? `${nom}, tu cita fue cambiada` : `${nom}, tu cita está confirmada`, `${datos}
        <div style="text-align:center;background:#f6f9f8;border:1px solid #dfe9e5;border-radius:14px;padding:18px 10px;margin:0 0 18px">
          ${qrTabla('VALENTINO:' + c.qr)}
          <div style="font-size:14px;margin-top:12px;color:#17332c"><b>Muestra este código al llegar</b></div>
          <div style="font-size:12px;color:#6b7f79;margin-top:4px">También puedes dar tu DNI en recepción.</div>
        </div>
        <p style="text-align:center;margin:0 0 18px"><a href="${MAPS}" style="display:inline-block;background:#0d3b32;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:30px;font-size:15px">Cómo llegar</a></p>
        <p style="font-size:14px;line-height:1.5;color:#3d544e;text-align:center">Te recomendamos llegar 10 minutos antes.</p>${cambios}`),
    };
  }
  if (c.estado === 'pendiente') {
    return {
      asunto: `Recibimos tu solicitud de visita · ${c.codigo}`,
      html: marco(`${nom}, recibimos tu solicitud`, `${datos}
        <p style="font-size:15px;line-height:1.5">Tu visita a domicilio <b>todavía no está confirmada</b>. El consultorio la revisará y te avisaremos por este mismo correo si fue aprobada.</p>${cambios}`),
    };
  }
  if (c.estado === 'aprobada') {
    return {
      asunto: `Tu visita a domicilio fue aprobada · ${c.codigo}`,
      html: marco(`${nom}, tu visita está confirmada`, `${datos}
        <p style="font-size:15px;line-height:1.5">Iremos a tu dirección el día y la hora indicados. Ten a la mano tu DNI.</p>${cambios}`),
    };
  }
  if (c.estado === 'rechazada') {
    return {
      asunto: `Sobre tu solicitud de visita · ${c.codigo}`,
      html: marco(`${nom}, no pudimos aceptar tu visita`, `${datos}
        <p style="font-size:15px;line-height:1.5">Lo sentimos, no podemos atender esa visita a domicilio. Puedes reservar otro día en nuestra web o elegir atenderte en el consultorio.</p>`),
    };
  }
  if (c.estado === 'cancelada') {
    return {
      asunto: `Tu cita fue cancelada · ${c.codigo}`,
      html: marco(`${nom}, tu cita fue cancelada`, `${datos}<p style="font-size:15px;line-height:1.5">Si quieres, puedes reservar otra fecha en nuestra web.</p>`),
    };
  }
  return null;
}

function correoConsultorio(c: any, svc: string) {
  const { fecha, hora } = fechaLima(c.inicio);
  const dom = c.modalidad === 'domicilio';
  const porPaciente = /Cancelada por el paciente/.test(c.nota || '');
  let asunto = '', titulo = '';
  if (c.estado === 'cancelada' && porPaciente) { asunto = `Cita cancelada por el paciente · ${fecha} ${hora}`; titulo = 'El paciente canceló su cita'; }
  else if (['confirmada', 'pendiente'].includes(c.estado) && c.cambios > 0) { asunto = `Cita cambiada · ahora ${fecha} ${hora}`; titulo = 'El paciente cambió su cita'; }
  else if (c.estado === 'pendiente') { asunto = `Solicitud a domicilio por aprobar · ${fecha} ${hora}`; titulo = 'Solicitud de visita a domicilio'; }
  else if (c.estado === 'confirmada') { asunto = `Nueva cita · ${fecha} ${hora}`; titulo = 'Nueva cita en el consultorio'; }
  else return null;
  return {
    asunto,
    html: marco(titulo, `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%">
      ${fila('Código', esc(c.codigo))}${fila('Servicio', esc(svc))}${fila('Día', esc(fecha))}${fila('Hora', esc(hora))}
      ${fila('Paciente', esc(c.nombre))}${fila('DNI', esc(c.dni) + (c.dni_verificado ? ' ✓ RENIEC' : ' (sin comprobar)'))}
      ${fila('Celular', esc(c.celular))}${fila('Correo', esc(c.correo || 'no dejó'))}${dom ? fila('Dirección', esc(c.direccion || '')) : ''}
      ${c.cambios > 0 && c.nota ? fila('Historial', esc(c.nota)) : ''}</table>
      ${dom && c.estado === 'pendiente' ? '<p style="font-size:15px;line-height:1.5;margin-top:16px"><b>Falta aprobar o rechazar esta visita.</b></p>' : ''}`),
  };
}

async function enviar(para: string, nombre: string, m: { asunto: string; html: string }) {
  const r = await fetch((Deno.env.get('BREVO_URL') || 'https://api.brevo.com') + '/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': BREVO!, 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ sender: REMITENTE, replyTo: REMITENTE, to: [{ email: para, name: nombre }], subject: m.asunto, htmlContent: m.html }),
  });
  if (!r.ok) throw new Error(`Brevo ${r.status}: ${await r.text()}`);
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return out({ error: 'Método no permitido' }, 405);
  if (!BREVO) return out({ error: 'Falta BREVO_API_KEY' }, 503);
  let id = '';
  try { const b = await req.json(); id = String(b?.record?.id || b?.id || ''); } catch { /* vacío */ }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return out({ error: 'Sin cita' }, 400);

  // Toma la cita solo si su estado aún no fue avisado (evita correos repetidos)
  const cr = await db(`citas?id=eq.${id}&select=estado,avisado`).then((r) => r.json()).catch((e) => ({ error: String(e) }));
  if (!Array.isArray(cr)) { console.error('Lectura de cita falló', cr); return out({ error: 'No se pudo leer la cita', detalle: cr }, 500); }
  const actual = cr[0];
  if (!actual) return out({ error: 'Cita no encontrada' }, 404);
  if (actual.avisado === actual.estado) return out({ ok: true, nada: 'ya avisado' });
  const tom = await db(`citas?id=eq.${id}&estado=eq.${actual.estado}&or=(avisado.is.null,avisado.neq.${actual.estado})`, {
    method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ avisado: actual.estado }),
  }).then((r) => r.json()).catch(() => []);
  const c = Array.isArray(tom) && tom[0];
  if (!c) return out({ ok: true, nada: 'otro envío lo tomó' });

  const [p] = await db(`pacientes?id=eq.${c.paciente_id}&select=dni`).then((r) => r.json()).catch(() => [{}]);
  const [s] = await db(`servicios?id=eq.${encodeURIComponent(c.servicio_id)}&select=nombre`).then((r) => r.json()).catch(() => [{}]);
  c.dni = p?.dni || '';
  const svc = s?.nombre || c.servicio_id;

  const hechos: string[] = [], fallas: string[] = [];
  const mp = c.correo ? correoPaciente(c, svc) : null;
  if (mp) await enviar(c.correo, c.nombre, mp).then(() => hechos.push('paciente')).catch((e) => fallas.push(String(e)));
  const mc = AVISO ? correoConsultorio(c, svc) : null;
  if (mc) await enviar(AVISO!, 'Consultorio', mc).then(() => hechos.push('consultorio')).catch((e) => fallas.push(String(e)));

  if (fallas.length) {
    // Deja la cita sin marcar para que se pueda reintentar
    await db(`citas?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify({ avisado: actual.avisado ?? null }) });
    return out({ ok: false, hechos, fallas }, 502);
  }
  return out({ ok: true, hechos });
});
