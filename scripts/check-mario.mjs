// Dependency-free behavior regression checks. Run: node scripts/check-mario.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html = fs.readFileSync(new URL('../pieces/016-up-mario/index.html', import.meta.url), 'utf8');
const source = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
function simulation(seed = 'competence', width = 1280, height = 720, reduced = false, hazards = false) {
  const noop = () => {};
  const paint = new Proxy(noop, { get: () => paint, apply: () => paint, set: () => true });
  const canvas = { getContext: () => paint, style: {}, addEventListener: noop };
  const sandbox = {
    URLSearchParams, Math, Date, Set, Map, Image: class {},
    location: { search: `?seed=${seed}` }, innerWidth: width, innerHeight: height, devicePixelRatio: 1,
    document: { getElementById: id => id === 'stage' ? canvas : {} },
    matchMedia: () => ({ matches: reduced, addEventListener: noop }),
    requestAnimationFrame: () => 1, cancelAnimationFrame: noop, addEventListener: noop,
  };
  vm.createContext(sandbox);
  // Expose the real sketch only inside this test VM; no test API ships in the piece.
  vm.runInContext(source.replace(/\}\)\(\);\s*$/, `globalThis.sim = {
    platformLeft, marioLandingPause, attachSpiny, drawSpiny, drawSaw, drawSawPlatform,
    update, render, routeToPlatform, chooseMarioBuddyTarget, launchMarioBuddy,
    steerMarioBuddy, updateMarioBuddies, landingBounds, committedMarioRoute,
    updatePlatformStates, breakCloudPlatform, cloudLayerPositions, chooseMarioWalkIn, startMarioWalkIn,
    marioEntryCeiling, highestMario, marioIsOnStage, canPlacePlatform,
    updateHero, updateCamera, updateBarrels, defeatMario, projectileHitsMario, sceneScreenY,
    disableBarrels() { nextBarrelAt = Infinity; barrelWarning = null; barrels = []; },
    disableSaws() { sawChance = 0; for (const p of platforms) p.saw = null; },
    updateSaws, spikeCycle, sawFleeDirection, sawHitsMario, attachSaw, sawCenter, hazardPlan, nearestHazard,
    barrelBlocksLaunch, barrelSwerve, headBounce, predictBarrel, safeGroundVelocity,
    decoratePlatform, flameState, flameGeometry, flameHitsMario, updateFlames,
    beginWarp, updateWarps, planWarp, warpExitSafe, onKeyDown, onKeyUp, updateControls,
    updateCannons, drawCannon, drawCannonballs, updateParticles,
    disableFeatures() { courseFeatures = false; for (const p of platforms) { p.flame = null; p.pipe = null; p.cannon = null; } },
    get sawLedges() { return platforms.filter(p => p.saw).length; },
    advanceClock(seconds) { simTime += seconds; },
    get state() { return { hero, buddies, platforms, simTime, bestHeight, barrels, barrelWarning, cameraY, particles, cannonballs, flyingSpikes }; },
    get visible() { return [hero, ...buddies].filter(r => !r.dead && !r.entryPending && marioIsOnStage(r)).length; }
  }; })();`), sandbox);
  if (!hazards) { sandbox.sim.disableBarrels(); sandbox.sim.disableSaws(); sandbox.sim.disableFeatures(); }
  return sandbox.sim;
}
let seenFlames = 0, seenPipes = 0, seenWarps = 0, seenShots = 0;
const platform = (id, x, y, w) => ({ id, x, y, w, type: 'ink', moving: false });
{
  const sim = simulation();
  const from = platform(101, 100, 100, 240);
  const to = platform(102, 370, 210, 150);
  const buddy = { id: 1, x: 130, y: 100, grounded: true, platformId: 101 };
  const route = sim.routeToPlatform(from, to, 650, buddy);
  assert.ok(route && route.launchX > buddy.x + 100, 'long jumps require a run-up');
  sim.launchMarioBuddy(buddy, from, route);
  assert.equal(buddy.grounded, true, 'cannot launch before reaching the takeoff point');
  buddy.x = route.launchX;
  sim.launchMarioBuddy(buddy, from, route);
  assert.equal(buddy.grounded, false);
  assert.equal(buddy.landingX, route.landingX, 'preserve the planned landing point');
  sim.state.platforms.splice(0, sim.state.platforms.length, from, to);
  sim.state.buddies.splice(0, sim.state.buddies.length, buddy);
  for (let i = 0; i < 60 && !buddy.grounded; i++) sim.updateMarioBuddies(1 / 60);
  assert.equal(buddy.platformId, to.id, 'a lined-up lateral jump lands on its target');
}
{
  const sim = simulation('narrow', 390);
  const from = platform(101, -126, 100, 176);
  const to = platform(102, -126, 214, 195);
  assert.ok(sim.routeToPlatform(from, to, 650, { x: 26 }), 'small visible shelf remains usable');
}
{
  const sim = simulation();
  const ledge = platform(101, 230, 100, 140);
  sim.state.platforms.splice(0, sim.state.platforms.length, ledge);
  const buddy = { id: 1, x: 200, y: 220, vy: -80, vx: -40, falling: true, targetId: null };
  sim.steerMarioBuddy(buddy, 1 / 60);
  assert.equal(buddy.targetId, ledge.id, 'a falling runner finds a reachable recovery ledge');
  assert.equal(buddy.falling, false);
}
{
  const sim = simulation('edge-traffic', 390);
  const from = platform(101, -33.35536788031459, 100, 86.71073576062918);
  const to = platform(102, 117.41814768417757, 199.62631015852094, 112.20435866713524);
  sim.state.platforms.splice(0, sim.state.platforms.length, from, to);
  sim.state.buddies.splice(0, sim.state.buddies.length,
    { id: 50, x: 150, y: to.y, grounded: true, platformId: to.id });
  for (const x of [-30, 20, 50]) {
    for (let id = 1; id <= 12; id++) {
      assert.ok(sim.routeToPlatform(from, to, 650, { id, x }),
        'crowding cannot round a reachable edge jump out of range');
    }
  }
}
// Traffic must not turn a chosen jump into a new decision every frame.
{
  const sim = simulation();
  const from = platform(101, 100, 100, 200);
  const to = platform(102, 330, 200, 220);
  const onward = platform(103, 350, 300, 180);
  sim.state.platforms.splice(0, sim.state.platforms.length, from, to, onward);
  const runner = { id: 1, x: 220, y: 100, grounded: true, platformId: from.id };
  const neighbor = { id: 2, x: 250, y: 100, grounded: true, platformId: from.id };
  sim.state.buddies.splice(0, sim.state.buddies.length, runner, neighbor);
  const chosen = sim.committedMarioRoute(from, runner);
  const other = sim.committedMarioRoute(from, neighbor);
  assert.ok(Math.abs(chosen.landingX - other.landingX) >= 26, 'reserve separate landing spaces');
  neighbor.platformId = to.id;
  neighbor.x = chosen.landingX;
  assert.equal(sim.committedMarioRoute(from, runner), chosen, 'traffic does not make the runner dither');
  to.collapsed = true;
  assert.notEqual(sim.committedMarioRoute(from, runner)?.target.id, to.id, 'invalidate a collapsed target');
}
{
  const sim = simulation();
  const from = platform(101, 100, 200, 240);
  const below = platform(102, 160, 100, 100);
  sim.state.platforms.splice(0, sim.state.platforms.length, from, below);
  assert.equal(sim.routeToPlatform(from, below, 650, { id: 1, x: 220 }), null,
    'reject a downward jump that catches its starting shelf again');
}
// Keep a clear gap between platform bodies, including their full motion
// range and the footprint a shrinking cloud will occupy after regrowth.
function assertPlatformSpacing(platforms) {
  for (let i = 0; i < platforms.length; i++) {
    const a = platforms[i];
    for (const b of platforms.slice(i + 1)) {
      if (Math.abs(a.y - b.y) >= 42) continue;
      const left = p => Math.min(p.x, p.baseX ?? p.x) - (p.travel || 0);
      const right = p => Math.max(p.x + p.w, (p.baseX ?? p.x) + (p.baseW ?? p.w)) + (p.travel || 0);
      const gap = Math.max(left(a) - right(b), left(b) - right(a));
      assert.ok(gap >= 18, `platforms ${a.id}/${b.id} must not stack or overlap`);
    }
  }
}
{
  const sim = simulation('crowd', 390);
  assertPlatformSpacing(sim.state.platforms); // Previously a branch sat directly on the next main ledge.
  const solid = platform(101, 100, 300, 150);
  const bricks = { ...platform(102, 100, 300.25, 150), type: 'crumble' };
  sim.state.platforms.splice(0, sim.state.platforms.length, solid);
  assert.equal(sim.canPlacePlatform(bricks), false, 'reject bricks directly over a solid ledge');
  assert.equal(sim.canPlacePlatform(bricks, 'relaxed'), false, 'edge extensions cannot bypass spacing');
  const moving = { ...platform(103, 300, 310, 100), moving: true, travel: 80 };
  assert.equal(sim.canPlacePlatform(moving), false, 'reserve the complete horizontal motion range');
}
// Cloud landings retain their erosion and recovery without a crowd impact
// destroying the entire platform on one frame.
{
  const sim = simulation();
  const cloud = { ...platform(101, 100, 100, 240), type: 'cloud', baseX: 100, baseW: 240 };
  sim.state.platforms.splice(0, sim.state.platforms.length, cloud);
  const buddy = { id: 1, x: 220, y: 100, localX: 120, grounded: true, platformId: cloud.id };
  sim.state.buddies.splice(0, sim.state.buddies.length, buddy);
  for (let i = 0; i < 4; i++) sim.breakCloudPlatform(cloud);
  assert.ok(!cloud.collapseAt, 'a group landing shares one cloud impact');
  assert.ok(cloud.w < cloud.baseW, 'cloud landings shed chunks');
  sim.advanceClock(4.2);
  sim.updatePlatformStates();
  assert.equal(cloud.w, cloud.baseW, 'partially eroded clouds regrow');
  assert.equal(cloud.x + buddy.localX, buddy.x, 'regrowth preserves a standing runner position');
}
{
  const sim = simulation('parallax');
  const far = { y: 0.4, parallax: 0.12 };
  const near = { y: 0.4, parallax: 0.48 };
  const shift = (part, camera) => sim.cloudLayerPositions(part, 720, 200, camera)[0];
  assert.ok(Math.abs(shift(far, 100) - shift(far, 0) - 12) < 0.001, 'far clouds scroll with ascent');
  assert.ok(Math.abs(shift(near, 100) - shift(near, 0) - 48) < 0.001, 'near clouds move faster');
  assert.ok(shift(near, -100) < shift(near, 0), 'descending reverses the same parallax');
  const seam = (720 * 1.35 - 720 * near.y) / near.parallax;
  assert.ok(Math.abs(shift(near, seam + 0.01) - shift(near, seam - 0.01)) < 0.02,
    'repeating cloud layers cross the wrap without a visible jump');
  for (const altitude of [-1e6, 0, 1e6]) {
    const positions = sim.cloudLayerPositions(near, 720, 1000, altitude);
    assert.ok(positions.length <= 2 && positions.every(Number.isFinite), 'endless sky uses bounded copies');
  }
  const reduced = simulation('parallax', 1280, 720, true);
  const gentleShift = reduced.cloudLayerPositions(near, 720, 200, 100)[0] -
    reduced.cloudLayerPositions(near, 720, 200, 0)[0];
  assert.ok(gentleShift > 0 && gentleShift < 12, 'reduced motion softens background travel');
}
// Entrances rotate instead of repeatedly pouring out of one shelf.
{
  const sim = simulation('entrance-spacing');
  const left = platform(101, -220, 300, 500);
  const nearby = platform(102, -220, 350, 500);
  const right = platform(103, 1080, 250, 500);
  sim.state.platforms.splice(0, sim.state.platforms.length, left, nearby, right);
  sim.state.buddies.splice(0);
  Object.assign(sim.state.hero, { x: 600, y: 600, grounded: true, groundId: null });
  const entrant = { id: 1 };
  sim.startMarioWalkIn(entrant, left, 1);
  sim.state.buddies.push(entrant);
  assert.equal(sim.chooseMarioWalkIn()?.platform.id, right.id,
    'use another side while the previous entrance area rests');
  sim.state.platforms.pop();
  assert.equal(sim.chooseMarioWalkIn(), null, 'wait instead of using the same or neighboring shelf');
  sim.advanceClock(8.1);
  sim.state.platforms.splice(1);
  assert.equal(sim.chooseMarioWalkIn(), null, 'do not queue behind a runner still walking in');
  Object.assign(entrant, { entryFrom: null, entryPending: false, platformId: null, grounded: false });
  assert.equal(sim.chooseMarioWalkIn()?.platform.id, left.id,
    'an entrance becomes reusable after cooldown and the earlier arrival clears');
}
// New arrivals never inherit the lead, including while the leader falls.
{
  const sim = simulation('entrance-height');
  const below = platform(101, -220, 300, 500);
  const level = platform(102, -220, 500, 500);
  const above = platform(103, -220, 600, 500);
  sim.state.platforms.splice(0, sim.state.platforms.length, below, level, above);
  sim.state.buddies.splice(0);
  Object.assign(sim.state.hero, { x: 400, y: 500, grounded: true, groundId: level.id });
  assert.equal(sim.chooseMarioWalkIn()?.platform.id, below.id, 'only a shelf below the leader is eligible');
  sim.state.platforms.splice(0, 1);
  assert.equal(sim.chooseMarioWalkIn(), null, 'wait when all entrances are at or above the leader');
  sim.state.platforms.unshift(below);
  const entrant = { id: 1 };
  sim.startMarioWalkIn(entrant, below, 1);
  sim.state.buddies.push(entrant);
  const outsideX = entrant.x;
  sim.state.hero.y = 250;
  sim.updateMarioBuddies(1 / 60);
  assert.equal(entrant.x, outsideX, 'an inbound runner waits when the leader falls below its entrance');
  assert.ok(!sim.marioIsOnStage(entrant), 'waiting runner remains offscreen');
  assert.equal(sim.highestMario().id, 0, 'a waiting entrant cannot become the camera leader');
  sim.state.hero.y = 500;
  for (let i = 0; i < 120 && entrant.entryPending; i++) sim.updateMarioBuddies(1 / 60);
  assert.equal(entrant.entryPending, false, 'the runner can walk in once the leader is higher again');
  assert.ok(entrant.y < sim.state.hero.y, 'admission remains below the leader');
  sim.state.buddies.splice(0);
  Object.assign(sim.state.hero, { y: -2000, vy: -980, grounded: false, groundId: null });
  assert.ok(sim.chooseMarioWalkIn(), 'an exhausted run may restart from an available shelf');
}
// Barrels are a separate hazard layer; the original route checks below run
// without hazards so deliberate deaths cannot conceal navigation regressions.
{
  const sim = simulation('warning', 1280, 720, false, true);
  sim.advanceClock(6);
  sim.updateBarrels(0);
  assert.ok(sim.state.barrelWarning, 'a drop is announced first');
  assert.equal(sim.state.barrels.length, 0, 'the warning itself is harmless');
  sim.advanceClock(0.84);
  sim.updateBarrels(0);
  assert.equal(sim.state.barrels.length, 0, 'the full warning precedes the drop');
  sim.advanceClock(0.02);
  sim.updateBarrels(0);
  assert.equal(sim.state.barrels.length, 1, 'one barrel follows the warning');
  assert.ok(sim.sceneScreenY(sim.state.barrels[0].y) < 0, 'barrels begin beyond the top edge');
}
{
  const sim = simulation('swept-hit');
  const runner = { id: 1, x: 220, y: 100, previousX: 220, previousY: 100 };
  const barrel = { x: 220, y: 70, previousX: 220, previousY: 200, vx: 100, radius: 17 };
  assert.ok(sim.projectileHitsMario(barrel, runner), 'a fast falling barrel cannot tunnel through a Mario');
  assert.equal(sim.projectileHitsMario(barrel, { ...runner, x: 280, previousX: 280 }), false, 'a near miss is safe');
  assert.equal(sim.projectileHitsMario(barrel, { ...runner, entryPending: true }), false, 'waiting entrants cannot be killed offscreen');
  assert.equal(sim.projectileHitsMario(barrel, { ...runner, dead: true }), false, 'one death cannot retrigger');
}
{
  const sim = simulation('barrel-roll');
  const ledge = platform(101, 100, 100, 160);
  sim.state.platforms.splice(0, sim.state.platforms.length, ledge);
  sim.state.buddies.splice(0);
  Object.assign(sim.state.hero, { x: 1000, y: 700, previousX: 1000, previousY: 700 });
  const barrel = { id: 1, x: 160, y: 240, previousX: 160, previousY: 240, vx: 100, vy: -400,
    radius: 17, rotation: 0, bornAt: 0, platformId: null };
  sim.state.barrels.push(barrel);
  for (let i = 0; i < 20; i++) sim.updateBarrels(1 / 60);
  assert.equal(barrel.platformId, ledge.id, 'falling barrels land on solid ledges');
  assert.equal(barrel.y, ledge.y + barrel.radius);
  for (let i = 0; i < 90; i++) sim.updateBarrels(1 / 60);
  assert.equal(barrel.platformId, null, 'a rolling barrel leaves the platform edge');
  assert.ok(barrel.y < ledge.y, 'it resumes falling instead of hovering at the edge');
}
{
  const sim = simulation('knockout');
  const survivor = sim.state.buddies[0];
  sim.state.buddies.splice(1);
  Object.assign(sim.state.hero, { x: 220, y: 500, previousY: 500, grounded: true });
  Object.assign(survivor, { x: 300, y: 350, previousY: 350, grounded: true });
  const barrel = { x: 220, vx: 100 };
  sim.defeatMario(sim.state.hero, barrel);
  assert.ok(sim.state.hero.dead && !sim.state.hero.grounded, 'a hit kills the lead Mario');
  assert.equal(sim.highestMario().id, survivor.id, 'camera leadership passes to a survivor immediately');
  for (let i = 0; i < 120; i++) sim.updateHero(1 / 60);
  assert.ok(sim.state.hero.dead && !sim.state.hero.grounded, 'a knocked-out Mario cannot land or recover');
  sim.defeatMario(survivor, barrel);
  assert.equal(sim.highestMario(), null, 'dead bodies cannot keep leading the camera');
  const camera = sim.state.cameraY;
  sim.updateCamera(1 / 60);
  assert.equal(sim.state.cameraY, camera, 'hold the scene when the whole pack is knocked out');
  assert.equal(sim.marioEntryCeiling(), Infinity, 'a full wipe allows a fresh entrance');
  const shelf = platform(101, -220, 300, 500);
  sim.state.platforms.splice(0, sim.state.platforms.length, shelf);
  sim.startMarioWalkIn(sim.state.hero, shelf, 1);
  assert.ok(!sim.state.hero.dead && sim.state.hero.entryPending, 'the hero can return through an offscreen entrance');
  assert.ok(!sim.marioIsOnStage(sim.state.hero), 'revival does not pop into the visible scene');
  for (let i = 0; i < 120 && sim.state.hero.entryPending; i++) sim.updateHero(1 / 60);
  assert.ok(!sim.state.hero.entryPending && sim.state.hero.grounded, 'the revived hero walks into play');
}
// Spikes shatter rolling and falling barrels, including fast swept contacts.
for (const reduced of [false, true]) {
  for (const falling of [false, true]) {
    const sim = simulation('barrel-spikes', 1280, 720, reduced);
    const shelf = platform(101, 200, 400, 240);
    sim.attachSpiny(shelf, () => 0.2);
    sim.state.platforms.splice(0, sim.state.platforms.length, shelf);
    const [x, y] = sim.sawCenter(shelf);
    const barrel = { id: 1, x: x - (falling ? 0 : 50), y: y + (falling ? 50 : 0),
      vx: falling ? 0 : 1200, vy: falling ? -600 : 0, radius: 17,
      rotation: 0, bornAt: 0, platformId: falling ? null : shelf.id };
    sim.state.barrels.push(barrel);
    sim.updateBarrels(1 / 15);
    assert.equal(sim.state.barrels.length, 0, 'contact removes the barrel immediately');
    assert.equal(sim.state.particles.length, reduced ? 3 : 5, 'the barrel breaks into a few local fragments');
    assert.ok(shelf.saw.spiny, 'the spiky enemy survives the barrel');
    sim.updateBarrels(1 / 60);
    assert.equal(sim.state.particles.length, reduced ? 3 : 5, 'a barrel bursts only once');
    sim.render();
  }
}

