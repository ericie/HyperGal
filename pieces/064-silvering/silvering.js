(() => {
  'use strict';
  const canvas = document.querySelector('canvas');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true });
  if (!gl) return;

  const tau = Math.PI * 2;
  const room = [20, 10.8, 26];
  let seed = 648621;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function orbit(a) {
    return [
      5.7*Math.sin(a) + .96*Math.sin(2*a+4),
      -.48 + 1.14*Math.sin(2*a+1.8) + .32*Math.cos(a),
      8.54*Math.cos(a) + .96*Math.sin(2*a-4)
    ];
  }

  const lamps = [];
  const path = Array.from({length: 360}, (_, i) => orbit(i*tau/360));
  // A loose scattering sets the scale in the gaps between denser shoals.
  // Each group has its own center, spread and number of spheres.
  const groups = [
    {count: 90},
    {count: 110, center: [-5.1,1.2,-6.1], spread: [3.5,1.7,2.6]},
    {count: 90, center: [4.8,-1.7,-3.5], spread: [2.1,1.3,4.3]},
    {count: 105, center: [3.1,2.1,7.6], spread: [3.6,1.2,2.5]},
    {count: 55, center: [-6.2,-2.3,5.2], spread: [1.7,1.2,2.8]}
  ];
  function gaussian() {
    return Math.sqrt(-2*Math.log(1-random())) * Math.cos(tau*random());
  }
  for (const {count,center,spread} of groups) {
    let placed=0;
    for (let attempt=0; placed<count && attempt<count*50; attempt++) {
      const r=.19+.32*random()**1.4;
      const point=room.map((size,i) => center
        ? center[i]+spread[i]*gaussian()
        : (random()-.5)*(size-2*r));
      if (point.some((v,i) => Math.abs(v)+r+.04>room[i]/2)) continue;
      const [x,y,z]=point;
      if (path.some(p => Math.hypot(p[0]-x,p[1]-y,p[2]-z)<r+.7)) continue;
      if (lamps.some(([u,v,w,r2]) => Math.hypot(u-x,v-y,w-z)<r+r2+.12)) continue;
      lamps.push([x,y,z,r,random()*tau]);
      placed++;
    }
  }
  const centerDistance = ([x,y,z]) => x*x + y*y + z*z;
  const subject = lamps.reduce((a,b) => centerDistance(a) < centerDistance(b) ? a : b);

  const instances = [];
  const distant = [];
  const parity = n => Math.abs(n) % 2 ? -1 : 1;
  for (let i = -2; i <= 2; i++) {
    for (let j = -4; j <= 4; j++) {
      for (let k = -2; k <= 2; k++) {
        const near = Math.abs(i)<=1 && Math.abs(j)<=2 && Math.abs(k)<=1;
        const batch = near ? instances : distant;
        const gain = .9 ** (Math.abs(i) + Math.abs(k)) * .86 ** Math.abs(j);
        for (const [x,y,z,r,phase] of lamps) {
          batch.push([i*room[0]+parity(i)*x, j*room[1]+parity(j)*y,
            k*room[2]+parity(k)*z, r, phase, gain, parity(i), parity(j), parity(k)]);
        }
      }
    }
  }

  // An angular map of the actual array supplies the lights seen through
  // the curved glass and in its outer specular reflection.
  function environment() {
    const image = document.createElement('canvas');
    image.width = 1024;
    image.height = 512;
    const ctx = image.getContext('2d');
    const wash = ctx.createLinearGradient(0,0,0,512);
    ['#090b16','#141b2b','#465368','#161e30','#0d111b'].forEach((c,i) => wash.addColorStop(i/4,c));
    ctx.fillStyle = wash;
    ctx.fillRect(0,0,1024,512);
    const distances = new Map(instances.map(p => [p, Math.hypot(p[0],p[1],p[2])]));
    const sorted = instances.slice().sort((a,b) => distances.get(b)-distances.get(a));
    for (const [x,y,z,r,phase,gain] of sorted) {
      const d = Math.hypot(x,y,z);
      const u = (Math.atan2(z,x)/tau+.5)*1024;
      const v = (.5-Math.asin(y/d)/Math.PI)*512;
      const h = Math.min(36,r/d*163), w = h*d/Math.max(.5, Math.hypot(x,z));
      ctx.globalAlpha = .5+.5*gain;
      for (const offset of [0, u<512 ? 1024 : -1024]) {
        if (u+offset+w < 0 || u+offset-w > 1024) continue;
        ctx.fillStyle = '#293246';
        ctx.beginPath(); ctx.ellipse(u+offset,v,w,h,0,0,tau); ctx.fill();
        ctx.strokeStyle = '#c4d6f0'; ctx.lineWidth = Math.min(1.2,h*.22); ctx.stroke();
        for (let i=0; i<14; i++) {
          const a = i*2.4+phase, rad = Math.sqrt((i+.25)/14);
          const px=u+offset+Math.cos(a)*rad*w, py=v+Math.sin(a)*rad*h;
          ctx.fillStyle = i%4 ? '#c7ddf0' : '#ffeed2';
          ctx.beginPath();
          ctx.ellipse(px,py,Math.max(.39,w*.115),Math.max(.39,h*.074),a,0,tau);
          ctx.fill();
        }
      }
    }
    return image;
  }

  // A tile of bent silver filament with luminous inclusions. Two refracted
  // layers slide across one another as the viewing angle changes.
  function inclusions() {
    const image = document.createElement('canvas');
    image.width = image.height = 512;
    const ctx = image.getContext('2d');
    ctx.fillStyle = '#090d16'; ctx.fillRect(0,0,512,512);
    const hues = ['#edf7ff','#c6cefa','#91c5f7','#fcf3cf','#8ce3da','#d7addd'];
    for (let strand=0; strand<125; strand++) {
      let x=random()*512, y=random()*512, a=random()*tau;
      const bend=(random()-.5)*.7;
      for (let i=0; i<18; i++) {
        const len=2+random()*8, nx=x+Math.cos(a)*len, ny=y+Math.sin(a)*len;
        for (const ox of [-512,0,512]) for (const oy of [-512,0,512]) {
          const u=x+ox, v=y+oy;
          if (u < -14 || v < -14 || u > 526 || v > 526) continue;
          ctx.globalAlpha=.15+random()*.4;
          ctx.lineWidth=.4+random()*1.1;
          ctx.strokeStyle=hues[strand%6];
          ctx.beginPath(); ctx.moveTo(u,v); ctx.quadraticCurveTo(u+Math.cos(a+.3)*len*.5,v+Math.sin(a+.3)*len*.5,nx+ox,ny+oy); ctx.stroke();
          const s=.5+random()**3*3.8;
          ctx.globalAlpha=.3+random()*.65;
          ctx.fillStyle=hues[(strand+i)%6];
          ctx.beginPath(); ctx.moveTo(u-s,v); ctx.lineTo(u,v-s*.7); ctx.lineTo(u+s*.6,v); ctx.lineTo(u,v+s); ctx.fill();
        }
        x=(nx+512)%512; y=(ny+512)%512; a+=bend+(random()-.5)*1.3;
      }
    }
    return image;
  }

  function texture(unit, image) {
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  }
  texture(0,environment());
  texture(1,inclusions());

  const uniforms = `
    uniform vec3 eye, right, up, forward;
    uniform vec2 lens;
    uniform float time;
    const vec3 roomSize=vec3(${room.join(', ')});
    vec3 foldRoom(vec3 p) {
      return roomSize*.5-abs(mod(p+roomSize*.5,2.*roomSize)-roomSize);
    }
    // All the light comes from one traveling front in room coordinates.
    // Every image of the room folds back into that same light field.
    float arrival(vec3 p) {
      vec3 q=2.*foldRoom(p)/roomSize;
      return dot(q,vec3(.50,.32,.39))+.12*sin(q.z*2.+q.x);
    }
    vec3 roomLight(float delay) {
      const vec3 colors[4]=vec3[4](vec3(.25,1.,.86),vec3(1.,.51,.38),
                                    vec3(.67,.5,1.),vec3(1.,.84,.45));
      float beat=mod(time*.16+.46-delay,4.);
      int i=int(floor(beat));
      return mix(colors[i],colors[(i+1)%4],smoothstep(.16,.84,fract(beat)));
    }
    vec4 project(vec3 p) {
      vec3 delta=p-eye;
      float z=dot(delta,forward);
      return vec4(vec2(dot(delta,right),dot(delta,up))*lens, 1.001*z-.08, z);
    }`;
  function program(vertex, fragment) {
    const p=gl.createProgram();
    for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const s=gl.createShader(type);
      gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+uniforms+source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p,s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const names=['eye','right','up','forward','lens','time','panorama','filament'];
    return {p, loc:Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(p,n)]))};
  }

  const attributes = `
    layout(location=0) in vec2 corner;
    layout(location=1) in vec4 sphere;
    layout(location=2) in vec2 lamp;
    layout(location=3) in vec3 flip;
    flat out vec3 wash;
    flat out float wave;
    void illuminate() {
      float delay=arrival(sphere.xyz);
      wash=roomLight(delay);
      wave=.55+.32*cos(6.283185*(time*.16+.46-delay-.5));
    }`;
  const glass = program(attributes+`
    out vec3 plane,center,signs;
    out vec4 detail;
    void main() {
      center=sphere.xyz;
      vec3 toward=normalize(eye-center);
      vec3 side=normalize(cross(vec3(0,1,0),toward));
      vec3 vertical=cross(toward,side);
      plane=center+(side*corner.x+vertical*corner.y)*sphere.w*1.32;
      detail=vec4(sphere.w,lamp.x,lamp.y,length(center-eye));
      signs=flip;
      illuminate();
      gl_Position=project(plane);
    }`,`
    uniform sampler2D panorama,filament;
    flat in vec3 wash;
    flat in float wave;
    in vec3 plane,center,signs;
    in vec4 detail;
    out vec4 color;
    vec2 angular(vec3 v) {
      return vec2(.5+atan(v.z,v.x)/6.283185,.5-asin(clamp(v.y,-1.,1.))/3.14159);
    }
    void main() {
      vec3 ray=normalize(plane-eye), toCenter=center-eye;
      float r=detail.x, phase=detail.y;
      vec3 perpendicular=cross(ray,toCenter)/r;
      float h=1.-dot(perpendicular,perpendicular);
      if (h<0.) discard;
      vec3 surface=eye+ray*(dot(ray,toCenter)-r*sqrt(h));
      vec3 normal=normalize(surface-center)*signs;
      vec3 view=ray*signs;
      float facing=sqrt(h);
      vec3 reflected=reflect(view,normal);
      vec3 transmitted=refract(view,normal,.68);
      vec2 env=angular(reflected);
      vec3 exterior=texture(panorama,env).rgb;
      vec3 interior=texture(panorama,angular(normalize(transmitted-.19*normal))).rgb;
      vec3 back=normalize(normal+transmitted*(1.74*abs(dot(normal,transmitted))));
      vec2 uv=angular(back)*vec2(2.,1.)+vec2(phase*.32,phase*.17);
      vec3 fleck=texture(filament,uv).rgb;
      vec3 nearFleck=texture(filament,angular(normal)*vec2(2.,1.)+phase*.25).rgb;
      float flicker=.5+.5*sin(uv.x*67.+phase)*sin(uv.y*79.);
      vec3 silver=vec3(.68,.8,1.);
      vec3 c=interior*(.49+.34*wave)+exterior*(.32+.84*pow(1.-facing,2.));
      c+=fleck*(.65+wave*.85+flicker*1.15)+nearFleck*(.26+.6*flicker);
      c+=silver*(.035+.075*wave+.27*pow(1.-facing,3.));
      // Two interfaces of the glass catch the light at different angles.
      float band=exp(-pow((facing-.235)*14.,2.));
      c+=band*(.14+.32*exterior)*(.66+.34*cos(vec3(0,2,4)+normal.y*4.+phase));
      // Color the light inside the glass. Surface glints still catch white.
      c*=mix(vec3(1.),wash,.58)*1.22;
      float spec=dot(reflected,normalize(vec3(-.44,.68,.58)));
      c+=vec3(.88,.93,1.)*(pow(max(spec,0.),34.)*.4+pow(max(spec,0.),340.)*1.7);
      // Small, dispersed facets catch a highlight only at grazing angles.
      vec2 cell=floor(uv*38.);
      float hash=fract(sin(dot(cell,vec2(12.99,78.23)))*4375.45);
      vec2 spark=abs(fract(uv*38.)-.5);
      float glint=pow(max(0.,sin(hash*63.+reflected.y*3.)),8.);
      float star=exp(-32.*length(spark))+exp(-85.*min(spark.x,spark.y)-9.*max(spark.x,spark.y));
      c+=vec3(1.,.92,.83)*star*glint*smoothstep(.78,.92,hash)*2.8*(1.-smoothstep(.025,.19,length(fwidth(uv*38.))));
      c*=.68+wave*.53;
      c+=fleck.b*vec3(.6,.19,.05)*pow(.5+.5*sin(uv.y*24.+phase),3.);
      float distanceFade=detail.z*exp(-.008*detail.w);
      color=vec4(mix(vec3(.125,.158,.214),c,distanceFade),1);
      vec4 clip=project(surface);
      gl_FragDepth=clip.z/clip.w*.5+.5;
    }`);

  // Beyond the detailed glass, small reflected lamps only subtend a few
  // pixels. A single quad retains their parallax, falloff and light phase.
  const farGlass = program(attributes+`
    out vec2 disk;
    out vec2 light;
    void main(){
      disk=corner;
      vec3 p=sphere.xyz+(right*corner.x+up*corner.y)*sphere.w;
      illuminate();
      light=vec2(lamp.y*exp(-.005*length(eye-p)),wave);
      gl_Position=project(p);
    }`,`
    in vec2 disk,light;
    flat in vec3 wash;
    out vec4 color;
    void main(){
      float r=length(disk);
      if(r>1.) discard;
      float value=.26+light.y*.48+.21*smoothstep(.6,1.,r);
      color=vec4(mix(vec3(.095,.12,.166),vec3(.88,.92,1.)*mix(vec3(1.),wash,.58)*value,light.x),1);
    }`);

  const aura = program(attributes+`
    out vec2 disk;
    out float strength;
    void main(){
      disk=corner;
      illuminate();
      strength=pow(wave,3.)*lamp.y*exp(-.06*length(eye-sphere.xyz));
      vec3 p=sphere.xyz+(right*corner.x+up*corner.y)*sphere.w*2.4;
      gl_Position=project(p);
    }`,`
    in vec2 disk;
    in float strength;
    flat in vec3 wash;
    out vec4 color;
    void main(){
      float r=dot(disk,disk);
      color=vec4(vec3(.66,.75,.93)*wash,strength*.17*exp(-4.8*r)*(1.-smoothstep(.55,1.,r)));
    }`);

  // Sample the illuminated air along each view ray. This continuous pass
  // carries the same front across the glass, its reflections and the gaps.
  const atmosphere = program(`
    layout(location=0) in vec2 corner;
    out vec2 screen;
    void main(){screen=corner; gl_Position=vec4(corner,0,1);}`,`
    in vec2 screen;
    out vec4 color;
    void main(){
      vec3 ray=normalize(forward+right*screen.x/lens.x+up*screen.y/lens.y);
      vec3 tint=vec3(0.);
      for(int i=0;i<4;i++){
        vec3 samplePoint=eye+ray*(3.+float(i)*4.);
        tint+=roomLight(arrival(samplePoint))*.25;
      }
      color=vec4(tint,.07+.04*tint.g);
    }`);

  function buffer(data) {
    const b=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,b);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  }
  function attribute(loc,size,stride,offset,divisor) {
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc,size,gl.FLOAT,false,stride,offset);
    gl.vertexAttribDivisor(loc,divisor);
  }
  buffer(new Float32Array([-1,-1,1,-1,-1,1,1,1]));
  attribute(0,2,0,0,0);
  function batch(data){
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,quad);
    attribute(0,2,0,0,0);
    buffer(new Float32Array(data.flat()));
    attribute(1,4,36,0,1);
    attribute(2,2,36,16,1);
    attribute(3,3,36,24,1);
    return vao;
  }
  const quad=gl.getParameter(gl.ARRAY_BUFFER_BINDING);
  const farBatch=batch(distant), nearBatch=batch(instances);
  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);

  let time=0, last=0, frame=0;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=motion.matches;
  function draw(){
    const phase=4.4+time*.105;
    const a=phase+.09*Math.sin(2*phase);
    const position=orbit(a);
    const ahead=orbit(a+.6);
    const focus=.1+.7*(.5+.5*Math.cos(2*a-.6))**2;
    const [dx,dy,dz]=ahead.map((v,i) => v+(subject[i]-v)*focus-position[i]);
    const yaw=Math.atan2(dx,dz);
    const pitch=Math.atan2(dy,Math.hypot(dx,dz));
    const s=Math.sin(yaw), c=Math.cos(yaw), cp=Math.cos(pitch), sp=Math.sin(pitch);
    const focal=1.72;
    function use({p,loc}){
      gl.useProgram(p);
      gl.uniform3fv(loc.eye,position);
      gl.uniform3f(loc.forward,s*cp,sp,c*cp);
      gl.uniform3f(loc.right,-c,0,s);
      gl.uniform3f(loc.up,-s*sp,cp,-c*sp);
      gl.uniform2f(loc.lens,focal*canvas.height/canvas.width,focal);
      gl.uniform1f(loc.time,time);
    }
    gl.clearColor(.105,.137,.197,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.bindVertexArray(farBatch);
    use(farGlass);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,distant.length);
    gl.bindVertexArray(nearBatch);
    use(glass);
    gl.uniform1i(glass.loc.panorama,0);
    gl.uniform1i(glass.loc.filament,1);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,instances.length);
    use(aura);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,instances.length);
    gl.depthMask(true);
    // The air contributes colored light and filters the scene behind it.
    gl.disable(gl.DEPTH_TEST);
    gl.blendFunc(gl.SRC_ALPHA,gl.SRC_COLOR);
    use(atmosphere);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
  }
  function resize(){
    const ratio=Math.min(devicePixelRatio,1.6,1700/Math.max(innerWidth,innerHeight));
    canvas.width=Math.max(1,Math.round(innerWidth*ratio));
    canvas.height=Math.max(1,Math.round(innerHeight*ratio));
    gl.viewport(0,0,canvas.width,canvas.height);
    draw();
  }
  function animate(now){
    if(last) time+=Math.min((now-last)/1000,.1);
    last=now;
    draw();
    frame=requestAnimationFrame(animate);
  }
  function playback(){
    cancelAnimationFrame(frame); last=0;
    if(!paused && !document.hidden) frame=requestAnimationFrame(animate);
  }
  function toggle(){ paused=!paused; playback(); }
  canvas.addEventListener('click',toggle);
  addEventListener('keydown',e=>{
    if(e.code==='Space' && !e.repeat){e.preventDefault(); toggle();}
  });
  motion.addEventListener('change',()=>{paused=motion.matches; playback();});
  document.addEventListener('visibilitychange',playback);
  addEventListener('resize',resize);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault(); cancelAnimationFrame(frame);});
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  resize(); playback();
})();
