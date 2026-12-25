const C = window.CONFIG, $ = s => document.querySelector(s);
const stage = $('#stage'), skip = $('#skip'), music = $('#music'), bgm = $('#bgm');
const A = f => 'assets/' + f;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const unit = () => stage.clientWidth / 100;
let user = '', skipNow = () => {};
const fill = t => t.replace(/\[user\]/g, () => user);
function el(tag, cls, parent = stage) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  parent.append(e);
  return e;
}
function img(file, cls, parent) {
  const i = el('img', cls, parent);
  i.alt = '';
  i.onerror = () => i.style.visibility = 'hidden';
  i.src = A(file);
  return i;
}

/* Sound effects */
const AudioCtx = window.AudioContext || window.webkitAudioContext;
const ctx = AudioCtx && new AudioCtx(), sounds = {};
if (ctx) ['meow', 'confirm', 'text', 'envelope', 'snow', 'present'].forEach(name =>
  fetch(A(name + '.wav'))
    .then(r => r.ok ? r.arrayBuffer() : Promise.reject())
    .then(data => ctx.decodeAudioData(data))
    .then(sound => sounds[name] = sound)
    .catch(() => console.warn('Web Audio could not load ' + name + '.wav')));
// iPhone: keep effects audible when the silent switch is on
if (navigator.audioSession) navigator.audioSession.type = 'playback';
const wake = () => { if (ctx && ctx.state !== 'running') ctx.resume(); };
['pointerdown', 'touchend', 'click', 'keydown'].forEach(type => document.addEventListener(type, wake, true));
function sfx(name) {
  const volume = Math.max(0, C.volume?.[name] ?? 1);
  if (ctx && ctx.state === 'running' && sounds[name]) {
    const source = ctx.createBufferSource();
    source.buffer = sounds[name];
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(ctx.destination);
    source.start();
  } else {
    // Fallback: play the file the same way as the background music
    const audio = new Audio(A(name + '.wav'));
    audio.volume = Math.min(1, volume);
    audio.play().catch(e => console.warn('Could not play ' + name + '.wav: ' + e.message));
  }
}

/* Confetti at the end of the typed name */
function confetti(input) {
  const pen = document.createElement('canvas').getContext('2d'), style = getComputedStyle(input);
  pen.font = `${style.fontSize} ${style.fontFamily}`;
  const x = input.offsetLeft + input.offsetWidth / 2 + Math.min(pen.measureText(input.value).width, input.offsetWidth * .85) / 2;
  const y = input.offsetTop + input.offsetHeight / 2, u = unit();
  for (let n = Math.floor(rand(2, 4)); n > 0; n--) {
    const bit = el('i', 'confetti', input.parentElement), dx = rand(-14, 14) * u;
    Object.assign(bit.style, { left: x + 'px', top: y + 'px', background: ['#d7263d', '#14543a', '#ffd23f'][Math.floor(rand(0, 3))] });
    bit.animate([
      { transform: 'translate(0,0) rotate(0)', opacity: 1, easing: 'ease-out' },
      { transform: `translate(${dx * .6}px,${-rand(8, 18) * u}px) rotate(${rand(-200, 200)}deg)`, opacity: 1, offset: .4, easing: 'ease-in' },
      { transform: `translate(${dx}px,${rand(4, 12) * u}px) rotate(${rand(-500, 500)}deg)`, opacity: 0 }
    ], { duration: rand(600, 1000), fill: 'forwards' }).onfinish = () => bit.remove();
  }
}

/* Preload */
const pending = new Set(), loads = {};
const frameFiles = Array.from({ length: C.frameCount || 3 }, (_, i) => `ornamentFrame${i + 1}.png`);
const props = Array.from({ length: C.propCount }, (_, i) => `prop${i + 1}.png`);
['catWalk.png', 'cat.png', 'catFind.png', ...props, 'present.png', 'tree.png', 'card.png',
 ...frameFiles, 'personalImage.png', ...C.memories.map(m => m.image)].forEach(f => {
  pending.add(f);
  loads[f] = new Promise(done => {
    const i = new Image();
    i.onload = i.onerror = () => { pending.delete(f); done(i); };
    i.src = A(f);
  });
});

