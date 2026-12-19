// A seed and a fixed time step keep the live physics replayable.
// A caller supplies one input and advances the same 1/120 second each tick.
(function (root) {
  'use strict';
  const DT = 1 / 120;
  const GRAVITY = 865;
  const PAN_TICKS = 216;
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

  // The four layouts share the same set of mechanical parts. Coordinates are fractions of the width and design-height units.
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
  function ease(t) {
    const u = clamp(t, 0, 1);
    return u * u * u * (10 + u * (6 * u - 15));
  }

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
    s.rails = s.rails.filter(r => r.tier === undefined);
    // Leave a clear landing apron for the passing hops on the destination line.
    const routeY = y =>
      s.rackY + 1.75 * s.size + ((y + lift - 210) / 450) * (s.travel - 4.5 * s.size);
    function deck(id, [a, y, b, z, drive], kind = 'rail') {
      const r = rail(s, id, X(a), routeY(y), X(b), routeY(z), drive * mirror, kind);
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
    const pitch = size * (compact ? 1.065 : 1.22);
    const s = {
      w,
      h,
      size,
      compact,
      pitch,
      center: w / 2,
      rackY: h * 0.2,
      goalY: h * 0.75,
      travel: h * 0.55,
      hardwareScale: compact ? size / 28 : 1,
      railWidth: compact ? size * 0.18 : 4,
      level,
      firstSeed: seed >>> 0,
      seed: seed >>> 0,
      tick: 0,
      releaseAt: -10000,
      springHits: 0,
      phase: 'enter',
      phaseAt: 0,
      dockedAt: null,
      camera: 0,
      order: [],
      moves: [],
      rails: [],
      bodies: [],
      behind: null,
    };
    rail(s, 'upper', 0, s.rackY, w, s.rackY, 0, 'shelf');
    rail(s, 'lower', 0, s.goalY, w, s.goalY, 0, 'goal');
    rail(s, 'west-wall', 0, -h, 0, h, 0, 'wall');
    rail(s, 'east-wall', w, -h, w, h, 0, 'wall');
    layCourse(s);
    for (let i = 0; i < WORD.length; i++) {
      const slot = s.center + (i - 4.5) * pitch;
      s.bodies.push({
        i,
        letter: WORD[i],
        mass: MASS[WORD[i]],
        slot,
        x: slot,
        y: s.rackY - size * (1.6 + ((i * 7) % 11) * 0.09),
        hw: size * 0.52,
        hh: size * 0.42,
        growth: 0,
        growAfter: 0,
        jumpAt: 0,
        vx: 0,
        vy: 0,
        mode: 'enter',
        drive: 0,
        support: null,
        speed: (portrait ? 93 : 147) * (0.83 + ((i * 7) % 11) * 0.04),
        landTick: -100,
        impact: 0,
        stride: i * 0.71,
        lean: 0,
        facing: 1,
        arrived: false,
        hits: 0,
        dropAt: 0,
      });
    }
    const order = shuffle(s);
    let next = 1;
    for (const i of order) {
      s.bodies[i].dropAt = next;
      next += 4 + Math.floor(random(s) * 8);
    }
    s.ahead = preview(s);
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

  function preview(s) {
    const next = {
      w: s.w,
      h: s.h,
      rackY: s.rackY,
      travel: s.travel,
      size: s.size,
      compact: s.compact,
      firstSeed: s.firstSeed,
      level: s.level + 1,
      tick: 0,
      rails: [],
      railWidth: s.railWidth,
      hardwareScale: s.hardwareScale,
    };
    layCourse(next);
    return next;
  }

  function resize(s, aspect, compact = aspect < 0.94) {
    if (Math.abs(s.w / s.h - aspect) < 1e-9 && s.compact === compact) return s;
    const next = create(aspect < 0.94, s.firstSeed, aspect, s.level, compact);
    for (const key of [
      'tick',
      'seed',
      'releaseAt',
      'phase',
      'phaseAt',
      'springHits',
      'springReadyAt',
      'order',
      'moves',
      'behind',
      'dockedAt',
    ])
      next[key] = s[key];
    if (s.dockedAt !== null) {
      const oldRails = new Map(s.rails.map(r => [r.id, r]));
      for (const r of next.rails) r.atDock = oldRails.get(r.id)?.atDock;
    }
    next.camera = (s.camera * next.h) / s.h;
    for (const [i, r] of next.rockers.entries()) {
      r.angle = s.rockers[i].angle;
      r.omega = s.rockers[i].omega;
    }
    for (const [i, b] of next.bodies.entries()) {
      const old = s.bodies[i],
        { slot, hw, speed } = b;
      Object.assign(b, old, { slot, hw, speed, hh: (old.hh * next.size) / s.size, support: null });
      b.x = (old.x * next.w) / s.w;
      b.y = (old.y * next.h) / s.h;
      if (b.mode === 'rack' || b.mode === 'enter') {
        b.x = slot;
        if (b.mode === 'rack') b.y = feet(next, b, next.rackY);
      }
      if (b.arrived) {
        b.x = next.center + ((old.x - s.center) * next.pitch) / s.pitch;
        b.y = next.goalY - ((s.goalY - old.y) * next.size) / s.size;
      }
      b.x = clamp(b.x, b.hw + next.railWidth / 2, next.w - b.hw - next.railWidth / 2);
      if (s.phase === 'run') b.y = Math.min(b.y, feet(next, b, next.goalY));
    }
    placeMachinery(next);
    return next;
  }

  function feet(s, b, line) {
    return line - b.hh - s.railWidth / 2;
  }
  function phase(s, name) {
    s.phase = name;
    s.phaseAt = s.tick;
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
    // The receiving bridge is continuous. On departure its two wings slide
    // under the central platform, opening the drops at both ends.
    const upper = s.rails[0];
    const span = s.w / 2 - (s.w / 2 - s.pitch * 5) * ease((s.tick - s.releaseAt) / 90);
    const restored = s.dockedAt === null ? 0 : ease((s.tick - s.dockedAt) / 140);
    const half = ['enter', 'ready'].includes(s.phase) ? s.w / 2 : span + (s.w / 2 - span) * restored;
    placeRail(upper, s.center - half, s.rackY, s.center + half, s.rackY);
    const remaining = clamp((s.springReadyAt - s.tick) / RELOAD_TICKS, 0, 1);
    s.springArmed = remaining === 0;
    for (const r of s.rails) {
      if (r.tier === undefined) continue;
      // Late in a run the platforms telescope away in a downward wave.
      // The visible blade and the contact surface use the same endpoints.
      const elapsed = s.tick - s.releaseAt;
      const t = ['run', 'sort', 'read', 'pan'].includes(s.phase)
        ? clamp((elapsed - 1080 - 45 * r.tier) / 110, 0, 1)
        : 0;
      const open =
        s.dockedAt === null
          ? 1 - t * t * (3 - 2 * t)
          : r.atDock + (1 - r.atDock) * ease((s.tick - s.dockedAt - 10 * r.tier) / 135);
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

  function startRun(s) {
    phase(s, 'run');
    s.releaseAt = s.tick;
    let delay = 0;
    for (const i of shuffle(s)) {
      const b = s.bodies[i];
      b.mode = 'maze';
      b.growAfter = delay;
      b.jumpAt = s.tick + delay + 55 + Math.floor(random(s) * 130);
      b.facing = b.slot < s.center ? -1 : 1;
      delay += 5 + Math.floor(random(s) * 9);
    }
  }

  // Adjacent out-of-order runners exchange places. One jumps while the other
  // runs underneath. Independent pairs can pass on the same beat.
  function nextPass(s) {
    s.moves = [];
    for (let j = 0; j < s.order.length - 1; j++) {
      if (s.order[j] < s.order[j + 1]) continue;
      s.moves.push(j);
      j++;
    }
    phase(s, s.moves.length ? 'sort' : 'read');
  }

  function choreography(s) {
    const age = s.tick - s.phaseAt;
    if (s.phase === 'sort') {
      const t = Math.min(1, age / 76);
      const across = ease((t - 0.23) / 0.53);
      const lift = ease(t / 0.23) * (1 - ease((t - 0.76) / 0.24));
      for (const j of s.moves) {
        const a = s.bodies[s.order[j]],
          b = s.bodies[s.order[j + 1]];
        const x = s.bodies[j].slot;
        a.x = x + across * s.pitch;
        b.x = x + (1 - across) * s.pitch;
        a.y = feet(s, a, s.goalY) - lift * s.size * (1.16 + 0.24 * Math.sin(Math.PI * across));
        b.y = feet(s, b, s.goalY);
        a.facing = 1;
        b.facing = -1;
        a.stride += DT * 18;
        b.stride += DT * 22;
        if (t === 1) [s.order[j], s.order[j + 1]] = [s.order[j + 1], s.order[j]];
      }
      if (t === 1) nextPass(s);
    } else if (s.phase === 'read') {
      for (const b of s.bodies) {
        b.growth = 1 - ease(age / 37);
        b.hh = s.size * (0.42 + 0.12 * b.growth);
        b.x = b.slot;
        b.y = feet(s, b, s.goalY);
      }
      if (age >= 214) phase(s, 'pan');
    } else if (s.phase === 'pan') {
      s.camera = s.travel * ease(age / PAN_TICKS);
      if (age >= PAN_TICKS) {
        // Rebase by exactly the distance the camera moved. Keep the actual
        // runners and the previous page, whose tail is still in the viewport.
        s.behind = {
          rails: s.rails,
          w: s.w,
          h: s.h,
          hardwareScale: s.hardwareScale,
          springArmed: s.springArmed,
        };
        s.level++;
        s.camera = 0;
        s.releaseAt = -10000;
        s.dockedAt = null;
        s.rails = s.rails.filter(r => r.tier === undefined).concat(s.ahead.rails);
        s.rockers = s.ahead.rockers;
        s.pad = s.ahead.pad;
        s.courseName = s.ahead.courseName;
        s.springReadyAt = s.tick;
        s.springArmed = true;
        s.ahead = preview(s);
        for (const b of s.bodies) {
          b.mode = 'rack';
          b.arrived = false;
          b.support = null;
          b.y = feet(s, b, s.rackY);
          b.vx = 0;
          b.vy = 0;
        }
        phase(s, 'ready');
        placeMachinery(s);
      }
    }
  }

  function step(s) {
    s.tick++;
    if (['sort', 'read', 'pan'].includes(s.phase)) {
      machinery(s);
      choreography(s);
      return;
    }
    if (s.phase === 'ready') {
      if (s.tick - s.phaseAt < 170) return;
      startRun(s);
    }
    machinery(s);
    const landed = s.bodies.filter(b => b.arrived).sort((a, b) => a.x - b.x || a.i - b.i);
    landed.forEach((b, i) => {
      b.mark = s.center + (i - (landed.length - 1) / 2) * s.pitch;
    });
    for (const b of s.bodies) {
      if (b.mode === 'rack' || (b.mode === 'enter' && s.tick < b.dropAt)) continue;
      const support = b.support;
      b.support = null;
      if (b.mode === 'maze') {
        b.growth = clamp((s.tick - s.releaseAt - b.growAfter) / 55, 0, 1);
        b.hh = s.size * (0.42 + 0.12 * b.growth);
        if (b.arrived) {
          const target = clamp((b.mark - b.x) * 10, -b.speed * 1.4, b.speed * 1.4);
          b.vx += clamp(target - b.vx, -8, 8);
          if (Math.abs(target) > 3) b.facing = Math.sign(target);
        } else if (support) {
          const drive = support.kind === 'shelf' ? (b.slot < s.center ? -1 : 1) : b.drive;
          if (drive) {
            b.facing = drive;
            b.vx += clamp(drive * b.speed * b.growth - b.vx, -DT * 630, DT * 630);
          }
          if (b.growth === 1 && s.tick >= b.jumpAt && support.kind !== 'goal') {
            b.vy = -155 - 95 * random(s);
            b.vx += b.facing * b.speed * (0.18 + 0.35 * random(s));
            b.jumpAt = s.tick + 105 + Math.floor(random(s) * 330);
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

    // When a moving axle pins a crowd, finish by separating the glyphs.
    // The next physics tick resolves the remaining pressure against the track.
    for (let pass = 0; pass < 144; pass++) {
      let residual = 0;
      if (pass < 96)
        for (const b of s.bodies) {
          if (b.mode === 'rack') continue;
          for (const r of s.rails) {
            if (r.open !== 0) residual = Math.max(residual, hitRail(b, r));
          }
        }
      for (let i = 0; i < s.bodies.length; i++) {
        const a = s.bodies[i];
        for (let j = i + 1; j < s.bodies.length; j++)
          residual = Math.max(residual, bump(a, s.bodies[j]));
      }
      if (residual < 0.006) break;
    }

    for (const b of s.bodies) {
      if (b.support && b.fallSpeed > 140 && (b.mode === 'enter' || b.mode === 'maze')) {
        b.landTick = s.tick;
        b.impact = Math.min(0.13, b.fallSpeed / 3400);
      }
      if (b.mode === 'enter' && b.support?.kind === 'shelf' && Math.abs(b.vy) < 25) {
        b.mode = 'rack';
        b.y = feet(s, b, s.rackY);
        b.vx = b.vy = 0;
      }
      if (b.mode !== 'maze') continue;
      const r = b.support;
      if (r === s.pad && s.springArmed) {
        s.springArmed = false;
        s.springReadyAt = s.tick + RELOAD_TICKS;
        b.vy = -345 / Math.sqrt(b.mass);
        b.vx = s.pad.drive * s.w * 0.57;

        b.support = null;
        s.springHits++;
      }
      if (r?.kind === 'goal' || (r === RUNNER && b.y > s.goalY - s.size * 2.4)) b.arrived = true;
    }
    if (s.phase === 'enter' && s.bodies.every(b => b.mode === 'rack')) phase(s, 'ready');
    if (
      landed.length === WORD.length &&
      landed.every(b => Math.abs(b.x - b.mark) < 0.6 && Math.abs(b.y - feet(s, b, s.goalY)) < 0.6)
    ) {
      s.dockedAt = s.tick;
      for (const r of s.rails) r.atDock = r.open;
      s.order = landed.map(b => b.i);
      for (const b of landed) {
        b.mode = 'line';
        b.x = b.mark;
        b.y = feet(s, b, s.goalY);
        b.vx = b.vy = 0;
        b.lean = 0;
      }
      nextPass(s);
    }
  }

  function poke(s, x, y) {
    if (s.phase !== 'run') return;
    let hit = false;
    for (const b of s.bodies) {
      if (b.mode !== 'maze' || b.arrived) continue;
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

  const api = { create, resize, step, poke, DT, PAN_TICKS, RELOAD_TICKS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HypermediaMaze = api;
})(globalThis);