for (const reduced of [false, true]) {
  const sim = simulation('spike-volley', 390, 720, reduced);
  const shelf = platform(101, 30, 400, 240);
  sim.attachSpiny(shelf, () => 0.2);
  sim.state.platforms.splice(0, sim.state.platforms.length, shelf);
  sim.state.buddies.splice(0);
  sim.state.hero.entryPending = true;
  const dt = 1 / 30;
  sim.advanceClock(shelf.saw.firstVolleyAt - 0.2);
  sim.updateSaws(dt);
  assert.ok(sim.spikeCycle(shelf).warning > 0 && sim.spikeCycle(shelf).growth === 1);
  assert.equal(sim.state.flyingSpikes.length, 0, 'the loaded shell shakes before the volley');
  sim.advanceClock(0.201);
  sim.updateSaws(dt);
  assert.equal(sim.state.flyingSpikes.length, 7, 'all seven sockets fire together');
  assert.equal(new Set(sim.state.flyingSpikes.map(s => s.angle)).size, 7, 'each spike has its own trajectory');
  assert.equal(sim.spikeCycle(shelf).growth, 0);
  const [x] = sim.sawCenter(shelf);
  assert.ok(!sim.sawHitsMario(shelf, {x, y: shelf.y}), 'the bare shell is safe');
  sim.render();
  const spike = sim.state.flyingSpikes[3];
  Object.assign(sim.state.hero, {entryPending: false, x: spike.x, previousX: spike.x,
    y: spike.y + 7, previousY: spike.y + 7});
  for (let i = 0; i < 3; i++) { sim.advanceClock(dt); sim.updateSaws(dt); }
  assert.ok(sim.state.hero.dead, 'a released spike hits a jumping runner');
  assert.equal(sim.state.flyingSpikes.length, 6, 'only the spike that hit is spent');
  for (let i = 0; i < 40; i++) { sim.advanceClock(dt); sim.updateSaws(dt); }
  assert.equal(sim.state.flyingSpikes.length, 0, 'missed spikes expire');
  assert.ok(sim.spikeCycle(shelf).growth > 0 && sim.spikeCycle(shelf).growth < 1, 'spikes regrow gradually');
  sim.advanceClock(1);
  assert.equal(sim.spikeCycle(shelf).growth, 1);
  sim.advanceClock(shelf.saw.firstVolleyAt + shelf.saw.volleyPeriod + 0.001 - sim.state.simTime);
  sim.updateSaws(dt);
  assert.equal(sim.state.flyingSpikes.length, 7, 'the rearmed roller fires again');
}

