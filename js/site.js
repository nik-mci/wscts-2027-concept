// WSCTS 2027 Lucknow: intro, countdown, scroll scenes. No dependencies.
// Scenes run only while their section is on screen.

const root = document.documentElement;
root.classList.add('mod');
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
  if (reduce || !cur || document.hidden) { const s = document.createElement('span'); s.className = 'cd-v'; s.textContent = txt; el.replaceChildren(s); return; }
  cur.classList.add('out');
  cur.addEventListener('animationend', () => cur.remove(), { once: true });
  const n = document.createElement('span'); n.className = 'cd-v in'; n.textContent = txt; el.append(n);
}
function tick() {
  const p = parts(new Date());
  for (const k in p) if (cdEls[k]) setNum(cdEls[k], p[k]);
  if (p.h !== lastHour) {
    lastHour = p.h;
    const n = (v, w) => `${v} ${w}${v === 1 ? '' : 's'}`;
    cdSr.textContent = `${n(p.mo, 'month')}, ${n(p.d, 'day')} and ${n(p.h, 'hour')} until the congress opens.`;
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
// While the menu is open the page behind it is inert, so Tab stays on what can be seen.
function setMenu(open) {
  menuBtn.setAttribute('aria-expanded', open);
  document.body.classList.toggle('menu-open', open);
  menu.hidden = !open;
  $$('main, footer, .skip').forEach((el) => { el.inert = open; });
  if (open) $('a', menu).focus({ preventScroll: true });
}
menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });

/* Keep one- and two-letter words (A, In, of, &) on the line with the word after them */
$$('h1, h2, h3, .shaam-q p, .lead').forEach((el) => {
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) n.textContent = n.textContent.replace(/(^|\s)([\p{L}\p{N}&]{1,2})[ \t\n]+(?=\S)/gu, '$1$2\u00a0');
});

/* Reveal on enter, count-ups ------------------------------------------------ */
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in');
    io.unobserve(e.target);
  });
}, { rootMargin: '0px 0px -4% 0px' });
$$('.rv').forEach((el) => io.observe(el));

/* Sideways rows take keyboard focus only while they actually scroll sideways */
const rows = $$('.spk-list, .city-track');
function rowFocus() {
  rows.forEach((r) => {
    if (r.scrollWidth > r.clientWidth + 1 && getComputedStyle(r).overflowX !== 'visible') r.setAttribute('tabindex', '0');
    else r.removeAttribute('tabindex');
  });
}
rowFocus(); addEventListener('resize', rowFocus); document.fonts?.ready.then(rowFocus);

/* Scroll scenes ----------------------------------------------------------- */
// Each scene: an element and an update(progress). Progress runs 0..1 while the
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
  const light = $('.wl-light', walk), echo = $('.echo', walk), echoes = $$('.echo g', walk), bar = $('.walk-bar span', walk);
  const caps = [$('.walk-hero', walk), ...$$('.cap', walk)];
  const capRange = [[-2, -1, .14, .24], [.44, .5, .72, .78], [.8, .86, 2, 3]];
  // The photo is cropped from the top so the crown stays in view. The zoom aims at the central
  // doorway wherever the crop puts it; the arch outlines share the photo's box and zoom.
  const aim = () => {
    const iw = +Aimg.getAttribute('width'), ih = +Aimg.getAttribute('height');
    const vw = Aimg.clientWidth, vh = Aimg.clientHeight, s = Math.max(vw / iw, vh / ih);
    const [px, py] = getComputedStyle(Aimg).objectPosition.split(' ').map((v) => parseFloat(v) / 100);
    const left = (vw - iw * s) * px, top = (vh - ih * s) * py;
    const x = left + .5 * iw * s, y = top + .55 * ih * s;
    Aimg.style.transformOrigin = `${x}px ${y}px`;
    Object.assign(echo.style, {
      left: `${left}px`, top: `${top}px`, width: `${iw * s}px`, height: `${ih * s}px`, transformOrigin: `${x - left}px ${y - top}px`,
    });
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
    // capped well below the photo's resolution limit: the cross-fade to the venue finishes the move
    Aimg.style.transform = echo.style.transform = `scale(${1 + za * 1.4})`;
    A.style.opacity = 1 - seg(p, .38, .47);
    light.style.opacity = Math.sin(Math.PI * seg(p, .36, .5)) * .7;
    B.style.opacity = seg(p, .4, .48);
    Bimg.style.transform = `scale(${1 + ease(seg(p, .45, 1)) * .3})`;
    echoes.forEach((e, i) => {
      const t = seg(p, .16 + i * .07, .46 + i * .07);
      e.style.opacity = t > 0 && t < 1 ? Math.min(1, t * 8) * (1 - t) : 0;
      e.style.transform = `scale(${1 + easeIn(t) * 4})`;
    });
    caps.forEach((c, i) => {
      const [a, b, cc, d] = capRange[i];
      const o = Math.min(seg(p, a, b), 1 - seg(p, cc, d));
      c.style.opacity = o;
      c.style.pointerEvents = o > .5 ? '' : 'none';   // a faded caption must not catch taps meant for the one on top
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
    track.style.transform = '';
    if (!wide.matches) return;
    dist = Math.max(0, track.scrollWidth - innerWidth);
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
      s.update(p);
    }
    headerOnScroll();
  });
}
addEventListener('scroll', frame, { passive: true });
addEventListener('resize', frame);
frame();

/* Registration form: walkthrough only, nothing is sent --------------------- */
// Fields are checked when you leave them and again as you correct them, so an error clears as soon as it is fixed.
const form = $('#reg-form');
if (form) {
  const fields = $$('input[required]', form);
  const noteEl = $('#form-note'), note = noteEl.textContent;
  const check = (i) => {
    const empty = !i.value.trim();
    const bad = empty || (i.type === 'email' && !/^\S+@\S+\.\S+$/.test(i.value));
    const id = `${i.id}-err`;
    let err = document.getElementById(id);
    i.setAttribute('aria-invalid', bad);
    if (!bad) { err?.remove(); i.removeAttribute('aria-describedby'); return true; }
    if (!err) { err = document.createElement('p'); err.className = 'f-err'; err.id = id; i.after(err); }
    const name = form.querySelector(`label[for="${i.id}"]`).textContent.toLowerCase();
    err.textContent = empty ? `Enter your ${name}.` : 'Enter an email address like name@hospital.org.';
    i.setAttribute('aria-describedby', id);
    return false;
  };
  fields.forEach((i) => {
    i.addEventListener('blur', () => { if (i.value.trim()) check(i); });
    i.addEventListener('input', () => {
      if (i.getAttribute('aria-invalid') !== 'true') return;
      check(i);
      if (!form.querySelector('[aria-invalid="true"]')) noteEl.textContent = note;
    });
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = fields.filter((i) => !check(i));
    if (bad.length) { bad[0].focus(); noteEl.textContent = 'Enter your full name, a valid email and your country.'; return; }
    const done = document.createElement('div');
    done.className = 'reg-done'; done.tabIndex = -1; done.setAttribute('role', 'status');
    const h = document.createElement('h2'); h.textContent = 'Thank you.';
    const p = document.createElement('p'); p.textContent = 'This is a design walkthrough, so nothing was sent. Once registration opens, this is where you will see what happens next.';
    const a = document.createElement('a'); a.className = 'btn btn-gold'; a.href = 'index.html'; a.textContent = 'Back to the homepage';
    done.append(h, p, a);
    form.replaceWith(done);
    done.focus();
  });
}