/* Music: browsers only allow sound after the first tap */
let paused = false;
const play = () => bgm.play().then(() => music.classList.remove('off')).catch(() => music.classList.add('off'));
play();
document.addEventListener('click', e => { if (!paused && bgm.paused && !music.contains(e.target)) play(); }, true);
music.onclick = () => {
  paused = !bgm.paused;
  if (paused) { bgm.pause(); music.classList.add('off'); } else play();
};

/* Dialogue */
function cloudPath() {
  return 'M20 20' + 'a32 26 0 0 1 56 0'.repeat(5) + 'a26 31 0 0 1 0 53.33'.repeat(3) +
    'a32 26 0 0 1 -56 0'.repeat(5) + 'a26 31 0 0 1 0 -53.33'.repeat(3) + 'Z';
}
async function talk(lines, parent = stage) {
  for (const line of lines) {
    sfx('meow');
    const layer = el('div', 'layer', parent), box = el('div', 'cloud', layer);
    box.innerHTML = `<svg viewBox="0 0 320 200" preserveAspectRatio="none"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#ffe3ef"/></linearGradient></defs><path d="${cloudPath()}" fill="url(#g)" stroke="#e75a93" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`;
    el('p', 'say', box).textContent = fill(line);
    el('p', 'hint', box).textContent = C.tap;
    const shown = Date.now();
    await new Promise(r => layer.onclick = () => { if (Date.now() - shown > 350) r(); });
    layer.remove();
  }
}

skip.onclick = () => skipNow();

async function enter() {
  await Promise.race([loads['catWalk.png'], sleep(4000)]);
  const cat = img('catWalk.png', 'cat'), u = unit();
  const from = -(innerWidth / 2 + 50 * u), steps = 24;
  const frames = Array.from({ length: steps + 1 }, (_, i) => {
    const p = i / steps, tug = i % 2 && i < steps;
    return { transform: `translate(${from * (1 - p) - (tug ? 3 * u : 0)}px,${tug ? -1.5 * u : 0}px) rotate(${tug ? -3 : 0}deg)` };
  });
  const anim = cat.animate(frames, { duration: 4500, easing: 'linear' });
  skip.hidden = false;
  skipNow = () => anim.finish();
  await anim.finished;
  skip.hidden = true;
  cat.style.visibility = '';
  cat.src = A('cat.png');
  return cat;
}

function askName() {
  return new Promise(done => {
    const box = el('div', 'ask'), input = el('input', '', box), ok = el('button', '', box);
    input.placeholder = C.namePlaceholder;
    input.setAttribute('aria-label', C.namePlaceholder);
    input.maxLength = 30;
    ok.textContent = C.confirm;
    let length = 0;
  input.oninput = () => {
    if (input.value.length > length) { sfx('text'); confetti(input); }
    length = input.value.length;
  };
  const submit = async () => {
      if (!input.value.trim()) return input.focus();
      user = input.value.trim();
      sfx('confirm');
      ok.disabled = true;
      input.blur();
      box.classList.add('gone');
      await sleep(550);
      box.remove();
      done();
    };
    ok.onclick = submit;
    input.onkeydown = e => { if (e.key === 'Enter' && !ok.disabled) submit(); };
  });
}

function toss() {
  const p = img(props[Math.floor(Math.random() * props.length)], 'prop'), u = unit();
  const x = rand(-100, 100) * u, spin = rand(-720, 720);
  p.animate([
    { transform: 'translate(0,0) rotate(0) scale(.3)', easing: 'ease-out' },
    { transform: `translate(${x * .35}px,${-rand(25, 55) * u}px) rotate(${spin * .4}deg)`, offset: .4, easing: 'ease-in' },
    { transform: `translate(${x}px,${innerHeight}px) rotate(${spin}deg)` }
  ], { duration: rand(900, 1800), fill: 'forwards' }).onfinish = () => p.remove();
}