// Losing a high leader eases toward the lower survivor without a one-frame snap.
for (const fps of [30, 60]) {
  const sim = simulation('camera-descent');
  const hero = sim.state.hero;
  Object.assign(hero, { y: 2000, grounded: true, dead: false, entryPending: false });
  sim.state.buddies.splice(0, sim.state.buddies.length,
    { id: 1, x: 300, y: 300, grounded: true, dead: false, entryPending: false });
  for (let i = 0; i < fps * 4; i++) sim.updateCamera(1 / fps);
  const before = sim.state.cameraY;
  sim.defeatMario(hero, { x: hero.x, vx: 1 });
  sim.updateCamera(1 / fps);
  assert.ok(sim.state.cameraY < before, 'camera starts descending toward the survivor');
  assert.ok(before - sim.state.cameraY <= 720 * 0.75 / fps + 1e-6,
    'leader death cannot snap the camera down');
  for (let i = 0; i < fps * 8; i++) {
    const previous = sim.state.cameraY;
    sim.updateCamera(1 / fps);
    assert.ok(sim.state.cameraY <= previous, 'descent stays monotonic');
    assert.ok(previous - sim.state.cameraY <= 720 * 0.75 / fps + 1e-6,
      'the whole descent respects its speed limit');
  }
  assert.ok(Math.abs(sim.state.cameraY - (300 - 720 * 0.48)) < 0.1,
    'camera settles on the surviving Mario');
}

