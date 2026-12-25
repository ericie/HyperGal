// A seed and a fixed time step keep the live physics replayable.
// A caller supplies one input and advances the same 1/120 second each tick.
(function (root) {
  'use strict';
  const DT = 1 / 120;
  const GRAVITY = 865;
  const PAN_TICKS = 216;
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
    const r = { id, kind, width, drive };
    placeRail(r, x1, y1, x2, y2);
    s.rails.push(r);
    return r;
  }

  // Each route has a broad catch, a transfer and a clear drop onto the word.
  // Dimensions are fractions of one screen width or of the descent between words.
  const COURSES = [
    {
      name: 'High dive',
      lip: 0.19,
      mouth: 0.36,
      outlet: 0.46,
      catchY: 0.28,
      footY: 0.64,
      slideY: 0.53,
    },
    {
      name: 'Long flume',
      lip: 0.32,
      mouth: 0.13,
      outlet: 0.43,
      catchY: 0.35,
      footY: 0.69,
      slideY: 0.62,
    },
    {
      name: 'Short steps',
      lip: 0.25,
      mouth: 0.28,
      outlet: 0.39,
      catchY: 0.24,
      footY: 0.54,
      slideY: 0.68,
    },
    {
      name: 'Deep well',
      lip: 0.16,
      mouth: 0.18,
      outlet: 0.47,
      catchY: 0.25,
      footY: 0.71,
      slideY: 0.56,
    },
  ];

  function ease(t) {
    const u = clamp(t, 0, 1);
    return u * u * u * (10 + u * (6 * u - 15));
  }

  function layCourse(s) {
    const stock = { seed: (s.firstSeed ^ Math.imul(s.level + 1, 0x9e3779b9)) >>> 0 };
    const index = ((s.firstSeed % 4) + s.level * (s.firstSeed & 4 ? 3 : 1)) % 4;
    const course = COURSES[index];
    s.courseName = course.name;
    const ladderSide = (s.firstSeed + s.level) % 2 ? 1 : -1;
    // Leave enough headroom for a runner to step off a neighbor on the goal.
    const Y = f => s.rackY + Math.min(f * s.travel, s.travel - 2.8 * s.size);
    const jitter = (random(stock) - 0.5) * 0.028;
    for (const side of [1, -1]) {
      const X = u => (side === 1 ? u : s.w - u);
      const deck = (id, a, y, b, z, kind = 'deck') => rail(s, id, X(a), Y(y), X(b), Y(z), side, kind);
      if (side === ladderSide) {
        const lip = Math.min((course.lip + jitter) * s.w, 0.5 * s.w - 4.1 * s.size);
        deck('ladder-head', 0, course.catchY, lip, course.catchY);
        s.ladder = {
          x: X(lip + 0.68 * s.size + s.railWidth),
          top: Y(course.catchY),
          bottom: Y(course.footY),
          side,
        };
        deck(
          'ladder-foot',
          0,
          course.footY,
          Math.min(0.43 * s.w, 0.5 * s.w - 2.05 * s.size),
          course.footY
        );
      } else {
        const end = Math.min(course.outlet * s.w, 0.5 * s.w - 2.1 * s.size);
        const start = Math.min(s.w * (course.mouth - jitter), end - 1.45 * s.size);
        deck('chute-head', 0, 0.25, start, 0.25);
        deck('chute', start, 0.25, end, course.slideY, 'chute');
        deck('chute-lip', end, course.slideY, end + 0.58 * s.size, course.slideY);
      }
    }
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
      railWidth: compact ? size * 0.18 : 4,
      level,
      firstSeed: seed >>> 0,
      seed: seed >>> 0,
      tick: 0,
      releaseAt: -10000,
      phase: 'enter',
      phaseAt: 0,
      camera: 0,
      order: [],
      moves: [],
      rails: [],
      bodies: [],
      behind: null,
    };
    const margin = Math.max(size * 1.15, Math.min(w * 0.18, w / 2 - pitch * 5.05));
    rail(s, 'upper', margin, s.rackY, w - margin, s.rackY, 0, 'shelf');
    rail(s, 'lower', margin, s.goalY, w - margin, s.goalY, 0, 'goal');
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
      'order',
      'moves',
      'behind',
    ])
      next[key] = s[key];
    next.camera = (s.camera * next.h) / s.h;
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
    for (const b of next.bodies) {
      if (b.climbing) {
        const t = clamp(
          (s.bodies[b.i].y - feet(s, s.bodies[b.i], s.ladder.top)) / (s.ladder.bottom - s.ladder.top),
          0,
          1
        );
        b.x = next.ladder.x;
        b.y = feet(next, b, next.ladder.top + (next.ladder.bottom - next.ladder.top) * t);
      }
    }
    return next;
  }

  function feet(s, b, line) {
    return line - b.hh - s.railWidth / 2;
  }
  function phase(s, name) {
    s.phase = name;
    s.phaseAt = s.tick;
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
    const closing = b.vx * nx + b.vy * ny;
    if (closing < 0) {
      const restitution = closing < -90 && r.kind !== 'chute' ? 0.19 : 0;
      b.vx -= nx * (1 + restitution) * closing;
      b.vy -= ny * (1 + restitution) * closing;
      if (closing < -90) b.lean = clamp(b.lean + nx * 0.15 + b.vx * 0.0003, -0.11, 0.11);
    }
    if ((ny < -0.48 || (r.kind === 'chute' && ny < -0.12)) && b.vy >= -85) {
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
      b.usedLadder = b.climbing = false;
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
          ladder: s.ladder,
          size: s.size,
        };
        s.level++;
        s.camera = 0;
        s.releaseAt = -10000;
        s.rails = s.rails
          .filter(r => ['shelf', 'goal', 'wall'].includes(r.kind))
          .concat(s.ahead.rails);
        s.ladder = s.ahead.ladder;
        s.courseName = s.ahead.courseName;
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
      }
    }
  }

  function step(s) {
    s.tick++;
    if (['sort', 'read', 'pan'].includes(s.phase)) {
      choreography(s);
      return;
    }
    if (s.phase === 'ready') {
      if (s.tick - s.phaseAt < 170) return;
      startRun(s);
    }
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
        } else {
          const ladder = s.ladder;
          const sole = b.y + b.hh + s.railWidth / 2;
          if (
            !b.usedLadder &&
            !b.climbing &&
            Math.abs(b.x - ladder.x) < 0.39 * s.size &&
            sole >= ladder.top - 2 &&
            sole < ladder.bottom - 0.5 * s.size &&
            b.vy >= 0
          ) {
            b.climbing = true;
          }
          if (b.climbing) {
            // Match the rung line and control the descent, including after a bump.
            b.vx = clamp((ladder.x - b.x) * 13, -b.speed, b.speed);
            b.vy = s.size * 2.6 * (1 + 0.28 * Math.sin(b.stride));
            b.facing = ladder.side;
            if (sole >= ladder.bottom - 1.5 || support?.id === 'ladder-foot') {
              b.climbing = false;
              b.usedLadder = true;
            }
          } else {
            const onTop = sole < s.rackY + 0.48 * s.size;
            const drive = onTop
              ? b.slot < s.center
                ? -1
                : 1
              : support?.drive || (b.x < s.center ? 1 : -1);
            const onSlide = support?.kind === 'chute';
            b.facing = drive;
            // Runners brake in flight over the receiving platform. A grounded
            // runner follows its deck to the open end, even after a collision.
            const speed = support?.id === 'chute-head' ? b.speed * 0.78 : b.speed;
            const target = drive * speed * b.growth * (onSlide ? 1.65 : 1);
            const acceleration = support ? 680 : onTop ? 210 : 270;
            b.vx += clamp(target - b.vx, -DT * acceleration, DT * acceleration);
            if (
              b.growth === 1 &&
              s.tick >= b.jumpAt &&
              (support?.kind === 'shelf' || support?.id === 'ladder-foot')
            ) {
              b.vy = -115 - 55 * random(s);
              b.jumpAt = s.tick + 125 + Math.floor(random(s) * 220);
            }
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

    // Resolve the fixed track and the crowd together, finishing with body separation.
    for (let pass = 0; pass < 144; pass++) {
      let residual = 0;
      if (pass < 96)
        for (const b of s.bodies) {
          if (b.mode === 'rack') continue;
          for (const r of s.rails) {
            residual = Math.max(residual, hitRail(b, r));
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
      if (r?.kind === 'goal' || (r === RUNNER && b.y > s.goalY - s.size * 2.4)) b.arrived = true;
    }
    if (s.phase === 'enter' && s.bodies.every(b => b.mode === 'rack')) phase(s, 'ready');
    if (
      landed.length === WORD.length &&
      landed.every(b => Math.abs(b.x - b.mark) < 0.6 && Math.abs(b.y - feet(s, b, s.goalY)) < 0.6)
    ) {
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
      b.climbing = false;
    }
  }

  const api = { create, resize, step, poke, DT, PAN_TICKS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.HypermediaMaze = api;
})(globalThis);
