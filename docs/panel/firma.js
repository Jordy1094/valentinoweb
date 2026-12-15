/* Firma VALENTINO que se escribe sola: la misma de la cabecera de la página principal */
(() => {
  const SVG = "<svg class=\"firma\" viewBox=\"0 0 820 150\" role=\"img\" aria-label=\"Valentino\"><defs><linearGradient id=\"fGold\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#FFF4CC\"/><stop offset=\".25\" stop-color=\"#D9B86A\"/><stop offset=\".5\" stop-color=\"#9C7A33\"/><stop offset=\".72\" stop-color=\"#F0DCA0\"/><stop offset=\"1\" stop-color=\"#B08D45\"/></linearGradient><linearGradient id=\"fGreen\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#23907B\"/><stop offset=\".55\" stop-color=\"#0E6656\"/><stop offset=\"1\" stop-color=\"#06372F\"/></linearGradient><linearGradient id=\"fSheen\" x1=\"0\" x2=\"1\"><stop offset=\"0\" stop-color=\"#fff\" stop-opacity=\"0\"/><stop offset=\".5\" stop-color=\"#fff\" stop-opacity=\".75\"/><stop offset=\"1\" stop-color=\"#fff\" stop-opacity=\"0\"/></linearGradient><linearGradient id=\"fSw\" x1=\"0\" x2=\"1\"><stop offset=\"0\" stop-color=\"#C9A458\" stop-opacity=\"0\"/><stop offset=\".2\" stop-color=\"#B08D45\"/><stop offset=\".55\" stop-color=\"#F3DFA6\"/><stop offset=\".85\" stop-color=\"#C9A458\"/><stop offset=\"1\" stop-color=\"#C9A458\" stop-opacity=\"0\"/></linearGradient><clipPath id=\"fClip\"><text class=\"t\" x=\"30\" y=\"98\" textLength=\"760\" lengthAdjust=\"spacing\">VALENTINO</text></clipPath></defs><text class=\"t dp\" x=\"30\" y=\"102\" textLength=\"760\" lengthAdjust=\"spacing\">VALENTINO</text><text class=\"t mn\" x=\"30\" y=\"98\" textLength=\"760\" lengthAdjust=\"spacing\">VALENTINO</text><g clip-path=\"url(#fClip)\"><rect class=\"sh\" x=\"-200\" y=\"0\" width=\"150\" height=\"150\" fill=\"url(#fSheen)\" transform=\"skewX(-20)\"/></g><path class=\"sw\" d=\"M40 128C210 112 400 142 590 124S760 112 792 102\"/></svg>";
  function mount(host) {
    host.innerHTML = SVG;
    const f = host.querySelector('.firma'), mn = f.querySelector('.mn'), dp = f.querySelector('.dp'), sh = f.querySelector('.sh'), sw = f.querySelector('.sw'), L = sw.getTotalLength();
    const shine = (d = 0) => sh.animate([{transform: 'skewX(-20deg) translateX(0)'}, {transform: 'skewX(-20deg) translateX(1180px)'}], {duration: 1500, delay: d, easing: 'cubic-bezier(.5,0,.3,1)'});
    const draw = () => { mn.style.strokeDasharray = '1100'; sw.style.strokeDasharray = L;
      mn.animate([{strokeDashoffset: 1100, fillOpacity: 0}, {strokeDashoffset: 0, fillOpacity: 0, offset: .62}, {strokeDashoffset: 0, fillOpacity: 1}], {duration: 3200, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'both'});
      dp.animate([{opacity: 0}, {opacity: 0, offset: .7}, {opacity: .55}], {duration: 3200, fill: 'both'});
      sw.animate([{strokeDashoffset: L}, {strokeDashoffset: L, offset: .6}, {strokeDashoffset: 0}], {duration: 3600, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'both'});
      shine(3300); };
    let lastD = performance.now() + 9e9;
    const start = () => setTimeout(() => { lastD = performance.now(); draw(); }, 300);
    document.readyState === 'complete' ? start() : addEventListener('load', start);
    host.addEventListener('pointerenter', () => { if (performance.now() - lastD > 4600) { lastD = performance.now(); draw(); } });
    setInterval(() => { if (!document.hidden && f.isConnected && performance.now() - lastD > 6000) shine(); }, 7000);
  }
  document.querySelectorAll('[data-firma]').forEach(mount);
})();
