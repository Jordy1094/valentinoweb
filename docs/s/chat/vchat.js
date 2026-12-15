/* Chat de Valentino en la web (diseño A "Conserje"). Habla con Supabase por funciones seguras (chat_*). */
(() => {
  const DB = {url: 'https://efjwljwnhfumqrwaengt.supabase.co', key: 'sb_publishable_wZtCXwsziofXY_lb7_15rQ__eHNMpAH'};
  const rpc = (fn, body) => fetch(DB.url + '/rest/v1/rpc/' + fn, {method: 'POST', headers: {apikey: DB.key, 'Content-Type': 'application/json'}, body: JSON.stringify(body || {})})
    .then(async r => { const j = await r.json().catch(() => null); if (!r.ok) throw new Error((j && (j.message || j.hint)) || 'No se pudo conectar'); return j; });
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], G = window.gsap;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c])).replace(/\n/g, '<br>');
  const IC = {
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13M13 6l6 6-6 6"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
  };
  const KEY = 'valentino_chat';
  const guard = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  const guardar = v => { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch (e) {} };

  /* ---- horario: textos a partir de lo que configura el panel ---- */
  const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'], CORTO = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  const hm = t => { const [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'p. m.' : 'a. m.'; const h12 = h % 12 || 12; return `${h12}:${String(m).padStart(2, '0')} ${ap}`; };
  const lima = () => { const s = new Date().toLocaleString('en-US', {timeZone: 'America/Lima'}); return new Date(s); };
  const isoDow = d => ((d.getDay() + 6) % 7) + 1;
  function textos(E) {
    const H = E.horario || {}, n = lima(), mins = n.getHours() * 60 + n.getMinutes(), toM = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    const hoy = H[isoDow(n)], hasta = E.abierto && hoy ? 'hasta las ' + hm(hoy[1]) : '';
    let abre = '';
    if (!E.abierto) {
      const pausa = E.pausa_hasta && new Date(E.pausa_hasta) > new Date();
      if (pausa && E.encendido) abre = 'a las ' + new Date(E.pausa_hasta).toLocaleTimeString('es-PE', {hour: 'numeric', minute: '2-digit', timeZone: 'America/Lima'});
      else if (E.encendido) for (let k = 0; k < 8; k++) { const d = new Date(n); d.setDate(n.getDate() + k); const h = H[isoDow(d)]; if (!h) continue; if (k === 0 && toM(h[0]) <= mins) continue;
        abre = (k === 0 ? 'hoy' : k === 1 ? 'mañana' : 'el ' + DIAS[isoDow(d) - 1]) + ' a las ' + hm(h[0]); break; }
    }
    const filas = []; for (let i = 1; i <= 7; i++) { const h = H[i], t = h ? `${hm(h[0]).replace(' p. m.', '')} – ${hm(h[1])}` : 'Sin chat'; const last = filas[filas.length - 1];
      if (last && last.t === t) last.b = i; else filas.push({a: i, b: i, t}); }
    return {hasta, abre, tabla: filas.map(f => [f.a === f.b ? CORTO[f.a - 1] : `${CORTO[f.a - 1]} a ${CORTO[f.b - 1].toLowerCase()}`, f.t])};
  }
  const horaDe = iso => new Date(iso).toLocaleTimeString('es-PE', {hour: 'numeric', minute: '2-digit', timeZone: 'America/Lima'});
  const diaDe = iso => { const d = new Date(iso), hoy = new Date(); const f = x => x.toLocaleDateString('es-PE', {timeZone: 'America/Lima'}); if (f(d) === f(hoy)) return 'Hoy'; const ay = new Date(hoy - 864e5); if (f(d) === f(ay)) return 'Ayer'; return d.toLocaleDateString('es-PE', {weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Lima'}); };

  /* ---- estado ---- */
  let E = null, T = {}, S = guard(), abierto = false, ultimo = 0, poll = 0, lastDay = '';
  const root = document.createElement('div'); root.className = 'vc'; root.setAttribute('aria-live', 'polite');

  function launcher() {
    const c = !E.abierto;
    return `<button class="vcLaunch" type="button" aria-label="Abrir chat con el consultorio"><span class="vcSeal"></span><span><b>${c ? 'Déjanos tu mensaje' : 'Escríbenos'}</b><small><span class="vcDot"></span>${c ? (T.abre ? 'Cerrado · abrimos ' + T.abre.replace(/^hoy a las /, '') : 'Cerrado por ahora') : 'En línea' + (T.hasta ? ' <span class="lg">· ' + T.hasta + '</span>' : '')}</small></span></button>`;
  }
  const estadoTxt = () => E.abierto ? 'En línea · respondemos ' + T.hasta : 'Fuera de horario' + (T.abre ? ' · abrimos ' + T.abre : '');
  const head = () => `<div class="vcHead"><span class="vcSeal"></span><div class="vcHT"><b>Consultorio Valentino</b><small><span class="vcDot"></span><span class="vcEst">${estadoTxt()}</span></small></div><button class="vcX" type="button" aria-label="Cerrar chat">${IC.x}</button></div>`;
  const priv = `<p class="vcPriv">${IC.lock}<span>No te pedimos DNI ni celular aquí. Tus mensajes solo los lee el consultorio.</span></p>`;
  const tabla = () => `<dl class="vcHrs">${T.tabla.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}</dl>`;
  const offNote = () => `<div class="vcOff">${IC.moon}<div><b>Ahora estamos fuera de horario</b><span>Déjanos tu mensaje y te respondemos ${T.abre ? T.abre : 'apenas abramos'}. Verás la respuesta aquí mismo${S && S.correo ? ' y también te llegará un aviso a tu correo' : ', y si dejas tu correo también te llega allí'}.</span></div></div>`;

  function vistaHola() {
    if (!E.abierto) return `<div class="vcBody">${offNote()}${tabla()}
      <form class="vcF vcLeave" style="margin-top:6px" novalidate><label>Tu nombre<input name="n" required maxlength="60" autocomplete="given-name" placeholder="Ej. Rosa"></label><label>Tu mensaje<textarea name="m" required maxlength="1000" placeholder="Escribe tu duda…"></textarea></label><label>Correo <small>(opcional, para avisarte cuando respondamos)</small><input name="c" type="email" maxlength="120" autocomplete="email" placeholder="tucorreo@gmail.com"></label>
      <button class="vcGo"><span><b>Dejar mi mensaje</b><small>Te respondemos al abrir</small></span><i>${IC.send}</i></button>${priv}</form></div>`;
    return `<div class="vcBody"><div class="vcHello"><h4>¡Hola! ¿En qué te ayudamos?</h4><p>Escríbenos tus dudas sobre tratamientos, precios o tu cita. Te responde el equipo del consultorio.</p></div>
      <form class="vcF vcName" novalidate><label>¿Cómo te llamas?<input name="n" required maxlength="60" autocomplete="given-name" placeholder="Ej. Rosa"></label><button class="vcGo"><span><b>Empezar a chatear</b><small>Te respondemos en minutos</small></span><i>${IC.send}</i></button>${priv}</form></div>`;
  }
  function vistaChat() {
    return `<div class="vcBody vcLog">${E.abierto ? '' : offNote()}<div class="vcMsg in">¡Hola${S.nombre ? " " + esc(S.nombre) : ""}! 👋 Cuéntanos en qué te ayudamos.</div></div>
      <div class="vcFoot"><form class="vcComp"><textarea rows="1" maxlength="1000" placeholder="Escribe tu mensaje…" aria-label="Mensaje"></textarea><button class="vcSend" aria-label="Enviar">${IC.send}</button></form><p class="vcNote">${IC.lock}Solo el consultorio lee tus mensajes</p></div>`;
  }
  const chips = () => `<div class="vcChips"><button type="button">¿Cuánto cuesta?</button><button type="button">¿Atienden a domicilio?</button><button type="button" data-res>Quiero reservar</button><button type="button">Tengo una cita</button></div>`;

  function pintar() {
    T = textos(E);
    if (!E.abierto && E.modo === 'ocultar' && !S) { root.hidden = true; return; }
    root.hidden = false;
    root.className = 'vc ' + (E.abierto ? 'abierto' : 'cerrado');
    root.innerHTML = launcher() + `<section class="vcWin" role="dialog" aria-label="Chat con el consultorio" hidden>${head()}<div class="vcIn" style="display:contents"></div></section>`;
    $('.vcLaunch', root).onclick = abrir; $('.vcX', root).onclick = cerrar;
    if (abierto) { $('.vcWin', root).hidden = false; $('.vcLaunch', root).style.visibility = 'hidden'; }
    S ? llenar(vistaChat(), true) : llenar(vistaHola());
  }
  function badge(n) { const l = $('.vcLaunch', root); if (!l) return; let b = $('.vcBadge', l); if (!n) { if (b) b.remove(); return; } if (!b) { b = document.createElement('span'); b.className = 'vcBadge'; l.append(b); } b.textContent = n; }
  function err(t) { const b = $('.vcBody', root); if (!b) return; const e = document.createElement('div'); e.className = 'vcErr'; e.textContent = t; b.append(e); b.scrollTop = 1e6; setTimeout(() => e.remove(), 6000); }

  function burbuja(m, anim) {
    const b = $('.vcLog', root); if (!b) return;
    const d = diaDe(m.creado); if (d !== lastDay) { lastDay = d; const s = document.createElement('div'); s.className = 'vcSys'; s.textContent = `${d} · ${horaDe(m.creado)}`; b.append(s); }
    const el = document.createElement('div'); el.className = 'vcMsg ' + (m.de === 'pac' ? 'out' : 'in'); el.innerHTML = `${esc(m.texto)}<time>${horaDe(m.creado)}${m.de === 'pac' ? ' · enviado' : ' · Consultorio'}</time>`;
    const ch = $('.vcChips', b); if (ch) b.insertBefore(el, ch); else b.append(el);
    if (anim && G) G.from(el, {y: 14, opacity: 0, scale: .96, transformOrigin: m.de === 'pac' ? '100% 100%' : '0% 100%', duration: .4, ease: 'back.out(2)'});
    b.scrollTop = 1e6;
  }
  async function cargar(anim) {
    if (!S) return;
    try {
      const r = await rpc('chat_leer', {p_token: S.token, p_desde: ultimo});
      if (!r.existe) { guardar(S = null); pintar(); return; }
      if (r.nombre && S.nombre !== r.nombre) { S.nombre = r.nombre; guardar(S); }
      if (r.estado) { const was = E.abierto; E = r.estado; T = textos(E); if (was !== E.abierto) { const st = $('.vcEst', root); if (st) st.textContent = estadoTxt(); root.className = 'vc ' + (E.abierto ? 'abierto' : 'cerrado'); } }
      if (r.bloqueado) { const f = $('.vcFoot', root); if (f) f.innerHTML = '<p class="vcNote">Esta conversación está cerrada.</p>'; }
      r.mensajes.forEach(m => { burbuja(m, anim); ultimo = Math.max(ultimo, m.id); });
      if (!r.mensajes.length && ultimo === 0 && !$('.vcChips', root) && $('.vcLog', root)) { $('.vcLog', root).insertAdjacentHTML('beforeend', chips()); atarChips(); }
    } catch (e) { /* sin conexión: se reintenta en el siguiente ciclo */ }
  }
  function atarChips() { $$('.vcChips button', root).forEach(b => b.onclick = () => {
    if (b.hasAttribute('data-res')) { const lg = $('.vcLog', root), el = document.createElement('div'); el.className = 'vcMsg in'; el.innerHTML = 'Puedes elegir día y hora aquí mismo y queda confirmado al instante 👇<br><button type="button" class="vcGoR">Ir a reservar</button>'; lg.append(el); lg.scrollTop = 1e6;
      $('.vcGoR', el).onclick = () => { cerrar(); const s = document.getElementById('reservar'); if (s) s.scrollIntoView({behavior: 'smooth'}); }; return; }
    enviar(b.textContent); }); }

  async function enviar(txt) {
    txt = txt.trim(); if (!txt) return; const ch = $('.vcChips', root); if (ch) ch.remove();
    const tmp = {id: 0, de: 'pac', texto: txt, creado: new Date().toISOString()}; burbuja(tmp, true); const el = $$('.vcLog .vcMsg.out', root).pop(); if (el) el.classList.add('env');
    try { const m = await rpc('chat_enviar', {p_token: S.token, p_texto: txt}); if (el) { el.classList.remove('env'); } ultimo = Math.max(ultimo, m.id); }
    catch (e) { if (el) el.remove(); err(e.message); }
  }

  function llenar(html, chat) {
    const In = $('.vcIn', root); In.innerHTML = html; lastDay = ''; ultimo = 0;
    const nf = $('.vcName', In); if (nf) nf.onsubmit = async e => { e.preventDefault(); const n = nf.n.value.trim(); if (!n) { nf.n.focus(); return; }
      const b = $('.vcGo', nf); b.disabled = true;
      try { const r = await rpc('chat_iniciar', {p_nombre: n, p_correo: null}); S = {token: r.token, nombre: r.nombre}; guardar(S); llenar(vistaChat(), true); if (G) G.from($$('.vcBody > *', root), {y: 16, opacity: 0, stagger: .08, duration: .45, ease: 'expo.out'}); }
      catch (x) { b.disabled = false; err(x.message); } };
    const lf = $('.vcLeave', In); if (lf) lf.onsubmit = async e => { e.preventDefault(); const n = lf.n.value.trim(), m = lf.m.value.trim(), c = lf.c.value.trim();
      if (!n) return lf.n.focus(); if (!m) return lf.m.focus(); const b = $('.vcGo', lf); b.disabled = true;
      try { const r = await rpc('chat_iniciar', {p_nombre: n, p_correo: c || null}); S = {token: r.token, nombre: r.nombre, correo: !!c}; guardar(S); await rpc('chat_enviar', {p_token: S.token, p_texto: m});
        In.innerHTML = `<div class="vcBody"><div class="vcDone"><div class="ok">${IC.ok}</div><b>¡Listo, ${esc(n)}!</b><p>Recibimos tu mensaje. Te respondemos ${T.abre || 'apenas abramos'}.<br>${c ? 'También te avisaremos a <b>' + esc(c) + '</b>.' : 'Vuelve a esta página y verás la respuesta aquí.'}</p></div>${tabla()}</div>`;
        if (G) G.from('.vcDone .ok', {scale: 0, rotate: -40, duration: .6, ease: 'back.out(2.4)'}); }
      catch (x) { b.disabled = false; err(x.message); } };
    const cf = $('.vcComp', In); if (cf) { const ta = $('textarea', cf); const go = () => { const v = ta.value; ta.value = ''; ta.style.height = ''; enviar(v); };
      cf.onsubmit = e => { e.preventDefault(); go(); }; ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && innerWidth > 560) { e.preventDefault(); go(); } }; ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(110, ta.scrollHeight) + 'px'; }; }
    if (chat && abierto) cargar(false);
  }

  function ciclo() { clearInterval(poll); poll = setInterval(() => { if (document.hidden) return; if (abierto && S) cargar(true); else revisar(); }, abierto ? 4000 : 45000); }
  async function revisar() {
    try { const e = await rpc('chat_estado'); const cambio = !E || e.abierto !== E.abierto || e.modo !== E.modo; E = e; if (cambio && !abierto) pintar(); } catch (x) {}
    if (S && !abierto) try { badge(await rpc('chat_pendientes', {p_token: S.token})); } catch (x) {}
  }
  function abrir() {
    abierto = true; const w = $('.vcWin', root), l = $('.vcLaunch', root); w.hidden = false; l.style.visibility = 'hidden'; badge(0);
    if (innerWidth <= 560 || innerHeight <= 520) document.body.classList.add('vcOpenM');
    if (G) { G.fromTo(w, {scale: .6, opacity: 0, transformOrigin: '100% 100%', y: 20}, {scale: 1, opacity: 1, y: 0, duration: .55, ease: 'expo.out'}); G.from($$('.vcHead, .vcBody > *, .vcFoot', w), {y: 14, opacity: 0, stagger: .05, duration: .45, ease: 'expo.out', delay: .12}); }
    if (S) cargar(ultimo > 0); ciclo();
    setTimeout(() => { const i = $('.vcWin input, .vcWin textarea', root); if (i && innerWidth > 560) i.focus({preventScroll: true}); }, 400);
  }
  function cerrar() {
    abierto = false; const w = $('.vcWin', root), l = $('.vcLaunch', root); document.body.classList.remove('vcOpenM'); ciclo();
    const fin = () => { w.hidden = true; l.style.visibility = ''; if (G) G.set(w, {clearProps: 'transform,opacity'}); };
    if (!G) return fin(); G.to(w, {scale: .85, opacity: 0, y: 20, duration: .3, ease: 'power2.in', transformOrigin: '100% 100%', onComplete: fin});
  }
  addEventListener('keydown', e => { if (e.key === 'Escape' && abierto) cerrar(); });

  async function iniciar() {
    /* llegó desde el correo "Te respondimos": ?chat=<código secreto de su conversación> */
    let desdeCorreo = false;
    try { const u = new URL(location.href), t = u.searchParams.get('chat');
      if (t && /^[0-9a-f-]{36}$/i.test(t)) { if (!S || S.token !== t) { S = {token: t, nombre: ''}; guardar(S); } desdeCorreo = true; }
      if (t) { u.searchParams.delete('chat'); history.replaceState(null, '', u.pathname + u.search + u.hash); } } catch (e) {}
    try { E = await rpc('chat_estado'); } catch (e) { return; } /* si el chat aún no existe en la base de datos, no se muestra nada */
    if (!E) return; document.body.append(root); pintar(); if (desdeCorreo) setTimeout(abrir, 700);
    if (G) { G.fromTo($('.vcLaunch', root), {y: 30, opacity: 0}, {y: 0, opacity: 1, duration: .7, ease: 'expo.out', delay: .4});
      if (E.abierto) G.to($('.vcLaunch .vcDot', root), {boxShadow: '0 0 0 8px rgba(34,197,94,0)', duration: 1.4, repeat: -1, ease: 'power1.out', startAt: {boxShadow: '0 0 0 0 rgba(34,197,94,.55)'}}); }
    if (S) try { badge(await rpc('chat_pendientes', {p_token: S.token})); } catch (e) {}
    ciclo();
  }
  window.VCHAT = {abrir: () => { if (!abierto && root.isConnected) abrir(); }};
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', iniciar) : iniciar();
})();
