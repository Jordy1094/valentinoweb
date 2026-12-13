/* Valentino · Ver, cambiar o cancelar mi cita (diseño 1: Pase con acciones) */
(() => {
  const G = gsap, R = R3, el = h => { const t = document.createElement('div'); t.innerHTML = h.trim(); return t.firstChild; };
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const DB = {url: 'https://efjwljwnhfumqrwaengt.supabase.co', key: 'sb_publishable_wZtCXwsziofXY_lb7_15rQ__eHNMpAH'};
  const call = (path, body) => fetch(DB.url + path, {method: 'POST', headers: {apikey: DB.key, 'Content-Type': 'application/json'}, body: JSON.stringify(body)})
    .catch(() => { throw new Error('No pudimos conectarnos. Revisa tu internet.'); })
    .then(async r => { const j = await r.json().catch(() => null); if (!r.ok) throw new Error((j && (j.message || j.error)) || 'Algo falló. Inténtalo otra vez.'); return j; });
  const rpc = (fn, b) => call('/rest/v1/rpc/' + fn, b);
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], MS = MES.map(m => m.slice(0, 3));
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const LIMA = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  const lima = iso => { const p = Object.fromEntries(LIMA.formatToParts(new Date(iso)).map(x => [x.type, x.value])); return {k: `${p.year}-${p.month}-${p.day}`, m: +p.hour * 60 + +p.minute}; };
  const hm = m => { const H = Math.floor(m / 60), M = R.p2(m % 60); return `${(H + 11) % 12 + 1}:${M} ${H < 12 ? 'a. m.' : 'p. m.'}`; };
  const dLong = k => { const d = R.dt(k); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MES[d.getMonth()]}`; };
  const dShort = k => { const d = R.dt(k); return `${DIAS[d.getDay()].slice(0, 3)} ${d.getDate()} ${MS[d.getMonth()]}`; };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const DUR = sid => ['im', 'sc'].includes(sid) ? 30 : 60;

  /* horarios libres (mismas reglas que la reserva) */
  let OCC = null;
  const loadOcc = () => OCC ? Promise.resolve() : (() => { const b = new Date(R.today); b.setDate(b.getDate() + 62);
    return rpc('horas_ocupadas', {desde: R.key(R.today), hasta: R.key(b)}).then(rows => { OCC = {}; rows.forEach(r => { const a = lima(r.inicio), e = lima(r.fin); (OCC[a.k] = OCC[a.k] || []).push([a.m, e.k === a.k ? e.m : 1440]); }); }); })();
  const slots = (k, c) => { const d = R.dt(k); d.setHours(0, 0, 0, 0); if (d <= R.today) return [];
    if (c.modalidad === 'domicilio') return Array.from({length: 13}, (_, i) => ({m: (8 + i) * 60, ok: true}));
    if (R.HOL[k]) return []; const end = [0, 6].includes(d.getDay()) ? 20 * 60 : 21 * 60, dur = DUR(c.servicio_id), O = OCC[k] || [], mine = lima(c.inicio), out = [];
    for (let m = 17 * 60; m + dur <= end; m += 30) { const cur = mine.k === k && mine.m === m; out.push({m, cur, ok: !cur && !O.some(([a, b]) => m < b && a < m + dur)}); } return out; };
  const days = (c, n = 21) => Array.from({length: n}, (_, i) => { const d = new Date(R.today); d.setDate(d.getDate() + i + 1); const k = R.key(d), s = slots(k, c); return {k, d, free: s.filter(x => x.ok).length, hol: R.HOL[k]}; });

  const ICO = {
    cal: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>',
    x: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M9 9l6 6M15 9l-6 6"/></svg>',
    qr: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h3v3h-3zM20 20h-3"/></svg>',
    ok: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>',
  };
  const lugar = c => c.modalidad === 'domicilio' ? 'A domicilio' : 'Consultorio';
  const when = c => { const l = lima(c.inicio); return {k: l.k, dia: cap(dLong(l.k)), hora: hm(l.m)}; };
  const stamp = c => c.estado === 'cancelada' ? '<span class="gSt rd">Cancelada</span>' : c.estado === 'pendiente' ? '<span class="gSt gd">Por confirmar</span>' : '<span class="gSt ok">Confirmada</span>';

  /* ---------- picker de día y hora (compartido) ---------- */
  function picker(box, c, onPick, big) {
    const D = days(c); let k = (D.find(d => d.free) || {}).k, m = null;
    const dayH = d => `<button class="gDay${d.free ? '' : ' off'}" data-k="${d.k}" ${d.free ? '' : 'disabled'}><small>${DIAS[d.d.getDay()].slice(0, 3)}</small><b>${d.d.getDate()}</b><i style="--f:${Math.min(1, d.free / 8)}"></i><em>${d.hol ? 'Feriado' : d.free ? d.free + (big ? ' libres' : '') : 'Lleno'}</em></button>`;
    box.innerHTML = `<div class="gDays${big ? ' big' : ''}">${D.map(dayH).join('')}</div><p class="gDayT"></p><div class="gHrs${big ? ' big' : ''}"></div>`;
    const draw = () => { $$('.gDay', box).forEach(b => b.classList.toggle('on', b.dataset.k === k)); $('.gDayT', box).textContent = k ? cap(dLong(k)) : 'No hay días libres pronto';
      const hs = $('.gHrs', box); hs.innerHTML = k ? slots(k, c).map(s => `<button class="gH${s.cur ? ' cur' : ''}" data-m="${s.m}" ${s.ok ? '' : 'disabled'}>${hm(s.m)}${s.cur ? '<small>Tu hora</small>' : ''}</button>`).join('') : '';
      G.from($$('.gH', hs), {y: 10, opacity: 0, stagger: .025, duration: .4, ease: 'expo.out'}); m = null; onPick(null); };
    box.onclick = e => { const d = e.target.closest('.gDay'), h = e.target.closest('.gH');
      if (d && !d.disabled) { k = d.dataset.k; draw(); d.scrollIntoView({behavior: 'smooth', inline: 'center', block: 'nearest'}); }
      if (h && !h.disabled) { m = +h.dataset.m; $$('.gH', box).forEach(x => x.classList.toggle('on', x === h)); G.fromTo(h, {scale: .92}, {scale: 1, duration: .5, ease: 'back.out(3)'}); onPick({k, m}); } };
    draw();
  }
  const doChange = (c, p) => rpc('cambiar_cita', {p_token: c.gestion, p_fecha: p.k, p_hora: `${R.p2(Math.floor(p.m / 60))}:${R.p2(p.m % 60)}`}).then(r => ({...c, ...r[0], cambios: c.cambios + 1}));
  const doCancel = c => rpc('cancelar_cita', {p_token: c.gestion}).then(() => ({...c, estado: 'cancelada', puede_cambiar: false}));
  const lockMsg = c => c.estado === 'cancelada' ? 'Esta cita ya está cancelada.' : !c.puede_cambiar ? 'Faltan menos de 3 horas para tu cita: ya no se puede cambiar ni cancelar desde aquí.' : '';

  /* ============ DISEÑO 1 · Pase con acciones (tarjeta flotante) ============ */
  function D1(c) {
    const veil = el('<div class="gVeil gX"></div>'), f = el('<div class="gF gX" role="dialog" aria-modal="true"><button class="gClose" aria-label="Cerrar">×</button><div class="gIn"></div></div>');
    document.body.append(veil, f); G.set(f, {xPercent: -50, yPercent: -50});
    const close = () => { G.to(f, {y: 50, opacity: 0, duration: .35, ease: 'power3.in', onComplete: () => f.remove()}); G.to(veil, {opacity: 0, duration: .35, onComplete: () => veil.remove()}); };
    veil.onclick = close; $('.gClose', f).onclick = close;
    const show = (html, dir = 1) => { const inn = $('.gIn', f); G.to(inn, {x: -24 * dir, opacity: 0, duration: .18, onComplete: () => { inn.innerHTML = html; G.fromTo(inn, {x: 24 * dir, opacity: 0}, {x: 0, opacity: 1, duration: .45, ease: 'expo.out'}); bind(); }}); };
    let bind = () => {};
    const ticket = (c, cls = '') => { const w = when(c); return `<div class="gTk ${cls}"><div class="tt"><b>Pase de cita</b>${stamp(c)}</div><div class="tb"><div><small>Servicio</small><b>${esc(c.servicio)}</b></div><div><small>Lugar</small><b>${lugar(c)}</b></div><div><small>Día</small><b>${w.dia}</b></div><div><small>Hora</small><b class="hh">${w.hora}</b></div></div><div class="tf">Código <b>${esc(c.codigo)}</b></div></div>`; };
    const home = (dir) => { const lk = lockMsg(c); show(`<p class="gKick">Hola, ${esc(c.nombre.split(' ')[0])}</p><h3 class="gT">Tu cita</h3>${ticket(c)}
      ${lk ? `<p class="gNote">${lk}</p>` : `<div class="gAct">${c.cambios >= 1 ? '<p class="gNote">Ya cambiaste esta cita una vez. Si necesitas otra fecha, cancélala y reserva de nuevo.</p>' : `<button class="gBtn" data-a="ch">${ICO.cal}<span><b>Cambiar día u hora</b><small>Puedes cambiarla una sola vez</small></span></button>`}<button class="gBtn soft" data-a="cx">${ICO.x}<span><b>Cancelar mi cita</b><small>Liberamos tu horario</small></span></button></div>`}
      ${c.estado !== 'cancelada' ? `<button class="gLinkB" data-a="qr">${ICO.qr} Ver mi pase con el QR</button>` : ''}<p class="gSmall">Puedes cambiar (una vez) o cancelar hasta 3 horas antes.</p>`, dir);
      bind = () => { $$('[data-a]', f).forEach(b => b.onclick = () => b.dataset.a === 'ch' ? pick() : b.dataset.a === 'cx' ? cancel() : pase()); G.from($$('.gBtn', f), {y: 14, opacity: 0, stagger: .08, duration: .5, ease: 'expo.out', delay: .1}); }; };
    const pick = () => { show(`<button class="gBack">${ICO.back} Volver</button><h3 class="gT">Elige el nuevo horario</h3><div class="gMini">Ahora: <s>${when(c).dia}, ${when(c).hora}</s></div><div class="gPk"></div><div class="gErr"></div><button class="gGo" disabled>Elige una hora</button>`);
      bind = () => { let p = null; const go = $('.gGo', f); $('.gBack', f).onclick = () => home(-1);
        picker($('.gPk', f), c, x => { p = x; go.disabled = !x; go.textContent = x ? `Cambiar a ${dShort(x.k)}, ${hm(x.m)}` : 'Elige una hora'; });
        go.onclick = () => { go.disabled = true; go.textContent = 'Cambiando…'; doChange(c, p).then(n => { const old = when(c); c = n; done('ch', old); }).catch(e => { $('.gErr', f).textContent = e.message; go.disabled = false; go.textContent = 'Intentar otra vez'; }); }; }; };
    const cancel = () => { show(`<button class="gBack">${ICO.back} Volver</button><div class="gWarn">${ICO.x}</div><h3 class="gT c">¿Cancelar tu cita?</h3><p class="gP c">${esc(c.servicio)}<br><b>${when(c).dia}, ${when(c).hora}</b></p><p class="gSmall c">Tu horario quedará libre para otra persona.</p><div class="gErr"></div><button class="gGo rd">Sí, cancelar mi cita</button><button class="gGo ghost">No, mantenerla</button>`);
      bind = () => { $('.gBack', f).onclick = () => home(-1); $('.gGo.ghost', f).onclick = () => home(-1); const go = $('.gGo.rd', f);
        G.from($('.gWarn', f), {scale: .4, rotation: -30, opacity: 0, duration: .7, ease: 'back.out(2.4)'});
        go.onclick = () => { go.disabled = true; go.textContent = 'Cancelando…'; doCancel(c).then(n => { c = n; done('cx'); }).catch(e => { $('.gErr', f).textContent = e.message; go.disabled = false; go.textContent = 'Intentar otra vez'; }); }; }; };
    const pase = () => { close(); if (window.VSEG) setTimeout(() => VSEG.floatPass(c, false), 380); };
    const done = (t, old) => { show(`<div class="gDone ${t}">${t === 'ch' ? ICO.ok : ICO.x}</div><h3 class="gT c">${t === 'ch' ? 'Listo, cambiamos tu cita' : 'Tu cita fue cancelada'}</h3>${ticket(c, t === 'cx' ? 'dead' : '')}
      ${t === 'ch' ? `<p class="gSmall c">Antes: <s>${old.dia}, ${old.hora}</s><br>${c.tiene_correo ? 'Te enviamos el pase nuevo a tu correo.' : 'Guarda una foto de tu pase nuevo.'}</p><button class="gGo">${ICO.qr} Ver mi pase nuevo</button>` : '<p class="gSmall c">Cuando quieras, puedes reservar otra fecha.</p><button class="gGo">Reservar otra fecha</button>'}`);
      bind = () => { G.from($('.gDone', f), {scale: 0, rotation: t === 'ch' ? -90 : 90, duration: .8, ease: 'back.out(2.2)'});
        if (t === 'ch') G.fromTo($('.gTk .hh', f), {backgroundColor: 'rgba(201,165,78,.55)'}, {backgroundColor: 'rgba(201,165,78,0)', duration: 1.6, delay: .4});
        else G.from($('.gTk.dead .gSt', f), {scale: 3, rotation: -25, opacity: 0, duration: .6, ease: 'back.out(1.6)', delay: .3});
        $('.gDone ~ .gGo', f).onclick = () => { if (t === 'ch') return pase(); close(); document.getElementById('reservar')?.scrollIntoView({behavior: 'smooth'}); }; }; };
    G.from(veil, {opacity: 0, duration: .4}); G.from(f, {y: 70, opacity: 0, scale: .95, duration: .7, ease: 'expo.out'});
    $('.gIn', f).innerHTML = ''; home(1);
  }

  const open = c => D1(c);
  window.VG = {open};

  /* ---------- Entrada desde la web: DNI + celular ---------- */
  function lookupUI() {
    const veil = el('<div class="gVeil gX"></div>'), m = el(`<div class="gF gX sm" role="dialog" aria-modal="true"><button class="gClose" aria-label="Cerrar">×</button><div class="gIn">
      <p class="gKick">¿Ya reservaste?</p><h3 class="gT">Ver, cambiar o cancelar mi cita</h3><p class="gP">Escribe el DNI y el celular con los que separaste tu cita.</p>
      <label class="gFld"><span>DNI</span><input inputmode="numeric" maxlength="8" data-k="d" autocomplete="off" placeholder="8 números"></label><div class="gWho"></div>
      <label class="gFld"><span>Celular con el que reservaste</span><input inputmode="tel" maxlength="9" data-k="c" placeholder="9 números"></label><div class="gErr"></div><button class="gGo">Buscar mi cita</button></div></div>`);
    document.body.append(veil, m); G.set(m, {xPercent: -50, yPercent: -50}); G.from(m, {y: 60, opacity: 0, duration: .6, ease: 'expo.out'});
    const close = () => { m.remove(); veil.remove(); }; veil.onclick = close; $('.gClose', m).onclick = close;
    const dI = $('[data-k=d]', m), cI = $('[data-k=c]', m), wh = $('.gWho', m), er = $('.gErr', m), go = $('.gGo', m); let ok = false;
    [dI, cI].forEach(i => i.addEventListener('input', () => { i.value = i.value.replace(/\D/g, ''); }));
    dI.addEventListener('input', () => { ok = false; wh.innerHTML = ''; if (dI.value.length !== 8) return; wh.innerHTML = '<span class="ld">Buscando en RENIEC…</span>';
      call('/functions/v1/dynamic-task', {dni: dI.value}).then(j => { wh.innerHTML = `<div class="gWhoC"><small>¿Eres tú?</small><b>${esc(j.nombre_bonito)}</b><div><button class="y">Sí, soy yo</button><button class="n">No</button></div></div>`;
        G.from(wh.firstChild, {y: -8, opacity: 0, duration: .45, ease: 'expo.out'}); $('.y', wh).onclick = () => { ok = true; wh.innerHTML = `<div class="gWhoC done">${ICO.ok}<b>${esc(j.nombre_bonito)}</b></div>`; cI.focus(); }; $('.n', wh).onclick = () => { wh.innerHTML = ''; dI.value = ''; dI.focus(); }; })
        .catch(() => { wh.innerHTML = '<span class="ld">No encontramos ese DNI. Revísalo.</span>'; }); });
    go.onclick = () => { er.textContent = ''; if (!ok) return er.textContent = 'Escribe tu DNI y confirma tu nombre con «Sí, soy yo».'; if (!/^9\d{8}$/.test(cI.value)) return er.textContent = 'Escribe tu celular completo (9 números).';
      go.disabled = true; go.textContent = 'Buscando…'; rpc('ver_pase', {p_dni: dI.value, p_celular: cI.value}).then(rows => { if (!rows || !rows[0]) throw new Error('No encontramos citas con ese DNI y celular.'); const g = rows[0].gestion;
        return Promise.all([loadOcc(), rpc('mi_cita', {p_token: g})]).then(([, r]) => { close(); open({...r[0], nombre: rows[0].nombre, gestion: g}); }); })
        .catch(e => { er.textContent = e.message; go.disabled = false; go.textContent = 'Buscar mi cita'; }); };
  }
  // el enlace de debajo de "Separar" ahora sirve para ver, cambiar o cancelar
  const relabel = () => { const a = $('#rw .vLost'); if (a && !a.dataset.g) { a.dataset.g = 1; a.textContent = '¿Ya reservaste? Ver, cambiar o cancelar mi cita'; } };
  document.addEventListener('click', e => { if (e.target.closest('#rw .vLost')) { e.stopImmediatePropagation(); e.preventDefault(); lookupUI(); } }, true);
  addEventListener('load', () => { new MutationObserver(relabel).observe(document.body, {childList: true, subtree: true}); relabel();
    // Entrada desde el correo: ?cita=<enlace secreto>
    const t = new URLSearchParams(location.search).get('cita');
    if (t) loadOcc().then(() => rpc('mi_cita', {p_token: t})).then(rows => { if (rows && rows[0]) { open({...rows[0], gestion: t}); history.replaceState(null, '', location.pathname + '#reservar'); } else alertBox('Este enlace ya no es válido. Busca tu cita con tu DNI y celular.'); }).catch(e => alertBox(e.message));
    else loadOcc().catch(() => {});
  });
  const alertBox = msg => { const b = el(`<div class="gToast gX">${esc(msg)}</div>`); document.body.append(b); G.from(b, {y: 30, opacity: 0, duration: .5, ease: 'expo.out'}); setTimeout(() => b.remove(), 6000); };
  window.VG.lookup = lookupUI; window.VG.load = loadOcc;
})();