// Platforms carry the hero in world space, while takeoff marks stay local.
{
  const sim = simulation('platform-carry');
  const shelf = { ...platform(101, 200, 300, 240), moving: true, travel: 80, speed: 0.5, phase: 0 };
  sim.state.platforms.splice(0, sim.state.platforms.length, shelf);
  sim.state.buddies.splice(0);
  const hero = sim.state.hero;
  Object.assign(hero, { x: 320, y: 300, vx: 0, vy: 0, grounded: true,
    groundId: shelf.id, platformId: shelf.id, walkInDir: 0, entryPending: false,
    landedAt: sim.state.simTime });
  const offset = hero.x - sim.platformLeft(shelf);
  for (let i = 0; i < 20; i++) sim.update(1 / 60);
  assert.ok(Math.abs(hero.x - sim.platformLeft(shelf) - offset) < 0.001,
    'a resting hero stays attached to a swaying platform');
  assert.equal(sim.marioLandingPause(hero, { type: 'crumble' }), 0,
    'crumbly blocks never impose a landing pause');
  sim.attachSpiny(shelf, () => 0.2);
  assert.ok(shelf.saw.spiny, 'spiky creatures patrol a platform');
  const [x, y] = sim.sawCenter(shelf);
  assert.ok(sim.sawHitsMario(shelf, { x, y: shelf.y }), 'spikes hurt on contact');
  assert.ok(!sim.sawHitsMario(shelf, { x, y: y + 50 }), 'a jump above the spikes clears them');
  sim.drawSpiny(shelf);
}

