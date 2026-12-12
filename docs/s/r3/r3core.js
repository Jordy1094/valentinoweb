/* Reservas Valentino · ronda 3 · datos y piezas comunes (horarios de ejemplo) */
window.R3 = (() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const SV = (typeof S !== 'undefined' ? S : []).filter(x => x.img && x.id !== 'casa');
  const HOL = {'2026-12-08': 'Inmaculada Concepción', '2026-12-09': 'Batalla de Ayacucho', '2026-12-25': 'Navidad', '2027-01-01': 'Año Nuevo', '2027-03-25': 'Jueves Santo', '2027-03-26': 'Viernes Santo', '2027-05-01': 'Día del Trabajo', '2027-06-07': 'Día de la Bandera', '2027-06-29': 'San Pedro y San Pablo', '2027-07-23': 'Día de la Fuerza Aérea', '2027-07-28': 'Fiestas Patrias', '2027-07-29': 'Fiestas Patrias', '2027-08-06': 'Batalla de Junín', '2027-08-30': 'Santa Rosa de Lima', '2027-10-08': 'Combate de Angamos', '2027-11-01': 'Todos los Santos', '2027-12-08': 'Inmaculada Concepción', '2027-12-09': 'Batalla de Ayacucho', '2027-12-25': 'Navidad'};
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const DS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const HRS = ['09:00', '10:00', '11:00', '12:00', '15:00', '16:00', '17:00', '18:00'];
  const HW = {'09:00': 'las nueve', '10:00': 'las diez', '11:00': 'las once', '12:00': 'el mediodía', '15:00': 'las tres', '16:00': 'las cuatro', '17:00': 'las cinco', '18:00': 'las seis'};
  const p2 = n => String(n).padStart(2, '0'), key = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const booked = {};
  const taken = k => { let s = [...k].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 2147483647; return HRS.filter(h => { s = s * 16807 % 2147483647; return s % 10 < 4 || (booked[k] || []).includes(h); }); };
  const info = d => { const k = key(d), hol = HOL[k]; if (d <= today) return {off: 1, t: ''}; if (hol) return {off: 1, hol, t: 'Feriado'}; if (d.getDay() === 0) return {off: 1, t: 'Cerrado'}; const f = HRS.length - taken(k).length; return f ? {free: f, t: f + ' libres'} : {off: 1, t: 'Lleno'}; };
  const dt = k => new Date(k + 'T12:00');
  const fd = k => { const d = dt(k); return DS[d.getDay()] + ' ' + d.getDate() + ' de ' + MES[d.getMonth()]; };
  const days = n => Array.from({length: n}, (_, i) => { const d = new Date(today); d.setDate(d.getDate() + i + 1); return {d, k: key(d), ...info(d)}; });
  const WA = '#reservar';
  const newSt = () => ({w: 'pod', svc: null, mod: 'cons', day: null, time: null, f: {n: '', dni: '', cel: '', mail: '', dir: '', ok: false}});
  const valid = st => { const f = st.f, er = []; if (!st.svc) er.push('el servicio'); if (!st.day) er.push('el día'); if (!st.time) er.push('la hora'); if (f.n.trim().length < 3) er.push('tu nombre');
    if (!/^\d{8}$/.test(f.dni)) er.push('DNI de 8 dígitos'); if (!/^9\d{8}$/.test(f.cel)) er.push('celular de 9 dígitos'); if ((f.mail.trim() || st.mod === 'dom') && !/^\S+@\S+\.\S+$/.test(f.mail.trim())) er.push(st.mod === 'dom' && !f.mail.trim() ? 'tu correo (obligatorio para domicilio)' : 'un correo válido');
    if (st.mod === 'dom' && f.dir.trim().length < 4) er.push('tu dirección'); if (!f.ok) er.push('aceptar el uso de datos'); return er; };
  const commit = st => { (booked[st.day] = booked[st.day] || []).push(st.time); };
  const coin = () => { const c = $('#coinSrc .coin'); return c ? c.cloneNode(true).outerHTML : ''; };
  const svcOf = id => SV.find(x => x.id === id);
  return {$, $$, SV, HOL, MES, DS, HRS, HW, p2, key, today, esc, taken, info, dt, fd, days, WA, newSt, valid, commit, coin, svcOf};
})();
/* selector de opciones */
(() => {
  const opts = {a: ['A', 'Frase'], b: ['B', 'Billetera'], c: ['C', 'Isla']};
  const q = new URLSearchParams(location.search).get('r'), h = (location.hash || '').replace('#', '');
  let cur = opts[q] ? q : opts[h.slice(-1)] && h.startsWith('reservar-') ? h.slice(-1) : 'a';
  const host = document.getElementById('r3'); if (!host) return;
  const bar = document.createElement('nav'); bar.className = 'r3Pick'; bar.setAttribute('aria-label', 'Opciones de reserva');
  bar.innerHTML = '<span>Opción</span>' + Object.entries(opts).map(([k, [l, n]]) => `<button data-o="${k}"><b>${l}</b> ${n}</button>`).join('');
  document.body.appendChild(bar);
  const go = k => { cur = k; bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.o === k)); host.innerHTML = ''; host.className = 'r3Host r3-' + k;
    const f = window['R3' + k.toUpperCase()]; if (f) f(host); };
  bar.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; go(b.dataset.o); host.scrollIntoView({behavior: 'smooth'}); history.replaceState(null, '', '#reservar-' + b.dataset.o); });
  addEventListener('load', () => { go(cur); if (h.startsWith('reservar')) setTimeout(() => host.scrollIntoView(), 300); });
})();
