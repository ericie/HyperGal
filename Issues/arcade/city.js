// The street and the game billboards share a camera and a central vanishing point.
window.ArcadeCity = function createArcadeCity(stage, items) {
  const canvas = document.createElement('canvas');
  canvas.className = 'city-street';
  canvas.setAttribute('aria-hidden', 'true');
  stage.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const spacing = 2.3;
  const firstGame = 2.65;
  const route = firstGame + spacing * (items.length - 1) + .1;
  const heights = [2.1, 3.7, 1.4, 2.8, 4.1, 1.8, 2.4, 1.25, 3.35, 2.65, 1.6];
  let width, height, horizon, lastPosition;

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    horizon = height * .59;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    // A billboard's centre always sits .95 stage-heights above the street in its own
    // unscaled units, so one post length per sign meets the ground at every depth.
    const billboard = Math.min(width * .68, height * .97);
    for (const item of items) item.style.width = billboard + 'px';
    for (const item of items) item.style.setProperty('--post', Math.max(0, height * .95 - item.offsetHeight / 2) + 'px');
    lastPosition = undefined;
    draw(0);
  }

  function point(x, y, z) {
    return [width * (.5 + .83 * x / z), horizon + height * (.86 - y) / z];
  }

  function face(points, fill) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const vertex of points.slice(1)) ctx.lineTo(...vertex);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.stroke();
  }

  function block(side, setback, breadth, top, base, front, back) {
    const inner = side * setback;
    const outer = side * (setback + breadth);
    const a = point(inner, top, front), b = point(outer, top, front);
    const c = point(inner, top, back);
    face([a, c, point(inner, base, back), point(inner, base, front)], '#1b1215');
    face([a, b, point(outer, base, front), point(inner, base, front)], '#141416');
    if (top < .86) face([a, b, point(outer, top, back), c], '#23171a');
  }

  function drawStreet(camera) {
    ctx.fillStyle = '#131316';
    ctx.fillRect(0, 0, width, height);
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = '#eabf54';
    ctx.beginPath();
    for (let x = -1.6; x <= 1.61; x += .2) {
      ctx.moveTo(...point(x, 0, 48));
      ctx.lineTo(...point(x, 0, .5));
    }
    for (let z = .5 + (.36 - ((camera + .5) % .36 + .36) % .36); z < 48; z += .36) {
      ctx.moveTo(...point(-1.6, 0, z));
      ctx.lineTo(...point(1.6, 0, z));
    }
    ctx.stroke();

    // Draw from the far end forward so nearer, opaque facades hide the grid.
    const first = Math.floor(camera / 1.45);
    for (let row = first + 31; row >= first - 1; row--) {
      for (const side of [-1, 1]) {
        const seed = Math.abs(row * 7 + (side < 0 ? 3 : 12));
        const front = row * 1.45 + (side < 0 ? .12 : .73) - camera;
        const back = front + 1.23;
        if (back < .65) continue;
        const z = Math.max(.35, front);
        const setback = .96 + (seed % 4) * .085;
        const red = Math.round(232 - Math.min(z, 40) * 2.2);
        ctx.strokeStyle = `rgb(${red} 48 48)`;
        ctx.lineWidth = Math.max(1, 1.6 - z * .06);
        const top = heights[seed % heights.length];
        block(side, setback, .74, top, 0, z, back);
        if (seed % 3 !== 0) block(side, setback - .25, .48, .28 + seed % 4 * .11, 0, z, back - .12);
      }
    }
  }

  function draw(progress) {
    if (progress === lastPosition) return;
    lastPosition = progress;
    const camera = route * progress;
    drawStreet(camera);
    items.forEach((item, index) => {
      const depth = firstGame + index * spacing - camera;
      if (depth < .1 || depth > 9) {
        item.style.transform = 'translateX(-300vw)';
        return;
      }
      const side = index % 2 ? 1 : -1;
      const x = side * width * .395 / depth;
      const y = -height * .09 / depth;
      item.style.transform = `translate(${x}px,${y}px) scale(${1/depth}) translate(-50%,-50%)`;
      item.style.opacity = Math.min(1, (9 - depth) / 2);
      item.style.zIndex = items.length - index;
    });
  }

  return {resize, draw, focusProgress: index => (firstGame + index * spacing - 1.65) / route};
};
