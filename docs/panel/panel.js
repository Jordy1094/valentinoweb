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
  async function auth(grant, body) {
    const r = await fetch(`${DB.url}/auth/v1/token?grant_type=${grant}`, {method: 'POST', headers: {apikey: DB.key, 'Content-Type': 'application/json'}, body: JSON.stringify(body)});
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(/invalid/i.test(j.error_description || j.msg || j.error || '') ? 'Correo o clave incorrectos.' : (j.error_description || j.msg || 'No se pudo entrar. Inténtalo otra vez.'));
    return {at: j.access_token, rt: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000, email: j.user && j.user.email};
  }
  async function refresh() { if (!S || !S.rt) throw new Error('sin sesión'); const n = await auth('refresh_token', {refresh_token: S.rt}); n.email = n.email || S.email; save(n); }
  async function rpc(fn, args, again) {
    if (S && S.exp - Date.now() < 60e3) { try { await refresh(); } catch { return out(); } }
    const r = await fetch(`${DB.url}/rest/v1/rpc/${fn}`, {method: 'POST', headers: {apikey: DB.key, Authorization: 'Bearer ' + (S && S.at), 'Content-Type': 'application/json'}, body: JSON.stringify(args || {})});
    if (r.status === 401 && !again) { try { await refresh(); } catch { return out(); } return rpc(fn, args, true); }
    const j = await r.json().catch(() => null);
    if (!r.ok) { const m = (j && (j.message || j.hint)) || 'Algo falló. Revisa tu internet.'; if (/permiso para el panel/.test(m)) { out(m); } throw new Error(m); }
    return j;
  }
  function out(msg) { save(null); stopAuto(); login(msg || 'Tu sesión terminó. Vuelve a entrar.'); throw new Error('sesión'); }
  async function salir() { try { await fetch(`${DB.url}/auth/v1/logout`, {method: 'POST', headers: {apikey: DB.key, Authorization: 'Bearer ' + S.at}}); } catch { /* nada */ } save(null); stopAuto(); login(); }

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
  let DIA = hoyISO(), C = [], P = [], SEL = null, FIL = 'todas', ROL = '';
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

  /* ---------- ficha ---------- */
  const acts = c => {
    const b = (a, txt, cls, ic) => `<button class="gB ${cls || ''}" data-a="${a}">${ic ? IC[ic] : ''}${txt}</button>`;
    let main = '';
    if (c.st === 'pen') main = b('aprobar', 'Aprobar visita', 'pri', 'chk') + b('rechazar', 'Rechazar', 'no', 'x');
    else if (c.st === 'esp') main = b('llego', c.dom ? 'Ya llegamos' : 'Llegó', 'pri', 'in') + b('atendido', 'Atendido', '', 'chk');
    else if (c.st === 'lle') main = b('atendido', 'Marcar atendido', 'pri', 'chk');
    const sec = ['esp', 'lle', 'pen'].includes(c.st) ? `<div class="gSec">${c.st === 'esp' ? `<button data-a="no_vino">${IC.gh}No vino</button>` : ''}${c.st !== 'pen' ? `<button data-a="cancelar">${IC.x}Cancelar cita</button>` : ''}<button class="rep" data-a="rep">${IC.fl}Reportar fraude</button></div>`
      : `<div class="gSec"><button class="rep" data-a="rep">${IC.fl}Reportar fraude</button></div>`;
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

  /* ---------- cabecera ---------- */
  const stats = () => { const n = k => C.filter(c => c.st === k).length; return {esp: n('esp'), lle: n('lle'), ate: n('ate'), pen: P.length}; };
  const head = () => { const s = stats(), es = DIA === hoyISO(), t = largo(DIA);
    return `<div class="gHead"><div><div class="gEy">Agenda del consultorio</div><h1><button class="gNav" data-day="-1" aria-label="Día anterior">${IC.ar}</button><span>${es ? `<i>Hoy,</i> ${t.replace(/^[^ ]+ /, '')}` : `<i>${t.split(' ')[0].replace(',', '')},</i> ${t.replace(/^[^ ]+ /, '')}`}</span><button class="gNav r" data-day="1" aria-label="Día siguiente">${IC.ar}</button>${es ? '' : '<button class="gHoy" data-day="0">Ir a hoy</button>'}</h1></div>
    <div class="gKpi"><div><b>${s.esp}</b><span>por llegar</span></div><div class="y"><b>${s.lle}</b><span>en consultorio</span></div><div class="g"><b>${s.ate}</b><span>atendidos</span></div><div class="bl"><b>${s.pen}</b><span>domicilios por aprobar</span></div><button class="scanBtn" data-scan>${SCAN}Escanear QR</button></div></div>`; };

  /* ---------- vista Lista y ficha ---------- */
  const FL = [['todas', 'Todas'], ['esp', 'Por llegar'], ['lle', 'En consultorio'], ['ate', 'Atendidos'], ['pen', 'Domicilios']];
  const lista = () => FIL === 'pen' ? P : FIL === 'todas' ? C : C.filter(c => c.st === FIL);
  function vista() {
    const list = lista();
    const cnt = k => k === 'todas' ? C.length : k === 'pen' ? P.length : C.filter(c => c.st === k).length;
    if (!list.find(c => c.id === SEL)) SEL = (list.find(c => ['lle', 'esp', 'pen'].includes(c.st)) || list[0] || {}).id;
    const sel = find(SEL);
    const vacio = FIL === 'pen' ? 'No hay domicilios por aprobar.' : FIL === 'todas' ? 'No hay citas este día.' : 'Nada en esta lista.';
    return head() + `<div class="g2Fil" role="tablist">${FL.map(([k, l]) => `<button role="tab" data-f="${k}" aria-selected="${FIL === k}">${l}<span>${cnt(k)}</span></button>`).join('')}<i class="g2Pill"></i></div>
      <div class="g2"><div class="g2List">${list.map(c => `<button class="g2Row s-${c.st}${c.id === SEL ? ' on' : ''}" data-c="${c.id}" data-sel><span class="g2T"><b>${c.dia === DIA ? hs(c.t) : corto(c.dia)}</b><small>${c.dia === DIA ? hm(c.t).slice(-5) : hm(c.t)}</small></span>
        <span class="g2Av g-${c.g}">${ini(c.n)}</span><span class="g2N"><b>${esc(c.n)}</b><small>${esc(c.s)}${c.dom && c.dir ? ' · ' + esc(c.dir.split(',').slice(-1)[0].trim()) : ''}</small></span>${tag(c)}</button>`).join('') || `<p class="gEmpty">${vacio}</p>`}</div>
      <div class="g2Det">${sel ? ficha(sel) : '<p class="gEmpty">Elige una cita de la lista para ver su ficha.</p>'}</div></div>
      <p class="gUpd">Se actualiza solo cada minuto · <button data-reload>Actualizar ahora</button></p>`;
  }
  function render(anim) {
    const app = $('#app'); app.className = 'v2'; app.innerHTML = vista(); pill(false);
    if (anim && G) { G.from($$('.gKpi > div, .gKpi > button', app), {opacity: 0, y: 12, stagger: .05, duration: .6, ease: 'expo.out'}); G.from('.g2Row', {opacity: 0, y: 14, stagger: .04, duration: .55, ease: 'expo.out'}); G.from('.g2Det .gF', {opacity: 0, x: 24, duration: .7, ease: 'expo.out', delay: .1}); }
  }
  function pill(anim) { const on = $('.g2Fil [aria-selected=true]'), p = $('.g2Pill'); if (!on || !p || !G) return; const r = on.getBoundingClientRect(), pr = on.parentNode.getBoundingClientRect();
    (anim ? G.to : G.set)(p, {x: r.left - pr.left + on.parentNode.scrollLeft, width: r.width, duration: .5, ease: 'expo.out'}); }

  async function cargar(anim) {
    const d = await rpc('panel_dia', {p_fecha: DIA});
    C = (d.citas || []).map(conv); P = (d.pendientes || []).map(conv);
    const dr = $('.gDr'); if (dr) { const c = find(dr.dataset.c); if (c) $('.gF', dr).outerHTML = ficha(c); }
    render(anim);
  }
  let auto = 0; const startAuto = () => { stopAuto(); auto = setInterval(() => { if (!document.hidden && !$('.gDlg') && !$('.scan')) cargar(false).catch(() => {}); }, 60e3); };
  function stopAuto() { clearInterval(auto); }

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
    const t = e.target; if (!$('#app') || $('#app').hidden) return;
    if (t.closest('[data-scan]')) return scanner();
    if (t.closest('[data-salir]')) return salir();
    if (t.closest('[data-reload]')) return cargar(false).then(() => toast('Agenda actualizada')).catch(er => er.message !== 'sesión' && toast(er.message, 'bad'));
    const dy = t.closest('[data-day]'); if (dy) { const n = +dy.dataset.day; DIA = n ? addDays(DIA, n) : hoyISO(); SEL = null; return cargar(true).catch(er => er.message !== 'sesión' && toast(er.message, 'bad')); }
    const a = t.closest('[data-a]'); if (a && !a.closest('.scan')) { const host = a.closest('[data-c]'); if (host) act(host.dataset.c, a.dataset.a, a); return; }
    const s = t.closest('[data-sel]'); if (s) { SEL = s.dataset.c; if (innerWidth < 860) return drawer(SEL); $$('.g2Row').forEach(r => r.classList.toggle('on', r === s)); const det = $('.g2Det'), c = find(SEL);
      if (!G) { det.innerHTML = ficha(c); return; }
      G.to(det, {opacity: 0, x: 16, duration: .18, onComplete: () => { det.innerHTML = ficha(c); G.fromTo(det, {opacity: 0, x: -16}, {opacity: 1, x: 0, duration: .5, ease: 'expo.out'}); }}); return; }
    const f = t.closest('[data-f]'); if (f) { FIL = f.dataset.f; $$('.g2Fil button').forEach(b => b.setAttribute('aria-selected', b === f)); pill(true); render(false); return; }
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
      .catch(() => { msg.innerHTML = 'No se pudo abrir la cámara.<br>Usa <b>Tomar foto del QR</b> o escribe el código.'; });
    else msg.innerHTML = 'Este navegador no deja usar la cámara aquí.<br>Usa <b>Tomar foto del QR</b>.';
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
    closeDr(true); $('#app').hidden = true; $('#app').innerHTML = ''; $('.who').hidden = true;
    const L = $('#login'); L.hidden = false; $('.lErr', L).textContent = msg || ''; $('.lErr', L).hidden = !msg; $('button', L).disabled = false;
    if (G) G.from($$('.lCard > *', L), {opacity: 0, y: 14, stagger: .05, duration: .6, ease: 'expo.out'});
  }
  async function entrar() {
    $('#login').hidden = true; const app = $('#app'); app.hidden = false; app.innerHTML = '<p class="gEmpty">Cargando la agenda…</p>';
    ROL = await rpc('panel_yo');
    $('.who').hidden = false; $('#quien').textContent = (S.email || '').split('@')[0] + (ROL ? ' · ' + ROL : '');
    DIA = hoyISO(); await cargar(true); startAuto();
  }
  $('#login form').onsubmit = async e => {
    e.preventDefault(); const f = e.target, b = $('button', f), er = $('.lErr', f); b.disabled = true; er.hidden = true;
    try { const s = await auth('password', {email: f.correo.value.trim(), password: f.clave.value}); save(s, f.guardar.checked); f.clave.value = ''; await entrar(); }
    catch (x) { if (x.message !== 'sesión') { er.textContent = x.message; er.hidden = false; } b.disabled = false; }
  };
  load(); if (S) entrar().catch(() => {}); else login();
})();