async function search(cat) {
  cat.src = A('catFind.png');
  cat.style.visibility = '';
  const u = unit();
  const shake = cat.animate(
    [-1, 1, -1].map(d => ({ transform: `translateX(${d * 1.5 * u}px) rotate(${d * 2}deg)` })),
    { duration: 220, iterations: Infinity });
  const timer = setInterval(toss, 220);
  let skipped = false;
  skip.hidden = false;
  await Promise.race([sleep(rand(2000, 4000)), new Promise(r => skipNow = () => { skipped = true; r(); })]);
  clearInterval(timer);
  shake.cancel();
  cat.style.visibility = '';
  cat.src = A('cat.png');
  skip.hidden = true;
  if (skipped) document.querySelectorAll('.prop').forEach(p => p.remove());

  const gift = img('present.png', 'present'), k = unit();
  // Still tappable if present.png is missing
  gift.onerror = () => { gift.removeAttribute('src'); gift.style.background = '#e75a93'; };
  const pop = gift.animate([
    { transform: 'scale(.3)' },
    { transform: `translateY(${-45 * k}px) rotate(200deg) scale(1)`, offset: .5 },
    { transform: `translateY(${8 * k}px) rotate(360deg) scale(1)`, offset: .75 },
    { transform: `translateY(${8 * k}px) rotate(360deg) scale(2.2)` }
  ], { duration: 1600, easing: 'ease-in-out', fill: 'forwards' });
  if (skipped) pop.finish();
  await pop.finished;
  return gift;
}

async function reveal() {
  sfx('present');
  const curtain = $('#curtain'), label = $('#loading');
  curtain.classList.add('on');
  await sleep(2100);
  stage.innerHTML = '';
  const show = () => { if (pending.size) label.textContent = C.loading.replace('[asset]', [...pending][0]); };
  show();
  const poll = setInterval(show, 150);
  await Promise.all(Object.values(loads));
  clearInterval(poll);
  label.textContent = '';
  await buildTree();
  curtain.classList.remove('on');
}

/* Left and right edge of the tree at each height, read from tree.png's transparency */
function treeEdges(pic) {
  const tri = y => { const half = Math.max(.06, .42 * (y - .05) / .75); return [.5 - half, .5 + half]; };
  try {
    const c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = c.height = 100;
    x.drawImage(pic, 0, 0, 100, 100);
    const d = x.getImageData(0, 0, 100, 100).data;
    return y => {
      const row = Math.floor(y * 100), t = tri(y);
      const solid = [...Array(100).keys()].filter(i => d[(row * 100 + i) * 4 + 3] > 128);
      if (!solid.length) return t;
      return [Math.max(t[0], solid[0] / 100), Math.min(t[1], (solid.at(-1) + 1) / 100)];
    };
  } catch { return tri; }
}

/* Rows that get wider toward the bottom, each drooping a little like a garland */
function spots(n, w, h, edges) {
  for (let size = w * .14; size > 8; size *= .92) {
    for (let R = Math.ceil((Math.sqrt(8 * n + 1) - 1) / 2); R <= Math.floor(.55 * h / (size * 1.6)); R++) {
      const rows = Array.from({ length: R }, (_, i) => {
        const y = .25 + .55 * (i + .5) / R, [l, r] = edges(y);
        const left = l * w + size * .3, span = Math.max(0, (r - l) * w - size * .6);
        return { y: y * h, left, span, max: Math.floor(span / (size * 1.3)), count: 0 };
      });
      if (rows.reduce((s, r) => s + r.max, 0) < n) continue;
      for (let k = 0; k < n; k++) {
        rows.filter(r => r.count < r.max)
          .sort((a, b) => (a.count + 1) / a.max - (b.count + 1) / b.max)[0].count++;
      }
      const out = rows.flatMap(r => Array.from({ length: r.count }, (_, j) => {
        const p = (j + .5) / r.count;
        return { x: r.left + r.span * p + rand(-.1, .1) * size, y: r.y + size * (.35 * Math.sin(Math.PI * p) + rand(-.15, .15)) };
      }));
      return { size, out };
    }
  }
  return { size: 0, out: [] };
}

