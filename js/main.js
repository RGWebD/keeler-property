(() => {
  const $ = (q, r = document) => r.querySelector(q), $$ = (q, r = document) => [...r.querySelectorAll(q)];
  const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('(max-width: 760px)').matches;
  const { Water, Aisle, Pano } = window.Keeler || {};
  const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const quiet = p => p.catch(e => { console.warn(e); return null; });
  const on = (q, fn) => { const el = $(q); if (el) fn(el); };          // each page only runs the parts it has

  /* The intro is all CSS. This only skips it, and tells the heavy work when it is over. */
  const introDone = new Promise(done => {
    if (!root.classList.contains('intro')) return done();
    const evs = ['keydown', 'wheel', 'touchmove', 'pointerdown']; let over = false;
    const end = () => { if (over) return; over = true; root.classList.remove('intro', 'in-skip'); evs.forEach(n => removeEventListener(n, skip)); done(); };
    const skip = () => { root.classList.add('in-skip'); setTimeout(end, 250); };
    evs.forEach(n => addEventListener(n, skip, { passive: true })); $('.in-x').addEventListener('click', skip);
    $('.in').addEventListener('animationend', e => { if (e.animationName === 'in-out') end(); }); setTimeout(end, 5500);
  });

  /* One loop drives everything, and only what is on screen is drawn. */
  const scenes = new Set();
  const seen = new IntersectionObserver(es => es.forEach(e => { e.target._scene.on = e.isIntersecting; }), { rootMargin: '10% 0px' });
  const tick = t => { if (!document.hidden) scenes.forEach(s => s.on && s.frame(t)); requestAnimationFrame(tick); };
  const add = (el, frame) => { const s = { on: false, frame }; el._scene = s; if (!scenes.size) requestAnimationFrame(tick); scenes.add(s); seen.observe(el); return s; };
  const near = (el, fn, margin = '900px 0px') => {
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); fn(); } }, { rootMargin: margin });
    io.observe(el);
  };
  const settled = new Promise(go => {              // let the page finish loading before the heavy scenes start
    const idle = window.requestIdleCallback || (f => setTimeout(f, 1)), soon = () => setTimeout(() => idle(go, { timeout: 1500 }), small ? 2600 : 1200);
    if (document.readyState === 'complete') soon(); else addEventListener('load', soon);
    ['pointerdown', 'scroll'].forEach(n => addEventListener(n, go, { once: true, passive: true }));
  });

  /* Water: the pond, the lake and the barn's reflection */
  const water = (q, opt, first) => on(q, el => {
    if (still || !Water) return;
    const go = () => quiet(Water(el, opt)).then(w => w && add(el, w.frame));
    if (first) settled.then(go); else near(el, go);
  });
  water('#pond', {
    knock: true, horizon: .555,
    points: [[0, .64], [.09, .615], [.18, .565], [.29, .565], [.30, .64], [.36, .635], [.375, .585], [.45, .595], [.50, .62], [.60, .645], [.71, .672], [.785, .705], [.808, .75], [.79, .80], [.70, .85], [.62, .905], [.565, 1], [0, 1]]
  }, true);
  water('#lake', { knock: false, horizon: .70, blur: 3, points: [[0, .725], [.3, .74], [.55, .745], [1, .74], [1, 1], [0, 1]] });
  water('#dusk', { knock: false, horizon: .60, blur: 3, points: [[0, .615], [1, .615], [1, 1], [0, 1]] }, true);

  /* Home: walk through the bridge */
  on('#walk', walk => {
    if (still || !Aisle) return;
    const pin = $('.pin'), hello = $('.hello'), lines = $$('.lines p').map(el => ({ el, a: +el.dataset.a, b: +el.dataset.b })), sm = small ? '-sm' : '';
    let p = 0, mx = 0, my = 0, tx = 0, ty = 0, aisle = null;
    const target = () => { const r = walk.getBoundingClientRect(); return clamp(-r.top / (r.height - innerHeight), 0, 1); };
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { tx = e.clientX / innerWidth * 2 - 1; ty = e.clientY / innerHeight * 2 - 1; } }, { passive: true });
    Promise.all([introDone, settled])
      .then(() => quiet(Aisle(pin, { near: 'assets/img/aisle-hd' + sm + '.webp', close: 'assets/img/aisle-far' + sm + '.webp', far: 'assets/img/landing' + sm + '.webp' })))
      .then(a => { aisle = a; p = target(); });
    add(walk, () => {
      p += (target() - p) * .11; mx += (tx - mx) * .05; my += (ty - my) * .05;
      if (aisle) aisle.frame(p, mx, my);
      const h = clamp((.13 - p) / .07, 0, 1); hello.style.setProperty('--h', h); hello.classList.toggle('off', h === 0);
      pin.style.setProperty('--s', clamp((.97 - p) / .05, 0, 1));
      lines.forEach(({ el, a, b }) => {
        const o = clamp(Math.min((p - a) / .05, (b - p) / .05), 0, 1);
        el.style.opacity = o; el.style.transform = 'translateY(' + (1 - o) * (p > (a + b) / 2 ? -14 : 14) + 'px)';
      });
    });
  });

  /* Home: each doorway lights up as you reach it */
  on('.door-list', () => {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('lit'); io.unobserve(e.target); } }), { threshold: .35 });
    $$('.door').forEach(d => { d.style.setProperty('--n', small ? 0 : d.style.getPropertyValue('--n') % 3); io.observe(d); });
  });

  /* 360 tour */
  on('#pano', box => {
    if (!Pano) return;
    const SPOTS = {
      arrive: { yaw: 1.55, tall: 2.2, pitch: .02, text: 'Forty private acres, white fences and a brick drive that ends at the bridge.', hot: { u: .865, v: .50, to: 'bridge', label: 'Step onto the bridge' } },
      bridge: { yaw: 1.10, pitch: .02, text: 'Real timber, open windows over the water, and a roof the whole way. Seats 300 for the ceremony.', hot: { u: .245, v: .505, to: 'barn', label: 'Walk to the barn' } },
      barn: { yaw: 1.95, pitch: .06, text: '9,500 square feet for dinner and dancing. Shown empty here, so you can picture it your way.', hot: { u: .478, v: .50, to: 'suite', label: 'See the bridal suite' } },
      suite: { yaw: .86, tall: 1.04, pitch: -.17, text: 'A lit vanity with a stool for each of your people, and somewhere soft to sit down before you go.', hot: { u: .41, v: .56, to: 'arrive', label: 'Back outside' } }
    };
    const cv = $('canvas', box), hot = $('.pano-hot', box), loadMsg = $('.pano-load', box), spotText = $('#spot-text');
    const start = async () => {
      let view; try { view = await Pano(cv); } catch (e) { console.warn(e); }
      if (!view) { box.style.background = 'center / cover url(assets/pano/bridge-sm.webp)'; return; }
      const state = { a: null, b: null, v: [0, 0], v2: null, mix: 0, fov: 1 };
      const cache = {}; let cur = null, vx = 0, vy = 0, idle = !still, down = null, token = 0, hotBtn = null;
      const full = view.max >= 4096 && !(navigator.connection && navigator.connection.saveData);

      const facing = id => [cv.clientWidth < cv.clientHeight && SPOTS[id].tall || SPOTS[id].yaw, SPOTS[id].pitch];
      const setHot = id => {
        hot.replaceChildren(); const h = SPOTS[id].hot; hotBtn = document.createElement('button');
        hotBtn.type = 'button'; hotBtn.textContent = h.label; hotBtn.onclick = () => go(h.to); hot.append(hotBtn); hot._h = h;
      };
      const get = async id => cache[id] || (cache[id] = view.upload(await load(`assets/pano/${id}-sm.webp`)));
      async function go(id) {
        if (id === cur) return; const my = ++token;
        $$('.spots button').forEach(b => b.setAttribute('aria-pressed', b.dataset.spot === id));
        spotText.textContent = SPOTS[id].text; hot.hidden = true; loadMsg.textContent = cache[id] ? '' : 'Loading view';
        const tex = await get(id).catch(() => null); if (my !== token) return;
        if (!tex) { loadMsg.textContent = 'That view didn’t load. Try another spot.'; return; }
        loadMsg.textContent = ''; const first = !state.a;
        if (first) { state.a = tex; state.v = facing(id); }
        else { state.b = tex; state.v2 = facing(id); state.mix = 0; }
        cur = id; vx = vy = 0; setHot(id); if (first) hot.hidden = false;
        if (full && !cache[id].full) {
          load(`assets/pano/${id}.webp`).then(img => { const old = cache[id], t = view.upload(img); t.full = true; cache[id] = t; if (state.a === old) state.a = t; if (state.b === old) state.b = t; view.free(old); }).catch(() => {});
        }
      }
      $$('.spots button').forEach(b => b.addEventListener('click', () => { idle = false; go(b.dataset.spot); }));
      cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; idle = false; cv.setPointerCapture(e.pointerId); cv.classList.add('drag'); });
      cv.addEventListener('pointermove', e => {
        if (!down || state.b) return; const k = 2 * state.fov / cv.clientHeight;
        vx = -(e.clientX - down[0]) * k; vy = (e.clientY - down[1]) * k; down = [e.clientX, e.clientY];
        state.v[0] += vx; state.v[1] = clamp(state.v[1] + vy, -.55, .6);
      });
      const up = () => { down = null; cv.classList.remove('drag'); };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.addEventListener('keydown', e => {
        const m = { ArrowLeft: [-.09, 0], ArrowRight: [.09, 0], ArrowUp: [0, .06], ArrowDown: [0, -.06] }[e.key]; if (!m) return;
        e.preventDefault(); idle = false; state.v[0] += m[0]; state.v[1] = clamp(state.v[1] + m[1], -.55, .6);
      });
      add(box, () => {
        if (!state.a) return;
        state.fov = cv.clientWidth < cv.clientHeight ? .80 : .62;
        if (idle) state.v[0] += .0011;
        if (!down && !still) { vx *= .94; vy *= .94; if (Math.abs(vx) > 1e-5) state.v[0] += vx; state.v[1] = clamp(state.v[1] + vy, -.55, .6); }
        if (state.b) {
          state.mix += still ? 1 : .022;
          if (state.mix >= 1) { state.a = state.b; state.v = state.v2; state.b = state.v2 = null; state.mix = 0; hot.hidden = false; }
        }
        view.frame(state);
        const h = hot._h; if (!h || hot.hidden) return;
        let dy = (h.u - .5) * 2 * Math.PI - state.v[0]; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        const la = (.5 - h.v) * Math.PI, d = [Math.sin(dy) * Math.cos(la), Math.sin(la), Math.cos(dy) * Math.cos(la)];
        const cp = Math.cos(state.v[1]), sp = Math.sin(state.v[1]), z = d[2] * cp + d[1] * sp, y = d[1] * cp - d[2] * sp;
        const H = cv.clientHeight, X = cv.clientWidth / 2 + d[0] / z / state.fov * H / 2, Y = H / 2 - y / z / state.fov * H / 2;
        const vis = z > .15 && X > 90 && X < cv.clientWidth - 90 && Y > 40 && Y < H - 40;
        hotBtn.style.visibility = vis ? 'visible' : 'hidden'; if (vis) hot.style.transform = `translate(${X}px,${Y}px)`;
      });
      go('arrive');
    };
    near(box, () => settled.then(start), '150px 0px');
  });

  /* Photos: filter, show all, and a viewer */
  on('#gal', gal => {
    const items = $$('li', gal), more = $('#more'), view = $('#view'), big = $('img', view), blank = big.src;
    let set = items, at = 0, from = null;
    gal.classList.add('few');
    const trim = () => {                           // end the short gallery on a full row
      if (!gal.classList.contains('few')) return;
      items.forEach(li => li.classList.remove('cut')); const on = items.filter(li => li.offsetParent); if (on.length < 9) return;
      const last = on[on.length - 1].offsetTop, row = on.filter(li => li.offsetTop === last); row.forEach(li => li.classList.add('cut'));
    };
    trim(); addEventListener('resize', trim);
    $$('.cats button').forEach(b => b.addEventListener('click', () => {
      const c = b.dataset.cat; $$('.cats button').forEach(o => o.setAttribute('aria-pressed', o === b));
      items.forEach(li => { li.hidden = c !== 'all' && li.dataset.cat !== c; });
      gal.classList.toggle('few', c === 'all' && !more.dataset.open); trim(); more.parentElement.hidden = c !== 'all' || !!more.dataset.open;
    }));
    more.addEventListener('click', () => {
      const first = items.find(li => !li.offsetParent); more.dataset.open = 1; gal.classList.remove('few'); more.parentElement.hidden = true;
      if (first) $('a', first).focus({ preventScroll: true });
    });
    const show = n => {
      at = (n + set.length) % set.length; const a = $('a', set[at]), t = $('img', a), want = at;
      big.src = t.src; big.alt = t.alt; $('.count', view).textContent = `${at + 1} of ${set.length}`;
      load(a.href).then(i => { if (at === want && view.open) big.src = i.src; }).catch(() => {});
      new Image().src = $('a', set[(at + 1) % set.length]).href;
    };
    if (view.showModal) {
      gal.addEventListener('click', e => {
        const a = e.target.closest('a'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault(); from = a; set = items.filter(li => !li.hidden); view.showModal(); show(set.indexOf(a.parentElement));
      });
      $('.v-prev', view).addEventListener('click', () => show(at - 1)); $('.v-next', view).addEventListener('click', () => show(at + 1));
      $('.v-x', view).addEventListener('click', () => view.close());
      view.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') show(at - 1); if (e.key === 'ArrowRight') show(at + 1); });
      let sx = null; view.addEventListener('pointerdown', e => { sx = e.clientX; });
      view.addEventListener('pointerup', e => { if (sx !== null && Math.abs(e.clientX - sx) > 50) show(at + (e.clientX < sx ? 1 : -1)); sx = null; });
      view.addEventListener('close', () => { big.src = blank; if (from) from.focus({ preventScroll: true }); });
    }
  });

  /* Menu on small screens */
  on('#menu', menu => {
    $('.menu-btn').addEventListener('click', () => menu.showModal());
    $('.menu-x').addEventListener('click', () => menu.close());
  });

  /* Signs light up in turn */
  on('.signs', el => {
    if (still) return;
    const signs = $$('a', el); let n = 0, next = 0;
    add(el, t => { if (t < next) return; next = t + 1100; signs[n].classList.remove('glow'); n = (n + 1) % signs.length; signs[n].classList.add('glow'); });
  });

  /* Questions: one open window at a time */
  on('.wins', el => el.addEventListener('toggle', e => {
    if (e.target.open) $$('details[open]', el).forEach(d => { if (d !== e.target) d.open = false; });
  }, true));

  /* Price */
  on('#sum', () => {
    const out = $('#sum'), money = n => '$' + Math.round(n).toLocaleString('en-US'); let shown = [3500, 5000], run = 0;
    const total = () => $$('.add input').reduce((s, i) => i.checked ? [s[0] + +i.dataset.lo, s[1] + +i.dataset.hi] : s, [3500, 5000]);
    $$('.add input').forEach(i => i.addEventListener('change', () => {
      const from = shown.slice(), to = total(), t0 = performance.now(), id = ++run, set = v => { shown = v; out.textContent = `${money(v[0])} to ${money(v[1])}`; };
      if (still) return set(to);
      const step = t => { if (id !== run) return; const k = clamp((t - t0) / 380, 0, 1), e = 1 - (1 - k) ** 3; set(k < 1 ? from.map((f, n) => Math.round((f + (to[n] - f) * e) / 50) * 50) : to); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }));
  });

  /* Top bar, and the call bar on phones */
  on('#nav', nav => {
    const bar = $('#dockbar'), foot = $('.foot-ask'), walk = still ? null : $('#walk'), tour = $('#tour');
    const onScroll = () => {
      nav.classList.toggle('solid', scrollY > (walk ? walk.offsetHeight - 60 : 40));
      bar.classList.toggle('on', !tour && scrollY > (walk ? walk.offsetHeight - innerHeight * .5 : innerHeight * .7) && foot.getBoundingClientRect().top > innerHeight * .75);
    };
    addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll();
  });

  /* Tour request. A sign on the celebrations page fills in the occasion. */
  on('#ask', () => {
    const want = new URLSearchParams(location.search).get('for'), pick = $('#f-type');
    if (want && [...pick.options].some(o => o.value === want)) pick.value = want;
    const form = $('#ask'), msg = $('.form-msg', form), btn = $('button[type=submit]', form), today = new Date();
    $('#f-date').min = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const fail = (el, text) => {
      let e = $('.err', el.parentElement); if (!text) { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); e && e.remove(); return true; }
      if (!e) { e = document.createElement('p'); e.className = 'err'; e.id = el.id + '-err'; el.after(e); }
      e.textContent = text; el.setAttribute('aria-invalid', 'true'); el.setAttribute('aria-describedby', e.id); return false;
    };
    const checks = {
      name: el => fail(el, el.value.trim() ? '' : 'Tell us who’s asking.'),
      email: el => fail(el, /^\S+@\S+\.\S+$/.test(el.value.trim()) ? '' : 'We need an email address to reply to.')
    };
    Object.keys(checks).forEach(k => form.elements[k].addEventListener('blur', e => { if (e.target.value || e.target.hasAttribute('aria-invalid')) checks[k](e.target); }));
    form.addEventListener('submit', async e => {
      e.preventDefault(); msg.textContent = '';
      const bad = Object.keys(checks).filter(k => !checks[k](form.elements[k])); if (bad.length) { form.elements[bad[0]].focus(); return; }
      const d = Object.fromEntries(new FormData(form)), url = form.dataset.endpoint;
      if (url) {
        btn.disabled = true; btn.textContent = 'Sending';
        try {
          const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(d) });
          if (!r.ok) throw new Error(r.status);
          form.reset(); msg.textContent = 'Sent. We’ll be in touch to set up your tour.';
        } catch (err) { msg.textContent = 'That didn’t go through. Please try again, or call (904) 535-7127.'; }
        btn.disabled = false; btn.textContent = 'Ask for a tour'; return;
      }
      const body = [`Names: ${d.name}`, `Email: ${d.email}`, d.phone && `Phone: ${d.phone}`, `Occasion: ${d.type}`, d.when && `Best time for a tour: ${d.when}`, d.date && `Date in mind: ${d.date}`, d.guests && `Guests: ${d.guests}`, d.note && `\n${d.note}`].filter(Boolean).join('\n');
      const a = document.createElement('a');
      a.href = `mailto:${form.dataset.email}?subject=${encodeURIComponent('Tour request from ' + d.name)}&body=${encodeURIComponent(body)}`; a.textContent = 'Open the email and send it';
      msg.replaceChildren('Your request is written. ', a, ', or call (904) 535-7127.');
    });
  });
})();
