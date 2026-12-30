const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const bench = $('.bench'), fit = $('.fit'), rig = $('.rig'), home = $('.home'), work = $('.work');
const parts = Object.fromEntries($$('.part').map((p) => [p.dataset.part, p]));

// Fit the device to its half of the page.
function size() {
  const { width, height, left } = bench.getBoundingClientRect();
  if (!width) return;
  fit.style.setProperty('--k', Math.min(width / 740, height / 750, 1.25).toFixed(3));
  root.style.setProperty('--mid', innerWidth > 900 ? `${innerWidth / 2 - (left + width / 2)}px` : '0px');
}
new ResizeObserver(size).observe(bench);
size();

// The device leans towards the pointer and the face looks at it.
const gaze = $('.gaze');
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || still.matches || home.hidden) return;
  const b = bench.getBoundingClientRect();
  const x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5;
  goal = [4 - Math.max(-0.7, Math.min(0.7, y)) * 14, -9 + Math.max(-1, Math.min(0.7, x)) * 18];
  const f = parts.face.getBoundingClientRect();
  const dx = e.clientX - f.left - f.width / 2, dy = e.clientY - f.top - f.height / 2, far = Math.hypot(dx, dy) || 1, reach = Math.min(1, far / 220);
  gaze.style.transform = `translate(${(dx / far) * 26 * reach}px,${(dy / far) * 13 * reach}px)`;
  lean();
}, { passive: true });
let goal = [4, -9], now = [4, -9], leaning = false;
function lean() {
  if (leaning) return;
  leaning = true;
  requestAnimationFrame(function step() {
    now = now.map((v, i) => v + (goal[i] - v) * 0.12);
    rig.style.setProperty('--rx', now[0].toFixed(2) + 'deg');
    rig.style.setProperty('--ry', now[1].toFixed(2) + 'deg');
    if (Math.abs(goal[0] - now[0]) + Math.abs(goal[1] - now[1]) > 0.03) requestAnimationFrame(step); else leaning = false;
  });
}

// Pointing at a part keeps its colour, greys the rest and opens its card.
const pops = Object.fromEntries($$('.pop').map((p) => [p.dataset.for, p]));
const tip = $('.tip'), tips = { face: 'Press me', light: 'Light or dark', projects: 'Open projects' };
let hot = null, leaving = 0;
function place(name) {
  const pop = pops[name];
  const b = bench.getBoundingClientRect(), p = parts[name].getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  const mid = p.left - b.left + p.width / 2, room = innerWidth > 900 ? 66 * fit.style.getPropertyValue('--k') : 0, above = p.top - b.top - h - 12 - room; // room for the person standing on the part
  const below = p.bottom - b.top + 12, side = above <= 8 && below + h > b.height - 8;
  // Above if it fits, then below, then beside the part, so a card never covers what opened it.
  const beside = p.left - b.left - w - 12 > 0 ? p.left - b.left - w - 12 : p.right - b.left + 12;
  const x = Math.max(8, Math.min(b.width - w - 8, side ? beside : mid - w / 2));
  const y = above > 8 ? above : side ? Math.max(8, Math.min(b.height - h - 8, p.top - b.top + p.height / 2 - h / 2)) : below;
  pop.style.setProperty('--x', x + 'px');
  pop.style.setProperty('--y', y + 'px');
  pop.style.setProperty('--ox', mid - x + 'px');
  pop.style.setProperty('--oy', above > 8 ? '100%' : '0%');
}
function focus(name) {
  clearTimeout(leaving);
  if (name === hot) return;
  hot = name;
  rig.classList.toggle('focus', !!name);
  dispatchEvent(new CustomEvent('look', { detail: name }));
  for (const [k, el] of Object.entries(parts)) {
    el.classList.toggle('hot', k === name);
    if (pops[k]) { if (k === name) place(k); pops[k].classList.toggle('on', k === name); el.setAttribute('aria-expanded', k === name); }
  }
  $('.wires').classList.toggle('hot', name === 'links');
  tip.textContent = tips[name] || tip.textContent;
  tip.classList.toggle('on', name in tips);
}
const leave = () => { clearTimeout(leaving); leaving = setTimeout(() => focus(null), 160); };
for (const [name, el] of Object.entries(parts)) {
  el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') focus(name); });
  el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') leave(); });
  el.addEventListener('focus', () => { if (el.matches(':focus-visible')) focus(name); });
  if (pops[name]) {
    el.addEventListener('click', (e) => { if (e.pointerType !== 'mouse' && hot === name && e.detail) focus(null); else focus(name); });
    pops[name].addEventListener('pointerenter', () => clearTimeout(leaving));
    pops[name].addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') leave(); });
  }
}
bench.addEventListener('pointermove', (e) => {
  const b = bench.getBoundingClientRect();
  tip.style.setProperty('--tx', e.clientX - b.left + 'px');
  tip.style.setProperty('--ty', e.clientY - b.top + 'px');
});
addEventListener('keydown', (e) => { if (e.key === 'Escape') focus(null); });
addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' && !e.target.closest('.part,.pop,.with')) focus(null); });
$$('[data-lights]').forEach((b) => {
  b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { focus(b.dataset.lights); tip.classList.remove('on'); } });
  b.addEventListener('pointerleave', leave);
  b.addEventListener('click', () => { focus(b.dataset.lights); tip.classList.remove('on'); });
});

