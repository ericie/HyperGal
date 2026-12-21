// Video feedback for the TV: the live picture leaves the set as widening bands of its own
// pixels. Each band keeps the frame it was born with, so a channel change travels outward.
window.ArcadeSignal = function createArcadeSignal(stage, {contour, glass, source, moving}) {
  const canvas = document.createElement('canvas');
  canvas.className = 'tv-signal';
  canvas.setAttribute('aria-hidden', 'true');
  stage.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const bands = 9, period = 1150, first = 1.12;
  const frameWidth = 64, frameHeight = 48;
  let width = 0, height = 0, density = 1, growth = 1.2;
  let phase = 0, rings = [], pool = [], boost = 0, last = 0, frame = 0, visible = false;

  function snapshot() {
    const picture = source();
    if (!picture) return null;
    const still = pool.pop() || Object.assign(document.createElement('canvas'), {width: frameWidth, height: frameHeight});
    const paint = still.getContext('2d');
    paint.fillStyle = '#000';
    paint.fillRect(0, 0, frameWidth, frameHeight);
    paint.drawImage(picture, 0, 0, frameWidth, frameHeight);
    return still;
  }

  function resize() {
    width = stage.clientWidth;
    height = stage.clientHeight;
    density = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    const box = glass();
    if (box) growth = (Math.max(width / box.w, height / box.h) * 1.5 / first) ** (1 / bands);
    render();
  }

  function trace(box, scale) {
    const w = box.w * scale, h = box.h * scale;
    const x = box.x + box.w / 2 - w / 2, y = box.y + box.h / 2 - h / 2;
    for (const [command, ...n] of contour) {
      const p = n.map((v, i) => i % 2 ? y + v * h : x + v * w);
      if (command === 'M') ctx.moveTo(...p);
      else if (command === 'L') ctx.lineTo(...p);
      else ctx.quadraticCurveTo(...p);
    }
    ctx.closePath();
  }

  function render() {
    const box = glass();
    if (!box || !width) return;
    if (!rings.length) {
      for (let i = 0; i <= bands; i++) {
        const still = snapshot();
        if (!still) return;
        rings.push({still, birth: Math.floor(phase) - i});
      }
    }
    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = false;
    for (const ring of rings) {
      const age = phase - ring.birth;
      const outer = first * growth ** age, inner = outer / growth ** .56;
      const w = box.w * outer, h = box.h * outer;
      const fade = Math.max(0, 1 - age / (bands + 1));
      ctx.beginPath();
      trace(box, outer);
      trace(box, inner);
      ctx.save();
      ctx.clip('evenodd');
      ctx.globalAlpha = fade * .8;
      ctx.drawImage(ring.still, box.x + box.w / 2 - w / 2, box.y + box.h / 2 - h / 2, w, h);
      ctx.restore();
      ctx.globalAlpha = .55 * fade;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function tick(now) {
    frame = 0;
    if (!visible) return;
    const elapsed = Math.min(50, now - (last || now));
    last = now;
    if (moving()) {
      const before = Math.floor(phase);
      phase += elapsed / period * (1 + boost);
      boost *= .94 ** (elapsed / 16.7);
      if (Math.floor(phase) !== before && rings.length) {
        const still = snapshot();
        if (still) rings.unshift({still, birth: Math.floor(phase)});
        while (rings.length > bands + 1) pool.push(rings.pop().still);
      }
      render();
      frame = requestAnimationFrame(tick);
    }
  }
  function wake() {
    if (!visible) return;
    render();
    if (!frame) { last = 0; frame = requestAnimationFrame(tick); }
  }
  new IntersectionObserver(entries => {
    visible = entries.at(-1).isIntersecting;
    wake();
  }).observe(stage);

  return {resize, wake, kick(amount) { boost = Math.min(7, boost + amount); }, refresh() { while (rings.length) pool.push(rings.pop().still); render(); }};
};
