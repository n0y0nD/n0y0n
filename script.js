const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const bench = $('.bench'), fit = $('.fit'), rig = $('.rig'), home = $('.home'), work = $('.work');
const parts = Object.fromEntries($$('.part').map((p) => [p.dataset.part, p]));

// Fit the device to its half of the page.
function size() {
  const width = bench.offsetWidth, height = bench.offsetHeight, left = bench.offsetLeft; // layout size, so a zoom cannot skew it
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
  if (b.tagName === 'BUTTON') b.addEventListener('click', () => { focus(b.dataset.lights); tip.classList.remove('on'); });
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

// The display types its greeting.
const lines = [$('.l1'), $('.l2')], hello = lines.map((l) => l.textContent);
let typing = 0;
function greet() {
  clearInterval(typing);
  if (still.matches) return;
  let n = 0;
  const all = hello[0].length + hello[1].length;
  const step = () => {
    lines[0].textContent = hello[0].slice(0, n);
    lines[1].textContent = hello[1].slice(0, Math.max(0, n - hello[0].length));
    lines[0].classList.toggle('typing', n < hello[0].length);
    lines[1].classList.toggle('typing', n >= hello[0].length && n < all + 14);
    if (++n > all + 14) clearInterval(typing);
  };
  step();
  typing = setInterval(step, 55);
}
parts.lcd.addEventListener('click', greet);

const copy = $('.copy'), address = $('span', copy).textContent;
copy.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(address); } catch { location.href = 'mailto:' + address; return; }
  copy.classList.add('done');
  $('span', copy).textContent = 'Copied';
  await wait(1500);
  copy.classList.remove('done');
  $('span', copy).textContent = address;
});