const results = [];
for (const width of [1280, 390]) {
  for (const seed of ['competence', 'summer', 'crowd']) {
    const sim = simulation(seed, width);
    const tracking = new Map();
    const generatedTypes = new Map();
    let attempts = 0, successes = 0, visible = 0;
    for (let frame = 0; frame < 5400; frame++) {
      const before = [sim.state.hero, ...sim.state.buddies].map(r => ({ ...r }));
      sim.update(1 / 60);
      const runners = [sim.state.hero, ...sim.state.buddies];
      assert.ok(sim.state.buddies.filter(b => b.entryPending ||
        (b.entryFrom && !sim.marioIsOnStage(b))).length <= 2, 'at most two offscreen arrivals at once');
      for (let i = 0; i < before.length; i++) {
        const a = before[i], b = runners[i];
        assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y), 'finite runner physics');
        if (b.entryPending && b.entryStartedAt === sim.state.simTime) {
          assert.ok(b.y < sim.marioEntryCeiling(), 'scheduled entrance stays below the active leader');
        }
        if (a.entryPending && !b.entryPending) {
          const established = runners.filter(r => r.id !== b.id && !r.entryPending);
          const stillInPlay = established.some(r => r.grounded || r.vy >= 0 || sim.marioIsOnStage(r));
          if (stillInPlay) assert.ok(b.y < Math.max(...established.map(r => r.y)),
            'a runner cannot enter the scene above the existing leader');
        }
        if (a.grounded && !b.grounded && b.vy > 0) { attempts++; tracking.set(b.id, a.y); }
        if (!a.grounded && b.grounded) {
          if (b.y > tracking.get(b.id) + 25) successes++;
          tracking.delete(b.id);
        }
      }
      visible += sim.visible;
      if (frame % 300 === 0) {
        sim.render();
        assertPlatformSpacing(sim.state.platforms);
        for (const platform of sim.state.platforms) generatedTypes.set(platform.id, platform.type);
      }
    }
    const types = [...generatedTypes].sort((a, b) => a[0] - b[0]).map(([, type]) => type);
    assert.ok(types.every(type => type === 'ink' || type === 'crumble'), 'only solid and crumbly platforms generate');
    for (let i = 0; i + 20 <= types.length; i += 20) {
      assert.equal(new Set(types.slice(i, i + 20)).size, 2, 'both materials appear throughout the climb');
    }
    const rate = successes / attempts;
    assert.ok(rate > 0.8, `${seed}/${width}: most jumps should gain a ledge (${rate})`);
    assert.ok(sim.state.bestHeight > 5000, `${seed}/${width}: keep progressing through the mixed course`);
    // The height rule takes priority over replenishing the crowd: some runs
    // must wait for a lower entrance instead of spawning ahead of the leader.
    assert.ok(visible / 5400 > 4, `${seed}/${width}: retain company through legal entrances`);
    results.push({ seed, width, upwardLandings: `${Math.round(rate * 100)}%`, height: Math.round(sim.state.bestHeight) });
  }
}
// Check slower frames independently of render rate.
const slow = simulation('summer', 390, 844);
for (let i = 0; i < 1800; i++) slow.update(1 / 30);
slow.render();
assert.ok(slow.state.bestHeight > 4000, '30 fps still climbs');
const hazardResults = [];
for (const width of [1280, 390]) {
  let sawSpikeVolley = false;
  for (const seed of ['competence', 'summer', 'crowd']) {
    const sim = simulation(seed, width, 720, false, true);
    let deaths = 0, returns = 0;
    for (let frame = 0; frame < 5400; frame++) {
      const before = [sim.state.hero, ...sim.state.buddies].map(r => ({ ...r }));
      sim.update(1 / 60);
      seenFlames += sim.state.platforms.filter(p => p.flame).length;
      seenPipes += sim.state.platforms.filter(p => p.pipe).length;
      const runners = [sim.state.hero, ...sim.state.buddies];
      seenWarps += runners.filter((r, i) => r.warp && !before[i]?.warp).length;
      seenShots += sim.state.cannonballs.length;
      if (sim.state.flyingSpikes.length) sawSpikeVolley = true;
      assert.ok(sim.state.barrels.length <= 3, 'barrel population remains bounded');
      for (const barrel of sim.state.barrels) assert.ok(Number.isFinite(barrel.x) && Number.isFinite(barrel.y));
      for (let i = 0; i < before.length; i++) {
        const a = before[i], b = runners[i];
        assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y));
        if (b.dead && !a.dead) deaths++;
        if (a.dead && !b.dead) {
          returns++;
          assert.ok(b.entryPending && !sim.marioIsOnStage(b), 'defeated Marios return only offscreen');
        }
        if (b.entryPending && b.entryStartedAt === sim.state.simTime) {
          assert.ok(b.y < sim.marioEntryCeiling(), 'barrel casualties do not bypass entrance height rules');
        }
      }
      const leader = sim.highestMario();
      assert.ok(!leader || (!leader.dead && !leader.entryPending));
      if (frame % 300 === 0) sim.render();
    }
    assert.ok(deaths > 0, 'barrels can actually kill runners during play');
    assert.ok(returns > 0, 'the crowd recovers from casualties');
    assert.ok(sim.state.bestHeight > 2500, 'the climb continues with live hazards');
    hazardResults.push({ seed, width, deaths, returns, height: Math.round(sim.state.bestHeight) });
  }
  assert.ok(sawSpikeVolley, `rollers fire during normal play at width ${width}`);
}
assert.ok(seenFlames && seenPipes && seenWarps && seenShots, 'live courses exercise flames, warps, and cannon fire');
{
  const sim = simulation('saws');
  const ledge = { ...platform(101, 200, 400, 240), saw: null };
  sim.attachSaw(ledge, () => 0.2);
  assert.ok(ledge.saw, 'a wide solid ledge takes a blade');
  const narrow = { ...platform(102, 200, 400, 120), saw: null };
  sim.attachSaw(narrow, () => 0.2);
  assert.ok(!narrow.saw, 'a narrow ledge has no room for one');

  sim.state.platforms.splice(0, sim.state.platforms.length, ledge);
  const [bladeX] = sim.sawCenter(ledge);
  assert.equal(sim.sawCenter(ledge)[1], ledge.y, 'table saw center sits at the platform surface');
  assert.ok(!sim.sawHitsMario(ledge, { x: bladeX, y: ledge.y - 60 }),
    'the hidden lower half cannot cut a runner underneath');
  sim.drawSawPlatform(ledge, ledge.x, 300);
  sim.drawSaw(ledge);
  assert.ok(sim.sawHitsMario(ledge, { x: bladeX, y: ledge.y }), 'the blade cuts a runner standing in it');
  assert.ok(!sim.sawHitsMario(ledge, { x: bladeX + 90, y: ledge.y }), 'and spares one standing clear');
  assert.ok(!sim.sawHitsMario(ledge, { x: bladeX, y: ledge.y, dead: true }), 'a body already falling is not cut again');

  // Landings aim off the blade, so nobody arrives underneath it.
  const bounds = sim.landingBounds(ledge);
  assert.ok(bounds, 'a bladed ledge is still landable');
  assert.ok(!sim.sawHitsMario(ledge, { x: bounds.left, y: ledge.y }) &&
    !sim.sawHitsMario(ledge, { x: bounds.right, y: ledge.y }), 'both landing limits clear the blade');

  // A runner reads a closing blade at two ranges: back away while there is
  // still room, go over the top once there is not.
  const [soon] = sim.sawCenter(ledge, sim.state.simTime + 0.3);
  const side = Math.sign(soon - bladeX) || 1;
  const far = sim.hazardPlan(ledge, bladeX + side * 60);
  assert.ok(far && !far.hop && far.away === side, 'a blade still at range is outrun, not jumped');
  const near = sim.hazardPlan(ledge, bladeX + side * 20);
  assert.ok(near && near.hop, 'a blade too close to outrun is hopped');
  assert.equal(sim.hazardPlan(ledge, bladeX + side * 140), null, 'a distant blade is ignored');
  assert.equal(sim.hazardPlan({ ...ledge, saw: null }, bladeX), null, 'a clean ledge needs no evasion');

  // Barrels rolling along a ledge are read the same way as the blade.
  const clean = { ...platform(103, 200, 400, 240), saw: null };
  sim.state.platforms.splice(0, sim.state.platforms.length, clean);
  sim.state.barrels.splice(0, sim.state.barrels.length, {
    id: 1, x: 300, y: clean.y + 17, previousX: 298, previousY: clean.y + 17,
    vx: 120, vy: 0, radius: 17, rotation: 0, bornAt: 0, platformId: clean.id,
  });
  const rolling = sim.hazardPlan(clean, 326);
  assert.ok(rolling && rolling.hop && rolling.away === 1, 'a barrel bearing down is hopped');
  const early = sim.hazardPlan(clean, 370);
  assert.ok(early && !early.hop && early.away === 1, 'a barrel still at range is walked away from');
  assert.equal(sim.hazardPlan(clean, 250), null, 'a barrel rolling away is not a threat');

  // A barrel still falling is stepped out from under, never hopped.
  sim.state.barrels[0].platformId = null;
  sim.state.barrels[0].y = clean.y + 150;
  sim.state.barrels[0].vx = 0;
  const falling = sim.hazardPlan(clean, 318);
  assert.ok(falling && !falling.hop, 'an airborne barrel is dodged on the ground, not jumped');
  sim.state.barrels.splice(0, sim.state.barrels.length);

  // Most deaths used to come from launching into a falling barrel, so a jump
  // waits while one is anywhere over the run.
  const runner = { x: 300, y: clean.y };
  const overhead = { id: 2, x: 360, y: clean.y + 120, previousX: 360, previousY: clean.y + 130,
    vx: 0, vy: -200, radius: 17, rotation: 0, bornAt: 0, platformId: null };
  sim.state.barrels.splice(0, sim.state.barrels.length, overhead);
  assert.ok(sim.barrelBlocksLaunch(runner, 420), 'a barrel over the run holds the jump');
  assert.ok(!sim.barrelBlocksLaunch(runner, 200), 'a jump the other way is not held');
  overhead.y = clean.y + 400;
  assert.ok(!sim.barrelBlocksLaunch(runner, 420), 'a barrel far overhead does not hold it');

  // And in the air, a runner leans away from one sharing the flight.
  overhead.y = clean.y + 20;
  overhead.x = 330;
  const swerve = sim.barrelSwerve({ x: 300, y: clean.y });
  assert.ok(swerve < -20, 'a runner leans away from a barrel beside it');
  overhead.x = 700;
  assert.equal(sim.barrelSwerve({ x: 300, y: clean.y }), 0, 'a distant barrel needs no lean');
  sim.state.barrels.splice(0, sim.state.barrels.length);
}

