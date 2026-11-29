// Exercise the shipped artwork without a browser: movement, hazards and controls.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = fs.readFileSync(new URL('../pieces/059-moon-orchard/orchard.js', import.meta.url), 'utf8').replace(/\}\)\(\);\s*$/, `
  // Observe paired emission at the shared trigger.
  const firedPairs=[],originalFireWeapons=fireWeapons;
  fireWeapons=(r,dt)=>{const before=new Set(shots);originalFireWeapons(r,dt);const born=shots.filter(s=>!before.has(s));if(born.length)firedPairs.push(born);};
  globalThis.check = {
    firedPairs,
    update, draw, resize, toggle, crater, pitPlacement, collision, explode, updateWreck, terrainY, partBounds, makeRover, beginWave, updateWaves, spawnSaucer, ufoY, UFO_TYPES, spawnTurret, updateTurrets, fireWeapons, gunMuzzles, activeBurstCount, firingOpportunity, targetPosition, segmentBox, updateDepthLayers, drawDepthLayer, depthBase, buildingExit, buildingX, fillCityGround, updateCityContacts, spawnGroundPattern, GROUND_PATTERNS,
    stepWreck(dt, moving=false) {const travel=moving?SPEED*dt:0; scroll+=travel; obstacles.forEach(o=>o.x-=travel); updateWreck(dt,travel);},
    buggyX: () => rovers[0].x,
    quiet() { obstacleClock=ufoClock=turretClock=1e6; ufos=[]; turretShots=[]; waveQueue=[]; obstacles=obstacles.filter(o=>o.kind!=='turret'); rovers.forEach(r=>r.shotClock=1e6); },
    isolate() { rovers=[rovers[0]]; },
    get state() { const r=rovers[0]; return {w,h,ground,scroll,shots,sparks,obstacles,ufos,bombs,time,jump:r.jump,jumps,craters,paused,roverX:r.x,roverVX:r.vx,crashTime:r.crashTime,deaths,wreck,lastCrash:r.lastCrash,rovers,phase,cycle,grownBuildings,waveNumber,waveQueue,turretShots,depthLayers}; },
    set scene(s) { const r=rovers[0]; if(s.grownBuildings)grownBuildings=s.grownBuildings;if(s.wreck)wreck=s.wreck; if(s.obstacles) obstacles=s.obstacles; if(s.bombs) bombs=s.bombs; if(s.shots) shots=s.shots; if(s.ufos) ufos=s.ufos; if(s.turretShots) turretShots=s.turretShots; if(s.time !== undefined) time=s.time; if(s.roverX !== undefined) r.x=s.roverX; if(s.roverVX !== undefined) r.vx=s.roverVX; if(s.jump !== undefined) r.jump=s.jump; if(s.velocity !== undefined) r.velocity=s.velocity; },
  };
})();`);
function setup(width = 1280, height = 720, reduced = false) {
  let seed = 59, frame, textCalls = 0;
  const math = Object.create(Math);
  math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const events = {}, attributes = {}, colors = new Set();
  const context = new Proxy({fillText: () => textCalls++, strokeText: () => textCalls++}, {
    get: (o,k) => o[k] ?? (() => {}),
    set: (o,k,v) => {if(k === 'fillStyle') colors.add(v); o[k]=v; return true;}
  });
  const canvas = {getContext: () => context, dataset: {}, addEventListener: (k,v) => events[k]=v, setAttribute: (k,v) => attributes[k]=v};
  const env = {Math: math, innerWidth: width, innerHeight: height, document: {querySelector: () => canvas, hidden: false, activeElement: canvas, addEventListener: (k,v) => events[k]=v},
    matchMedia: () => ({matches: reduced}), addEventListener: (k,v) => events[k]=v, requestAnimationFrame: f => {frame=f;}};
  vm.createContext(env); vm.runInContext(source, env);
  return {env, check: env.check, events, attributes, colors, canvas, get textCalls() {return textCalls;}, frame: t => frame(t)};
}
if (!process.argv.includes('--debris-only')) {
for (const [width,height] of [[1280,720],[390,844],[844,390]]) {
  const sim = setup(width,height), {check} = sim;
  assert.equal(check.state.rovers.length,1,'exactly one buggy');
  assert.ok(check.state.ufos.length===3,'opening three-scout formation');
  let aliveSum=0, saucerSum=0; const encounteredTypes=new Set(); let sawTurret=false, sawTurretShot=false;
  const shotLog=[],crashTimes=[],turretTimes=[];let priorDeaths=0;const seenTurrets=new Set();let rearFrames=0,drivingFrames=0,replacementRun=0,longestReplacementRun=0;
  let previousPairCount = 0, maxJump = 0, sawSmall = false, sawBig = false;
  let minX = Infinity, maxX = -Infinity, previousX = check.buggyX(), forward = false, backward = false;
  for(let i=0;i<60*180;i++) {
    check.update(1/60);
    const s = check.state, x = check.buggyX();
    if(s.deaths>priorDeaths){crashTimes.push(s.time);priorDeaths=s.deaths;}
    if(s.phase==='driving'&&s.rovers[0].generation>0){replacementRun+=1/60;longestReplacementRun=Math.max(longestReplacementRun,replacementRun);}else if(s.rovers[0].crashTime)replacementRun=0;
    if(s.phase==='driving'){drivingFrames++;rearFrames+=x<=s.w*.34;assert.ok(x<=s.w*.42+.01,'avoidance stays in the back portion of the screen');}
    for(const t of s.obstacles.filter(o=>o.kind==='turret'))if(!seenTurrets.has(t)){seenTurrets.add(t);turretTimes.push(s.time);}
    for(const b of s.bombs){assert.equal(b.vx,0,'foreground bombs fall vertically');}
    for(const u of s.ufos)assert.ok(u.vx<0,'attack waves come from ahead');
    s.ufos.forEach(u=>encounteredTypes.add(u.type));
    assert.equal(s.rovers.length,1,'the patrol is the only buggy throughout play and rebirth');
    sawTurret ||= s.obstacles.some(o=>o.kind==='turret'); sawTurretShot ||= s.turretShots.length>0;
    assert.ok(s.obstacles.filter(o=>o.kind==='turret').length<=3 && s.turretShots.length<=8,'turret traffic is bounded');
    aliveSum+=s.rovers.filter(r=>!r.crashTime).length; saucerSum+=s.ufos.length;
    forward ||= x > previousX + .01; backward ||= x < previousX - .01; previousX = x;
    minX = Math.min(minX,x); maxX = Math.max(maxX,x);
    for(const r of s.rovers) assert.ok(r.x>=20 && r.x<=s.w-22,'every buggy stays in bounds');
    assert.ok(s.ufos.length<=6 && s.bombs.length<=4,'crowd sizes remain bounded');
    const fresh=check.firedPairs.slice(previousPairCount).flat();previousPairCount=check.firedPairs.length;
    if(fresh.length) {
      assert.equal(fresh.length,2,'each trigger releases both cannons together');
      assert.equal(fresh[0].burstId,fresh[1].burstId,'paired rounds share one burst');
      shotLog.push(...fresh);
    }
    for(const shot of s.shots) assert.ok((shot.vx===320 && shot.vy===0)||(shot.vx===0 && shot.vy===-320),'shots travel only straight forward or upward');
    assert.ok(check.activeBurstCount()<=3 && s.shots.length<=6,'at most three paired bursts remain airborne');
    maxJump = Math.max(maxJump,s.jump);
    sawSmall ||= s.obstacles.some(o => o.kind === 'rock' && o.size < 16);
    sawBig ||= s.obstacles.some(o => o.kind === 'rock' && o.size > 22);
    if(i % 120 === 0) check.draw();
  }
  assert.ok(aliveSum/10800>=.25 && saucerSum/10800<=6,'the patrol and slower rebirth sequence both run with fewer saucers');
  assert.equal(encounteredTypes.size,5,'all five UFO types appear during natural waves');
  assert.ok(sawTurret && sawTurretShot,'ground turrets spawn and fire during natural play');
  assert.ok(shotLog.length>30,'paired fixed firing occurs throughout natural play');
  assert.ok(shotLog.filter(s=>s.hit).length/shotLog.length>.1,'fixed paired bursts connect with real threats');
  assert.ok(forward && backward && maxX-minX > check.state.w*.08, 'rover travels both directions over a substantial range');
  assert.ok(maxJump > 40 && maxJump < 46, 'lower controlled hops');
  assert.ok(sawSmall && sawBig, 'both rock sizes spawn');
  // Solo play has no opponent-wreck pauses or opposing fire clearing hazards.
  // Keep its three-minute loss budget separate from the former duel baseline.
  assert.ok(check.state.deaths > 0 && check.state.deaths <= 7, 'solo patrol hazard crashes remain occasional');
  assert.ok(crashTimes.length===0 || crashTimes[0]>6,'no scripted drive into an opening ditch');
  assert.ok(longestReplacementRun>25,'replacement sustains a patrol for over 25 driving seconds, excluding rebirth');
  assert.ok(rearFrames/drivingFrames>.8,'buggy stays toward the rear while advancing through denser ground phrases');
  assert.ok(turretTimes.slice(1).some((t,i)=>t-turretTimes[i]>16),'turret pacing includes long empty stretches');
  for (const color of ['#25232b','#dcc3f5','#b7a8c9','#7fc9ba','#ffedca','#ff792e']) assert.ok(sim.colors.has(color), 'reference palette is rendered');
  assert.equal(sim.textCalls,0,'no canvas text or score');
  sim.events.keydown({code:'Space', repeat:false, preventDefault(){}});
  const frozen = check.state.time, frozenX = check.buggyX();
  sim.frame(1000); sim.frame(1033); sim.frame(1066);
  assert.equal(check.state.time,frozen,'pause freezes simulation');
  assert.equal(check.buggyX(),frozenX,'pause freezes horizontal movement');
  sim.events.keydown({code:'Space', repeat:true, preventDefault(){}});
  assert.equal(check.state.paused,true,'held Space does not flicker pause');
  sim.env.innerWidth = height; sim.env.innerHeight = width; check.resize();
  assert.ok(Number.isFinite(check.buggyX()) && check.buggyX()>=20 && check.buggyX()<=check.state.w-22,'resize keeps rover in bounds');
  console.log(`${width} × ${height}: 3 minutes; movement both ways, ${check.state.craters} bomb craters, ${check.state.jumps} hops, ${check.state.deaths} crashes; ${shotLog.filter(s=>s.hit).length}/${shotLog.length} shots hit; fixed paired fire, palette, pause and resize passed.`);
}
const sim = setup(), {check} = sim; check.isolate(); check.quiet(); const {ground,w}=check.state;
check.scene = {obstacles: [], ufos: [], bombs: [{x:w*.7,y:ground-1,vx:0,vy:100}], shots: []};
check.update(.02);
const crater = check.state.obstacles.find(o => o.kind === 'pit' && o.bomb);
assert.ok(crater,'bomb impact leaves a pit');
const oldX = crater.x;
check.update(.1);
assert.ok(crater.x < oldX,'crater scrolls with terrain');
const pit = {x:check.buggyX()+140,kind:'pit',size:34};
check.scene = {obstacles: [pit], bombs: [], shots: [], ufos: []};
for(let i=0;i<150;i++) check.update(.02);
assert.ok(check.state.jumps > 0,'moving autopilot jumps the crater');
assert.ok(check.state.obstacles.includes(pit),'jump and gunfire leave crater intact');
assert.equal(pit.size,34,'crater is never filled or shrunk');
const rock = {x:w*.8,kind:'rock',size:26,hp:3};
check.scene = {obstacles:[rock],shots:[],ufos:[]};
for(let i=0;i<3;i++) {
  check.scene = {shots:[{x:rock.x-2,y:ground-15,vx:270,vy:0,up:false}]};
  check.update(.01);
  assert.equal(check.state.obstacles.length,i<2?1:0,'large rock takes three hits');
}
const small = {x:w*.8,kind:'rock',size:11,hp:1};
check.scene = {obstacles:[small],shots:[{x:small.x-2,y:ground-7,vx:270,vy:0,up:false}],ufos:[]};
check.update(.01);
assert.equal(check.state.obstacles.length,0,'small rock breaks in one hit');
const reduced = setup(390,844,true);
reduced.frame(1000); reduced.frame(1033);
assert.equal(reduced.check.state.time,0,'reduced motion starts paused');
sim.env.document.hidden = true;
const frozen = check.state.time;
sim.frame(2000); sim.frame(2033);
assert.equal(check.state.time,frozen,'background tab does not advance simulation');
console.log('Crater permanence, moving hazard detection, rock durability, reduced motion and hidden-tab pause passed.');

// A visible hazard must be cleared while moving either forward or backward.
for (const width of [390, 1280]) for (const phase of [0,2,4,6,8,10]) for (const kind of ['pit','rock']) {
  const c=setup(width,720).check;
  c.isolate(); c.quiet();c.state.rovers[0].generation=1;
  const x=c.state.w*.3;
  c.scene={time:phase,roverX:x,roverVX:phase<6?30:-30,obstacles:[{x:x+160,kind,size:kind==='pit'?38:26,hp:3}],ufos:[],bombs:[],shots:[]};
  for(let i=0;i<360;i++) c.update(1/60);
  assert.equal(c.state.deaths,0,`autopilot clears ${kind} at phase ${phase}, width ${width}`);
}
console.log('Isolated hazards cleared in both travel directions and across all drift phases.');

// Collisions are fatal, and a successful jump over the same hole is safe.
for (const kind of ['pit','rock','bomb']) {
  const c=setup().check;
  c.isolate(); c.quiet();
  const {roverX,ground}=c.state;
  c.scene={obstacles:kind==='bomb'?[]:[{x:roverX+(kind==='pit'?12:0),kind,size:34,hp:3}],bombs:kind==='bomb'?[{x:roverX,y:ground-15,vx:0,vy:32}]:[],ufos:[],shots:[]};
  c.update(1/60);
  assert.equal(c.state.deaths,1,`${kind} contact blows up the rover`);
  assert.ok(c.state.crashTime>0 && c.state.wreck.length>0,'crash emits visible flying wreckage');
  assert.equal(c.state.shots.length,0,'destroyed rover stops firing');
  for(let i=0;i<45;i++) c.update(1/60);
  assert.equal(c.state.deaths,1,'one collision causes one explosion');
  c.scene={obstacles:[],bombs:[],shots:[],ufos:[]};
  for(let i=0;i<900;i++) c.update(1/60);
  assert.equal(c.state.crashTime,0,'rover respawns automatically');
  assert.ok(!c.collision(c.buggyX(),c.state.jump),'respawn is on clear ground');
}
const over=setup().check;
over.isolate(); over.quiet();
over.scene={jump:40,velocity:0,obstacles:[{x:over.buggyX(),kind:'pit',size:34}]};
over.update(1/60);
assert.equal(over.state.deaths,0,'clearing a crater in the air is safe');
const pausedCrash=setup();
pausedCrash.check.isolate(); pausedCrash.check.quiet();
pausedCrash.check.scene={obstacles:[{x:pausedCrash.check.buggyX(),kind:'rock',size:26,hp:3}]};
pausedCrash.check.update(1/60);
pausedCrash.check.toggle();
const remaining=pausedCrash.check.state.crashTime;
pausedCrash.frame(1000);pausedCrash.frame(1033);
assert.equal(pausedCrash.check.state.crashTime,remaining,'pause freezes explosion and respawn timer');
console.log('Fatal pit/rock/bomb hits, safe clearance, wreckage, one explosion per crash, automatic recovery and paused crashes passed.');
for (const dt of [1/30,1/25]) for (const kind of ['pit','rock']) {
  const c=setup().check;
  c.isolate(); c.quiet();c.state.rovers[0].generation=1;
  c.scene={time:8,roverX:150,roverVX:-30,obstacles:[{x:310,kind,size:kind==='pit'?38:26,hp:3}],ufos:[],bombs:[],shots:[]};
  for(let t=0;t<6;t+=dt)c.update(dt);
  assert.equal(c.state.deaths,0,`${kind} is cleared at ${Math.round(1/dt)}fps`);
}
console.log('30/25fps hazard clearance passed.');
const recovery=setup().check;recovery.quiet();
const victim=recovery.state.rovers[0];
recovery.scene={obstacles:[{x:victim.x+12,kind:'pit',size:20}]};
recovery.update(1/60);
assert.ok(victim.crashTime>0,'single buggy can crash');
assert.equal(recovery.state.rovers.length,1,'crash does not create extra buggies');
recovery.scene={obstacles:[],bombs:[]};
for(let i=0;i<900;i++)recovery.update(1/60);
assert.equal(recovery.state.crashTime,0,'new rover emerges from the origin');
assert.ok(recovery.state.rovers[0].generation>0,'a new rover replaces the old one');
assert.equal(recovery.state.rovers.length,1,'exactly one buggy after recovery');
console.log('Single-buggy population and recovery passed.');

}
// Lower peak, preserved airtime: ground rhythm must not stretch or compress.
for(const dt of [1/60,1/30,1/25]) {
 const c=setup().check;c.quiet();c.scene={obstacles:[],bombs:[],ufos:[],shots:[],jump:.1,velocity:157.5};
 c.state.rovers[0].generation=1;let peak=0,airtime=0;
 while(c.state.jump>0&&airtime<2){c.update(dt);airtime+=dt;peak=Math.max(peak,c.state.jump);}
 assert.ok(peak>41&&peak<43,'hop peaks near42 logical units, thirty percent below the prior60');
 assert.ok(airtime>1.03&&airtime<1.12,'jump airtime keeps the ground phrases on their existing beat');
}
console.log('Lower hop peak and preserved airtime passed at60/30/25fps.');

// Authored ground phrases are playable shooting/jumping sequences, not random walls.
for(const width of [390,1280])for(const dt of [1/60,1/25])for(let pattern=0;pattern<5;pattern++) {
 const c=setup(width,720).check;c.quiet();c.scene={obstacles:[],bombs:[],ufos:[],shots:[]};
 const r=c.state.rovers[0];r.generation=1;r.shotClock=0;const rest=c.spawnGroundPattern(pattern);
 const sequence=c.state.obstacles.slice();
 assert.ok(sequence.length>=3,'each phrase has several real ground hazards');
 assert.ok(rest>sequence.at(-1).beat/66+1.6,'phrase ends with landing/recovery space');
 if(pattern===1)assert.ok(sequence.filter(o=>o.chip&&o.size<10).length>=2,'short low chips require hopping');
 for(let t=0;t<16;t+=dt)c.update(dt);
 assert.equal(c.state.deaths,0,`learned driver can clear ${c.GROUND_PATTERNS[pattern].name} at ${Math.round(1/dt)}fps`);
 assert.ok(c.state.jumps>=2,'ground phrase calls for repeated timed hops');
 assert.equal(c.state.obstacles.length,0,'phrase is cleared by gunfire and jumps');
}
const lowChips=setup().check;lowChips.quiet();lowChips.scene={obstacles:[{kind:'rock',size:6,x:lowChips.buggyX()+100,hp:1,chip:true}],bombs:[],ufos:[],turretShots:[]};
assert.equal(lowChips.firingOpportunity(),false,'fixed forward barrel does not waste bursts on chips below its lane');
console.log('Five ground phrases, low chips, repeated hops, landing rests and 60/25fps clearance passed.');

// Ditch planning works from the first life; the beginner is not sacrificed to a hole.
for(const generation of [0,1]) {
 const c=setup().check;c.quiet();const r=c.state.rovers[0];r.generation=generation;
 c.scene={obstacles:[{kind:'pit',x:r.x+150,size:32}],bombs:[],shots:[],ufos:[]};
 for(let i=0;i<6*60;i++)c.update(1/60);
 assert.equal(c.state.deaths,0,'even the beginner jumps a simple first ditch');
 assert.ok(c.state.jumps>0,'the first ditch is cleared by a real hop');
}
for(const generation of [0,1]) {
 const c=setup().check;c.quiet();const r=c.state.rovers[0];r.generation=generation;
 c.scene={obstacles:[{kind:'pit',x:r.x+150,size:28},{kind:'pit',x:r.x+195,size:28}],bombs:[],shots:[],ufos:[]};
 for(let i=0;i<7*60 && !c.state.deaths;i++)c.update(1/60);
 assert.equal(c.state.deaths,0,'both generations rehearse the close-pit landing');
}
console.log('First and replacement buggies clear simple and close-pit encounters.');

// Regression: a future unsafe landing must not veto the current ditch crossing.
// The wider pair needs two hops using the short island between the holes.
for(const generation of [0,1])for(const dt of [1/60,1/30,1/25])for(const width of [390,1280])for(const [gap,a,b]of [[32,29,35],[45,28,28],[65,31,40]]) {
 const c=setup(width,720).check;c.quiet();const r=c.state.rovers[0];r.generation=generation;
 c.scene={obstacles:[{kind:'pit',x:r.x+150,size:a},{kind:'pit',x:r.x+150+gap,size:b}],bombs:[],ufos:[],shots:[]};
 for(let t=0;t<7&&!c.state.deaths;t+=dt)c.update(dt);
 assert.equal(c.state.deaths,0,`ditch pair gap${gap}, generation${generation}, ${width}px, ${Math.round(1/dt)}fps`);
 assert.ok(c.state.jumps>=(gap===65?2:1),'crossing uses real hops, including a second takeoff from the landing island');
 assert.ok(c.state.roverX<=c.state.w*.42,'ditch protection preserves the rear lane');
}
console.log('36 ditch-pair regressions: both generations, phone/desktop and 60/30/25fps passed.');

// Bomb runs must not cut away the islands needed for successive real hops.
for(const generation of [0,1])for(const dt of [1/60,1/30,1/25])for(const width of [390,1280])for(const offsets of [[0,45,90,135,180,225],[0,65,130,195],[0,75,150,225],[0,34,68,102,136]]) {
 const c=setup(width,720).check;c.quiet();const r=c.state.rovers[0];r.generation=generation;
 const start=r.x+150;
 for(const offset of offsets)c.crater(start+offset,40);
 const pits=c.state.obstacles.filter(o=>o.kind==='pit').sort((a,b)=>a.x-b.x);
 assert.ok(pits.length>=2,'bomb runs retain multiple real holes');
 for(let i=1;i<pits.length;i++)assert.ok(pits[i].x-pits[i].size/2-pits[i-1].x-pits[i-1].size/2>=40-1e-8,'every separate crater preserves a full landing island');
 assert.ok(pits.every(o=>o.size>=22&&o.size<=40),'no microscopic slots or oversized gaps');
 for(let t=0;t<11&&!c.state.deaths;t+=dt)c.update(dt);
 assert.equal(c.state.deaths,0,`bomb-chain ${offsets}, generation${generation}, ${width}px, ${Math.round(1/dt)}fps`);
 assert.ok(c.state.jumps>=pits.length,'each surviving hole is crossed with a real jump');
}
const mixedDitches=setup().check;mixedDitches.quiet();
const future=mixedDitches.state.w+35+212;
mixedDitches.crater(future-60,40);mixedDitches.spawnGroundPattern(0);
assert.equal(mixedDitches.state.obstacles.filter(o=>o.kind==='pit').length,1,'authored pits cannot consume a bomb crater landing island');
const bombAfterPhrase=setup().check;bombAfterPhrase.quiet();bombAfterPhrase.spawnGroundPattern(0);bombAfterPhrase.crater(bombAfterPhrase.state.w+35+212-60,40);
assert.equal(bombAfterPhrase.state.obstacles.filter(o=>o.kind==='pit').length,1,'bombs also preserve an authored ditch landing island');
const forecast=setup().check;forecast.quiet();
forecast.scene={obstacles:[{kind:'pit',x:300,size:40}],bombs:[{x:365,y:forecast.state.ground-1,vy:32,vx:0}]};
assert.equal(forecast.collision(347,0,.3),null,'driver does not imagine a crater where the landing island blocks excavation');
forecast.scene={bombs:[{x:420,y:forecast.state.ground-1,vy:32,vx:0}]};
assert.ok(forecast.collision(402,0,.3),'driver still anticipates a real future crater on open ground');
const reopenRoute=setup().check;reopenRoute.quiet();
const restored={kind:'pit',x:300,size:40,fill:1},neighborPit={kind:'pit',x:360,size:40};
reopenRoute.scene={obstacles:[restored,neighborPit]};reopenRoute.crater(300,40);
assert.equal(restored.fill,1,'a bomb cannot reopen filled ground when that would remove the only landing island');
assert.equal(neighborPit.size,40,'existing holes never shrink or move to make a route');
console.log('48 bomb-chain regressions: preserved landing islands, real successive hops, mixed authored/crater placement and safe reopening passed at60/30/25fps.');

// Wreckage uses actual buggy parts, travels in every direction, and stays put
// in terrain coordinates after friction brings it to rest.
for (const dt of [1/60,1/30,1/25]) {
  const c=setup().check;c.isolate();c.quiet();
  const r=c.state.rovers[0];r.x=c.state.w*.8;r.jump=30;
  c.explode(r,{kind:'rock'});
  const parts=[...c.state.wreck];
  assert.equal(parts.filter(p=>p.kind==='wheel').length,3,'three recognizable wheels detach');
  for(const kind of ['chassis','cockpit','cannon','mast','axle','cargo']) assert.ok(parts.some(p=>p.kind===kind),`${kind} detaches`);
  assert.ok(parts.some(p=>p.vx>20) && parts.some(p=>p.vx< -20),'parts fly left and right on screen');
  assert.ok(parts.some(p=>p.vy>20) && parts.some(p=>p.vy< -20),'parts fly up and down');
  for(let t=0;t<4;t+=dt)c.stepWreck(dt);
  const resting=c.state.wreck.filter(p=>p.settled);
  assert.ok(resting.length>=3,'wreckage lands and remains visible');
  assert.ok(c.state.wreck.every(p=>p.settled),'all visible parts eventually settle');
  const anchors=resting.map(p=>({p,worldX:p.x+c.state.scroll,y:p.y,angle:p.angle}));
  for(let t=0;t<.3;t+=dt)c.stepWreck(dt,true);
  for(const {p,worldX,y,angle} of anchors) {
    assert.ok(Math.abs(p.x+c.state.scroll-worldX)<1e-8,'resting piece is anchored to the moving terrain');
    assert.equal(p.y,y,'resting piece does not sink or bounce');
    assert.equal(p.angle,angle,'resting piece stops spinning');
    assert.equal(p.vx,0);assert.equal(p.vy,0);assert.equal(p.spin,0);
  }
}
const craterDebris=setup().check;craterDebris.isolate();craterDebris.quiet();
const r=craterDebris.state.rovers[0];
r.x=craterDebris.state.w*.8;r.jump=20;craterDebris.explode(r,{kind:'pit'});
// Place one real wheel into a crater with no lateral motion.
const wheel=craterDebris.state.wreck.find(p=>p.kind==='wheel');
craterDebris.state.wreck.splice(0,craterDebris.state.wreck.length,wheel);
wheel.x=r.x;wheel.y=craterDebris.state.ground-25;wheel.vx=0;wheel.vy=0;wheel.spin=0;wheel.angle=0;
craterDebris.scene={obstacles:[{x:r.x,kind:'pit',size:38}]};
for(let i=0;i<180;i++)craterDebris.stepWreck(1/60);
assert.ok(wheel.settled && wheel.y>craterDebris.state.ground,'wheel settles inside the hole');
const oldY=wheel.y;craterDebris.scene={obstacles:[{x:wheel.x,kind:'pit',size:60}]};
craterDebris.stepWreck(1/60);
assert.equal(wheel.settled,false,'new deeper damage releases resting wreckage');
for(let i=0;i<120;i++)craterDebris.stepWreck(1/60);
assert.ok(wheel.settled && wheel.y>oldY,'wheel comes to rest on the new crater floor');
console.log('Recognizable debris, full-direction blast, bouncing/settling at 60/30/25fps, terrain anchoring and crater floors passed.');

// One physical box is the shared source of three distinct unfolding modules.
for(const [width,height]of [[1280,720],[390,844]])for(const dt of [1/60,1/30,1/25])for(const position of [.19,.28,.42])for(const lift of [0,42]) {
 const c=setup(width,height).check;c.quiet();const r=c.state.rovers[0];r.x=c.state.w*position;r.jump=lift;
 c.explode(r,{kind:'rock'});
 const boxes=c.state.cycle.parts.filter(p=>p.kind==='cargo');
 assert.equal(boxes.length,1,'only the visible rear box detaches');assert.equal(c.state.cycle.parts.length,11);
 for(let i=0;i<600&&c.state.phase!=='growing';i++)c.update(dt);
 assert.equal(c.state.phase,'growing');const buildings=c.state.cycle.buildings;assert.equal(buildings.length,3);
 for(const b of buildings){assert.equal(b.source,boxes[0]);assert.equal(b.x,boxes[0].x+b.offset);assert.ok(Math.abs(c.buildingX(b,0)-boxes[0].x)<1e-8,'every module starts at the same landed box');assert.equal(b.color,r.color);}
 const ordered=[...buildings].sort((a,b)=>a.x-b.x);
 for(let i=1;i<ordered.length;i++)assert.ok(ordered[i].x-ordered[i-1].x>(ordered[i].width+ordered[i-1].width)/2,'deployed modules have clear gaps');
 assert.equal(buildings.filter(b=>b.spawn).length,1,'one cluster has one replacement garage');
 assert.ok(buildings.filter(b=>!b.spawn).every(b=>b.x<buildings[0].x),'neighbors stay behind the departure path');
}
console.log('One rear cargo box: three shared-root modules, opening spread, clear footprints, inherited paint and one garage passed across cruise positions, hop heights and60/30/25fps.');

// Death halts all terrain, then actual settled parts become buildings and one
// ordinary building that releases the rover. The next rover must drive out before scrolling resumes.
for (const dt of [1/60,1/30,1/25]) {
  const sim=setup(), c=sim.check;c.quiet();
  const old=c.state.rovers[0];old.x=c.state.w*.45;old.jump=20;
  c.scene={obstacles:[{x:c.state.w-30,kind:'rock',size:12,hp:1}]};
  c.explode(old,{kind:'pit'});
  const frozenScroll=c.state.scroll, obstacle=c.state.obstacles[0], obstacleX=obstacle.x;
  const seen=new Set([c.state.phase]);let emergingStart=null, origin=null;
  let complete=false;
  for(let t=0;t<20;t+=dt){
    const before=c.state.phase;
    c.update(dt);const s=c.state;seen.add(s.phase);
    if(before!=='driving') {
      assert.equal(s.scroll,frozenScroll,'auto-scroll stays stopped throughout rebirth');
      assert.equal(obstacle.x,obstacleX,'terrain stays fixed while parts grow');
    }
    if(s.phase==='growing') {
      assert.ok(s.cycle.parts.every(p=>p.settled),'growth waits for every part to settle');
      assert.equal(s.cycle.buildings.length,3,'one cargo box unfolds three buildings');
      assert.equal(s.cycle.buildings[0].source.kind,'cargo','fort source is the actual carried box');
      assert.ok(s.cycle.parts.filter(p=>!p.building).length>=10,'all other fragments stay as recognizable wreckage');
      s.cycle.buildings.forEach(b=>assert.equal(b.x,b.source.x+b.offset,'each structure unfolds outward from the actual resting box'));
      for(let a=0;a<s.cycle.buildings.length;a++)for(let b=a+1;b<s.cycle.buildings.length;b++)assert.ok(Math.abs(s.cycle.buildings[a].x-s.cycle.buildings[b].x)>(s.cycle.buildings[a].width+s.cycle.buildings[b].width)/2,'deployed buildings leave clear gaps');
      assert.equal(s.cycle.buildings.filter(b=>b.spawn).length,1,'exactly one compact garage releases the rover');
      origin=s.cycle.origin;
      assert.equal(new Set(s.cycle.buildings.map(b=>b.source)).size,1,'all three buildings retain one visible source box');
      s.cycle.buildings.forEach((b,i)=>{
        assert.equal(b.height,[34,40,30][i],'garage plus two different neighboring heights');
        assert.equal(b.width,[44,24,20][i],'three distinct compact building footprints');
        assert.equal(b.door,0,'garage shutter stays closed while buildings grow');
      });
    }
    if(s.phase==='emerging') {
      if(emergingStart===null)emergingStart=s.roverX;
      assert.equal(s.cycle.buildings.every(b=>b.growth===1),true,'all buildings finish growing before the garage opens');
      assert.equal(s.rovers[0].generation,1,'the replacement rover is a new generation');
      if(s.cycle.age<.5){assert.ok(origin.door<1,'garage shutter opens before departure');assert.equal(s.roverX,c.buildingExit(origin)-44,'buggy waits for the shutter');}
      else assert.equal(origin.door,1,'shutter is clear before the buggy rolls out');
      assert.ok(s.roverX>=emergingStart,'rover drives outward through the origin');
    }
    if(before==='emerging' && s.phase==='driving'){
      assert.ok(s.roverX>c.buildingExit(origin)+17,'rover clears the garage before patrol resumes');
      const x=origin.x;c.update(dt);
      assert.ok(c.state.scroll>frozenScroll,'auto-scroll resumes after emergence');
      assert.ok(Math.abs(origin.x-(x-66*dt))<1e-8,'grown buildings stay in the world as driving resumes');
      assert.equal(c.state.rovers.length,1,'there is still exactly one rover');
      complete=true;break;
    }
  }
  assert.ok(complete,'whole rebirth cycle completes');
  assert.deepEqual([...seen],['settling','growing','emerging','driving']);
}
const pausedGrowth=setup();pausedGrowth.check.quiet();
pausedGrowth.check.explode(pausedGrowth.check.state.rovers[0],{kind:'rock'});
for(let i=0;i<600 && pausedGrowth.check.state.phase!=='growing';i++)pausedGrowth.check.update(1/60);
assert.equal(pausedGrowth.check.state.phase,'growing');
pausedGrowth.check.toggle();const age=pausedGrowth.check.state.cycle.age;
pausedGrowth.frame(1000);pausedGrowth.frame(1033);
assert.equal(pausedGrowth.check.state.cycle.age,age,'pause freezes building growth');
console.log('Stopped scrolling, all-part settlement gate, alien growth, compact-garage emergence, resumed patrol and paused growth passed.');

// A growing foreground foundation fills its overlapping hole, while nearby
// uncovered ground damage remains. Collision and terrain use the same depth.
for(const dt of [1/60,1/25]) {
 const c=setup().check;c.quiet();
 const covered={kind:'pit',x:104,size:34},untouched={kind:'pit',x:c.state.w-15,size:22};
 c.scene={obstacles:[covered,untouched],bombs:[],roverX:140};
 c.explode(c.state.rovers[0],{kind:'pit'});
 c.state.cycle.parts.forEach((p,i)=>{
  p.x=p.kind==='cargo'?104:100+i*6;p.angle=0;p.vx=p.vy=p.spin=0;p.settled=true;
  const [width,height]=c.partBounds(p);
  p.y=Math.min(c.terrainY(p.x),c.terrainY(p.x-width*.35),c.terrainY(p.x+width*.35))-height/2;
 });
 const depth=c.terrainY(104)-c.state.ground,neighborDepth=c.terrainY(untouched.x)-c.state.ground;
 assert.ok(depth>10);
 for(let i=0;i<60 && c.state.phase==='settling';i++)c.update(dt);
 assert.equal(c.state.phase,'growing');assert.ok(c.state.obstacles.includes(covered),'hole persists until growth starts');
 for(let t=0;t<.4;t+=dt)c.update(dt);
 assert.ok(covered.fill>0 && covered.fill<1,'hole fills gradually with the growing foundation');
 assert.ok(c.terrainY(104)>c.state.ground && c.terrainY(104)<c.state.ground+depth,'physical floor rises with the visible fill');
 for(let i=0;i<240 && c.state.phase==='growing';i++)c.update(dt);
 assert.equal(c.state.phase,'emerging');
 assert.ok(!c.state.obstacles.includes(covered),'filled hole is removed as a hazard');
 assert.equal(c.terrainY(104),c.state.ground,'filled hole is solid level ground');
 assert.equal(c.collision(104,0),null,'filled hole cannot kill the buggy');
 assert.ok(c.state.cycle.buildings.every(b=>b.base<=c.state.ground),'city foundations rise out of filled holes');
 assert.ok(c.state.obstacles.includes(untouched),'uncovered hole remains');
 assert.equal(c.terrainY(untouched.x)-c.state.ground,neighborDepth,'nearby uncovered depth stays unchanged');
 c.crater(104,30);
 assert.ok(c.terrainY(104)>c.state.ground,'a later bomb can damage the restored ground again');
}
console.log('City-covered holes fill visibly and physically, foundations rise, nearby holes remain, and later bombs can reopen ground.');

// Growing cities blast neighboring hazards once, not only objects directly
// beneath their foundations. Nearby holes fill; distant hazards survive.
const clearance=setup().check;clearance.quiet();
const rockNear={kind:'rock',x:258,size:26,hp:3},turretNear={kind:'turret',x:150,size:18,hp:3};
const pitNear={kind:'pit',x:255,size:20},rockFar={kind:'rock',x:400,size:26,hp:3},pitFar={kind:'pit',x:440,size:20};
clearance.scene={obstacles:[rockNear,turretNear,pitNear,rockFar,pitFar]};
const city={x:200,width:60,growth:.1,base:clearance.state.ground};
clearance.fillCityGround([city]);
assert.ok(!rockNear.dead&&!turretNear.dead&&!pitNear.fill,'settled seed fragments do not blast hazards before growth starts');
city.growth=.8;clearance.fillCityGround([city]);
assert.ok(rockNear.dead&&turretNear.dead,'nearby armored rock and turret explode regardless of hit points');
assert.ok(!clearance.state.obstacles.includes(rockNear)&&!clearance.state.obstacles.includes(turretNear),'exploded hazards leave collision geometry');
assert.ok(pitNear.cityBlast&&pitNear.fill>0,'a neighboring hole is blasted and starts filling');
const sparkCount=clearance.state.sparks.length;
assert.equal(sparkCount,72,'each of the three hazards emits a visible explosion');
clearance.fillCityGround([city]);
assert.equal(clearance.state.sparks.length,sparkCount,'one city growth encounter produces only one blast per hazard');
city.growth=1;clearance.fillCityGround([city]);
assert.ok(!clearance.state.obstacles.includes(pitNear),'blasted neighboring hole finishes as solid ground');
assert.equal(clearance.terrainY(pitNear.x),clearance.state.ground);
assert.ok(clearance.state.obstacles.includes(rockFar)&&clearance.state.obstacles.includes(pitFar),'distant hazards are preserved');
assert.equal(rockFar.hp,3);assert.ok(!pitFar.fill&&!pitFar.cityBlast);
console.log('City growth blasts neighboring turrets, rocks and holes once, clears collisions, and preserves distant hazards.');
// A moving rover breaks only the foreground buildings its body touches.
for(const dt of [1/60,1/30,1/25]) {
  const c=setup().check;c.quiet();
  const r=c.state.rovers[0];
  r.x=70;r.vx=0;r.shotClock=1e6;
  const source={kind:'cargo',x:200,y:c.state.ground-4.5,angle:0,color:'#ed4c95',settled:true,vx:0,vy:0,spin:0};
  const b={x:200,base:c.state.ground,width:54,height:44,growth:1,color:source.color,source,fort:true};source.building=b;
  const far={...b,x:430,source:{...source,x:430}};
  c.scene={grownBuildings:[b,far],wreck:[source]};
  for(let i=0;i<180&&!b.dead;i++)c.update(dt);
  assert.ok(b.dead,'the patrol smashes a city on real travel at each frame rate');
  assert.ok(!c.state.grownBuildings.includes(b)&&c.state.grownBuildings.includes(far),'only the reached building disappears');
  assert.ok(!c.state.wreck.includes(source),'founding box is consumed with the destroyed building');
  const rubble=c.state.wreck.filter(p=>p.kind==='wall'||p.kind==='window');
  assert.equal(rubble.length,18);assert.ok(rubble.every(p=>p.color===b.color&&!p.building),'rubble inherits facade paint without new founders');
  assert.ok(rubble.some(p=>p.vx<0)&&rubble.some(p=>p.vx>0)&&rubble.some(p=>p.vy<0),'masonry blasts in multiple directions');
  assert.equal(c.state.phase,'driving');assert.equal(c.state.deaths,0,'demolition does not kill the rover or stop the camera');
  const sparks=c.state.sparks.length;c.updateCityContacts();assert.equal(c.state.sparks.length,sparks,'one explosion per building');
  for(let i=0;i<400;i++)c.stepWreck(dt);
  assert.ok(rubble.every(p=>p.settled),'building rubble bounces then rests');
  c.draw();
}
{
const passage=setup().check;passage.quiet();
const pr=passage.state.rovers[0],pg=passage.state.ground;
const makeCity=x=>({x,base:pg,width:44,height:34,growth:1,color:'#ed4c95',source:{kind:'cargo',angle:0}});
const home=makeCity(100),neighbor=makeCity(225);home.spawn=true;home.deck=14;
passage.scene={grownBuildings:[home,neighbor]};pr.homeBuilding=home;pr.x=100;pr.prevX=100;pr.prevY=pg-10;
passage.updateCityContacts();assert.ok(!home.dead,'new rover can emerge through its own garage');
pr.x=160;pr.prevX=130;passage.updateCityContacts();assert.ok(!home.dead,'outgoing swept segment does not smash home on the clearance frame');assert.ok(!pr.homeBuilding,'garage immunity expires after the rover clears the exit');
pr.prevX=160;pr.x=70;passage.updateCityContacts();assert.ok(home.dead,'returning rover smashes its former garage with swept contact');
pr.x=225;pr.prevX=225;pr.jump=100;pr.prevY=pg-110;passage.updateCityContacts();assert.ok(!neighbor.dead,'jump above a building misses it');
pr.jump=0;pr.prevY=pg-10;passage.updateCityContacts();assert.ok(neighbor.dead,'body contact destroys the building');
const unfolding=makeCity(225);unfolding.growth=.8;passage.scene={grownBuildings:[unfolding]};passage.updateCityContacts();assert.ok(!unfolding.dead,'unfinished fort is protected during deployment');
}
console.log('Foreground city demolition: patrol travel and returning swept contact, one blast, matching settled rubble, garage exit and jump clearance passed at60/30/25fps.');

// One common founding box persists until the last building is demolished.
const sharedRoot=setup().check;sharedRoot.quiet();sharedRoot.explode(sharedRoot.state.rovers[0],{kind:'rock'});
for(let i=0;i<1200&&sharedRoot.state.phase!=='driving';i++)sharedRoot.update(1/60);
assert.equal(sharedRoot.state.phase,'driving');
const modules=[...sharedRoot.state.grownBuildings].sort((a,b)=>a.x-b.x),seed=modules[0].source;
assert.equal(modules.length,3);assert.ok(modules.every(b=>b.source===seed));
const demolitionRover=sharedRoot.state.rovers[0];delete demolitionRover.homeBuilding;
for(let i=0;i<modules.length;i++) {
 const b=modules[i];demolitionRover.x=b.x-b.width/2-22+.1;demolitionRover.prevX=demolitionRover.x;
 demolitionRover.jump=0;demolitionRover.prevY=sharedRoot.state.ground-10;
 sharedRoot.updateCityContacts();
 assert.equal(sharedRoot.state.grownBuildings.length,modules.length-i-1,'modules demolish individually as the patrol reaches them');
 assert.equal(sharedRoot.state.wreck.includes(seed),i<modules.length-1,'the common box survives until the final module is destroyed');
}
console.log('Shared city root: one source box survives individual building demolition and disappears with the last module.');

// Replacements must not step off their garage deck into an uncleared ditch.
const apron=setup(390,844).check;apron.quiet();
const departurePit={kind:'pit',x:188,size:26},distantPit={kind:'pit',x:240,size:26};
apron.scene={obstacles:[departurePit,distantPit]};
apron.fillCityGround([{x:100,width:44,growth:1,base:apron.state.ground,spawn:true,source:{kind:'chassis',angle:0}}]);
assert.ok(!apron.state.obstacles.includes(departurePit),'growing garage clears the short departure apron');
assert.ok(apron.state.obstacles.includes(distantPit),'garage apron does not clear distant holes');


// Every generation uses one body hue with matching darker tires and inherited wreckage colors.
const colored=setup().check;colored.quiet();
const paintLuminance = hex => {
  const linear=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return linear[0]*.2126+linear[1]*.7152+linear[2]*.0722;
};
const paintContrast = (a,b) => (Math.max(paintLuminance(a),paintLuminance(b))+.05)/(Math.min(paintLuminance(a),paintLuminance(b))+.05);
let lastColor=null;
for(let generation=0;generation<32;generation++) {
  const r=colored.makeRover(0,generation);
  assert.ok(['#ff792e','#ed4c95','#b271e5','#ed5949'].includes(r.color),'every buggy generation contrasts with the blue/cyan/green landscape');
  assert.ok(paintLuminance(r.color)>.18,'buggy paint stays vivid instead of muddy');
  const rgb=[1,3,5].map(i=>parseInt(r.color.slice(i,i+2),16));assert.ok(Math.max(...rgb)>=220,'every generation keeps bright illustrated paint');
  assert.equal(new Set(r.tireColors).size,1,'all tires share one darker shade');
  assert.notEqual(r.color,r.tireColors[0],'tires are darker than the body');
  for(const i of [1,3,5])assert.ok(Math.abs(parseInt(r.tireColors[0].slice(i,i+2),16)-parseInt(r.color.slice(i,i+2),16)*.55)<=.5,'tire RGB channels preserve the body hue at lower brightness');
  assert.notEqual(r.color,lastColor,'successive rover generations change body color');lastColor=r.color;
}
const original=colored.state.rovers[0];original.x=colored.state.w*.45;original.jump=20;
colored.explode(original,{kind:'rock'});
const wheelParts=colored.state.cycle.parts.filter(p=>p.kind==='wheel');
wheelParts.forEach((part,i)=>{
 assert.equal(part.color,original.tireColors[i],'detached wheel retains its darker matching tire paint');
 assert.equal(part.palette.K,part.color,'actual rubber sprite uses inherited tire paint');
});
colored.state.cycle.parts.filter(p=>p.kind!=='wheel').forEach(p=>assert.equal(p.color,original.color,'body wreckage retains rover paint'));
for(let i=0;i<1200 && colored.state.phase!=='emerging';i++)colored.update(1/60);
assert.equal(colored.state.phase,'emerging');
const lineage=colored.state.grownBuildings.map(b=>({b,color:b.color}));
lineage.forEach(({b,color})=>assert.equal(color,b.source.color,'building facade inherits the source part color'));
for(let i=0;i<600 && colored.state.phase!=='driving';i++)colored.update(1/60);
assert.equal(colored.state.phase,'driving');
assert.notEqual(colored.state.rovers[0].color,original.color,'new rover emerges in new paint');
lineage.forEach(({b,color})=>assert.equal(b.color,color,'old buildings keep their inherited color after the next generation appears'));

// UFO variants really differ in flight, armor and ordnance, and shots consume
// their armor one hit at a time rather than merely changing sprite color.
for(const type of ['scout','bomber','dart','carrier','triad']) {
 const c=setup().check;c.quiet();
 c.spawnSaucer({type,x:c.state.w*.65,direction:-1,slot:0});
 const u=c.state.ufos[0],hp=u.hp;u.drop=1e6;
 for(let i=0;i<hp;i++) {
  c.scene={shots:[{x:u.x,y:c.ufoY(u),vx:0,vy:0,up:true}]};c.update(.001);
  assert.equal(c.state.ufos.includes(u),i<hp-1,`${type} needs its full armor hit count`);
 }
}
// Three-sphere ships bypass the ordinary drop gap, retaining the shared bomb cap.
const dropRuns={};
for(const type of ['bomber','triad']) {
 const c=setup().check;c.quiet();c.scene={obstacles:[],bombs:[],ufos:[],shots:[]};
 c.spawnSaucer({type,x:c.state.w*.85,direction:-1});c.state.ufos[0].vx=0;
 const seen=new Set(),drops=[];
 for(let i=0;i<6*60;i++) {
  c.update(1/60);assert.ok(c.state.bombs.length<=3,'rapid drops retain the shared three-bomb cap');
  for(const b of c.state.bombs)if(!seen.has(b)){seen.add(b);drops.push(c.state.time);assert.equal(b.vx,0,'new variant bombs fall vertically');if(type==='triad')assert.ok(b.vy>=50,'triad bombs descend faster');}
 }
 dropRuns[type]=drops;
}
assert.equal(dropRuns.triad.length,4,'three-sphere ship uses its larger bomb payload');
assert.ok(dropRuns.bomber.length>=2);
for(let i=1;i<dropRuns.triad.length;i++)assert.ok(dropRuns.triad[i]-dropRuns.triad[i-1]<1.15,'rapid cadence actually bypasses the ordinary shared cooldown');
assert.ok(dropRuns.bomber[1]-dropRuns.bomber[0]>3,'ordinary ships retain their slower cadence');
assert.ok(setup().check.UFO_TYPES.triad.hp>setup().check.UFO_TYPES.carrier.hp,'three-sphere ship has heavier armor than a carrier');
console.log('Three-sphere UFO: four-hit armor, rapid vertical drops, larger payload and shared bomb cap passed.');
const formation=setup().check;formation.quiet();formation.beginWave();
assert.equal(formation.state.waveQueue.length,3,'bomber wave schedules a formation');
formation.updateWaves(.01);assert.equal(formation.state.ufos.length,1,'first wave member enters');
formation.updateWaves(.2);assert.equal(formation.state.ufos.length,1,'formation arrivals are staggered');
formation.updateWaves(.25);assert.equal(formation.state.ufos.length,2,'next member follows');
formation.updateWaves(.4);assert.equal(formation.state.ufos.length,3,'whole formation enters');
const wave=formation.state.waveNumber;
formation.updateWaves(20);assert.equal(formation.state.waveNumber,wave,'next wave waits for survivors to leave');
formation.scene={ufos:[]};formation.updateWaves(12);
assert.equal(formation.state.waveNumber,wave+1,'quiet gap ends with a new wave');
const delays=formation.state.waveQueue.map(u=>u.delay);
formation.explode(formation.state.rovers[0],{kind:'rock'});formation.updateWaves(10);
assert.deepEqual(formation.state.waveQueue.map(u=>u.delay),delays,'wave arrivals pause through the rebirth sequence');
console.log('Body hues, darker matching tires, wreck/building color inheritance, five UFO armor types, staggered waves, quiet gaps and rebirth-safe arrivals passed.');

// Real ground emplacements aim in both directions, fire, take damage and stop
// fighting while the death/building/origin sequence is being played out.
const guns=setup().check;guns.quiet();
guns.scene={roverX:100,roverVX:0};
const gun=guns.spawnTurret(300);
assert.ok(gun && gun.hp===3,'armored turret spawns on flat ground');
guns.updateTurrets(.7);
assert.equal(guns.state.turretShots.length,1,'turret fires from its aimed barrel');
assert.ok(guns.state.turretShots[0].vx<0 && gun.flash>0,'left-facing shot has visible recoil/flash');
guns.scene={roverX:420,roverVX:0};
for(let i=0;i<14;i++)guns.updateTurrets(.4);
assert.ok(gun.aim>-.1,'barrel turns when the rover passes to the right');
assert.ok(guns.state.turretShots.some(s=>s.vx>0),'turret can fire right');
guns.scene={jump:45};guns.updateTurrets(.3);
assert.ok(gun.aim<-.1,'barrel elevates to track an airborne rover');
const clock=gun.fireClock, shots=guns.state.turretShots.length;
guns.explode(guns.state.rovers[0],{kind:'rock'});guns.updateTurrets(3);
assert.equal(gun.fireClock,clock,'turret firing pauses during rebirth');
assert.equal(guns.state.turretShots.length,shots,'no new turret fire during rebirth');

const armored=setup().check;armored.quiet();const emplacement=armored.spawnTurret(300);
for(let i=0;i<3;i++) {
 armored.scene={shots:[{x:emplacement.x,y:armored.state.ground-12,vx:0,vy:0,up:false}]};
 armored.update(.001);
 assert.equal(armored.state.obstacles.includes(emplacement),i<2,'three actual bullet hits destroy the turret');
}
const interception=setup().check;interception.quiet();
interception.scene={turretShots:[{kind:'turret-shot',x:300,y:interception.state.ground-9,vx:0,vy:0}],shots:[{x:300,y:interception.state.ground-9,vx:0,vy:0,up:false}]};
interception.update(.001);
assert.equal(interception.state.turretShots.length,0,'buggy bullets intercept turret rounds');
const impact=setup().check;impact.quiet();
impact.scene={turretShots:[{kind:'turret-shot',x:impact.buggyX(),y:impact.state.ground-10,vx:0,vy:0}]};
impact.update(1/60);
assert.equal(impact.state.deaths,1,'turret projectile contact is fatal');
assert.equal(impact.state.phase,'settling','turret hit triggers the full rebirth sequence');
const ground=setup().check;ground.quiet();
ground.scene={obstacles:[{x:300,kind:'pit',size:38}]};
assert.equal(ground.spawnTurret(300),null,'turrets cannot spawn inside holes');
ground.scene={obstacles:[]};const blasted=ground.spawnTurret(300);ground.crater(300,32);
assert.equal(blasted.dead,true,'a bomb crater can destroy an emplacement');
// A turret needs its entire 20-unit base, not just its center, on solid ground.
for(const side of [-1,1])for(const size of [22,32,40])for(const offset of [0,size/2+5,size/2+9.9,size/2+10.1]) {
 const c=setup().check;c.quiet();const t=c.spawnTurret(300);
 c.crater(300+side*offset,size);
 const lostGround=offset<size/2+10;
 assert.equal(!!t.dead,lostGround,'either edge of the turret base can be undermined');
 assert.equal(c.state.obstacles.includes(t),!lostGround,'unsupported turret disappears immediately');
 assert.equal(t.hp,lostGround?0:3,'lost footing destroys all armor; supported neighbors remain intact');
 if(lostGround){const sparks=c.state.sparks.length;c.updateTurrets(1);assert.equal(c.state.turretShots.length,0,'destroyed turret cannot fire');assert.equal(c.state.sparks.length,sparks,'support destruction explodes only once');}
}
for(const fill of [0,.9,1]) {
 const c=setup().check;c.quiet();c.scene={obstacles:[{kind:'pit',x:300,size:40,fill}]};
 assert.equal(c.spawnTurret(300),null,'turrets are not placed on live crater objects, even partially filled ones');
}
const mergeSupport=setup().check;mergeSupport.quiet();const mergedTurret=mergeSupport.spawnTurret(323);
mergeSupport.scene={obstacles:[mergedTurret,{kind:'pit',x:300,size:12}]};mergeSupport.updateTurrets(0);
assert.ok(!mergedTurret.dead,'small nearby hole leaves the whole base supported');
mergeSupport.crater(292,40);
assert.ok(mergedTurret.dead&&!mergeSupport.state.obstacles.includes(mergedTurret),'enlarged existing crater destroys undermined base outside the new impact radius');
const reopened=setup().check;reopened.quiet();const reopenedTurret=reopened.spawnTurret(323);
reopened.scene={obstacles:[reopenedTurret,{kind:'pit',x:300,size:40,fill:1}]};reopened.updateTurrets(0);
assert.ok(!reopenedTurret.dead,'fully restored ground supports existing emplacements');
reopened.crater(292,12);
assert.ok(reopenedTurret.dead,'reopening a filled crater destroys the newly unsupported turret');
const authored=setup().check;authored.quiet();const authoredTurret=authored.spawnTurret(authored.state.w+35+212);
authored.spawnGroundPattern(0);
assert.ok(authoredTurret.dead&&!authored.state.obstacles.includes(authoredTurret),'authored pit cannot be added underneath a floating turret');
const resizedGround=setup(),rc=resizedGround.check;rc.quiet();const resizedTurret=rc.spawnTurret(300);
rc.crater(323,24);assert.ok(!resizedTurret.dead,'near-miss crater preserves full support');
resizedGround.env.innerWidth=390;rc.resize();
assert.ok(resizedTurret.dead,'viewport changes cannot leave a base hanging over a pit');
console.log('Full turret footing: direct/edge/near-miss bombs, merged and reopened holes, authored pits, resize and one-time explosions passed.');

// Keep turret silhouettes clear whether the rock or turret is created first.
for(const side of [-1,1])for(const [size,chip,offset]of [[200,false,140],[8,true,25],[14,false,20]]) {
 const c=setup().check;c.quiet();c.scene={obstacles:[{kind:'rock',x:300+side*offset,size,chip,hp:3}]};
 assert.equal(c.spawnTurret(300),null,'turret placement respects the full drawn rock silhouette');
 c.scene={obstacles:[{kind:'rock',x:300+side*220,size,chip,hp:3}]};
 assert.ok(c.spawnTurret(300),'well-separated rocks do not prevent turrets');
}
console.log('Turret placement clearance passed for large rocks, chips and both sides.');
console.log('Turret placement, tracking, aimed shots, three-hit armor, interception, physical impact, crater destruction and rebirth ceasefire passed.');
for(const width of [390,1280]) for(const dt of [1/60,1/25]) {
 const c=setup(width,720).check;c.quiet();c.state.rovers[0].generation=1;const x=c.state.w*.3;
 c.scene={roverX:x,roverVX:30};const turret=c.spawnTurret(x+160);turret.fireClock=1e6;
 for(let t=0;t<6;t+=dt)c.update(dt);
 assert.equal(c.state.deaths,0,'autopilot clears an emplacement at desktop and phone frame rates');
}
console.log('Turret obstacle clearance at 60/25fps on desktop and phone passed.');

// The fixed cannons share one trigger and three airborne burst slots.
const idle=setup().check;idle.quiet();idle.scene={obstacles:[],bombs:[],ufos:[],turretShots:[]};
idle.state.rovers[0].shotClock=0;
for(let i=0;i<120;i++)idle.update(1/60);
assert.equal(idle.state.shots.length,0,'no blind firing into empty sky or terrain');
const paired=setup().check;paired.quiet();const pr=paired.state.rovers[0];pr.shotClock=0;
paired.scene={obstacles:[{x:paired.state.w*.7,kind:'rock',size:26,hp:99}]};
for(let i=0;i<3;i++) {
 paired.fireWeapons(pr,.3);
 const burst=paired.state.shots.slice(-2);
 assert.equal(burst.length,2,'one trigger creates two shots');
 assert.equal(burst[0].burstId,burst[1].burstId,'both cannons share the burst');
 assert.deepEqual(Array.from(burst,s=>[s.vx,s.vy]),[[320,0],[0,-320]],'forward and up axes are fixed');
}
assert.equal(paired.activeBurstCount(),3);
paired.fireWeapons(pr,.3);assert.equal(paired.state.shots.length,6,'fourth airborne burst is blocked');
const first=paired.state.shots[0].burstId;
paired.scene={shots:paired.state.shots.filter((s,i)=>i!==0)};
paired.fireWeapons(pr,.3);
assert.equal(paired.state.shots.length,5,'losing one round does not free its paired burst slot');
paired.scene={shots:paired.state.shots.filter(s=>s.burstId!==first)};
paired.fireWeapons(pr,.3);
assert.equal(paired.state.shots.length,6,'a slot opens only after both rounds in its burst are gone');
assert.equal(paired.activeBurstCount(),3);
assert.ok(!('guns' in pr),'buggy has no independent swiveling gun state');

const fixedHit=setup().check;fixedHit.quiet();fixedHit.scene={obstacles:[],roverX:100};
fixedHit.spawnSaucer({type:'scout',x:115,direction:-1,slot:0});
const crossing=fixedHit.state.ufos[0];crossing.y=fixedHit.state.ground-100;crossing.drop=1e6;
fixedHit.state.rovers[0].shotClock=0;
for(let i=0;i<180 && fixedHit.state.ufos.includes(crossing);i++)fixedHit.update(1/60);
assert.ok(!fixedHit.state.ufos.includes(crossing),'a UFO crossing the upward lane is physically hit');

// A fast projectile crossing a whole target in one frame must still hit.
const swept=setup().check;swept.quiet();
const tiny={x:250,kind:'rock',size:11,hp:1};
swept.scene={obstacles:[tiny],shots:[{x:235,y:swept.state.ground-6,vx:900,vy:0,up:false}]};
swept.update(.04);
assert.ok(!swept.state.obstacles.includes(tiny),'swept collision catches a target crossed between frames');
console.log('Fixed up/forward paired shots, shared trigger, three airborne burst slots, partial-pair retention, real UFO hit and swept collisions passed.');

// Depth ships hover and occasionally drop tiny decorative bombs in their own plane.
for(const [width,height] of [[1280,720],[390,844],[844,390]]) for(const dt of [1/60,1/25]) {
 const sim=setup(width,height),c=sim.check,foreground=c.state.ufos.slice(),depthDrops=new Set(),positions=new WeakMap();
 for(let t=0;t<60;t+=dt) {
  c.updateDepthLayers(dt,66*dt);
  for(const layer of c.state.depthLayers) {
   assert.ok(layer.ufos.length<=2,'atmospheric scenery stays bounded');
   for(const key of ['shots','debris','sparks','fired','kills','cities','cityClock','sprouts'])assert.ok(!(key in layer),'depth planes have no combat damage or growing cities');
   for(const b of layer.bombs){depthDrops.add(b);if(positions.has(b))assert.equal(b.x,positions.get(b),'atmospheric bombs fall vertically');positions.set(b,b.x);}
   assert.ok(layer.bombs.length<=2 && layer.impacts.length<=3,'decorative drops and impacts stay bounded');
   for(const u of layer.ufos)assert.ok(Number.isFinite(u.x)&&Number.isFinite(u.y),'hovering positions stay finite');
  }
 }
 for(const layer of c.state.depthLayers) {
  sim.colors.clear();c.drawDepthLayer(layer);
  const allowed=new Set([layer.body,layer.shade,layer.light,'#000000']);
  for(const color of sim.colors)assert.ok(allowed.has(color),`${layer.name} scenery retains its palette`);
 }
 assert.ok(depthDrops.size>0,'background UFOs occasionally drop bombs');
 assert.deepEqual(c.state.ufos,foreground,'atmosphere does not touch foreground UFOs');
 assert.equal(sim.env.Math.random(),setup(width,height).env.Math.random(),'atmosphere does not consume foreground randomness');
 if(dt===1/60)console.log(`${width} × ${height}: hovering layers, rare decorative drops, no damage or city growth, and palette isolation passed.`);
}
const ambient=setup().check;ambient.quiet();ambient.scene={obstacles:[],bombs:[],shots:[]};
for(const layer of ambient.state.depthLayers) {
 const u=layer.ufos[0],x=u.x,y=u.y;
 ambient.scene={shots:[{x:u.x,y:u.y,vx:0,vy:0,life:2.4}]};ambient.update(.02);
 assert.ok(layer.ufos.includes(u)&&!u.dead,'a foreground shot overlapping a background UFO cannot hit it');
 for(let i=0;i<120;i++)ambient.updateDepthLayers(1/60,0);
 assert.ok(Math.abs(u.x-x)<10&&Math.abs(u.y-y)<4,'atmospheric ships hover gently when camera is still');
 assert.ok(Math.abs(u.x-x)>.05||Math.abs(u.y-y)>.05,'hovering has visible movement');
}
const parallax=setup().check;
for(const layer of parallax.state.depthLayers) {
 layer.clock=1e6;
 const u=layer.ufos[0],x=u.homeX;
 parallax.updateDepthLayers(.02,1.32);
 assert.ok(Math.abs(u.homeX-(x-1.32*layer.parallax-.02*2*layer.scale))<1e-8,'atmospheric ship anchor follows its layer camera and slow drift');
 const held=u.homeX;parallax.updateDepthLayers(.02,0);
 assert.ok(Math.abs(u.homeX-(held-.02*2*layer.scale))<1e-8,'stopped camera leaves only slow atmospheric drift');
}
const dimensions=setup(),before=dimensions.check.state.depthLayers.map(layer=>({base:dimensions.check.depthBase(layer),x:layer.ufos[0].x,y:layer.ufos[0].y}));
dimensions.env.innerWidth=390;dimensions.env.innerHeight=844;dimensions.check.resize();
dimensions.check.state.depthLayers.forEach((layer,i)=>{
 assert.ok(Math.abs(layer.ufos[0].x-before[i].x*390/480)<1e-8,'resize preserves horizontal depth placement');
 assert.ok(Math.abs(layer.ufos[0].y-(before[i].y+dimensions.check.depthBase(layer)-before[i].base))<1e-8,'resize anchors aerial depth actors to their own landscape');
});
console.log('Layer-specific parallax, stopped-camera anchoring, resize and foreground random-stream isolation passed.');

// Forward travel stays regular; screen drift is a slow correction to the camera.
for(const width of [390,1280]) {
 const c=setup(width,720).check;c.quiet();c.scene={obstacles:[],bombs:[],shots:[],ufos:[],turretShots:[]};
 let previous=c.state.roverVX,min=Infinity,max=-Infinity,forward=false,backward=false;
 for(let i=0;i<36*60;i++) {
  c.update(1/60);const vx=c.state.roverVX;
  assert.ok(Math.abs(vx-previous)<=54/60+1e-8,'cruise has bounded smooth acceleration');previous=vx;
  min=Math.min(min,66+vx);max=Math.max(max,66+vx);forward ||= vx>.5;backward ||= vx<-.5;
 }
 assert.ok(min>=56 && max<=78,'clear-road progress stays near its steady 66px/s rate');
 assert.ok(forward&&backward,'gentle screen drift still travels both ways');
 const r=c.state.rovers[0],ports=c.gunMuzzles(r);
 assert.ok(ports[0].x>r.x && ports[1].y<c.state.ground-r.jump-21,'fixed cannon ports face forward and up');
}
console.log('Steady forward cruise, gentle bidirectional drift, bounded acceleration and fixed cannon geometry passed.');
