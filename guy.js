// The little person travels around the device: along the top edge, down the cable on a zipline,
// over the tag, across the red wire (which sags under him), along the display, then off the
// big button and back up. Point at a part and he jumps there. Click him and he gets a shock.
{
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const system = matchMedia('(prefers-color-scheme: dark)');
  const guy = document.querySelector('.guy'), p = guy.getContext('2d');
  const button = document.querySelector('.projects'), reds = document.querySelectorAll('.wires .red');

  // Places, in the device's own coordinates. z keeps his feet on the right layer when it tilts.
  const mix = (a, b, t) => a + (b - a) * t;
  const line = (x1, y1, x2, y2, z) => ({ len: Math.hypot(x2 - x1, y2 - y1), at: (t) => [mix(x1, x2, t), mix(y1, y2, t), z] });
  const curve = (c, z1, z2, dip = () => 0) => ({
    len: 330,
    at: (t) => {
      const u = 1 - t, b = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      return [b.reduce((s, k, i) => s + k * c[i][0], 0), b.reduce((s, k, i) => s + k * (c[i][1] + (i % 3 ? dip() : 0)), 0), mix(z1, z2, t)];
    },
  });
  let sag = 0;
  const RED = [[352, 480], [420, 510], [470, 330], [545, 402]];
  const top = line(116, 76, 478, 76, 6), cable = curve([[486, 100], [590, 70], [700, 210], [665, 383]], 28, 48);
  const tag = line(672, 362, 552, 343, 46), red = curve(RED, 30, 47, () => sag);
  const lcd = line(440, 524, 326, 524, 26), screen = line(230, 116, 140, 116, 24), cap = [201, 332, 33], chip = [410, 315, 20];

  // The loop. Each step says how he moves and where he ends up.
  const route = [
    { name: 'top', on: top, pose: 'walk', speed: 70 },
    { on: cable, pose: 'zip', ms: 1500 },
    { jump: tag.at(0), ms: 300, high: 18 },
    { name: 'tag', on: tag, pose: 'walk', speed: 60 },
    { on: red, pose: 'balance', from: 1, to: 0.36, ms: 4200 },
    { jump: lcd.at(0), ms: 420, high: 26 },
    { name: 'lcd', on: lcd, pose: 'walk', speed: 70 },
    { jump: cap, ms: 620, high: 60 },
    { name: 'button', stomp: true, ms: 260 },
    { jump: screen.at(0), ms: 780, high: 70, spin: true },
    { name: 'screen', on: screen, pose: 'walk', speed: 60 },
    { jump: top.at(0), ms: 420, high: 34 },
  ];
  const visit = { face: ['screen', screen.at(0.3)], light: ['top', top.at(0.87)], projects: ['button', cap], chip: ['lcd', chip], lcd: ['lcd', lcd.at(0.6)], links: ['tag', tag.at(0.4)] };

  let step = 0, begun = 0, pos = top.at(0), dir = 1, tour = true, trip = null, rest = 0, shock = -1e9, last = 0, spot = null;
  const start = (i, t) => { step = i % route.length; begun = t; trip = pos; };
  const arc = (a, b, k, high) => [mix(a[0], b[0], k), mix(a[1], b[1], k) - Math.sin(k * Math.PI) * high, mix(Math.max(a[2], 48 * (k > 0 && k < 1)), b[2], k)];

  function tick(t) {
    const dt = Math.min(60, t - last), before = pos[0];
    last = t;
    let pose = 'stand', turn = 0, weight = 0;
    const s = route[step];
    if (!tour) {
      const k = Math.min(1, (t - begun) / 460);
      pos = arc(trip, rest, k, 34 + Math.hypot(rest[0] - trip[0], rest[1] - trip[1]) * 0.16);
      pose = k < 1 ? 'jump' : Math.floor((t - begun) / 260) % 6 < 3 ? 'wave' : 'stand';
      button.classList.toggle('stomp', k >= 1 && rest === cap);
    } else if (s.on) {
      const ms = s.ms || (s.on.len / s.speed) * 1000, k = Math.min(1, (t - begun) / ms);
      const e = s.pose === 'zip' ? k * k * (3 - 2 * k) : k;
      pos = s.on.at(mix(s.from ?? 0, s.to ?? 1, e));
      pose = s.pose;
      if (pose === 'balance') { weight = Math.sin(Math.min(1, k * 1.15) * Math.PI) * 24; turn = Math.sin(t / 170) * 7; }
      if (pose === 'zip') turn = Math.sin(k * Math.PI) * -16;
      if (k >= 1) start(step + 1, t);
    } else if (s.jump) {
      const k = Math.min(1, (t - begun) / s.ms);
      pos = arc(trip, s.jump, k, s.high);
      pose = 'jump';
      if (s.spin) turn = k * 360;
      if (k >= 1) start(step + 1, t);
    } else {
      pose = 'crouch';
      button.classList.add('stomp');
      if (t - begun > s.ms) { button.classList.remove('stomp'); start(step + 1, t); }
    }
    // The wire bends under his weight and springs back.
    sag += (weight - sag) * Math.min(1, dt / 90);
    const d = `M352 480C420 ${(510 + sag).toFixed(1)} 470 ${(330 + sag).toFixed(1)} 545 402`;
    reds.forEach((r) => r.setAttribute('d', d));
    if (Math.abs(pos[0] - before) > 0.05) dir = pos[0] > before ? 1 : -1;
    draw(t, pose);
    const lift = pose === 'zip' ? 62 : 0;
    guy.style.transformOrigin = pose === 'zip' ? '50% 0' : pose === 'jump' ? '50% 55%' : '50% 100%';
    guy.style.transform = `translate3d(${pos[0].toFixed(1)}px,${(pos[1] + lift - (t - shock < 380 ? Math.sin(((t - shock) / 380) * Math.PI) * 26 : 0)).toFixed(1)}px,${pos[2].toFixed(1)}px) rotate(${turn.toFixed(1)}deg) scaleX(${dir})`;
  }

  const HEAD = ['    hhhhh     ', '   hhhhhhh    ', '   hhhffff    ', '   hhfkffk    ', '   hhfffff    ', '    fffff     '];
  const BODY = ['   bsssss     ', '  bbssssss    ', '  bbssssss    ', '  bbssssss    ', '  bbsssssf    ', '   bsssss     '];
  const NOARM = ['   bsssss     ', '  bbsssss     ', '  bbsssss     ', '  bbsssss     ', '  bbsssss     ', '   bsssss     '];
  const LEGS = {
    stand: ['    ppppp     ', '    pp pp     ', '    pp pp     ', '    pp pp     ', '    ooooo     '],
    a: ['    ppppp     ', '   ppp ppp    ', '   pp   pp    ', '  pp    pp    ', '  oo    ooo   '],
    b: ['    ppppp     ', '    pppp      ', '     ppp      ', '    pp pp     ', '    oo ooo    '],
    tuck: ['    pppppp    ', '    pp  ppo   ', '    pp   oo   ', '    ooo       ', '              '],
  };
  const ARMS = {   // [x, y, width, height, colour]
    zip: [[8, 0, 2, 2, 'f'], [8, 2, 2, 8, 's']],
    balance: [[0, 10, 1, 1, 'f'], [1, 10, 3, 1, 's'], [9, 10, 4, 1, 's'], [13, 10, 1, 1, 'f']],
    jump: [[1, 7, 2, 1, 'f'], [2, 8, 2, 2, 's'], [10, 7, 2, 1, 'f'], [9, 8, 2, 2, 's']],
    wave: [[11, 5, 2, 2, 'f'], [10, 7, 2, 3, 's']],
  };
  function draw(t, pose) {
    const night = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === 'dark' : system.matches;
    const c = { h: night ? '#6b4a3c' : '#2c211e', f: '#c98d62', k: '#1b1413', s: '#e4573d', b: night ? '#7d93b8' : '#3d5a80', p: night ? '#8f9bb3' : '#38465f', o: night ? '#e8e4da' : '#1f242e' };
    if (t - shock < 380 && Math.floor((t - shock) / 60) % 2 === 0) for (const k in c) c[k] = k === 'k' ? '#1b1413' : '#ffc53d';
    const moving = pose === 'walk' || pose === 'balance', arms = ARMS[pose];
    const legs = moving ? ['a', 'stand', 'b', 'stand'][Math.floor(t / (pose === 'walk' ? 120 : 190)) % 4] : pose === 'jump' || pose === 'zip' ? 'tuck' : 'stand';
    const down = pose === 'crouch' ? 2 : 0;
    p.clearRect(0, 0, 14, 20);
    [...HEAD, ...(arms ? NOARM : BODY), ...LEGS[legs]].forEach((row, j) => {
      if (down && (j === 9 || j === 10)) return;
      [...row].forEach((k, i) => { if (c[k]) { p.fillStyle = c[k]; p.fillRect(i, j + 3 + (j < 9 ? down : 0), 1, 1); } });
    });
    (arms || []).forEach(([x, y, w, h, k]) => { p.fillStyle = c[k]; p.fillRect(x, y, w, h); });
  }

  // Go to whatever is being pointed at, then carry on from there.
  addEventListener('look', (e) => {
    if (still.matches) return;
    const t = performance.now(), to = visit[e.detail];
    button.classList.remove('stomp');
    if (to) { tour = false; trip = pos; rest = to[1]; begun = t; spot = to[0]; }
    else if (!tour) {
      tour = true;
      const i = route.findIndex((r) => r.name === spot);
      // Hop back to the start of that stretch and continue the loop.
      start((i + route.length - 1) % route.length, t);
      if (!route[step].jump) { start(i, t); }
    }
  });
  guy.addEventListener('click', () => { shock = performance.now(); });

  let visible = true, ready = false;
  function loop(t) {
    if (!ready) { if (!document.documentElement.classList.contains('intro')) { ready = true; last = t; pos = [130, -160, 6]; start(route.length - 1, t); } }
    else if (visible && !still.matches && guy.offsetParent) { if (t - last > 500) begun += t - last; tick(t); }
    requestAnimationFrame(loop);
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(document.querySelector('.bench'));
  draw(0, 'stand');
  requestAnimationFrame(loop);
}
