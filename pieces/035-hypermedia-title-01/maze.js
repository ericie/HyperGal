// A seed and a fixed time step keep the live physics replayable.
// A caller supplies one input and advances the same 1/120 second each tick.
(function (root) {
  'use strict';
  const DT = 1 / 120;
  const GRAVITY = 865;
  const RETURN_TICKS = 86;
  const RELOAD_TICKS = 300;
  const WORD = 'HYPERMEDIA';
  const RUNNER = Object.freeze({ kind: 'runner' });
  const MASS = { H: 1.04, Y: 0.81, P: 0.91, E: 1.25, R: 1.08, M: 1.13, D: 1.38, I: 0.77, A: 0.69 };
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  function placeRail(r, x1, y1, x2, y2) {
    r.x1 = x1;
    r.y1 = y1;
    r.x2 = x2;
    r.y2 = y2;
    const dx = x2 - x1,
      dy = y2 - y1;
    const length = Math.hypot(dx, dy);
    r.half = length / 2;
    r.tx = dx / (length || 1);
    r.ty = dy / (length || 1);
    r.cx = (x1 + x2) / 2;
    r.cy = (y1 + y2) / 2;
    r.extentX = (Math.abs(dx) + Math.abs(r.ty) * r.width) / 2;
    r.extentY = (Math.abs(dy) + Math.abs(r.tx) * r.width) / 2;
  }

  function rail(s, id, x1, y1, x2, y2, drive, kind = 'rail', width = s.railWidth) {
    const r = { id, kind, width, drive, omega: 0 };
    placeRail(r, x1, y1, x2, y2);
    s.rails.push(r);
    return r;
  }

  // The three floors index independently while the letters are on the rack.
  // Joined planks share a coordinate transform so their seams stay closed.
  function layCourse(s) {
    const stock = { seed: (s.firstSeed ^ Math.imul(s.level + 1, 0x9e3779b9)) >>> 0 };
    const floors = Array.from({ length: 3 }, (_, tier) => ({
      tier,
      hand: random(stock) < 0.5 ? -1 : 1,
      split: 0.38 + 0.24 * random(stock),
      lift: Math.round((random(stock) - 0.5) * 14),
    }));
    let floor = floors[0];
    function X(f) {
      const u = f < 0.5 ? 2 * f * floor.split : floor.split + (2 * f - 1) * (1 - floor.split);
      return s.left + (s.right - s.left) * (floor.hand > 0 ? u : 1 - u);
    }
    const Y = y => ((y + floor.lift) * s.h) / 720;
    function deck(id, a, y, b, z, drive, kind) {
      const r = rail(s, id, X(a), Y(y), X(b), Y(z), drive * floor.hand, kind);
      r.tier = floor.tier;
      return r;
    }
    function rocker(id, a, b, y, drive) {
      const r = deck(id, a, y, b, y, drive, 'rocker');
      // Limit the sweep of the blade even on an ultrawide table.
      const anchorFirst = drive > 0;
      const anchor = anchorFirst ? r.x1 : r.x2;
      const tip = anchorFirst ? r.x2 : r.x1;
      const span = Math.sign(tip - anchor) * Math.min(126, Math.abs(tip - anchor));
      placeRail(r, Math.min(anchor, anchor + span), r.cy, Math.max(anchor, anchor + span), r.cy);
      r.pivot = r.cx;
      r.level = r.cy;
      r.arm = r.half;
      r.angle = 0;
      r.inertia = 0.9 * r.arm ** 2;
      r.rest = r.drive * 0.055;
      s.rockers.push(r);
    }

    s.rails = s.rails.filter(r => ['shelf', 'wall', 'hopper'].includes(r.kind));
    s.rockers = [];
    // The roof divides traffic. Two landing pockets feed separate balances.
    const pocketDrop = s.compact ? 33 : 0;
    deck('west-roof', s.compact ? 0.3 : 0.24, 202, 0.505, 172, -1);
    deck('east-roof', 0.505, 172, s.compact ? 0.7 : 0.755, 198, 1);
    deck('west-catch', 0, 253 + pocketDrop, 0.202, 262 + pocketDrop, 1);
    deck('east-catch', 0.8, 267 + pocketDrop, 1, 252 + pocketDrop, -1);
    rocker('west-balance', 0.191, 0.38, 272 + pocketDrop, 1);
    rocker('east-balance', 0.622, 0.811, 276 + pocketDrop, -1);

    floor = floors[1];
    if (s.compact) {
      // One turning ledge and a long approach leave a full runner-height
      // of clearance above the spring on the shorter phone course.
      deck('west-elbow', 0, 370, 0.28, 388, 1);
      deck('spring-approach', 0.65, 435, 1, 404, -1);
      s.pad = deck('kicker', 0.51, 443, 0.66, 434, -1, 'spring');
    } else {
      deck('west-runout', 0.105, 357, 0.262, 349, -1);
      deck('west-fork', 0.262, 349, 0.491, 328, -1);
      deck('switch-entry', 0.491, 328, 0.541, 331, 1);
      deck('west-elbow', 0, 396, 0.3, 414, 1);
      // Rubber buffer pins deflect runners in the two drop wells.
      for (const [i, at, y, drive] of [
        [0, 0, 384, 1],
        [1, 1, 369, -1],
      ]) {
        const r = rail(
          s,
          'buffer-' + i,
          X(at),
          Y(y),
          X(at),
          Y(y),
          drive * floor.hand,
          'peg',
          s.size * 0.52
        );
        r.radius = r.width / 2;
        r.tier = floor.tier;
      }
      deck('switch-exit', 0.61, 349, 0.84, 359, 1);
      deck('side-pocket', 0.86, 397, 1, 379, -1);

      // The inner well is a free fall; runners on the outer ledge reach the spring.
      deck('spring-approach', 0.695, 432, 1, 415, -1);
      s.pad = deck('kicker', 0.615, 437, 0.705, 431, -1, 'spring');
      deck('opposite-bank', 0.115, 468, 0.487, 446, -1);
    }
    s.pad.base = [s.pad.x1, s.pad.y1, s.pad.x2, s.pad.y2];

    // Three open wells leave room for a long fall to the cutters.
    floor = floors[2];
    rocker('lower-balance', 0.29, 0.47, 529, 1);
    deck('home-run', 0.54, 528, 0.78, 546, 1);

    s.springReadyAt = s.tick;
    s.springArmed = true;
  }

  function create(
    portrait = false,
    seed = 73,
    aspect = (portrait ? 462 : 1016) / 720,
    level = 0,
    compact = portrait
  ) {
    const w = Math.max(400, 720 * aspect),
      h = w / aspect,
      size = compact ? Math.min(w * 0.076, 52) : portrait ? 21 : 28;
    const left = 0,
      right = w;
    const X = f => left + (right - left) * f;
    const pitch = size * (compact ? 1.065 : 1.22),
      center = X(0.505);
    const s = {
      w,
      h,
      size,
      compact,
      hardwareScale: compact ? size / 28 : 1,
      railWidth: compact ? size * 0.18 : 4,
      left,
      right,
      center,
      chippers: [],
      rackY: (91 * h) / 720,
      topY: 0,
      bottomY: h,
      seed: seed >>> 0,
      tick: 0,
      laps: 0,
      hold: 0,
      releaseAt: -10000,
      firstSeed: seed >>> 0,
      level,
      springReadyAt: 0,
      rails: [],
      bodies: [],
      rockers: [],

      springHits: 0,
      recycled: 0,
    };

    s.rackL = center - pitch * 5;
    s.rackR = center + pitch * 5;
    rail(s, 'shelf', s.rackL, s.rackY, s.rackR, s.rackY, 0, 'shelf');
    rail(s, 'left-wall', left, 0, left, h - 91, 0, 'wall');
    rail(s, 'right-wall', right, 0, right, h - 91, 0, 'wall');

    layCourse(s);

    for (const [i, name] of ['west', 'middle', 'east'].entries()) {
      const x = X((i + 0.5) / 3),
        neck = size * 0.84,
        halfMouth = size * 1.48;
      const mill = {
        name,
        x,
        neck,
        halfMouth,
        drum: h - size,
        lip: h - 59,
        biteY: h - size * 1.36,
        direction: i === 1 ? -1 : 1,
        lastBite: -10000,
        bites: 0,
        turnAtBite: 0,
      };
      const edgeL = X(i / 3),
        edgeR = X((i + 1) / 3);
      const profile = [
        [edgeL, -91, x - halfMouth, -59],
        [x - halfMouth, -59, x - neck, -size],
        [x + neck, -size, x + halfMouth, -59],
        [x + halfMouth, -59, edgeR, -91],
      ];
      profile.forEach(([ax, ay, bx, by], j) =>
        rail(s, name + '-feed-' + j, ax, h + ay, bx, h + by, j < 2 ? 1 : -1, 'hopper')
      );
      s.chippers.push(mill);
    }

    for (let i = 0; i < WORD.length; i++) {
      const slot = center + (i - 4.5) * pitch;
      s.bodies.push({
        i,
        letter: WORD[i],
        mass: MASS[WORD[i]],
        slot,
        x: slot,
        y: -size,
        hw: size * 0.52,
        hh: size * 0.42,
        growth: 0,
        growAfter: 0,
        jumpAt: 0,
        vx: 0,
        vy: 0,
        mode: 'queued',
        drive: 0,
        support: null,
        speed: (portrait ? 93 : 147) * (0.83 + ((i * 7) % 11) * 0.04),
        landTick: -100,
        impact: 0,
        stride: i * 0.71,
        lean: 0,
        facing: 1,
        exit: -1,
        biteTick: -1000,
        passes: 0,
        hits: 0,
        dropAt: 0,
        settle: 0,
      });
    }
    const order = shuffle(s);
    let next = 1;
    for (const i of order) {
      s.bodies[i].dropAt = next;
      next += 14 + Math.floor(random(s) * 22);
    }
    return s;
  }

  function random(s) {
    s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
    return s.seed / 4294967296;
  }

  function shuffle(s) {
    const order = Array.from({ length: s.bodies.length }, (_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random(s) * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  }

  // Refit the live run when the viewport changes, keeping its random stream,
  // runners, loaded spring and axle motion.
  function resize(s, aspect, compact = aspect < 0.94) {
    if (Math.abs(s.w / s.h - aspect) < 1e-9 && s.compact === compact) return s;
    const next = create(aspect < 0.94, s.firstSeed, aspect, s.level, compact);
    for (const key of [
      'seed',
      'tick',
      'laps',
      'hold',
      'releaseAt',
      'springReadyAt',
      'springArmed',
      'springHits',
      'recycled',
    ])
      next[key] = s[key];
    for (const [i, r] of next.rockers.entries()) {
      r.angle = s.rockers[i].angle;
      r.omega = s.rockers[i].omega;
    }
    for (const [i, m] of next.chippers.entries()) {
      m.turnAtBite = s.chippers[i].turnAtBite;
      m.bites = s.chippers[i].bites;
      m.lastBite = s.chippers[i].lastBite;
    }
    const sx = next.w / s.w,
      sy = next.h / s.h;
    for (const [i, b] of next.bodies.entries()) {
      const old = s.bodies[i];
      const { slot, hw, speed } = b;
      Object.assign(b, old, { slot, hw, speed, hh: (old.hh * next.size) / s.size, support: null });
      b.x = b.mode === 'loading' ? slot + (old.x - old.slot) * sx : old.x * sx;
      b.y = old.y * sy;
      if (b.mode === 'rack') {
        b.x = slot;
        b.y = next.rackY - b.hh - next.railWidth / 2;
      }
      if (b.mode === 'loading') b.y = Math.min(b.y, next.rackY - b.hh - next.railWidth / 2);
    }
    placeMachinery(next);
    return next;
  }

  function drop(s, b) {
    b.hh = s.size * 0.42;
    b.mode = 'loading';
    b.x = b.slot + (random(s) - 0.5) * s.size * 0.9;
    b.y = s.topY - b.hh - 1;
    b.vx = (random(s) - 0.5) * 34;
    b.vy = 40 + random(s) * 80;
    b.lean = 0;
    b.support = null;
    b.settle = 0;
    b.growth = 0;
  }

  function machinery(s) {
    for (const r of s.rockers) {
      // A lightly weighted axle rights an empty plank in either orientation.
      r.omega += (-1.7 * Math.sin(2 * (r.angle - r.rest)) - r.omega * 1.25) * DT;
      r.angle += r.omega * DT;
    }
    placeMachinery(s);
  }

  function placeMachinery(s) {
    for (const r of s.rockers) {
      const dx = r.arm * Math.cos(r.angle),
        dy = r.arm * Math.sin(r.angle);
      placeRail(r, r.pivot - dx, r.level - dy, r.pivot + dx, r.level + dy);
    }
    const remaining = clamp((s.springReadyAt - s.tick) / RELOAD_TICKS, 0, 1);
    s.springArmed = remaining === 0;
    const [a, b, c, d] = s.pad.base;
    const sag = 14 * s.hardwareScale * remaining;
    placeRail(s.pad, a, b + sag, c, d + sag);
  }

  // SAT between the runner's upright bounding box and the finite rail.
  // Endpoint and underside contacts use the same solid as the visible floor.
  function hitRail(b, r) {
    const dx = b.x - r.cx,
      dy = b.y - r.cy;
    if (r.kind === 'peg') {
      const ox = dx - clamp(dx, -b.hw, b.hw),
        oy = dy - clamp(dy, -b.hh, b.hh);
      const d = Math.hypot(ox, oy);
      if (d >= r.radius) return 0;
      const nx = d ? ox / d : 0,
        ny = d ? oy / d : -1,
        depth = r.radius - d;
      b.x += nx * depth;
      b.y += ny * depth;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        const impulse = -vn * (vn < -40 ? 1.64 : 1);
        b.vx += nx * impulse;
        b.vy += ny * impulse;
      }
      if (ny < -0.45) {
        b.support = r;
        b.drive = r.drive;
      }
      return depth;
    }
    const px = b.hw + r.extentX - Math.abs(dx);
    const py = b.hh + r.extentY - Math.abs(dy);
    if (px <= 0 || py <= 0) return 0;
    const along = dx * r.tx + dy * r.ty,
      normal = -dx * r.ty + dy * r.tx;
    const pt = r.half + b.hw * Math.abs(r.tx) + b.hh * Math.abs(r.ty) - Math.abs(along);
    const pn = r.width / 2 + b.hw * Math.abs(r.ty) + b.hh * Math.abs(r.tx) - Math.abs(normal);
    if (pt <= 0 || pn <= 0) return 0;
    let depth = px,
      nx = Math.sign(dx) || 1,
      ny = 0;
    if (py < depth) {
      depth = py;
      nx = 0;
      ny = Math.sign(dy) || -1;
    }
    if (pt < depth) {
      depth = pt;
      nx = Math.sign(along) * r.tx;
      ny = Math.sign(along) * r.ty;
    }
    if (pn <= depth) {
      depth = pn;
      nx = -Math.sign(normal) * r.ty;
      ny = Math.sign(normal) * r.tx;
    }
    b.x += nx * depth;
    b.y += ny * depth;
    const rotating = r.kind === 'rocker';
    const rx = b.x - r.cx,
      ry = b.y - r.cy;
    const lever = rx * ny - ry * nx;
    const closing = b.vx * nx + b.vy * ny - r.omega * lever;
    if (closing < 0) {
      const restitution = closing < -90 ? 0.19 : 0;
      const impulse =
        (-(1 + restitution) * closing) / (1 / b.mass + (rotating ? (lever * lever) / r.inertia : 0));
      b.vx += (nx * impulse) / b.mass;
      b.vy += (ny * impulse) / b.mass;
      if (rotating) r.omega = clamp(r.omega - (lever * impulse) / r.inertia, -3.8, 3.8);
      if (closing < -90) b.lean = clamp(b.lean + nx * 0.15 + b.vx * 0.0003, -0.11, 0.11);
    }
    if (ny < -0.48 && b.vy - r.omega * rx >= -85) {
      b.support = r;
      b.drive = r.drive;
    }
    return depth;
  }

  function bump(a, b) {
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const px = a.hw + b.hw - Math.abs(dx),
      py = a.hh + b.hh - Math.abs(dy);
    if (px <= 0 || py <= 0) return 0;
    const horizontal = px < py;
    const nx = horizontal ? Math.sign(dx) || 1 : 0,
      ny = horizontal ? 0 : Math.sign(dy) || 1;
    const ia = a.mode === 'rack' ? 0 : 1 / a.mass,
      ib = b.mode === 'rack' ? 0 : 1 / b.mass;
    if (!ia && !ib) return 0;
    const correction = ((horizontal ? px : py) + 0.001) / (ia + ib);
    a.x -= nx * correction * ia;
    a.y -= ny * correction * ia;
    b.x += nx * correction * ib;
    b.y += ny * correction * ib;
    const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (closing < 0) {
      const impulse = (-closing * (closing < -26 ? 1.32 : 1)) / (ia + ib);
      a.vx -= nx * impulse * ia;
      a.vy -= ny * impulse * ia;
      b.vx += nx * impulse * ib;
      b.vy += ny * impulse * ib;
      if (closing < -26) {
        a.hits++;
        b.hits++;
      }
    }
    if (!horizontal) {
      const upper = ny > 0 ? a : b,
        lower = ny > 0 ? b : a;
      if (!upper.support && lower.support) {
        upper.support = RUNNER;
        upper.drive = lower.drive;
      }
    }
    return horizontal ? px : py;
  }

  function active(b) {
    return b.mode !== 'queued' && b.mode !== 'chipping';
  }

  function step(s) {
    s.tick++;
    if (s.bodies.every(b => b.mode === 'rack')) {
      if (s.hold === 79 && s.laps > 0) {
        s.level++;
        layCourse(s);
      }
      if (++s.hold === 240) {
        s.releaseAt = s.tick;
        s.hold = 0;
        s.laps++;
        let delay = 0;
        for (const i of shuffle(s)) {
          const b = s.bodies[i];
          b.mode = 'maze';
          b.growAfter = delay;
          b.jumpAt = s.tick + delay + 65 + Math.floor(random(s) * 210);
          b.facing = b.slot < s.center ? -1 : 1;
          delay += 9 + Math.floor(random(s) * 17);
        }
      }
    } else s.hold = 0;
    machinery(s);
    for (const b of s.bodies) {
      if (b.mode === 'queued' || b.mode === 'chipping') {
        if (
          (b.mode === 'queued' && s.tick >= b.dropAt) ||
          (b.mode === 'chipping' && s.tick - b.biteTick >= RETURN_TICKS)
        )
          drop(s, b);
        continue;
      }
      if (b.mode === 'rack') continue;
      const support = b.support;
      b.support = null;
      if (b.mode === 'loading') b.vx += ((b.slot - b.x) * 50 - b.vx * 11) * DT;
      if (b.mode === 'maze') {
        b.growth = clamp((s.tick - s.releaseAt - b.growAfter) / 75, 0, 1);
        b.hh = s.size * (0.42 + 0.12 * b.growth);
      }
      if (support && b.mode === 'maze') {
        let drive = b.drive;
        if (support.kind === 'shelf') drive = b.slot < s.center ? -1 : 1;
        if (drive) {
          b.facing = drive;
          const target = drive * b.speed * b.growth;
          b.vx += clamp(target - b.vx, -DT * 630, DT * 630);
        }
        if (
          b.growth === 1 &&
          s.tick >= b.jumpAt &&
          ['rail', 'rocker', 'shelf', 'runner'].includes(support.kind)
        ) {
          b.vy = -155 - 95 * random(s);
          b.vx += b.facing * b.speed * (0.18 + 0.35 * random(s));
          b.jumpAt = s.tick + 105 + Math.floor(random(s) * 330);
        }
      }
      // Feed rollers draw a runner inward only after it enters a hopper.
      if (b.mode === 'maze') {
        for (const mill of s.chippers) {
          if (
            b.y > mill.lip &&
            b.y < mill.drum + s.size * 0.3 &&
            Math.abs(b.x - mill.x) < mill.halfMouth
          ) {
            b.vx += ((mill.x - b.x) * 32 - b.vx * 7) * DT;
            b.vy += 180 * DT;
          }
        }
      }
      b.vy = Math.min(b.vy + GRAVITY * DT, 570);
      b.vx *= 0.9996;
      b.x += b.vx * DT;
      b.y += b.vy * DT;
      b.fallSpeed = support ? 0 : b.vy;
      b.stride += DT * (support ? (Math.abs(b.vx) / s.size) * 4.5 : 15);
      b.lean *= 0.96;
    }

    for (let pass = 0; pass < 96; pass++) {
      let residual = 0;
      for (const b of s.bodies) {
        if (!active(b) || b.mode === 'rack') continue;
        for (const r of s.rails) residual = Math.max(residual, hitRail(b, r));
      }
      for (let i = 0; i < s.bodies.length; i++) {
        const a = s.bodies[i];
        if (!active(a)) continue;
        for (let j = i + 1; j < s.bodies.length; j++)
          if (active(s.bodies[j])) residual = Math.max(residual, bump(a, s.bodies[j]));
      }
      if (residual < 0.006) break;
    }

    for (const b of s.bodies) {
      if (b.support && b.fallSpeed > 140 && (b.mode === 'loading' || b.mode === 'maze')) {
        b.landTick = s.tick;
        b.impact = Math.min(0.13, b.fallSpeed / 3400);
      }
      if (b.mode === 'loading') {
        if (
          b.support?.kind === 'shelf' &&
          Math.abs(b.vy) < 15 &&
          Math.abs(b.x - b.slot) < 0.35 &&
          ++b.settle > 6
        ) {
          b.mode = 'rack';
          b.x = b.slot;
          b.y = s.rackY - b.hh - s.railWidth / 2;
          b.vx = b.vy = 0;
          b.lean = 0;
        }
        continue;
      }
      if (b.mode !== 'maze') continue;
      const r = b.support;
      if (r === s.pad && s.springArmed) {
        s.springArmed = false;
        s.springReadyAt = s.tick + RELOAD_TICKS;
        b.vy = -345 / Math.sqrt(b.mass);
        b.vx = s.pad.drive * (s.right - s.left) * 0.57;

        b.support = null;
        s.springHits++;
      }
      const exit = s.chippers.findIndex(
        mill =>
          b.y + b.hh >= mill.biteY &&
          b.y < mill.drum + s.size * 0.4 &&
          Math.abs(b.x - mill.x) < mill.neck
      );
      if (exit !== -1) {
        const mill = s.chippers[exit];
        if (mill.bites) mill.turnAtBite += 80 * (1 - Math.exp(-8 * (s.tick - mill.lastBite) * DT));
        mill.bites++;
        mill.lastBite = s.tick;
        b.exit = exit;
        b.biteTick = s.tick;
        b.mode = 'chipping';
        b.support = null;
        b.passes++;
        s.recycled++;
      }
    }
  }

  function poke(s, x, y) {
    let hit = false;
    for (const b of s.bodies) {
      if (b.mode !== 'maze') continue;
      const dx = b.x - x,
        dy = b.y - y,
        range = s.size * 2.5;
      const d = Math.hypot(dx, dy);
      if (d >= range) continue;
      const impulse = 1 - d / range;
      b.vx += (Math.sign(dx || b.facing) * 145 * impulse) / b.mass;
      b.vy -= (225 * impulse) / b.mass;
      b.support = null;
      hit = true;
    }
    if (!hit) {
      const closest = s.rockers.reduce((a, b) =>
        Math.hypot(a.cx - x, a.cy - y) < Math.hypot(b.cx - x, b.cy - y) ? a : b
      );
      closest.omega = clamp(closest.omega + (x < closest.cx ? -2.4 : 2.4), -3.8, 3.8);
    }
  }

  const api = { create, resize, step, poke, DT, RETURN_TICKS, RELOAD_TICKS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HypermediaMaze = api;
})(globalThis);
