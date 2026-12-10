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
  const films = {'008-vectrex-asteroids':'asteroids','007-hydra':'snake','005-only-invaders':'warlords','009-mutual-command':'command','003-unbreakable':'unbreakable','059-moon-orchard':'landgrab','016-up-mario':'onward','006-only-centipede':'centipede','012-happiness-hunter':'happiness','013-paddle':'paddle','014-to-big-for-this-world':'pacman','025-cloudcutter':'cloudcutter','026-top-of-the-heap':'heap','038-many-frogs':'frogs','058-micro-tetris':'tetris'};
  const layouts = [
    {kind:'entry',slugs:['008-vectrex-asteroids','059-moon-orchard','014-to-big-for-this-world']},
    {kind:'carousel',id:'side-scroll',slugs:['038-many-frogs','003-unbreakable','009-mutual-command','005-only-invaders']},
    {kind:'city',id:'counterflow',slugs:['016-up-mario','013-paddle','058-micro-tetris','006-only-centipede','025-cloudcutter','026-top-of-the-heap','012-happiness-hunter','007-hydra']}
  ];
  const ratios = {'016-up-mario':'3/4','058-micro-tetris':'3/2','059-moon-orchard':'16/9'};
  const bySlug = new Map(pieces.map(piece => [piece.slug,piece]));
  const zones = [];
  const sectionNames = {entry:'Arcade cabinets',carousel:'TV game selector',city:'Arcade city'};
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
  function selectTVGame(zone,index) {
    const focusedScreen = zone.items.some(item => item.contains(document.activeElement));
    zone.selected = index;
    zone.items.forEach((item,i) => {
      item.hidden = i !== index;
      zone.buttons[i].setAttribute('aria-pressed',String(i === index));
    });
    if (focusedScreen) zone.items[index].querySelector('a').focus({preventScroll:true});
  }

  function buildTVSelector(zone,list) {
    const stage = document.createElement('div');
    stage.className = 'zone-sticky';
    const mount = document.createElement('div');
    mount.className = 'tv-mount';
    const screen = document.getElementById('floating-screen').content.firstElementChild.cloneNode(true);
    screen.append(list);
    mount.append(screen);
    const strip = document.createElement('div');
    strip.className = 'tv-picker';
    strip.setAttribute('role','group');
    strip.setAttribute('aria-label','Select a game for the TV');
    strip.style.setProperty('--slots',zone.items.length);
    zone.buttons = zone.items.map((item,index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label',item.querySelector('a').getAttribute('aria-label'));
      button.append(item.querySelector('img').cloneNode());
      button.addEventListener('click',() => {
        if (reduce.matches) {
          resetTVSelector(zone,index);
        } else {
          const offset = (index+.3)*zone.step;
          scrollTo({top:scrollY+zone.el.getBoundingClientRect().top-navHeight+offset,behavior:'instant'});
          queueUpdate();
        }
      });
      strip.append(button);
      return button;
    });
    for (const type of ['guide','cursor']) {
      const arrow = svgNode('svg',{class:'tv-arrow tv-'+type,viewBox:'0 0 20 16','aria-hidden':'true'});
      arrow.append(svgNode('path',{d:'M2 2H18L10 14Z'}));
      strip.append(arrow);
    }
    stage.append(mount,strip);
    zone.el.append(stage);
    zone.stage = stage;
    zone.strip = strip;
    resetTVSelector(zone,0);
  }

  function resetTVSelector(zone,index) {
    zone.flight = null;
    zone.guide = index;
    zone.lastTick = 0;
    zone.strip.style.setProperty('--guide',index);
    zone.strip.style.setProperty('--cursor',index);
    zone.strip.style.setProperty('--lift','0px');
    selectTVGame(zone,index);
  }

  function drawTVSelector(zone,distance) {
    const last = zone.items.length-1;
    const position = Math.max(0,Math.min(last,distance/zone.step-.3));
    const slot = Math.floor(position);
    // A short rest over each thumbnail gives the outline a definite lock.
    const target = slot+ease(clamp((position-slot-.14)/.72));
    const now = performance.now();
    const elapsed = zone.lastTick ? Math.min(50,now-zone.lastTick) : 0;
    zone.lastTick = now;

    if (zone.flight) {
      const {to,start} = zone.flight;
      const t = clamp((now-start-100)/420);
      zone.strip.style.setProperty('--cursor',zone.selected+(to-zone.selected)*ease(t));
      zone.strip.style.setProperty('--lift',(-12*Math.sin(Math.PI*t))+'px');
      if (t === 1) {
        selectTVGame(zone,to);
        zone.flight = null;
      }
      queueUpdate();
      return;
    }

    // Visit intervening games even if a fast wheel gesture crosses two slots.
    const goal = Math.max(zone.selected-1,Math.min(zone.selected+1,target));
    const delta = goal-zone.guide;
    const step = elapsed/720;
    zone.guide = Math.abs(delta)<=step ? goal : zone.guide+Math.sign(delta)*step;
    zone.strip.style.setProperty('--guide',zone.guide);
    if (Number.isInteger(zone.guide) && zone.guide !== zone.selected) {
      zone.flight = {to:zone.guide,start:now};
    }
    if (zone.guide !== goal || zone.flight) queueUpdate();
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
      buildTVSelector(state,list);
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

  const directory = document.getElementById('arcade-index');
  const files = directory.querySelector('.directory-files');
  for (const [index,piece] of pieces.entries()) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.href = `../pieces/${encodeURIComponent(piece.slug)}/index.html`;
    const number = document.createElement('span');
    number.className = 'file-number';
    number.textContent = `[${String(index+1).padStart(2,'0')}]`;
    const title = document.createElement('span');
    title.textContent = piece.title;
    const type = document.createElement('span');
    type.className = 'file-type';
    type.textContent = 'APP';
    link.append(number,title,type);
    item.append(link);
    files.append(item);
  }
  directory.hidden = !pieces.length;

  const marquee = document.querySelector('.arcade-wordmark');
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
        zone.step = Math.max(600,zone.stage.clientHeight*1.18);
        zone.travel = (zone.items.length-1+.85)*zone.step;
        if (reduce.matches) resetTVSelector(zone,zone.selected);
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
    if (rect.bottom < 0 || rect.top > innerHeight) {
      if (zone.stage) {
        const index = rect.bottom < 0 ? zone.items.length-1 : 0;
        if (zone.selected !== index || zone.guide !== index || zone.flight) resetTVSelector(zone,index);
      }
      return;
    }
    if (zone.city) {
      zone.city.draw(clamp((navHeight-rect.top)/zone.travel));
    } else if (zone.stage) {
      drawTVSelector(zone,navHeight-rect.top);
    }
  }
  function update() {
    queued = false;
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
    if (!zone.stage) {
      item.scrollIntoView({block:'center',behavior:'instant'});
      update();
    }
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
