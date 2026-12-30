// A small pixel person who walks along the line under the header, stops now and then,
// and jumps when clicked.
{
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const system = matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  const isNight = () => (root.dataset.theme ? root.dataset.theme === 'dark' : system.matches);

  const path = document.querySelector('.path');
  const walker = path.querySelector('canvas');
  const p = walker.getContext('2d');
  walker.width = 14; walker.height = 20;
  const HEAD = ['    hhhhh     ', '   hhhhhhh    ', '   hhhffff    ', '   hhfkffk    ', '   hhfffff    ', '    fffff     '];
  const BODY = ['   bsssss     ', '  bbssssss    ', '  bbssssss    ', '  bbssssss    ', '  bbsssssf    ', '   bsssss     '];
  const LEGS = {
    stand: ['    ppppp     ', '    pp pp     ', '    pp pp     ', '    pp pp     ', '    ooooo     '],
    a: ['    ppppp     ', '   ppp ppp    ', '   pp   pp    ', '  pp    pp    ', '  oo    ooo   '],
    b: ['    ppppp     ', '    pppp      ', '     ppp      ', '    pp pp     ', '    oo ooo    '],
  };
  let x = 40, dir = 1, mode = 'walk', until = 5000, hop = -1e9, last = 0;
  function step(t) {
    const dt = Math.min(200, t - last); last = t;
    const max = path.clientWidth - 34;
    if (t > until) {
      if (mode === 'walk') { mode = 'stand'; until = t + 1200 + Math.random() * 1800; }
      else { mode = 'walk'; until = t + 5000 + Math.random() * 7000; if (Math.random() < 0.35) dir = -dir; }
    }
    if (mode === 'walk') x += dir * dt * 0.026;
    if (x > max) { x = max; dir = -1; } else if (x < 0) { x = 0; dir = 1; }
    const night = isNight();
    const colors = { h: night ? '#6b4a3c' : '#2c211e', f: '#c98d62', k: '#1b1413', s: '#e4573d', b: night ? '#7d93b8' : '#3d5a80', p: night ? '#8f9bb3' : '#38465f', o: night ? '#e8e4da' : '#1f242e' };
    const legs = mode === 'walk' ? ['a', 'stand', 'b', 'stand'][Math.floor(t / 130) % 4] : 'stand';
    p.clearRect(0, 0, 14, 20);
    [...HEAD, ...BODY, ...LEGS[legs]].forEach((row, j) => [...row].forEach((k, i) => { if (colors[k]) { p.fillStyle = colors[k]; p.fillRect(i, j + 3, 1, 1); } }));
    const jump = (t - hop) / 420, up = jump >= 0 && jump <= 1 ? Math.sin(jump * Math.PI) * 20 : 0;
    walker.style.transform = `translate(${Math.round(x)}px,${-Math.round(up)}px) scaleX(${dir})`;
  }
  walker.addEventListener('click', () => { hop = performance.now(); });

  let visible = true;
  function loop(t) {
    if (visible && !still.matches) step(t);
    requestAnimationFrame(loop);
  }
  const redraw = () => step(performance.now());
  new MutationObserver(redraw).observe(root, { attributeFilter: ['data-theme'] });
  system.addEventListener('change', redraw);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(path);
  redraw();
  requestAnimationFrame(loop);
}
