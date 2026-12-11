// WSCTS 2027 Lucknow: intro, countdown, scroll scenes. No dependencies.
// Motion writes transform and opacity only; scenes run only while on screen.

const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));            // 0..1 inside [a, b]
const ease = (t) => 1 - Math.pow(1 - t, 3);
const easeIn = (t) => t * t * t;
const easeIO = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* Intro ------------------------------------------------------------------- */
if (root.classList.contains('intro')) {
  const end = () => {
    if (root.classList.contains('intro-done')) return;
    root.classList.add('intro-done');
    try { sessionStorage.setItem('wscts-intro', '1'); } catch (e) {}
    removeEventListener('wheel', end); removeEventListener('touchstart', end); removeEventListener('keydown', end);
  };
  const veil = $('.intro-veil');
  veil.addEventListener('click', end);
  veil.addEventListener('animationend', (e) => { if (e.target === veil) end(); });
  addEventListener('wheel', end, { passive: true, once: true });
  addEventListener('touchstart', end, { passive: true, once: true });
  addEventListener('keydown', end, { once: true });
  setTimeout(end, 4600);
}

/* Countdown: calendar months, then days and hours -------------------------- */
const TARGET = new Date('2027-09-23T00:00:00+05:30');   // opening day, IST
function parts(now) {
  if (now >= TARGET) return { mo: 0, d: 0, h: 0 };
  let mo = (TARGET.getFullYear() - now.getFullYear()) * 12 + TARGET.getMonth() - now.getMonth();
  const addMonths = (n) => { const x = new Date(now); const day = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n); x.setDate(Math.min(day, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return x; };
  let anchor = addMonths(mo);
  while (anchor > TARGET) { mo -= 1; anchor = addMonths(mo); }
  let rest = Math.floor((TARGET - anchor) / 1000);
  const d = Math.floor(rest / 86400); rest -= d * 86400;
  return { mo, d, h: Math.floor(rest / 3600) };
}
const cdEls = Object.fromEntries($$('.cd-num').map((el) => [el.dataset.u, el]));
const cdSr = $('#cd-sr');
let lastHour = -1;
function setNum(el, v) {
  const txt = String(v).padStart(2, '0');
  const cur = el.querySelector('.cd-v:not(.out)');
  if (cur && cur.textContent === txt) return;
  if (reduce || !cur || document.hidden) { el.innerHTML = `<span class="cd-v">${txt}</span>`; return; }
  cur.classList.add('out');
  cur.addEventListener('animationend', () => cur.remove(), { once: true });
  const n = document.createElement('span'); n.className = 'cd-v in'; n.textContent = txt; el.append(n);
}
function tick() {
  const p = parts(new Date());
  for (const k in p) if (cdEls[k]) setNum(cdEls[k], p[k]);
  if (p.h !== lastHour) {
    lastHour = p.h;
    cdSr.textContent = `${p.mo} months, ${p.d} days and ${p.h} hours until the congress opens.`;
  }
}
if (cdEls.h) { tick(); setInterval(tick, 30000); }

/* Header: clear only at the top of the page, solid once anything scrolls under it;
   hides on scroll down. A clear header over scrolling content let captions run through the logo. */
const hdr = $('#hdr');
let lastY = scrollY;
function headerOnScroll() {
  const y = scrollY;
  hdr.classList.toggle('solid', y > 8);
  hdr.classList.toggle('hide', y > lastY && y > innerHeight && !document.body.classList.contains('menu-open'));
  lastY = y;
}

/* Menu -------------------------------------------------------------------- */
const menu = $('#menu'), menuBtn = $('.menu-btn');
$$('.menu a').forEach((a, i) => a.style.setProperty('--i', i));
function setMenu(open) {
  menuBtn.setAttribute('aria-expanded', open);
  document.body.classList.toggle('menu-open', open);
  if (open) { menu.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => menu.classList.add('on'))); $('a', menu).focus({ preventScroll: true }); }
  else { menu.classList.remove('on'); menu.hidden = true; }
}
menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });

/* Keep one- and two-letter words (A, In, of, &) on the line with the word after them */
$$('h1, h2, h3, .shaam-q p').forEach((el) => {
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) n.textContent = n.textContent.replace(/(^|\s)([\p{L}\p{N}&]{1,2})[ \t\n]+(?=\S)/gu, '$1$2\u00a0');
});