{
  const sim = simulation('heads');
  sim.state.hero.entryPending = true;          // keep the hero out of the test
  sim.state.buddies.splice(0, sim.state.buddies.length,
    { id: 9, x: 300, y: 500, grounded: true, dead: false, entryPending: false, walkInDir: 0 });
  const head = 500 + 46 * 0.82;
  const falling = extra => ({ id: 10, x: 302, y: head, previousY: head + 24, vy: -300,
    grounded: false, dead: false, entryPending: false, ...extra });

  const rider = falling();
  assert.ok(sim.headBounce(rider), 'a falling runner lands on a head');
  assert.ok(rider.vy > 400, 'and is thrown upward by it');
  assert.equal(rider.targetId, null, 'the bounce clears the route so it replans from up there');
  assert.ok(sim.state.buddies[0].pressedUntil > 0, 'the one underneath gets squashed');

  assert.ok(!sim.headBounce(falling({ x: 362 })), 'a runner passing beside one is not bounced');
  assert.ok(!sim.headBounce(falling({ vy: 200 })), 'a rising runner does not bounce off a head');
  assert.ok(!sim.headBounce(falling({ grounded: true })), 'a runner already on footing does not bounce');
  assert.ok(!sim.headBounce(falling({ previousY: head - 20 })), 'coming up from below is not a bounce');
  sim.state.buddies[0].dead = true;
  assert.ok(!sim.headBounce(falling()), 'a knocked-out runner is not a step');
}