// The face gets dizzy when pressed.
let better = 0;
parts.face.addEventListener('click', () => {
  parts.face.classList.remove('hurt');
  parts.face.offsetWidth;
  parts.face.classList.add('hurt');
  tip.classList.remove('on');
  clearTimeout(better);
  better = setTimeout(() => parts.face.classList.remove('hurt'), 2600);
});

// Clock, always in Indian time.
const read = (opts) => new Date().toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', ...opts });
let line1 = '', typing = 0;
function tick() {
  const [h, m, s] = read({ hour: '2-digit', minute: '2-digit', second: '2-digit' }).split(':').map(Number);
  const two = (n) => String(n).padStart(2, '0');
  line1 = `ASSAM ${two(h)}:${two(m)}:${two(s)}`;
  if (!typing) $('.l1').textContent = line1;
  $('.now').textContent = `${two(h)}:${two(m)}`;
  $('.day').textContent = read({ weekday: 'long', day: 'numeric', month: 'short' });
  $('.clock .h').setAttribute('transform', `rotate(${h * 30 + m / 2} 50 50)`);
  $('.clock .m').setAttribute('transform', `rotate(${m * 6} 50 50)`);
  $('.clock .s').setAttribute('transform', `rotate(${s * 6} 50 50)`);
}
tick();
setInterval(tick, 1000);

const copy = $('.copy'), address = $('span', copy).textContent;
copy.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(address); } catch { location.href = 'mailto:' + address; return; }
  copy.classList.add('done');
  $('span', copy).textContent = 'Copied';
  await wait(1500);
  copy.classList.remove('done');
  $('span', copy).textContent = address;
});

