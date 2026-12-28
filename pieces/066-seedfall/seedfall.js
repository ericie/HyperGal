(() => {
  'use strict';
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d', {alpha:false});
  if (!ctx) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const ink = '#181721';
  const colors = ['#fc825f','#ffbe61','#e1e989','#70c9ac','#80a8df','#c695db','#f197b7'];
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
  let beds = [], grazers = [], waves = [];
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
      const x=p.x+4,y=p.y+2;
      soil.moveTo(x,y);soil.lineTo(x+2.8,y-1);soil.lineTo(x+1.4,y+.7);soil.closePath();
    }
  }
  function field() {
    beds = [];
    const gap = Math.max(27, Math.sqrt(w*h/2480));
    const phase = random(0,tau);
    for (let y=0; y<h+gap; y+=gap) {
      for (let x=0; x<w+gap; x+=gap) {
        const px=x+random(-.48,.48)*gap, py=y+random(-.48,.48)*gap;
        const band=Math.sin(px/160+1.9*Math.sin(py/245+phase))+.60*Math.cos(py/98-px/182);
        const family=Math.floor((1+Math.sin(px/257+py/179+phase))*2.99);
        const color=(family+(Math.random()<.23?1:0))%colors.length;
        const form=(Math.floor((1+Math.sin(py/121-px/230))*2.4)+choose(2))%shapes.length;
        beds.push({x:px,y:py,color,form,size:random(.46,.99)*(1+.22*band),
          lean:random(-.42,.42)+.38*Math.sin(px/154+py/220), phase:random(-.7,.7),
          born:Math.random()<(band<-.80?.68:.12) ? Infinity : -3,eaten:-Infinity});
      }
    }
    makeSoil();
    waves = [];
    grazers = Array.from({length:grazersCount()},(_,i)=>grazer(i));
  }

  function grazersCount() { return Math.max(7,Math.min(29,Math.round(w*h/186000))); }

  function grazer(i) {
    const limit = 118+choose(32);
    const meals=Math.floor(limit*(i+.25)/grazersCount());
    const base=choose(colors.length), steps=7+choose(4);
    const stride=[1,-1,2,-2][choose(4)];
    const angle=random(0,tau);
    return {x:random(w*.08,w*.92), y:random(h*.12,h*.88), angle, bearing:angle,
      limit, meals, mass:meals, pigments:[], mouthfuls:[], rethink:0,
      base, steps, stride, hue:wrapColor(base+stride*steps), target:null, pulse:0, charge:0,
      speed:random(42,61), phase:random(0,tau), bulk:random(86,108), lobes:2+choose(3), stretch:random(.91,1.22), rest:0, bite:0};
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
      if (time-p.born<1 || p.x<5 || p.x>w-5 || p.y<5 || p.y>h-5) return;
      const score=(p.x-aheadX)**2+(p.y-aheadY)**2;
      if (score<best) { best=score; g.target=p; }
    }
    nearby(aheadX,aheadY,look,consider);
    if (!g.target) beds.forEach(consider);
    g.rethink = random(.65,1.05);
  }

  function takeBite(g) {
    const radius=bodyRadius(g), cos=Math.cos(g.bearing), sin=Math.sin(g.bearing);
    const reach=radius+12, width=radius*.70+10;
    nearby(g.x,g.y,reach+width,p=>{
      if (time-p.born<.75 || g.meals+g.mouthfuls.length>=g.limit) return;
      const dx=p.x-g.x, dy=p.y-g.y;
      const forward=dx*cos+dy*sin, side=dy*cos-dx*sin;
      if (((forward-radius*.32)/(reach*.88))**2+(side/width)**2>1) return;
      // Lift the actual plant out of its bed; it remains visible until swallowed.
      g.mouthfuls.push({p,color:p.color,age:0,span:random(.52,.85),side:side/width});
      p.eaten=time;
      p.born=time+random(26,36);
    });
    g.bite=random(.10,.16);
  }

  function burst(g) {
    const radius=bodyRadius(g), drops=[], seeds=[];
    // The rim gives way in a few heavy lobes, each joined to the body by a neck.
    const lobes=3+choose(3), rotation=g.bearing+random(-.5,.5);
    for (let i=0;i<lobes;i++) {
      const angle=rotation+tau*(i+random(-.24,.24))/lobes;
      drops.push({angle, reach:i===0 ? 1.68 : random(.90,1.48), size:i===0 ? .49 : random(.19,.40),
        bend:random(-.22,.22), phase:random(0,tau)});
    }
    nearby(g.x,g.y,radius*2.3,p=>{
      const dx=(p.x-g.x)/radius, dy=(p.y-g.y)/radius;
      let wet=Math.hypot(dx,dy)<.85;
      for (const drop of drops) {
        const along=dx*Math.cos(drop.angle)+dy*Math.sin(drop.angle);
        const across=dy*Math.cos(drop.angle)-dx*Math.sin(drop.angle);
        if (Math.hypot(along-Math.max(0,Math.min(drop.reach,along)),across)<drop.size) wet=true;
      }
      if (wet) seeds.push({p,at:.50+.46*Math.hypot(dx,dy)});
    });
    seeds.sort((a,b)=>a.at-b.at);
    waves.push({x:g.x,y:g.y,hue:g.hue,radius,age:0,seeds,index:0,drops,
      bearing:g.bearing,skin:{...g},released:time});
    g.rest=1.9;
    g.meals=0; g.mass=0; g.pigments=[]; g.base=g.hue; g.charge=0;
    g.target=null; g.rethink=0; g.pulse=0;
    g.steps=7+choose(4);
    g.hue=wrapColor(g.base+g.stride*g.steps);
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
        g.pigments[Math.floor(g.meals*g.steps/g.limit)]=meal.color;
        g.meals++;
      }
      // Digest continuously. A mouthful from a dense clump takes longer to absorb.
      const gain=(g.meals-g.mass)*(-Math.expm1(-dt*.74));
      g.mass+=Math.min(gain,dt*g.limit/58);
      const fullness=g.mass/g.limit;
      g.pulse+=(Math.min(1,g.mouthfuls.length*.5)-g.pulse)*(-Math.expm1(-dt*4));
      if (g.meals>=g.limit) {
        if (fullness>.998) g.charge+=dt;
        if (g.charge>1.55) burst(g);
        continue;
      }
      g.rethink-=dt;
      if (g.rethink<=0 || (g.target && g.target.born>time)) acquire(g);
      if (!g.target) continue;
      const dx=g.target.x-g.x, dy=g.target.y-g.y;
      const heading=Math.atan2(dy,dx);
      const turn=Math.atan2(Math.sin(heading-g.angle),Math.cos(heading-g.angle));
      g.angle+=turn*(-Math.expm1(-dt*2.5));
      const drift=Math.atan2(Math.sin(g.angle-g.bearing),Math.cos(g.angle-g.bearing));
      g.bearing+=drift*(-Math.expm1(-dt*2));
      const digesting=(g.meals+g.mouthfuls.length-g.mass)/g.limit;
      const step=Math.min(Math.hypot(dx,dy),g.speed*dt/(1+5*digesting));
      g.x+=step*Math.cos(g.angle); g.y+=step*Math.sin(g.angle);
      g.bite-=dt;
      if (g.bite<=0) takeBite(g);
    }
    // Soft contact keeps adjacent adults readable while they graze the same bed.
    const clearances=grazers.map(g=>bodyRadius(g)*.92);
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
    waves=waves.filter(wave=>wave.age<2.45);
  }

  function liquid(wave) {
    const {age,radius,x,y}=wave;
    const flow=1-Math.exp(-age*2.6);
    const core=radius*Math.max(0,1-age/1.8)**.66;
    ctx.save(); ctx.translate(x,y);
    ctx.fillStyle=colors[wave.hue];
    ctx.globalAlpha=clamp(age/.24)*(1-clamp((age-1.45)/1.0));
    for (const drop of wave.drops) {
      const angle=drop.angle+drop.bend*flow;
      const distance=radius*(.51+(drop.reach-.51)*flow);
      const r=radius*drop.size*(.68+.32*flow)*(1-.72*clamp((age-1.25)/1.2));
      ctx.save(); ctx.rotate(angle);
      const neck=1-clamp((age-.25)/(.65+drop.size));
      if (neck>0) {
        const base=core*.37, lip=core*.51*neck, throat=r*.89*neck;
        ctx.beginPath(); ctx.moveTo(base,-lip);
        ctx.bezierCurveTo(core,-lip,distance-r*1.4,-throat,distance,-r*.82*neck);
        ctx.lineTo(distance,r*.82*neck);
        ctx.bezierCurveTo(distance-r*1.4,throat,core,lip,base,lip);
        ctx.closePath(); ctx.fill();
      }
      ctx.beginPath();
      ctx.ellipse(distance,0,r*(1.14+.12*Math.sin(age*5+drop.phase)),r*.90,drop.bend,0,tau);
      ctx.fill(); ctx.restore();
    }
    if (core>0) {
      ctx.rotate(wave.bearing);
      ctx.beginPath();ctx.ellipse(0,0,core,core*(.92+.07*flow),0,0,tau);ctx.fill();
    }
    ctx.restore();
    if (age<.66) {
      // Advect the mature coats into the spill instead of swapping silhouettes.
      const melt=clamp(age/.66);
      ctx.save();
      ctx.translate(x,y);ctx.rotate(wave.bearing);
      ctx.scale(1+.15*melt,1-.24*melt);
      ctx.rotate(-wave.bearing);ctx.translate(-wave.skin.x,-wave.skin.y);
      ctx.globalAlpha=1-melt*melt*(3-2*melt);
      eater(wave.skin,wave.released+age*.25);
      ctx.restore();
    }
  }

  function bodyRadius(g) {
    return 3.2 + g.bulk * (g.mass/g.limit)**1.22;
  }

  // The outer membrane leans into a bite. Inner layers retain a quieter outline.
  const contourSamples = Array.from({length:16}, (_,i)=>{
    const angle=i*tau/16;
    return {cos:Math.cos(angle),sin:Math.sin(angle),angle};
  });

  function profile(g,clock) {
    return contourSamples.map(({cos,sin,angle})=>{
      const wave=g.lobes*angle+g.phase+clock*.58;
      const broad=.14*Math.sin(2*angle-g.phase)+.065*Math.cos(3*angle+clock);
      const outside=1+broad+.19*Math.cos(wave)+.08*Math.sin(5*angle-clock)
        +.20*g.pulse*Math.max(0,cos)**4;
      const core=1+broad+.14*Math.cos(wave+1.1);
      return {x:cos*g.stretch,y:sin/g.stretch,outside,core};
    });
  }

  function membrane(points,radius,depth) {
    const last=points[points.length-1];
    const lastRadius=radius*(last.outside+(last.core-last.outside)*depth);
    let x=lastRadius*last.x, y=lastRadius*last.y;
    ctx.beginPath();
    for (let i=0; i<=points.length; i++) {
      const p=points[i%points.length];
      const r=radius*(p.outside+(p.core-p.outside)*depth);
      const nextX=r*p.x, nextY=r*p.y;
      const midX=(x+nextX)/2, midY=(y+nextY)/2;
      if (i===0) ctx.moveTo(midX,midY);
      else ctx.quadraticCurveTo(x,y,midX,midY);
      x=nextX; y=nextY;
    }
    ctx.closePath();
  }

  function eater(g, at=time) {
    if (g.rest>.51) return;
    const progress=clamp(g.mass/g.limit);
    const phase=g.steps*progress;
    const rim=g.charge>0 ? colors[g.hue] : wheel[Math.floor(wrapColor(g.base+g.stride*phase)*32)%wheel.length];
    const clock=at*.85+g.phase;
    const radius=bodyRadius(g)*(1+.012*g.pulse+.014*Math.sin(clock*1.5+g.charge*3))*clamp(1-g.rest/.52);
    ctx.save();
    ctx.translate(g.x,g.y);
    ctx.rotate(g.bearing+.13*Math.sin(clock*.55));
    const points=profile(g,clock);
    membrane(points,radius,0);
    ctx.strokeStyle=ink;
    ctx.lineWidth=2.2/viewScale;
    ctx.stroke();
    ctx.fillStyle=rim;
    ctx.fill();
    // Older growth stays inside as each new coat is laid down around it.
    for(let coat=Math.ceil(phase)-1;coat>=0;coat--) {
      const portion=(3.2+g.bulk*(coat/g.steps)**1.22)/bodyRadius(g);
      ctx.save();
      const depth=1-portion;
      ctx.translate(depth*radius*.23,depth*radius*.21*Math.sin(g.phase+.5*depth));
      // Occasional narrow seams retain pigment from the plants this eater gathered.
      const hasVein=coat%3===1 && g.pigments[coat]!==undefined;
      if (hasVein) {
        membrane(points,radius*portion,depth);
        ctx.fillStyle=colors[g.pigments[coat]];
        ctx.fill();
      }
      const inset=hasVein ? .974 : 1;
      membrane(points,radius*portion*inset,depth);
      ctx.fillStyle=colors[wrapColor(g.base+g.stride*coat)];
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function swallow(g,meal) {
    const t=clamp(meal.age/meal.span), ease=t*t*(3-2*t);
    const radius=bodyRadius(g), cos=Math.cos(g.bearing), sin=Math.sin(g.bearing);
    const side=meal.side*radius*.33;
    const x=g.x+.43*radius*cos-side*sin, y=g.y+.43*radius*sin+side*cos;
    const px=meal.p.x+(x-meal.p.x)*ease, py=meal.p.y+(y-meal.p.y)*ease;
    const size=meal.p.size*(1+.4*Math.sin(t*Math.PI))*(1-t*t);
    ctx.save();ctx.translate(px,py);
    // A fleeting clear pocket outlines the swallowed plant against the candy bands.
    const pocket=Math.sin(t*Math.PI);
    const lumen=Math.min(9,3.5+meal.p.size*5)*pocket;
    ctx.fillStyle=ink;ctx.globalAlpha=.46*pocket;
    ctx.beginPath();ctx.ellipse(0,-lumen*.40,lumen*.90,lumen*1.28,g.bearing,0,tau);ctx.fill();
    ctx.globalAlpha=1;
    ctx.rotate(meal.p.lean+ease*(g.bearing+Math.PI/2-meal.p.lean));
    ctx.scale(size*(1-.55*ease),size);
    ctx.fillStyle=colors[meal.color];
    ctx.fill(meal.p.size*viewScale*30<11 ? marks[meal.p.form] : shapes[meal.p.form],'evenodd');
    ctx.restore();
  }

  function render() {
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.fillStyle=ink;ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#35313c';ctx.fill(soil);
    for (const p of beds) {
      const age=time-p.born;
      if (age<=0) {
        if (Number.isFinite(p.eaten) && time-p.eaten<26) {
          ctx.setTransform(ratio,0,0,ratio,p.x*ratio,p.y*ratio);
          ctx.fillStyle='#62514e';ctx.fillRect(-2.6,-1.8,5.2,2.3);
        }
        continue;
      }
      const growth=clamp(age/2.2);
      const rise=1-(1-growth)**3+.12*Math.sin(Math.PI*growth);
      const size=p.size*rise;
      const angle=p.lean+(1-growth)*.8*Math.sin(p.phase*4)+.13*Math.sin(time*1.5+p.phase+p.x/130+p.y/200);
      const c=Math.cos(angle)*ratio*size,s=Math.sin(angle)*ratio*size;
      ctx.setTransform(c,s,-s,c,p.x*ratio,p.y*ratio);
      const silhouette = p.size * viewScale * 30 < 11 ? marks[p.form] : shapes[p.form];
      ctx.fillStyle=colors[p.color];ctx.fill(silhouette,'evenodd');
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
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
