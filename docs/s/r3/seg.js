/* Reserva segura Valentino: DNI con RENIEC, correo opcional, pase con QR, ¿Perdiste tu pase? */
(() => {
  const G = gsap, el = h => { const t = document.createElement('div'); t.innerHTML = h.trim(); return t.firstChild; };
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const DB = {url: 'https://efjwljwnhfumqrwaengt.supabase.co', key: 'sb_publishable_wZtCXwsziofXY_lb7_15rQ__eHNMpAH'};
  const call = (path, body) => fetch(DB.url + path, {method: 'POST', headers: {apikey: DB.key, 'Content-Type': 'application/json'}, body: JSON.stringify(body)})
    .catch(() => { throw new Error('No pudimos conectarnos. Revisa tu internet.'); })
    .then(async r => { const j = await r.json().catch(() => null); if (!r.ok) { const e = new Error((j && (j.error || j.message)) || 'Algo falló. Inténtalo otra vez.'); e.status = r.status; throw e; } return j; });
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const CAM = '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.6"/></svg>';
  const MAIL = '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/></svg>';
  const QRI = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M20 20h-3M17 20v.01"/></svg>';
  const DIR = 'Valle Hermosa (II) Mz E Lt 18, Callao';
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'], DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const LIMA = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  const fecha = iso => { const p = Object.fromEntries(LIMA.formatToParts(new Date(iso)).map(x => [x.type, x.value])); const d = new Date(+p.year, +p.month - 1, +p.day), H = +p.hour, M = p.minute;
    return {dia: `${DIAS[d.getDay()]} ${d.getDate()} de ${MES[d.getMonth()]}`, hora: `${(H + 11) % 12 + 1}:${M} ${H < 12 ? 'a. m.' : 'p. m.'}`}; };
  const qrSvg = (txt, cls = 'vQr') => { const q = qrcode(0, 'M'); q.addData(txt); q.make(); const n = q.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 1},${r + 1}h1v1h-1z`;
    return `<svg class="${cls}" viewBox="0 0 ${n + 2} ${n + 2}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}"/></svg>`; };
  const QRTXT = qr => 'VALENTINO:' + qr;
  const S = {who: null};   // estado del DNI en el formulario: null | 'buscando' | {nombre, ok:false|true} | 'no' | 'sin'

  /* ---------- DNI: el nombre aparece solo (RENIEC) ---------- */
  function lookup(dni, box, onYes, onNo) {
    box.innerHTML = `<div class="vWho vX"><small class="lk">Buscando tu DNI en RENIEC…</small><div class="sk"></div><div class="sk s2"></div></div>`;
    return call('/functions/v1/dynamic-task', {dni}).then(j => {
      box.innerHTML = `<div class="vWho vX"><div class="who"><span class="av">${esc(j.nombre[0])}</span><div><small>Este DNI es de</small><b>${esc(j.nombre)}</b></div></div><div class="q"><span>¿Eres tú?</span><button class="y" type="button">Sí, soy yo</button><button class="n" type="button">No</button></div></div>`;
      G.from(box.firstChild.children, {opacity: 0, y: 8, stagger: .07, duration: .45, ease: 'expo.out'});
      $('.y', box).onclick = () => { box.innerHTML = `<div class="vWho vX"><div class="who ok"><span class="av">✓</span><div><small>DNI comprobado con RENIEC</small><b>${esc(j.nombre)}</b></div></div></div>`; G.fromTo(box.firstChild, {backgroundColor: '#D6F1E8'}, {backgroundColor: '#F3F7F5', duration: 1}); onYes(j); };
      $('.n', box).onclick = () => { box.innerHTML = `<div class="vWho vX"><div class="who bad"><span class="av">!</span><div><small>Ese DNI no es tuyo</small><b>Revisa que el número esté bien escrito.</b></div></div></div>`; onNo(); };
      return j;
    }).catch(e => {
      if (e.status === 404) box.innerHTML = `<div class="vWho vX"><div class="who bad"><span class="av">!</span><div><small>No encontramos ese DNI</small><b>Revisa que el número esté bien escrito.</b></div></div></div>`;
      else if (e.status === 429) box.innerHTML = `<div class="vWho vX"><div class="who bad"><span class="av">!</span><div><small>Muchas consultas</small><b>${esc(e.message)}</b></div></div></div>`;
      else box.innerHTML = `<div class="vWho vX"><div class="who"><span class="av">i</span><div><small>No pudimos comprobar tu DNI ahora</small><b style="font-size:14px;font-weight:600">Puedes seguir y escribir tu nombre.</b></div></div></div>`;
      throw e;
    });
  }
  document.addEventListener('input', e => {
    const d = e.target.closest && e.target.closest('#rw [data-f=dni]'); if (!d) return;
    const lab = d.closest('label'); let box = $('#rw .vWhoB'); if (!box) { box = el('<div class="vWhoB"></div>'); lab.after(box); }
    const n = $('#rw [data-f=n]'); if (n && n.readOnly) { n.readOnly = false; n.closest('label').classList.remove('vLock'); }
    if (d.value.length !== 8) { box.innerHTML = ''; S.who = null; return; }
    const v = d.value; S.who = 'buscando';
    lookup(v, box, j => { if (d.value !== v) return; S.who = {nombre: j.nombre, ok: true}; if (n) { n.value = j.nombre_bonito; n.dispatchEvent(new Event('input', {bubbles: true})); n.readOnly = true; n.closest('label').classList.add('vLock'); } $('#rw [data-f=cel]') && $('#rw [data-f=cel]').focus(); },
      () => { S.who = 'no'; d.value = ''; d.dispatchEvent(new Event('input', {bubbles: true})); d.focus(); })
      .then(j => { if (d.value === v && S.who === 'buscando') S.who = {nombre: j.nombre, ok: false}; })
      .catch(err => { if (d.value === v) S.who = err.status === 404 ? 'no' : 'sin'; });
  });
  // antes de separar: si RENIEC encontró el nombre, debe confirmarlo
  document.addEventListener('click', e => { const g = e.target.closest('#rw .rbGo'); if (!g) return; const er = $('#rw .rbErr');
    const msg = S.who === 'buscando' ? 'Espera un segundo: estamos comprobando tu DNI.' : S.who && S.who.ok === false ? 'Confirma tu nombre con «Sí, soy yo» debajo de tu DNI.' : S.who === 'no' ? 'Revisa tu DNI: no coincide.' : '';
    if (msg) { e.stopImmediatePropagation(); e.preventDefault(); er.textContent = msg; G.fromTo(er, {x: -10}, {x: 0, duration: .6, ease: 'elastic.out(1,.3)'}); const w = $('#rw .vWhoB'); w && w.scrollIntoView({behavior: 'smooth', block: 'center'}); } }, true);

  /* ---------- correo opcional ---------- */
  const isDom = () => { const b = $('#rw .rbSeg[data-g=mod] [aria-pressed=true]'); return b && b.dataset.mod === 'dom'; };
  function mailUI() {
    const m = $('#rw [data-f=mail]'); if (!m) return; const lab = m.closest('label');
    let box = $('#rw .vNoM');
    if (!box) { box = el(`<label class="vNoM vX"><input type="checkbox"><span>No tengo correo</span></label>`); lab.after(box);
      $('input', box).addEventListener('change', e => apply(e.target.checked, true)); }
    lab.querySelector('span').textContent = isDom() ? 'Correo (obligatorio para domicilio)' : 'Correo (opcional: ahí te llega tu pase)';
    box.hidden = isDom(); if (isDom() && $('input', box).checked) { $('input', box).checked = false; apply(false); }
    function apply(no, anim) { const tip = $('#rw .vNoTip');
      if (no) { m.value = ''; m.dispatchEvent(new Event('input', {bubbles: true})); lab.style.display = 'none';
        if (!tip) { const t = el(`<div class="vNoTip vX">${CAM}<span><b>Sin problema.</b> Al terminar te mostraremos tu pase con un código QR: tómale una foto y muéstrala al llegar al consultorio.</span></div>`); box.after(t); anim && G.from(t, {opacity: 0, y: -8, duration: .5, ease: 'expo.out'}); } }
      else { lab.style.display = ''; tip && tip.remove(); } }
  }
  addEventListener('load', () => { const rw = $('#rw'); if (!rw) return; setTimeout(mailUI, 300);
    new MutationObserver(() => { if (!$('#rw .vNoM')) mailUI(); if (!$('#rw .vLost')) lostLink(); }).observe(rw, {childList: true, subtree: true});
    document.addEventListener('click', e => { if (e.target.closest('#rw .rbSeg[data-g=mod] button')) setTimeout(mailUI, 60); }); setTimeout(lostLink, 400); });

  /* ---------- el pase ---------- */
  const passHTML = c => { const f = fecha(c.inicio);
    return `<div class="vPass big"><div class="pt"><b>Pase de cita</b><span>Valentino</span></div><div class="pb"><div class="pq">${qrSvg(QRTXT(c.qr))}</div><div class="pi"><small>Código</small><b class="cd">${esc(c.codigo)}</b><small>Servicio</small><b>${esc(c.servicio)}</b><small>Fecha y hora</small><b>${f.dia} · ${f.hora}</b><small>Paciente</small><b>${esc(c.nombre)}</b></div></div><div class="pf">${c.modalidad === 'domicilio' ? 'Visita a domicilio · por confirmar' : DIR}</div></div>`; };
  function floatPass(c, first) {
    const veil = el('<div class="vVeil vX"></div>'), sh = el(`<div class="vFloat vX" role="dialog" aria-modal="true"><button class="vClose" aria-label="Cerrar">×</button>
      <div class="vCamV"><div class="vf">${passHTML(c)}<span class="c1"></span><span class="c2"></span><span class="c3"></span><span class="c4"></span></div><div class="sh"></div></div>
      <h3 class="vT">${first ? 'Guarda tu pase con una foto' : 'Aquí está tu pase'}</h3>
      <ol class="vList2"><li><b>Toma una captura</b> de esta pantalla o una foto de tu pase.</li><li><b>Al llegar,</b> muéstrala en recepción.</li><li><b>Con el QR</b> encontramos tu cita en segundos.</li></ol>
      <div class="vBtns"><button class="vBig dl">Descargar mi pase</button><button class="vBig ghost2 no">Listo, ya lo guardé</button></div></div>`);
    document.body.append(veil, sh); G.set(sh, {xPercent: -50, yPercent: -50});
    const close = () => { G.to(sh, {y: 60, opacity: 0, duration: .4, ease: 'power3.in', onComplete: () => sh.remove()}); G.to(veil, {opacity: 0, duration: .4, onComplete: () => veil.remove()});
      const a = $('#rw .vAgain button'); if (a) { a.scrollIntoView({behavior: 'smooth', block: 'center'}); G.fromTo(a, {scale: 1}, {scale: 1.05, yoyo: true, repeat: 3, duration: .25, delay: .5}); } };
    veil.onclick = close; $('.no', sh).onclick = close; $('.vClose', sh).onclick = close; $('.dl', sh).onclick = () => download(c);
    G.from(veil, {opacity: 0, duration: .4}); G.from(sh, {y: 80, opacity: 0, scale: .94, duration: .8, ease: 'expo.out'});
    G.timeline({delay: .6}).from($$('.vCamV>.vf>span', sh), {scale: 1.8, opacity: 0, stagger: .05, duration: .5, ease: 'back.out(2)'})
      .fromTo($('.vCamV .sh', sh), {opacity: 0}, {opacity: 1, duration: .07, yoyo: true, repeat: 1}).from($$('.vList2 li', sh), {opacity: 0, x: -14, stagger: .1, duration: .5, ease: 'expo.out'}, '-=.1');
  }
  /* descarga el pase como imagen (sirve igual que la captura) */
  function download(c) {
    const W = 1080, H = 1500, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), f = fecha(c.inicio);
    const rr = (X, Y, w, h, r) => { x.beginPath(); x.roundRect(X, Y, w, h, r); };
    x.fillStyle = '#F3F5F2'; x.fillRect(0, 0, W, H);
    rr(60, 60, W - 120, H - 120, 48); x.fillStyle = '#fff'; x.fill();
    x.save(); rr(60, 60, W - 120, 170, [48, 48, 0, 0]); const gr = x.createLinearGradient(60, 0, W - 60, 0); gr.addColorStop(0, '#0B6B5C'); gr.addColorStop(1, '#0E4D43'); x.fillStyle = gr; x.fill(); x.restore();
    x.fillStyle = '#fff'; x.font = '800 54px Manrope, sans-serif'; x.fillText('Pase de cita', 110, 165); x.fillStyle = '#BFE9DD'; x.font = '600 34px Manrope, sans-serif'; x.textAlign = 'right'; x.fillText('Valentino', W - 110, 165); x.textAlign = 'left';
    const q = qrcode(0, 'M'); q.addData(QRTXT(c.qr)); q.make(); const n = q.getModuleCount(), sz = 520, cell = Math.floor(sz / (n + 2)), ox = (W - cell * (n + 2)) / 2, oy = 290;
    x.fillStyle = '#0E1513'; for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) x.fillRect(ox + (k + 1) * cell, oy + (r + 1) * cell, cell, cell);
    let y = oy + cell * (n + 2) + 80; x.textAlign = 'center';
    const row = (lab, val, big) => { x.fillStyle = '#6B7672'; x.font = '600 30px Manrope, sans-serif'; x.fillText(lab, W / 2, y); y += big ? 66 : 50; x.fillStyle = big ? '#0B6B5C' : '#0E1513'; x.font = (big ? '800 62px' : '800 40px') + ' Manrope, sans-serif'; x.fillText(val, W / 2, y); y += 62; };
    row('Código', c.codigo, true); row('Servicio', c.servicio); row('Fecha y hora', `${f.dia} · ${f.hora}`); row('Paciente', c.nombre);
    x.strokeStyle = '#D5DCD8'; x.setLineDash([12, 10]); x.lineWidth = 3; x.beginPath(); x.moveTo(110, H - 170); x.lineTo(W - 110, H - 170); x.stroke();
    x.fillStyle = '#55615D'; x.font = '600 30px Manrope, sans-serif'; x.fillText(c.modalidad === 'domicilio' ? 'Visita a domicilio · por confirmar' : DIR, W / 2, H - 115);
    cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `pase-valentino-${c.codigo}.png`; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }, 'image/png');
  }

  /* ---------- al terminar la reserva ---------- */
  document.addEventListener('rw:done', e => { const {st, r, host} = e.detail, back = $('.rbBack', host); if (!back || !r) return;
    const svc = (window.R3 && R3.svcOf(st.svc)) || {title: st.svc};
    const c = {codigo: r.codigo, qr: r.qr, inicio: r.inicio, servicio: svc.title, nombre: st.f.n, modalidad: st.mod === 'dom' ? 'domicilio' : 'consultorio'};
    const p = $('p', back), mail = (st.f.mail || '').trim();
    if (st.mod === 'dom') { p.insertAdjacentHTML('afterend', `<div class="vMailOk vX">${MAIL}<div><b>Te avisaremos por correo</b><span>Cuando el consultorio revise tu pedido, te escribiremos a <i>${esc(mail)}</i>.</span></div></div>`); G.from($('.vMailOk', back), {opacity: 0, y: 12, duration: .6, ease: 'expo.out', delay: 1.6}); return; }
    if (mail) {
      p.insertAdjacentHTML('afterend', `<div class="vMailOk vX">${MAIL}<div><b>Te enviaremos tu pase por correo</b><span>Revisa <i>${esc(mail)}</i>. Si no lo ves en unos minutos, mira en Spam o Promociones.</span></div></div><div class="vAgain vX"><button class="vBig">${QRI}Ver mi QR ahora</button></div>`);
      G.from($$('.vMailOk,.vAgain', back), {opacity: 0, y: 12, stagger: .12, duration: .6, ease: 'expo.out', delay: 1.6});
    } else {
      setTimeout(() => floatPass(c, true), 1900);
      p.insertAdjacentHTML('afterend', `<div class="vAgain vX"><button class="vBig">${QRI}Ver mi QR otra vez</button><span>¿No pudiste tomar la foto? Ábrelo de nuevo las veces que necesites.</span></div>`);
      G.from($('.vAgain', back), {opacity: 0, y: 12, duration: .6, ease: 'expo.out', delay: 1.6});
    }
    $('.vAgain button', back).onclick = () => floatPass(c, false);
    S.who = null;
  });

  /* ---------- ¿Perdiste tu pase? ---------- */
  function lostLink() { const g = $('#rw .rbGo'); if (!g || $('#rw .vLost')) return; const a = el('<button class="vLink vLost vX" type="button">¿Ya reservaste? Ver, cambiar o cancelar mi cita</button>'); g.after(a); a.onclick = lost; }
  function lost() {
    const veil = el('<div class="vVeil vX"></div>'), m = el(`<div class="vFloat vX sm" role="dialog" aria-modal="true"><button class="vClose" aria-label="Cerrar">×</button>
      <h3 class="vT">Ver mi pase otra vez</h3><p class="vP">Escribe el DNI y el celular con los que separaste tu cita.</p>
      <label class="vFld"><span>DNI</span><input inputmode="numeric" maxlength="8" data-k="d" autocomplete="off"></label><div class="vWhoL"></div><label class="vFld"><span>Celular con el que reservaste</span><input inputmode="tel" maxlength="9" data-k="c" autocomplete="tel"></label>
      <div class="vErr"></div><button class="vBig go">Mostrar mi pase</button></div>`);
    document.body.append(veil, m); G.set(m, {xPercent: -50, yPercent: -50}); G.from(m, {y: 60, opacity: 0, duration: .6, ease: 'expo.out'});
    const close = () => { m.remove(); veil.remove(); }; veil.onclick = close; $('.vClose', m).onclick = close;
    let who = null; const dI = $('[data-k=d]', m), cI = $('[data-k=c]', m), wl = $('.vWhoL', m), er = $('.vErr', m), go = $('.go', m);
    [dI, cI].forEach(i => i.addEventListener('input', () => { i.value = i.value.replace(/\D/g, ''); }));
    dI.addEventListener('input', () => { who = null; wl.innerHTML = ''; if (dI.value.length !== 8) return; const v = dI.value; who = 'buscando';
      lookup(v, wl, () => { who = 'ok'; cI.focus(); }, () => { who = 'no'; dI.value = ''; dI.focus(); }).then(() => { if (who === 'buscando') who = 'pend'; }).catch(e2 => { who = e2.status === 404 ? 'no' : 'sin'; }); });
    go.onclick = () => { const d = dI.value, c = cI.value; er.textContent = '';
      if (!/^\d{8}$/.test(d)) return er.textContent = 'Escribe tu DNI (8 números).';
      if (who === 'buscando') return er.textContent = 'Espera un segundo: estamos comprobando tu DNI.';
      if (who === 'pend') return er.textContent = 'Confirma tu nombre con «Sí, soy yo».';
      if (who === 'no') return er.textContent = 'Revisa tu DNI.';
      if (!/^9\d{8}$/.test(c)) return er.textContent = 'Escribe tu celular completo (9 números).';
      go.disabled = true; go.textContent = 'Buscando tu cita…';
      call('/rest/v1/rpc/ver_pase', {p_dni: d, p_celular: c}).then(rows => { const r = rows && rows[0]; if (!r) throw new Error('No encontramos citas con ese DNI y celular.'); close(); floatPass(r, false); })
        .catch(x => { er.textContent = x.message; }).finally(() => { go.disabled = false; go.textContent = 'Mostrar mi pase'; }); };
  }
  window.VSEG = {floatPass};
})();
