import assert from 'node:assert/strict';
import maze from '../pieces/035-hypermedia-title-01/maze.js';

function pose(s) {
  return s.bodies.map(b => [b.i, b.cell, b.letter, b.mode, b.x, b.y, b.vx, b.vy, b.growth]);
}
function checkWord(s, y) {
  const line = [...s.bodies].sort((a, b) => a.x - b.x);
  assert.equal(line.map(b => b.letter).join(''), 'HYPERMEDIA');
  for (const b of line) {
    assert(Math.abs(b.x - b.slot) < 1e-8);
    assert(Math.abs(b.y - s.size * 0.66 - y) < 0.01);
  }
}

function run(width, height, seed, interactive = false) {
  const ratio = width / height;
  const s = maze.create(ratio < 0.94, seed, ratio, 0, Math.min(width, height) <= 600);
  const identities = s.bodies.slice(),
    courses = new Set(),
    phases = new Set(),
    trace = [];
  let landings = 0,
    bumps = 0,
    feeds = 0,
    casts = 0,
    changes = 0,
    ladderSteps = 0,
    slideSteps = 0;
  const endpoints = () => s.rails.map(r => [r.x1, r.y1, r.x2, r.y2]);
  let geometry = endpoints();
  for (let tick = 0; tick < 19000 && s.level < 4; tick++) {
    const { phase, level, camera, ahead } = s;
    const y = s.bodies[0].y - camera;
    if (interactive && tick % 181 === 23) {
      const b = s.bodies[Math.floor(tick / 181) % 10];
      maze.poke(s, b.x + 2, b.y);
    }
    maze.step(s);
    phases.add(s.phase);
    assert.equal(s.rackY, s.h * 0.2);
    assert.equal(s.goalY, s.h * 0.75);
    if (s.phase === 'ready') checkWord(s, s.rackY);
    if (s.phase === 'read' || s.phase === 'pan') checkWord(s, s.goalY);
    if (s.phase === 'pan') {
      assert(s.camera >= camera);
      assert(s.camera <= s.travel);
    }

    if (s.level !== level) {
      geometry = endpoints();
      assert.equal(phase, 'pan');
      assert.equal(s.phase, 'ready');
      assert.equal(s.courseName, ahead.courseName);
      assert(Math.abs(s.bodies[0].y - y) < 0.02, 'word is continuous across the camera rebase');
      assert(s.behind && s.camera === 0);
    }
    if (s.phase !== phase) trace.push([s.tick, s.phase]);
    if (s.phase === 'run') courses.add(s.courseName);
    assert.deepEqual(endpoints(), geometry);
    for (const [i, b] of s.bodies.entries()) {
      assert.equal(b, identities[i]);
      assert([b.x, b.y, b.vx, b.vy].every(Number.isFinite));
      if (b.climbing && b.vy > 10 && Math.abs(b.x - s.ladder.x) < s.size / 2) ladderSteps++;
      if (b.support?.kind === 'chute' && b.vy > 10) slideSteps++;
      if (b.mode === 'feed' && b.feedAt === s.tick) {
        feeds++;
        assert.equal(s.cells[b.cell], b.i);
        assert.equal(b.source, b.letter);
      }
      if (s.tick === b.feedAt + 84 && b.mode === 'press') {
        casts++;
        assert.equal(b.letter, 'HYPERMEDIA'[b.cell]);
        if (b.letter !== b.source) changes++;
      }
      if (b.landTick === s.tick) landings++;
      bumps = Math.max(bumps, b.hits);
      for (const other of s.bodies.slice(i + 1)) {
        const overlap = Math.min(
          b.hw + other.hw - Math.abs(b.x - other.x),
          b.hh + other.hh - Math.abs(b.y - other.y)
        );
        assert(overlap < 0.08, `letter overlap in ${s.phase} at ${tick}: ${overlap}`);
      }
    }
  }
  assert.equal(s.level, 4);
  assert.equal(courses.size, 4);
  assert.equal(phases.size, 5);
  assert.equal(feeds, 40);
  assert.equal(casts, feeds);
  assert(changes > 0);
  assert(landings > 10 && bumps > 0);
  assert(
    ladderSteps > 100 && slideSteps > 35,
    `expected ladder and chute traffic at ${width}×${height}: ${ladderSteps}, ${slideSteps}`
  );
  return { trace, pose: pose(s) };
}
for (const [w, h] of [
  [390, 844],
  [1280, 800],
  [844, 390],
  [600, 450],
]) {
  const baseline = run(w, h, 73);
  assert.deepEqual(run(w, h, 73), baseline);
  assert.notDeepEqual(run(w, h, 73, true), baseline);
  assert.notDeepEqual(run(w, h, 42), baseline);
}

// In this replay the P reaches the leftmost intake. Follow that same body
// through the cutter, the press and the next level's departure.
const example = maze.create(false, 7, 1280 / 800, 0, false);
const runner = example.bodies[2];
while (example.tick < 6000 && !(example.level === 1 && example.phase === 'run')) {
  if (runner.mode === 'feed' && example.level === 0) {
    assert.equal(runner.cell, 0);
    assert.equal(runner.letter, 'P');
  }
  maze.step(example);
}
assert.equal(example.level, 1);
assert.equal(runner.cell, 0);
assert.equal(runner.source, 'P');
assert.equal(runner.letter, 'H');
assert.equal(runner.mode, 'maze');

// Rotate during ejection, intake, re-forming and the pan. The camera preserves
// its fraction of the page, and the same ten characters finish the descent.
let s = maze.create(true, 42, 390 / 844);
const rotated = new Set();
for (let i = 0; i < 17000 && s.level < 3; i++) {
  const stage = s.bodies.some(b => b.mode === 'press')
    ? 'press'
    : s.bodies.some(b => b.mode === 'feed')
    ? 'feed'
    : s.phase;
  if (!rotated.has(stage) && s.tick - s.phaseAt > 30) {
    const old = s,
      ratio = rotated.size % 2 === 0 ? 844 / 390 : 390 / 844;
    s = maze.resize(s, ratio, true);
    assert.equal(s.tick, old.tick);
    assert.equal(s.phase, old.phase);
    assert.equal(s.seed, old.seed);
    assert(Math.abs(s.camera / s.h - old.camera / old.h) < 1e-9);
    rotated.add(stage);
  }
  maze.step(s);
}
assert.equal(rotated.size, 7);
assert.equal(s.level, 3);
console.log(
  'Passed platform placement, fixed geometry, ladder and chute traffic, per-cell shredding and re-forming, two readable words, continuous pans, four courses, replay and live rotation.'
);