const snowman = '<svg viewBox="-12 0 84 80"><path d="M13 52L-6 41M0 44.5l-1-8M0 44.5l-9 1M47 52l19-11M60 44.5l1-8M60 44.5l9 1" fill="none" stroke="#a9744a" stroke-width="2.5" stroke-linecap="round"/><g fill="#fff" stroke="#b9d3ee" stroke-width="1.5"><circle cx="30" cy="57" r="21"/><circle cx="30" cy="28" r="15"/></g><path d="M18 16h24M23 15V4h14v11z" fill="#222" stroke="#222" stroke-width="3"/><g fill="#222"><circle cx="25" cy="25" r="2"/><circle cx="35" cy="25" r="2"/><circle cx="30" cy="53" r="2"/><circle cx="30" cy="63" r="2"/></g><path d="M30 29l11 3-11 2z" fill="#ff8a2a"/><path d="M19 39q11 7 22 0M37 42l4 13" fill="none" stroke="#e75a93" stroke-width="5" stroke-linecap="round"/></svg>';

function decorate() {
  /* String lights: three swags with five bulbs each */
  const bulbs = Array.from({ length: 15 }, (_, i) => {
    const t = (i % 5 + .5) / 5, x = 100 * (Math.floor(i / 5) + t), y = 4 + 64 * t * (1 - t);
    return `<g transform="translate(${x} ${y})"><rect x="-2" width="4" height="4" fill="#9aa8b5"/><ellipse class="bulb" cy="9" rx="4" ry="6" style="animation-delay:-${i % 4}s"/></g>`;
  }).join('');
  el('div', 'lights').innerHTML = `<svg viewBox="0 0 300 40"><path d="M0 4Q50 36 100 4Q150 36 200 4Q250 36 300 4" fill="none" stroke="#6f8f7c" stroke-width="1.5"/>${bulbs}</svg>`;

  /* Snowmen: [left %, bottom, width] */
  [[0, 6, 21], [18, 18, 15], [63, 16, 17], [79, 22, 19]].forEach(([left, bottom, size]) => {
    const b = el('button', 'snowman');
    b.innerHTML = snowman;
    if (left > 50) b.firstChild.style.transform = 'scaleX(-1)';
    b.addEventListener('pointerdown', () => sfx('snow'));
    b.setAttribute('aria-label', 'Snowman');
    Object.assign(b.style, { left: left + '%', bottom: `calc(var(--u) * ${bottom})`, width: `calc(var(--u) * ${size})` });
    b.onpointerdown = () => b.animate([
      { transform: 'scale(1)' }, { transform: 'scale(1.3,.65)' },
      { transform: 'scale(.88,1.15)' }, { transform: 'scale(1.06,.95)' }, { transform: 'scale(1)' }
    ], { duration: 500, easing: 'ease-out' });
  });

  nightSky();
  snowfall();
}

function nightSky() {
  const sky = el('div', 'sky', document.body);
  for (let i = 0; i < 60; i++) {
    const star = el('i', 'star', sky);
    star.style.cssText = `left:${rand(0, 100)}%;top:${rand(0, 70)}%;width:${rand(2, 4)}px;height:${rand(2, 4)}px;animation-duration:${rand(1.2, 3.5)}s;animation-delay:-${rand(0, 3)}s`;
  }
  sky.insertAdjacentHTML('beforeend',
    '<svg class="moon" viewBox="0 0 64 64"><path d="M40 4A29 29 0 1 0 60 48A24 24 0 0 1 40 4Z" fill="#ffe9a3"/></svg>' +
    '<svg class="ground" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 8Q18 -2 38 9T72 8T100 5V100H0Z" fill="#a9c3ea"/><path d="M0 22Q22 8 48 20T100 17V100H0Z" fill="#d5e4fa"/></svg>');
}

