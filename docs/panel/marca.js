/* Tablero de llegadas: cada ficha pasa por varias letras hasta formar VALENTINO */
(() => {
  const WORD = 'VALENTINO', ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', rnd = () => ABC[Math.floor(Math.random() * 26)];
  const boards = [...document.querySelectorAll('[data-board]')];
  boards.forEach(b => { b.innerHTML = [...WORD].map(c => `<i class="fl"><s>${c}</s></i>`).join(''); });
  function play() {
    boards.forEach(b => { if (!b.offsetParent) return; [...b.querySelectorAll('.fl s')].forEach((el, i) => {
      const fin = WORD[i], n = 6 + i * 2; let k = 0; el.textContent = rnd();
      const step = () => { el.animate([{transform: 'rotateX(0)'}, {transform: 'rotateX(-90deg)', offset: .5}, {transform: 'rotateX(0)'}], {duration: 70});
        el.textContent = ++k >= n ? fin : rnd();
        if (k < n) setTimeout(step, 55); else el.animate([{color: '#FFF6D6', textShadow: '0 0 10px #F3DFA5'}, {color: '#F1D995', textShadow: '0 0 0 transparent'}], {duration: 600}); };
      setTimeout(step, i * 40); }); });
  }
  let last = 0; const go = () => { if (Date.now() - last < 2500) return; last = Date.now(); play(); };
  const start = () => setTimeout(go, 250);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(start);
  // al entrar al panel (la cabecera aparece) y cada 45 s
  new MutationObserver(() => { if (document.body.classList.contains('in')) go(); }).observe(document.body, {attributes: true, attributeFilter: ['class']});
  setInterval(() => { if (!document.hidden) go(); }, 45000);
  boards.forEach(b => b.addEventListener('pointerenter', go));
})();
