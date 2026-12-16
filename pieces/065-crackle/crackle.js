(() => {
  'use strict';
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d', {alpha: false});
  if (!ctx) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const secondsPerDoubling = 3.8;
  const turnRate = Math.PI / 82;
  const mix = (a, b, t) => ({x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t});
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const cross = (a, b, p) => (b.x-a.x)*(p.y-a.y) - (b.y-a.y)*(p.x-a.x);
  const mean = points => ({
    x: points.reduce((sum,p) => sum+p.x, 0) / points.length,
    y: points.reduce((sum,p) => sum+p.y, 0) / points.length
  });
  const onCurve = (e, t) => mix(mix(e.a,e.c,t), mix(e.c,e.b,t), t);
  const clamp = t => Math.max(0, Math.min(1, t));

  // A cell carries both its convex construction polygon and its curved outline.
  // Each edge is a quadratic, so a new junction can land exactly on an older seam.
  function cell(poly, rim) {
    const hull = rim.flatMap(e => [e.a, e.c, e.b]);
    const left = Math.min(...hull.map(p => p.x)), right = Math.max(...hull.map(p => p.x));
    const top = Math.min(...hull.map(p => p.y)), bottom = Math.max(...hull.map(p => p.y));
    return {poly, rim, left, right, top, bottom, span: Math.max(right-left,bottom-top),
      threshold: .78 + Math.random() * .6};
  }

  // Clip the polygon to the half-plane closer to site a than site b.
  function clip(poly, a, b) {
    const nx = b.x-a.x, ny = b.y-a.y;
    const offset = ((a.x+b.x)*nx + (a.y+b.y)*ny) / 2;
    const side = p => p.x*nx + p.y*ny - offset;
    const out = [];
    let p = poly[poly.length-1], dp = side(p);
    for (const q of poly) {
      const dq = side(q);
      if ((dp < 0) !== (dq < 0)) out.push(mix(p, q, dp/(dp-dq)));
      if (dq <= 0) out.push(q);
      p = q; dp = dq;
    }
    return out;
  }

  // Sample the convex polygon by triangle area, including long narrow plates.
  function sitesIn(poly) {
    const center = mean(poly), weights = [];
    let area = 0;
    for (let i = 0; i < poly.length; i++) {
      area += Math.abs(cross(center,poly[i],poly[(i+1)%poly.length]));
      weights.push(area);
    }
    function sample() {
      const pick = Math.random()*area;
      const i = weights.findIndex(w => w >= pick);
      return mix(center, mix(poly[i],poly[(i+1)%poly.length],Math.random()), Math.sqrt(Math.random()));
    }
    const sites = [sample()];
    const count = 4 + Math.floor(Math.random()*5);
    while (sites.length < count) {
      // A second candidate limits slivers without regularizing the whole field.
      const a = sample(), b = sample();
      const clearance = p => Math.min(...sites.map(s => dist(p,s)));
      sites.push(clearance(a) > clearance(b) ? a : b);
    }
    return sites;
  }

  function scheduleGrowth(seams) {
    // The interior bisectors meet in threes. A degree-one tip lies on the rim.
    const vertices = new Map();
    function junction(p) {
      const key = p.x.toFixed(8) + ',' + p.y.toFixed(8);
      if (!vertices.has(key)) vertices.set(key, {degree: 0, arrival: Infinity});
      const vertex = vertices.get(key);
      vertex.degree++;
      return vertex;
    }
    const links = seams.map(e => ({
      edge: e, a: junction(e.a), b: junction(e.b), length: dist(e.a,e.b)
    }));
    const tips = [...vertices.values()].filter(v => v.degree === 1);
    for (const tip of tips) tip.arrival = 0;
    // These graphs have only a handful of edges. Relax once per vertex at most.
    for (let i = 0; i < vertices.size; i++) {
      let changed = false;
      for (const {a,b,length} of links) {
        if (a.arrival+length < b.arrival) { b.arrival = a.arrival+length; changed = true; }
        if (b.arrival+length < a.arrival) { a.arrival = b.arrival+length; changed = true; }
      }
      if (!changed) break;
    }
    const reach = Math.max(...links.map(({a,b,length}) => Math.min(a.arrival,b.arrival)+length));
    for (const {edge,a,b,length} of links) {
      edge.reverse = a.arrival > b.arrival;
      edge.delay = .28*Math.min(a.arrival,b.arrival)/reach;
      edge.span = Math.max(.001,.28*length/reach);
    }
  }

  function split(parent) {
    if (parent.children) return;
    const {poly, rim} = parent;
    const sites = sitesIn(poly);
    const children = [], seams = [], shared = new Map();
    const center = mean(poly), curvedCenter = mean(rim.map(e => e.a));
    function position(p) {
      // Carry the displacement of the boundary into the triangle under this point.
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i+1)%poly.length];
        const area = cross(center,a,b);
        if (area <= 1e-12) continue;
        const u = cross(center,p,b)/area, v = cross(center,a,p)/area;
        if (u >= -1e-8 && v >= -1e-8 && u+v > 1e-10) {
          return mix(curvedCenter,onCurve(rim[i],clamp(v/(u+v))),u+v);
        }
      }
      return curvedCenter;
    }
    for (const site of sites) {
      let face = poly;
      for (const other of sites) if (other !== site) face = clip(face,site,other);
      const edges = face.map((a,i) => {
        const b = face[(i+1)%face.length];
        const mid = mix(a,b,.5);
        // Extract the exact subcurve for edges inherited from the parent.
        for (let j = 0; j < poly.length; j++) {
          const p = poly[j], q = poly[(j+1)%poly.length];
          const length = dist(p,q);
          if (length <= 1e-10 || Math.abs(cross(p,q,mid)) > length*1e-9) continue;
          const param = v => clamp(((v.x-p.x)*(q.x-p.x)+(v.y-p.y)*(q.y-p.y))/(length*length));
          const start = param(a), end = param(b), e = rim[j];
          const from = onCurve(e,start), to = onCurve(e,end);
          const tangent = mix({x:e.c.x-e.a.x,y:e.c.y-e.a.y},{x:e.b.x-e.c.x,y:e.b.y-e.c.y},start);
          return {a:from, c:{x:from.x+(end-start)*tangent.x,y:from.y+(end-start)*tangent.y}, b:to};
        }
        // Neighbours share one curved bisector. Draw it once, in its birth direction.
        const key = mid.x.toFixed(8) + ',' + mid.y.toFixed(8);
        const old = shared.get(key);
        if (old) return {a:old.b, c:old.c, b:old.a};
        const from = position(a), to = position(b), c = position(mid);
        const bow = (Math.random()-.5)*.31;
        c.x -= (to.y-from.y)*bow;
        c.y += (to.x-from.x)*bow;
        const edge = {a:from,c,b:to};
        const path = new Path2D();
        path.moveTo(from.x,from.y); path.quadraticCurveTo(c.x,c.y,to.x,to.y);
        edge.path = path;
        shared.set(key,edge); seams.push(edge);
        return edge;
      });
      const flatOrigin = mean(face), origin = mean(edges.map(e => e.a));
      const unit = Math.max(...face.map(p => dist(flatOrigin,p)));
      const local = (p,o) => ({x:(p.x-o.x)/unit,y:(p.y-o.y)/unit});
      const outline = edges.map(e => ({a:local(e.a,origin),c:local(e.c,origin),b:local(e.b,origin)}));
      const corners = outline.map(e => e.a);
      // Rebase onto the visible corners whenever they form a convex polygon.
      // This prevents inherited bends from accumulating over an infinite descent.
      const convex = corners.every((p,i) => cross(p,corners[(i+1)%corners.length],corners[(i+2)%corners.length]) > 1e-8);
      const child = cell(convex ? corners : face.map(p => local(p,flatOrigin)), outline);
      child.origin = origin; child.unit = unit;
      children.push(child);
    }
    scheduleGrowth(seams);
    parent.children = children;
    parent.seams = seams;
  }

  const square = [{x:-1,y:-1},{x:1,y:-1},{x:1,y:1},{x:-1,y:1}];
  let root = cell(square,square.map((a,i) => {
    const b = square[(i+1)%4]; return {a,c:mix(a,b,.5),b};
  }));
  let startScale = 1, angle = 0, time = 0, target, endScale, duration;
  const origin = {x:0,y:0};

  function aim() {
    split(root);
    // Choose a nearby plate with enough clearance for the whole view at handoff.
    let best = -Infinity;
    for (const child of root.children) {
      let radius = Infinity;
      for (const e of child.rim) {
        const chord = dist(e.a,e.b);
        if (!chord) continue;
        const chordDistance = cross(e.a,e.b,origin)/chord;
        const bend = Math.max(0,cross(e.a,e.b,e.c)/chord) / 2;
        radius = Math.min(radius,chordDistance-bend);
      }
      const clearance = radius*child.unit;
      const score = clearance - .70*dist(child.origin,origin);
      if (clearance > 0 && score > best) {
        best = score; target = child;
        endScale = Math.max(startScale*1.45,.78/clearance);
      }
    }
    if (best === -Infinity) {
      // Extremely bent plates may have no safe central disk.
      target = root.children[0];
      endScale = startScale*3;
    }
    duration = Math.log2(endScale/startScale)*secondsPerDoubling;
  }
  aim();

  function draw() {
    const w = canvas.width, h = canvas.height;
    const css = Math.max(innerWidth,innerHeight);
    const scale = startScale*2**(time/secondsPerDoubling);
    const size = Math.max(w,h)*scale;
    const t = clamp(time/duration), pan = t*t*(3-2*t);
    const cx = target.origin.x*pan, cy = target.origin.y*pan;
    const cos = Math.cos(angle+time*turnRate), sin = Math.sin(angle+time*turnRate);
    const dx = (Math.abs(cos)*w+Math.abs(sin)*h)/(2*size);
    const dy = (Math.abs(sin)*w+Math.abs(cos)*h)/(2*size);
    const detail = Math.max(76,Math.min(156,Math.min(innerWidth,innerHeight)*.19));
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle = '#e7dfcf';
    ctx.fillRect(0,0,w,h);
    ctx.strokeStyle = '#80694f';
    function visit(node,x,y,unit) {
      if (x+node.right*unit < cx-dx || x+node.left*unit > cx+dx ||
          y+node.bottom*unit < cy-dy || y+node.top*unit > cy+dy) return;
      const pixels = css*scale*unit;
      const strength = node.span*pixels/(detail*node.threshold);
      if (strength <= 1) return;
      split(node);
      const s = size*unit;
      ctx.setTransform(s*cos,s*sin,-s*sin,s*cos,
        w/2+size*((x-cx)*cos-(y-cy)*sin),h/2+size*((x-cx)*sin+(y-cy)*cos));
      ctx.lineWidth = Math.min(1.85,.66+.40*Math.log2(strength))/pixels;
      for (const edge of node.seams) {
        const growth = clamp((strength-1-edge.delay)/edge.span);
        if (growth >= 1) ctx.stroke(edge.path);
        else if (growth > 0) {
          const from = edge.reverse ? edge.b : edge.a;
          const end = onCurve(edge,edge.reverse ? 1-growth : growth), c = mix(from,edge.c,growth);
          ctx.beginPath(); ctx.moveTo(from.x,from.y);
          ctx.quadraticCurveTo(c.x,c.y,end.x,end.y); ctx.stroke();
        }
      }
      if (strength < 1.28) return;
      for (const child of node.children) visit(child,x+unit*child.origin.x,y+unit*child.origin.y,unit*child.unit);
    }
    visit(root,0,0,1);
  }

  let paused = motion.matches, handle = 0, previous = null;
  function tick(now) {
    if (previous !== null) time += Math.min(.12,(now-previous)/1000);
    previous = now;
    if (time >= duration) {
      time -= duration;
      angle = (angle+duration*turnRate)%(2*Math.PI);
      startScale = endScale*target.unit;
      root = target;
      aim();
    }
    draw();
    handle = requestAnimationFrame(tick);
  }
  function playback() {
    cancelAnimationFrame(handle);
    previous = null;
    if (!paused && !document.hidden) handle = requestAnimationFrame(tick);
  }
  function resize() {
    const ratio = Math.min(devicePixelRatio || 1,2);
    canvas.width = Math.max(1,Math.round(innerWidth*ratio));
    canvas.height = Math.max(1,Math.round(innerHeight*ratio));
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    draw();
  }
  document.addEventListener('keydown', e => {
    if (e.code !== 'Space' || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault(); paused = !paused; playback();
  });
  motion.addEventListener('change', () => { paused = motion.matches; playback(); });
  document.addEventListener('visibilitychange', playback);
  window.addEventListener('resize',resize);
  resize(); playback();
})();