/* Snow drawn on a canvas, drifting from top left to bottom right */
function snowfall() {
  const canvas = el('canvas', 'flakes', document.body), pen = canvas.getContext('2d');
  const flake = y => {
    const speed = rand(50, 110);
    return { x: rand(-.6, 1) * innerWidth, y, r: rand(1.2, 4), speed, age: 0, life: rand(.4, 1.2) * innerHeight / speed };
  };
  const flakes = Array.from({ length: 40 }, () => flake(rand(0, .8) * innerHeight));
  let last = performance.now();
  requestAnimationFrame(function draw(now) {
    const step = Math.max(0, Math.min(.05, (now - last) / 1000)), ratio = window.devicePixelRatio || 1;
    last = now;
    if (canvas.width !== Math.round(innerWidth * ratio) || canvas.height !== Math.round(innerHeight * ratio)) {
      canvas.width = Math.round(innerWidth * ratio);
      canvas.height = Math.round(innerHeight * ratio);
    }
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, innerWidth, innerHeight);
    pen.fillStyle = '#fff';
    flakes.forEach((f, i) => {
      f.age += step;
      f.x += f.speed * .6 * step;
      f.y += f.speed * step;
      if (f.age > f.life || f.y > innerHeight) return flakes[i] = flake(-5);
      pen.globalAlpha = Math.max(0, Math.min(.9, f.age * 2, f.life - f.age));
      pen.beginPath();
      pen.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      pen.fill();
    });
    requestAnimationFrame(draw);
  });
}

async function buildTree() {
  document.body.classList.add('final');
  const pic = await loads['tree.png'];
  const ratio = pic.naturalWidth ? pic.naturalWidth / pic.naturalHeight : .75;
  const room = stage.clientHeight - 39 * unit();
  const w = Math.min(stage.clientWidth * .98, room * ratio), h = w / ratio;
  const tree = el('div', 'tree');
  Object.assign(tree.style, { width: w + 'px', height: h + 'px', top: 12 * unit() + (room - h) / 2 + 'px' });
  img('tree.png', '', tree);
  decorate();
  const frames = [];
  for (const file of frameFiles) if ((await loads[file]).naturalWidth) frames.push(file);
  const seen = new Set();
  let warned = false;
  const { size, out } = spots(C.memories.length, w, h, treeEdges(pic));
  out.forEach((p, i) => {
    const m = C.memories[i], b = el('button', 'orn', tree);
    b.setAttribute('aria-label', m.message || C.defaultMessage);
    Object.assign(b.style, { left: (p.x - size / 2) / w * 100 + '%', top: (p.y - size / 2) / h * 100 + '%', width: size + 'px', height: size + 'px', animationDelay: -rand(0, 3) + 's' });
    img(frames[Math.floor(Math.random() * frames.length)] || frameFiles[0], 'frame', b);
    img(m.image, 'icon', b);
    if (C.iconSize) b.style.setProperty('--icon', C.iconSize + '%');
    b.onclick = () => { seen.add(i); openCard(m.image, m.message || C.defaultMessage); };
  });
  const btn = el('button');
  btn.id = 'personal';
  btn.setAttribute('aria-label', C.personalButton);
  img('card.png', '', btn);
  btn.onclick = async () => {
    if (warned || seen.size >= out.length) return openCard('personalImage.png', C.personalMessage);
    warned = true;
    const dark = el('div', 'modal', document.body);
    await talk([C.earlyPeek || 'Look around the ornaments before this, will ya ?'], el('div', 'peek', dark));
    dark.remove();
  };
}

const mistletoe = '<svg viewBox="0 0 60 44"><path d="M30 16C18 4 6 10 2 22c12 8 24 4 28-6zM30 16C42 4 54 10 58 22c-12 8-24 4-28-6z" fill="#2f7d46"/><path d="M30 2v16" stroke="#14543a" stroke-width="3"/><g fill="#fff" stroke="#9bb8a4"><circle cx="24" cy="24" r="5"/><circle cx="36" cy="24" r="5"/><circle cx="30" cy="32" r="5"/></g></svg>';

