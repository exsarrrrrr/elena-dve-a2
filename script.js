{
  // ---- Model file
  const MODEL_SRC = 'ena_animation_n_variants.glb'  // keep the .glb next to index.html;
  const mv = document.getElementById('mv');
  const tmv = document.getElementById('tour-mv');
  mv.src = MODEL_SRC;
  tmv.src = MODEL_SRC;

  const ANIM = {
    voice: 'voice(AF307BD4-F093-4347-B1AB-FE132382E3B1)Action',
    scroll: 'scroll(6061190A-E6B0-48C0-AD34-27CC7AD70405)Action',
    brightness: 'brightness control(34CECDF2-3B95-4916-9395-B193B95200E9)Action',
  };
  const keyOf = name => Object.keys(ANIM).find(k => ANIM[k] === name);

  // ---- Colour variants (names as in the .glb)
  const COLORS = [
    { variant: 'v1', name: 'Rose',     a: '#fdeceb', b: '#af32af' },
    { variant: 'v2', name: 'Copper',   a: '#fad0c2', b: '#e8332a' },
    { variant: 'v3', name: 'Midnight', a: '#b1dff3', b: '#1d1f2e' },
  ];
  const sw = document.getElementById('swatches');
  COLORS.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = 'swatch' + (i === 0 ? ' on' : '');
    b.title = c.name;
    b.setAttribute('aria-label', c.name);
    b.innerHTML = `<i style="background:linear-gradient(135deg, ${c.a} 0 50%, ${c.b} 50% 100%)"></i>`;
    b.onclick = () => {
      mv.variantName = c.variant;
      tmv.variantName = c.variant;
      document.getElementById('colorName').textContent = c.name;
      sw.querySelectorAll('.swatch').forEach(s => s.classList.toggle('on', s === b));
    };
    sw.appendChild(b);
  });
  mv.addEventListener('load', () => { mv.variantName = 'v1'; });
  tmv.addEventListener('load', () => { tmv.variantName = 'v1'; });

  // ---- Animations: play once from hotspots and buttons
  let queue = [], playingAll = false;
  const animBtns = [...document.querySelectorAll('[data-play]')];
  const hotspots = [...document.querySelectorAll('.Hotspot')];
  function play(key) {
    if (!mv.loaded) return;
    mv.animationName = ANIM[key];
    mv.currentTime = 0;
    mv.play({ repetitions: 1 });
  }
  function mark(key) {
    hotspots.forEach(h => h.classList.toggle('playing', h.dataset.anim === key));
    animBtns.forEach(b => b.classList.toggle('playing', b.dataset.play === key || (b.dataset.play === 'all' && playingAll)));
  }
  mv.addEventListener('play', () => mark(keyOf(mv.animationName)));
  mv.addEventListener('finished', () => {
    if (queue.length) play(queue.shift());
    else { playingAll = false; mark(null); }
  });
  hotspots.forEach(h => h.addEventListener('click', e => { e.stopPropagation(); playingAll = false; queue = []; play(h.dataset.anim); }));
  animBtns.forEach(b => b.addEventListener('click', () => {
    if (b.dataset.play === 'all') { playingAll = true; queue = ['scroll', 'brightness']; play('voice'); }
    else { playingAll = false; queue = []; play(b.dataset.play); }
  }));

  // ---- Hotspots show / hide
  const setOn = (btns, active) => btns.forEach(b => { const on = b === active; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  const hsBtns = [...document.querySelectorAll('[data-hotspots]')];
  hsBtns.forEach(b => b.addEventListener('click', () => { mv.classList.toggle('hotspots-off', b.dataset.hotspots === 'hide'); setOn(hsBtns, b); }));

  // ---- Camera views (the controls sit on the front edge, facing +Z)
  const VIEWS = { front: '0deg 58deg 78%', top: '0deg 1deg 82%', side: '90deg 76deg 80%' };
  const viewBtns = [...document.querySelectorAll('[data-view]')];
  viewBtns.forEach(b => b.addEventListener('click', () => { mv.cameraTarget = 'auto auto auto'; mv.cameraOrbit = VIEWS[b.dataset.view]; setOn(viewBtns, b); }));
  mv.addEventListener('camera-change', e => { if (e.detail.source === 'user-interaction') setOn(viewBtns, null); });

  // ---- Scroll tour: the camera moves to each control and scroll drives its animation
  const tour = document.getElementById('tour');
  const bar = document.getElementById('tour-bar');
  const steps = [...document.querySelectorAll('.tour-step')];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  const lerp = (a, b, k) => a + (b - a) * k;
  // camera shots: [theta deg, phi deg, radius m, target x, y, z]
  const SHOTS = [
    [-30, 60, 0.75, 0.04, 0.03, 0],      // whole controller
    [12, 52, 0.42, -0.06, 0.045, 0.05],   // voice button
    [12, 52, 0.42, -0.025, 0.048, 0.055], // scroll wheel
    [-8, 44, 0.42, -0.04, 0.05, 0.03],    // brightness slider
  ];
  const TOUR_ANIMS = [null, 'voice', 'scroll', 'brightness'];
  let tourReady = false, ticking = false, currentAnim = null;
  tmv.addEventListener('load', () => { tourReady = true; tmv.pause(); updateTour(); setTimeout(updateTour, 300); });

  function updateTour() {
    ticking = false;
    const r = tour.getBoundingClientRect();
    const p = clamp(-r.top / (r.height - innerHeight));
    bar.style.width = (p * 100) + '%';
    steps.forEach(s => {
      const a = +s.dataset.in, b = +s.dataset.out, f = 0.04;
      s.style.opacity = Math.min(a === 0 ? 1 : seg(p, a, a + f), 1 - seg(p, b - f, b));
    });
    if (!tourReady) return;

    // which part of the tour we are in (0..3) and how far through it
    const pos = clamp(p * 4, 0, 3.999);
    const i = Math.floor(pos), t = pos - i;
    const from = SHOTS[Math.max(0, i)], to = SHOTS[Math.min(3, i)];
    const prev = SHOTS[Math.max(0, i - 1)];
    const k = ease(seg(t, 0, 0.35));                    // first third of each part: camera travels in
    const cam = (i === 0) ? SHOTS[0] : prev.map((v, n) => lerp(v, to[n], k));
    tmv.cameraOrbit = `${cam[0].toFixed(2)}deg ${cam[1].toFixed(2)}deg ${cam[2].toFixed(3)}m`;
    tmv.cameraTarget = `${cam[3].toFixed(4)}m ${cam[4].toFixed(4)}m ${cam[5].toFixed(4)}m`;

    const key = TOUR_ANIMS[i];
    if (key) {
      if (currentAnim !== key) { tmv.animationName = ANIM[key]; currentAnim = key; tmv.pause(); }
      const dur = tmv.duration || 4.17;
      tmv.currentTime = Math.min(seg(t, 0.3, 0.95) * dur, dur - 0.001);  // rest of the part: scroll plays the animation
    } else if (currentAnim) {
      tmv.currentTime = 0; currentAnim = null;
    }
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(updateTour); } }, { passive: true });
  addEventListener('resize', updateTour);
  updateTour();

  // ---- Prototype-only buttons
  const toast = msg => { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2200); };
  let count = 0;
  document.getElementById('add').onclick = () => { count++; document.getElementById('count').textContent = count; toast(`${document.getElementById('colorName').textContent} added (prototype, no real purchase)`); };
  document.getElementById('compare').onclick = () => toast('Compare is not part of this prototype');
  const fav = document.getElementById('fav');
  fav.onclick = () => { const on = !fav.classList.contains('on'); fav.classList.toggle('on', on); fav.textContent = on ? '♥' : '♡'; fav.setAttribute('aria-pressed', on); };
}
