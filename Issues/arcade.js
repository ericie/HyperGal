(() => {
  'use strict';
  const filmVersions = {"asteroids":"90329faa21f5","snake":"fe104eaab242","warlords":"9f7d3e93c329","command":"29c81dfcea06","unbreakable":"360b62235a24","landgrab":"16cc627b04a1","onward":"dcfe310424e6","centipede":"d5c4f416b0e2","happiness":"744b06920848","paddle":"508f9333e3b4","pacman":"843dd2d97acd","cloudcutter":"99103cf9d917","heap":"e92e5eecfbc1","frogs":"019fe98558e3","tetris":"b069bb5745c8"};
  const pieces = (window.HMC_MANIFEST?.pieces || [])
    .filter(piece => piece.category === 'games' && piece.wip === false && !piece.rejected)
    .sort((a,b) => a.slug.localeCompare(b.slug));
  const floor = document.getElementById('cabinets');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer:coarse)');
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
  // The glass outline from #screen-glass-contour, as fractions of its box.
  const contour = [['M',.096,.052],['Q',.5,-.035,.904,.052],['Q',.944,.06,.948,.133],['L',.996,.9],['Q',1,.982,.953,.99],
    ['Q',.5,1.002,.047,.99],['Q',0,.982,.004,.9],['L',.052,.133],['Q',.056,.06,.096,.052]];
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

  // Safari ignores SVG transforms on a <canvas> inside <foreignObject>, so the screen is an
  // HTML plane between two SVG layers. Faces painted before the monitor stay below it; the
  // rim, hood, marquee, roof and near side panel are drawn above it, as before.
  function buildMachine(item) {
    const body = document.createElement('div');
    body.className = 'machine-body';
    const art = svgNode('svg',{class:'machine-art',viewBox:'0 0 100 176','aria-hidden':'true'});
    const cap = svgNode('svg',{class:'machine-art machine-cap',viewBox:'0 0 100 176','aria-hidden':'true'});
    const plane = document.createElement('div');
    plane.className = 'screen-plane';
    plane.append(item.querySelector('a'));
    let screenY = 0;
    const faces = panels.map((name,i) => {
      const group = svgNode('g',{class:'face face--'+name});
      const fill = svgNode('path',{class:'panel-fill'});
      const edge = svgNode('path',{class:'panel-edge'});
      group.append(fill,edge);
      let content;
      if (name === 'monitor') {
        const [y,z] = profile[i], [endY,endZ] = profile[i+1];
        screenY = (Math.hypot(endY-y,endZ-z)-60)/2;
        content = svgNode('g');
        content.append(svgNode('rect',{x:10,y:screenY,width:80,height:60,rx:1.5,class:'screen-rim'}));
      }
      return {group,fill,edge,content,index:i};
    });
    // Paint from the plinth up: back … monitor below the screen, then hood, marquee, roof.
    const below = faces.slice(2,-1).reverse(), above = [faces[1],faces[0],faces.at(-1)];
    art.append(...below.map(face => face.group));
    const monitor = faces[2];
    cap.append(monitor.content,...above.map(face => face.group));
    const side = svgNode('g',{class:'machine-side'});
    const sidePanel = svgNode('path',{class:'side-panel'});
    const vents = svgNode('use',{href:'#cabinet-side-detail',class:'side-detail'});
    side.append(sidePanel,vents);
    cap.append(side);
    body.append(art,plane,cap);
    item.append(body);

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
          const a = cos, b = -pitch*sin, c = dz*sin, d = dy+pitch*dz*cos;
          content.setAttribute('transform',`matrix(${a} ${b} ${c} ${d} ${x0} ${y0})`);
          // One viewBox unit is 1cqw of the cabinet, so the plane uses the same matrix.
          plane.style.transform = `translate(${x0}cqw,${y0}cqw) matrix(${a},${b},${c},${d},0,0) translate(10cqw,${screenY}cqw)`;
        }
      }
      plane.style.visibility = visible[2] ? '' : 'hidden';
      monitor.content.style.display = visible[2] ? '' : 'none';
      side.style.display = sideVisible ? '' : 'none';
      sidePanel.setAttribute('d','M'+near.join('L')+'Z');
      const origin = project(sin >= 0 ? 0 : 100,0,39);
      vents.setAttribute('transform',`matrix(${-sin} ${-pitch*cos} 0 1 ${origin[0]} ${origin[1]})`);
    };
  }
  const portrait = matchMedia('(max-width:700px) and (orientation:portrait)');
  const motionOn = () => document.documentElement.classList.contains('crt-enabled');
  function selectTVGame(zone,index) {
    const focusedScreen = zone.items.some(item => item.contains(document.activeElement));
    const changed = zone.selected !== undefined && zone.selected !== index;
    zone.selected = index;
    zone.items.forEach((item,i) => {
      item.hidden = i !== index;
      zone.buttons[i].setAttribute('aria-pressed',String(i === index));
    });
    if (focusedScreen) zone.items[index].querySelector('a').focus({preventScroll:true});
    const animate = changed && motionOn();
    setTVTitle(zone,zone.items[index].querySelector('a').getAttribute('aria-label'),animate && portrait.matches);
    if (animate) { flipChannel(zone,zone.items[index]); zone.signal?.kick(5); }
    else if (changed) zone.signal?.refresh();
  }

  // A channel change: the new picture opens from a bright scan line through a burst of static.
  function flipChannel(zone,item) {
    zone.flips?.forEach(animation => animation.cancel());
    zone.flips = [
      item.animate([
        {transform:'scaleY(.012)',filter:'brightness(4)'},
        {transform:'scaleY(1.035)',filter:'brightness(1.35)',offset:.55},
        {transform:'none',filter:'none'}
      ],{duration:300,easing:'cubic-bezier(.2,.75,.25,1)'}),
      zone.noise.animate([{opacity:.9},{opacity:.55,offset:.45},{opacity:0}],{duration:260,easing:'ease-in'}),
      zone.noise.animate([{backgroundPosition:'0 0'},{backgroundPosition:'-131px 77px'}],{duration:260,easing:'steps(7,end)'})
    ];
  }

  // The portrait title resolves from shuffled glyphs into the work's own name.
  const glyphs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  function setTVTitle(zone,text,animate) {
    cancelAnimationFrame(zone.titleFrame);
    if (!animate) { zone.title.textContent = text; return; }
    const start = performance.now();
    const frame = now => {
      const t = (now-start)/320;
      let out = '';
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        out += /\s/.test(ch) || t > .25+.75*i/text.length ? ch : glyphs[Math.random()*glyphs.length|0];
      }
      zone.title.textContent = out;
      if (t < 1) zone.titleFrame = requestAnimationFrame(frame);
    };
    zone.titleFrame = requestAnimationFrame(frame);
  }

  let noiseTile;
  function makeNoiseTile() {
    const size = 160, canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d'), image = context.createImageData(size,size);
    for (let y = 0; y < size; y++) {
      const band = Math.random() < .08 ? 70 : 0; // occasional bright roll lines
      for (let x = 0; x < size; x++) {
        const v = Math.min(255,(Math.random()*200|0)+band), i = (y*size+x)*4;
        image.data[i] = image.data[i+1] = image.data[i+2] = v; image.data[i+3] = 255;
      }
    }
    context.putImageData(image,0,0);
    return canvas.toDataURL();
  }

  // Touch taps and swipes change the picture at once; the cursor glides after it.
  function goToChannel(zone,index,immediate) {
    index = Math.max(0,Math.min(zone.items.length-1,index));
    if (reduce.matches) { resetTVSelector(zone,index); return; }
    const from = zone.flight ? zone.flight.to : zone.selected;
    scrollTo({top:scrollY+zone.el.getBoundingClientRect().top-navHeight+(index+.3)*zone.step,behavior:'instant'});
    if (immediate && index !== from) {
      zone.guide = index;
      zone.strip.style.setProperty('--guide',index);
      zone.flight = {from:zone.selected,to:index,start:performance.now()-100};
      selectTVGame(zone,index);
    }
    queueUpdate();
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
      button.addEventListener('click',event => goToChannel(zone,index,event.pointerType && event.pointerType !== 'mouse'));
      strip.append(button);
      return button;
    });
    for (const type of ['guide','cursor']) {
      const arrow = svgNode('svg',{class:'tv-arrow tv-'+type,viewBox:'0 0 20 16','aria-hidden':'true'});
      arrow.append(svgNode('path',{d:'M2 2H18L10 14Z'}));
      strip.append(arrow);
    }
    const title = document.createElement('p');
    title.className = 'tv-title';
    title.setAttribute('aria-hidden','true');
    const noise = document.createElement('div');
    noise.className = 'tv-static';
    noise.setAttribute('aria-hidden','true');
    noiseTile ||= makeNoiseTile();
    noise.style.backgroundImage = `url(${noiseTile})`;
    screen.append(noise);
    stage.append(title,mount,strip);
    zone.el.append(stage);
    zone.stage = stage;
    zone.strip = strip;
    zone.screen = screen;
    zone.title = title;
    zone.noise = noise;
    // A sideways swipe across the set changes the channel; vertical drags still scroll the page.
    mount.addEventListener('pointerdown',event => {
      if (event.pointerType === 'mouse') return;
      zone.swipe = {x:event.clientX,y:event.clientY,id:event.pointerId};
    },{passive:true});
    mount.addEventListener('pointermove',event => {
      const swipe = zone.swipe;
      if (!swipe || event.pointerId !== swipe.id) return;
      const dx = event.clientX-swipe.x, dy = event.clientY-swipe.y;
      if (Math.abs(dx) < 36 || Math.abs(dx) < 1.5*Math.abs(dy)) return;
      zone.swipe = null;
      zone.swiped = performance.now();
      const from = zone.flight ? zone.flight.to : zone.selected;
      goToChannel(zone,from+(dx < 0 ? 1 : -1),true);
    },{passive:true});
    for (const type of ['pointerup','pointercancel']) mount.addEventListener(type,() => { zone.swipe = null; });
    mount.addEventListener('click',event => {
      if (performance.now()-(zone.swiped || 0) < 600) { event.preventDefault(); event.stopPropagation(); }
    },true);
    resetTVSelector(zone,0);
    zone.signal = window.ArcadeSignal(stage,{
      contour,glass:() => zone.glassNow,moving:motionOn,
      source() {
        const item = zone.items[zone.selected], film = item.querySelector('canvas'), still = item.querySelector('img');
        if (film?.width > 1 && item.querySelector('.attract-ready')) return film;
        // Nothing until a picture has loaded: a band keeps its first copy for its whole trip.
        return [still,zone.buttons[zone.selected].querySelector('img')].find(image => image.complete && image.naturalWidth);
      }
    });
    stage.addEventListener('load',() => zone.signal.wake(),true);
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
      const {to,start} = zone.flight, from = zone.flight.from ?? zone.selected;
      const t = clamp((now-start-100)/420);
      zone.strip.style.setProperty('--cursor',from+(to-from)*ease(t));
      zone.strip.style.setProperty('--lift',(-12*Math.sin(Math.PI*t))+'px');
      if (t === 1) {
        if (zone.selected !== to) selectTVGame(zone,to);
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
      state.cityStage = stage;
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
  // The TV hand-off: past the last channel the set flies at the viewer until its glass is
  // the whole stage, and the city street (stuck beneath) is revealed through that glass.
  function measureGlass(zone) {
    zone.screen.style.transform = '';
    const stage = zone.stage.getBoundingClientRect(), box = zone.screen.getBoundingClientRect();
    const glass = {x:box.left-stage.left+box.width*.106667,y:box.top-stage.top+box.height*.080952,w:box.width*.786667,h:box.height*.842857};
    zone.glass = glass;
    zone.stageSize = [stage.width,stage.height];
    // Cover the stage even at the contour's rounded corners.
    zone.zoomScale = Math.max(stage.width/glass.w,stage.height/glass.h)*1.14;
    zone.screen.style.transformOrigin = `${glass.x+glass.w/2-(box.left-stage.left)}px ${glass.y+glass.h/2-(box.top-stage.top)}px`;
    zone.handoff = undefined;
    drawHandoff(zone,0);
    zone.signal.resize();
  }
  function drawHandoff(zone,p) {
    if (!zone.glass || p === zone.handoff) return;
    zone.handoff = p;
    const g = zone.glass, [width,height] = zone.stageSize;
    const e = ease(p), scale = zone.zoomScale**e;
    const tx = (width/2-(g.x+g.w/2))*e, ty = (height/2-(g.y+g.h/2))*e;
    zone.screen.style.transform = p ? `translate(${tx}px,${ty}px) scale(${scale})` : '';
    const fade = p ? String(Math.max(0,1-p*4)) : '';
    zone.strip.style.opacity = zone.title.style.opacity = fade;
    zone.stage.classList.toggle('tv-handoff',p > 0);
    zone.glassNow = {x:g.x+g.w/2+tx-g.w*scale/2,y:g.y+g.h/2+ty-g.h*scale/2,w:g.w*scale,h:g.h*scale};
    if (!motionOn()) zone.signal?.wake();
  }
  function glassPath({x,y,w,h}) {
    return `path("${contour.map(([command,...n]) => command+n.map((v,i) => (i%2 ? y+v*h : x+v*w).toFixed(1)).join(' ')).join('')}Z")`;
  }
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
        // Portrait phones let the machines ride the page scroll; elsewhere each one rises at
        // its own pace, set here as one transform per machine (no inherited variable).
        zone.native = portrait.matches && !reduce.matches;
        zone.paces = zone.items.map(item => Number(getComputedStyle(item).getPropertyValue('--pace')));
        zone.items.forEach(item => { item.style.transform = ''; });
        zone.lastDistance = undefined;
        zone.drawings.forEach((draw,i) => draw(zone.angles[i][0]));
        // Include the projected bottom corners when measuring the last cabinet to clear the nav.
        zone.travel = Math.ceil(Math.max(...zone.items.map(item => {
          const speed = zone.paces[zone.items.indexOf(item)];
          return (item.offsetTop + item.offsetHeight + item.offsetWidth*.1 + 8) / speed;
        })));
        // On phones the runway ends at the last machine, so the pinned sign leaves with it
        // rather than hanging alone while the machines climb out under the nav.
        if (zone.native) zone.travel = Math.max(0,zone.travel - zone.el.offsetHeight);
        runway.style.setProperty('--exit-distance',zone.travel+'px');
        zone.span = zone.native ? zone.el.offsetHeight : hero.offsetHeight;
        zone.runwayTop = runway.getBoundingClientRect().top+scrollY;
      }
      if (zone.city) {
        zone.travel = (zone.items.length + .2) * Math.max(380,(zone.cityStage.clientHeight+navHeight)*.64);
        // With the hand-off, the street sticks while the TV is still zooming: it overlaps the
        // TV section by one stage plus the zoom, and its camera starts a little behind zero.
        const tv = reduce.matches ? null : zones.find(other => other.zoom);
        zone.lead = tv ? tv.zoom : 0;
        zone.el.classList.toggle('has-handoff',Boolean(tv));
        zone.el.style.marginTop = tv ? -(tv.stage.clientHeight+tv.zoom)+'px' : '';
        zone.el.style.setProperty('--travel',(zone.travel+zone.lead)+'px');
        if (!tv) Object.assign(zone.cityStage.style,{visibility:'',clipPath:'',opacity:''});
        zone.city.resize();
      }
      if (zone.stage) {
        // Touch screens get a shorter channel dial: about half a screen per game.
        zone.step = coarse.matches ? Math.max(380,zone.stage.clientHeight*.6) : Math.max(600,zone.stage.clientHeight*1.18);
        zone.channelTravel = (zone.items.length-1+.85)*zone.step;
        zone.zoom = reduce.matches || !zones.some(other => other.city) ? 0 : Math.round(zone.stage.clientHeight*.9);
        zone.travel = zone.channelTravel+zone.zoom;
        measureGlass(zone);
        if (reduce.matches) resetTVSelector(zone,zone.selected);
        zone.el.style.setProperty('--travel',zone.travel+'px');
      }
    }
    update();
  }
  // Reads happen in update() before any writes, so a frame never forces a second layout.
  function drawZone(zone,rect) {
    if (zone.kind === 'entry') {
      const distance = Math.min(zone.travel,Math.max(0,scrollY+navHeight-zone.runwayTop));
      if (distance === zone.lastDistance) return;
      zone.lastDistance = distance;
      if (!zone.native) zone.items.forEach((item,i) => { item.style.transform = `translateY(${-distance*zone.paces[i]}px)`; });
      const rise = clamp(distance/zone.span);
      drawTitleDepth(zone.native ? 0 : rise);
      zone.drawings.forEach((draw,i) => {
        const [start,turn] = zone.angles[i];
        draw(start+turn*rise);
      });
      return;
    }
    if (rect.bottom < 0 || rect.top > innerHeight) {
      if (zone.stage) drawHandoff(zone,rect.bottom < 0 ? 1 : 0);
      if (zone.stage) {
        const index = rect.bottom < 0 ? zone.items.length-1 : 0;
        if (zone.selected !== index || zone.guide !== index || zone.flight) resetTVSelector(zone,index);
      }
      return;
    }
    if (zone.city) {
      if (zone.lead) {
        // Until the street sticks it is hidden under the TV; then it shows through the glass.
        const stuck = rect.top <= navHeight+.5;
        const tv = zones.find(other => other.zoom);
        const p = stuck ? tv.handoff ?? 1 : 0;
        const style = zone.cityStage.style;
        style.visibility = stuck ? '' : 'hidden';
        style.opacity = stuck && p < .12 ? String(p/.12) : '';
        style.clipPath = stuck && p < 1 ? glassPath(tv.glassNow) : '';
        if (!stuck) return;
      }
      zone.city.draw(Math.min(1,(navHeight-rect.top-zone.lead)/zone.travel));
    } else if (zone.stage) {
      const distance = navHeight-rect.top;
      if (zone.zoom) drawHandoff(zone,clamp((distance-zone.channelTravel)/zone.zoom));
      drawTVSelector(zone,Math.min(distance,zone.channelTravel));
    }
  }
  function update() {
    queued = false;
    // Reveal the same fraction of the small letters that the nav has cropped from the large ones.
    const sign = marquee.getBoundingClientRect();
    const rects = zones.map(zone => zone.kind === 'entry' ? null : zone.el.getBoundingClientRect());
    const cropped = clamp((navHeight-sign.top) / Math.max(1,sign.height));
    const visible = reduce.matches ? Number(cropped === 1) : cropped;
    dock.style.setProperty('--dock-hidden',String(1-visible));
    if (!reduce.matches) zones.forEach((zone,i) => drawZone(zone,rects[i]));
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
      scrollTo({top:scrollY + zone.el.getBoundingClientRect().top - navHeight + (zone.lead || 0) + progress*zone.travel,behavior:'instant'});
      update();
      return;
    }
    if (!zone.stage) {
      item.scrollIntoView({block:'center',behavior:'instant'});
      update();
    }
  }
  addEventListener('scroll',queueUpdate,{passive:true});
  // Phone toolbars resize the window as they collapse on the first scroll. Layout uses svh, so a
  // height-only change on a touch screen needs no re-measure (and must not stall that scroll).
  let measuredWidth = innerWidth;
  addEventListener('resize',() => {
    if (coarse.matches && innerWidth === measuredWidth) return;
    measuredWidth = innerWidth;
    measure();
  });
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
    zones.forEach(zone => zone.signal?.wake());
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
