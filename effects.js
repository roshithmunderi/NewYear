/* Canvas effects: stars, fireworks (round and heart-shaped), drifting petals.
   Built to stay smooth without a graphics card: stars are drawn once, petals are
   pre-drawn images, each firework is a few strokes, and quality drops if frames run slow. */
window.FX = (() => {
  const canvas = document.getElementById("fx");
  const ctx = canvas.getContext("2d");
  const starCanvas = document.getElementById("stars");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const COLORS = ["#ffd08a", "#ff6f86", "#ffb3c1", "#fff1de", "#c9a6ff", "#8fc7ff"];
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  // main.js switches these as the page scrolls
  const state = { fireworks: true, petals: false };
  let W = 0, H = 0, petals = [], rockets = [], bursts = [], petalAlpha = 0, dirty = false;

  // Quality levels: canvas resolution, and how many screen frames per drawn frame
  const dpr = window.devicePixelRatio || 1;
  const LEVELS = [
    { scale: Math.min(dpr, 1.5), every: 1 },
    { scale: Math.min(dpr, 1), every: 1 },
    { scale: Math.min(dpr, 1) * .7, every: 2 },
  ];
  let level = 0;

  function applyScale() {
    const { scale } = LEVELS[level];
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w === W && h === H) return;
    W = w; H = h;
    applyScale();
    drawStars();
    petals = Array.from({ length: W < 600 ? 14 : 24 }, () => newPetal(rand(-H * .3, H)));
  }

  function drawStars() {
    const s = Math.min(dpr, 2), c = starCanvas.getContext("2d");
    starCanvas.width = W * s; starCanvas.height = H * s;
    c.scale(s, s);
    c.fillStyle = "#fff1de";
    for (let i = Math.min(220, Math.round(W * H / 5000)); i--;) {
      c.globalAlpha = rand(.25, .95);
      c.beginPath(); c.arc(rand(0, W), rand(0, H * .85), rand(.4, 1.5), 0, TAU); c.fill();
    }
  }

  const petalImages = ["#ff8fa3", "#ffb3c1", "#f2607c"].map((color) => {
    const img = document.createElement("canvas"), c = img.getContext("2d");
    img.width = img.height = 48;
    c.translate(24, 26); c.scale(17, 17);
    c.fillStyle = color;
    c.moveTo(0, 1);
    c.bezierCurveTo(-1.3, 0, -.8, -1.2, 0, -.7);
    c.bezierCurveTo(.8, -1.2, 1.3, 0, 0, 1);
    c.fill();
    return img;
  });

  function newPetal(y = -20) {
    return { x: rand(0, W), y, r: rand(14, 30), a: rand(0, TAU), spin: rand(-1, 1),
             v: rand(28, 60), sway: rand(15, 40), p: rand(0, TAU), img: pick(petalImages) };
  }

  function launch(x = rand(W * .12, W * .88), y = rand(H * .1, H * .45), heart = Math.random() < .25) {
    rockets.push({ x: x + rand(-40, 40), y: H, sx: x, sy: H, tx: x, ty: y, t: 0, heart, c: pick(COLORS) });
  }

  // A burst is up to three groups; each group shares a colour and fades together
  function burst(x, y, heart, color) {
    const size = Math.min(Math.max(Math.min(W, H) / 700, .6), 1.3) * (heart ? 17 : 1);
    const n = heart ? 72 : W < 600 ? 48 : 66;
    const groups = heart
      ? [{ c: "#ff6f86", max: 2.1 }, { c: "#ffb3c1", max: 1.8 }]
      : [{ c: color, max: 1.9 }, { c: color, max: 1.35 }, { c: pick(COLORS), max: 1.6 }];
    groups.forEach((g) => { g.life = 0; g.dots = []; });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const v = rand(60, 330);
      const vx = heart ? 16 * Math.sin(a) ** 3 : Math.cos(a) * v;
      const vy = heart ? -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) : Math.sin(a) * v;
      groups[i % groups.length].dots.push({ x, y, vx: vx * size, vy: vy * size });
    }
    bursts.push(...groups);
  }

  function draw(now, dt) {
    petalAlpha += ((state.petals && !calm ? 1 : 0) - petalAlpha) * Math.min(1, dt * 3);
    const showPetals = petalAlpha > .02;
    const busy = showPetals || rockets.length || bursts.length;
    if (!busy && !dirty) return;

    const { scale } = LEVELS[level];
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    dirty = busy;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    ctx.lineWidth = 2.2;
    rockets = rockets.filter((r) => {
      r.t += dt / .9;
      const e = 1 - (1 - Math.min(r.t, 1)) ** 2;
      const px = r.x, py = r.y;
      r.x = r.sx + (r.tx - r.sx) * e; r.y = r.sy + (r.ty - r.sy) * e;
      ctx.globalAlpha = .9; ctx.strokeStyle = r.c;
      ctx.beginPath(); ctx.moveTo(px, py + 8); ctx.lineTo(r.x, r.y); ctx.stroke();
      if (r.t < 1) return true;
      burst(r.x, r.y, r.heart, r.c);
      return false;
    });

    const k = Math.exp(-1.7 * dt);
    bursts = bursts.filter((b) => {
      b.life += dt;
      if (b.life >= b.max) return false;
      ctx.globalAlpha = (1 - b.life / b.max) ** 1.3;
      ctx.strokeStyle = b.c;
      ctx.beginPath();
      for (const s of b.dots) {
        s.vx *= k; s.vy = s.vy * k + 45 * dt;
        s.x += s.vx * dt; s.y += s.vy * dt;
        ctx.moveTo(s.x - s.vx * .07, s.y - s.vy * .07);
        ctx.lineTo(s.x, s.y + .5);
      }
      ctx.stroke();
      return true;
    });

    if (showPetals) {
      ctx.globalAlpha = petalAlpha * .75;
      petals.forEach((p, i) => {
        p.y += p.v * dt; p.a += p.spin * dt;
        if (p.y > H + 20) petals[i] = newPetal();
        const cos = Math.cos(p.a) * scale, sin = Math.sin(p.a) * scale;
        const tilt = .55 + .35 * Math.sin(now / 900 + p.p);
        ctx.setTransform(cos, sin, -sin * tilt, cos * tilt,
          (p.x + Math.sin(now / 1400 + p.p) * p.sway) * scale, p.y * scale);
        ctx.drawImage(p.img, -p.r / 2, -p.r / 2, p.r, p.r);
      });
    }
    ctx.globalAlpha = 1;
  }

  // Step quality down when a run of 40 frames averages under about 48 a second
  let slowTime = 0, slowFrames = 0;
  function watchSpeed(gap) {
    if (gap > 250 || level === LEVELS.length - 1) return; // tab switch, or already lowest
    slowTime += gap;
    if (++slowFrames < 40) return;
    if (slowTime / slowFrames > 21) { level++; applyScale(); }
    slowTime = slowFrames = 0;
  }

  let last = performance.now(), pending = 0, tick = 0, next = .3;
  function loop(now) {
    requestAnimationFrame(loop);
    const gap = now - last;
    last = now;
    watchSpeed(gap);
    pending += gap / 1000;
    if (++tick % LEVELS[level].every) return;
    const dt = Math.min(pending, .06);
    pending = 0;
    if (state.fireworks && !calm && (next -= dt) <= 0) {
      launch();
      next = rand(.6, 1.4);
    }
    draw(now, dt);
  }

  resize();
  addEventListener("resize", resize);
  requestAnimationFrame(loop);
  return { state, launch, size: () => ({ W, H }), quality: () => level };
})();
