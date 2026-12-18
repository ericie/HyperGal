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

  // Each score uses the same moving parts, so the material can travel intact
  // between courses. Coordinates are fractions of the width and design-height units.
  // Each row describes the two ends and the runner's preferred direction.
  const COURSES = [
    {
      name: 'Switchbacks',
      beams: [
        [0, 240, 0.53, 257, 1],
        [0.55, 365, 1, 319, -1],
        [0, 414, 0.41, 443, 1],
        [0.64, 499, 1, 477, -1],
        [0.46, 606, 0.76, 636, 1],
      ],
      balances: [
        [0.57, 0.78, 272, 1],
        [0.31, 0.5, 365, -1],
        [0.41, 0.57, 446, 1],
      ],
      spring: [0.51, 505, 0.65, 498, -1],
    },
    {
      name: 'Twin wells',
      beams: [
        [0.09, 301, 0.5, 234, -1],
        [0.5, 234, 0.91, 301, 1],
        [0, 368, 0.28, 388, 1],
        [0.74, 392, 1, 365, -1],
        [0.32, 547, 0.68, 547, 1],
      ],
      balances: [
        [0.26, 0.45, 398, 1],
        [0.31, 0.53, 475, -1],
        [0.54, 0.76, 582, 1],
      ],
      spring: [0.6, 403, 0.75, 391, -1],
    },
    {
      name: 'Causeway',
      beams: [
        [0, 251, 0.21, 263, 1],
        [0.71, 289, 1, 250, -1],
        [0.16, 417, 0.73, 382, -1],
        [0, 480, 0.26, 500, 1],
        [0.68, 520, 1, 554, 1],
      ],
      balances: [
        [0.22, 0.46, 281, 1],
        [0.82, 0.98, 464, -1],
        [0.42, 0.64, 572, 1],
      ],
      spring: [0.25, 499, 0.4, 507, 1],
    },
    {
      name: 'Stepping stones',
      beams: [
        [0.1, 251, 0.32, 272, 1],
        [0.55, 295, 0.77, 267, -1],
        [0, 394, 0.25, 408, 1],
        [0.72, 455, 1, 423, -1],
        [0, 546, 0.31, 514, -1],
      ],
      balances: [
        [0.24, 0.42, 333, 1],
        [0.45, 0.63, 412, -1],
        [0.38, 0.59, 591, 1],
      ],
      spring: [0.57, 463, 0.73, 454, -1],
    },
  ];
  const BOTTOM_EXITS = 5;

  function layCourse(s) {
    const stock = { seed: (s.firstSeed ^ Math.imul(s.level + 1, 0x9e3779b9)) >>> 0 };
    const mirror = random(stock) < 0.5 ? -1 : 1;
    const split = 0.43 + random(stock) * 0.14;
    const lift = (random(stock) - 0.5) * 15;
    const X = f => {
      const u = f < 0.5 ? 2 * f * split : split + (2 * f - 1) * (1 - split);
      const x = s.w * (mirror > 0 ? u : 1 - u);
      return f === 0 || f === 1 ? x : clamp(x, s.size * 1.65, s.w - s.size * 1.65);
    };
    const stride = s.firstSeed & 4 ? 3 : 1;
    const course = COURSES[((s.firstSeed % COURSES.length) + s.level * stride) % COURSES.length];
    s.courseName = course.name;
    s.layoutTick = s.tick;
    s.rails = s.rails.filter(r => r.tier === undefined);
    function deck(id, [a, y, b, z, drive], kind = 'rail') {
      const r = rail(
        s,
        id,
        X(a),
        ((y + lift) * s.h) / 720,
        X(b),
        ((z + lift) * s.h) / 720,
        drive * mirror,
        kind
      );
      r.tier = y < 330 ? 0 : y < 475 ? 1 : 2;
      return r;
    }
    course.beams.forEach((beam, i) => deck('beam-' + i, beam));
    s.rockers = course.balances.map(([a, b, y, drive], i) => {
      const r = deck('balance-' + i, [a, y, b, y, drive], 'rocker');
      r.pivot = r.cx;
      r.level = r.cy;
      r.arm = Math.min(s.compact ? 45 : 62, r.half);
      r.angle = 0;
      r.inertia = 0.9 * r.arm ** 2;
      r.rest = r.drive * 0.055;
      placeRail(r, r.pivot - r.arm, r.level, r.pivot + r.arm, r.level);
      return r;
    });
    s.pad = deck('kicker', course.spring, 'spring');
    for (const r of s.rails) {
      if (r.tier !== undefined) {
        r.open = 1;
        r.ends = [r.x1, r.y1, r.x2, r.y2];
      }
    }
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
      exitCounts: Array(BOTTOM_EXITS + 2).fill(0),
      rackY: h * 0.227,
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
    // Open a gate in each side wall. The shelf crosses the frame, so even a
    // heavy runner can finish its stride before it drops out of view.
    for (const [i, x] of [left, right].entries()) {
      const inward = i === 0 ? 1 : -1;
      rail(s, 'wall-' + i, x, 0, x, h * 0.69, 0, 'wall');
      rail(s, 'jamb-' + i, x, h * 0.82, x, h, 0, 'wall');
      rail(
        s,
        'side-exit-' + i,
        x + inward * w * 0.14,
        h * 0.8,
        x - inward * size * 1.3,
        h * 0.82,
        -inward,
        'outlet'
      );
    }
    const bay = w / BOTTOM_EXITS;
    const halfGap = Math.min(bay * 0.44, Math.max(size * 1.24, bay * 0.21));
    for (let i = 0; i < BOTTOM_EXITS; i++) {
      const middle = (i + 0.5) * bay;
      for (const side of [-1, 1]) {
        rail(
          s,
          'floor-' + i + '-' + side,
          middle + (side * bay) / 2,
          h - size * 0.72,
          middle + side * halfGap,
          h - size * 0.28,
          -side,
          'outlet'
        );
      }
    }
    layCourse(s);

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
        exitTick: -1000,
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
      'layoutTick',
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
    next.exitCounts = s.exitCounts.slice();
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
    const remaining = clamp((s.springReadyAt - s.tick) / RELOAD_TICKS, 0, 1);
    s.springArmed = remaining === 0;
    for (const r of s.rails) {
      if (r.tier === undefined) continue;
      // Late in a run the platforms telescope away in a downward wave.
      // The visible blade and the contact surface use the same endpoints.
      const elapsed = s.tick - s.releaseAt;
      const t =
        s.laps && s.releaseAt > s.layoutTick ? clamp((elapsed - 1440 - 58 * r.tier) / 120, 0, 1) : 0;
      const open = 1 - t * t * (3 - 2 * t);
      if (r.kind === 'rocker') {
        const dx = open * r.arm * Math.cos(r.angle),
          dy = open * r.arm * Math.sin(r.angle);
        placeRail(r, r.pivot - dx, r.level - dy, r.pivot + dx, r.level + dy);
      } else if (open !== r.open || r.kind === 'spring') {
        const [a, b, c, d] = r.ends;
        const sag = r.kind === 'spring' ? 14 * s.hardwareScale * remaining : 0;
        const dx = ((c - a) * open) / 2,
          dy = ((d - b) * open) / 2,
          cx = (a + c) / 2,
          cy = (b + d) / 2 + sag;
        placeRail(r, cx - dx, cy - dy, cx + dx, cy + dy);
      }
      r.open = open;
    }
  }

  // SAT between the runner's upright bounding box and the finite rail.
  // Endpoint and underside contacts use the same solid as the visible floor.
  function hitRail(b, r) {
    const dx = b.x - r.cx,
      dy = b.y - r.cy;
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
    return b.mode !== 'queued' && b.mode !== 'returning';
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
      if (b.mode === 'queued' || b.mode === 'returning') {
        if (
          (b.mode === 'queued' && s.tick >= b.dropAt) ||
          (b.mode === 'returning' && s.tick - b.exitTick >= RETURN_TICKS)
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
      b.vy = Math.min(b.vy + GRAVITY * DT, 570);
      b.vx *= 0.9996;
      b.x += b.vx * DT;
      b.y += b.vy * DT;
      b.fallSpeed = support ? 0 : b.vy;
      b.stride += DT * (support ? (Math.abs(b.vx) / s.size) * 4.5 : 15);
      b.lean *= 0.96;
    }

    // When a moving axle pins a crowd, finish by separating the glyphs.
    // The next physics tick resolves the remaining pressure against the track.
    for (let pass = 0; pass < 144; pass++) {
      let residual = 0;
      if (pass < 96)
        for (const b of s.bodies) {
          if (!active(b) || b.mode === 'rack') continue;
          for (const r of s.rails) {
            if (r.open !== 0) residual = Math.max(residual, hitRail(b, r));
          }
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
      let exit = -1;
      if (b.x + b.hw < 0) exit = BOTTOM_EXITS;
      else if (b.x - b.hw > s.w) exit = BOTTOM_EXITS + 1;
      else if (b.y - b.hh > s.h)
        exit = clamp(Math.floor((b.x / s.w) * BOTTOM_EXITS), 0, BOTTOM_EXITS - 1);
      if (exit !== -1) {
        s.exitCounts[exit]++;
        b.exit = exit;
        b.exitTick = s.tick;
        b.mode = 'returning';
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