/* Split headings into words for the rise reveal ---------------------------- */
$$('.split').forEach((el) => {
  let i = 0;
  const walk = (node) => {
    [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/([ \t\n\r]+)/).forEach((t) => {
          if (!t) return;
          if (/^[ \t\n\r]+$/.test(t)) { frag.append(' '); return; }
          const w = document.createElement('span'); w.className = 'w';
          const s = document.createElement('span'); s.textContent = t; s.style.setProperty('--wi', i++);
          w.append(s); frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
  };
  walk(el);
});

/* Reveal on enter, count-ups ------------------------------------------------ */
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    io.unobserve(e.target);
    $$('[data-count]', e.target).forEach(countUp);
  });
}, { rootMargin: '0px 0px -12% 0px' });
$$('.rv, .split').forEach((el, i) => io.observe(el));
$$('.stats .rv').forEach((el, i) => el.style.setProperty('--d', `${(i % 3) * 90}ms`));
$$('.bento .rv').forEach((el, i) => el.style.setProperty('--d', `${(i % 3) * 110}ms`));

function countUp(el) {
  if (reduce) return;
  const to = +el.dataset.count, suf = el.dataset.suffix || '', t0 = performance.now(), dur = 1400;
  const step = (t) => {
    const k = ease(clamp((t - t0) / dur));
    el.textContent = Math.round(to * k) + suf;
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* Scroll scenes ----------------------------------------------------------- */
// Each scene: an element and an update(progress, rect). Progress runs 0..1 while the
// element scrolls through. Scenes run only while their element is near the viewport.
const scenes = [];
function scene(el, update, mode = 'pin') { if (el) scenes.push({ el, update, mode, on: false }); }
const near = new IntersectionObserver((es) => es.forEach((e) => {
  const s = scenes.find((x) => x.el === e.target); if (s) s.on = e.isIntersecting;
  if (e.isIntersecting) frame();
}), { rootMargin: '25% 0px' });

// The walk: through Rumi Darwaza to SGPGIMS
const walk = $('.walk');
if (walk && !reduce) {
  const A = $('.wl-a', walk), Aimg = $('.wl-a img', walk), B = $('.wl-b', walk), Bimg = $('.wl-b .wl-img', walk);
  const light = $('.wl-light', walk), echoes = $$('.echo path', walk), bar = $('.walk-bar span', walk);
  const caps = [$('.walk-hero', walk), ...$$('.cap', walk)];
  const capRange = [[-2, -1, .14, .24], [.5, .56, .72, .78], [.84, .9, 2, 3]];
  // The photo is cropped from the top so the crown stays in view; the zoom and
  // the arch outlines still aim at the central doorway, wherever the crop puts it.
  const echo = $('.echo', walk);
  const aim = () => {
    const iw = +Aimg.getAttribute('width'), ih = +Aimg.getAttribute('height');
    const vw = Aimg.clientWidth, vh = Aimg.clientHeight, s = Math.max(vw / iw, vh / ih);
    const [px, py] = getComputedStyle(Aimg).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
    const x = (vw - iw * s) * px + .5 * iw * s, y = (vh - ih * s) * py + .55 * ih * s;
    Aimg.style.transformOrigin = `${x}px ${y}px`;
    echo.style.left = `${x}px`; echo.style.top = `${y}px`;
  };
  aim();
  addEventListener('resize', aim);
  // A keyboard user tabbing onto a caption's link scrolls the walk to where that caption shows.
  caps.forEach((c, i) => c.addEventListener('focusin', () => {
    if (+c.style.opacity > .5) return;
    const [, b, cc] = capRange[i];
    const p = Math.max(0, (b + Math.min(cc, 1)) / 2);
    scrollTo({ top: walk.offsetTop + p * (walk.offsetHeight - innerHeight), behavior: 'instant' });
  }));
  scene(walk, (p) => {
    const za = easeIn(seg(p, 0, .5));
    Aimg.style.transform = `scale(${1 + za * 4.2})`;
    A.style.opacity = 1 - seg(p, .38, .47);
    light.style.opacity = Math.sin(Math.PI * seg(p, .36, .5)) * .7;
    B.style.opacity = seg(p, .4, .48);
    Bimg.style.transform = `scale(${1.0 + ease(seg(p, .45, 1)) * .3})`;
    echoes.forEach((e, i) => {
      const t = seg(p, .22 + i * .05, .5 + i * .05);
      e.style.opacity = t > 0 && t < 1 ? Math.sin(Math.PI * t) * .9 : 0;
      e.style.transform = `scale(${.5 + easeIn(t) * 5})`;
    });
    caps.forEach((c, i) => {
      const [a, b, cc, d] = capRange[i];
      const o = Math.min(seg(p, a, b), 1 - seg(p, cc, d));
      c.style.opacity = o;
      c.style.transform = `translateY(${(1 - o) * (p < b ? 40 : -40)}px)`;
    });
    bar.style.transform = `scaleX(${p})`;
    bar.parentElement.style.opacity = seg(p, .2, .27);
  });
}

// Old city (attractions page): pinned horizontal scroll on wide screens
const city = $('.city');
const wide = matchMedia('(min-width: 900px)');
if (city && !reduce) {
  const track = $('.city-track', city), bar = $('.city-bar span', city);
  let dist = 0;
  const measure = () => {
    const on = wide.matches;
    city.classList.toggle('pinned', on);
    track.style.transform = '';
    if (!on) return;
    dist = Math.max(0, track.scrollWidth - innerWidth + 0);
    city.style.setProperty('--city-h', `calc(100svh + ${dist}px)`);
  };
  measure(); addEventListener('resize', measure); wide.addEventListener('change', measure);
  scene(city, (p) => {
    if (!wide.matches) return;
    track.style.transform = `translate3d(${-dist * easeIO(p) | 0}px,0,0)`;
    bar.style.transform = `scaleX(${p})`;
  });
}

// Parallax photo bands
if (!reduce) {
  $$('[data-par]').forEach((el) => {
    const k = +el.dataset.par;
    scene(el.parentElement, (p) => { el.style.transform = `translate3d(0,${((p - .5) * -2 * k * 100).toFixed(2)}%,0)`; }, 'through');
  });
  const thread = $('.thread path');
  if (thread) scene($('.chikan'), (p) => { thread.style.strokeDashoffset = (1 - ease(seg(p, .1, .7))).toFixed(4); }, 'through');
}

scenes.forEach((s) => near.observe(s.el));

let queued = false;
function frame() {
  if (queued) return; queued = true;
  requestAnimationFrame(() => {
    queued = false;
    const vh = innerHeight;
    for (const s of scenes) {
      if (!s.on) continue;
      const r = s.el.getBoundingClientRect();
      let p;
      if (s.mode === 'pin') p = clamp(-r.top / Math.max(1, r.height - vh));     // sticky sections
      else p = clamp((vh - r.top) / (vh + r.height));                           // passes through view
      s.update(p, r);
    }
    headerOnScroll();
  });
}
addEventListener('scroll', frame, { passive: true });
addEventListener('resize', frame);
frame();

/* Registration form: walkthrough only, nothing is sent --------------------- */
const form = $('#reg-form');
form?.addEventListener('submit', (e) => {
  e.preventDefault();
  let ok = true;
  $$('input[required]', form).forEach((i) => {
    const empty = !i.value.trim();
    const bad = empty || (i.type === 'email' && !/^\S+@\S+\.\S+$/.test(i.value));
    const id = `${i.id}-err`;
    let err = document.getElementById(id);
    i.setAttribute('aria-invalid', bad);
    if (bad) {
      if (!err) { err = document.createElement('p'); err.className = 'f-err'; err.id = id; i.after(err); }
      const name = form.querySelector(`label[for="${i.id}"]`).textContent.toLowerCase();
      err.textContent = empty ? `Enter your ${name}.` : 'Enter an email address like name@hospital.org.';
      i.setAttribute('aria-describedby', id);
      if (ok) { i.focus(); ok = false; }
    } else {
      err?.remove(); i.removeAttribute('aria-describedby');
    }
  });
  $('#form-note').textContent = ok
    ? 'Thank you. This is a design walkthrough, so nothing was sent.'
    : 'Please fill in your name, a valid email and your country.';
});
