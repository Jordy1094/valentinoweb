/* Valentino · Panel: pestaña "Chat" (bandeja, responder, bloquear, horario del chat) */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], G = window.gsap;
  const P = () => window.PANEL, esc = s => P().esc(s), TZ = 'America/Lima';
  const DIAS = [['1', 'Lun'], ['2', 'Mar'], ['3', 'Mié'], ['4', 'Jue'], ['5', 'Vie'], ['6', 'Sáb'], ['7', 'Dom']];
  const CONSULTORIO = {1: ['17:00', '21:00'], 2: ['17:00', '21:00'], 3: ['17:00', '21:00'], 4: ['17:00', '21:00'], 5: ['17:00', '21:00'], 6: ['17:00', '20:00'], 7: ['17:00', '20:00']};
  const SEND = '<svg viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6"/></svg>';
  const BACK = '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>';
  const OK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  let on = false, tab = 'agenda', sub = 'msj', H = [], SEL = null, CONV = null, ULT = 0, CFG = null, FIL = 'todos', movil = false, dirty = false;
  let tList = 0, tConv = 0;

  /* ---------- fechas ---------- */
  const hora = iso => new Date(iso).toLocaleTimeString('es-PE', {timeZone: TZ, hour: 'numeric', minute: '2-digit'});
  const dLima = iso => new Date(iso).toLocaleDateString('en-CA', {timeZone: TZ});
  const hoy = () => dLima(new Date().toISOString());
  const ayer = () => { const d = new Date(hoy() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };
  const cuando = iso => { const d = dLima(iso); if (d === hoy()) return hora(iso); if (d === ayer()) return 'Ayer';
    const dias = (new Date(hoy()) - new Date(d)) / 864e5; return new Date(iso).toLocaleDateString('es-PE', dias < 7 ? {timeZone: TZ, weekday: 'short'} : {timeZone: TZ, day: 'numeric', month: 'short'}).replace('.', '').replace(/^./, c => c.toUpperCase()); };
  const diaLargo = iso => { const d = dLima(iso); return d === hoy() ? 'Hoy' : d === ayer() ? 'Ayer' : new Date(iso).toLocaleDateString('es-PE', {timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long'}).replace(/^./, c => c.toUpperCase()); };
  const hace = iso => { const m = Math.round((Date.now() - new Date(iso)) / 6e4); return m < 1 ? 'hace un momento' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : 'el ' + diaLargo(iso).toLowerCase(); };
  const h12 = t => { if (!t) return ''; let [h, m] = t.split(':').map(Number); const ap = h >= 12 ? 'p. m.' : 'a. m.'; h = h % 12 || 12; return `${h}:${String(m).padStart(2, '0')} ${ap}`; };
  const ini = n => { const w = String(n || '?').trim().split(/\s+/); return esc(((w[0] || '')[0] || '?') + ((w[1] || '')[0] || '')).toUpperCase(); };

  /* ---------- pestañas de arriba ---------- */
  function tabs() {
    if ($('.pTabs')) return;
    const n = document.createElement('nav'); n.className = 'pTabs'; n.setAttribute('aria-label', 'Secciones del panel');
    n.innerHTML = '<button data-tab="agenda" aria-current="page">Agenda</button><button data-tab="chat">Chat<i hidden></i></button>';
    $('.pTop .brand').after(n);
    const s = document.createElement('section'); s.id = 'chat'; s.hidden = true; $('#app').after(s);
  }
  function ir(t) {
    tab = t; $$('.pTabs [data-tab]').forEach(b => b.setAttribute('aria-current', b.dataset.tab === t ? 'page' : 'false'));
    $('#app').hidden = t !== 'agenda'; $('#chat').hidden = t !== 'chat';
    if (t === 'chat') { pintar(true); cargarLista().then(() => { if (!SEL && !movil && H.length) return abrir(H[0].id); }).catch(fallo); if (!CFG) cargarCfg().catch(fallo); }
    else { SEL = movil ? null : SEL; clearInterval(tConv); }
    scrollTo({top: 0});
  }
  const fallo = e => { if (e && e.message !== 'sesión') P().toast(e.message, 'bad'); };

  /* ---------- armar la pantalla ---------- */
  function pintar(anim) {
    movil = innerWidth <= 820;
    const c = $('#chat'); c.className = `pcW sub-${sub}${movil && SEL ? ' conv' : ''}`;
    c.innerHTML = `<div class="pcSeg" role="tablist"><button data-sub="msj" aria-pressed="${sub === 'msj'}">Mensajes${badgeN() ? `<i>${badgeN()}</i>` : ''}</button><button data-sub="hor" aria-pressed="${sub === 'hor'}">Horario del chat</button></div>
      <section class="pcInbox" data-v="msj">${bandeja()}</section>
      <section class="pcConv" data-v="msj">${conversa()}</section>
      <aside class="pcSide" data-v="hor"><section class="pcCard pcHor">${horario()}</section></aside>`;
    bindConv(); bindHor();
    const ms = $('.pcMsgs'); if (ms) ms.scrollTop = ms.scrollHeight;
    if (anim && G) G.from($$('.pcInbox, .pcConv, .pcCard', c).filter(e => e.offsetParent), {opacity: 0, y: 14, stagger: .06, duration: .6, ease: 'expo.out'});
  }

  /* ---------- bandeja ---------- */
  const lista = () => FIL === 'sin' ? H.filter(h => h.sin_leer > 0 || (h.ult && h.ult.de === 'pac' && !h.bloqueado)) : FIL === 'fuera' ? H.filter(h => h.fuera_horario) : H;
  const badgeN = () => H.reduce((a, h) => a + (h.bloqueado ? 0 : h.sin_leer || 0), 0);
  const estado = () => !CFG ? '' : `<button class="pcLive${CFG.abierto ? '' : ' off'}" data-sub="hor"><span class="dot"></span>${CFG.abierto ? 'Chat abierto' : 'Chat cerrado'}</button>`;
  function bandeja() {
    const n = k => k === 'sin' ? H.filter(h => h.sin_leer > 0 || (h.ult && h.ult.de === 'pac' && !h.bloqueado)).length : H.filter(h => h.fuera_horario).length;
    const L = lista();
    return `<div class="pcH"><h2>Mensajes</h2>${estado()}</div>
      <div class="pcFil">${[['todos', 'Todos'], ['sin', 'Sin responder'], ['fuera', 'Dejados fuera de horario']].map(([k, l]) => `<button data-fil="${k}" aria-pressed="${FIL === k}">${l}${k !== 'todos' && n(k) ? `<i>${n(k)}</i>` : ''}</button>`).join('')}</div>
      <ul class="pcList">${L.map(h => `<li><button class="pcRow${h.id === SEL ? ' on' : ''}${h.sin_leer ? ' nu' : ''}${h.bloqueado ? ' blq' : ''}" data-hilo="${h.id}">
        <span class="pcAv">${ini(h.nombre)}</span><span class="pcRt"><b>${esc(h.nombre)}</b><span>${h.ult ? (h.ult.de === 'cons' ? 'Tú: ' : '') + esc(h.ult.texto) : 'Sin mensajes'}</span></span><time>${cuando(h.ultimo)}</time>
        ${h.sin_leer ? `<i>${h.sin_leer}</i>` : ''}${h.bloqueado ? '<em class="b">Bloqueado</em>' : h.fuera_horario ? '<em>Fuera de horario</em>' : ''}</button></li>`).join('')}</ul>
      ${L.length ? '' : `<div class="pcEmpty"><b>${H.length ? 'Nada en esta lista' : 'Aún no hay mensajes'}</b><span>${H.length ? 'Prueba con "Todos".' : 'Cuando un paciente escriba desde la web, aparecerá aquí.'}</span></div>`}`;
  }

  /* ---------- conversación ---------- */
  function burbujas(ms, desdeDia) {
    let dia = desdeDia, html = '';
    ms.forEach(m => { const d = dLima(m.creado); if (d !== dia) { dia = d; html += `<div class="pcSys">${diaLargo(m.creado)}</div>`; }
      html += `<div class="pcB ${m.de === 'pac' ? 'in' : 'out'}" data-id="${m.id}">${esc(m.texto).replace(/\n/g, '<br>')}<time>${hora(m.creado)}${m.de === 'cons' ? ' · Consultorio Valentino' : m.fuera ? ' · fuera de horario' : ''}</time></div>`; });
    return {html, dia};
  }
  let ULTDIA = '';
  function conversa() {
    if (!SEL || !CONV) return `<div class="pcEmpty big"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 12a6 6 0 016-6h20a6 6 0 016 6v14a6 6 0 01-6 6H20l-8 7v-7h0a6 6 0 01-4-6z"/></svg><b>${H.length ? 'Elige una conversación' : 'Aquí verás cada conversación'}</b><span>Tus respuestas salen firmadas como <b>Consultorio Valentino</b>, nunca con tu nombre.</span></div>`;
    const h = CONV, b = burbujas(h.mensajes || [], ''); ULTDIA = b.dia;
    const rq = (CFG && CFG.respuestas) || [];
    return `<div class="pcCH"><button class="pcBack" data-back aria-label="Volver a los mensajes">${BACK}</button><span class="pcAv">${ini(h.nombre)}</span><div><b>${esc(h.nombre)}</b><small><span class="pcVia">Escribió desde la web · </span>${hace(h.creado)} · ${h.correo ? 'dejó su correo' : 'sin correo'}</small></div>${h.bloqueado ? '' : '<button class="pcMore" data-blq title="Bloquear o reportar" aria-label="Bloquear o reportar">⋯</button>'}</div>
      <div class="pcMsgs">${b.html}</div>
      ${h.bloqueado ? `<div class="pcBlq"><b>Conversación bloqueada</b><span>Esta persona ya no puede escribir. Quedó guardada como evidencia.</span></div>` : `
      <div class="pcQuick"><span>Respuestas rápidas <button data-editrq>Editar</button></span><div class="pcRqs">${rq.map((t, i) => `<button data-rq="${i}">${esc(t)}</button>`).join('')}</div></div>
      <form class="pcComp"><textarea rows="1" maxlength="1000" placeholder="Responder a ${esc(h.nombre.split(' ')[0])}…" aria-label="Tu respuesta"></textarea><button class="pcSend" aria-label="Enviar respuesta">${SEND}</button></form>
      <p class="pcSign">${h.correo ? 'Le avisaremos por correo que le respondiste. ' : 'No dejó correo: verá tu respuesta cuando vuelva a abrir el chat. '}Sale firmada como <b>Consultorio Valentino</b>.</p>`}`;
  }
  function bindConv() {
    const f = $('.pcComp'); if (!f) return; const ta = $('textarea', f);
    const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; };
    ta.oninput = grow;
    ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !movil) { e.preventDefault(); f.requestSubmit(); } };
    f.onsubmit = async e => { e.preventDefault(); const t = ta.value.trim(); if (!t) return; const b = $('button', f); b.disabled = true;
      try { const m = await P().rpc('panel_chat_responder', {p_hilo: SEL, p_texto: t}); ta.value = ''; grow(); agregar([m]); const h = H.find(x => x.id === SEL); if (h) { h.ult = {de: 'cons', texto: t}; h.ultimo = m.creado; h.sin_leer = 0; } refrescarBandeja(); }
      catch (er) { fallo(er); } b.disabled = false; ta.focus(); };
  }
  function agregar(ms) {
    ms = ms.filter(m => m.id > ULT); if (!ms.length) return; ULT = Math.max(ULT, ...ms.map(m => m.id)); CONV.mensajes = (CONV.mensajes || []).concat(ms);
    const box = $('.pcMsgs'); if (!box) return; const b = burbujas(ms, ULTDIA); ULTDIA = b.dia;
    const pegado = box.scrollHeight - box.scrollTop - box.clientHeight < 80; box.insertAdjacentHTML('beforeend', b.html);
    const nuevos = $$('.pcB', box).slice(-ms.length); if (G) G.from(nuevos, {y: 14, opacity: 0, duration: .35, stagger: .05, ease: 'back.out(2)'});
    if (pegado || ms.some(m => m.de === 'cons')) box.scrollTop = box.scrollHeight;
    const h = H.find(x => x.id === SEL); if (h) { const u = ms[ms.length - 1]; h.sin_leer = 0; h.ult = {de: u.de, texto: u.texto}; h.ultimo = u.creado; refrescarBandeja(); }
  }
  async function abrir(id) {
    SEL = id; ULT = 0; CONV = null; clearInterval(tConv);
    const h = H.find(x => x.id === id); if (h) h.sin_leer = 0;
    CONV = await P().rpc('panel_chat_mensajes', {p_hilo: id, p_desde: 0}); ULT = Math.max(0, ...(CONV.mensajes || []).map(m => m.id));
    const c = $('#chat'); c.classList.toggle('conv', movil);
    $('.pcConv').innerHTML = conversa(); bindConv(); refrescarBandeja(); marcar();
    const ms = $('.pcMsgs'); if (ms) ms.scrollTop = ms.scrollHeight;
    if (G) G.from('.pcConv > *', {opacity: 0, x: movil ? 30 : 0, y: movil ? 0 : 10, duration: .45, stagger: .03, ease: 'expo.out'});
    if (!movil && $('.pcComp textarea')) $('.pcComp textarea').focus({preventScroll: true});
    tConv = setInterval(async () => { if (document.hidden || tab !== 'chat' || !SEL || (movil && !$('#chat.conv'))) return;
      try { const r = await P().rpc('panel_chat_mensajes', {p_hilo: SEL, p_desde: ULT}); if (r.id !== SEL) return; agregar(r.mensajes || []); } catch (e) { /* reintenta */ } }, 4000);
  }

  /* ---------- horario del chat ---------- */
  function horario() {
    if (!CFG) return '<p class="pcEmptyS">Cargando el horario…</p>';
    const pausa = CFG.pausa_hasta && new Date(CFG.pausa_hasta) > new Date();
    const hr = CFG.horario || {};
    return `<div class="pcH"><h2>Horario del chat</h2>${estado()}</div>
      <p class="pcTxt">Dentro de este horario los pacientes ven "En línea" y pueden chatear. Fuera de él pueden dejarte su mensaje.</p>
      <div class="pcSw"><div><b>Chat encendido</b><small>${CFG.encendido ? 'Sigue el horario de abajo' : 'Apagado: nadie puede chatear ahora'}</small></div><button class="sw" role="switch" aria-checked="${CFG.encendido}" aria-label="Encender o apagar el chat" data-enc><i></i></button></div>
      ${CFG.encendido ? (pausa ? `<div class="pcPause on"><span>En pausa hasta las <b>${hora(CFG.pausa_hasta)}</b></span><button data-pausa="0">Quitar pausa</button></div>`
        : `<div class="pcPause"><span>¿Necesitas un rato? Pausar:</span><button data-pausa="30">30 min</button><button data-pausa="60">1 hora</button><button data-pausa="manana">Hasta mañana</button></div>`) : ''}
      <div class="pcDays">${DIAS.map(([k, l]) => { const v = hr[k]; return `<div class="${v ? '' : 'no'}" data-dia="${k}"><b>${l}</b>${v ? `<input type="time" value="${v[0]}" step="900" aria-label="${l}: abre"><span>a</span><input type="time" value="${v[1]}" step="900" aria-label="${l}: cierra">` : '<em>Sin chat este día</em>'}<button class="sw swS" role="switch" aria-checked="${!!v}" aria-label="Chat el ${l}" data-dsw><i></i></button></div>`; }).join('')}</div>
      <button class="pcLink" data-copiar>Copiar el horario del consultorio</button>
      <label class="pcOffSel">Cuando el chat esté cerrado
        <select data-modo><option value="mensaje"${CFG.fuera_modo === 'mensaje' ? ' selected' : ''}>Mostrar "Déjanos tu mensaje" (recomendado)</option><option value="ocultar"${CFG.fuera_modo === 'ocultar' ? ' selected' : ''}>Ocultar el chat de la web</option></select></label>
      <p class="pcErr" hidden></p>
      <button class="gB pri dB pcSave" data-guardar${dirty ? '' : ' disabled'}><span class="gI">${OK}</span><span class="gT"><b>${dirty ? 'Guardar horario' : 'Horario guardado'}</b><small>${dirty ? 'Se aplica en la web al instante' : 'Cambia algo arriba para guardar'}</small></span></button>`;
  }
  const leerHorario = () => { const o = {}; $$('.pcDays [data-dia]').forEach(r => { const i = $$('input', r); o[r.dataset.dia] = i.length ? [i[0].value || '17:00', i[1].value || '21:00'] : null; }); return o; };
  function sucio() { dirty = true; const b = $('[data-guardar]'); if (!b) return; b.disabled = false; $('b', b).textContent = 'Guardar horario'; $('small', b).textContent = 'Se aplica en la web al instante'; const e = $('.pcErr'); if (e) e.hidden = true; }
  function bindHor() {
    $$('.pcDays input').forEach(i => i.oninput = sucio);
    const m = $('[data-modo]'); if (m) m.onchange = sucio;
  }
  function repHor(leer = true) { const s = $('.pcHor'); if (!s) return; const hr = dirty && leer ? leerHorario() : null, modo = dirty && $('[data-modo]') ? $('[data-modo]').value : null;
    if (hr) CFG = {...CFG, horario: hr, fuera_modo: modo}; s.innerHTML = horario(); bindHor(); const l = $('.pcInbox .pcLive'); if (l) l.outerHTML = estado(); }
  async function guardar(p, msg) {
    const r = await P().rpc('panel_chat_guardar', {p}); const keep = dirty && !p.horario ? {horario: leerHorario(), fuera_modo: $('[data-modo]').value} : null;
    CFG = r; if (keep) Object.assign(CFG, keep); else dirty = false; repHor(); if (msg) P().toast(msg);
  }
  async function cargarCfg() { const a = JSON.stringify((CFG || {}).respuestas); CFG = await P().rpc('panel_chat_config'); dirty = false; repHor(); const q = $('.pcConv'); if (q && CONV && !CONV.bloqueado && a !== JSON.stringify(CFG.respuestas) && !$('.pcComp textarea').value) { q.innerHTML = conversa(); bindConv(); const ms = $('.pcMsgs'); if (ms) ms.scrollTop = ms.scrollHeight; } }
  const minHastaManana = () => { const now = new Date(), d = new Date(hoy() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); const t = new Date(d.toISOString().slice(0, 10) + 'T06:00:00-05:00'); return Math.max(30, Math.round((t - now) / 6e4)); };

  /* ---------- datos ---------- */
  async function cargarLista() { H = await P().rpc('panel_chat_hilos') || []; const h = viendo() && H.find(x => x.id === SEL); if (h) h.sin_leer = 0; refrescarBandeja(); }
  const viendo = () => tab === 'chat' && SEL && !document.hidden && (!movil || !!$('#chat.conv'));
  function refrescarBandeja() { const b = $('.pcInbox'); if (!b || tab !== 'chat') return marcar(); const y = ($('.pcList') || {}).scrollTop || 0; b.innerHTML = bandeja(); const l = $('.pcList'); if (l) l.scrollTop = y; marcar(); }
  let antes = -1;
  function marcar() {
    const n = badgeN(), i = $('.pTabs [data-tab=chat] i'); if (i) { i.textContent = n; i.hidden = !n; }
    const s = $('.pcSeg [data-sub=msj]'); if (s) { let x = $('i', s); if (n && !x) { x = document.createElement('i'); s.append(x); } if (x) { x.textContent = n; x.hidden = !n; } }
    document.title = (n ? `(${n}) ` : '') + 'Valentino · Panel del consultorio';
    if (antes >= 0 && n > antes && tab !== 'chat') P().toast(`Nuevo mensaje en el chat${n > 1 ? ` · ${n} sin leer` : ''}`);
    if (antes >= 0 && n > antes && i && G) G.fromTo(i, {scale: 1.6}, {scale: 1, duration: .6, ease: 'elastic.out(1,.4)'});
    antes = n;
  }

  /* ---------- clics ---------- */
  document.addEventListener('click', async e => {
    const t = e.target; if (!on) return;
    const tb = t.closest('[data-tab]'); if (tb) return ir(tb.dataset.tab);
    if (!t.closest('#chat')) return;
    const sb = t.closest('[data-sub]'); if (sb) { sub = sb.dataset.sub; if (movil && sub === 'msj') { SEL = null; clearInterval(tConv); } return pintar(true); }
    const fl = t.closest('[data-fil]'); if (fl) { FIL = fl.dataset.fil; return refrescarBandeja(); }
    const hl = t.closest('[data-hilo]'); if (hl) { $$('.pcRow').forEach(r => r.classList.toggle('on', r === hl)); return abrir(hl.dataset.hilo).catch(fallo); }
    if (t.closest('[data-back]')) { SEL = null; CONV = null; clearInterval(tConv); $('#chat').classList.remove('conv'); refrescarBandeja(); scrollTo({top: 0}); return; }
    const rq = t.closest('[data-rq]'); if (rq) { const ta = $('.pcComp textarea'); ta.value = CFG.respuestas[+rq.dataset.rq]; ta.dispatchEvent(new Event('input')); ta.focus(); return; }
    if (t.closest('[data-editrq]')) return editarRq();
    if (t.closest('[data-blq]')) return bloquear();
    if (t.closest('[data-enc]')) { const v = !CFG.encendido; try { await guardar({encendido: v}, v ? 'Chat encendido' : 'Chat apagado: nadie puede chatear ahora'); } catch (er) { fallo(er); } return; }
    const pz = t.closest('[data-pausa]'); if (pz) { const v = pz.dataset.pausa === 'manana' ? minHastaManana() : +pz.dataset.pausa; try { await guardar({pausa_min: v}, v ? 'Chat en pausa' : 'Pausa quitada'); } catch (er) { fallo(er); } return; }
    const ds = t.closest('[data-dsw]'); if (ds) { const r = ds.closest('[data-dia]'), hr = leerHorario(); hr[r.dataset.dia] = hr[r.dataset.dia] ? null : (CONSULTORIO[r.dataset.dia]); CFG = {...CFG, horario: hr, fuera_modo: $('[data-modo]').value}; dirty = true; repHor(false); return; }
    if (t.closest('[data-copiar]')) { CFG = {...CFG, horario: {...CONSULTORIO}, fuera_modo: $('[data-modo]').value}; dirty = true; repHor(false); P().toast('Copiado. Toca "Guardar horario" para aplicarlo'); return; }
    const gd = t.closest('[data-guardar]'); if (gd) { gd.disabled = true; try { await guardar({horario: leerHorario(), fuera_modo: $('[data-modo]').value}, 'Horario del chat guardado'); } catch (er) { gd.disabled = false; const x = $('.pcErr'); x.textContent = er.message; x.hidden = false; } }
  });

  function editarRq() {
    const rq = (CFG && CFG.respuestas) || [];
    P().dialog(`<h3>Respuestas rápidas</h3><p>Escribe una por línea (máximo 6). Aparecen como botones para responder con un toque.</p><textarea class="pcRqT" rows="6" maxlength="1500">${esc(rq.join('\n'))}</textarea><div class="gActs"><button class="gB pri" data-ok>Guardar</button><button class="gB" data-no>Volver</button></div>`,
      async m => { const v = $('textarea', m).value.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 6).map(s => s.slice(0, 240)); await guardar({respuestas: v}, 'Respuestas rápidas guardadas'); const q = $('.pcConv'); if (q && CONV) { q.innerHTML = conversa(); bindConv(); const ms = $('.pcMsgs'); if (ms) ms.scrollTop = ms.scrollHeight; } });
  }
  function bloquear() {
    const h = CONV; if (!h) return; const IC = P().IC;
    P().dialog(`<h3 class="r">${IC.fl}Bloquear esta conversación</h3><p><b>${esc(h.nombre)}</b> ya no podrá escribir por el chat. La conversación queda guardada como evidencia en los reportes.</p>
      <div class="gOpt">${['Amenaza o intento de extorsión', 'Insultos o acoso', 'Mensajes basura (spam)', 'Otro motivo'].map((t, i) => `<label><input type="radio" name="mot" value="${t}" ${i ? '' : 'checked'}><span>${t}</span></label>`).join('')}</div>
      <div class="gActs"><button class="gB no" data-ok>${IC.fl}Bloquear</button><button class="gB" data-no>Volver</button></div>`,
      async m => { await P().rpc('panel_chat_bloquear', {p_hilo: h.id, p_motivo: $('input[name=mot]:checked', m).value}); CONV.bloqueado = true; const x = H.find(y => y.id === h.id); if (x) { x.bloqueado = true; x.sin_leer = 0; }
        $('.pcConv').innerHTML = conversa(); refrescarBandeja(); P().toast('Conversación bloqueada', 'bad'); });
  }

  addEventListener('resize', () => { const m = innerWidth <= 820; if (m !== movil && tab === 'chat') { movil = m; pintar(false); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && on) cargarLista().catch(() => {}); });

  window.PCHAT = {
    start() { if (on) return; on = true; tabs(); $('.pTabs').hidden = false; ir('agenda'); antes = -1; cargarLista().catch(() => {}); cargarCfg().catch(() => {});
      let k = 0; clearInterval(tList); tList = setInterval(() => { k++; if (document.hidden || (tab !== 'chat' && k % 2)) return; cargarLista().catch(() => {}); if (tab === 'chat' && !dirty && k % 3 === 0) cargarCfg().catch(() => {}); }, 8000); },
    stop() { on = false; clearInterval(tList); clearInterval(tConv); H = []; SEL = null; CONV = null; CFG = null; dirty = false; const n = $('.pTabs'); if (n) n.hidden = true; const c = $('#chat'); if (c) { c.hidden = true; c.innerHTML = ''; } tab = 'agenda'; document.title = 'Valentino · Panel del consultorio'; }
  };
})();
