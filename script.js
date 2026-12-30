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
function tick() {
  const [h, m, s] = read({ hour: '2-digit', minute: '2-digit', second: '2-digit' }).split(':').map(Number);
  const two = (n) => String(n).padStart(2, '0');
  $('.l1').textContent = `ASSAM ${two(h)}:${two(m)}:${two(s)}`;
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
  root.dataset.theme = isDark() ? 'light' : 'dark';
  try { localStorage.setItem('theme', root.dataset.theme); } catch {}
  syncTheme();
});
system.addEventListener('change', syncTheme);
syncTheme();

// The projects screen: the red button grows until it fills the page.
const flood = $('.flood');
let turning = Promise.resolve();
async function show(open, animate) {
  if (work.hidden === !open) return;
  const from = (open ? parts.projects : $('.back')).getBoundingClientRect();
  const move = animate && !still.matches;
  if (move) {
    root.style.setProperty('--fx', from.left + from.width / 2 + 'px');
    root.style.setProperty('--fy', from.top + from.height / 2 + 'px');
    const big = Math.hypot(innerWidth, innerHeight) / 9;
    await flood.animate([{ transform: 'scale(0)' }, { transform: `scale(${big})` }], { duration: 480, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' }).finished;
  }
  focus(null);
  work.hidden = !open;
  home.hidden = open;
  scrollTo(0, 0);
  if (open) $('h2', work).focus({ preventScroll: true }); else size();
  if (move) await flood.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: 'ease-out' }).finished;
  flood.getAnimations().forEach((a) => a.cancel());
}
const route = (animate) => { turning = turning.then(() => show(location.hash === '#projects', animate)); };
addEventListener('hashchange', () => route(true));

// Intro.
async function intro() {
  const drawn = [$('.board'), ...Object.values(parts), $('.wires')];
  const seen = (() => { try { const s = sessionStorage.getItem('seen'); sessionStorage.setItem('seen', '1'); return s; } catch { return null; } })();
  if (still.matches || seen || location.hash === '#projects') { root.classList.remove('intro'); return; }
  const shapes = drawn.flatMap((d) => $$('rect,circle,path', d));
  shapes.forEach((s, i) => { s.setAttribute('pathLength', 1); s.style.animationDelay = (i % 24) * 16 + 'ms'; });
  drawn.forEach((d) => d.classList.add('draft', 'pen'));
  await wait(1350);
  drawn.forEach((d) => d.classList.remove('pen'));
  shapes.forEach((s) => { s.removeAttribute('pathLength'); s.style.animationDelay = ''; });
  for (const d of drawn) {
    d.classList.add('fill');
    d.classList.remove('draft');
    if (d.classList.contains('part')) d.animate([{ scale: 0.9 }, { scale: 1.05, offset: 0.5 }, { scale: 1 }], { duration: 380, easing: 'ease-out' });
    await wait(95);
  }
  await wait(260);
  root.classList.remove('intro');
  drawn.forEach((d) => d.classList.remove('fill'));
}
route(false);
intro();
