(() => {
  'use strict';
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d', {alpha:false});
  if (!ctx) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const ink = '#171d21';
  const colors = ['#e7785d','#ecb56d','#c7d58b','#74c4a8','#78a8be','#ac92b8','#df9fab'];
  const foliage = ['#bc7967','#c6aa79','#a1b48a','#719e90','#7398a5','#9c8da6','#b39199'];
  // Cache the transitions so a collector can roll smoothly through the palette.
  const wheel = colors.flatMap((color,i) => {
    const next=colors[(i+1)%colors.length];
    return Array.from({length:32},(_,j)=>{
      const channels=[1,3,5].map(k=>{
        const a=parseInt(color.slice(k,k+2),16), b=parseInt(next.slice(k,k+2),16);
        return Math.round(a+(b-a)*j/32);
      });
      return 'rgb('+channels.join(',')+')';
    });
  });
  const wrapColor = i => (i % colors.length + colors.length) % colors.length;
  let viewScale;
  const tau = Math.PI * 2;
  const random = (a,b) => a + (b-a)*Math.random();
  const choose = n => Math.floor(Math.random()*n);
  const clamp = n => Math.max(0,Math.min(1,n));
  let w, h, ratio, time = 0;
  let beds = [], grazers = [], waves = [], seedlings = [];
  let paused = motion.matches, last = null, frame = 0;
  // Each path shares a root at (0,0). The cuts through the heads show the field below.
  const shapes = [
    // Comb fern
    new Path2D('M-1 0 Q1 -11 6 -27 L7 -27 Q4 -17 2 -9 Q8 -17 14 -16 Q10 -9 2 -7 L1 -4 Q6 -9 11 -8 Q8 -3 1 -2 L0 0Z M3 -12 Q-4 -14 -5 -22 Q1 -20 4 -14Z M5 -19 Q0 -22 0 -28 Q5 -26 6 -22Z M6 -21 Q10 -28 14 -27 Q12 -22 6 -19Z'),
    // Scalloped fan with narrow cuts radiating into the crown
    new Path2D('M-1 0 L-1 -11 Q-12 -14 -14 -23 Q-15 -27 -11 -27 Q-12 -32 -7 -30 Q-6 -36 -2 -31 Q1 -37 4 -31 Q9 -35 9 -29 Q16 -31 14 -25 Q17 -24 14 -21 Q9 -14 1 -11 L1 0Z M-2 -15 L-9 -25 L-3 -18Z M0 -17 L-3 -29 L-1 -19Z M1 -16 L5 -28 L3 -18Z M3 -15 L11 -24 L5 -16Z'),
    // Split seed disk
    new Path2D('M-1 0 Q2 -9 0 -18 L1 -18 Q4 -10 1 0Z M1 -16 C-8 -15 -11 -23 -7 -29 C-2 -35 7 -31 9 -25 C11 -19 7 -15 1 -16Z M-4 -23 C-4 -27 0 -29 3 -27 C0 -27 -3 -25 -2 -22Z'),
    // Ladder of paired leaflets
    new Path2D('M0 0 L-2 -8 Q-10 -8 -11 -16 Q-4 -16 -2 -10 L-3 -16 Q-11 -17 -11 -25 Q-5 -24 -3 -19 L-4 -24 Q-10 -28 -7 -34 Q-2 -31 -3 -25 L-2 -21 Q0 -29 5 -28 Q7 -20 -2 -17 L-1 -12 Q2 -20 8 -19 Q7 -11 0 -9 L1 -4 Q4 -11 10 -10 Q8 -4 1 -2 L1 0Z'),
    // Twin pennants
    new Path2D('M-1 0 L-1 -15 L-9 -18 L-12 -27 Q-1 -28 1 -18 L2 -12 Q5 -23 14 -24 L13 -16 L2 -9 L1 0Z')
  ];
  // At field scale, small plants read as grains, commas, clefts and tiny fans.
  const marks = [
    new Path2D('M-4 1 Q-9 -10 4 -21 Q10 -9 -4 1Z'),
    new Path2D('M0 0 Q-9 -2 -12 -12 Q-5 -15 0 -8 Q4 -17 10 -15 Q10 -5 0 0Z'),
    new Path2D('M-4 -1 C-9 -3 -8 -12 -2 -16 C4 -21 10 -15 8 -9 C5 -3 0 -7 -1 -2Z'),
    new Path2D('M-3 0 L-6 -7 L0 -22 L5 -16Z'),
    new Path2D('M0 0 Q-9 -4 -8 -17 L-2 -12 L3 -23 Q7 -10 0 0Z')
  ];
  let soil;
  const binSize = 128;
  let bins, columns, rows;
  function indexPlants() {
    columns = Math.max(1, Math.ceil(w/binSize));
    rows = Math.max(1, Math.ceil(h/binSize));
    bins = Array.from({length: columns*rows}, () => []);
    for (const p of beds) {
      if (p.x >= 0 && p.x < w && p.y >= 0 && p.y < h) {
        bins[Math.floor(p.y/binSize)*columns + Math.floor(p.x/binSize)].push(p);
      }
    }
  }

  function nearby(x,y,r,visit) {
    const right=Math.min(columns-1,Math.floor((x+r)/binSize));
    const bottom=Math.min(rows-1,Math.floor((y+r)/binSize));
    for (let row=Math.max(0,Math.floor((y-r)/binSize));row<=bottom;row++) {
      for (let col=Math.max(0,Math.floor((x-r)/binSize));col<=right;col++) {
        for (const p of bins[row*columns+col]) visit(p);
      }
    }
  }
  function makeSoil() {
    indexPlants();
    soil=new Path2D();
    for (const p of beds) {
      if (Number.isFinite(p.expires)) continue;
      const x=p.x+4,y=p.y+2;
      soil.moveTo(x,y);soil.lineTo(x+2.8,y-1);soil.lineTo(x+1.4,y+.7);soil.closePath();
    }
  }
  function field() {
    beds = [];
    const spacing = Math.max(62, Math.sqrt(w*h/570));
    const phase = random(0,tau);
    for (let y=-spacing/2; y<h+spacing; y+=spacing) {
      for (let x=-spacing/2; x<w+spacing; x+=spacing) {
        const cx=x+random(-.45,.45)*spacing, cy=y+random(-.45,.45)*spacing;
        const river=Math.sin(cx/300+1.5*Math.sin(cy/380+phase))+.48*Math.sin(cy/161-cx/420);
        const heading=.85*Math.sin(cx/380+cy/540+phase)+.62*Math.cos(cy/190+phase);
        const cos=Math.cos(heading), sin=Math.sin(heading);
        const hue=wrapColor(Math.floor(2.65+2.1*river+.65*Math.sin(cx/220-cy/310)));
        const family=(Math.floor(2+1.8*Math.cos(cx/265-cy/310))+choose(2))%shapes.length;
        const count=2+choose(4)+(river>.15?2:0);
        const size=random(.56,1.1)*(1+.18*river), bend=random(-.33,.33);
        for (let j=0;j<count;j++) {
          const u=(j+random(.05,.95))/count-.5;
          const along=u*spacing*1.12, across=(u*u*bend*3+random(-.13,.13))*spacing;
          const px=cx+along*cos-across*sin, py=cy+along*sin+across*cos;
          if (px<0 || py<0 || px>=w || py>=h) continue;
          const color=Math.random()<.82?hue:wrapColor(hue+1);
          const form=Math.random()<.78?family:(family+1)%shapes.length;
          const taper=1.12-.65*Math.abs(u);
          beds.push({x:px,y:py,color,form,size:size*taper*random(.69,1.13),
            lean:heading+u*bend+random(-.18,.18),phase:random(-.35,.35),
            born:Math.random()<(river<-.85?.52:.09) ? Infinity : -3,eaten:-Infinity,cutAngle:0,expires:Infinity});
        }
      }
    }
    // Short-lived seedlings fill the wet margins. Reuse their slots when they
    // die back so an unattended field can keep cycling at a fixed memory cost.
    seedlings=Array.from({length:Math.max(72,grazersCount()*15)},()=>({
      x:-1,y:-1,born:Infinity,eaten:-Infinity,expires:-Infinity,cutAngle:0
    }));
    beds.push(...seedlings);
    makeSoil();
    waves = [];
    grazers=[];
    const count=grazersCount();
    for (let i=0;i<count;i++) {
      const g=grazer(i);
      // Disperse the opening population, including the already mature grazers.
      let best=-1;
      for (let k=0;k<6;k++) {
        const x=random(w*.06,w*.94), y=random(h*.06,h*.94);
        const gap=grazers.reduce((d,other)=>Math.min(d,Math.hypot(other.x-x,other.y-y)),Infinity);
        if (gap>best) {best=gap; g.x=x; g.y=y;}
      }
      grazers.push(g);
    }
  }

  function grazersCount() { return Math.max(7,Math.min(29,Math.round(w*h/212000))); }

  function grazer(i) {
    const limit = 118+choose(32);
    const meals=Math.floor(limit*(i+.25)/grazersCount());
    const base=choose(colors.length), steps=6+choose(3);
    const stride=[1,-1,2,-2][choose(4)];
    const angle=random(0,tau);
    return {x:0, y:0, angle, bearing:angle, pace:0, flex:0, intakeSide:0,
      limit, meals, mass:meals, pigments:[], mouthfuls:[], rethink:0,
      base, steps, stride, hue:wrapColor(base+stride*steps), target:null, pulse:0, charge:0,
      speed:random(42,61), phase:random(0,tau), bulk:random(86,108), lobes:2+choose(3), stretch:random(.91,1.22), rest:0, bite:0, trail:[]};
  }

  function acquire(g) {
    const look = 72 + bodyRadius(g)*1.45;
    const wander=g.angle+.44*Math.sin(time*.33+g.phase);
    // Reflect the look-ahead point before the grazer reaches the edge of the bed.
    const inset=Math.min(look*.64,w*.13,h*.13);
    function reflect(v,extent) {
      if (v<inset) return Math.min(extent-inset,2*inset-v);
      if (v>extent-inset) return Math.max(inset,2*(extent-inset)-v);
      return v;
    }
    const aheadX=reflect(g.x+look*Math.cos(wander),w);
    const aheadY=reflect(g.y+look*Math.sin(wander),h);
    let best = Infinity;
    g.target = null;
    function consider(p) {
      if (p.expires<=time || time-p.born<1 || p.x<5 || p.x>w-5 || p.y<5 || p.y>h-5) return;
      const score=(p.x-aheadX)**2+(p.y-aheadY)**2;
      if (score<best) { best=score; g.target=p; }
    }
    nearby(aheadX,aheadY,look,consider);
    if (!g.target) beds.forEach(consider);
    g.rethink = random(.65,1.05);
  }

  function takeBite(g) {
    const radius=bodyRadius(g), cos=Math.cos(g.bearing), sin=Math.sin(g.bearing);
    const reach=radius+13, width=radius*.76+10;
    nearby(g.x,g.y,reach+width,p=>{
      if (p.expires<=time || time-p.born<.75 || g.meals+g.mouthfuls.length>=g.limit) return;
      const dx=p.x-g.x, dy=p.y-g.y;
      const forward=dx*cos+dy*sin, side=dy*cos-dx*sin;
      if (((forward-radius*.50)/(reach*.92))**2+(side/width)**2>1) return;
      // Lift the actual plant out of its bed; it remains visible until swallowed.
      g.mouthfuls.push({p,color:p.color,age:0,span:random(.74,1.09),
        lean:plantLean(p,1),side:Math.max(-1,Math.min(1,side/width))});
      p.cutAngle=g.bearing;
      p.eaten=time;
      p.born=Number.isFinite(p.expires) ? Infinity : time+random(26,36);
    });
    g.bite=random(.10,.16);
  }

  const smooth = t => { t=clamp(t); return t*t*(3-2*t); };
  const mix = (a,b,t) => a+(b-a)*t;

  function sow(x,y,hue,lean,delay) {
    if (x<0 || y<0 || x>=w || y>=h) return;
    const p=seedlings.find(slot=>slot.expires<=time && time-slot.eaten>=24);
    if (!p) return;
    if (p.x>=0 && p.y>=0 && p.x<w && p.y<h) {
      const previous=bins[Math.floor(p.y/binSize)*columns+Math.floor(p.x/binSize)];
      const i=previous.indexOf(p);
      if (i!==-1) previous.splice(i,1);
    }
    Object.assign(p,{x,y,color:hue,form:choose(shapes.length),size:random(.50,.76),
      lean,phase:random(-.45,.45),born:time+delay,eaten:-Infinity,expires:time+random(40,62)});
    bins[Math.floor(y/binSize)*columns+Math.floor(x/binSize)].push(p);
  }

  function burst(g) {
    const radius=bodyRadius(g), angle=bodyAngle(g,time);
    const left=-.67+.085*Math.sin(g.phase), right=.4+.13*Math.cos(g.phase);
    const spans=[[-1,left],[left,right],[right,1]];
    const pools=spans.map(([low,high],i)=>{
      const middle=(low+high)/2;
      // A wet edge clings to one side of the coat as the rest draws in.
      const cant=.16*Math.sin(g.phase+i*2.1);
      return {low, high, middle, cant, bias:.23*Math.cos(g.phase+i*1.8), x:middle*1.84, y:(i===1?-.28:.36)*Math.sin(g.phase+i*1.47)+.12*i,
        rx:Math.sqrt(high-low)*random(.41,.53), ry:Math.sqrt(high-low)*random(.44,.59)};
    });
    const wave={x:g.x,y:g.y,angle,radius,age:0,pools,hue:g.hue,
      // The narrower end releases first. Let the far neck stay attached for a beat.
      leadingLeft:left+1<=1-right,left,right,
      skin:{...g},released:time,seeds:[],index:0,sx:1,sy:1};
    const cos=Math.cos(angle),sin=Math.sin(angle);
    for (const pool of pools) {
      const direction=random(0,tau), count=pool.high-pool.low>.6?4:2;
      for (let i=0;i<count;i++) {
        const a=direction+tau*i/count;
        const u=(pool.x+.64*pool.rx*Math.cos(a))*g.stretch;
        const v=(pool.y+.64*pool.ry*Math.sin(a))/g.stretch;
        sow(g.x+radius*(cos*u-sin*v),g.y+radius*(sin*u+cos*v),
          g.hue,angle+.38*Math.sin(a),1.53+i*.11);
      }
    }
    nearby(g.x,g.y,radius*2.5,p=>{
      if (Number.isFinite(p.expires)) return;
      const dx=(p.x-g.x)/radius,dy=(p.y-g.y)/radius;
      const u=(dx*cos+dy*sin)/g.stretch, v=(dy*cos-dx*sin)*g.stretch;
      for (const pool of pools) {
        const distance=Math.hypot((u-pool.x)/pool.rx,(v-pool.y)/pool.ry);
        if (distance>1.08) continue;
        wave.seeds.push({p,at:1.45+.65*distance});
        break;
      }
    });
    wave.seeds.sort((a,b)=>a.at-b.at);
    waves.push(wave);
    g.pace=0;g.flex=0;g.intakeSide=0;
    g.rest=2.7; g.meals=0; g.mass=0; g.pigments=[]; g.base=g.hue; g.charge=0;
    g.target=null; g.rethink=0; g.pulse=0;
    g.steps=6+choose(3);
    g.hue=wrapColor(g.base+g.stride*g.steps);
  }

  // Keep a bounded memory of where each grazer has genuinely fed. The trail
  // outlives the body and the cut-stem animation, so the field records the
  // slow work of grazing without accumulating unbounded geometry.
  function recordTrail(g) {
    if (g.meals+g.mouthfuls.length<=0) return;
    const n=g.trail.length;
    if (n>=2 && Math.hypot(g.x-g.trail[n-2],g.y-g.trail[n-1])<10) return;
    g.trail.push(g.x,g.y);
    if (g.trail.length>480) g.trail.splice(0,2);
  }

  function drawTrails() {
    ctx.save();
    ctx.strokeStyle='#53605b';
    ctx.globalAlpha=.48;
    ctx.lineCap='round';
    ctx.lineJoin='round';
    for (const g of grazers) {
      if (g.trail.length<4) continue;
      ctx.lineWidth=Math.max(4,Math.min(20,bodyRadius(g)*.18));
      ctx.beginPath();
      ctx.moveTo(g.trail[0],g.trail[1]);
      for (let i=2;i<g.trail.length;i+=2) ctx.lineTo(g.trail[i],g.trail[i+1]);
      ctx.stroke();
    }
    ctx.restore();
  }

  function update(dt) {
    time+=dt;
    for (const g of grazers) {
      if (g.rest>0) { g.rest=Math.max(0,g.rest-dt); continue; }
      for (let i=g.mouthfuls.length-1;i>=0;i--) {
        const meal=g.mouthfuls[i];
        meal.age+=dt;
        if (meal.age<meal.span) continue;
        g.mouthfuls.splice(i,1);
        const coat=Math.floor(g.meals*g.steps/g.limit);
        if (g.pigments[coat]===undefined) g.pigments[coat]=meal.color;
        g.meals++;
      }
      // Digest continuously. A mouthful from a dense clump takes longer to absorb.
      const gain=(g.meals-g.mass)*(-Math.expm1(-dt*.74));
      g.mass+=Math.min(gain,dt*g.limit/58);
      const fullness=g.mass/g.limit;
      g.pulse+=(Math.min(1,g.mouthfuls.length*.5)-g.pulse)*(-Math.expm1(-dt*4));
      const side=g.mouthfuls.reduce((sum,meal)=>sum+meal.side,0)/Math.max(1,g.mouthfuls.length);
      g.intakeSide+=(side-g.intakeSide)*(-Math.expm1(-dt*3));
      if (g.meals>=g.limit) {
        g.pace*=Math.exp(-dt*1.7);
        g.x+=g.pace*dt*Math.cos(g.bearing);
        g.y+=g.pace*dt*Math.sin(g.bearing);
        if (fullness>.998) g.charge+=dt;
        if (g.charge>1.55) burst(g);
        continue;
      }
      g.rethink-=dt;
      if (g.rethink<=0 || (g.target && (g.target.born>time || g.target.expires<=time))) acquire(g);
      if (!g.target) continue;
      const dx=g.target.x-g.x, dy=g.target.y-g.y;
      const heading=Math.atan2(dy,dx);
      const turn=Math.atan2(Math.sin(heading-g.angle),Math.cos(heading-g.angle));
      g.angle+=turn*(-Math.expm1(-dt*2.5));
      const drift=Math.atan2(Math.sin(g.angle-g.bearing),Math.cos(g.angle-g.bearing));
      g.bearing+=drift*(-Math.expm1(-dt*2));
      g.flex+=(Math.sin(drift)-g.flex)*(-Math.expm1(-dt*1.6));
      const digesting=(g.meals+g.mouthfuls.length-g.mass)/g.limit;
      const desired=g.speed*(1-.42*Math.abs(turn)/Math.PI)/(1+5*digesting);
      g.pace+=(desired-g.pace)*(-Math.expm1(-dt*1.8));
      const step=Math.min(Math.hypot(dx,dy),g.pace*dt);
      g.x+=step*Math.cos(g.angle); g.y+=step*Math.sin(g.angle);
      recordTrail(g);
      g.bite-=dt;
      if (g.bite<=0) takeBite(g);
    }
    // Soft contact keeps adjacent adults readable while they graze the same bed.
    const clearances=grazers.map(g=>bodyRadius(g)*Math.max(g.stretch,1/g.stretch)*.98);
    for (let i=0;i<grazers.length;i++) {
      const a=grazers[i];
      for (let j=i+1;j<grazers.length;j++) {
        const b=grazers[j], dx=b.x-a.x, dy=b.y-a.y;
        const clearance=clearances[i]+clearances[j];
        if (Math.abs(dx)>=clearance || Math.abs(dy)>=clearance) continue;
        const distance=Math.hypot(dx,dy);
        if (distance<=0 || distance>=clearance) continue;
        const push=(clearance-distance)*Math.min(.5,dt*3)/distance;
        a.x-=dx*push; a.y-=dy*push;
        b.x+=dx*push; b.y+=dy*push;
      }
      a.x=Math.max(2,Math.min(w-2,a.x));
      a.y=Math.max(2,Math.min(h-2,a.y));
    }
    for (const wave of waves) {
      wave.age+=dt;
      while (wave.index<wave.seeds.length && wave.seeds[wave.index].at<=wave.age) {
        const p=wave.seeds[wave.index++].p;
        // Freshly stripped roots keep their bare recovery interval, even under a spill.
        p.color=wave.hue;
        if (time-p.eaten>=24) p.born=time;
      }
    }
    waves=waves.filter(wave=>wave.age<3.25);
  }

  function bodyRadius(g) {
    return 3.2 + g.bulk * (g.mass/g.limit)**1.22;
  }

  function bodyAngle(g,at) {
    return g.bearing+.075*Math.sin(at*.47+g.phase);
  }

  // Sample the two banks of a layer at the same longitudinal coordinates. At
  // release each interval inherits an unbroken cross-section of every coat.
  const samples=Array.from({length:23},(_,i)=>(1-Math.cos(Math.PI*i/22))/2);
  const halfWidths=samples.map(t=>2*Math.sqrt(t*(1-t)));
  const stations=32, bankWidths=new Float64Array(stations+1), spineHeights=new Float64Array(stations+1);
  function prepareBanks(g,pose) {
    const left=-.67+.085*Math.sin(g.phase),right=.4+.13*Math.cos(g.phase);
    for (let i=0;i<=stations;i++) {
      const u=2*i/stations-1;
      const waist=Math.exp(-36*(u-left)**2)+.82*Math.exp(-36*(u-right)**2);
      bankWidths[i]=(1+.19*Math.sin(u*g.lobes+pose.roll)+.10*Math.cos(5.2*u+g.phase)
        +pose.mouth*Math.exp(-16*(u-.69)**2))*(1-.25*pose.strain*waist);
      spineHeights[i]=.15*Math.sin(2.8*u+pose.roll*.7)+.12*u*u*Math.sin(g.phase)
        +.32*g.flex*(u*u-.25)+.13*pose.mouth*g.intakeSide*(u+1);
    }
  }
  const fullSpan=[{low:-1,high:1}];
  const bankX=new Float64Array(samples.length);
  const lowerBank=new Float64Array(samples.length);

  function layer(g,pose,portion,fill,wave) {
    const depth=1-portion;
    const offset=.18*depth;
    const bend=depth*.21*Math.sin(g.phase+depth);
    ctx.beginPath();
    for (const section of wave ? wave.pools : fullSpan) {
      const low=Math.max(section.low,offset-portion);
      const high=Math.min(section.high,offset+portion);
      if (high<=low) continue;
      for (let i=0;i<samples.length;i++) {
        const u=mix(low,high,samples[i]);
        const cross=wave?Math.sqrt(Math.max(0,portion*portion-(u-offset)**2)):portion*halfWidths[i];
        const station=clamp((u+1)/2)*stations;
        const j=Math.min(stations-1,Math.floor(station)), t=station-j;
        const belly=mix(bankWidths[j],bankWidths[j+1],t);
        const spine=mix(spineHeights[j],spineHeights[j+1],t);
        let mid=spine+bend+.10*cross*(u*pose.tilt+pose.slant);
        let half=cross*belly, x=u;
        if (wave) {
          const local=(u-section.middle)/((section.high-section.low)/2);
          const arc=Math.sqrt(Math.max(0,1-local*local));
          // Pinch to zero along two lines of material before the lobes move apart.
          const share=portion>=.999999 ? 1 : Math.min(1,cross/Math.sqrt(Math.max(.000001,1-u*u)));
          const along=smooth((u-wave.left)/(wave.right-wave.left));
          const delay=.42*(wave.leadingLeft?along:1-along);
          const pinch=smooth((wave.age-delay)/.94);
          const drift=smooth((wave.age-.94-delay)/.82);
          const joinedX=1.23*u;
          const dropX=section.x+section.rx*(local*pose.settle+section.bias*(1-pose.settle));
          x=mix(u,joinedX,pinch)+drift*(dropX-joinedX);
          const edgeLean=section.cant*local+.12*section.bias*(1-local*local);
          mid=mix(mid,.075*u,pinch)+drift*(section.y-.075*u+edgeLean*pose.settle);
          half=mix(half,section.ry*arc*(1+section.bias*local)*share*pose.settle,pinch);
        }
        bankX[i]=x; lowerBank[i]=mid+half;
        if (i===0) ctx.moveTo(x,mid-half);
        else ctx.lineTo(x,mid-half);
      }
      for (let i=samples.length-1;i>=0;i--) ctx.lineTo(bankX[i],lowerBank[i]);
      ctx.closePath();
    }
    ctx.fillStyle=fill;
    ctx.fill();
  }

  function eater(g,at=time,wave=null) {
    if (g.rest>.51) return;
    const progress=clamp(g.mass/g.limit);
    const phase=g.steps*progress;
    const rim=g.charge>0 ? colors[g.hue] : wheel[Math.floor(wrapColor(g.base+g.stride*phase)*32)%wheel.length];
    const clock=at*.72+g.phase;
    const measured=bodyRadius(g);
    const r=measured*(1+.012*g.pulse+.012*Math.sin(clock*1.5))*clamp(1-g.rest/.52);
    const pose={roll:.8*Math.sin(clock*.65)+g.phase,mouth:g.pulse*.18,
      strain:.25*smooth((progress-.93)/.07)+.75*smooth(g.charge/1.55),
      tilt:Math.cos(g.phase),slant:.6*Math.sin(g.phase),
      settle:wave?1-.97*smooth((wave.age-2.03)/1.22):1};
    ctx.save();
    ctx.translate(wave?wave.x:g.x,wave?wave.y:g.y);
    if (wave) ctx.scale(wave.sx,wave.sy);
    ctx.rotate(wave?wave.angle:bodyAngle(g,at));
    ctx.scale(r*g.stretch,r/g.stretch);
    const opacity=wave?1-smooth((wave.age-2.67)/.58):1;
    ctx.globalAlpha=opacity;
    prepareBanks(g,pose);
    layer(g,pose,1,rim,wave);
    const colorHold=wave?1-smooth((wave.age-.45)/1.27):1;
    ctx.globalAlpha=opacity*colorHold;
    if (colorHold>0) {
      for (let coat=Math.ceil(phase)-1;coat>=0;coat--) {
        const portion=(3.2+g.bulk*(coat/g.steps)**1.22)/measured;
        const hasVein=coat%3===1 && g.pigments[coat]!==undefined;
        if (hasVein) layer(g,pose,portion,colors[g.pigments[coat]],wave);
        layer(g,pose,portion*(hasVein?.965:1),colors[wrapColor(g.base+g.stride*coat)],wave);
      }
    }
    ctx.restore();
  }

  function liquid(wave) {
    eater(wave.skin,wave.released+Math.min(.22,wave.age*.22),wave);
  }

  function swallow(g,meal) {
    const t=clamp(meal.age/meal.span);
    const radius=bodyRadius(g), angle=bodyAngle(g,time);
    const cos=Math.cos(angle), sin=Math.sin(angle);
    const drawIn=smooth((t-.18)/.82);
    const along=radius*mix(.95,.29,drawIn)*g.stretch;
    const side=radius*meal.side*mix(.64,.18,drawIn);
    const lipX=g.x+along*cos-side*sin, lipY=g.y+along*sin+side*cos;
    const pull=smooth(t/.70);
    const x=mix(meal.p.x,lipX,pull), y=mix(meal.p.y,lipY,pull);
    const tilt=angle+Math.PI/2-meal.lean;
    const shortest=Math.atan2(Math.sin(tilt),Math.cos(tilt));
    const lean=meal.lean+shortest*smooth(t/.76);
    const size=meal.p.size*(1-smooth((t-.48)/.52));
    if (size<=0) return;
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(lean);
    ctx.scale(size*(1-.52*drawIn),size*(1+.24*Math.sin(t*Math.PI)));
    const path=meal.p.size*viewScale*30<11 ? marks[meal.p.form] : shapes[meal.p.form];
    ctx.fillStyle=foliage[meal.color];ctx.fill(path,'evenodd');
    if (drawIn>0) {
      ctx.globalAlpha=drawIn;
      ctx.fillStyle=colors[meal.color];ctx.fill(path,'evenodd');
    }
    ctx.restore();
  }

  function plantLean(p,growth) {
    return p.lean+(1-growth)*.7*Math.sin(p.phase*4)+.095*Math.sin(time*1.12+p.phase+p.x/150+p.y/235);
  }

  function render() {
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.fillStyle=ink;ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#2d3333';ctx.fill(soil);
    for (const p of beds) {
      if (time>=p.expires) continue;
      const age=time-p.born;
      if (age<=0) {
        if (Number.isFinite(p.eaten) && time-p.eaten<26) {
          const cut=time-p.eaten;
          ctx.setTransform(ratio,0,0,ratio,p.x*ratio,p.y*ratio);
          ctx.rotate(p.cutAngle);
          ctx.globalAlpha=(1-smooth((cut-12)/14))*.59;
          ctx.fillStyle=foliage[p.color];
          ctx.beginPath();ctx.moveTo(-3.1,0);ctx.quadraticCurveTo(0,-1.8,3.8,-.6);
          ctx.quadraticCurveTo(.4,1.3,-3.1,0);ctx.fill();
          ctx.globalAlpha=1;
        }
        continue;
      }
      const growth=clamp(age/2.2);
      const rise=1-(1-growth)**3+.12*Math.sin(Math.PI*growth);
      const size=p.size*rise*clamp((p.expires-time)/2.8);
      const angle=plantLean(p,growth);
      const c=Math.cos(angle)*ratio*size,s=Math.sin(angle)*ratio*size;
      ctx.setTransform(c,s,-s,c,p.x*ratio,p.y*ratio);
      const silhouette = p.size * viewScale * 30 < 11 ? marks[p.form] : shapes[p.form];
      ctx.fillStyle=foliage[p.color];ctx.fill(silhouette,'evenodd');
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    drawTrails();
    for (const wave of waves) liquid(wave);
    for (const g of grazers) {
      eater(g);
      for (const meal of g.mouthfuls) swallow(g,meal);
    }
  }

  function resize() {
    const oldW=w,oldH=h;
    const scale=Math.max(.83,innerWidth/1600,innerHeight/1000)*.46;
    viewScale=scale;
    w=Math.max(1,innerWidth/scale);h=Math.max(1,innerHeight/scale);
    ratio=Math.min(Math.min(2,devicePixelRatio||1)*scale,Math.sqrt(3200000/(w*h)));
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    if (!oldW) {
      field();
      for (let i=0;i<60;i++) update(.08);
    }
    else {
      for (const wave of waves) {wave.sx*=w/oldW;wave.sy*=h/oldH;}
      for (const item of [...beds,...grazers,...waves]) {
        item.x*=w/oldW;item.y*=h/oldH;
      }
      makeSoil();
    }
    render();
  }
  function tick(now) {
    const dt=last===null?0:Math.min(.055,(now-last)/1000);
    last=now;update(dt);render();frame=requestAnimationFrame(tick);
  }
  function playback() {
    cancelAnimationFrame(frame);last=null;
    if (!paused&&!document.hidden) frame=requestAnimationFrame(tick);
  }
  function toggle() { paused=!paused;playback(); }
  canvas.addEventListener('click',toggle);
  document.addEventListener('keydown',e=>{
    if (e.code==='Space'&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey) {
      e.preventDefault();toggle();
    }
  });
  document.addEventListener('visibilitychange',playback);
  motion.addEventListener('change',()=>{paused=motion.matches;playback();});
  window.addEventListener('resize',resize);
  resize();playback();
})();
