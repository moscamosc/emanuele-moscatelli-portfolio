// Il cabinato in 3D, dentro una sala giochi dalle forme morbide: luce calda, materiali opachi, ombre vere, il nome in lettere 3D.
// Lo schermo del cabinato è il canvas di arcade.js usato come texture; tutto il gioco vive là.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LETTERS, CAP } from './letters.js';
import { screenCanvas, controls, events, getState, getEnergy, TRACKS } from './arcade.js';
import { drawCover } from './player.js';
import { rng } from './audio.js';

const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const COL = { signal: '#FF4D1F', ochre: '#F0A41C', cobalt: '#2C46E8', sky: '#A9B8FF', ink: '#151412', paper: '#EEE9DF', night: '#0B0B1E', violet: '#7A3CFF',
  wall: '#c8ad8c', rib: '#2b3a86', floor: '#8d7562', ceil: '#b39c84', navy: '#1c2250' };

const canvas = $('scene');
let renderer = null;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch { document.body.classList.add('no-webgl'); }
if (renderer) await main();

async function main() {
  await Promise.all([52, 28].map(s => document.fonts.load(`${s}px "Press Start 2P"`))).catch(() => {});

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const aniso = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#5a4a40');
  scene.fog = new THREE.Fog('#5a4a40', 10, 30);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 60);

  // Un filo di bagliore solo su schermo e lampade: la luce della sala viene dalle lampade vere, non dai neon.
  // Con il post-processing l'anti-aliasing del canvas non basta: si usa un buffer multicampione (MSAA).
  const target = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.14, 0.7, 1.0));
  // tocco "cinema": angoli leggermente scuri e una grana appena percettibile
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, time: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; uniform float time; varying vec2 vUv;' +
      'float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }' +
      'void main(){ vec2 c = vUv - 0.5; float v = smoothstep(0.9, 0.25, length(c) * 1.25); vec4 col = texture2D(tDiffuse, vUv);' +
      'col.rgb *= mix(0.72, 1.0, v); col.rgb += (h(vUv * 900.0 + time) - 0.5) * 0.004;' +
      'vec3 k = max(col.rgb - 0.75, 0.0); col.rgb = min(col.rgb, 0.75) + 0.25 * (1.0 - exp(-k / 0.25)); gl_FragColor = col; }',
  });
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  const std = (color, rough = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, envMapIntensity: 0.4, ...extra });
  const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
  const hdr = (m, k) => { m.color.multiplyScalar(k); return m; }; // colore più chiaro del bianco: attiva il bagliore
  const mk = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const rbox = (w, h, d, rad = 0.012, seg = 4) => new RoundedBoxGeometry(w, h, d, seg, Math.min(rad, w / 2.01, h / 2.01, d / 2.01)); // spigoli smussati
  const cast = o => { o.traverse(m => { if (m.isMesh && !m.material.transparent && !m.material.isMeshBasicMaterial) { m.castShadow = true; m.receiveShadow = true; } }); return o; };
  function tex(cv, { srgb = true, repeat = null, pixel = false } = {}) {
    const tx = new THREE.CanvasTexture(cv);
    if (srgb) tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = aniso;
    if (repeat) { tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(...repeat); }
    if (pixel) { tx.magFilter = THREE.NearestFilter; tx.minFilter = THREE.LinearFilter; tx.generateMipmaps = false; }
    return tx;
  }
  const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

  // ── Luci ───────────────────────────────────────────────────
  // Ombre morbide: la sala è ferma, quindi si calcolano una volta sola (vedi resize).
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  { // luce d'ambiente diffusa, come in uno studio fotografico: dà volume ai materiali opachi
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.05).texture;
    pm.dispose();
  }
  scene.add(new THREE.HemisphereLight(0xffe9d0, 0x5a4034, 0.75));
  const pl = (c, i, x, y, z, d = 14) => { const l = new THREE.PointLight(c, i, d, 2); l.position.set(x, y, z); scene.add(l); return l; };
  const key = new THREE.DirectionalLight(0xfff0dc, 1.7);
  key.position.set(-4.5, 8, 6.5); key.target.position.set(0, 0.6, -3.2);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 7, bottom: -7, near: 1, far: 22 });
  key.shadow.radius = 7; key.shadow.blurSamples = 16; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
  scene.add(key, key.target);
  const screenLight = pl(0x9bb0ff, 5, 0, 1.4, -1.6, 5);

  // ── Pavimento: graniglia satinata color terra ───────────────
  const RX = 6.5, ZB = -6, ZF = 9, RH = 3.6;
  const floorTex = (() => {
    const S = 1024, [c, x] = cvs(S, S), rr = rng(9);
    x.fillStyle = COL.floor; x.fillRect(0, 0, S, S);
    const chips = ['#b79c82', '#6f5a4b', '#c7b294', '#a0694e', '#59618f'];
    for (let i = 0; i < 1500; i++) {
      const px = rr() * S, py = rr() * S, a = 2 + rr() * 6, b = a * (0.5 + rr() * 0.5), rot = rr() * 3;
      x.fillStyle = chips[Math.floor(rr() * chips.length)]; x.globalAlpha = 0.28;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { if (px + ox < -9 || px + ox > S + 9 || py + oy < -9 || py + oy > S + 9) continue; x.beginPath(); x.ellipse(px + ox, py + oy, a, b, rot, 0, 7); x.fill(); }
    }
    return tex(c, { repeat: [6.5, 7.5] });
  })();
  const floor = mk(new THREE.PlaneGeometry(2 * RX, ZF - ZB), std('#ffffff', 0.55, { map: floorTex }), 0, 0, (ZB + ZF) / 2);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(floor);
  // tappeto rotondo: il posto d'onore del cabinato
  for (const [rad, col, y] of [[1.75, COL.signal, 0.012], [1.62, COL.ochre, 0.016], [1.5, COL.navy, 0.02]]) {
    const m = mk(new THREE.CylinderGeometry(rad, rad + 0.012, y, 96), std(col, 1, { envMapIntensity: 0.15 }), 0, y / 2, -2.5); m.receiveShadow = true; scene.add(m);
  }

  // ── Pareti: intonaco caldo, boiserie a canne, fasce in rilievo ──
  const wallMat = std(COL.wall, 0.95);
  const wall = (w, x, z, ry) => { const m = mk(new THREE.PlaneGeometry(w, RH), wallMat, x, RH / 2, z); m.rotation.y = ry; m.receiveShadow = true; scene.add(m); };
  wall(2 * RX, 0, ZB, 0); wall(2 * RX, 0, ZF, Math.PI);
  for (const sd of [-1, 1]) wall(ZF - ZB, sd * RX, (ZB + ZF) / 2, -sd * Math.PI / 2);
  const ceil = mk(new THREE.PlaneGeometry(2 * RX, ZF - ZB), std(COL.ceil, 1), 0, RH, (ZB + ZF) / 2); ceil.rotation.x = Math.PI / 2; scene.add(ceil);
  { // canne verticali arrotondate (un solo oggetto ripetuto)
    const step = 0.13, spots = [];
    for (let x = -RX + step / 2; x < RX; x += step) spots.push([x, ZB]);
    for (let z = ZB + step / 2; z < 3; z += step) spots.push([-RX, z], [RX, z]);
    const inst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, 1.02, 14), std(COL.rib, 0.75), spots.length), m4 = new THREE.Matrix4();
    spots.forEach(([x, z], i) => inst.setMatrixAt(i, m4.makeTranslation(x, 0.51, z)));
    inst.receiveShadow = true; scene.add(inst);
  }
  const band = (y, h, depth, col) => {
    const m = std(col, 0.7);
    const parts = [mk(rbox(2 * RX, h, depth * 2, 0.035), m, 0, y, ZB)];
    for (const sd of [-1, 1]) parts.push(mk(rbox(depth * 2, h, ZF - ZB, 0.035), m, sd * RX, y, (ZB + ZF) / 2));
    parts.forEach(q => { q.castShadow = q.receiveShadow = true; scene.add(q); });
  };
  band(1.06, 0.08, 0.1, COL.ochre);
  band(2.04, 0.1, 0.05, COL.signal); band(1.92, 0.1, 0.05, COL.ochre); band(1.8, 0.1, 0.05, COL.rib);

  // lampade a globo appese al soffitto
  const globeMat = hdr(basic('#ffe2b8'), 1.15);
  for (const [x, z] of [[-3.6, -3.4], [3.6, -3.4], [-3.6, 0.6], [3.6, 0.6]]) {
    scene.add(mk(new THREE.SphereGeometry(0.17, 32, 24), globeMat, x, 2.95, z));
    scene.add(mk(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 8), std(COL.ink, 0.6), x, 3.36, z));
    scene.add(mk(new THREE.CylinderGeometry(0.05, 0.06, 0.05, 24), std(COL.ochre, 0.5), x, 3.125, z));
    pl(0xffc98c, 5, x, 2.85, z, 7);
  }

  // Il nome in lettere 3D: su una riga in orizzontale, su due in verticale, sempre sopra il cabinato
  const sign = (() => {
    const root = new THREE.Group();
    const geos = {};
    const letter = ch => geos[ch] ??= (() => {
      const path = new THREE.ShapePath();
      for (const [, op, args] of LETTERS[ch][1].matchAll(/([MLQZ])([^MLQZ]*)/g)) {
        const n = args.trim().split(/\s+/).map(Number);
        if (op === 'M') path.moveTo(n[0], n[1]); else if (op === 'L') path.lineTo(n[0], n[1]); else if (op === 'Q') path.quadraticCurveTo(n[0], n[1], n[2], n[3]);
      }
      return new THREE.ExtrudeGeometry(path.toShapes(false), { depth: 130, bevelEnabled: true, bevelThickness: 22, bevelSize: 14, bevelOffset: -8, bevelSegments: 5, curveSegments: 10 });
    })();
    const line = (txt, cap, mats, y) => {
      const g = new THREE.Group(), k = cap / CAP; let x = 0, word = 0;
      for (const ch of txt) {
        if (ch === ' ') { x += 330; word++; continue; }
        const m = new THREE.Mesh(letter(ch), mats[word % mats.length]); m.position.x = x; g.add(m); x += LETTERS[ch][0] + 22;
      }
      g.scale.setScalar(k); g.position.set((-x * k) / 2, y - cap / 2, ZB + 0.035);
      root.add(cast(g));
    };
    const red = std(COL.signal, 0.55), blue = std(COL.cobalt, 0.55), cream = std(COL.paper, 0.6);
    let layout = '';
    root.userData.layout = tall => {
      const l = tall ? 'tall' : 'wide';
      if (l === layout) return;
      layout = l; root.clear();
      if (tall) { line('EMANUELE', 0.31, [red], 3.2); line('MOSCATELLI', 0.31, [blue], 2.82); }
      else line('EMANUELE MOSCATELLI', 0.3, [red, blue], 2.79);
      line('SOUND DESIGN', 0.14, [cream], tall ? 2.42 : 2.4);
      renderer.shadowMap.needsUpdate = true;
    };
    return root;
  })();
  scene.add(sign);

  // ── Cabinato ───────────────────────────────────────────────
  const W = 0.78, T = 0.05;
  // fianchi: colore pieno con onde morbide, bordo arrotondato in tinta
  const SCHEMES = [[COL.cobalt, COL.signal, COL.ochre, COL.sky], ['#a8452b', COL.ochre, COL.paper, '#2b3a86'], ['#c98a2c', '#a8452b', COL.paper, '#2b3a86'], ['#5a68a8', COL.paper, COL.signal, COL.ochre]];
  const sideMats = SCHEMES.map(([base, a, b, d]) => {
    const [c, x] = cvs(512, 1024);
    x.fillStyle = base; x.fillRect(0, 0, 512, 1024);
    [[a, 0], [b, 74], [d, 120]].forEach(([col, o], i) => {
      x.strokeStyle = col; x.lineWidth = [84, 40, 24][i]; x.beginPath(); x.moveTo(-60, 330 + o); x.bezierCurveTo(200, 330 + o, 250, 620 + o, 600, 600 + o); x.stroke();
    });
    const tx = tex(c); tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping; tx.repeat.set(1 / 1.06, 1 / 2);
    return [std('#ffffff', 0.72, { map: tx }), std(a, 0.6)];
  });

  // sagoma del fianco con gli angoli raccordati
  const pts = [[0, 0], [0.9, 0], [0.9, 0.84], [1.04, 0.97], [1.04, 1.03], [0.64, 1.07], [0.5, 1.64], [0.56, 1.66], [0.56, 1.99], [0.06, 1.99], [0, 1.92]].map(([a, b]) => new THREE.Vector2(a, b));
  const radii = [0.02, 0.03, 0.08, 0.05, 0.03, 0.06, 0.03, 0.03, 0.06, 0.06, 0.06];
  const profile = new THREE.Shape();
  pts.forEach((q, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
    const cutTo = o => q.clone().add(o.clone().sub(q).setLength(Math.min(radii[i], q.distanceTo(o) * 0.48)));
    const p1 = cutTo(a), p2 = cutTo(b);
    if (i) profile.lineTo(p1.x, p1.y); else profile.moveTo(p1.x, p1.y);
    profile.quadraticCurveTo(q.x, q.y, p2.x, p2.y);
  });
  profile.closePath();
  const BV = 0.014;
  const sideGeo = new THREE.ExtrudeGeometry(profile, { depth: T - 2 * BV, bevelEnabled: true, bevelThickness: BV, bevelSize: BV, bevelOffset: -BV * 0.4, bevelSegments: 5, curveSegments: 10 });
  sideGeo.translate(0, 0, BV);

  const darkMat = std(COL.navy, 0.75);
  const shared = {};
  shared.coinPlate = (() => { // targhetta della gettoniera
    const [c, x] = cvs(440, 560);
    x.fillStyle = '#12152f'; x.fillRect(0, 0, 440, 560);
    x.strokeStyle = COL.ochre; x.lineWidth = 8; x.beginPath(); x.roundRect(26, 26, 388, 508, 40); x.stroke();
    x.fillStyle = COL.ochre; x.font = '40px "Press Start 2P", monospace'; x.textAlign = 'center'; x.fillText('INSERT', 220, 150); x.fillText('COIN', 220, 210);
    x.fillStyle = COL.sky; x.font = '26px "Press Start 2P", monospace'; x.fillText('1 PLAY', 220, 450);
    return tex(c);
  })();
  const panelTex = (() => {
    const [c, x] = cvs(1024, 512); x.scale(2, 2);
    x.fillStyle = '#20243f'; x.fillRect(0, 0, 512, 256);
    x.fillStyle = COL.cobalt; x.fillRect(0, 0, 512, 8); x.fillStyle = COL.signal; x.fillRect(0, 8, 512, 4);
    const P = (lx, lz) => [(lx / W + 0.5) * 512, ((lz + 0.2) / 0.4) * 256];
    x.strokeStyle = 'rgba(238,233,223,.5)'; x.lineWidth = 2; x.fillStyle = 'rgba(238,233,223,.75)'; x.font = '10px "Press Start 2P", monospace'; x.textAlign = 'center';
    for (const [lx, lz, l] of [[0.1, 0.07, 'B'], [0.2, 0.02, 'A'], [0.0, 0.08, 'PLAY']]) { const [px, py] = P(lx, lz); x.beginPath(); x.arc(px, py, 28, 0, 7); x.stroke(); x.fillText(l, px, py + 48); }
    { const [jx, jy] = P(-0.2, 0.04); x.beginPath(); x.arc(jx, jy, 52, 0, 7); x.stroke(); x.fillText('1P', jx, jy + 74); }
    for (const [sx, sy] of [[16, 30], [496, 30], [16, 242], [496, 242]]) { x.fillStyle = '#8d8f99'; x.beginPath(); x.arc(sx, sy, 5, 0, 7); x.fill(); x.strokeStyle = '#2a2a33'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(sx - 3, sy - 3); x.lineTo(sx + 3, sy + 3); x.stroke(); }
    return { tex: tex(c) };
  })();
  const marqueeTex = (() => { // frontalino: equalizzatore a barre arrotondate
    const [c, x] = cvs(1024, 420);
    x.fillStyle = COL.paper; x.fillRect(0, 0, 1024, 420);
    const bar = (bx, by, w, h, col) => { x.fillStyle = col; x.beginPath(); x.roundRect(bx, by, w, h, w / 2); x.fill(); };
    for (let i = 0; i < 17; i++) { const h = 80 + ((i * 97) % 190); bar(222 + i * 35, 210 - h / 2, 21, h, [COL.cobalt, COL.signal, COL.cobalt, COL.ochre][i % 4]); }
    const note = (nx, ny, col) => { x.fillStyle = col; x.strokeStyle = col; x.lineCap = 'round'; x.lineWidth = 16; x.beginPath(); x.ellipse(nx, ny + 130, 34, 26, -0.35, 0, 7); x.fill(); x.beginPath(); x.moveTo(nx + 26, ny + 122); x.lineTo(nx + 26, ny); x.quadraticCurveTo(nx + 36, ny + 34, nx + 64, ny + 44); x.stroke(); };
    note(100, 130, COL.signal); note(880, 130, COL.cobalt);
    return tex(c);
  })();
  const scanTex = (() => {
    const [c, x] = cvs(2, 2); x.fillStyle = 'rgba(0,0,0,0)'; x.clearRect(0, 0, 2, 2); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(0, 1, 2, 1);
    const tx = tex(c, { repeat: [1, 120], pixel: true }); tx.minFilter = THREE.NearestFilter; return tx;
  })();
  // riflesso diagonale sul vetro dello schermo
  const sheenTex = (() => {
    const [c, x] = cvs(64, 64), gr = x.createLinearGradient(0, 0, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,.2)'); gr.addColorStop(0.45, 'rgba(255,255,255,.05)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return tex(c);
  })();
  const blobTex = (() => { const [c, x] = cvs(128, 128); const gr = x.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,.7)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return tex(c); })();

  const pickables = [];
  const refs = {};

  function cabinet({ scheme = 0, screenTex, hero = false }) {
    const cab = new THREE.Group();
    const sideMat = sideMats[scheme], edgeMat = sideMat[1];
    for (const s of [-1, 1]) {
      const m = mk(sideGeo, sideMat);
      m.rotation.y = -Math.PI / 2;
      m.position.x = s > 0 ? W / 2 + T : -W / 2;
      cab.add(m);
    }
    cab.add(mk(box(W, 1.9, 0.04), darkMat, 0, 0.95, 0.02));                           // dietro
    cab.add(mk(rbox(W, 0.84, 0.06, 0.012), darkMat, 0, 0.43, 0.865));
    for (const y of [0.74, 0.7]) cab.add(mk(rbox(0.56, y > 0.72 ? 0.026 : 0.014, 0.02, 0.007), y > 0.72 ? edgeMat : std(COL.ochre, 0.6), 0, y, 0.897));
    const door = mk(rbox(0.25, 0.31, 0.03, 0.014), std('#2c3157', 0.45, { metalness: 0.35 }), 0, 0.445, 0.9); cab.add(door);
    cab.add(mk(new THREE.PlaneGeometry(0.21, 0.267), std('#ffffff', 0.6, { map: shared.coinPlate }), 0, 0.445, 0.9156));
    cab.add(mk(rbox(W, 0.04, 0.5, 0.015), darkMat, 0, 1.965, 0.31));                  // tetto
    cab.add(mk(rbox(W, 0.36, 0.07, 0.02), darkMat, 0, 1.815, 0.52));
    const mq = mk(new THREE.PlaneGeometry(W - 0.05, 0.3), basic('#ffffff', { map: marqueeTex }), 0, 1.815, 0.5565); cab.add(mq); // frontalino retroilluminato
    // pannello comandi
    const pg = new THREE.Group(); pg.position.set(0, 1.035, 0.84); pg.rotation.x = 0.17; cab.add(pg);
    pg.add(mk(rbox(W, 0.035, 0.4, 0.008), darkMat));
    const top = mk(new THREE.PlaneGeometry(W - 0.006, 0.392), std('#ffffff', 0.7, { map: panelTex.tex }), 0, 0.0185, 0); top.rotation.x = -Math.PI / 2; pg.add(top);
    // schermo
    const sg = new THREE.Group(); sg.position.set(0, 1.355, 0.57); sg.rotation.x = -0.2415; cab.add(sg);
    sg.add(mk(box(W - 0.02, 0.59, 0.03), std('#0b0d1c', 0.6), 0, 0, -0.015));
    for (const [w, h, x, y] of [[0.72, 0.035, 0, 0.262], [0.72, 0.035, 0, -0.262], [0.035, 0.49, -0.342, 0], [0.035, 0.49, 0.342, 0]]) sg.add(mk(rbox(w, h, 0.03, 0.014), std('#181b36', 0.6), x, y, 0.008)); // cornice smussata
    const scr = mk(new THREE.PlaneGeometry(0.64, 0.48), hdr(basic('#ffffff', { map: screenTex, toneMapped: false }), 1.5), 0, 0, 0.002); sg.add(scr);
    const glass = mk(new THREE.PlaneGeometry(0.64, 0.48), basic('#ffffff', { map: scanTex, transparent: true, depthWrite: false }), 0, 0, 0.004); sg.add(glass);
    sg.add(mk(new THREE.PlaneGeometry(0.64, 0.48), basic('#ffffff', { map: sheenTex, transparent: true, depthWrite: false }), 0, 0, 0.0055));
    const shadow = mk(new THREE.PlaneGeometry(1.7, 1.9), basic('#ffffff', { map: blobTex, transparent: true, opacity: 0.75, depthWrite: false }), 0, hero ? 0.026 : 0.006, 0.5);
    shadow.rotation.x = -Math.PI / 2; cab.add(shadow);
    if (hero) {
      refs.door = door; refs.mq = mq; refs.scr = scr;
      // joystick: piastra, cuffia di gomma, asta cromata, pomello opaco
      const stick = new THREE.Group(); stick.position.set(-0.2, 0.0185, 0.04); pg.add(stick);
      stick.add(mk(new THREE.CylinderGeometry(0.06, 0.06, 0.004, 28), std('#2b2b34', 0.5, { metalness: 0.7 }), 0, 0.002, 0));
      stick.add(mk(new THREE.CylinderGeometry(0.012, 0.045, 0.036, 24, 1, true), std('#0b0b0e', 0.92, { side: THREE.DoubleSide }), 0, 0.022, 0));
      const tilt = new THREE.Group(); tilt.position.y = 0.006; stick.add(tilt);
      tilt.add(mk(new THREE.CylinderGeometry(0.0065, 0.0065, 0.1, 12), std('#cfd1da', 0.28, { metalness: 0.9 }), 0, 0.05, 0));
      const ball = mk(new THREE.SphereGeometry(0.027, 24, 16), std('#a8321d', 0.5), 0, 0.105, 0); tilt.add(ball);
      ball.userData.action = 'stick'; pickables.push(ball);
      refs.stick = tilt; refs.stickBase = stick;
      // pulsanti: calotta concava opaca dentro un anello metallico, senza bagliori
      const capGeo = r => new THREE.LatheGeometry([[0.0001, 0.0], [r, 0.0], [r, 0.009], [r * 0.9, 0.0125], [r * 0.45, 0.0112], [0.0001, 0.0102]].map(([a, b]) => new THREE.Vector2(a, b)), 28);
      const bt = (x, z, r, color, action) => {
        const grp = new THREE.Group(); grp.position.set(x, 0.0185, z); pg.add(grp);
        grp.add(mk(new THREE.CylinderGeometry(r * 1.42, r * 1.42, 0.005, 28), std('#101015', 0.4, { metalness: 0.8 }), 0, 0.0025, 0));
        const cap = mk(capGeo(r), std(color, 0.58, { emissive: color, emissiveIntensity: 0.04, side: THREE.DoubleSide }), 0, 0.004, 0);
        cap.userData = { action, baseY: 0.004 }; grp.add(cap); pickables.push(cap); return cap;
      };
      refs.btnB = bt(0.1, 0.07, 0.025, '#8f9ed6', 'b');
      refs.btnA = bt(0.2, 0.02, 0.025, '#b8381e', 'a');
      refs.btnPlay = bt(0.0, 0.08, 0.03, '#c98a14', 'play');
      // gettoniera
      // la fessura è sottile e sta sopra quella disegnata; il clic vale su tutta la finestrella (area trasparente)
      const slot = mk(rbox(0.07, 0.014, 0.012, 0.005), std('#06060f', 0.6, { emissive: COL.ochre, emissiveIntensity: 0.15 }), 0, 0.43, 0.917);
      cab.add(slot); refs.slot = slot;
      const hit = mk(box(0.2, 0.26, 0.03), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), 0, 0.445, 0.925);
      hit.userData.action = 'coin'; pickables.push(hit); cab.add(hit);
      scr.userData.action = 'screen'; pickables.push(scr);
    }
    return cast(cab);
  }

  // schermi animati per gli altri cabinati (due texture condivise, bassa risoluzione)
  const bgScreens = [0, 1].map(() => { const [c, x] = cvs(64, 48); return { c, x, tex: tex(c, { pixel: true }) }; });
  const bgR = rng(3);
  function drawBg(t) {
    bgScreens.forEach((s, k) => {
      const x = s.x; x.fillStyle = '#05051a'; x.fillRect(0, 0, 64, 48);
      const cols = [COL.signal, COL.ochre, COL.cobalt, COL.sky];
      if (k === 0) for (let i = 0; i < 16; i++) { x.fillStyle = cols[i % 4]; const h = 6 + Math.abs(Math.sin(t * 2 + i)) * 28; x.fillRect(2 + i * 4, 44 - h, 3, h); }
      else for (let i = 0; i < 10; i++) { x.fillStyle = cols[(i + Math.floor(t)) % 4]; x.fillRect(((i * 17 + t * 14 * (1 + i % 3)) % 60), (i * 11 + t * 9) % 44, 5, 5); }
      if (Math.floor(t * 2) % 2) { x.fillStyle = COL.paper; x.fillRect(18, 22, 28, 3); }
      s.tex.needsUpdate = true;
    });
  }
  drawBg(0);

  const heroTex = tex(screenCanvas);
  heroTex.magFilter = THREE.NearestFilter; heroTex.minFilter = THREE.LinearMipmapLinearFilter;
  const hero = cabinet({ screenTex: heroTex, hero: true });
  hero.position.set(0, 0, -3.1);
  scene.add(hero);
  // alone di luce sul pavimento sotto il cabinato
  const underglow = (() => {
    const [c, x] = cvs(128, 128), gr = x.createRadialGradient(64, 64, 2, 64, 64, 62);
    gr.addColorStop(0, 'rgba(255,190,120,.9)'); gr.addColorStop(1, 'rgba(255,190,120,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const m = mk(new THREE.PlaneGeometry(3.6, 3.6), basic('#ffffff', { map: tex(c), transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.024, -2.5);
    m.rotation.x = -Math.PI / 2; return m;
  })();
  scene.add(underglow);

  function bgCab(x, z, rot, i) {
    const c = cabinet({ scheme: 1 + (i % 3), screenTex: bgScreens[i % 2].tex });
    c.position.set(x, 0, z); c.rotation.y = rot; scene.add(c);
  }
  [[-4.4, -5.3], [-2.9, -5.3], [2.9, -5.3], [4.4, -5.3]].forEach(([x, z], i) => bgCab(x, z, 0, i));
  [[-RX + 1.05, -2.2], [-RX + 1.05, 0.2]].forEach(([x, z], i) => bgCab(x, z, Math.PI / 2, i + 1));
  [[RX - 1.05, -2.2], [RX - 1.05, 0.2]].forEach(([x, z], i) => bgCab(x, z, -Math.PI / 2, i + 2));

  // sgabello di fronte al cabinato
  const stoolAt = (x, z, col) => {
    const st = new THREE.Group(), metal = std('#4a4652', 0.4, { metalness: 0.6 });
    st.add(mk(new THREE.CylinderGeometry(0.19, 0.19, 0.05, 48), std(col, 0.75), 0, 0.62, 0));
    const rim = mk(new THREE.TorusGeometry(0.18, 0.04, 16, 48), std(col, 0.75), 0, 0.62, 0); rim.rotation.x = Math.PI / 2; st.add(rim);
    st.add(mk(new THREE.CylinderGeometry(0.025, 0.03, 0.6, 20), metal, 0, 0.3, 0));
    st.add(mk(new THREE.CylinderGeometry(0.17, 0.2, 0.025, 48), metal, 0, 0.0125, 0));
    st.position.set(x, 0, z); scene.add(cast(st));
  };
  stoolAt(2.3, -2.2, COL.signal); stoolAt(-2.45, -2.7, COL.ochre);

  // ── Poster: le copertine dei brani ai muri ──────────────────
  const slots = [[-5.6, 2.72, ZB + 0.03, 0, 0], [-4.2, 2.72, ZB + 0.03, 0, 0], [4.2, 2.72, ZB + 0.03, 0, 0], [5.6, 2.72, ZB + 0.03, 0, 0],
    [-RX + 0.03, 2.45, -2.2, Math.PI / 2, 0], [-RX + 0.03, 2.45, 0.2, Math.PI / 2, 0], [RX - 0.03, 2.45, -2.2, -Math.PI / 2, 0], [RX - 0.03, 2.45, 0.2, -Math.PI / 2, 0]];
  TRACKS.slice(0, slots.length).forEach((w, i) => {
    const [x, y, z, ry] = slots[i];
    const [c, cx] = cvs(256, 256); drawCover(cx, 256, 256, w);
    const g = new THREE.Group();
    g.add(mk(rbox(0.98, 0.98, 0.07, 0.025), std(COL.paper, 0.7), 0, 0, 0.01));
    g.add(mk(new THREE.PlaneGeometry(0.88, 0.88), std('#ffffff', 0.85, { map: tex(c) }), 0, 0, 0.0465));
    g.position.set(x, y, z); g.rotation.y = ry; scene.add(cast(g));
  });

  // ── Monetina ───────────────────────────────────────────────
  const coins = [];
  function dropCoin() {
    const m = mk(new THREE.CylinderGeometry(0.03, 0.03, 0.006, 20), std(COL.ochre, 0.3, { emissive: COL.ochre, emissiveIntensity: 0.4 }));
    m.rotation.z = Math.PI / 2; m.rotation.y = 0;
    const p = new THREE.Vector3(); refs.slot.getWorldPosition(p);
    m.position.set(p.x, p.y + 0.35, p.z + 0.04);
    scene.add(m); coins.push({ m, t: 0, y0: p.y + 0.35, y1: p.y });
  }

  // ── Interazione 3D ─────────────────────────────────────────
  const press = {}; // nome -> secondi rimasti di "premuto"
  events.addEventListener('btn', e => { press[e.detail] = 0.16; if (e.detail === 'coin') dropCoin(); });
  events.addEventListener('zoom', e => setLevel(e.detail ? 'zoom' : autoLevel()));
  events.addEventListener('mode', () => {
    document.body.classList.add('started');
    // dopo la moneta si lascia il tempo di vederla cadere, poi ci si avvicina
    if (getState().mode === 'ready') setTimeout(() => { if (getState().mode !== 'attract') setLevel(autoLevel()); }, 1100);
    else setLevel(autoLevel());
  });
  let shake = 0;
  events.addEventListener('refuse', () => { shake = 0.3; });

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(pickables, false)[0] || null;
  }
  function activate(hit) {
    const a = hit.object.userData.action;
    if (a === 'coin') controls.insertCoin();
    else if (a === 'a') controls.pressA();
    else if (a === 'b') controls.pressB();
    else if (a === 'play') controls.pressPlay();
    else if (a === 'stick') {
      const p = refs.stick.parent.worldToLocal(hit.point.clone());
      // nel riferimento del pannello: z verso il giocatore = giù, x = destra
      if (Math.abs(p.x) > Math.abs(p.z)) controls.press(p.x < 0 ? 'left' : 'right'); else controls.press(p.z < 0 ? 'up' : 'down');
    } else if (a === 'screen') {
      const uv = hit.uv; controls.screenTap(uv.x * 320, (1 - uv.y) * 240);
    }
  }

  // Camera: il cabinato è il protagonista. Si parte da lui intero e ci si avvicina man mano che si gioca;
  // la sala è lo sfondo (inquadratura "room", dal pulsante in basso o con la rotella).
  const ORDER = ['room', 'full', 'close', 'screen'];
  const FRAME = { // punto guardato e ingombro da far stare in quadro (metri)
    full: { look: [0, 1.04, -2.6], w: 1.5, h: 2.4 },
    fullTall: { look: [0, 1.2, -2.6], w: 1.5, h: 2.75 },    // telefono in verticale: sopra ci stanno le due righe del nome
    close: { look: [0, 1.4, -2.6], w: 1.05, h: 1.3 },
    screen: { look: [0, 1.27, -2.55], w: 0.95, h: 0.95 }, // schermo + joystick e pulsanti
    zoom: { look: [0, 1.355, -2.53], w: 0.7, h: 0.54 },     // solo lo schermo: poi si apre il video
  };
  // Altezza coperta dal menu in alto e dalla barra comandi in basso: il cabinato sta nello spazio libero tra i due.
  const bars = { top: 0, bottom: 0 };
  const rig = { level: 'full', pos: new THREE.Vector3(), look: new THREE.Vector3(), yaw: 0, pitch: 0 };
  const autoLevel = () => (getState().mode === 'attract' ? 'full' : 'screen');
  function setLevel(l) { rig.level = l; $('bView')?.setAttribute('aria-pressed', String(l === 'room')); }
  function framing(level) {
    const a = camera.aspect;
    if (level === 'room') return { pos: new THREE.Vector3(0, 1.75, a < 0.9 ? 5.4 : 3.7), look: new THREE.Vector3(0, 1.6, -3.0) };
    const f = level === 'full' && a < 1 ? FRAME.fullTall : FRAME[level], tn = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const free = Math.max(0.4, 1 - (bars.top + bars.bottom) / innerHeight); // parte di schermo libera
    const d = Math.max(f.h / (2 * tn * free), f.w / (2 * tn * a));
    const look = new THREE.Vector3(...f.look);
    // da vicino la camera sta un po' in alto, così guarda lo schermo (inclinato all'indietro) quasi di faccia e vede i comandi dall'alto
    return { pos: new THREE.Vector3(look.x, look.y + (level === 'full' ? 0.35 : d * 0.2), look.z + d), look };
  }
  $('bView')?.addEventListener('click', () => setLevel(rig.level === 'room' ? autoLevel() : 'room'));

  let pd = null, hover = null;
  canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); pd = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false }; });
  canvas.addEventListener('pointermove', e => {
    if (!pd) { if (e.pointerType === 'mouse') { hover = pick(e); canvas.style.cursor = hover ? 'pointer' : 'grab'; } return; }
    const dx = e.clientX - pd.lx, dy = e.clientY - pd.ly; pd.lx = e.clientX; pd.ly = e.clientY;
    if (!pd.moved && Math.hypot(e.clientX - pd.x, e.clientY - pd.y) > 6) { pd.moved = true; canvas.style.cursor = 'grabbing'; }
    if (pd.moved) { const lim = rig.level === 'room' ? 0.7 : rig.level === 'screen' ? 0.12 : 0.3; rig.yaw = clamp(rig.yaw - dx * 0.005, -lim, lim); rig.pitch = clamp(rig.pitch + dy * 0.003, -0.25, 0.35); }
  });
  const endPtr = e => {
    if (!pd) return;
    const click = !pd.moved; pd = null; canvas.style.cursor = 'grab';
    if (!click || e.type === 'pointercancel') return;
    const hit = pick(e);
    if (hit) activate(hit);
  };
  canvas.addEventListener('pointerup', endPtr);
  canvas.addEventListener('pointercancel', endPtr);
  let wheelAt = 0;
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    if (performance.now() - wheelAt < 350) return;
    wheelAt = performance.now();
    const i = ORDER.indexOf(rig.level);
    setLevel(ORDER[clamp(i + (e.deltaY < 0 ? 1 : -1), 0, ORDER.length - 1)]);
  }, { passive: false });

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    camera.aspect = w / h;
    sign.userData.layout(camera.aspect < 1);
    camera.fov = camera.aspect < 0.7 ? 62 : camera.aspect < 1 ? 54 : 46;
    bars.top = document.querySelector('.site-header')?.getBoundingClientRect().bottom || 0;
    const hud = document.querySelector('.hud')?.getBoundingClientRect();
    bars.bottom = hud ? Math.max(0, h - hud.top) : 0;
    camera.setViewOffset(w, h, 0, (bars.bottom - bars.top) / 2, w, h); // centra l'inquadratura nello spazio libero (aggiorna anche la proiezione)
  }
  addEventListener('resize', resize);
  resize();
  document.fonts.ready.then(resize);
  { const p = framing(rig.level); rig.pos.copy(p.pos); rig.look.copy(p.look); }

  // ── Ciclo ──────────────────────────────────────────────────
  const clock = new THREE.Clock();
  const tmp = new THREE.Vector3(), eye = new THREE.Vector3();
  let acc = 0;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
    acc += dt;
    if (acc > 0.16) { drawBg(t); acc = 0; }

    // camera
    const target = framing(rig.level);
    const k = 1 - Math.exp(-dt * 2.6);
    rig.pos.lerp(target.pos, k); rig.look.lerp(target.look, k);
    if (!pd?.moved) { const back = 1 - Math.exp(-dt * 0.8); rig.yaw += (0 - rig.yaw) * back; rig.pitch += (0 - rig.pitch) * back; }
    eye.copy(rig.pos).sub(rig.look);
    eye.applyAxisAngle(new THREE.Vector3(0, 1, 0), rig.yaw);
    const side = new THREE.Vector3(0, 1, 0).cross(eye).normalize();
    eye.applyAxisAngle(side, rig.pitch);
    camera.position.copy(rig.look).add(eye);
    if (!reduced && (rig.level === 'room' || rig.level === 'full')) camera.position.x += Math.sin(t * 0.3) * (rig.level === 'room' ? 0.25 : 0.05);
    if (shake > 0) { shake -= dt; camera.position.x += Math.sin(t * 90) * 0.01; }
    camera.lookAt(rig.look);

    // animazioni dei comandi
    for (const n in press) if (press[n] > 0) press[n] -= dt;
    const dirs = { left: 0, right: 0, up: 0, down: 0 };
    for (const d in dirs) dirs[d] = press[d] > 0 ? 1 : 0;
    refs.stick.rotation.z = (dirs.left - dirs.right) * 0.38;
    refs.stick.rotation.x = (dirs.down - dirs.up) * 0.38;
    refs.btnA.position.y = 0.004 - (press.a > 0 ? 0.005 : 0);
    refs.btnB.position.y = 0.004 - (press.b > 0 ? 0.005 : 0);
    refs.btnPlay.position.y = 0.004 - (press.play > 0 ? 0.005 : 0);
    const need = getState().credit < 1;
    refs.slot.material.emissiveIntensity = need ? 0.15 + 0.6 * (Math.sin(t * 6) > 0 ? 1 : 0) : 0.15;
    refs.btnPlay.material.emissiveIntensity = need ? 0.02 : 0.1 + 0.08 * Math.sin(t * 5);
    screenLight.intensity = 4 + (getState().mode === 'attract' ? 0 : 2) + Math.sin(t * 7) * 0.3;
    heroTex.needsUpdate = true;

    // la sala respira con la musica: alone a terra, luce dello schermo e frontalino
    const e = getEnergy();
    underglow.material.opacity = 0.05 + e * 0.3;
    screenLight.intensity += e * 6;
    refs.mq.material.color.setScalar(1.0 + e * 0.25);

    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i]; c.t += dt / 0.4;
      c.m.position.y = c.y0 + (c.y1 - c.y0) * clamp(c.t, 0, 1);
      c.m.rotation.x += dt * 12;
      if (c.t >= 1.05) { scene.remove(c.m); coins.splice(i, 1); }
    }
    if (!reduced) grade.uniforms.time.value = t;
    composer.render();
  });
}