const slowHazards = simulation('summer', 390, 844, false, true);
for (let i = 0; i < 1800; i++) slowHazards.update(1 / 30);
assert.ok(slowHazards.state.bestHeight > 2500, 'barrel collisions also work at 30 fps');
// A dodge wins over a ready route, even while the evasive hop is cooling down.
{
  const sim = simulation('dodge-priority');
  const from = platform(101, 200, 400, 240);
  const to = platform(102, 450, 500, 200);
  sim.state.platforms.splice(0, sim.state.platforms.length, from, to);
  const buddy = { id: 1, x: 400, y: 400, localX: 200, grounded: true, platformId: from.id,
    vx: 0, vy: 0, landedAt: -10, hopCooldownUntil: Infinity };
  sim.state.buddies.splice(0, sim.state.buddies.length, buddy);
  sim.state.barrels.push({ id: 1, x: 364, y: 417, vx: 130, vy: 0, radius: 17, platformId: from.id });
  assert.ok(sim.committedMarioRoute(from, buddy), 'the jump is otherwise ready');
  sim.updateMarioBuddies(1 / 60);
  assert.ok(buddy.grounded, 'a dodge cannot be overwritten by the planned jump');
  assert.ok(buddy.vx > 0, 'the runner retreats from the barrel');
}
{
  const sim = simulation('anticipate-barrels');
  const shelf = platform(101, 200, 400, 240);
  sim.state.platforms.splice(0, sim.state.platforms.length, shelf);
  sim.state.barrels.push({ id: 1, x: 260, y: 530, vx: 220, vy: -400, radius: 17, platformId: null });
  const dodge = sim.hazardPlan(shelf, 350);
  assert.ok(dodge && !dodge.hop && dodge.away === 1,
    'evade the future falling column before the barrel is directly overhead');
  sim.state.barrels.splice(0, 1, { id: 2, x: 300, y: 417, vx: 130, vy: 0, radius: 17, platformId: shelf.id });
  assert.ok(sim.safeGroundVelocity(shelf, { id: 1, x: 360, y: 400, vx: -162 }, -162) >= 0,
    'do not walk toward an oncoming barrel just because the takeoff point is there');
  const forecast = sim.predictBarrel(sim.state.barrels[0], 1.2);
  assert.ok(forecast.y < shelf.y, 'forecast accounts for a barrel falling off its shelf');
  sim.state.barrels.splice(0, 1, { id: 3, x: 500, y: 630, vx: -360, vy: -30, radius: 17, platformId: null });
  assert.ok(sim.barrelBlocksLaunch({ id: 1, x: 300, y: 400 }, 420, { flightTime: 0.68 }),
    'check a barrel that is outside the jump corridor now but crosses the flight later');
}
for (const dir of [-1, 1]) {
  const sim = simulation('flame-timing');
  const shelf = platform(101, 100, 400, 300);
  shelf.flame = { x: dir > 0 ? 125 : 375, dir, length: 90, period: 5, phase: 0 };
  sim.state.platforms.splice(0, sim.state.platforms.length, shelf);
  sim.state.buddies.splice(0);
  const runner = sim.state.hero;
  Object.assign(runner, { x: shelf.flame.x + dir * 50, y: 400, grounded: true, groundId: shelf.id });
  assert.ok(sim.flameState(shelf).warning, 'a cold nozzle gives a visible warning');
  assert.ok(!sim.flameHitsMario(shelf, runner), 'warning sparks are harmless');
  const dodge = sim.hazardPlan(shelf, runner.x, runner);
  assert.ok(dodge && !dodge.hop && dodge.away === dir, 'retreat toward the clear end of a jet');
  sim.advanceClock(0.8);
  assert.ok(sim.flameHitsMario(shelf, runner), 'the burst catches a runner on the ledge');
  assert.ok(sim.flameHitsMario(shelf, { ...runner, y: 440 }), 'the billowing flame reaches a low jumper');
  assert.ok(!sim.flameHitsMario(shelf, { ...runner, y: 470 }), 'a jump fully above the jet clears it');
  sim.updateFlames();
  assert.ok(runner.dead && runner.ashed && !sim.marioIsOnStage(runner), 'a burned runner vanishes immediately');
  const ash = sim.state.particles.filter(p => p.kind === 'ash');
  assert.ok(ash.length > 0 && ash.every(p => Math.abs(p.x - runner.x) < 10), 'ash starts at the runner');
  sim.updateFlames();
  assert.equal(sim.state.particles.filter(p => p.kind === 'ash').length, ash.length, 'one puff per hit');
  sim.updateParticles(1);
  assert.ok(!sim.state.particles.some(p => p.kind === 'ash'), 'the puff disperses');
  sim.startMarioWalkIn(runner, shelf, 1);
  assert.ok(!runner.ashed && !runner.dead && runner.entryPending, 'a burned runner can walk back in');
  sim.advanceClock(0.5);
  assert.ok(!sim.flameState(shelf).active && !sim.flameState(shelf).warning, 'the nozzle cools after a brief burst');
  sim.render();
}
for (const reduced of [false, true]) {
  const sim = simulation('warp-transition', 390, 844, reduced);
  const from = platform(101, 40, 100, 180);
  const to = platform(102, 160, 320, 180);
  from.pipe = { x: 130, toId: to.id, tint: 'mint' };
  to.pipe = { x: 250, toId: from.id, tint: 'mint' };
  sim.state.platforms.splice(0, sim.state.platforms.length, from, to);
  sim.state.buddies.splice(0);
  const runner = sim.state.hero;
  Object.assign(runner, { x: 130, y: 100, groundId: from.id, grounded: true });
  sim.state.barrels.push({ id: 1, x: 250, y: 337, vx: 0, vy: 0, radius: 17, platformId: to.id });
  assert.ok(!sim.beginWarp(runner, from), 'a pipe does not eject into a barrel');
  sim.state.barrels.splice(0);
  assert.ok(sim.beginWarp(runner, from), 'an open paired pipe accepts the runner');
  sim.advanceClock(0.2); sim.updateWarps(); sim.render();
  assert.equal(runner.y, from.y, 'the runner sinks at the source before teleporting');
  sim.advanceClock(0.2); sim.updateWarps(); sim.render();
  assert.equal(runner.y, to.y, 'the runner emerges from its paired pipe');
  assert.equal(runner.previousY, to.y, 'teleporting cannot create a swept hazard collision');
  sim.advanceClock(0.4); sim.updateWarps();
  assert.ok(!runner.warp && runner.grounded && runner.groundId === to.id, 'warping hands back ordinary climbing');
  assert.ok(!sim.beginWarp(runner, to), 'the cooldown prevents immediate back-and-forth warps');
  sim.render();
  sim.advanceClock(4.1);
  for (const key of ['ArrowDown', 's']) {
    sim.onKeyDown({ key, preventDefault() {} });
    sim.updateControls(1 / 60);
    sim.onKeyUp({ key, preventDefault() {} });
    assert.equal(runner.warp?.toId, from.id, 'manual pipe input also allows a downward trip');
    sim.advanceClock(0.8); sim.updateWarps();
    sim.advanceClock(4.1);
    // Return to the upper pipe to independently exercise the other binding.
    Object.assign(runner, { x: to.pipe.x, y: to.y, groundId: to.id });
  }
}

