/* Reserva Valentino · Mapa de calor con horarios reales (Supabase) */
window.RW = (host, v) => {
  const G = gsap, R = R3, {$, $$, esc} = R, st = R.newSt(); st.svc = R.SV[0].id;
  const MS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'], DW = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  const CH = () => innerWidth <= 560 ? 190 : 214, PEEK = 50;
  const DB = RW.db || (RW.db = {url: 'https://efjwljwnhfumqrwaengt.supabase.co', key: 'sb_publishable_wZtCXwsziofXY_lb7_15rQ__eHNMpAH', occ: {}});
  const rpc = (fn, body) => fetch(DB.url + '/rest/v1/rpc/' + fn, {method: 'POST', headers: {apikey: DB.key, 'Content-Type': 'application/json'}, body: JSON.stringify(body)})
    .catch(() => { throw new Error('No pudimos conectarnos. Revisa tu internet e inténtalo otra vez.'); })
    .then(async r => { const j = await r.json().catch(() => null); if (!r.ok) throw new Error((j && j.message) || 'Algo falló. Inténtalo otra vez.'); return j; });
  const LIMA = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  const lima = iso => { const p = Object.fromEntries(LIMA.formatToParts(new Date(iso)).map(x => [x.type, x.value])); return {k: p.year + '-' + p.month + '-' + p.day, m: +p.hour * 60 + +p.minute}; };
  const addOcc = (o, a, b) => { const s0 = lima(a), e0 = lima(b); (o[s0.k] = o[s0.k] || []).push([s0.m, e0.k === s0.k ? e0.m : 1440]); };
  const loadOcc = () => { const b = new Date(R.today); b.setDate(b.getDate() + 62); return rpc('horas_ocupadas', {desde: R.key(R.today), hasta: R.key(b)}).then(rows => { const o = {}; rows.forEach(r => addOcc(o, r.inicio, r.fin)); DB.occ = o; }); };
  const DOMH = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00'];
  const DUR = sid => ['im', 'sc'].includes(sid) ? 30 : 60;
  const hrs = (k, sid = st.svc) => { if (st.mod === 'dom') return DOMH; const end = [0, 6].includes(R.dt(k).getDay()) ? 20 * 60 : 21 * 60, out = [];
    for (let m = 17 * 60; m + DUR(sid) <= end; m += 30) out.push(R.p2(Math.floor(m / 60)) + ':' + R.p2(m % 60)); return out; };
  const hm = h => { const x = +h.slice(0, 2); return (x > 12 ? x - 12 : x) + ':' + h.slice(3, 5) + ' ' + (x < 12 ? 'a. m.' : 'p. m.'); };
  const pronto = (k, h) => { if (k !== R.key(new Date())) return false; const n = new Date(); return +h.slice(0, 2) * 60 + +h.slice(3, 5) < n.getHours() * 60 + n.getMinutes() + 60; };
  const tk = (k, sid) => { if (st.mod === 'dom') return DOMH.filter(h => pronto(k, h)); const O = DB.occ[k] || []; return hrs(k, sid).filter(h => { if (pronto(k, h)) return true; const m = +h.slice(0, 2) * 60 + +h.slice(3, 5), e = m + DUR(sid); return O.some(([a, b]) => m < b && a < e); }); };
  const free = (k, sid = st.svc) => { const d = R.dt(k); d.setHours(0, 0, 0, 0); if (d < R.today || (R.HOL[k] && st.mod !== 'dom')) return 0; return hrs(k, sid).length - tk(k, sid).length; };
  const dayInfo = d => { const k = R.key(d), hol = R.HOL[k]; if (d < R.today) return {k, past: 1, n: 0}; if (hol) return {k, hol, n: st.mod === 'dom' ? free(k) : 0}; return {k, n: free(k)}; };
  const short = k => { const d = R.dt(k); return R.DS[d.getDay()].slice(0, 3) + ' ' + d.getDate() + ' ' + MS[d.getMonth()]; };
  const m0 = new Date(R.today.getFullYear(), R.today.getMonth(), 1); let mo = new Date(m0);
  const monthCells = (cell) => { const y = mo.getFullYear(), m = mo.getMonth(), n = new Date(y, m + 1, 0).getDate(), off = (new Date(y, m, 1).getDay() + 6) % 7;
    let h = ''; for (let i = 0; i < off; i++) h += cell(null); for (let d = 1; d <= n; d++) h += cell(dayInfo(new Date(y, m, d)), d); return h; };
  const mhead = () => `<div class="wMH"><b><span>${R.MES[mo.getMonth()]} ${mo.getFullYear()}</span></b><span class="sp"></span><button data-mm="-1" aria-label="Mes anterior" ${mo <= m0 ? 'disabled' : ''}>‹</button><button data-mm="1" aria-label="Mes siguiente" ${mo.getMonth() === (m0.getMonth() + 2) % 12 ? 'disabled' : ''}>›</button></div><div class="wDW">${DW.map(x => `<span>${x}</span>`).join('')}</div>`;

  host.innerHTML = `<div class="rbIn"><div class="rbHead"><div><p>Reservas</p><h2>Elige. Toca.<br><span>Listo.</span></h2></div><p class="rbLead">Cada tarjeta te dice cuántos horarios libres le quedan a ese servicio el día que elijas.</p></div>
    <div class="rbGrid"><div class="rbWal"><div class="rbSeg" data-g="w"><span class="th"></span><button data-w="pod" aria-pressed="true">Podología</button><button data-w="inj" aria-pressed="false">Inyectables</button></div>
      <div class="rbStack" role="listbox" aria-label="Servicios"><div class="rbStackI"></div></div></div>
    <div class="rbR"><div class="wPanel"></div>
      <div class="rbSeg rbMod" data-g="mod"><span class="th"></span><button data-mod="cons" aria-pressed="true">En consultorio</button><button data-mod="dom" aria-pressed="false">A domicilio</button></div>
      <div class="rbPassW"><div class="rbPass"><div class="rbFace rbFront"><div class="rbTop">${R.coin()}<b>Pase de cita</b><span>Valentino</span></div>
        <div class="rbF"><div><small>Servicio</small><b data-v="svc"></b></div><div><small>Lugar</small><b data-v="mod"></b></div><div><small>Fecha</small><b data-v="day"></b></div><div><small>Hora</small><b data-v="time"></b></div></div>
        <div class="rbCut"></div><div class="rbIns"></div>
        <div class="rbDomN" hidden role="note"><span class="rbDomI" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5"/><path d="M12 7.5v5.5M12 16.5v.5"/></svg></span><div class="rbDomT"><b>Importante: tu visita aún no está confirmada</b><p>Las visitas a domicilio se aprueban antes. El consultorio revisa si puede ir ese día y a esa hora, y <strong>te responderemos por correo</strong> si se aprueba o no.</p><label class="rbOk"><input type="checkbox" data-f="dok"><span>Entiendo que mi solicitud puede ser aprobada o no.</span></label></div></div>
        <label class="rbOk"><input type="checkbox" data-f="ok"><span>Acepto que Valentino guarde mis datos y mi historial de atención para cuidarme mejor (Ley 29733).</span></label>
        <div class="rbErr" aria-live="polite"></div><button class="rbGo">Separar mi cita</button></div>
        <div class="rbFace rbBack"></div></div></div></div></div></div>`;
  const P = $('.wPanel', host), seg = (g, anim) => { const s = $(`.rbSeg[data-g=${g}]`, host), b = $('[aria-pressed=true]', s); G[anim ? 'to' : 'set']($('.th', s), {x: b.offsetLeft - 3, width: b.offsetWidth, duration: .5, ease: 'expo.out'}); };

  /* ---------- billetera ---------- */
  const SI = $('.rbStackI', host), stack = $('.rbStack', host); let cards = [];
  function build() { const L = R.SV.filter(x => x.w === st.w);
    SI.innerHTML = L.map(x => `<button class="rbCard" role="option" data-sid="${x.id}"><img src="${x.img}" alt="" draggable="false"><span class="t">${esc(x.title)}</span><span class="d" data-t="${esc(x.time)}">${esc(x.time)}</span>
      <span class="fr"><b><span class="c">0</span></b><span class="frT"></span></span><span class="stub"></span><span class="ok"><svg viewBox="0 0 24 24" fill="none" stroke="#0B6B5C" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></span><span class="sh"></span></button>`).join('');
    cards = $$('.rbCard', SI); counts(false); }
  function lay(anim) { const ch = CH(), sel = cards.find(c => c.dataset.sid === st.svc), rest = cards.filter(c => c !== sel); const pos = new Map([[sel, 0]]); let y = ch + 18;
    rest.forEach((c, i) => { pos.set(c, y); y += i === rest.length - 1 ? ch : PEEK; }); SI.style.height = y + 'px';
    cards.forEach(c => { c.style.height = ch + 'px'; c.style.zIndex = c === sel ? 50 : 1 + rest.indexOf(c); c.classList.toggle('on', c === sel); c.setAttribute('aria-selected', c === sel);
      const $fr = $('.fr', c); $fr.style.display = c === sel ? '' : 'none';
      if (anim) G.to(c, {y: pos.get(c), scale: c === sel ? 1 : .97, duration: .85, ease: 'expo.inOut', delay: c === sel ? 0 : .04 + rest.indexOf(c) * .025}); else G.set(c, {y: pos.get(c), scale: c === sel ? 1 : .97}); }); }
  function rollN(el, n) { if (el.textContent === String(n)) return; const up = +el.textContent < n; el.textContent = n; G.fromTo(el, {yPercent: up ? 100 : -100, opacity: 0}, {yPercent: 0, opacity: 1, duration: .5, ease: 'expo.out'}); }
  function counts(anim = true) { cards.forEach(c => { const sid = c.dataset.sid, d = $('.d', c);
      if (st.mod === 'dom') { d.textContent = 'a pedido'; d.className = 'd cnt'; } else if (st.day) { const n = free(st.day, sid); d.textContent = n ? n + (n === 1 ? ' libre' : ' libres') : 'Lleno'; d.className = 'd cnt' + (n ? '' : ' z'); } else { d.textContent = d.dataset.t; d.className = 'd'; }
      if (c.dataset.sid === st.svc) { let n = 0; if (st.day) n = free(st.day, sid); else for (let i = 0; i <= 7; i++) { const x = new Date(R.today); x.setDate(x.getDate() + i); n += free(R.key(x), sid); }
        $('.fr', c).style.visibility = st.mod === 'dom' ? 'hidden' : ''; const b = $('.fr b', c); b.classList.toggle('z', !n); rollN($('.c', b), n); $('.frT', c).textContent = st.day ? (n === 1 ? 'horario libre · ' : 'horarios libres · ') + short(st.day) : 'horarios libres esta semana';
        const sb = $('.stub', c); if (st.time) { sb.textContent = hm(st.time); G.to(sb, {opacity: 1, duration: .3}); } else G.set(sb, {opacity: 0}); } }); }
  SI.addEventListener('click', e => { const c = e.target.closest('.rbCard'); if (!c || c.dataset.sid === st.svc) return; st.svc = c.dataset.sid;
    if (st.time && (tk(st.day, st.svc).includes(st.time) || !hrs(st.day).includes(st.time))) st.time = null; lay(true); counts(); stack.scrollTo({top: 0, behavior: 'smooth'});
    G.fromTo(c, {rotationX: 14, transformPerspective: 900}, {rotationX: 0, duration: 1, ease: 'expo.out'}); G.fromTo($('.sh', c), {x: '-120%'}, {x: '120%', duration: 1.1, ease: 'power2.inOut', delay: .4});
    G.fromTo($('.ok', c), {scale: 0}, {scale: 1, duration: .6, ease: 'back.out(3)', delay: .6}); V.svc(); pass(); });

  /* ---------- variantes ---------- */
  const V = [null, v1, v2, v3][v]();
  function pickDay(k) { if (st.day !== k) { st.day = k; st.time = null; } counts(); pass(); }
  function pickTime(h) { st.time = h; counts(); pass(); }
  function monthNav(dir, redraw) { const nm = new Date(mo.getFullYear(), mo.getMonth() + dir, 1); mo = nm; const g = $('.wGrid', P), hb = $('.wMH b span', P);
    G.to([g, hb], {x: -40 * dir, opacity: 0, duration: .22, ease: 'power2.in', onComplete: () => { redraw(); const g2 = $('.wGrid', P), h2 = $('.wMH b span', P); G.fromTo([g2, h2], {x: 40 * dir, opacity: 0}, {x: 0, opacity: 1, duration: .5, ease: 'expo.out'}); }}); }

  /* V1 · Calendario vivo: cada día trae su código de barras de horarios; la hora elegida vuela a la tarjeta */
  function v1() {
    const cell = (I, d) => { if (!I) return '<button class="w1C pad" disabled aria-hidden="true"></button>'; const t = I.past || I.sun || I.hol ? R.HRS : tk(I.k, st.svc), dis = !I.n;
      return `<button class="w1C ${I.hol ? 'hol' : ''}" data-day="${I.k}" ${dis ? 'disabled' : ''} aria-pressed="${st.day === I.k}" aria-label="${R.fd(I.k)}, ${I.n} libres"><b>${d}</b><span class="bc">${I.past ? '' : R.HRS.map(h => `<i class="${t.includes(h) ? 't' : ''}"></i>`).join('')}</span><small>${I.hol ? 'Feriado' : I.sun ? '' : ''}</small></button>`; };
    const tickets = () => st.day ? R.HRS.map(h => { const off = tk(st.day, st.svc).includes(h); return `<button class="w1T" data-time="${h}" ${off ? 'disabled' : ''} aria-pressed="${st.time === h}"><b>${h}</b><small>${off ? 'ocupado' : +h.slice(0, 2) < 12 ? 'mañana · libre' : 'tarde · libre'}</small></button>`; }).join('') : '';
    const draw = () => { P.innerHTML = `<p class="wSec">Elige el día <small>las rayitas verdes son horarios libres</small></p>${mhead()}<div class="wGrid">${monthCells(cell)}</div>
      <div class="wLeg"><span><i style="background:#12A58C"></i>Libre</span><span><i style="background:#D3D8D6"></i>Ocupado</span><span><i style="background:#C9A24A"></i>Feriado</span></div>
      <p class="wSec" style="margin-top:26px">Elige la hora <small>${st.day ? short(st.day) : 'primero toca un día'}</small></p><div class="w1Tk">${tickets()}</div>`; };
    const bars = () => G.fromTo($$('.w1C .bc i', P), {scaleY: 0}, {scaleY: 1, duration: .6, ease: 'expo.out', stagger: {each: .0015, from: 'start'}});
    P.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
      if (d.mm) return monthNav(+d.mm, draw);
      if (d.day) { pickDay(d.day); $$('.w1C', P).forEach(x => x.setAttribute('aria-pressed', x === b)); G.fromTo(b, {scale: .85}, {scale: 1, duration: .6, ease: 'back.out(3)'});
        const tkEl = $('.w1Tk', P); tkEl.innerHTML = tickets(); $('.wSec:last-of-type small', P).textContent = short(d.day);
        G.fromTo(tkEl.children, {y: 30, opacity: 0, rotationX: -40, transformPerspective: 600}, {y: 0, opacity: 1, rotationX: 0, duration: .7, ease: 'expo.out', stagger: .04}); return; }
      if (d.time) { $$('.w1T', P).forEach(x => x.setAttribute('aria-pressed', x === b)); fly(b, d.time); } });
    function fly(b, h) { const card = cards.find(c => c.dataset.sid === st.svc), to = $('.stub', card), r0 = b.getBoundingClientRect(), r1 = to.getBoundingClientRect();
      const cl = b.cloneNode(true); cl.classList.add('w1Fly'); Object.assign(cl.style, {left: r0.left + 'px', top: r0.top + 'px', width: r0.width + 'px', margin: 0}); document.body.appendChild(cl);
      const inView = r1.top > 60 && r1.bottom < innerHeight;
      G.timeline({onComplete: () => { cl.remove(); pickTime(h); G.fromTo(to, {scale: 1.6}, {scale: 1, duration: .6, ease: 'back.out(3)'}); }})
        .to(cl, {y: -18, rotation: -6, scale: 1.08, duration: .25, ease: 'power2.out'})
        .to(cl, inView ? {x: r1.left - r0.left - r0.width / 2 + 30, y: r1.top - r0.top - 20, scale: .45, rotation: 8, opacity: .2, duration: .75, ease: 'power3.in'} : {y: -80, opacity: 0, duration: .4}); }
    return {draw() { draw(); bars(); }, svc() { const y = scrollY; draw(); scrollTo(0, y); bars(); if (st.day) G.from($('.w1Tk', P).children, {opacity: 0, y: 10, stagger: .03, duration: .4}); }};
  }

  /* V2 · Tarjeta que gira: la tarjeta del servicio se voltea y por detrás es el calendario; las horas se arrancan como boletos */
  function v2() { let rot = 0;
    const cell = (I, d) => !I ? '<button class="w2D pad" disabled aria-hidden="true"></button>' : `<button class="w2D ${I.hol ? 'hol' : ''}" data-day="${I.k}" ${I.n ? '' : 'disabled'} aria-pressed="${st.day === I.k}" aria-label="${R.fd(I.k)}, ${I.n} libres">${d}${I.n ? `<sup>${I.n}</sup>` : ''}</button>`;
    const stubs = () => R.HRS.map(h => { const off = !st.day || tk(st.day, st.svc).includes(h); return `<button class="w2S" data-time="${h}" ${off ? 'disabled' : ''} aria-pressed="${st.time === h}">${h}<small>${!st.day ? '—' : off ? 'ocupado' : 'arrancar'}</small></button>`; }).join('');
    const back = () => `<div class="w2Top">${R.coin()}Calendario<span>${esc(R.svcOf(st.svc).title)}</span></div>${mhead()}<div class="wGrid">${monthCells(cell)}</div>`;
    const draw = () => { const s = R.svcOf(st.svc); P.innerHTML = `<p class="wSec">Tu tarjeta, por detrás <small>el número chico = horarios libres</small></p><div class="w2W"><div class="w2Card"><div class="w2F"><img src="${s.img}" alt=""><span class="t">${esc(s.title)}</span><span class="h"><i>↻</i>Volteando para ver fechas…</span></div><div class="w2B">${back()}</div></div></div>
      <p class="w2Lab">Horas de ${st.day ? short(st.day) : 'tu día'} · arranca tu boleto</p><div class="w2Stubs">${stubs()}</div>`; G.set($('.w2Card', P), {rotationY: rot}); };
    const flip = (hold) => { const c = $('.w2Card', P); const tl = G.timeline(); if (hold) { tl.set(c, {rotationY: rot = Math.ceil(rot / 360) * 360}).to({}, {duration: .7}); }
      tl.to(c, {rotationY: rot = rot + 180, duration: 1.2, ease: 'expo.inOut'}); };
    const redrawBack = () => { $('.w2B', P).innerHTML = back(); };
    P.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
      if (d.mm) { mo = new Date(mo.getFullYear(), mo.getMonth() + +d.mm, 1); const g = $('.w2B .wGrid', P); G.to(g, {opacity: 0, x: -30 * d.mm, duration: .2, onComplete: () => { redrawBack(); G.from($('.w2B .wGrid', P), {opacity: 0, x: 30 * d.mm, duration: .45, ease: 'expo.out'}); }}); return; }
      if (d.day) { pickDay(d.day); $$('.w2D', P).forEach(x => x.setAttribute('aria-pressed', x === b)); G.fromTo(b, {scale: .7}, {scale: 1, duration: .6, ease: 'back.out(3)'});
        const S2 = $('.w2Stubs', P); S2.innerHTML = stubs(); $('.w2Lab', P).textContent = 'Horas de ' + short(d.day) + ' · arranca tu boleto';
        G.fromTo(S2.children, {y: -30, opacity: 0}, {y: 0, opacity: 1, duration: .6, ease: 'bounce.out', stagger: .04}); return; }
      if (d.time) { $$('.w2S', P).forEach(x => x.setAttribute('aria-pressed', x === b)); G.timeline().to(b, {rotation: -9, y: 16, duration: .18, ease: 'power2.out'}).to(b, {rotation: 4, y: 26, duration: .14}).to(b, {rotation: 0, y: 0, duration: .8, ease: 'elastic.out(1,.35)'});
        pickTime(d.time); $('small', b).textContent = 'tuyo'; } });
    return {draw() { draw(); setTimeout(() => flip(false), 900); }, svc() { const c = $('.w2Card', P), s = R.svcOf(st.svc); const f = $('.w2F', P); $('img', f).src = s.img; $('.t', f).textContent = s.title; redrawBack();
      $('.w2Stubs', P).innerHTML = stubs(); G.timeline().to(c, {rotationY: rot = Math.ceil((rot + 1) / 360) * 360, duration: .9, ease: 'expo.inOut'}).to({}, {duration: .5}).to(c, {rotationY: rot = rot + 180, duration: 1.1, ease: 'expo.inOut'}); }};
  }

  /* V3 · Mapa de calor: el mes se pinta según qué tan libre está cada día para el servicio elegido */
  function v3() {
    const col = n => ['#EEF0EF', '#E3F4EE', '#CDEDE3', '#A8E0CF', '#7FCFB8', '#4DB89C', '#1F9A80', '#0F7A69', '#0B5E51'][Math.min(8, n * 2)];
    const cell = (I, d) => { if (!I) return '<button class="w3C pad" disabled aria-hidden="true"></button>'; const bg = I.hol ? '#F6ECD2' : I.sun ? 'repeating-linear-gradient(135deg,#F1F3F2 0 5px,#fff 5px 10px)' : I.past ? 'transparent' : st.mod === 'dom' ? '#CDEDE3' : col(I.n);
      return `<button class="w3C" data-day="${I.k}" data-n="${I.n}" ${I.n ? '' : 'disabled'} aria-pressed="${st.day === I.k}" aria-label="${R.fd(I.k)}, ${I.n} libres" style="background:${bg};color:${I.n >= 3 && st.mod !== 'dom' ? '#fff' : I.past ? '#C3C9C6' : I.hol ? '#8C6A22' : '#0E1513'}!important"><b>${d}</b><span>${I.past ? '' : I.hol ? '<small>feriado</small>' : st.mod === 'dom' ? '' : I.n + '<small>libres</small>'}</span></button>`; };
    const pos = h => { const L = hrs(st.day), t = v => +v.slice(0, 2) + +v.slice(3, 5) / 60, a = t(L[0]), z = t(L[L.length - 1]); return 6 + (t(h) - a) / ((z - a) || 1) * 88; };
    const day = () => !st.day ? '<p class="wHint">Toca un día del mapa para ver sus horas.</p>' : `<p class="wSec">${short(st.day)} <small>${st.mod === 'dom' ? 'elige la hora que prefieres para la visita' : free(st.day) + ' de ' + hrs(st.day).length + ' horarios libres · ' + esc(R.svcOf(st.svc).title.toLowerCase()) + ' (' + (DUR(st.svc) === 30 ? '30 min' : '1 hora') + ')'}</small></p>
      <div class="w3Ax ${st.mod === 'dom' ? 'dm' : ''}"><span class="ln"></span>${hrs(st.day).map(h => { const off = tk(st.day, st.svc).includes(h); return `<button class="w3P" data-time="${h}" style="left:${pos(h)}%" ${off ? 'disabled' : ''} aria-pressed="${st.time === h}" aria-label="${hm(h)}"><span>${st.mod === 'dom' ? hm(h).split(':')[0] : hm(h).split(' ')[0]}</span></button>`; }).join('')}
      ${hrs(st.day).filter((x, i) => st.mod === 'dom' ? i % 3 === 0 : x.endsWith(':00')).map(x => `<span class="tk" style="left:${pos(x)}%">${hm(x).replace(':00', '')}</span>`).join('')}</div>`;
    const draw = () => { P.innerHTML = `<p class="wSec">${st.mod === 'dom' ? 'Visita a domicilio <small>elige el día que prefieres · el consultorio lo confirma</small>' : 'Mapa de horarios libres <small>más verde = más horarios libres</small>'}</p>${mhead()}<div class="wGrid">${monthCells(cell)}</div>
      <div class="wLeg"><span><i style="background:#E3F4EE"></i>Pocos</span><span><i style="background:#4DB89C"></i>Varios</span><span><i style="background:#0B5E51"></i>Muchos</span><span><i style="background:#F6ECD2"></i>Feriado</span></div><div class="w3Day">${day()}</div>`; };
    const wave = () => G.fromTo($$('.w3C:not(.pad)', P), {scale: .6, opacity: 0}, {scale: 1, opacity: 1, duration: .6, ease: 'back.out(2)', stagger: {each: .02, grid: 'auto', from: 0}});
    P.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
      if (d.mm) return monthNav(+d.mm, () => { draw(); });
      if (d.day) { pickDay(d.day); $$('.w3C', P).forEach(x => x.setAttribute('aria-pressed', x === b)); G.fromTo(b, {scale: 1.25, rotationX: 25, transformPerspective: 500}, {scale: 1, rotationX: 0, duration: .8, ease: 'elastic.out(1,.5)'});
        const D = $('.w3Day', P); D.innerHTML = day(); G.from($$('.w3P', D), {y: 30, opacity: 0, scale: .6, duration: .6, ease: 'back.out(2)', stagger: .05}); return; }
      if (d.time) { $$('.w3P', P).forEach(x => x.setAttribute('aria-pressed', x === b)); G.fromTo(b, {y: -14}, {y: 0, duration: .7, ease: 'bounce.out'}); pickTime(d.time); } });
    return {draw() { draw(); wave(); }, svc() { const y = scrollY; draw(); scrollTo(0, y); const C = $$('.w3C:not(.pad)', P); G.fromTo(C, {filter: 'brightness(1.5)', scale: .9}, {filter: 'brightness(1)', scale: 1, duration: .6, ease: 'expo.out', stagger: {each: .015, grid: 'auto', from: 'center'}}); }};
  }

  /* ---------- pase ---------- */
  const PV = $$('.rbF b', host), ins = $('.rbIns', host), err = $('.rbErr', host);
  function pass() { const s = R.svcOf(st.svc), d = st.day && R.dt(st.day);
    const val = {svc: s.title, mod: st.mod === 'dom' ? 'A domicilio' : 'Consultorio', day: d ? R.DS[d.getDay()].replace(/^./, c => c.toUpperCase()) + ' ' + d.getDate() + ' ' + MS[d.getMonth()] : 'Elige un día', time: st.time ? hm(st.time) : '—'};
    PV.forEach(b => { const t = val[b.dataset.v]; if (b.textContent === t) return; b.textContent = t; b.classList.toggle('no', !st.day && /day|time/.test(b.dataset.v)); G.fromTo(b, {y: 10, opacity: 0}, {y: 0, opacity: 1, duration: .5, ease: 'expo.out'}); }); }
  function fields() { const F = [['n', 'Nombre y apellido', 'full', 'autocomplete="name"'], ['dni', 'DNI', '', 'inputmode="numeric" maxlength="8"'], ['cel', 'Celular', '', 'inputmode="tel" maxlength="9"'], ['mail', 'Correo', 'full', 'type="email" autocomplete="email"']];
    if (st.mod === 'dom') F.push(['dir', 'Distrito y dirección', 'full', '']);
    ins.innerHTML = F.map(([k, l, c, a]) => `<label class="${c}"><span>${l}</span><input data-f="${k}" ${a} value="${esc(st.f[k])}"></label>`).join('');
    $$('input', ins).forEach(i => i.addEventListener('input', () => { if (/dni|cel/.test(i.dataset.f)) i.value = i.value.replace(/\D/g, ''); st.f[i.dataset.f] = i.value; })); }
  const dok = $('[data-f=dok]', host); dok.addEventListener('change', () => { st.f.dok = dok.checked; });
  const ok = $('[data-f=ok]', host); ok.addEventListener('change', () => { st.f.ok = ok.checked; G.fromTo(ok, {scale: .6}, {scale: 1, duration: .6, ease: 'elastic.out(1,.35)'}); });
  host.addEventListener('click', e => { const b = e.target.closest('.rbSeg button'); if (!b) return; const s = b.closest('.rbSeg'), g = s.dataset.g;
    $$('button', s).forEach(x => x.setAttribute('aria-pressed', x === b)); seg(g, true);
    if (g === 'w' && b.dataset.w !== st.w) { st.w = b.dataset.w; st.svc = R.SV.find(x => x.w === st.w).id; st.time = null; build(); lay(false); G.from(cards, {y: '+=60', opacity: 0, duration: .8, ease: 'expo.out', stagger: .04}); V.svc(); pass(); }
    if (g === 'mod' && b.dataset.mod !== st.mod) { st.mod = b.dataset.mod; $('.rbGo', host).textContent = st.mod === 'dom' ? 'Enviar solicitud de visita' : 'Separar mi cita'; const N = $('.rbDomN', host); N.hidden = st.mod !== 'dom'; if (!N.hidden) G.fromTo(N, {opacity: 0, y: 12}, {opacity: 1, y: 0, duration: .5, ease: 'expo.out', overwrite: true}); st.time = null; V.svc(); counts(); fields(); G.from($$('label', ins), {opacity: 0, y: 10, stagger: .04, duration: .4}); pass(); } });
  const go = $('.rbGo', host); go.addEventListener('pointerenter', () => G.fromTo(go, {'--sh': '-130%'}, {'--sh': '130%', duration: 1, ease: 'power2.inOut'}));
  go.addEventListener('click', () => { const er = R.valid(st); if (st.mod === 'dom' && !st.f.dok) er.push('confirmar que entiendes que la visita se aprueba antes'); if (er.length) { err.textContent = 'Te falta: ' + er.join(', ') + '.'; G.fromTo(err, {x: -10}, {x: 0, duration: .6, ease: 'elastic.out(1,.3)'}); return; }
    err.textContent = ''; if (go.disabled) return; go.disabled = true; const gl = go.textContent; go.textContent = st.mod === 'dom' ? 'Enviando…' : 'Separando tu cita…';
    rpc('reservar', {p_servicio: st.svc, p_modalidad: st.mod === 'dom' ? 'domicilio' : 'consultorio', p_fecha: st.day, p_hora: st.time, p_nombre: st.f.n, p_dni: st.f.dni, p_celular: st.f.cel, p_correo: st.f.mail.trim() || null,
      p_direccion: st.mod === 'dom' ? st.f.dir : null, p_consentimiento: !!st.f.ok, p_entiende_domicilio: !!st.f.dok})
      .then(res => { const r0 = res[0]; if (st.mod !== 'dom') addOcc(DB.occ, r0.inicio, r0.fin); done(r0.codigo); document.dispatchEvent(new CustomEvent('rw:done', {detail: {st: {svc: st.svc, mod: st.mod, day: st.day, time: st.time, f: Object.assign({}, st.f)}, r: r0, host}})); })
      .catch(x => { err.textContent = x.message; G.fromTo(err, {x: -10}, {x: 0, duration: .6, ease: 'elastic.out(1,.3)'}); loadOcc().then(() => { V.svc(); counts(); }).catch(() => {}); })
      .finally(() => { go.disabled = false; go.textContent = gl; }); });
  function done(cod) {
    const PS = $('.rbPass', host), back = $('.rbBack', host);
    back.innerHTML = `<span class="ck"><svg viewBox="0 0 24 24" width="30" height="30"><path d="M5 12l5 5 9-10"/></svg></span><h3>${st.mod === 'dom' ? 'Solicitud enviada.' : 'Cita separada.'}</h3><div class="big">${esc(R.svcOf(st.svc).title)}</div><div class="big">${R.fd(st.day)} · ${hm(st.time)}</div><div class="big">Código ${esc(cod)}</div>
      <p>${st.mod === 'dom' ? 'Las visitas a domicilio las revisa el consultorio. Te confirmaremos por correo si podemos ir ese día y a esa hora.' : 'Tu horario ya quedó separado. Guarda tu código: te servirá para cambiar o cancelar tu cita.'}</p><button class="again">Hacer otra reserva</button>`;
    counts(); const t = st.time; st.time = null; V.svc(); st.time = t;
    G.timeline().to(PS, {y: -16, scale: 1.02, duration: .3, ease: 'power2.out'}).to(PS, {rotationY: 180, duration: 1.1, ease: 'expo.inOut'}).to(PS, {y: 0, scale: 1, duration: .5, ease: 'back.out(2)'}, '-=.3')
      .fromTo($('.ck path', back), {strokeDasharray: 30, strokeDashoffset: 30}, {strokeDashoffset: 0, duration: .6, ease: 'power2.out'}, '-=.2')
      .from($$('h3,.big,p,.again', back), {opacity: 0, y: 14, duration: .5, ease: 'expo.out', stagger: .07}, '-=.4');
    $('.again', back).onclick = () => RW(host, v); }

  /* ---------- horarios reales desde la base de datos ---------- */
  loadOcc().then(() => { V.svc(); counts(); }).catch(() => { err.textContent = 'No pudimos cargar los horarios. Recarga la página.'; });

  /* ---------- elegir servicio desde otras partes de la web ---------- */
  host.rwPick = (id, w) => { const s = id && R.svcOf(id); const nw = s ? s.w : w || st.w;
    if (nw !== st.w) { st.w = nw; const sg = $('.rbSeg[data-g=w]', host); $$('button', sg).forEach(x => x.setAttribute('aria-pressed', x.dataset.w === nw)); seg('w', true); }
    st.svc = s ? s.id : R.SV.find(x => x.w === st.w).id; if (st.time && st.day && (tk(st.day, st.svc).includes(st.time) || !hrs(st.day).includes(st.time))) st.time = null;
    build(); lay(false); V.svc(); pass(); const c = cards.find(x => x.dataset.sid === st.svc); G.fromTo(c, {rotationX: 14, transformPerspective: 900}, {rotationX: 0, duration: 1, ease: 'expo.out', delay: .5}); };
  /* ---------- arranque ---------- */
  build(); fields(); pass();
  requestAnimationFrame(() => { seg('w'); seg('mod'); lay(false); V.draw();
    const io = new IntersectionObserver(e => { if (!e[0].isIntersecting) return; io.disconnect();
      G.from($$('.rbHead h2, .rbHead .rbLead', host), {y: 40, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: .1});
      G.from(cards, {y: (i, c) => +G.getProperty(c, 'y') + 120, opacity: 0, rotationX: -25, transformPerspective: 900, duration: 1.2, ease: 'expo.out', stagger: .05, delay: .2});
      G.from($('.rbPassW', host), {y: 60, opacity: 0, duration: 1.1, ease: 'expo.out', delay: .5}); }, {threshold: .15}); io.observe(host); });
  addEventListener('resize', () => { if (host.isConnected && host.dataset.v === String(v)) { seg('w'); seg('mod'); lay(false); } });
};
/* reserva fija: Mapa de calor */
(() => { const host = document.getElementById('rw'); if (!host) return;
  addEventListener('load', () => { host.dataset.v = '3'; RW(host, 3); });
  const go = (id, w) => { const s = document.getElementById('reservar'); if (typeof closeSheet === 'function' && document.querySelector('#sheet.on')) closeSheet();
    host.rwPick && host.rwPick(id, w); setTimeout(() => s.scrollIntoView({behavior: 'smooth'}), 120); };
  document.addEventListener('click', e => { const b = e.target.closest('[data-book]'); if (b) { e.preventDefault(); go(b.dataset.book); return; }
    const r = e.target.closest('.lk[data-r]'); if (r) { const c = r.closest('[data-w]'); c && host.rwPick && setTimeout(() => host.rwPick(null, c.dataset.w), 50); } }, true);
})();