function viewImage(src) {
  const v = el('div', 'viewer', document.body), surface = el('div', 'surface', v), pic = el('img', '', surface);
  pic.src = src;
  pic.alt = '';
  let s = 1, x = 0, y = 0, last = 0;
  const points = new Map();
  const clamp = (n, max) => Math.max(-max, Math.min(max, n));
  const apply = () => {
    x = clamp(x, (s - 1) * surface.clientWidth / 2);
    y = clamp(y, (s - 1) * surface.clientHeight / 2);
    pic.style.transform = `translate(${x}px,${y}px) scale(${s})`;
  };
  // cx and cy are measured from the centre of the screen
  const zoom = (factor, cx = 0, cy = 0) => {
    const next = Math.max(1, Math.min(5, s * factor)), k = next / s;
    x = cx - (cx - x) * k;
    y = cy - (cy - y) * k;
    s = next;
    apply();
  };
  const at = e => [e.clientX - innerWidth / 2, e.clientY - innerHeight / 2];
  surface.onpointerdown = e => {
    surface.setPointerCapture(e.pointerId);
    points.set(e.pointerId, at(e));
    if (points.size === 1) {
      if (Date.now() - last < 300) { zoom(s > 1 ? 1 / s : 2.5, ...at(e)); last = 0; }
      else last = Date.now();
    } else last = 0;
  };
  surface.onpointermove = e => {
    const prev = points.get(e.pointerId);
    if (!prev) return;
    const now = at(e), other = [...points].find(([id]) => id !== e.pointerId)?.[1];
    const share = other ? 2 : 1;
    x += (now[0] - prev[0]) / share;
    y += (now[1] - prev[1]) / share;
    points.set(e.pointerId, now);
    if (other) {
      const dist = p => Math.hypot(p[0] - other[0], p[1] - other[1]);
      zoom(dist(now) / (dist(prev) || 1), (now[0] + other[0]) / 2, (now[1] + other[1]) / 2);
    } else apply();
  };
  surface.onpointerup = surface.onpointercancel = e => points.delete(e.pointerId);
  surface.onwheel = e => zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, ...at(e));
  const button = (cls, label, parent, action) => {
    const b = el('button', cls, parent);
    b.textContent = label;
    b.onclick = action;
  };
  button('close', 'X', v, () => v.remove());
  const bar = el('div', 'zoombar', v);
  button('', '−', bar, () => zoom(1 / 1.4));
  button('', '+', bar, () => zoom(1.4));
}

function openCard(file, text) {
  sfx('envelope');
  const modal = el('div', file === 'personalImage.png' ? 'modal love' : 'modal', document.body), close = el('button', 'close', modal);
  close.textContent = 'X';
  const scene = el('div', 'scene', modal);
  const back = el('div', 'env back', scene), card = el('div', 'card', scene), front = el('div', 'env front', scene);
  const photo = img(file, '', el('div', 'half', card));
  photo.onclick = () => viewImage(photo.src);
  el('div', 'divider', card).innerHTML = mistletoe;
  el('p', '', el('div', 'half', card)).textContent = fill(text);
  const timing = { duration: 2400, easing: 'ease-in-out' };
  const inside = 'translateY(20%) scale(.75)', above = 'translateY(-80%) scale(.75)';
  card.animate([
    { transform: inside, zIndex: 1 },
    { transform: inside, zIndex: 1, offset: .2 },
    { transform: above, zIndex: 1, offset: .62 },
    { transform: above, zIndex: 3, offset: .63 },
    { transform: 'none', zIndex: 3 }
  ], timing);
  [back, front].forEach(e => e.animate(
    [{ opacity: 1 }, { opacity: 1, offset: .7 }, { opacity: 0 }], timing));
  close.onclick = () => modal.remove();
  modal.onclick = e => { if (e.target === modal || e.target === scene) modal.remove(); };
}

(async () => {
  document.title = C.title;
  skip.textContent = C.skip;
  const cat = await enter();
  await talk(C.greeting);
  await askName();
  await talk(C.afterName);
  const gift = await search(cat);
  await talk(C.found);
  gift.onclick = reveal;
  gift.setAttribute('role', 'button');
})();
