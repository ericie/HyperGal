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
  const pod = new Path2D('M1 0 L.47 .83 L-.54 .79 L-1 0 L-.54 -.79 L.47 -.83Z');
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
    const gap = Math.max(23,Math.min(36,Math.sqrt(w*h/830)));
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

  function grazersCount() { return Math.max(4,Math.min(13,Math.round(w*h/92000))); }

  function grazer(i) {
    const limit = 10+choose(5);
    const meals=Math.floor(limit*(i+.25)/grazersCount());
    const base=choose(colors.length), steps=8+choose(4);
    return {x:random(w*.08,w*.92), y:random(h*.12,h*.88), angle:random(0,tau),
      limit, meals, mass:meals, trail:[], trailClock:0,
      base, steps, hue:(base+steps)%colors.length, target:null, pulse:0, charge:0,
      speed:random(34,49), phase:random(0,tau), rest:0};
  }

  function acquire(g) {
    let best = Infinity;
    for (const p of beds) {
      if (time-p.born < .65 || p.owner || p.x<4 || p.y<4 || p.x>w-4 || p.y>h-4) continue;
      const dx = p.x-g.x, dy = p.y-g.y;
      const score = (dx*dx+dy*dy)*random(.75,1.25);
      if (score<best) { best = score; g.target = p; }
    }
    if (g.target) g.target.owner = g;
  }

  function burst(g) {
    const speed=Math.max(w,h)*.57;
    const seeds=[], fliers=[], husks=[];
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
      if (Math.random()<.11) fliers.push({p,at,bend:random(-.14,.14),width:random(.7,2.2)});
    }
    for (let i=0;i<12;i++) {
      const a=direction+i*tau/12+random(-.12,.12);
      husks.push({a,reach:random(33,86),spin:random(-2,2),width:random(2,4)});
    }
    seeds.sort((a,b)=>a.at-b.at);
    waves.push({x:g.x,y:g.y,hue:g.hue,age:0,seeds,index:0,fliers,husks});
    g.rest=.73;
    g.meals=0; g.mass=0; g.trail=[]; g.base=g.hue; g.charge=0;
    g.steps=8+choose(4);
    g.hue=(g.base+g.steps)%colors.length;
  }

  function update(dt) {
    time += dt;
    for (const g of grazers) {
      if (g.rest>0) { g.rest=Math.max(0,g.rest-dt); continue; }
      g.mass += (g.meals-g.mass)*(1-Math.exp(-dt*9));
      g.trailClock += dt;
      if (g.trailClock>.095) {
        g.trailClock-=.095;
        g.trail.push({x:g.x,y:g.y,angle:g.angle});
        if (g.trail.length>7) g.trail.shift();
      }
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
      const step = Math.min(distance,g.speed*dt);
      const bend=clamp(distance/30)*.75;
      g.x+=step*((1-bend)*dx/(distance||1)+bend*Math.cos(g.angle));
      g.y+=step*((1-bend)*dy/(distance||1)+bend*Math.sin(g.angle));
      if (distance < 6) {
        p.born=time+random(22,44); p.owner=null; g.target=null; g.pulse=1; g.meals++;
      }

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
        const a=shard.a, r=9+shard.reach*travel;
        const px=x+Math.cos(a)*r, py=y+Math.sin(a)*r;
        const angle=a+shard.spin*t, dx=Math.cos(angle), dy=Math.sin(angle);
        const size=shard.width*(1-t);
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

  function render() {
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.fillStyle=ink;ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#35313c';ctx.fill(soil);
    for (const p of beds) {
      const age=time-p.born;
      if (age<=0) continue;
      const pull=p.owner ? clamp(1-Math.hypot(p.x-p.owner.x,p.y-p.owner.y)/27) : 0;
      const growth=clamp(age/.74);
      const rise=1-(1-growth)**3+.19*Math.sin(Math.PI*growth);
      const size=p.size*rise*(1-.75*pull);
      const angle=p.lean+(1-growth)*.8*Math.sin(p.phase*4)+.13*Math.sin(time*1.5+p.phase+p.x/130+p.y/200);
      const c=Math.cos(angle)*ratio*size,s=Math.sin(angle)*ratio*size;
      ctx.setTransform(c,s,-s,c,(p.x+(p.owner?p.owner.x-p.x:0)*pull)*ratio,(p.y+(p.owner?p.owner.y-p.y:0)*pull)*ratio);
      ctx.fillStyle=colors[p.color];ctx.fill(shapes[p.form],'evenodd');
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);
    for (const wave of waves) scatter(wave);
    for (const g of grazers) {
      if (g.rest>.51) continue;
      const progress=g.mass/g.limit;
      const peak=g.charge>0;
      const tint=peak?colors[g.hue]:wheel[Math.floor((g.base+g.steps*progress*progress)*32)%wheel.length];
      const r=(7+progress*12+g.pulse*1.4+(peak?Math.sin(g.charge*24+g.phase)*1.2:0))*clamp(1-g.rest/.52);
      ctx.fillStyle=tint;
      for (let i=0;i<g.trail.length;i++) {
        const point=g.trail[i], size=(i+1)*.36;
        ctx.globalAlpha=.13+i*.055;
        ctx.beginPath();ctx.arc(point.x,point.y,size,0,tau);ctx.fill();
      }
      ctx.globalAlpha=1;
      ctx.save();ctx.translate(g.x,g.y);ctx.rotate(g.angle);ctx.scale(r,r);
      if (peak) {
        const open=clamp(g.charge/.9);
        ctx.lineWidth=.10;ctx.strokeStyle=tint;
        for (let side=0;side<6;side++) {
          const a=side*tau/6;
          const x=Math.cos(a), y=Math.sin(a);
          const reach=1.02+.43*open;
          ctx.beginPath();
          ctx.moveTo(x*reach-y*.16,y*reach+x*.16);
          ctx.lineTo(x*(reach+.13),y*(reach+.13));
          ctx.lineTo(x*reach+y*.16,y*reach-x*.16);
          ctx.stroke();
        }
      }
      ctx.strokeStyle=ink;ctx.lineWidth=.32;ctx.stroke(pod);
      ctx.fillStyle=tint;ctx.fill(pod);
      ctx.lineWidth=.072;ctx.strokeStyle='#fff1cc';ctx.stroke(pod);
      ctx.scale(.69,.69);ctx.fillStyle=ink;ctx.fill(pod);
      ctx.scale(.78,.78);ctx.fillStyle=tint;ctx.fill(pod);
      ctx.fillStyle='#fff1cc';ctx.beginPath();ctx.arc(.06,0,.22,0,tau);ctx.fill();
      ctx.restore();
    }
  }

  function resize() {
    const oldW=w,oldH=h;
    const scale=Math.max(.83,innerWidth/1600,innerHeight/1000);
    w=Math.max(1,innerWidth/scale);h=Math.max(1,innerHeight/scale);
    ratio=Math.min(Math.min(2,devicePixelRatio||1)*scale,Math.sqrt(3200000/(w*h)));
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    if (!oldW) field();
    else {
      for (const g of grazers) g.trail=[];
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
