/* EmpireOne hero — physically based serum bottles rendered with three.js.
   Amber glass dropper bottle (transmission + attenuation), frosted pump bottle and a
   clear dropper bottle on travertine. The amber dropper lifts out, a drop forms at the
   pipette tip, falls under gravity and beads on the stone, then the dropper returns.
   Falls back to the static photo if WebGL is unavailable. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const host = document.getElementById('hero3d');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}

if (host && webglOK()) init().catch((e) => console.warn('hero3d disabled:', e));

async function init() {
  // Let the label fonts load so the canvas text uses Fraunces / Inter.
  try {
    await Promise.race([
      Promise.all([document.fonts.load('italic 400 120px Fraunces'), document.fonts.load('400 120px Fraunces'), document.fonts.load('600 40px Inter')]),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  } catch (e) { /* use fallback fonts */ }

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.touchAction = 'pan-y';
  host.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.85;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const target = new THREE.Vector3(0, 1.62, 0);

  // ── Lights ───────────────────────────────────────────
  const key = new THREE.DirectionalLight(0xfff1e0, 2.6);
  key.position.set(-3.2, 6.5, 4.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 20 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 6;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffc690, 2.2);
  rim.position.set(2.6, 3.2, -4.5);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xe8eefc, 0.5);
  fill.position.set(4, 2, 5);
  scene.add(fill);

  const aniso = renderer.capabilities.getMaxAnisotropy();
  const rig = new THREE.Group();
  scene.add(rig);

  // ── Helpers ──────────────────────────────────────────
  const V = (x, y) => new THREE.Vector2(x, y);
  const lathe = (pts, seg = 96) => new THREE.LatheGeometry(pts, seg);
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    return t;
  }
  function boston({ R = 0.56, bodyTop = 1.05, neckR = 0.21, shoulder = 0.4, neckTop = 1.62, rr = 0.08 } = {}) {
    const p = [V(0, 0)];
    for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * Math.PI / 2; p.push(V(R - rr + rr * Math.cos(a), rr + rr * Math.sin(a))); }
    p.push(V(R, bodyTop));
    for (let i = 1; i <= 16; i++) { const a = (i / 16) * Math.PI / 2; p.push(V(neckR + (R - neckR) * Math.cos(a), bodyTop + shoulder * Math.sin(a))); }
    p.push(V(neckR, neckTop), V(0, neckTop));
    return p;
  }
  function liquidProfile({ R, fill, wall = 0.035, base = 0.045, rr = 0.07 }) {
    const r = R - wall;
    const p = [V(0, base)];
    for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * Math.PI / 2; p.push(V(r - rr + rr * Math.cos(a), base + rr + rr * Math.sin(a))); }
    p.push(V(r, fill), V(0, fill));
    return p;
  }
  function shadowy(o) { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; }

  // ── Materials ────────────────────────────────────────
  const amberGlass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, transmission: 1, thickness: 0.35, roughness: 0.04, ior: 1.5,
    attenuationColor: new THREE.Color(0x9c4a12), attenuationDistance: 0.32,
    specularIntensity: 1, clearcoat: 0.6, clearcoatRoughness: 0.08, envMapIntensity: 1.2,
  });
  const clearGlass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, transmission: 1, thickness: 0.3, roughness: 0.02, ior: 1.5,
    attenuationColor: new THREE.Color(0xe9f2ee), attenuationDistance: 2.5, clearcoat: 0.5, envMapIntensity: 1.2,
  });
  const frostedGlass = new THREE.MeshPhysicalMaterial({
    color: 0xf7f3ee, transmission: 1, thickness: 0.6, roughness: 0.42, ior: 1.5,
    attenuationColor: new THREE.Color(0xf0e6da), attenuationDistance: 3, envMapIntensity: 1,
  });
  const serum = new THREE.MeshPhysicalMaterial({ color: 0xc8691f, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.3, sheenColor: new THREE.Color(0xffb36b) });
  const hyaluronic = new THREE.MeshPhysicalMaterial({ color: 0xead6a4, roughness: 0.06, clearcoat: 1, transmission: 0 });
  const cream = new THREE.MeshPhysicalMaterial({ color: 0xece2d3, roughness: 0.55 });
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xd2a467, metalness: 1, roughness: 0.24, envMapIntensity: 1.3 });
  const rubber = new THREE.MeshPhysicalMaterial({ color: 0x1c1816, roughness: 0.52, sheen: 0.4, sheenColor: new THREE.Color(0x3a332e) });
  const matteBlack = new THREE.MeshPhysicalMaterial({ color: 0x151312, roughness: 0.38, clearcoat: 0.3 });
  const plastic = new THREE.MeshPhysicalMaterial({ color: 0xefe8de, roughness: 0.32, clearcoat: 0.25 });
  const pipetteGlass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0, metalness: 0, transparent: true, opacity: 0.28, envMapIntensity: 2, depthWrite: false });
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, transmission: 1, thickness: 0.18, roughness: 0, ior: 1.42,
    attenuationColor: new THREE.Color(0xc8661e), attenuationDistance: 0.12, clearcoat: 1, envMapIntensity: 1.5,
  });

  // Travertine texture
  const travertine = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#e7dccb'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const y = Math.random() * h, a = Math.random() * 0.12;
      g.fillStyle = Math.random() < 0.5 ? `rgba(196,176,148,${a})` : `rgba(250,244,234,${a + 0.05})`;
      g.fillRect(0, y, w, 1 + Math.random() * 5);
    }
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * w, y = Math.random() * h, rx = 1 + Math.random() * 7;
      g.fillStyle = `rgba(150,128,100,${0.12 + Math.random() * 0.25})`;
      g.beginPath(); g.ellipse(x, y, rx, rx * (0.25 + Math.random() * 0.3), 0, 0, Math.PI * 2); g.fill();
    }
  });
  travertine.wrapS = travertine.wrapT = THREE.RepeatWrapping;
  const stone = new THREE.MeshStandardMaterial({ map: travertine, roughness: 0.82, color: 0xd9cdbb });

  // ── Plinths ──────────────────────────────────────────
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 0.42, 160), stone);
  plinth.position.y = -0.21; plinth.receiveShadow = true; plinth.castShadow = true;
  rig.add(plinth);
  const block = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.5, 0.9, 4, 0.035), stone);
  block.position.set(1.38, 0.25, -0.62); block.castShadow = block.receiveShadow = true;
  rig.add(block);

  // Soft ground shadow under the plinth (sits on the page)
  const groundTex = canvasTex(256, 256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(0.55, 'rgba(0,0,0,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ map: groundTex, transparent: true, depthWrite: false, opacity: 0.6 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.43;
  rig.add(ground);

  // ── Labels ───────────────────────────────────────────
  function amberLabel() {
    return canvasTex(1600, 460, (g, w, h) => {
      g.fillStyle = '#f2eadc'; g.fillRect(0, 0, w, h);
      // paper grain
      for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(120,100,80,${Math.random() * 0.05})`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
      const cx = w / 2;
      g.fillStyle = '#231c17'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.font = '600 30px Inter, Helvetica, Arial'; letterSpaced(g, 'E M P I R E O N E', cx, 78);
      g.strokeStyle = 'rgba(35,28,23,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 140, 104); g.lineTo(cx + 140, 104); g.stroke();
      g.font = 'italic 400 118px Fraunces, Georgia, serif'; g.fillText('Vitamin C', cx, 228);
      g.font = '500 34px Inter, Helvetica, Arial'; g.fillStyle = '#9c4a12'; g.fillText('20% L-ASCORBIC ACID SERUM', cx, 292);
      g.fillStyle = '#5a4f46'; g.font = '400 28px Inter, Helvetica, Arial'; g.fillText('Brightening · Antioxidant', cx, 342);
      g.font = '500 26px Inter, Helvetica, Arial'; g.fillStyle = '#231c17'; g.fillText('30 ml  ·  1.0 fl oz', cx, 410);
      // edge rules
      g.fillStyle = '#231c17'; g.fillRect(0, 14, w, 3); g.fillRect(0, h - 17, w, 3);
    });
  }
  function letterSpaced(g, s, x, y) { g.fillText(s, x, y); }
  function printedLabel(lines, dark = true) {
    return canvasTex(1200, 600, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.textAlign = 'center';
      const ink = dark ? '#2b241f' : '#f5efe6';
      g.fillStyle = ink;
      g.font = '600 34px Inter, Helvetica, Arial'; g.fillText('E M P I R E O N E', w / 2, 150);
      g.font = 'italic 400 96px Fraunces, Georgia, serif'; g.fillText(lines[0], w / 2, 300);
      g.font = '500 34px Inter, Helvetica, Arial'; g.fillText(lines[1], w / 2, 372);
      g.font = '400 28px Inter, Helvetica, Arial'; g.globalAlpha = 0.75; g.fillText(lines[2], w / 2, 520);
    });
  }
  function paperLabel(lines) {
    return canvasTex(1200, 420, (g, w, h) => {
      g.fillStyle = '#fbfaf7'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#151312'; g.textAlign = 'center';
      g.font = '600 30px Inter, Helvetica, Arial'; g.fillText('E M P I R E O N E', w / 2, 80);
      g.font = '700 84px Inter, Helvetica, Arial'; g.fillText(lines[0], w / 2, 210);
      g.font = '500 36px Inter, Helvetica, Arial'; g.fillText(lines[1], w / 2, 280);
      g.font = '400 28px Inter, Helvetica, Arial'; g.fillStyle = '#555'; g.fillText(lines[2], w / 2, 370);
    });
  }
  function labelBand(r, h, y, arc, map, opts = {}) {
    const geo = new THREE.CylinderGeometry(r, r, h, 96, 1, true, -arc / 2, arc);
    const mat = new THREE.MeshPhysicalMaterial({ map, roughness: opts.roughness ?? 0.62, transparent: !!opts.transparent, alphaTest: opts.transparent ? 0.02 : 0, clearcoat: opts.clearcoat ?? 0, side: THREE.FrontSide });
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    return m;
  }

  // ── Dropper assembly ─────────────────────────────────
  function makeDropper({ collarMat, bulbMat, liquidMat, L = 1.2 }) {
    const g = new THREE.Group();
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.25, 0.26, 72), collarMat);
    collar.position.y = 0.13; g.add(collar);
    for (const y of [0.012, 0.248]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.247, 0.012, 12, 72), collarMat); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); }
    // knurling ridges
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.2, 0.012), collarMat);
      rib.position.set(Math.sin(a) * 0.25, 0.13, Math.cos(a) * 0.25); rib.rotation.y = a; g.add(rib);
    }
    const bp = [V(0, 0.26), V(0.2, 0.26), V(0.205, 0.285), V(0.2, 0.31), V(0.165, 0.345), V(0.155, 0.39), V(0.168, 0.47), V(0.18, 0.56), V(0.182, 0.62)];
    for (let i = 1; i <= 14; i++) { const a = (i / 14) * Math.PI / 2; bp.push(V(0.182 * Math.cos(a), 0.62 + 0.2 * Math.sin(a))); }
    const bulb = new THREE.Mesh(lathe(bp, 64), bulbMat); g.add(bulb);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, L, 32, 1, true), pipetteGlass);
    tube.position.y = -L / 2; tube.renderOrder = 2; g.add(tube);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.02, 0.13, 32, 1, true), pipetteGlass);
    tip.position.y = -(L + 0.065); tip.renderOrder = 2; g.add(tip);
    const colGeo = new THREE.CylinderGeometry(0.031, 0.031, 1, 24); colGeo.translate(0, 0.5, 0);
    const column = new THREE.Mesh(colGeo, liquidMat);
    column.position.y = -(L + 0.09); column.scale.y = 0.55; g.add(column);
    const tipFill = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.014, 0.1, 20), liquidMat);
    tipFill.position.y = -(L + 0.075); g.add(tipFill);
    shadowy(g);
    tube.castShadow = tip.castShadow = false;
    return { group: g, column, tipY: -(L + 0.13) };
  }

  // ── Amber Vitamin C dropper bottle (hero) ────────────
  const amber = new THREE.Group();
  amber.position.set(0, 0, 0.25);
  rig.add(amber);
  const tall = new THREE.Group(); tall.scale.y = 1.15; amber.add(tall);
  const amberBody = new THREE.Mesh(lathe(boston()), amberGlass);
  amberBody.castShadow = false; amberBody.receiveShadow = true;
  tall.add(amberBody);
  const amberLiquid = new THREE.Mesh(lathe(liquidProfile({ R: 0.56, fill: 0.98 })), serum);
  amberLiquid.castShadow = true; tall.add(amberLiquid);
  const lbl = labelBand(0.566, 0.6, 0.7, Math.PI * 1.15, amberLabel());
  lbl.castShadow = true; amber.add(lbl);
  const dropper = makeDropper({ collarMat: gold, bulbMat: rubber, liquidMat: serum, L: 1.44 });
  const REST = new THREE.Vector3(0, 1.72, 0);
  const REST_CLEAR = new THREE.Vector3(0, 1.48, 0);
  dropper.group.position.copy(REST);
  amber.add(dropper.group);

  // drop, bead, splash ring
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.075, 48, 32), dropMat);
  drop.visible = false; drop.castShadow = true; amber.add(drop);
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.11, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), dropMat);
  bead.visible = false; bead.castShadow = true; amber.add(bead);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xc8691f, transparent: true, opacity: 0, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 64), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.visible = false; amber.add(ring);

  // ── Frosted pump bottle (ceramide cream) ─────────────
  const pump = new THREE.Group();
  pump.position.set(-1.32, 0, -0.62);
  rig.add(pump);
  const pp = [V(0, 0)];
  for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * Math.PI / 2; pp.push(V(0.42 + 0.06 * Math.cos(a), 0.06 + 0.06 * Math.sin(a))); }
  pp.push(V(0.48, 1.7));
  for (let i = 1; i <= 14; i++) { const a = (i / 14) * Math.PI / 2; pp.push(V(0.17 + 0.31 * Math.cos(a), 1.7 + 0.2 * Math.sin(a))); }
  pp.push(V(0.17, 2.0), V(0, 2.0));
  const pumpBody = new THREE.Mesh(lathe(pp), frostedGlass); pumpBody.receiveShadow = true; pump.add(pumpBody);
  const pumpFill = new THREE.Mesh(lathe(liquidProfile({ R: 0.48, fill: 1.5, wall: 0.04 })), cream); pumpFill.castShadow = true; pump.add(pumpFill);
  const pl = labelBand(0.484, 0.62, 0.92, Math.PI * 0.95, printedLabel(['Ceramide', 'BARRIER CREAM', '50 ml · 1.7 fl oz']), { transparent: true, roughness: 0.5 });
  pump.add(pl);
  const pCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.26, 64), plastic); pCollar.position.y = 2.0; pump.add(pCollar);
  const pStem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 24), plastic); pStem.position.y = 2.24; pump.add(pStem);
  const pHead = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.14, 0.26, 4, 0.05), plastic); pHead.position.y = 2.4; pump.add(pHead);
  const pNoz = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.32, 20), plastic); pNoz.rotation.z = Math.PI / 2; pNoz.position.set(0.28, 2.42, 0); pump.add(pNoz);
  shadowy(pCollar); shadowy(pStem); shadowy(pHead); shadowy(pNoz);
  pump.rotation.y = 0.5;

  // ── Clear hyaluronic dropper bottle on the block ─────
  const clear = new THREE.Group();
  clear.position.set(1.38, 0.5, -0.62);
  clear.scale.setScalar(0.78);
  rig.add(clear);
  const clearBody = new THREE.Mesh(lathe(boston()), clearGlass); clearBody.receiveShadow = true; clear.add(clearBody);
  const clearFill = new THREE.Mesh(lathe(liquidProfile({ R: 0.56, fill: 0.9 })), hyaluronic); clearFill.castShadow = true; clear.add(clearFill);
  const cl = labelBand(0.566, 0.5, 0.56, Math.PI * 0.9, paperLabel(['HA 2% + B5', 'HYDRATING SERUM', '30 ml · 1.0 fl oz']), { roughness: 0.75 });
  cl.castShadow = true; clear.add(cl);
  const clearDropper = makeDropper({ collarMat: matteBlack, bulbMat: matteBlack, liquidMat: hyaluronic });
  clearDropper.group.position.copy(REST_CLEAR); clear.add(clearDropper.group);
  clear.rotation.y = -0.45;

  // ── Layout / resize ──────────────────────────────────
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const dist = camera.aspect < 0.85 ? 11.6 : camera.aspect < 1.1 ? 10.6 : 10;
    camera.position.set(0, 2.4, dist);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    if (reduced) render();
  }
  new ResizeObserver(resize).observe(host);

  // dark mode: slightly lower exposure and a deeper ground shadow
  function themeSync() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    renderer.toneMappingExposure = dark ? 0.95 : 1.02;
    ground.material.opacity = dark ? 0.9 : 0.55;
    if (reduced) render();
  }
  new MutationObserver(themeSync).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  themeSync();

  // ── Interaction: drag to turn + gentle pointer sway ──
  let drag = 0, dragTarget = 0, hoverX = 0, hoverY = 0, down = null;
  const el = renderer.domElement;
  el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, d: dragTarget }; el.style.cursor = 'grabbing'; });
  window.addEventListener('pointerup', () => { down = null; el.style.cursor = ''; });
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    hoverX = (e.clientX - r.left) / r.width - 0.5;
    hoverY = (e.clientY - r.top) / r.height - 0.5;
    if (down) dragTarget = down.d + ((e.clientX - down.x) / r.width) * Math.PI * 1.4;
  });
  el.addEventListener('pointerleave', () => { hoverX = hoverY = 0; });

  // ── Drip animation timeline ──────────────────────────
  const CYCLE = 9.6, G = 6.0;
  const LIFT = new THREE.Vector3(0, 3.55, 0), SIDE = new THREE.Vector3(-0.9, 2.7, 0.55);
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  const tmp = new THREE.Vector3();
  const tipAtSide = SIDE.y + dropper.tipY;
  const fallTime = Math.sqrt((2 * (tipAtSide - 0.09)) / G);
  const IMPACT = 4.8 + fallTime;

  function drip(t) {
    // dropper path
    if (t < 1.2) tmp.copy(REST);
    else if (t < 2.4) tmp.lerpVectors(REST, LIFT, ease(seg(t, 1.2, 2.4)));
    else if (t < 3.6) tmp.lerpVectors(LIFT, SIDE, ease(seg(t, 2.4, 3.6)));
    else if (t < 5.8) tmp.copy(SIDE);
    else if (t < 7.0) tmp.lerpVectors(SIDE, LIFT, ease(seg(t, 5.8, 7.0)));
    else if (t < 8.2) tmp.lerpVectors(LIFT, REST, ease(seg(t, 7.0, 8.2)));
    else tmp.copy(REST);
    dropper.group.position.copy(tmp);
    const tilt = t > 2.4 && t < 7.0 ? Math.sin(Math.PI * seg(t, 2.4, 7.0)) : 0;
    dropper.group.rotation.z = 0.07 * tilt;
    dropper.group.rotation.x = 0.04 * tilt;
    // tiny hover wobble while it hangs
    if (t > 3.6 && t < 5.8) dropper.group.position.y += Math.sin(t * 5) * 0.004;

    // liquid inside the pipette drains as the drop forms, refills when dipped back
    const fill = t < 4.8 ? 0.55 - 0.12 * seg(t, 3.6, 4.8) : t < 7.6 ? 0.43 : 0.43 + 0.12 * seg(t, 7.6, 8.2);
    dropper.column.scale.y = fill;

    // drop forming at the tip, then falling
    const tipX = SIDE.x, tipZ = SIDE.z;
    if (t >= 3.6 && t < 4.8) {
      const s = ease(seg(t, 3.6, 4.8));
      drop.visible = true;
      drop.scale.set(0.35 + 0.65 * s, (0.35 + 0.65 * s) * (1 + 0.35 * s), 0.35 + 0.65 * s);
      drop.position.set(tipX + dropper.group.position.x - SIDE.x, dropper.group.position.y + dropper.tipY - 0.075 * drop.scale.y * 0.9, tipZ);
    } else if (t >= 4.8 && t < IMPACT) {
      const ft = t - 4.8;
      drop.visible = true;
      drop.scale.set(0.9, 1.3, 0.9);
      drop.position.set(tipX, tipAtSide - 0.07 - 0.5 * G * ft * ft, tipZ);
    } else drop.visible = false;

    // bead + splash ring on impact
    if (t >= IMPACT && t < CYCLE) {
      const it = t - IMPACT;
      const k = 1 - Math.exp(-7 * it) * Math.cos(16 * it);
      const fade = 1 - seg(t, 8.6, 9.5);
      bead.visible = fade > 0.01;
      bead.scale.set(k * fade, 0.38 * Math.max(0.2, 2 - k) * fade, k * fade);
      bead.position.set(tipX, 0.0, tipZ);
      const rt = seg(it, 0, 0.75);
      ring.visible = rt < 1;
      ring.scale.setScalar(0.08 + 0.42 * ease(rt));
      ring.position.set(tipX, 0.003, tipZ);
      ringMat.opacity = 0.45 * (1 - rt);
    } else { bead.visible = false; ring.visible = false; }
  }

  // ── Render loop (paused when off-screen / tab hidden) ─
  let running = false, acc = 0, last = 0, firstFrame = true;
  function render() {
    renderer.render(scene, camera);
    if (firstFrame) { firstFrame = false; host.classList.add('ready'); }
  }
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now; acc += dt;
    drag += (dragTarget - drag) * 0.08;
    const idle = Math.sin(acc * 0.22) * 0.28;
    rig.rotation.y += (drag + idle + hoverX * 0.3 - rig.rotation.y) * 0.06;
    camera.position.y += (2.4 - hoverY * 0.6 - camera.position.y) * 0.05;
    camera.lookAt(target);
    // bottles breathe a little
    pump.position.y = Math.sin(acc * 0.9) * 0.004;
    drip(acc % CYCLE);
    render();
    requestAnimationFrame(frame);
  }
  function start() { if (running || reduced) return; running = true; last = performance.now(); requestAnimationFrame(frame); }
  function stop() { running = false; }

  resize();
  drip(0); render();
  if (reduced) return;
  let visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; visible && !document.hidden ? start() : stop(); }, { threshold: 0.02 }).observe(host);
  document.addEventListener('visibilitychange', () => { (!document.hidden && visible) ? start() : stop(); });
  start();
}