// Theme: every visit starts light. Dark is only on once someone turns it on here, and only for that visit.
const mode = $('.mode');
const isDark = () => root.dataset.theme === 'dark';
const syncTheme = () => {
  [parts.light, mode].forEach((b) => b.setAttribute('aria-pressed', isDark()));
  root.classList.toggle('dark', isDark());
};
function switchTheme(from) {
  const flip = () => {
    root.dataset.theme = isDark() ? 'light' : 'dark';
    try { if (isDark()) sessionStorage.setItem('dark', '1'); else sessionStorage.removeItem('dark'); } catch {}
    syncTheme();
  };
  if (!document.startViewTransition || still.matches) { flip(); return; }
  // The new theme spreads out from whatever was pressed.
  const b = from.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(flip).ready.then(() => root.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
    { duration: 620, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
}
parts.light.addEventListener('click', () => switchTheme($('.bulb')));
mode.addEventListener('click', () => switchTheme(mode));
syncTheme();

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
const tube = $('.tube'), tubeText = $('p', tube);
const swap = (open) => {
  focus(null);
  parts.projects.classList.remove('pressed');
  work.hidden = !open;
  home.hidden = open;
  scrollTo(0, 0);
  $$('article').forEach((el) => { el.classList.remove('seen'); if (open) reveal.observe(el); });
  openTip.classList.remove('on');
  if (!open) size();
};
// How to move the page so the device's screen fills the window, and where that screen is now.
function lens() {
  const r = $('.glass').getBoundingClientRect(), k = Math.max(innerWidth / r.width, innerHeight / r.height) * 1.3;
  const x = r.left + r.width / 2, y = r.top + r.height / 2, box = home.getBoundingClientRect();
  return {
    origin: `${x - box.left}px ${y - box.top}px`,
    near: `translate(${innerWidth / 2 - x}px,${innerHeight / 2 - y}px) scale(${k})`,
  };
}
async function type(text, pace) {
  for (let n = 1; n <= text.length; n++) { tubeText.textContent = text.slice(0, n); await wait(pace); }
}
const ease = 'cubic-bezier(.7,0,.25,1)', slit = 'inset(calc(50vh - 2px) 0 calc(100% - 50vh - 2px) 0)', whole = 'inset(0 0 0 0)';
async function show(open, animate) {
  if (work.hidden === !open) return;
  if (!animate || still.matches) { swap(open); if (open) $('h2', work).focus({ preventScroll: true }); return; }
  root.classList.add('flying');
  try {
    if (open) {
      parts.projects.classList.add('pressed');
      parts.face.classList.remove('sleep', 'hurt');
      focus(null);
      tip.classList.remove('on');
      await wait(190);
      const l = lens();
      home.style.transformOrigin = l.origin;
      tube.classList.add('on');
      // Into the screen.
      const dive = home.animate([{ transform: 'none' }, { transform: l.near }], { duration: 760, easing: ease, fill: 'forwards' });
      tube.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1, offset: 0.82 }, { opacity: 1 }], { duration: 760 });
      await dive.finished;
      await type('PROJECTS', 34);
      await wait(130);
      swap(true);
      dive.cancel();
      // The page switches on: a bright line, then the full picture.
      wait(260).then(() => $('article').classList.add('seen'));
      await work.animate([{ clipPath: 'inset(calc(50vh - 2px) 50% calc(100% - 50vh - 2px) 50%)' }, { clipPath: slit }], { duration: 170, easing: 'ease-out' }).finished;
      await work.animate([{ clipPath: slit }, { clipPath: whole }], { duration: 430, easing: 'cubic-bezier(.22,1,.36,1)' }).finished;
      $('h2', work).focus({ preventScroll: true });
    } else {
      // The page switches off, and we pull back out of the screen.
      tube.classList.add('on');
      const y = scrollY, flat = `inset(${y + innerHeight / 2 - 2}px 0 calc(100% - ${y + innerHeight / 2 + 2}px) 0)`, dot = flat.replaceAll(' 0 ', ' 50% ').replace(/ 0\)$/, ' 50%)');
      const off = work.animate([{ clipPath: whole }, { clipPath: flat, offset: 0.68 }, { clipPath: dot }], { duration: 380, easing: 'ease-in', fill: 'forwards' });
      await off.finished;
      swap(false);
      off.cancel();
      const l = lens();
      home.style.transformOrigin = l.origin;
      const out = home.animate([{ transform: l.near }, { transform: 'none' }], { duration: 820, easing: ease });
      tube.animate([{ opacity: 1 }, { opacity: 1, offset: 0.14 }, { opacity: 0, offset: 0.38 }, { opacity: 0 }], { duration: 820, fill: 'forwards' });
      await out.finished;
    }
  } finally {
    tube.getAnimations().forEach((a) => a.cancel());
    tube.classList.remove('on');
    tubeText.textContent = '';
    home.style.transformOrigin = '';
    root.classList.remove('flying');
  }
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
  if (e.detail === 'lcd') greet();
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
  if (still.matches || seen || location.hash === '#projects') { finish(); $('.lone').style.display = 'none'; greet(); return; }

  let skipped = false, skip;
  const skipping = new Promise((r) => { skip = () => { skipped = true; r(); }; });
  ['pointerdown', 'keydown', 'wheel'].forEach((n) => addEventListener(n, skip, { once: true, passive: true }));
  const beat = (ms) => (skipped ? null : Promise.race([wait(ms), skipping]));
  const running = [];
  const play = (el, frames, opts) => { const a = el.animate(frames, { fill: 'forwards', ...opts }); running.push(a); return a; };

  // 1. Someone hauls a wire across the page. The board is on the other end: it slides in behind
  //    them as an exploded blue drawing, turns to face us, and its layers close up.
  const lone = $('.lone'), rope = $('.rope'), grip = $('.grip'), board = $('.board');
  const shapes = drawn.flatMap((d) => $$('rect,circle,path', d)).filter((s) => !s.closest('.flow,.sheen,.sh,defs'));
  shapes.forEach((s, i) => { s.setAttribute('pathLength', 1); s.style.animationDelay = (i % 26) * 16 + 'ms'; });
  drawn.forEach((d) => d.classList.add('draft'));
  const time = 3900, b = bench.getBoundingClientRect(), y = b.top + b.height / 2 - 40, unit = innerWidth / 100;
  const middle = b.left + b.width / 2 + (parseFloat(root.style.getPropertyValue('--mid')) || 0);
  const gap = 58 * unit, x0 = 26 * unit, x1 = middle + gap;
  let shown = false, end = null;
  play(lone, [{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
  const began = performance.now();
  await new Promise((done) => {
    (function pull(t) {
      const k = Math.max(0, Math.min(1, (t - began) / time));
      if (skipped) { done(); return; }
      // Heavy at first, then it gets going. Each step gives a small tug.
      const e = k * k * (1.9 - 0.9 * k) + Math.sin((k * time) / 57.3) * 0.0028 * (1 - k);
      const x = x0 + (x1 - x0) * e;
      lone.style.transform = `translate(${x - 42}px,${y - 60}px)`;
      fit.style.translate = `calc(var(--mid,0px) + ${(x - x1).toFixed(1)}px) 0`;
      if (!shown && k > 0.4) {
        shown = true;
        drawn.forEach((d) => d.classList.add('pen'));
        root.classList.add('build');
        play(rig, [{ '--spin': '-84deg', '--ex': 7 }, { '--spin': '-34deg', '--ex': 5.5, offset: 0.5 }, { '--spin': '0deg', '--ex': 1 }], { duration: time * 0.6 + 250, easing: 'cubic-bezier(.35,0,.25,1)' });
      }
      const g = grip.getBoundingClientRect(), r = board.getBoundingClientRect();
      const tx = shown ? r.right - 8 : x - gap, ty = shown ? r.top + r.height * 0.42 : y;
      const slack = 9 + Math.sin(t / 60) * 4;
      end = [g.left, g.top, tx, ty];
      rope.setAttribute('d', `M${tx.toFixed(1)} ${ty.toFixed(1)}Q${((tx + g.left) / 2).toFixed(1)} ${((ty + g.top) / 2 + slack).toFixed(1)} ${g.left.toFixed(1)} ${g.top.toFixed(1)}`);
      if (k < 1) requestAnimationFrame(pull); else done();
    })(began);
  });
  fit.style.translate = '';
  lone.style.display = 'none';
  // The wire is let go and whips back to the board.
  if (skipped || !end) rope.removeAttribute('d');
  else {
    const t0 = performance.now(), [gx, gy, tx, ty] = end;
    (function snap(t) {
      const k = Math.max(0, Math.min(1, (t - t0) / 260)), x = gx + (tx - gx) * k * k;
      rope.setAttribute('d', `M${tx} ${ty}Q${(tx + x) / 2} ${ty + 70 * Math.sin(k * 3.1)} ${x} ${gy + (ty - gy) * k}`);
      if (k < 1) requestAnimationFrame(snap); else rope.removeAttribute('d');
    })(t0);
  }
  await beat(260);
  drawn.forEach((d) => d.classList.remove('pen'));
  shapes.forEach((s) => { s.removeAttribute('pathLength'); s.style.animationDelay = ''; });

  // 2. A soldering iron frames each part, and the part fills with colour.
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

  // 3. It spins aside and the page opens.
  if (!skipped) play(rig, [{ '--spin': '0deg' }, { '--spin': '360deg' }], { duration: 1250, easing: 'cubic-bezier(.55,0,.2,1)' });
  await beat(330);
  finish();
  if (skipped) running.forEach((a) => a.cancel());
  wait(700).then(greet);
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
