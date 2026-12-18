import assert from 'node:assert/strict';
import maze from '../pieces/035-hypermedia-title-01/maze.js';

function layout(s) {
  return s.rails.filter(r => r.kind === 'rail').map(r => [r.x1, r.y1, r.x2, r.y2]);
}

function run(portrait, interactive, seed = 73) {
  const aspect = portrait ? 390 / 844 : 16 / 9;
  const s = maze.create(portrait, seed, aspect);
  assert.equal(s.w / s.h, aspect);
  assert.equal(s.left, 0);
  assert.equal(s.right, s.w);
  assert(s.rackY >= 0.22 * s.h);
  const courses = new Set([s.courseName]);
  const previous = s.bodies.map(b => b.mode);
  const drops = [],
    sprouts = [],
    openings = [];
  const returns = Array(10).fill(0);
  const growthStarted = new Set();
  let lap = 0,
    lastStrike = -Infinity,
    hits = 0,
    jumps = 0,
    maxThrow = 0,
    throwStart,
    signature = layout(s),
    widestTurn = 0,
    maxDrop = 0,
    movingWhileGrowing = false;
  assert(s.bodies.every(b => b.mode === 'queued' && b.growth === 0));
  for (let tick = 0; tick < 120 * 100; tick++) {
    if (interactive && tick < 4800 && tick % 137 === 12) {
      const b = s.bodies[Math.floor(tick / 137) % 10];
      maze.poke(s, b.x + 8, b.y);
    }
    const previousJump = s.bodies.map(b => b.jumpAt);
    const supported = s.bodies.map(b => b.support);
    const level = s.level;
    maze.step(s);
    if (s.level !== level) {
      if (s.level < 4) assert(!courses.has(s.courseName));
      courses.add(s.courseName);
      assert(s.bodies.every(b => b.mode === 'rack'));
      assert.notDeepEqual(layout(s), signature);
      signature = layout(s);
    }
    if (s.springHits > hits) {
      assert(s.tick - lastStrike >= maze.RELOAD_TICKS);
      const body = s.bodies.find(b => b.vy < -250 && b.vx === s.pad.drive * s.w * 0.57);
      assert(body && !body.support);
      throwStart = { body, x: body.x };
      lastStrike = s.tick;
      hits = s.springHits;
    }
    if (throwStart?.body.support) {
      maxThrow = Math.max(maxThrow, Math.abs(throwStart.body.x - throwStart.x) / s.w);
      throwStart = null;
    }
    assert.equal(s.springArmed, s.tick >= s.springReadyAt);
    for (const b of s.bodies) {
      if (b.growth === 1 && b.jumpAt > previousJump[b.i]) {
        assert(supported[b.i]);
        jumps++;
      }
    }
    if (lap !== s.laps) {
      lap = s.laps;
      openings.push(tick);
      growthStarted.clear();
    }
    for (const r of s.rockers) widestTurn = Math.max(widestTurn, Math.abs(r.angle));
    for (const b of s.bodies) {
      assert([b.x, b.y, b.vx, b.vy, b.growth].every(Number.isFinite));
      if (b.mode === 'rack') assert.equal(b.x, b.slot);
      if (['queued', 'rack', 'loading'].includes(b.mode)) assert.equal(b.growth, 0);
      if (b.mode === 'loading' && previous[b.i] !== 'loading') {
        assert(b.y + b.hh <= s.topY && b.vy > 0);
        if (previous[b.i] === 'queued') drops.push(b.i);
        else {
          assert.equal(previous[b.i], 'returning');
          assert.equal(s.tick - b.exitTick, maze.RETURN_TICKS);
          returns[b.i]++;
        }
      }
      if (b.mode === 'maze' && b.growth > 0 && !growthStarted.has(b.i)) {
        growthStarted.add(b.i);
        if (lap === 1) sprouts.push(b.i);
      }
      if (b.mode === 'maze' && b.growth > 0 && b.growth < 1 && b.support && Math.abs(b.vx) > 12)
        movingWhileGrowing = true;
      if (b.mode === 'maze' && !b.support) maxDrop = Math.max(maxDrop, b.vy);
      if (b.mode === 'returning' && previous[b.i] === 'maze') {
        if (b.exit < 5) assert(b.y - b.hh > s.h);
        else if (b.exit === 5) assert(b.x + b.hw < 0);
        else assert(b.exit === 6 && b.x - b.hw > s.w);
      }
      previous[b.i] = b.mode;
      if (b.mode === 'returning' || b.mode === 'queued') continue;
      for (const other of s.bodies.slice(b.i + 1)) {
        if (other.mode === 'returning' || other.mode === 'queued') continue;
        const overlap = Math.min(
          b.hw + other.hw - Math.abs(b.x - other.x),
          b.hh + other.hh - Math.abs(b.y - other.y)
        );
        assert(overlap < 0.08, 'runner hulls separate');
      }
    }
  }
  assert.equal(new Set(drops).size, 10);
  assert.equal(new Set(sprouts).size, 10);
  assert.notDeepEqual(drops, sprouts);
  assert(openings.length >= 3 && returns.every(n => n >= 2));
  assert(widestTurn > Math.PI / 3 && maxDrop > 400 && movingWhileGrowing);
  assert(jumps >= 10 && maxThrow > 0.25);
  assert(s.springHits > 0 && s.bodies.some(b => b.hits > 0));
  assert.equal(courses.size, 4);
  assert.equal(s.exitCounts.length, 7);
  assert.equal(
    s.exitCounts.reduce((total, count) => total + count, 0),
    s.recycled
  );
  return {
    exits: s.exitCounts,
    drops,
    sprouts,
    openings,
    jumps,
    maxThrow,
    signature,
    returns,
    pose: s.bodies.map(b => [b.mode, b.x, b.y, b.vx, b.vy]),
  };
}

