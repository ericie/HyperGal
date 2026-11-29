(() => {
  'use strict';
  const filmVersions = {"asteroids":"90329faa21f5","snake":"fe104eaab242","warlords":"9f7d3e93c329","command":"29c81dfcea06","unbreakable":"360b62235a24","landgrab":"16cc627b04a1","onward":"dcfe310424e6","centipede":"d5c4f416b0e2","happiness":"744b06920848","paddle":"508f9333e3b4","pacman":"843dd2d97acd","cloudcutter":"99103cf9d917","heap":"e92e5eecfbc1","frogs":"019fe98558e3","tetris":"b069bb5745c8"};
  const pieces = (window.HMC_MANIFEST?.pieces || [])
    .filter(piece => piece.category === 'games' && piece.wip === false && !piece.rejected)
    .sort((a,b) => a.slug.localeCompare(b.slug));
  const floor = document.getElementById('cabinets');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const hero = document.querySelector('.entrance');
  const nav = document.querySelector('.issue-nav');
  const dock = nav.querySelector('.dock-target');
  const clamp = n => Math.max(0,Math.min(1,n));
  const ease = n => n*n*(3-2*n);
  function screenPosition(age,lane,offstage) {
    const distance = Math.abs(age);
    const travel = lane*clamp((distance-.5)*2);
    const wrap = (offstage-lane)*ease(clamp((distance-1)*2));
    return -Math.sign(age)*(travel+wrap);
  }
  const films = {'008-vectrex-asteroids':'asteroids','007-hydra':'snake','005-only-invaders':'warlords','009-mutual-command':'command','003-unbreakable':'unbreakable','059-moon-orchard':'landgrab','016-up-mario':'onward','006-only-centipede':'centipede','012-happiness-hunter':'happiness','013-paddle':'paddle','014-to-big-for-this-world':'pacman','025-cloudcutter':'cloudcutter','026-top-of-the-heap':'heap','038-many-frogs':'frogs','058-micro-tetris':'tetris'};
  const layouts = [
    {kind:'entry',slugs:['008-vectrex-asteroids','059-moon-orchard','014-to-big-for-this-world']},
    {kind:'feature',slugs:['005-only-invaders']},
    {kind:'carousel',id:'side-scroll',slugs:['038-many-frogs','003-unbreakable','009-mutual-command']},
    {kind:'city',id:'counterflow',slugs:['016-up-mario','013-paddle','058-micro-tetris','006-only-centipede','025-cloudcutter','026-top-of-the-heap','012-happiness-hunter','007-hydra']}
  ];
  const ratios = {'016-up-mario':'3/4','058-micro-tetris':'3/2','059-moon-orchard':'16/9'};
  const bySlug = new Map(pieces.map(piece => [piece.slug,piece]));
  const zones = [];
  const sectionNames = {entry:'Arcade cabinets',feature:'Featured game',carousel:'Game carousel',city:'Arcade city'};
  let imageIndex = 0;
  function makeWork(piece) {
    const item = document.createElement('li');
    item.className = 'cabinet';
    item.dataset.slug = piece.slug;
    item.style.setProperty('--screen-ratio',ratios[piece.slug] || '1');
    const link = document.createElement('a');
    link.className = 'piece-link';
    link.href = `../pieces/${encodeURIComponent(piece.slug)}/index.html`;
    link.setAttribute('aria-label',piece.title);
    const image = document.createElement('img');
    image.src = `../pieces/${encodeURIComponent(piece.slug)}/${encodeURIComponent(piece.thumbnail || 'thumbnail.jpg')}`;
    image.alt = '';
    image.width = 800; image.height = 600;
    image.loading = imageIndex++ < 2 ? 'eager' : 'lazy';
    image.decoding = 'async';
    const film = films[piece.slug];
    if (film) {
      item.id = film;
      link.dataset.attract = film;
      image.src = `arcade/assets/${film}-attract.png?v=${filmVersions[film]}`;
      const media = document.createElement('div');
      media.className = 'attract-media';
      const canvas = document.createElement('canvas');
      canvas.width = 1; canvas.height = 1;
      canvas.setAttribute('aria-hidden','true');
      media.append(image,canvas); link.append(media);
    } else link.append(image);
    item.append(link);
    return item;
  }
  // Each point is [height, depth] in hundredths of the cabinet width.
  // The side panels and front faces share these vertices as the cabinet turns.
  const profile = [[0,26],[13,26],[17,8],[77,23],[83,39],[91,39],[99,19],[176,19],[176,-34],[0,-34]];
  const panels = ['marquee','hood','monitor','deck','lip','apron','base','bottom','back','roof'];
  function svgNode(tag,attributes = {}) {
    const node = document.createElementNS('http://www.w3.org/2000/svg',tag);
    for (const [key,value] of Object.entries(attributes)) node.setAttribute(key,value);
    return node;
  }

  function buildMachine(item) {
    const art = svgNode('svg',{class:'machine-body',viewBox:'0 0 100 176'});
    const faces = panels.map((name,i) => {
      const group = svgNode('g',{class:'face face--'+name});
      const fill = svgNode('path',{class:'panel-fill'});
      const edge = svgNode('path',{class:'panel-edge','aria-hidden':'true'});
      group.append(fill,edge);
      let content;
      if (name === 'monitor') {
        // Keep the film and its native artwork link together on the projected screen.
        const [y,z] = profile[i], [endY,endZ] = profile[i+1];
        const bounds = {x:10,y:(Math.hypot(endY-y,endZ-z)-60)/2,width:80,height:60};
        const screen = svgNode('foreignObject',bounds);
        screen.append(item.querySelector('a'));
        content = svgNode('g');
        content.append(screen,svgNode('rect',{...bounds,rx:1.5,class:'screen-rim'}));
        group.append(content);
      } else group.setAttribute('aria-hidden','true');
      return {group,fill,edge,content,index:i};
    });
    // Paint from the plinth up. The cap and the near side cover recessed faces.
    const roof = faces.at(-1);
    art.append(...faces.slice(0,-1).reverse().map(face => face.group),roof.group);
    const side = svgNode('g',{'aria-hidden':'true',class:'machine-side'});
    const sidePanel = svgNode('path',{class:'side-panel'});
    const vents = svgNode('use',{href:'#cabinet-side-detail',class:'side-detail'});
    side.append(sidePanel,vents);
    art.append(side);
    item.append(art);

    let lastAngle;
    return function draw(angle) {
      if (angle === lastAngle) return;
      lastAngle = angle;
      const radians = angle*Math.PI/180;
      const sin = Math.sin(radians), cos = Math.cos(radians);
      const pitch = .14;
      const project = (x,y,z) => [50+(x-50)*cos+z*sin, y+pitch*(z*cos-(x-50)*sin)];
      const left = profile.map(([y,z]) => project(0,y,z));
      const right = profile.map(([y,z]) => project(100,y,z));
      const near = sin >= 0 ? left : right;
      const far = sin >= 0 ? right : left;
      const sideVisible = Math.abs(sin) > .0001;
      const visible = profile.map(([y,z],i) => {
        const [endY,endZ] = profile[(i+1)%profile.length];
        return cos*(endY-y)+pitch*(endZ-z) > .0001;
      });
      for (const {group,fill,edge,content,index:i} of faces) {
        group.style.display = visible[i] ? '' : 'none';
        if (!visible[i]) continue;
        const next = (i+1)%profile.length;
        const prev = (i+profile.length-1)%profile.length;
        fill.setAttribute('d',`M${left[i]}L${right[i]}L${right[next]}L${left[next]}Z`);
        // The upper face owns each shared seam. The side panel owns its silhouette.
        // Keep adjoining segments in one stroke so the renderer joins their corners.
        let lines = `M${near[next]}L${far[next]}L${far[i]}`;
        if (!visible[prev]) lines += `L${near[i]}`;
        if (!sideVisible) lines += visible[prev] ? `M${near[i]}L${near[next]}` : 'Z';
        edge.setAttribute('d',lines);
        if (content) {
          const [y,z] = profile[i], [endY,endZ] = profile[next];
          const length = Math.hypot(endY-y,endZ-z);
          const dy = (endY-y)/length, dz = (endZ-z)/length;
          const [x0,y0] = left[i];
          content.setAttribute('transform',`matrix(${cos} ${-pitch*sin} ${dz*sin} ${dy+pitch*dz*cos} ${x0} ${y0})`);
        }
      }
      side.style.display = sideVisible ? '' : 'none';
      sidePanel.setAttribute('d','M'+near.join('L')+'Z');
      const origin = project(sin >= 0 ? 0 : 100,0,39);
      vents.setAttribute('transform',`matrix(${-sin} ${-pitch*cos} 0 1 ${origin[0]} ${origin[1]})`);
    };
  }
  // Row order in game-jackets.webp. Each cell is a 256 × 352 printed cover.
  const jacketFilms = [
    'asteroids','centipede','cloudcutter','command','frogs',
    'happiness','heap','landgrab','onward','pacman',
    'paddle','snake','tetris','unbreakable','warlords'
  ];
  function setJacket(element,film) {
    const cell = jacketFilms.indexOf(film);
    element.style.setProperty('--jacket-x',(cell%5)*25+'%');
    element.style.setProperty('--jacket-y',Math.floor(cell/5)*50+'%');
  }

  // Project a jacket onto a wall. The far edge is beside the tube, and each
  // successive column toward the viewer grows from the same vanishing point.
  function jacketMatrix(zone,side,column,row,offset = 0) {
    const columns = zone.columns;
    const edge = zone.frameWidth * .48;
    const run = zone.stageWidth * .54 - edge;
    const height = zone.frameWidth * .7;
    const start = (column + (side < 0 ? .98 : .02))/columns;
    const step = side*.96/(columns*160);
    const depth = .56;
    const w = 1-depth*start, dw = -depth*step;
    const rise = height*.43;
    const span = run*(1-depth);
    const x = side*(edge*w + span*start) + offset*w;
    const dx = side*(edge*dw + span*step) + offset*dw;
    const y = rise*w + height*(row*.39-.86);
    return `matrix3d(${dx},${rise*dw},0,${dw},0,${height*.38/220},0,0,0,0,1,0,${x},${y},0,${w})`;
  }

  function buildJacketWalls(zone,screen) {
    const wall = document.createElement('div');
    wall.className = 'jacket-wall';
    const library = pieces.filter(piece => jacketFilms.includes(films[piece.slug]) && !zone.items.some(item => item.dataset.slug === piece.slug));
    zone.jackets = [];
    if (!library.length) return;
    for (const side of [-1,1]) {
      for (let row=0;row<2;row++) {
        for (let column=0;column<4;column++) {
          if (!column && !row) continue; // Reserved for the traveling game.
          const piece = library[((side < 0 ? 0 : 7) + row*4 + column-1)%library.length];
          const cover = document.createElement('a');
          cover.className = 'printed-jacket';
          cover.href = '../pieces/'+encodeURIComponent(piece.slug)+'/index.html';
          cover.setAttribute('aria-label',piece.title);
          setJacket(cover,films[piece.slug]);
          wall.append(cover);
          zone.jackets.push({cover,side,column,row});
        }
      }
    }
    screen.prepend(wall);
  }

  function drawCarousel(zone,progress) {
    const count = zone.items.length;
    const position = progress*(count-1);
    const delta = position-zone.seated;
    const direction = Math.sign(delta);
    // Snap when the incoming midpoint passes the edge of the floating glass.
    const triggerTime = .5*(1-.60/zone.lane);
    const approach = clamp((Math.abs(delta)-.36)/(.64-.36));
    let time = zone.seated + direction*triggerTime*approach;
    const now = performance.now();
    if (!zone.snap && Math.abs(delta) >= .64) {
      zone.snap = {from:time,to:zone.seated+direction,start:now};
    }
    if (zone.snap) {
      const {from,to,start} = zone.snap;
      const elapsed = clamp((now-start)/360);
      time = from+(to-from)*ease(elapsed);
      if (elapsed === 1) {
        zone.seated = to;
        zone.snap = null;
      }
      queueUpdate();
    }
    const seated = Math.round(time);
    zone.items.forEach((item,index) => {
      let age = time-index;
      if (count === 3) age -= count*Math.round(age/count);
      const x = screenPosition(age,zone.lane,zone.offstage);
      const side = Math.sign(x) || Math.sign(-age) || 1;
      item.classList.toggle('is-docked',index === seated);
      if (index === seated) {
        item.style.removeProperty('transform');
      } else {
        const offset = (x-side*zone.lane)*zone.glassWidth;
        item.style.transform = jacketMatrix(zone,side,0,0,offset);
      }
    });
  }

  function makeZone(layout,works) {
    const el = layout.kind === 'entry' ? document.getElementById('opening') : document.createElement('div');
    el.className = 'scroll-zone zone--' + layout.kind;
    el.id ||= layout.id || sectionNames[layout.kind].toLowerCase().replaceAll(' ','-');
    el.setAttribute('role','region');
    el.setAttribute('aria-label',sectionNames[layout.kind]);
    const list = document.createElement('ol');
    list.className = 'zone-works';
    const drawings = [];
    const items = works.map(piece => {
      const item = makeWork(piece);
      if (layout.kind === 'entry') drawings.push(buildMachine(item));
      return item;
    });
    list.append(...items);
    const state = {el,kind:layout.kind,items,drawings,travel:0};
    if (layout.kind === 'carousel') {
      state.seated = 0;
      state.stage = document.createElement('div');
      state.stage.className = 'zone-sticky';
      items[0].classList.add('is-docked');
      const screen = document.getElementById('floating-screen').content.firstElementChild.cloneNode(true);
      state.frame = screen;
      for (const item of items) setJacket(item,item.id);
      buildJacketWalls(state,screen);
      screen.append(list);
      state.stage.append(screen);
      el.append(state.stage);
    } else if (layout.kind === 'city') {
      const stage = document.createElement('div');
      stage.className = 'zone-sticky';
      stage.append(list);
      el.append(stage);
      state.city = window.ArcadeCity(stage,items);
    } else el.append(list);
    if (layout.kind !== 'entry') floor.append(el);
    zones.push(state);
    el.addEventListener('focusin',event => {
      if (event.target.matches(':focus-visible')) {
        event.target.classList.remove('crt-starting');
        revealFocus(state,event.target.closest('.cabinet'));
      }
    });
  }
  const assigned = new Set(layouts.flatMap(layout => layout.slugs));
  for (const layout of layouts) {
    const works = layout.slugs.map(slug => bySlug.get(slug)).filter(Boolean);
    if (layout.kind === 'city') works.push(...pieces.filter(piece => !assigned.has(piece.slug)));
    if (works.length) makeZone(layout,works);
  }

  const marquee = document.querySelector('.arcade-wordmark');
  const ripples = document.querySelector('.arcade-ripples');
  const feature = zones.find(zone => zone.kind === 'feature');
  const carouselGlass = document.querySelector('.screen-glass');
  const depthLayer = marquee.querySelector('.marquee-depth');
  const titleCopies = [...depthLayer.children]; // Back to front, in SVG paint order.
  const titleCenter = depthLayer.ownerSVGElement.viewBox.baseVal.width/2;
  let lastDepth;
  function drawTitleDepth(progress) {
    if (progress === lastDepth) return;
    lastDepth = progress;
    depthLayer.setAttribute('display',progress === 0 ? 'none' : 'inline');
    if (progress === 0) return;
    titleCopies.forEach((copy,index) => {
      const inset = .48*progress*(titleCopies.length-index)/titleCopies.length;
      copy.setAttribute('transform',`translate(${titleCenter*inset} ${158*inset}) scale(${1-inset})`);
    });
  }
  let queued = false;
  const runway = hero.parentElement;
  let navHeight;
  function measure() {
    document.documentElement.classList.toggle('scroll-flat',reduce.matches);
    if (reduce.matches) drawTitleDepth(0);
    navHeight = nav.offsetHeight;
    document.body.style.setProperty('--nav-height',navHeight+'px');
    const radius = Math.hypot(ripples.clientWidth,innerHeight-navHeight)/2;
    ripples.style.setProperty('--ripple-radius',radius+'px');
    for (const zone of zones) {
      if (zone.kind === 'entry') {
        zone.angles = zone.items.map(item => {
          const style = getComputedStyle(item);
          return [parseFloat(style.getPropertyValue('--angle')),parseFloat(style.getPropertyValue('--turn'))];
        });
        zone.drawings.forEach((draw,i) => draw(zone.angles[i][0]));
        // Include the projected bottom corners when measuring the last cabinet to clear the nav.
        zone.travel = Math.ceil(Math.max(...zone.items.map(item => {
          const speed = Number(getComputedStyle(item).getPropertyValue('--pace'));
          return (item.offsetTop + item.offsetHeight + item.offsetWidth*.1 + 8) / speed;
        })));
        runway.style.setProperty('--exit-distance',zone.travel+'px');
      }
      if (zone.city) {
        zone.travel = (zone.items.length + .2) * Math.max(380,innerHeight*.64);
        zone.el.style.setProperty('--travel',zone.travel+'px');
        zone.city.resize();
      }
      if (zone.stage) {
        if (reduce.matches) {
          zone.seated = 0;
          zone.snap = null;
          zone.items.forEach((item,index) => item.classList.toggle('is-docked',index === 0));
        }
        zone.stageWidth = zone.stage.clientWidth;
        zone.frameWidth = zone.frame.offsetWidth;
        zone.glassWidth = zone.frameWidth*472/600;
        zone.columns = zone.stageWidth < 700 ? 2 : 4;
        const innerSpan = (zone.stageWidth*.54-zone.frameWidth*.48)*.44/(zone.columns-.56);
        zone.lane = (zone.frameWidth*.48+innerSpan/2)/zone.glassWidth;
        zone.offstage = zone.stageWidth/zone.glassWidth+1;
        for (const {cover,side,column,row} of zone.jackets) {
          cover.hidden = column >= zone.columns;
          if (!cover.hidden) cover.style.transform = jacketMatrix(zone,side,column,row);
        }
        if (reduce.matches) drawCarousel(zone,0);
        zone.travel = Math.max(0,zone.items.length-1) * Math.min(innerHeight*.64,innerWidth*.92);
        zone.el.style.setProperty('--travel',zone.travel+'px');
      }
    }
    update();
  }
  function drawZone(zone) {
    if (zone.kind === 'entry') {
      const distance = Math.min(zone.travel,Math.max(0,navHeight-runway.getBoundingClientRect().top));
      zone.el.style.setProperty('--exit-scroll',distance+'px');
      const rise = clamp(distance/hero.offsetHeight);
      drawTitleDepth(rise);
      zone.drawings.forEach((draw,i) => {
        const [start,turn] = zone.angles[i];
        draw(start+turn*rise);
      });
      return;
    }
    const rect = zone.el.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > innerHeight) return;
    if (zone.city) {
      zone.city.draw(clamp((navHeight-rect.top)/zone.travel));
    } else if (zone.stage) {
      drawCarousel(zone,clamp((navHeight-rect.top)/Math.max(1,zone.travel)));
    }
  }
  function update() {
    queued = false;
    if (feature) {
      const screen = feature.items[0].getBoundingClientRect();
      const glass = carouselGlass?.getBoundingClientRect() || screen;
      const section = feature.el.getBoundingClientRect();
      const progress = (innerHeight-section.top)/(innerHeight+section.height);
      ripples.style.setProperty('--ripple-center',(screen.top+screen.height/2)+'px');
      ripples.style.setProperty('--screen-center',(glass.top+glass.height/2)+'px');
      ripples.style.setProperty('--ripple-phase',reduce.matches ? '0%' : (progress*130).toFixed(3)+'%');
    }
    // Reveal the same fraction of the small letters that the nav has cropped from the large ones.
    const sign = marquee.getBoundingClientRect();
    const cropped = clamp((navHeight-sign.top) / Math.max(1,sign.height));
    const visible = reduce.matches ? Number(cropped === 1) : cropped;
    dock.style.setProperty('--dock-hidden',String(1-visible));
    if (!reduce.matches) zones.forEach(drawZone);
  }
  function queueUpdate() {
    if (scrollY > 1 && hero.classList.contains('arcade-intro')) finishIntro();
    if (!queued) { queued = true; requestAnimationFrame(update); }
  }
  function revealFocus(zone,item) {
    if (!item) return;
    if (zone.kind === 'entry' && !reduce.matches) {
      scrollTo({top:scrollY + runway.getBoundingClientRect().top - navHeight,behavior:'instant'});
      update();
      return;
    }
    if (zone.city && !reduce.matches) {
      const progress = zone.city.focusProgress(zone.items.indexOf(item));
      scrollTo({top:scrollY + zone.el.getBoundingClientRect().top - navHeight + progress*zone.travel,behavior:'instant'});
      update();
      return;
    }
    if (!zone.stage || reduce.matches) {
      item.scrollIntoView({block:'center',behavior:'instant'}); update(); return;
    }
    zone.seated = zone.items.indexOf(item);
    zone.snap = null;
    const p = zone.seated/Math.max(1,zone.items.length-1);
    const top = scrollY + zone.el.getBoundingClientRect().top - navHeight + p*zone.travel;
    scrollTo({top,behavior:'instant'}); update();
  }
  addEventListener('scroll',queueUpdate,{passive:true});
  addEventListener('resize',measure);
  addEventListener('pageshow',measure);
  reduce.addEventListener('change',() => {
    const focused = document.activeElement;
    measure();
    if (focused?.classList.contains('piece-link')) focused.scrollIntoView({block:'center',behavior:'instant'});
  });
  function finishIntro() {
    hero.classList.remove('arcade-intro','intro-playing');
  }
  document.addEventListener('focusin',finishIntro,{once:true});
  const pause = document.querySelector('.attract-pause');
  function motionEnabled() {
    return !document.hidden && !reduce.matches && pause?.getAttribute('aria-pressed') !== 'true';
  }
  function syncMotion() {
    const enabled = motionEnabled();
    document.documentElement.classList.toggle('crt-enabled',enabled);
    if (!enabled) {
      finishIntro();
      document.querySelectorAll('.crt-starting').forEach(link => link.classList.remove('crt-starting'));
    }
  }
  if (pause) new MutationObserver(syncMotion).observe(pause,{attributes:true,attributeFilter:['aria-pressed']});
  document.addEventListener('visibilitychange',syncMotion);
  reduce.addEventListener('change',syncMotion);
  const signLayout = new ResizeObserver(measure);
  [marquee,hero,dock,nav].forEach(element => signLayout.observe(element));

  // Rearm only after a full exit so small reversals cannot repeat the blink.
  const ignitionThreshold = .12;
  const power = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const link = entry.target;
      if (!entry.isIntersecting) {
        link.classList.remove('crt-starting');
        link.classList.add('crt-standby');
      } else if (entry.intersectionRatio >= ignitionThreshold && link.classList.contains('crt-standby')) {
        link.classList.remove('crt-standby');
        if (!motionEnabled() || link.matches(':focus-visible')) continue;
        link.classList.add('crt-starting');
      }
    }
  }, {threshold:[0,ignitionThreshold]});
  document.querySelectorAll('.piece-link').forEach(link => {
    if (link.closest('.zone--carousel')) return;
    link.classList.add('crt-standby');
    power.observe(link);
  });
  document.addEventListener('animationend',event => {
    if (event.animationName === 'crt-bloom') event.target.classList.remove('crt-starting');
  });
  syncMotion();
  measure();
  if (scrollY > 1 || location.hash) finishIntro();
  if (hero.classList.contains('arcade-intro')) {
    // Size each dash to its stretched outer contour so it draws for the full beat.
    const art = marquee.querySelector('svg');
    const scale = art.getScreenCTM();
    for (const letter of art.querySelectorAll('#arcade-lettering > use')) {
      const path = document.querySelector(letter.getAttribute('href'));
      const outline = svgNode('path',{d:path.getAttribute('d').split(/(?=M)/)[0]});
      const length = outline.getTotalLength();
      let point = outline.getPointAtLength(0), projectedLength = 0;
      for (let i=1;i<=96;i++) {
        const next = outline.getPointAtLength(length*i/96);
        projectedLength += Math.hypot((next.x-point.x)*scale.a,(next.y-point.y)*scale.d);
        point = next;
      }
      // pathLength="1" normalizes against the whole glyph, including its counters.
      letter.style.setProperty('--trace-span',projectedLength*1.025/path.getTotalLength());
    }
    hero.classList.add('intro-playing');
    const intro = hero.getAnimations({subtree:true}).filter(animation =>
      animation.animationName === 'letter-ignition' || animation.animationName === 'cabinet-arrival');
    Promise.allSettled(intro.map(animation => animation.finished)).then(finishIntro);
  }
})();
