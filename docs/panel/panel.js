/* Valentino · Panel del consultorio (diseño "Agenda · Lista y ficha") conectado a Supabase */
(() => {
  const DB = {url: 'https://efjwljwnhfumqrwaengt.supabase.co', key: 'sb_publishable_wZtCXwsziofXY_lb7_15rQ__eHNMpAH'};
  const G = window.gsap, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const SCAN = '<svg viewBox="0 0 24 24"><path d="M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M7 12h10"/></svg>';
  const IC = {
    chk: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.2 4.2L19 7"/></svg>',
    in: '<svg viewBox="0 0 24 24"><path d="M14 4h4a2 2 0 012 2v12a2 2 0 01-2 2h-4M10 8l-4 4 4 4M6 12h10"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    fl: '<svg viewBox="0 0 24 24"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
    gh: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M8 8l8 8"/></svg>',
    hm: '<svg viewBox="0 0 24 24"><path d="M4 11l8-7 8 7v8a1 1 0 01-1 1h-4v-6h-6v6H5a1 1 0 01-1-1z"/></svg>',
    clk: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    ar: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>'
  };

  /* ---------- sesión (Supabase Auth por REST) ---------- */
  const KEY = 'val-panel-sesion';
  let S = null;
  const store = () => (localStorage.getItem(KEY) ? localStorage : sessionStorage);
  const load = () => { try { S = JSON.parse(localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || 'null'); } catch { S = null; } };
  const save = (s, keep) => { S = s; const st = keep === undefined ? store() : keep ? localStorage : sessionStorage; localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); if (s) st.setItem(KEY, JSON.stringify(s)); };
  const DEMO = window.PDEMO;
  async function auth(grant, body) {
    if (DEMO) return DEMO.auth(body);
    const r = await fetch(`${DB.url}/auth/v1/token?grant_type=${grant}`, {method: 'POST', headers: {apikey: DB.key, 'Content-Type': 'application/json'}, body: JSON.stringify(body)});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(/invalid/i.test(j.error_description || j.msg || j.error || '') ? 'Correo o clave incorrectos.' : (j.error_description || j.msg || 'No se pudo entrar. Inténtalo otra vez.'));
    return {at: j.access_token, rt: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, email: j.user && j.user.email};
  }
  async function refresh() { if (!S || !S.rt) throw new Error('sin sesión'); const n = await auth('refresh_token', {refresh_token: S.rt}); n.email = n.email || S.email; save(n); }
  async function rpc(fn, args, again) {
    if (DEMO) return DEMO.rpc(fn, args);
    if (S && S.exp - Date.now() < 60e3) { try { await refresh(); } catch { return out(); } }
    const r = await fetch(`${DB.url}/rest/v1/rpc/${fn}`, {method: 'POST', headers: {apikey: DB.key, Authorization: 'Bearer ' + (S && S.at), 'Content-Type': 'application/json'}, body: JSON.stringify(args || {})});
    if (r.status === 401 && !again) { try { await refresh(); } catch { return out(); } return rpc(fn, args, true); }
    const j = await r.json().catch(() => null);
    if (!r.ok) { const m = (j && (j.message || j.hint)) || 'Algo falló. Revisa tu internet.'; if (/permiso para el panel/.test(m)) { out(m); } throw new Error(m); }
    return j;
  }
  function out(msg) { save(null); stopAuto(); login(msg || 'Tu sesión terminó. Vuelve a entrar.'); throw new Error('sesión'); }
  async function salir() { if (DEMO) { save(null); stopAuto(); return login(); } try { await fetch(`${DB.url}/auth/v1/logout`, {method: 'POST', headers: {apikey: DB.key, Authorization: 'Bearer ' + S.at}}); } catch { /* nada */ } save(null); stopAuto(); login(); }

  /* ---------- fechas en hora de Lima ---------- */
  const TZ = 'America/Lima';
  const hoyISO = () => new Date().toLocaleDateString('en-CA', {timeZone: TZ});
  const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const minLima = iso => { const p = new Intl.DateTimeFormat('en-GB', {timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false}).formatToParts(new Date(iso)); const g = t => +p.find(x => x.type === t).value; return (g('hour') % 24) * 60 + g('minute'); };
  const diaLima = iso => new Date(iso).toLocaleDateString('en-CA', {timeZone: TZ});
  const largo = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('es-PE', {weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'});
  const corto = iso => new Date(iso + 'T12:00:00Z').toLocaleDateString('es-PE', {weekday: 'short', day: 'numeric', timeZone: 'UTC'}).replace('.', '');
  const hm = m => { let h = Math.floor(m / 60), mi = m % 60, ap = h >= 12 ? 'p. m.' : 'a. m.'; h = h % 12 || 12; return `${h}:${String(mi).padStart(2, '0')} ${ap}`; };
  const hs = m => { const h = Math.floor(m / 60) % 12 || 12; return `${h}:${String(m % 60).padStart(2, '0')}`; };
  const fmtDni = d => String(d || '').replace(/^(\d{4})(\d{4})$/, '$1 $2');
  const fmtCel = d => String(d || '').replace(/^(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3');

  /* ---------- datos ---------- */
  let DIA = hoyISO(), C = [], P = [], SEM = [], SEL = null, FIL = 'todas', ROL = '';
  const lunes = iso => { const d = new Date(iso + 'T12:00:00Z'); return addDays(iso, -((d.getUTCDay() + 6) % 7)); };
  const nowMin = () => (DEMO && DEMO.now != null ? DEMO.now : minLima(new Date().toISOString()));
  const ST = {esp: 'Por llegar', lle: 'En consultorio', ate: 'Atendido', nov: 'No vino', can: 'Cancelada', rec: 'Rechazada', pen: 'Por aprobar'};
  const conv = r => {
    const dom = r.modalidad === 'domicilio';
    const st = r.estado === 'pendiente' ? 'pen' : r.estado === 'atendida' ? 'ate' : r.estado === 'no_vino' ? 'nov' : r.estado === 'cancelada' ? 'can' : r.estado === 'rechazada' ? 'rec' : r.llegada ? 'lle' : 'esp';
    const t = minLima(r.inicio);
    return {id: r.id, cod: r.codigo, dia: diaLima(r.inicio), t, d: Math.round((new Date(r.fin) - new Date(r.inicio)) / 6e4), n: r.nombre, s: r.servicio + (dom ? ' · a domicilio' : ''), sid: r.servicio_id,
      g: dom ? 'd' : r.area === 'inj' ? 'i' : 'p', dni: r.dni, cel: r.celular, mail: r.correo || '', dir: r.direccion || '', st, vis: r.visitas || 0, ok: r.dni_verificado, dom, blq: r.bloqueado, cambios: r.cambios || 0};
  };
  const ALL = () => C.concat(P);
  const find = id => ALL().find(c => c.id === id);
  const img = c => `../s/${encodeURIComponent(c.sid)}.webp`;
  const ini = n => { const w = String(n).trim().split(/\s+/); return esc((w[0] || '')[0] + ((w[2] || w[1] || '')[0] || '')).toUpperCase(); };
  const tag = c => `<span class="gT g-${c.st === 'rec' ? 'can' : c.st}">${c.dom && c.st === 'esp' ? 'Por visitar' : ST[c.st]}</span>`;
  const alerts = c => `${c.blq ? '<span class="gT g-warn">Reportado / bloqueado</span>' : ''}${c.ok ? '<span class="gT g-ok">DNI comprobado</span>' : '<span class="gT g-warn">DNI sin comprobar</span>'}${c.mail ? '' : '<span class="gT g-nom">Sin correo · trae foto del pase</span>'}${c.vis ? `<span class="gT g-vis">${c.vis} ${c.vis === 1 ? 'visita anterior' : 'visitas anteriores'}</span>` : '<span class="gT g-new">Primera vez</span>'}${c.cambios ? '<span class="gT g-nom">Cambió su cita</span>' : ''}`;
  const grp = {p: 'Podología', i: 'Inyectables', d: 'Domicilio'};
  const cuando = c => (c.dia === hoyISO() ? 'Hoy, ' : c.dia === addDays(hoyISO(), 1) ? 'Mañana, ' : corto(c.dia).replace(/^./, x => x.toUpperCase()) + ', ') + hm(c.t);

  /* ---------- botones que explican lo que hacen ---------- */
  const AYUDA = {llego: 'Toca cuando el paciente entre', atendido: 'Toca al terminar la atención', aprobar: 'Le llega un correo confirmando', rechazar: 'Le llega un correo amable',
    no_vino: 'Queda como falta. No se envía correo', cancelar: 'Libera la hora y le avisa', rep: 'Bloquea su DNI y celular', scan: 'Lee el QR del pase del paciente'};
  const dbtn = (a, txt, h, cls, ic, attr) => `<button class="gB dB ${cls || ''}" ${attr || `data-a="${a}"`}><span class="gI">${ic ? IC[ic] : ''}</span><span class="gT"><b>${txt}</b>${h ? `<small>${h}</small>` : ''}</span></button>`;
  /* ---------- ficha ---------- */
  const acts = c => {
    const b = (a, txt, cls, ic, h) => dbtn(a, txt, h || AYUDA[a], cls, ic);
    let main = '';
    if (c.st === 'pen') main = b('aprobar', 'Aprobar visita', 'pri', 'chk') + b('rechazar', 'Rechazar', 'no', 'x');
    else if (c.st === 'esp') main = b('llego', c.dom ? 'Ya llegamos' : 'Llegó', 'pri', 'in', c.dom ? 'Toca al llegar a su casa' : '') + b('atendido', 'Atendido', '', 'chk');
    else if (c.st === 'lle') main = b('atendido', 'Marcar atendido', 'pri', 'chk');
    const sb = (a, ic, txt, cls) => `<button class="${cls || ''}" data-a="${a}"><span class="gI">${IC[ic]}</span><span class="gT"><b>${txt}</b><small>${AYUDA[a]}</small></span></button>`;
    const sec = `<div class="gSec"><p class="gSecT">Otras acciones</p>${c.st === 'esp' ? sb('no_vino', 'gh', 'No vino') : ''}${['esp', 'lle'].includes(c.st) ? sb('cancelar', 'x', 'Cancelar cita') : ''}${sb('rep', 'fl', 'Reportar fraude', 'rep')}</div>`;
    return `<div class="gActs big">${main}</div>${sec}`;
  };
  const pasos = c => { const i = {esp: 0, pen: 0, lle: 1, ate: 2}[c.st]; if (i === undefined) return ''; const L = c.dom ? ['Pidió visita', c.st === 'pen' ? 'Por aprobar' : 'Aprobada', 'Atendido'] : ['Reservó', 'Llegó', 'Atendido']; const j = c.dom && c.st === 'esp' ? 1 : i;
    return `<div class="gStep" style="--p:${j / 2}">${L.map((l, k) => `<div class="${k <= j ? 'on' : ''}"><i>${k <= j ? IC.chk : ''}</i><span>${l}</span></div>`).join('')}<b></b></div>`; };
  const ficha = c => `<div class="gF" data-c="${c.id}">
    <div class="gFimg" style="background-image:url(${img(c)})"><span class="gGrp g-${c.g}">${grp[c.g]}</span></div>
    <div class="gFb"><div class="gFh"><div><div class="gFn">${esc(c.n)}</div><div class="gFs">${esc(c.s)}</div></div>${tag(c)}</div>
    <div class="gFw">${IC.clk}<b>${cuando(c)}</b><span>· ${c.d} min</span></div>
    ${c.dom ? `<div class="gFw gDir">${IC.hm}<span>${esc(c.dir)}</span></div>` : ''}
    ${pasos(c)}
    <dl class="gDl"><div><dt>Código</dt><dd>${esc(c.cod)}</dd></div><div><dt>DNI</dt><dd>${fmtDni(esc(c.dni))}${c.ok ? ' <em>✓ RENIEC</em>' : ''}</dd></div><div><dt>Celular</dt><dd>${fmtCel(esc(c.cel))}</dd></div><div><dt>Correo</dt><dd>${esc(c.mail) || '—'}</dd></div></dl>
    <div class="gTags">${alerts(c)}</div>${acts(c)}</div></div>`;

  /* ---------- cabecera: fecha, reloj, números ---------- */
  const stats = () => { const n = k => C.filter(c => c.st === k).length; return {esp: n('esp'), lle: n('lle'), ate: n('ate'), pen: P.length, tot: C.filter(c => !['can', 'rec'].includes(c.st)).length}; };
  const reloj = () => { const m = nowMin(); return `<span class="ck"><i></i><b data-clock>${hm(m)}</b></span>`; };
  const head = () => { const s = stats(), es = DIA === hoyISO(), t = largo(DIA), dn = t.split(' ')[0].replace(',', '');
    return `<div class="gHead"><div class="gHl"><div class="gEy">Agenda del consultorio ${es ? reloj() : ''}</div><h1><button class="gNav" data-day="-1" aria-label="Día anterior">${IC.ar}</button><span>${es ? '<i>Hoy,</i>' : `<i>${dn},</i>`} ${t.replace(/^[^ ]+ /, '')}</span><button class="gNav r" data-day="1" aria-label="Día siguiente">${IC.ar}</button>${es ? '' : '<button class="gHoy" data-day="0">Ir a hoy</button>'}</h1></div>
    <div class="gKpi"><div><b>${s.esp}</b><span>por llegar</span></div><div class="y"><b>${s.lle}</b><span>en consultorio</span></div><div class="g"><b>${s.ate}</b><span>atendidos</span></div><button class="bl${s.pen ? ' hot' : ''}" data-f="pen" aria-label="Ver domicilios por aprobar"><b>${s.pen}</b><span>domicilios por aprobar</span></button><button class="scanBtn dB" data-scan><span class="gI">${SCAN}</span><span class="gT"><b>Escanear QR</b><small>${AYUDA.scan}</small></span></button></div></div>`; };

  /* ---------- semana: 7 días con cuántas citas hay ---------- */
  const semana = () => { if (!SEM.length) return ''; const h = hoyISO();
    return `<div class="wk"><button class="wkA" data-wk="-7" aria-label="Semana anterior">${IC.ar}</button><div class="wkR">${SEM.map(d => { const n = d.citas || 0;
      return `<button class="wkD${d.dia === DIA ? ' on' : ''}${d.dia === h ? ' hoy' : ''}${d.dia < h ? ' past' : ''}" data-go="${d.dia}"><span>${corto(d.dia).split(' ')[0]}</span><b>${+d.dia.slice(8)}</b><i>${[...Array(Math.min(n, 5))].map(() => '<s></s>').join('')}${d.pendientes ? '<s class="p"></s>' : ''}</i><em>${n ? n + (n === 1 ? ' cita' : ' citas') : 'libre'}</em></button>`; }).join('')}</div><button class="wkA r" data-wk="7" aria-label="Semana siguiente">${IC.ar}</button></div>`; };

  /* ---------- quién está ahora / quién sigue ---------- */
  const enMin = m => m < 1 ? 'ahora' : m < 60 ? `en ${m} min` : `en ${Math.floor(m / 60)} h ${m % 60 ? (m % 60) + ' min' : ''}`;
  const siguiente = () => { if (DIA !== hoyISO()) return '';
    const now = nowMin(), dentro = C.find(c => c.st === 'lle'), sig = C.filter(c => c.st === 'esp').sort((a, b) => a.t - b.t)[0];
    const card = (c, ey, extra, act) => `<div class="nx${ey === 'ahora' ? ' in' : ''}" data-c="${c.id}"><div class="nxI" style="background-image:url(${img(c)})"></div><div class="nxB"><span class="nxE">${ey === 'ahora' ? 'En consultorio ahora' : 'Siguiente paciente'}</span><b>${esc(c.n)}</b><small>${esc(c.s)} · ${hm(c.t)}</small>${extra}</div><div class="nxA">${act}</div></div>`;
    const out = [];
    if (dentro) out.push(card(dentro, 'ahora', `<span class="nxT">Llegó ${dentro.t <= now ? '' : 'antes de su hora'}</span>`, dbtn('atendido', 'Marcar atendido', AYUDA.atendido, 'pri', 'chk')));
    if (sig) { const f = sig.t - now; out.push(card(sig, 'sig', `<span class="nxT${f < 0 ? ' late' : ''}">${f < 0 ? `Con ${-f} min de retraso` : enMin(f)}</span>`, dbtn('llego', 'Llegó', AYUDA.llego, 'pri', 'in'))); }
    if (!out.length) return C.length ? `<div class="nx done"><div class="nxB"><span class="nxE">Día completo</span><b>No quedan pacientes por llegar hoy</b><small>${stats().ate} atendidos de ${stats().tot}</small></div></div>` : '';
    return `<div class="nxW">${out.join('')}</div>`; };

  /* ---------- columna de resumen (pantallas grandes) ---------- */
  const resumen = () => { const s = stats(), p = s.tot ? s.ate / s.tot : 0, R = 34, L = 2 * Math.PI * R;
    const al = C.filter(c => ['esp', 'lle'].includes(c.st) && (!c.mail || !c.ok));
    return `<aside class="sm"><div class="smR"><div class="gRing"><svg viewBox="0 0 84 84"><circle cx="42" cy="42" r="${R}" class="bg"/><circle cx="42" cy="42" r="${R}" class="fg" style="stroke-dasharray:${L};stroke-dashoffset:${L * (1 - p)}"/></svg><div><b>${s.ate}<small>/${s.tot}</small></b><span>atendidos</span></div></div><div><b>Resumen del día</b><span>${s.esp} por llegar · ${s.lle} en consultorio</span></div></div>
      <div class="gBox"><h3>Domicilios por aprobar <span>${P.length}</span></h3>${P.map(c => `<button class="smP" data-pen="${c.id}"><img src="${img(c)}" alt=""><span><b>${esc(c.n)}</b><small>${cuando(c)}</small><small>${esc((c.dir || '').split(',').slice(-1)[0].trim())}</small></span></button>`).join('') || '<p class="gEmpty">No hay pedidos pendientes.</p>'}</div>
      ${al.length ? `<div class="gBox"><h3>Atención</h3>${al.map(c => `<div class="gAl${c.ok ? '' : ' w'}"><i>!</i><span><b>${esc(c.n.split(' ')[0])} (${hs(c.t)})</b> ${!c.ok ? 'tiene el DNI sin comprobar: pide su DNI físico.' : 'no dejó correo: pídele la foto del pase o busca por DNI.'}</span></div>`).join('')}</div>` : ''}</aside>`; };

  /* ---------- día sin citas ---------- */
  const vacio = () => { const prox = SEM.find(d => d.dia > DIA && d.citas);
    return `<div class="emp"><svg viewBox="0 0 120 120" aria-hidden="true"><rect x="18" y="26" width="84" height="76" rx="16" class="e1"/><path d="M18 50h84" class="e2"/><path d="M40 18v16M80 18v16" class="e2"/><path d="M60 86c-10-6-14-14-10-22 6 2 10 8 10 14 0-8 5-14 12-16 2 10-3 18-12 24z" class="e3"/></svg>
      <b>Día libre</b><span>No hay citas para ${DIA === hoyISO() ? 'hoy' : 'el ' + largo(DIA)}.</span>
      <div class="gActs">${prox ? `<button class="gB pri" data-go="${prox.dia}">Ver ${corto(prox.dia)} · ${prox.citas} ${prox.citas === 1 ? 'cita' : 'citas'}</button>` : ''}${DIA !== hoyISO() ? '<button class="gB" data-day="0">Ir a hoy</button>' : ''}</div></div>`; };

  /* ---------- vista Lista y ficha ---------- */
  const FL = [['todas', 'Todas'], ['esp', 'Por llegar'], ['lle', 'En consultorio'], ['ate', 'Atendidos'], ['pen', 'Domicilios']];
  const lista = () => FIL === 'pen' ? P : FIL === 'todas' ? C : C.filter(c => c.st === FIL);
  function vista() {
    const list = lista();
    const cnt = k => k === 'todas' ? C.length : k === 'pen' ? P.length : C.filter(c => c.st === k).length;
    if (!list.find(c => c.id === SEL)) SEL = (list.find(c => ['lle', 'esp', 'pen'].includes(c.st)) || list[0] || {}).id;
    const sel = find(SEL);
    const nada = !list.length && FIL === 'todas';
    const msg = FIL === 'pen' ? 'No hay domicilios por aprobar.' : 'Nada en esta lista.';
    const aviso = P.length && FIL !== 'pen' ? `<button class="penBar" data-f="pen"><span class="pbI">${IC.hm}</span><span class="pbT"><b>${P.length === 1 ? '1 visita a domicilio espera tu respuesta' : P.length + ' visitas a domicilio esperan tu respuesta'}</b><small>${esc(P[0].n.split(' ')[0])} · ${cuando(P[0])}${P.length > 1 ? ' y más' : ''}</small></span><span class="pbG">Revisar</span></button>` : '';
    return head() + semana() + aviso + siguiente() + `<div class="g2Fil" role="tablist">${FL.map(([k, l]) => `<button role="tab" data-f="${k}" aria-selected="${FIL === k}">${l}<span>${cnt(k)}</span></button>`).join('')}<i class="g2Pill"></i></div>
      <div class="g2${nada ? ' none' : ''}"><div class="g2List">${nada ? vacio() : list.map(c => `<button class="g2Row s-${c.st}${c.id === SEL ? ' on' : ''}" data-c="${c.id}" data-sel><span class="g2T"><b>${c.dia === DIA ? hs(c.t) : corto(c.dia)}</b><small>${c.dia === DIA ? hm(c.t).slice(-5) : hm(c.t)}</small></span>
        <span class="g2Av g-${c.g}">${ini(c.n)}</span><span class="g2N"><b>${esc(c.n)}</b><small>${esc(c.s)}${c.dom && c.dir ? ' · ' + esc(c.dir.split(',').slice(-1)[0].trim()) : ''}</small></span>${tag(c)}</button>`).join('') || `<p class="gEmpty">${msg}</p>`}</div>
      <div class="g2Det">${sel ? ficha(sel) : `<div class="gF ghost"><div class="gFb"><b>La ficha aparece aquí</b><span>Cuando haya citas, toca una de la lista para ver sus datos y acciones.</span></div></div>`}</div>${resumen()}</div>
      <p class="gUpd">Se actualiza solo cada minuto · <button data-reload>Actualizar ahora</button></p>`;
  }
  function render(anim) {
    const app = $('#app'); app.className = 'v2'; app.innerHTML = vista(); pill(false); navMark();
    if (anim && G) { G.from($$('.gKpi > div, .gKpi > button', app), {opacity: 0, y: 12, stagger: .05, duration: .6, ease: 'expo.out'}); G.from('.wkD', {opacity: 0, y: 10, stagger: .03, duration: .5, ease: 'expo.out'}); G.from('.nx', {opacity: 0, y: 16, stagger: .08, duration: .7, ease: 'expo.out'});
      G.from('.g2Row, .emp', {opacity: 0, y: 14, stagger: .04, duration: .55, ease: 'expo.out'}); G.from('.g2Det .gF, .sm > *', {opacity: 0, x: 24, stagger: .06, duration: .7, ease: 'expo.out', delay: .1}); G.from('.gRing .fg', {strokeDashoffset: 2 * Math.PI * 34, duration: 1.4, ease: 'expo.out'}); }
  }
  function pill(anim) { const on = $('.g2Fil [aria-selected=true]'), p = $('.g2Pill'); if (!on || !p || !G) return; const r = on.getBoundingClientRect(), pr = on.parentNode.getBoundingClientRect();
    (anim ? G.to : G.set)(p, {x: r.left - pr.left + on.parentNode.scrollLeft, width: r.width, duration: .5, ease: 'expo.out'}); }
  function navMark() { $$('.nav [data-nav]').forEach(b => { const k = b.dataset.nav; b.setAttribute('aria-current', (k === 'pen' ? FIL === 'pen' : k === 'todas' ? FIL !== 'pen' : false) ? 'page' : 'false'); });
    const pn = $('.nav [data-nav=pen] em'); if (pn) { pn.textContent = P.length || ''; pn.hidden = !P.length; } }

  async function cargar(anim) {
    const [d, w] = await Promise.all([rpc('panel_dia', {p_fecha: DIA}), rpc('panel_semana', {p_desde: lunes(DIA)}).catch(e => { if (e.message === 'sesión') throw e; return []; })]);
    C = (d.citas || []).map(conv); P = (d.pendientes || []).map(conv); SEM = Array.isArray(w) ? w : [];
    const dr = $('.gDr'); if (dr) { const c = find(dr.dataset.c); if (c) $('.gF', dr).outerHTML = ficha(c); }
    render(anim);
  }
  let auto = 0, tick = 0; const startAuto = () => { stopAuto(); auto = setInterval(() => { if (!document.hidden && !$('.gDlg') && !$('.scan')) cargar(false).catch(() => {}); }, 60e3);
    tick = setInterval(() => { const c = $('[data-clock]'); if (c) c.textContent = hm(nowMin()); }, 15e3); };
  function stopAuto() { clearInterval(auto); clearInterval(tick); }

  /* ---------- cajón (celular) ---------- */
  function drawer(id) {
    closeDr(true); const c = find(id); if (!c) return;
    const v = document.createElement('div'); v.className = 'gVeil'; const d = document.createElement('div'); d.className = 'gDr'; d.dataset.c = id; d.innerHTML = `<button class="gX" aria-label="Cerrar">${IC.x}</button>` + ficha(c);
    document.body.append(v, d);
    if (G) { G.from(v, {opacity: 0, duration: .3}); G.from(d, {yPercent: 100, duration: .6, ease: 'expo.out'}); }
    v.onclick = () => closeDr(); $('.gX', d).onclick = () => closeDr();
  }
  function closeDr(now) { const d = $('.gDr'), v = $('.gVeil'); if (!d) return; if (now || !G) { d.remove(); v && v.remove(); return; }
    G.to(d, {yPercent: 100, duration: .4, ease: 'expo.in', onComplete: () => d.remove()}); G.to(v, {opacity: 0, duration: .4, onComplete: () => v.remove()}); }

  /* ---------- avisos y diálogos ---------- */
  function toast(t, kind) { const e = document.createElement('div'); e.className = 'gToast ' + (kind || ''); e.innerHTML = `<i>${kind === 'bad' ? IC.fl : IC.chk}</i><span>${t}</span>`; document.body.append(e);
    if (!G) return setTimeout(() => e.remove(), 3500);
    G.fromTo(e, {y: 30, opacity: 0, xPercent: -50}, {y: 0, opacity: 1, duration: .5, ease: 'back.out(2)'}); G.to(e, {y: 20, opacity: 0, delay: 3.6, duration: .4, onComplete: () => e.remove()}); }
  function dialog(html, onOk) { const v = document.createElement('div'); v.className = 'gVeil top'; const m = document.createElement('div'); m.className = 'gDlg'; m.innerHTML = html + '<p class="gErr" hidden></p>'; document.body.append(v, m);
    if (G) { G.set(m, {xPercent: -50, yPercent: -50}); G.from(m, {scale: .92, opacity: 0, duration: .45, ease: 'back.out(1.8)'}); } else m.style.transform = 'translate(-50%,-50%)';
    const close = () => { m.remove(); v.remove(); };
    v.onclick = close; $$('[data-no]', m).forEach(b => b.onclick = close);
    const ok = $('[data-ok]', m); ok.onclick = async () => { ok.disabled = true; const e = $('.gErr', m); e.hidden = true;
      try { await onOk(m); close(); } catch (er) { if (er.message !== 'sesión') { e.textContent = er.message; e.hidden = false; } ok.disabled = false; } };
    return m; }

  /* ---------- acciones reales ---------- */
  async function hacer(c, a) {
    const r = conv(await rpc('panel_accion', {p_id: c.id, p_accion: a}));
    await cargar(false); flash(r.id); return r;
  }
  function flash(id) { const el = $(`#app [data-c="${id}"]`); if (el && G) G.fromTo(el, {boxShadow: '0 0 0 6px rgba(201,165,78,.55)'}, {boxShadow: '0 0 0 0px rgba(201,165,78,0)', duration: 1.2, ease: 'expo.out'}); }
  async function act(id, a, btn) {
    const c = find(id); if (!c) return; const nom = esc(c.n.split(' ')[0]);
    if (a === 'cancelar') return dialog(`<h3>¿Cancelar la cita de ${nom}?</h3><p>${cuando(c)} · ${esc(c.s)}.<br>${c.mail ? 'Le llegará un correo avisando la cancelación.' : 'No dejó correo: avísale tú si puedes.'} El horario quedará libre para otra persona.</p><div class="gActs"><button class="gB no" data-ok>Sí, cancelar cita</button><button class="gB" data-no>Volver</button></div>`,
      async () => { await hacer(c, 'cancelar'); closeDr(); toast(`Cita de ${nom} cancelada${c.mail ? ' · se le avisó por correo' : ''}`); });
    if (a === 'rechazar') return dialog(`<h3>¿Rechazar la visita de ${nom}?</h3><p>${cuando(c)} · ${esc(c.dir)}.<br>Le llegará un correo amable diciendo que no podemos atender esa visita y que puede reservar otro día o en el consultorio.</p><div class="gActs"><button class="gB no" data-ok>Rechazar visita</button><button class="gB" data-no>Volver</button></div>`,
      async () => { await hacer(c, 'rechazar'); closeDr(); toast(`Visita de ${nom} rechazada · se le avisó por correo`); });
    if (a === 'no_vino') return dialog(`<h3>¿${nom} no vino?</h3><p>${cuando(c)} · ${esc(c.s)}. La cita quedará marcada como "No vino". No se le envía ningún correo.</p><div class="gActs"><button class="gB no" data-ok>Sí, no vino</button><button class="gB" data-no>Volver</button></div>`,
      async () => { await hacer(c, 'no_vino'); toast(`${nom} marcado como "No vino"`); });
    if (a === 'rep') return dialog(`<h3 class="r">${IC.fl}Reportar fraude o extorsión</h3><p>Paciente: <b>${esc(c.n)}</b> · DNI ${fmtDni(esc(c.dni))} · Cel. ${fmtCel(esc(c.cel))}</p>
      <div class="gOpt">${['Amenaza o intento de extorsión', 'Datos falsos (DNI o nombre no coinciden)', 'Reservas falsas repetidas', 'Otro motivo'].map((t, i) => `<label><input type="radio" name="mot" value="${t}" ${i ? '' : 'checked'}><span>${t}</span></label>`).join('')}</div>
      <textarea maxlength="2000" placeholder="Cuenta qué pasó (opcional). Ej.: llamó exigiendo dinero, mensajes, etc."></textarea>
      <label class="gChk"><input type="checkbox" checked><span>Bloquear este DNI y celular para que no puedan volver a reservar</span></label>${['esp', 'lle', 'pen'].includes(c.st) ? '<label class="gChk"><input type="checkbox" checked><span>Cancelar esta cita (no se le envía ningún aviso)</span></label>' : ''}
      <div class="gActs"><button class="gB no" data-ok>${IC.fl}Reportar</button><button class="gB" data-no>Volver</button></div>`,
      async m => { const ch = $$('.gChk input', m); const bl = ch[0].checked, ca = !!(ch[1] && ch[1].checked);
        await rpc('panel_reportar', {p_id: c.id, p_motivo: $('input[name=mot]:checked', m).value, p_detalle: $('textarea', m).value, p_bloquear: bl, p_cancelar: ca});
        await cargar(false); if (ca) closeDr(); toast(`Reporte guardado${bl ? ' · DNI y celular bloqueados' : ''}${ca ? ' · cita cancelada' : ''}`, 'bad'); });
    if (!['llego', 'atendido', 'aprobar'].includes(a)) return;
    if (btn) btn.disabled = true;
    try { await hacer(c, a); if (a === 'aprobar') closeDr();
      toast({llego: c.dom ? `Visita a ${nom} en curso` : `${nom} llegó · pasa a "En consultorio"`, atendido: `${nom} atendido ✓`, aprobar: `Visita de ${nom} aprobada${c.mail ? ' · se le envió un correo' : ''}`}[a]);
    } catch (e) { if (e.message !== 'sesión') toast(e.message, 'bad'); if (btn) btn.disabled = false; }
  }

  /* ---------- clics ---------- */
  document.addEventListener('click', e => {
    const t = e.target; if (t.closest('[data-salir]') && document.body.classList.contains('in')) return salir();
    if (!$('#app') || $('#app').hidden) return;
    if (t.closest('[data-scan]')) return scanner();
    if (t.closest('[data-reload]')) return cargar(false).then(() => toast('Agenda actualizada')).catch(er => er.message !== 'sesión' && toast(er.message, 'bad'));
    const go = t.closest('[data-go]'); if (go) { DIA = go.dataset.go; SEL = null; FIL = 'todas'; return cargar(true).catch(er => er.message !== 'sesión' && toast(er.message, 'bad')); }
    const wk = t.closest('[data-wk]'); if (wk) { DIA = addDays(lunes(DIA), +wk.dataset.wk); SEL = null; return cargar(true).catch(er => er.message !== 'sesión' && toast(er.message, 'bad')); }
    const pe = t.closest('[data-pen]'); if (pe) { FIL = 'pen'; SEL = pe.dataset.pen; render(false); if (innerWidth < 860) drawer(SEL); return; }
    const nv = t.closest('[data-nav]'); if (nv) { const k = nv.dataset.nav; if (k === 'scan') return scanner(); if (k === 'buscar') { scanner(); const b = $('.scan [data-k=tipo]'); if (b) b.click(); return; } if (k === 'salir') return salir(); FIL = k; SEL = null; render(true); scrollTo({top: 0, behavior: 'smooth'}); return; }
    const dy = t.closest('[data-day]'); if (dy) { const n = +dy.dataset.day; DIA = n ? addDays(DIA, n) : hoyISO(); SEL = null; return cargar(true).catch(er => er.message !== 'sesión' && toast(er.message, 'bad')); }
    const a = t.closest('[data-a]'); if (a && !a.closest('.scan')) { const host = a.closest('[data-c]'); if (host) act(host.dataset.c, a.dataset.a, a); return; }
    const s = t.closest('[data-sel]'); if (s) { SEL = s.dataset.c; if (innerWidth < 860) return drawer(SEL); $$('.g2Row').forEach(r => r.classList.toggle('on', r === s)); const det = $('.g2Det'), c = find(SEL);
      if (!G) { det.innerHTML = ficha(c); return; }
      G.to(det, {opacity: 0, x: 16, duration: .18, onComplete: () => { det.innerHTML = ficha(c); G.fromTo(det, {opacity: 0, x: -16}, {opacity: 1, x: 0, duration: .5, ease: 'expo.out'}); }}); return; }
    const f = t.closest('[data-f]'); if (f) { FIL = f.dataset.f; SEL = null; render(false); pill(false); if (FIL === 'pen') { const on = $('.g2Fil [aria-selected=true]'), fl = $('.g2Fil'); if (on && fl) fl.scrollLeft = on.offsetLeft - 20; if (fl) scrollTo({top: fl.getBoundingClientRect().top + scrollY - 80, behavior: 'smooth'}); if (innerWidth < 860 && P.length === 1) setTimeout(() => drawer(P[0].id), 350); } return; }
  });
  addEventListener('resize', () => pill(false));

  /* ---------- lector de QR (cámara, foto o escribir) ---------- */
  let stream = null, raf = 0;
  function scanner() {
    const veil = document.createElement('div'); veil.className = 'veil';
    const m = document.createElement('div'); m.className = 'scan';
    m.innerHTML = `<button class="x" aria-label="Cerrar">×</button><h3>Escanear pase</h3><p>Apunta al código QR del pase (en el celular del paciente o impreso).</p>
      <div class="cam"><video playsinline muted></video><div class="fr"><i style="top:0;left:0;border-right:0;border-bottom:0"></i><i style="top:0;right:0;border-left:0;border-bottom:0"></i><i style="bottom:0;left:0;border-right:0;border-top:0"></i><i style="bottom:0;right:0;border-left:0;border-top:0"></i></div><div class="ln"></div><div class="msg">Abriendo la cámara…</div></div>
      <div class="alt"><button data-k="foto">Tomar foto del QR</button><button data-k="tipo">Escribir código o DNI</button></div><div class="typed" hidden><input placeholder="VAL-1512-0433 o DNI" autocomplete="off"><button>Buscar</button></div><div class="out"></div>`;
    document.body.append(veil, m); if (G) { G.set(m, {xPercent: -50, yPercent: -50}); G.from(m, {y: 40, opacity: 0, duration: .5, ease: 'expo.out'}); G.fromTo($('.cam .ln', m), {y: 0}, {y: '230%', duration: 1.3, repeat: -1, yoyo: true, ease: 'sine.inOut'}); } else m.style.transform = 'translate(-50%,-50%)';
    const close = () => { stop(); veil.remove(); m.remove(); }; veil.onclick = close; $('.x', m).onclick = close;
    const video = $('video', m), msg = $('.cam .msg', m), cv = document.createElement('canvas'), cx = cv.getContext('2d', {willReadFrequently: true});
    const found = txt => { stop(); buscar(String(txt || '').trim(), m, close); };
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}}).then(s => { stream = s; video.srcObject = s; return video.play(); }).then(() => { msg.remove();
        const tick = () => { if (!stream) return; if (video.readyState >= 2) { const w = 480, h = Math.round(video.videoHeight / video.videoWidth * w) || 480; cv.width = w; cv.height = h; cx.drawImage(video, 0, 0, w, h); const r = jsQR(cx.getImageData(0, 0, w, h).data, w, h, {inversionAttempts: 'dontInvert'}); if (r && r.data) return found(r.data); } raf = requestAnimationFrame(tick); }; tick(); })
      .catch(() => sinCam('No se pudo abrir la cámara. Revisa que le diste permiso.'));
    else sinCam(window.isSecureContext ? 'Este navegador no permite la cámara en vivo.' : 'En esta copia de prueba la cámara en vivo no abre. En la web publicada sí funciona.');
    function sinCam(t) { stop(); const c = $('.cam', m); c.classList.add('noCam'); m.classList.add('noCamM'); if (G) G.killTweensOf($('.ln', c));
      msg.innerHTML = `<span class="nIco" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></span><b>${t}</b><span>Toma una foto del QR y lo leemos al instante.</span><button type="button" class="nGo">Tomar foto del QR</button>`;
      $('.nGo', msg).onclick = () => $('[data-k=foto]', m).click(); }
    $('[data-k=foto]', m).onclick = () => { const f = $('#pFile'); f.value = ''; f.onchange = () => { const file = f.files[0]; if (!file) return; const im = new Image(); im.onload = () => { const w = Math.min(1400, im.width), h = Math.round(im.height * w / im.width); cv.width = w; cv.height = h; cx.drawImage(im, 0, 0, w, h); const r = jsQR(cx.getImageData(0, 0, w, h).data, w, h); r ? found(r.data) : resultado(m, close, 'No encontramos un QR en esa foto. Acércate más y que salga nítido.'); }; im.src = URL.createObjectURL(file); }; f.click(); };
    $('[data-k=tipo]', m).onclick = () => { const t = $('.typed', m); t.hidden = false; $('input', t).focus(); $('button', t).onclick = () => found($('input', t).value); $('input', t).onkeydown = e => { if (e.key === 'Enter') found($('input', t).value); }; };
  }
  function stop() { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; cancelAnimationFrame(raf); }
  async function buscar(txt, m, close) {
    $('.cam', m).style.display = 'none'; const out = $('.out', m); out.innerHTML = '<div class="res"><p class="cSub">Buscando…</p></div>';
    if (!txt) return resultado(m, close, 'Escribe un código o un DNI.');
    let r; try { r = (await rpc('panel_buscar', {p_texto: txt})).map(conv); } catch (e) { return e.message === 'sesión' ? close() : resultado(m, close, e.message); }
    if (!r.length) return resultado(m, close, 'No encontramos esa cita', 'Revisa que sea un pase de Valentino, que la cita sea de hoy o de los próximos días, o búscala por DNI.');
    const fl = document.createElement('div'); fl.className = 'flash'; document.body.append(fl); if (G) G.to(fl, {opacity: .5, duration: .08, yoyo: true, repeat: 1, onComplete: () => fl.remove()}); else fl.remove();
    if (navigator.vibrate) navigator.vibrate(60);
    const hoyC = r.filter(c => c.dia === hoyISO()), c = hoyC.find(x => ['esp', 'lle'].includes(x.st)) || hoyC[0] || r[0];
    const esHoy = c.dia === hoyISO();
    out.innerHTML = `<div class="res" data-c="${c.id}"><div class="${esHoy ? 'ok' : 'bad'}">${esHoy ? '<i>✓</i>Pase válido · cita de hoy' : 'Esta cita no es de hoy'}</div><div class="cName">${esc(c.n)}</div><div class="cSub">${cuando(c)} · ${esc(c.s)}<br>Código ${esc(c.cod)} · DNI ${fmtDni(esc(c.dni))}</div><div class="gTags">${tag(c)}${alerts(c)}</div>
      <div class="acts">${esHoy && c.st === 'esp' ? '<button class="pri" data-q="llego">Llegó</button>' : ''}${esHoy && ['esp', 'lle'].includes(c.st) ? '<button data-q="atendido">Atendido</button>' : ''}<button data-r>Escanear otro</button></div>
      ${r.length > 1 ? `<p class="cSub">Tiene ${r.length} citas próximas. Las ves en la agenda de cada día.</p>` : ''}</div>`;
    $('[data-r]', out).onclick = () => { close(); scanner(); };
    $$('[data-q]', out).forEach(b => b.onclick = async () => { b.disabled = true; try { await hacer(c, b.dataset.q); } catch (e) { if (e.message !== 'sesión') { b.disabled = false; return toast(e.message, 'bad'); } return close(); }
      out.querySelector('.res').innerHTML = `<div class="ok"><i>✓</i>${b.dataset.q === 'llego' ? 'Registrado: llegó' : 'Registrado: atendido'}</div><div class="cName">${esc(c.n)}</div><div class="acts"><button class="pri" data-r>Escanear otro</button></div>`; $('[data-r]', out).onclick = () => { close(); scanner(); }; });
    if (G) G.from(out, {opacity: 0, y: 14, duration: .5, ease: 'expo.out'});
  }
  function resultado(m, close, t, sub) { const out = $('.out', m); $('.cam', m).style.display = 'none';
    out.innerHTML = `<div class="res"><div class="bad">${esc(t)}</div>${sub ? `<p class="cSub">${esc(sub)}</p>` : ''}<div class="acts"><button class="pri" data-r>Volver a escanear</button></div></div>`; $('[data-r]', out).onclick = () => { close(); scanner(); }; }

  /* ---------- entrar ---------- */
  function login(msg) {
    closeDr(true); if (window.PCHAT) PCHAT.stop(); document.body.classList.remove('in'); document.body.classList.add('out'); $('#app').hidden = true; $('#app').innerHTML = ''; $('.who').hidden = true;
    const L = $('#login'); L.hidden = false; $('.lErr', L).textContent = msg || ''; $('.lErr', L).hidden = !msg; $('button', L).disabled = false;
    lHora(); if (G) { G.from($$('.lCard > *, .lSide > *, .lTop > *', L), {opacity: 0, y: 16, stagger: .05, duration: .7, ease: 'expo.out'}); aurora(); }
  }
  /* reloj y saludo de la entrada */
  function lHora() { const m = nowMin(), h = Math.floor(m / 60), g = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
    $$('[data-greet]').forEach(e => e.textContent = g); $$('[data-lclock]').forEach(e => e.textContent = hm(m)); $$('[data-ldate]').forEach(e => e.textContent = largo(hoyISO())); }
  setInterval(() => { if (!$('#login').hidden) lHora(); }, 15e3);
  /* luces que se mueven lento detrás (con JavaScript, no CSS) */
  let aurOn = false;
  function aurora() { if (aurOn || !G) return; aurOn = true;
    $$('.aur i').forEach((b, k) => { const go = () => G.to(b, {xPercent: G.utils.random(-30, 30), yPercent: G.utils.random(-25, 25), scale: G.utils.random(.85, 1.25), duration: G.utils.random(7, 11), ease: 'sine.inOut', onComplete: go}); go(); }); }
  async function entrar() {
    document.body.classList.add('in'); document.body.classList.remove('out'); $('#login').hidden = true; const app = $('#app'); app.hidden = false; app.innerHTML = '<p class="gEmpty">Cargando la agenda…</p>';
    ROL = await rpc('panel_yo');
    $('.who').hidden = false; $('#quien').textContent = (S.email || '').split('@')[0] + (ROL ? ' · ' + ROL : '');
    DIA = hoyISO(); await cargar(true); startAuto(); if (window.PCHAT) PCHAT.start();
  }
  $('#login form').onsubmit = async e => {
    e.preventDefault(); const f = e.target, b = $('[type=submit]', f), er = $('.lErr', f); b.disabled = true; er.hidden = true;
    try { const s = await auth('password', {email: f.correo.value.trim(), password: f.clave.value}); save(s, f.guardar.checked); f.clave.value = ''; await entrar(); }
    catch (x) { if (x.message !== 'sesión') { er.textContent = x.message; er.hidden = false; } b.disabled = false; }
  };
  const eye = $('.lEye'); if (eye) eye.onclick = () => { const i = $('#login [name=clave]'), v = i.type === 'password'; i.type = v ? 'text' : 'password'; eye.setAttribute('aria-label', v ? 'Ocultar clave' : 'Mostrar clave'); eye.classList.toggle('on', v); };
  window.PANEL = {entrar: () => { S = S || {at: 'demo', rt: 'demo', exp: Date.now() + 36e5, email: 'garcia@valentinoperu.com'}; return entrar(); }, login: () => login(), recargar: () => cargar(true), rpc, toast, dialog, esc, IC, rol: () => ROL, db: DB, token: () => S && S.at, quien: () => ((S && S.email) || '').split('@')[0]};
  if (DEMO && DEMO.manual) return;
  load(); if (S) entrar().catch(() => {}); else login();
})();
