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
  function makeSoil() {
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
          born:Math.random()<(band<-.80?.68:.12) ? Infinity : -3,owner:null});
      }
    }
    makeSoil();
    waves = [];
    grazers = Array.from({length:grazersCount()},(_,i)=>grazer(i));
  }

  function grazersCount() { return Math.max(7,Math.min(29,Math.round(w*h/186000))); }

  function grazer(i) {
    const limit = 27+choose(10);
    const meals=Math.floor(limit*(i+.25)/grazersCount());
    const base=choose(colors.length), steps=7+choose(4);
    const stride=[1,-1,2,-2][choose(4)];
    const angle=random(0,tau);
    return {x:random(w*.08,w*.92), y:random(h*.12,h*.88), angle, bearing:angle,
      limit, meals, mass:meals, pigments:[],
      base, steps, stride, hue:wrapColor(base+stride*steps), target:null, pulse:0, charge:0,
      speed:random(50,73), phase:random(0,tau), bulk:random(86,108), lobes:2+choose(3), stretch:random(.91,1.22), rest:0, bite:0};
  }

  function acquire(g) {
    let best = Infinity;
    const radius = bodyRadius(g);
    const mouthX = g.x + radius * .75 * Math.cos(g.angle);
    const mouthY = g.y + radius * .75 * Math.sin(g.angle);
    for (const p of beds) {
      if (time-p.born < .65 || p.owner || p.x<4 || p.y<4 || p.x>w-4 || p.y>h-4) continue;
      const dx = p.x-g.x, dy = p.y-g.y;
      const score = (Math.hypot(p.x-mouthX,p.y-mouthY) + Math.max(0,radius-Math.hypot(dx,dy)))*random(.88,1.12);
      if (score<best) { best = score; g.target = p; }
    }
    if (g.target) g.target.owner = g;
  }

  function burst(g) {
    const speed=Math.max(w,h)*.57;
    const seeds=[], fliers=[], husks=[];
    const flightChance=Math.min(.11,105/beds.length);
    const direction=random(0,tau), phase=random(0,tau);
    for (const p of beds) {
      const dx=p.x-g.x, dy=p.y-g.y, bearing=Math.atan2(dy,dx);
      const distance=Math.hypot(dx,dy);
      // Wide lobes leave pockets of the previous generation between sowings.
      const lobe=Math.cos(3*(bearing-direction)+.004*distance)
        +.55*Math.sin(5*bearing+phase)+.5*Math.sin(p.y/87+p.x/133+phase);
      if (distance>65 && lobe+random(-.45,.45)<-.18) continue;
      const at=.22+distance/speed+random(.03,.22);
      seeds.push({p,at});
      if (Math.random()<flightChance) fliers.push({p,at,bend:random(-.14,.14),width:random(.7,2.2)});
    }
    for (let i=0;i<12;i++) {
      const a=direction+i*tau/12+random(-.12,.12);
      husks.push({a,reach:random(33,86),spin:random(-2,2),width:random(2,4)});
    }
    seeds.sort((a,b)=>a.at-b.at);
    waves.push({x:g.x,y:g.y,hue:g.hue,radius:bodyRadius(g),age:0,seeds,index:0,fliers,husks});
    g.rest=.73;
    g.meals=0; g.mass=0; g.pigments=[]; g.base=g.hue; g.charge=0;
    g.steps=7+choose(4);
    g.hue=wrapColor(g.base+g.stride*g.steps);
  }

  function update(dt) {
    time += dt;
    for (const g of grazers) {
      if (g.rest>0) { g.rest=Math.max(0,g.rest-dt); continue; }
      g.mass += (g.meals-g.mass)*(1-Math.exp(-dt*9));
      g.bite = Math.max(0,g.bite-dt);
      g.pulse = Math.max(0,g.pulse-dt*3);
      if (g.meals >= g.limit) {
        g.charge+=dt;
        if (g.charge>.95) burst(g);
        continue;
      }
      if (!g.target) acquire(g);
      const p = g.target;
      if (!p) continue;
      const dx = p.x-g.x, dy=p.y-g.y, distance=Math.hypot(dx,dy);
      const heading=Math.atan2(dy,dx);
      const turn=Math.atan2(Math.sin(heading-g.angle),Math.cos(heading-g.angle));
      g.angle+=turn*(1-Math.exp(-dt*6));
      const drift=Math.atan2(Math.sin(g.angle-g.bearing),Math.cos(g.angle-g.bearing));
      g.bearing+=drift*(1-Math.exp(-dt*1.6));
      const step = Math.min(distance,g.speed*dt);
      const bend=clamp(distance/30)*.75;
      g.x+=step*((1-bend)*dx/(distance||1)+bend*Math.cos(g.angle));
      g.y+=step*((1-bend)*dy/(distance||1)+bend*Math.sin(g.angle));
      if (distance < 4+bodyRadius(g)*.72 && g.bite === 0) {
        g.bite=random(.24,.44);
        const coat = Math.floor(g.meals*g.steps/g.limit);
        g.pigments[coat] = p.color;
        p.born=time+random(22,44); p.owner=null; g.target=null; g.pulse=1; g.meals++;
      }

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
        p.color=wave.hue; p.born=time;
      }
    }
    waves=waves.filter(wave=>wave.index<wave.seeds.length || wave.age<.8);
  }

  function scatter(wave) {
    const {x,y,age}=wave;
    ctx.fillStyle=colors[wave.hue];
    ctx.strokeStyle=colors[wave.hue];
    ctx.lineCap='round';
    if (age<.72) {
      const t=age/.72, travel=1-(1-t)**2;
      ctx.globalAlpha=1-t*t;
      for (const shard of wave.husks) {
        const a=shard.a, r=wave.radius*(.65+.25*Math.sin(3*a))+shard.reach*1.5*travel;
        const px=x+Math.cos(a)*r, py=y+Math.sin(a)*r;
        const angle=a+shard.spin*t, dx=Math.cos(angle), dy=Math.sin(angle);
        const size=shard.width*2.2*(1-t);
        ctx.beginPath();ctx.moveTo(px+dx*size*3,py+dy*size*3);
        ctx.lineTo(px-dy*size,py+dx*size);ctx.lineTo(px-dx*size*2,py-dy*size*2);
        ctx.lineTo(px+dy*size,py-dx*size);ctx.closePath();ctx.fill();
      }
    }
    for (const seed of wave.fliers) {
      const t=age/seed.at;
      if (t>=1) continue;
      const dx=seed.p.x-x, dy=seed.p.y-y;
      const location=u=>{
        const along=u*(2-u), across=seed.bend*Math.sin(Math.PI*u);
        return {x:x+dx*along-dy*across,y:y+dy*along+dx*across};
      };
      const head=location(t), tail=location(Math.max(0,t-.025));
      ctx.globalAlpha=.82-.44*t;
      ctx.lineWidth=seed.width*(1-.4*t);
      ctx.beginPath();ctx.moveTo(tail.x,tail.y);ctx.lineTo(head.x,head.y);ctx.stroke();
    }
    ctx.globalAlpha=1;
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

  function eater(g) {
    if (g.rest>.51) return;
    const progress=clamp(g.mass/g.limit);
    const phase=g.steps*progress;
    const rim=g.charge>0 ? colors[g.hue] : wheel[Math.floor(wrapColor(g.base+g.stride*phase)*32)%wheel.length];
    const clock=time*.85+g.phase;
    const radius=bodyRadius(g)*(1+.036*g.pulse+.022*Math.sin(clock*2+g.charge*17))*clamp(1-g.rest/.52);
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

  function render() {
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.fillStyle=ink;ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#35313c';ctx.fill(soil);
    for (const p of beds) {
      const age=time-p.born;
      if (age<=0) continue;
      const pull=p.owner ? clamp(1-(Math.hypot(p.x-p.owner.x,p.y-p.owner.y)-bodyRadius(p.owner)*.65)/24) : 0;
      const growth=clamp(age/.74);
      const rise=1-(1-growth)**3+.19*Math.sin(Math.PI*growth);
      const size=p.size*rise*(1-.75*pull);
      const angle=p.lean+(1-growth)*.8*Math.sin(p.phase*4)+.13*Math.sin(time*1.5+p.phase+p.x/130+p.y/200);
      const c=Math.cos(angle)*ratio*size,s=Math.sin(angle)*ratio*size;
      ctx.setTransform(c,s,-s,c,(p.x+(p.owner?p.owner.x-p.x:0)*pull)*ratio,(p.y+(p.owner?p.owner.y-p.y:0)*pull)*ratio);
      const silhouette = p.size * viewScale * 30 < 11 ? marks[p.form] : shapes[p.form];
      ctx.fillStyle=colors[p.color];ctx.fill(silhouette,'evenodd');
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    for (const wave of waves) scatter(wave);
    for (const g of grazers) eater(g);
  }

  function resize() {
    const oldW=w,oldH=h;
    const scale=Math.max(.83,innerWidth/1600,innerHeight/1000)*.46;
    viewScale=scale;
    w=Math.max(1,innerWidth/scale);h=Math.max(1,innerHeight/scale);
    ratio=Math.min(Math.min(2,devicePixelRatio||1)*scale,Math.sqrt(3200000/(w*h)));
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    if (!oldW) field();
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