// Theme: follows the device until the switch is used, then remembers.
const system = matchMedia('(prefers-color-scheme: dark)');
const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : system.matches);
const syncTheme = () => { parts.light.setAttribute('aria-pressed', isDark()); root.classList.toggle('dark', isDark()); };
parts.light.addEventListener('click', () => {
  const flip = () => {
    root.dataset.theme = isDark() ? 'light' : 'dark';
    try { localStorage.setItem('theme', root.dataset.theme); } catch {}
    syncTheme();
  };
  if (!document.startViewTransition || still.matches) { flip(); return; }
  // The new theme spreads out from the LED.
  const b = $('.bulb').getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(flip).ready.then(() => root.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
    { duration: 620, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
});
system.addEventListener('change', syncTheme);
syncTheme();

// The projects screen: the red button grows until it fills the page.
const flood = $('.flood');
// Projects slide open as they come into view.
const reveal = new IntersectionObserver((all) => all.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add('seen'); reveal.unobserve(e.target); }
}), { threshold: 0.18 });
const openTip = $('.open-tip');
$$('.shot').forEach((shot) => {
  shot.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const r = shot.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    openTip.style.transform = `translate(${e.clientX - 32}px,${e.clientY - 20}px)`;
    openTip.classList.add('on');
    if (!still.matches) shot.style.transform = `perspective(1100px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg)`;
  });
  shot.addEventListener('pointerleave', () => {
    openTip.classList.remove('on');
    shot.animate([{ transform: shot.style.transform || 'none' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' });
    shot.style.transform = '';
  });
});

let turning = Promise.resolve();
async function show(open, animate) {
  if (work.hidden === !open) return;
  const from = (open ? parts.projects : $('.work .back')).getBoundingClientRect();
  const move = animate && !still.matches;
  if (move) {
    if (open) { parts.projects.classList.add('pressed'); await wait(170); }
    root.style.setProperty('--fx', from.left + from.width / 2 + 'px');
    root.style.setProperty('--fy', from.top + from.height / 2 + 'px');
    const big = Math.hypot(innerWidth, innerHeight) / 9;
    await flood.animate([{ transform: 'scale(0)' }, { transform: `scale(${big})` }], { duration: 480, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' }).finished;
  }
  focus(null);
  work.hidden = !open;
  home.hidden = open;
  scrollTo(0, 0);
  parts.projects.classList.remove('pressed');
  $$('article').forEach((el) => { el.classList.remove('seen'); if (open) reveal.observe(el); });
  $('.open-tip').classList.remove('on');
  if (open) $('h2', work).focus({ preventScroll: true }); else size();
  if (move) await flood.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: 'ease-out' }).finished;
  flood.getAnimations().forEach((a) => a.cancel());
}
const route = (animate) => { turning = turning.then(() => show(location.hash === '#projects', animate)); };
addEventListener('hashchange', () => route(true));

// Small things that happen when a part gets attention.
const label = $('.chip text'), word = label.textContent;
let scrambling = 0;
addEventListener('look', (e) => {
  clearInterval(scrambling);
  label.textContent = word;
  if (still.matches) return;
  if (e.detail === 'chip') {
    let n = 0;
    scrambling = setInterval(() => {
      n += 0.7;
      label.textContent = [...word].map((c, i) => (i < n ? c : '01#%*+=/'[Math.floor(Math.random() * 8)])).join('');
      if (n >= word.length) { label.textContent = word; clearInterval(scrambling); }
    }, 32);
  }
  clearInterval(typing);
  typing = 0;
  $('.l1').classList.remove('typing');
  if (e.detail === 'lcd') {
    let n = 0;
    $('.l1').classList.add('typing');
    typing = setInterval(() => {
      $('.l1').textContent = line1.slice(0, ++n);
      if (n >= line1.length) { clearInterval(typing); typing = 0; $('.l1').classList.remove('typing'); }
    }, 38);
  }
});

// The face falls asleep when nothing happens for a while.
let nap = 0;
const awake = () => { clearTimeout(nap); parts.face.classList.remove('sleep'); nap = setTimeout(() => parts.face.classList.add('sleep'), 15000); };
['pointermove', 'pointerdown', 'keydown', 'scroll'].forEach((n) => addEventListener(n, awake, { passive: true }));
awake();

// Pressing the bare board spins it right round.
$('.board').addEventListener('click', () => {
  if (still.matches || rig.dataset.busy) return;
  rig.dataset.busy = '1';
  rig.animate([{ '--spin': '0deg' }, { '--spin': '360deg' }], { duration: 1300, easing: 'cubic-bezier(.5,0,.2,1)' }).finished.finally(() => delete rig.dataset.busy);
});

// Intro. Any click, key or scroll skips it.
async function intro() {
  const drawn = [$('.board'), ...Object.values(parts), $('.wires')];
  const seen = (() => { try { const s = sessionStorage.getItem('seen'); sessionStorage.setItem('seen', '1'); return s; } catch { return null; } })();
  const finish = () => {
    drawn.forEach((d) => d.classList.remove('draft', 'pen', 'fill'));
    root.classList.remove('intro', 'build', 'solid');
  };
  if (still.matches || seen || location.hash === '#projects') { finish(); return; }

  let skipped = false, skip;
  const skipping = new Promise((r) => { skip = () => { skipped = true; r(); }; });
  ['pointerdown', 'keydown', 'wheel'].forEach((n) => addEventListener(n, skip, { once: true, passive: true }));
  const beat = (ms) => (skipped ? null : Promise.race([wait(ms), skipping]));
  const running = [];
  const play = (el, frames, opts) => { const a = el.animate(frames, { fill: 'forwards', ...opts }); running.push(a); return a; };

  // 1. Someone walks in on an empty page, then heads off into the distance.
  const lone = $('.lone');
  play(lone, [{ opacity: 0, transform: 'none' }, { opacity: 1, transform: 'none' }], { duration: 260 });
  await beat(1700);
  play(lone, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'scale(.3)', offset: 0.8 }, { opacity: 0, transform: 'scale(.18)' }], { duration: 620, easing: 'ease-in' });
  await beat(520);

  // 2. The board turns to face us as an exploded blue drawing, and the layers close up.
  const shapes = drawn.flatMap((d) => $$('rect,circle,path', d)).filter((s) => !s.closest('.flow'));
  shapes.forEach((s, i) => { s.setAttribute('pathLength', 1); s.style.animationDelay = (i % 26) * 18 + 'ms'; });
  drawn.forEach((d) => d.classList.add('draft', 'pen'));
  root.classList.add('build');
  play(rig, [{ '--spin': '-88deg', '--ex': 7 }, { '--spin': '-40deg', '--ex': 6, offset: 0.45 }, { '--spin': '0deg', '--ex': 1 }], { duration: 1900, easing: 'cubic-bezier(.35,0,.15,1)' });
  await beat(1500);
  drawn.forEach((d) => d.classList.remove('pen'));
  shapes.forEach((s) => { s.removeAttribute('pathLength'); s.style.animationDelay = ''; });

  // 3. A soldering iron frames each part, and the part fills with colour.
  const frame = $('.frame'), iron = $('.iron');
  let from = [560, 120];
  for (const el of ['face', 'projects', 'light', 'chip', 'lcd', 'links'].map((n) => parts[n])) {
    if (skipped) break;
    const x = el.offsetLeft, y = el.offsetTop, w = el.offsetWidth, h = el.offsetHeight, z = 'translateZ(60px)';
    frame.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;transform-origin:0 0`;
    $('b', frame).textContent = `${w} × ${h}`;
    play(iron, [{ opacity: 1, transform: `translate3d(${from[0]}px,${from[1]}px,62px)` }, { opacity: 1, transform: `translate3d(${x}px,${y}px,62px)`, offset: 0.4 }, { opacity: 1, transform: `translate3d(${x + w}px,${y + h}px,62px)` }], { duration: 330, easing: 'ease-in-out' });
    await beat(130);
    play(frame, [{ opacity: 1, transform: z + ' scale(.05)' }, { opacity: 1, transform: z + ' scale(1)' }], { duration: 200, easing: 'ease-out' });
    await beat(190);
    play($('.spark'), [{ opacity: 1, transform: 'scale(.4)' }, { opacity: 0, transform: 'scale(2.6)' }], { duration: 260 });
    el.classList.add('fill');
    el.classList.remove('draft');
    el.animate([{ scale: 0.92 }, { scale: 1.06, offset: 0.45 }, { scale: 1 }], { duration: 340, easing: 'ease-out' });
    from = [x + w, y + h];
    await beat(95);
  }
  play(frame, [{ opacity: 1, transform: 'translateZ(60px)' }, { opacity: 0, transform: 'translateZ(60px)' }], { duration: 160 });
  play(iron, [{ opacity: 1, transform: `translate3d(${from[0]}px,${from[1]}px,62px)` }, { opacity: 0, transform: `translate3d(${from[0] + 160}px,${from[1] + 160}px,62px)` }], { duration: 320, easing: 'ease-in' });
  [$('.board'), $('.wires')].forEach((d) => { d.classList.add('fill'); d.classList.remove('draft'); });
  root.classList.add('solid');
  await beat(560);

  // 4. It spins aside and the page opens.
  if (!skipped) play(rig, [{ '--spin': '0deg' }, { '--spin': '360deg' }], { duration: 1250, easing: 'cubic-bezier(.55,0,.2,1)' });
  await beat(330);
  finish();
  if (skipped) running.forEach((a) => a.cancel());
  await beat(1000);
  running.forEach((a) => a.cancel());
  for (const icon of $$('.with .ic')) {
    if (skipped || home.hidden) break;
    icon.classList.add('on');
    wait(900).then(() => icon.classList.remove('on'));
    await beat(300);
  }
}
route(false);
intro();
