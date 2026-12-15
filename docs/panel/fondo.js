/* Fondo de la entrada: video del consultorio si existe; si no, fotos que pasan despacio */
(() => {
  const box = document.querySelector('.lVid'); if (!box) return;
  const v = box.querySelector('video'), ph = [...box.querySelectorAll('i')], G = window.gsap;
  const fotos = () => { if (!G || !ph.length) return; let k = 0; G.set(ph, {opacity: 0}); G.set(ph[0], {opacity: 1});
    const paso = () => { const a = ph[k], b = ph[(k + 1) % ph.length]; G.fromTo(b, {opacity: 0, scale: 1.12, xPercent: -2}, {opacity: 1, scale: 1.02, xPercent: 2, duration: 2.2, ease: 'sine.inOut'}); G.to(a, {opacity: 0, duration: 2.2, ease: 'sine.inOut'}); k = (k + 1) % ph.length; };
    G.fromTo(ph[0], {scale: 1.12}, {scale: 1.02, duration: 7, ease: 'none'}); setInterval(paso, 6000); };
  const src = box.dataset.video || '../s/consultorio.mp4';
  fetch(src, {method: 'HEAD'}).then(r => { if (!r.ok) throw 0; v.src = src; v.play().catch(() => {}); box.classList.add('hasV'); }).catch(fotos);
})();