for (const dir of [-1, 1]) {
  const sim = simulation('cannon');
  const shelf = platform(101, 100, 400, 260);
  shelf.cannon = { x: dir > 0 ? 125 : 330, dir, phase: 0, period: 5 };
  sim.state.platforms.splice(0, sim.state.platforms.length, shelf);
  sim.state.buddies.splice(0);
  const runner = sim.state.hero;
  Object.assign(runner, { x: shelf.cannon.x + dir * 90, y: 400, previousY: 400 });
  runner.previousX = runner.x;
  const dt = 1 / 30;
  sim.advanceClock(5 - dt / 2);
  sim.updateCannons(dt);
  assert.equal(sim.state.cannonballs.length, 0, 'the burning fuse gives advance warning');
  sim.advanceClock(dt);
  sim.updateCannons(dt);
  assert.equal(sim.state.cannonballs.length, 1, 'the cannon fires once');
  sim.render();
  assert.equal(Math.sign(sim.state.cannonballs[0].vx), dir, 'the ball travels out of the muzzle');
  for (let i = 0; i < 18; i++) { sim.advanceClock(dt); sim.updateCannons(dt); }
  assert.ok(runner.dead && !runner.ashed, 'a cannonball knocks down a runner');
  assert.equal(sim.state.cannonballs.length, 0, 'the shot is spent on impact');
  runner.entryPending = true;
  sim.advanceClock(5 - 18 * dt);
  sim.updateCannons(dt);
  shelf.cannon = null;
  for (let i = 0; i < 240; i++) { sim.updateCannons(dt); sim.advanceClock(dt); }
  assert.equal(sim.state.cannonballs.length, 0, 'missed shots eventually clear the scene');
}

console.table(hazardResults);
console.table(results);
console.log('Always Moving Up behavior checks passed.');