const visited = new Set();
for (const portrait of [false, true]) {
  const baseline = run(portrait, false);
  assert.deepEqual(run(portrait, false), baseline);
  const poked = run(portrait, true);
  assert.notDeepEqual(baseline, poked);
  assert.deepEqual(run(portrait, true), poked);
  const alternate = run(portrait, false, 42);
  assert.notDeepEqual(alternate.drops, baseline.drops);
  for (const result of [baseline, poked, alternate])
    result.exits.forEach((count, i) => {
      if (count) visited.add(i);
    });
}
assert.equal(visited.size, 7);
// Check the physical scale in CSS pixels in both phone orientations.
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [568, 320],
]) {
  const ratio = width / height;
  const s = maze.create(ratio < 0.94, 42, ratio, 0, true);
  const scale = width / s.w;
  const desktop = maze.resize(s, ratio, false);
  assert.equal(maze.resize(desktop, ratio, true).size, s.size);
  assert(s.size >= desktop.size * 1.4);
  assert(s.size * scale >= 23 && s.railWidth * scale >= 4);
  for (let tick = 0; tick < 120 * 70; tick++) maze.step(s);
  assert(s.laps >= 3 && s.bodies.every(b => b.passes >= 2));
  assert(s.exitCounts.filter(count => count > 0).length >= 4);
}
// Rotate the running table and stretch it to ultrawide without losing a runner.
let resized = maze.create(false, 73, 16 / 9);
for (let i = 0; i < 970; i++) maze.step(resized);
for (const ratio of [390 / 844, 1, 32 / 9]) {
  const before = resized;
  resized = maze.resize(before, ratio);
  assert.equal(resized.tick, before.tick);
  assert.equal(resized.seed, before.seed);
  assert.deepEqual(
    resized.bodies.map(b => b.mode),
    before.bodies.map(b => b.mode)
  );
  assert(Math.abs(resized.w / resized.h - ratio) < 1e-9);
  assert.deepEqual(
    resized.rails.filter(r => r.id.startsWith('wall-')).map(r => r.cx),
    [0, resized.w]
  );
  assert.deepEqual(resized.exitCounts, before.exitCounts);
  for (let i = 0; i < 400; i++) maze.step(resized);
}
for (let i = 0; i < 120 * 65; i++) maze.step(resized);
assert(resized.laps >= 2 && resized.bodies.every(b => b.passes > 0));
console.log(
  'Passed shuffled drops and growth, replay, moving balances, grounded jumps, recharging long throws, changing levels, edge-to-edge fit, collisions and offscreen recycling.'
);
