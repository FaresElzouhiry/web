/* SPORT BARBECUE — 3D helpers shared by the models: the real extruded logo, point sampling, camera rig, adaptive sharpness, GLSL noise. */
window.SB3D = (() => {
  'use strict';
  const L3 = window.LOGO3D;
  const aspect = L3.a;
  // Contours → canvas path (y down, 0..1000 of height) so nothing depends on loading an image
  const toPath = (ctx, scale, ox, oy) => {
    L3.parts.forEach((part) => part.forEach((loop) => {
      for (let i = 0; i < loop.length; i += 2) {
        const x = loop[i] * scale + ox, y = loop[i + 1] * scale + oy;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
    }));
  };
  const shapes = (THREE) => {
    const out = [];
    const area = (l) => { let a = 0; for (let i = 0; i < l.length; i += 2) { const j = (i + 2) % l.length; a += l[i] * l[j + 1] - l[j] * l[i + 1]; } return a / 2; };
    const pts = (l) => { const o = []; for (let i = 0; i < l.length; i += 2) o.push(new THREE.Vector2((l[i] - aspect * 500) / 1000, (500 - l[i + 1]) / 1000)); return o; };
    L3.parts.forEach((part) => {
      const [outer, ...holes] = part;
      let op = pts(outer);
      if (THREE.ShapeUtils.isClockWise(op)) op = op.reverse();
      const sh = new THREE.Shape(op);
      holes.forEach((h) => { if (Math.abs(area(h)) > 200) { let hp = pts(h); if (!THREE.ShapeUtils.isClockWise(hp)) hp = hp.reverse(); sh.holes.push(new THREE.Path(hp)); } });
      out.push(sh);
    });
    return out;
  };
  // Colour map decoded from the traced logo (a DataTexture, so it also works when the page is opened from disk)
  const logoMap = (THREE, emissive) => {
    const { w, h, d } = L3.map;
    const bin = atob(d), data = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const s = ((h - 1 - y) * w + x) * 3, t = (y * w + x) * 4;
      let r = bin.charCodeAt(s), g = bin.charCodeAt(s + 1), b = bin.charCodeAt(s + 2);
      if (emissive) { const k = Math.min(1, Math.max(0, (r - 70) / 120)); r *= k; g *= k; b *= k; }
      data[t] = r; data[t + 1] = g; data[t + 2] = b; data[t + 3] = 255;
    }
    const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  };
  // Extruded flame mark, height 1 unit, centred on the origin, facing +z, UVs mapped to the logo's own colours
  const logoGeometry = (THREE, depth = 0.09, bevel = 0.012, seg = 3) => {
    const g = new THREE.ExtrudeGeometry(shapes(THREE), { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: seg, curveSegments: 4, steps: 1 });
    g.translate(0, 0, -depth / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + aspect / 2) / aspect, p.getY(i) + 0.5);
    uv.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  };
  const sampleCanvas = (draw, W, H, n, step = 1) => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { willReadFrequently: true });
    draw(x, W, H);
    const d = x.getImageData(0, 0, W, H).data, px = [];
    for (let j = 0; j < H; j += step) for (let i = 0; i < W; i += step) if (d[(j * W + i) * 4 + 3] > 120) px.push(i, j);
    const out = new Float32Array(n * 2), cnt = px.length / 2;
    for (let k = 0; k < n; k++) {
      const m = Math.floor(Math.random() * cnt);
      out[k * 2] = (px[m * 2] + Math.random() - W / 2) / H;
      out[k * 2 + 1] = (H / 2 - px[m * 2 + 1] - Math.random()) / H;
    }
    return out;
  };
  // Random points on the logo (x,y, height 1)
  const logoPoints = (n) => sampleCanvas((x, W, H) => { x.fillStyle = '#fff'; x.beginPath(); toPath(x, H / 1000, (W - aspect * H) / 2, 0); x.fill('evenodd'); }, 620, 620, n);
  const textPoints = (str, n, font = '800 300px Arial') => sampleCanvas((x, W, H) => { x.fillStyle = '#fff'; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'ltr'; x.fillText(str, W / 2, H / 2); }, 1400, 400, n);
  // Draw the vector logo into any 2D canvas (banners, screens) without loading an image
  const drawLogo = (x, cx, cy, h, fill) => { x.save(); x.fillStyle = fill; x.beginPath(); toPath(x, h / 1000, cx - aspect * h / 2, cy - h / 2); x.fill('evenodd'); x.restore(); };

  // Keeps rendering sharp, stepping the resolution down only if the machine can't hold the frame rate
  const sharp = (renderer, composer, max = 2) => {
    let r = Math.min(window.devicePixelRatio || 1, max), acc = 0, frames = 0, low = 0;
    const set = () => { renderer.setPixelRatio(r); if (composer) composer.setPixelRatio(r); };
    set();
    return (dt) => {
      acc += dt; frames++;
      if (acc < 1.2) return;
      const fps = frames / acc; acc = 0; frames = 0;
      if (document.hidden) return;
      if (fps < 34) { if (++low > 1 && r > 0.8) { r = Math.max(0.8, r * 0.82); set(); low = 0; } } else low = 0;
    };
  };
  // Eased camera that travels between keyframes {p:[x,y,z], t:[x,y,z], fov?} and leans toward the pointer
  const rig = (THREE, camera, { ease = 0.035, sway = [0.6, 0.35] } = {}) => {
    const p = camera.position.clone(), t = new THREE.Vector3(), gp = p.clone(), gt = t.clone(), side = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3();
    let fov = camera.fov, gf = fov, mx = 0, my = 0;
    return {
      to(k, snap) { gp.set(...k.p); gt.set(...k.t); if (k.fov) gf = k.fov; if (snap) { p.copy(gp); t.copy(gt); fov = gf; } },
      update(dt) {
        const f = 1 - Math.pow(1 - ease, dt * 60);
        p.lerp(gp, f); t.lerp(gt, f); fov += (gf - fov) * f;
        const l = window.SBM.look;
        mx += (l.x - mx) * 0.04; my += (l.y - my) * 0.04;
        fwd.subVectors(t, p).normalize(); side.crossVectors(fwd, up).normalize();
        camera.position.copy(p).addScaledVector(side, mx * sway[0]).addScaledVector(up, -my * sway[1]);
        camera.lookAt(t);
        if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
      },
      get velocity() { return p.distanceTo(gp); }
    };
  };
  const noise = /* glsl */`
    vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}vec4 tis(vec4 r){return 1.79284291400159-.85373472095314*r;}
    float snoise(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=mod289(i);vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);vec4 norm=tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}
    float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*snoise(p);p*=2.02;a*=.5;}return s;}`;
  // Soft round sprite texture drawn on a canvas
  const puff = (THREE, size = 128, inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d'), g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, inner); g.addColorStop(1, outer);
    x.fillStyle = g; x.fillRect(0, 0, size, size);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  // Keeps one bad pixel (NaN / infinity from HDR shaders) from blacking out the whole frame through the bloom blur
  const safeShader = {
    uniforms: { tDiffuse: { value: null } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec4 c=texture2D(tDiffuse,vUv); if(!(c.r==c.r)||!(c.g==c.g)||!(c.b==c.b)||!(c.a==c.a)) c=vec4(0.,0.,0.,1.); gl_FragColor=min(max(c,vec4(0.)),vec4(16.)); }'
  };
  const hasGL = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (_) { return false; } };
  return { safeShader, aspect, shapes, logoMap, logoGeometry, logoPoints, textPoints, sampleCanvas, drawLogo, sharp, rig, noise, puff, hasGL };
})();
