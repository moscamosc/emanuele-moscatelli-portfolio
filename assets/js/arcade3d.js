// Il cabinato in 3D, dentro una sala giochi anni '80: moquette a forme, neon, altri cabinati, le copertine dei trailer ai muri.
// Lo schermo del cabinato è il canvas di arcade.js usato come texture; tutto il gioco vive là.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { screenCanvas, controls, events, getState, getEnergy, TRACKS } from './arcade.js';
import { drawCover } from './player.js';
import { rng } from './audio.js';

const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const COL = { signal: '#FF4D1F', ochre: '#F0A41C', cobalt: '#2C46E8', sky: '#A9B8FF', ink: '#151412', paper: '#EEE9DF', night: '#0B0B1E', violet: '#7A3CFF' };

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
  scene.background = new THREE.Color('#05050f');
  scene.fog = new THREE.Fog('#07071a', 7, 20);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 60);

  // Bagliore (bloom): i neon e lo schermo sono più luminosi del bianco, e solo loro "sbordano".
  // Con il post-processing l'anti-aliasing del canvas non basta: si usa un buffer multicampione (MSAA).
  const target = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.6, 0.85));
  // tocco "cinema": angoli leggermente scuri e una grana appena percettibile
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, time: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; uniform float time; varying vec2 vUv;' +
      'float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }' +
      'void main(){ vec2 c = vUv - 0.5; float v = smoothstep(0.9, 0.25, length(c) * 1.25); vec4 col = texture2D(tDiffuse, vUv);' +
      'col.rgb *= mix(0.78, 1.0, v); col.rgb += (h(vUv * 900.0 + time) - 0.5) * 0.01; gl_FragColor = col; }',
  });
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  const std = (color, rough = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, ...extra });
  const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
  const hdr = (m, k) => { m.color.multiplyScalar(k); return m; }; // colore più chiaro del bianco: attiva il bagliore
  const mk = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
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
  scene.add(new THREE.HemisphereLight(0x8a8aff, 0x1a0a30, 0.9));
  const pl = (c, i, x, y, z, d = 14) => { const l = new THREE.PointLight(c, i, d, 2); l.position.set(x, y, z); scene.add(l); return l; };
  pl(0x2c46e8, 30, -4.5, 2.8, -1.5);
  pl(0xff4d1f, 26, 4.5, 2.8, -1.5);
  pl(0xffd9a8, 14, 0, 3.2, 1.5);
  const screenLight = pl(0x9bb0ff, 5, 0, 1.4, -1.6, 5);

  // ── Pavimento: grandi piastrelle lucide a scacchi, con le fughe scure ──
  const tiles = (() => {
    const S = 512, [c, x] = cvs(S, S), r = rng(9), T = S / 2;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      x.fillStyle = (i + j) % 2 ? '#17174f' : '#0b0b26'; x.fillRect(i * T, j * T, T, T);
      for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(255,255,255,${r() * 0.035})`; x.fillRect(i * T + r() * T, j * T + r() * T, 1 + r() * 2, 1 + r() * 2); } // venature
      const g = x.createLinearGradient(i * T, j * T, i * T + T, j * T + T); g.addColorStop(0, 'rgba(255,255,255,.05)'); g.addColorStop(1, 'rgba(0,0,0,.12)');
      x.fillStyle = g; x.fillRect(i * T, j * T, T, T);
    }
    x.strokeStyle = '#04040d'; x.lineWidth = 5;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) x.strokeRect(i * T + 2, j * T + 2, T - 4, T - 4);
    return tex(c, { repeat: [14.6, 18.75] });
  })();
  const floor = mk(new THREE.PlaneGeometry(17.5, 22.5), std('#ffffff', 0.3, { map: tiles, metalness: 0.2 }), 0, 0, 1.5);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  // Riflesso vero sulle piastrelle lucide (non su telefoni e schermi piccoli, dove costa troppo).
  if (!matchMedia('(pointer: coarse)').matches && innerWidth > 720) {
    const mirror = new Reflector(new THREE.PlaneGeometry(17.5, 22.5), { color: 0x9a9ab8, textureWidth: Math.round(innerWidth * 0.5), textureHeight: Math.round(innerHeight * 0.5), clipBias: 0.003 });
    mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, -0.003, 1.5);
    scene.add(mirror);
    floor.material.transparent = true; floor.material.opacity = 0.82;
  }

  // ── Pareti, soffitto, neon ──────────────────────────────────
  const RX = 6.5, ZB = -6, ZF = 9, RH = 3.6;
  const wallMat = std('#14143f', 0.95);
  const back = mk(new THREE.PlaneGeometry(2 * RX, RH), wallMat, 0, RH / 2, ZB); scene.add(back);
  for (const s of [-1, 1]) { const w = mk(new THREE.PlaneGeometry(ZF - ZB, RH), wallMat, s * RX, RH / 2, (ZB + ZF) / 2); w.rotation.y = -s * Math.PI / 2; scene.add(w); }
  const front = mk(new THREE.PlaneGeometry(2 * RX, RH), wallMat, 0, RH / 2, ZF); front.rotation.y = Math.PI; scene.add(front);
  const ceil = mk(new THREE.PlaneGeometry(2 * RX, ZF - ZB), std('#07071a', 1), 0, RH, (ZB + ZF) / 2); ceil.rotation.x = Math.PI / 2; scene.add(ceil);
  // zoccolo scuro
  for (const s of [-1, 1]) { const z = mk(box(0.04, 0.9, ZF - ZB), std('#0a0a26', 0.9), s * (RX - 0.02), 0.45, (ZB + ZF) / 2); scene.add(z); }
  scene.add(mk(box(2 * RX, 0.9, 0.04), std('#0a0a26', 0.9), 0, 0.45, ZB + 0.02));

  const glowTex = (() => { const [c, x] = cvs(8, 64); const gr = x.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 8, 64); return tex(c); })();
  function neon(x1, y1, z1, x2, y2, z2, color, glow = 0.75) {
    const len = Math.hypot(x2 - x1, y2 - y1, z2 - z1);
    const g = new THREE.Group();
    g.add(mk(box(len, 0.035, 0.035), hdr(basic(color), 3.5)));
    const gl = mk(new THREE.PlaneGeometry(len, glow), basic(color, { map: glowTex, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0, 0.03);
    g.add(gl);
    g.position.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2);
    scene.add(g);
    return g;
  }
  // linee orizzontali sulle tre pareti (le laterali sono ruotate)
  neon(-RX + 0.1, 2.35, ZB + 0.05, RX - 0.1, 2.35, ZB + 0.05, COL.signal);
  neon(-RX + 0.1, 0.92, ZB + 0.05, RX - 0.1, 0.92, ZB + 0.05, COL.cobalt);
  for (const s of [-1, 1]) {
    const lines = [[2.35, COL.ochre], [0.92, COL.sky]];
    for (const [y, c] of lines) {
      const g = new THREE.Group();
      g.add(mk(box(0.035, 0.035, ZF - ZB - 0.2), hdr(basic(c), 3.5)));
      const gl = mk(new THREE.PlaneGeometry(ZF - ZB - 0.2, 0.75), basic(c, { map: glowTex, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0, 0);
      gl.rotation.y = -s * Math.PI / 2; gl.position.x = -s * 0.03;
      g.add(gl); g.position.set(s * (RX - 0.05), y, (ZB + ZF) / 2); scene.add(g);
    }
  }
  // luci a soffitto
  const ceilLightMat = hdr(basic('#cfd6ff'), 2.5);
  for (let ix = -1; ix <= 1; ix++) for (let iz = 0; iz < 4; iz++) scene.add(mk(box(0.5, 0.02, 0.5), ceilLightMat, ix * 3.6, RH - 0.01, ZB + 2 + iz * 3.4));

  // insegna al neon con il nome: su una riga in orizzontale, su due in verticale, sempre sopra il cabinato
  const sign = (() => {
    const [c, x] = cvs(2048, 512);
    const map = tex(c);
    const m = mk(new THREE.PlaneGeometry(1, 1), hdr(basic('#ffffff', { map, transparent: true, depthWrite: false }), 1.8), 0, 0, ZB + 0.02);
    const draw = (txt, px, y, size, col, align = 'center') => {
      x.font = `${size}px "Press Start 2P", monospace`; x.textAlign = align; x.textBaseline = 'middle';
      x.shadowColor = col; x.shadowBlur = 28; x.fillStyle = col; x.fillText(txt, px, y);
      x.shadowBlur = 8; x.fillText(txt, px, y);
      x.shadowBlur = 0; x.fillStyle = '#fff6ee'; x.globalAlpha = 0.85; x.fillText(txt, px, y); x.globalAlpha = 1;
    };
    let layout = '';
    m.userData.layout = tall => {
      const l = tall ? 'tall' : 'wide';
      if (l === layout) return;
      layout = l;
      x.clearRect(0, 0, 2048, 512);
      if (tall) {
        draw('EMANUELE', 1024, 110, 104, COL.signal);
        draw('MOSCATELLI', 1024, 260, 104, COL.ochre);
        draw('SOUND DESIGN', 1024, 410, 48, COL.sky);
        m.scale.set(5.1, 1.275, 1); m.position.y = 2.85;
      } else {
        draw('EMANUELE', 96, 150, 96, COL.signal, 'left');
        draw('MOSCATELLI', 1952, 150, 96, COL.ochre, 'right');
        draw('SOUND DESIGN', 1024, 340, 48, COL.sky);
        m.scale.set(5.8, 1.45, 1); m.position.y = 2.46;
      }
      map.needsUpdate = true;
    };
    return m;
  })();
  scene.add(sign);

  // ── Cabinato ───────────────────────────────────────────────
  const W = 0.78, T = 0.05;
  const sideTex = (() => {
    const [c, x] = cvs(256, 256);
    x.fillStyle = COL.cobalt; x.fillRect(0, 0, 256, 256);
    x.fillStyle = COL.signal; x.fillRect(0, 0, 256, 54);
    x.fillStyle = COL.ochre; x.fillRect(0, 54, 256, 22);
    x.fillStyle = COL.sky; x.fillRect(0, 76, 256, 9);
    x.fillStyle = '#ffffff'; for (let i = 0; i < 7; i++) x.fillRect(20 + i * 34, 140 + ((i * 53) % 90), 4, 4);
    return tex(c, { repeat: [1, 1] });
  })();
  sideTex.wrapS = sideTex.wrapT = THREE.RepeatWrapping;

  const profile = new THREE.Shape();
  [[0, 0], [0.9, 0], [0.9, 0.84], [1.04, 0.97], [1.04, 1.03], [0.64, 1.07], [0.5, 1.64], [0.56, 1.64], [0.56, 1.98], [0.06, 1.98], [0, 1.9]].forEach(([a, b], i) => (i ? profile.lineTo(a, b) : profile.moveTo(a, b)));
  profile.closePath();
  const sideGeo = new THREE.ExtrudeGeometry(profile, { depth: T, bevelEnabled: false });

  const darkMat = std('#0c0c26', 0.7);
  const shared = {};
  shared.coinPlate = (() => {
    const [c, x] = cvs(256, 540);
    x.fillStyle = '#0a0a1c'; x.fillRect(0, 0, 256, 540);
    x.fillStyle = '#17173f'; x.fillRect(14, 14, 228, 512);
    x.fillStyle = '#05050f'; x.fillRect(70, 150, 116, 190);
    x.strokeStyle = COL.ochre; x.lineWidth = 6; x.strokeRect(70, 150, 116, 190);
    x.fillStyle = COL.ochre; x.font = '16px "Press Start 2P", monospace'; x.textAlign = 'center'; x.fillText('INSERT', 128, 196); x.fillText('COIN', 128, 224);
    x.fillStyle = '#000'; x.fillRect(110, 250, 36, 10);
    x.fillStyle = COL.sky; x.font = '11px "Press Start 2P", monospace'; x.fillText('1 PLAY', 128, 300);
    x.fillStyle = COL.signal; x.fillRect(40, 60, 176, 14); x.fillStyle = COL.ochre; x.fillRect(40, 80, 176, 6);
    return tex(c);
  })();
  // Grana per far sembrare laminato e vernice, non plastica liscia
  const noiseTex = (() => {
    const [c, x] = cvs(256, 256), r = rng(21);
    for (let i = 0; i < 256 * 256 / 3; i++) { const v = 90 + r() * 110; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(r() * 256, r() * 256, 1 + (r() < 0.2), 1); }
    return tex(c, { srgb: false, repeat: [3, 3] });
  })();
  const panelTex = (() => {
    const [c, x] = cvs(512, 256), r = rng(5);
    x.fillStyle = '#191926'; x.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 6000; i++) { x.fillStyle = `rgba(255,255,255,${r() * 0.05})`; x.fillRect(r() * 512, r() * 256, 1 + r() * 2, 1); }
    for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(255,255,255,${0.03 + r() * 0.05})`; const sx = r() * 512, sy = r() * 256; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + (r() - 0.5) * 70, sy + (r() - 0.5) * 18); x.stroke(); } // graffi
    x.fillStyle = COL.cobalt; x.fillRect(0, 0, 512, 8); x.fillStyle = COL.signal; x.fillRect(0, 8, 512, 4);
    const P = (lx, lz) => [(lx / W + 0.5) * 512, ((lz + 0.2) / 0.4) * 256];
    x.strokeStyle = 'rgba(238,233,223,.5)'; x.lineWidth = 2; x.fillStyle = 'rgba(238,233,223,.75)'; x.font = '10px "Press Start 2P", monospace'; x.textAlign = 'center';
    for (const [lx, lz, l] of [[0.1, 0.07, 'B'], [0.2, 0.02, 'A'], [0.0, 0.08, 'PLAY']]) { const [px, py] = P(lx, lz); x.beginPath(); x.arc(px, py, 28, 0, 7); x.stroke(); x.fillText(l, px, py + 48); }
    { const [jx, jy] = P(-0.2, 0.04); x.beginPath(); x.arc(jx, jy, 52, 0, 7); x.stroke(); x.fillText('1P', jx, jy + 74); }
    for (const [sx, sy] of [[16, 30], [496, 30], [16, 242], [496, 242]]) { x.fillStyle = '#8d8f99'; x.beginPath(); x.arc(sx, sy, 5, 0, 7); x.fill(); x.strokeStyle = '#2a2a33'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(sx - 3, sy - 3); x.lineTo(sx + 3, sy + 3); x.stroke(); }
    return { tex: tex(c) };
  })();
  const marqueeTex = (() => {
    const [c, x] = cvs(1024, 280);
    x.fillStyle = '#07071a'; x.fillRect(0, 0, 1024, 280);
    x.fillStyle = COL.ochre; for (let i = 0; i < 32; i++) { x.fillRect(12 + i * 32, 10, 12, 12); x.fillRect(12 + i * 32, 258, 12, 12); }
    const cols = [COL.cobalt, COL.sky];
    for (let i = 0; i < 22; i++) { const h = 50 + ((i * 41) % 110); for (let b = 0; b < h; b += 16) { x.fillStyle = b > 100 ? COL.signal : cols[i % 2]; x.fillRect(122 + i * 36, 236 - b - 12, 28, 12); } }
    const note = (nx, ny, s, col) => { x.fillStyle = col; x.fillRect(nx + s * 4, ny, s * 1.2, s * 7); x.fillRect(nx, ny + s * 6, s * 4, s * 2.5); x.fillRect(nx + s * 5, ny, s * 3, s * 1.4); };
    note(36, 50, 12, COL.signal); note(886, 50, 12, COL.ochre);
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

  function cabinet({ tint = '#ffffff', screenTex, hero = false }) {
    const cab = new THREE.Group();
    const sideMat = std(tint, 0.78, { map: sideTex, bumpMap: noiseTex, bumpScale: 0.9 });
    for (const s of [-1, 1]) {
      const m = mk(sideGeo, sideMat);
      m.rotation.y = -Math.PI / 2;
      m.position.x = s > 0 ? W / 2 + T : -W / 2;
      cab.add(m);
    }
    cab.add(mk(box(W, 1.9, 0.04), darkMat, 0, 0.95, 0.02));                           // dietro
    const door = mk(box(W, 0.84, 0.04), std('#ffffff', 0.8, { map: shared.coinPlate, bumpMap: noiseTex, bumpScale: 0.5 }), 0, 0.42, 0.88); cab.add(door);
    cab.add(mk(box(W, 0.02, 0.52), darkMat, 0, 1.99, 0.31));                          // tetto
    const mq = mk(box(W, 0.34, 0.05), [darkMat, darkMat, darkMat, darkMat, hdr(basic('#ffffff', { map: marqueeTex }), 1.8), darkMat], 0, 1.81, 0.535); cab.add(mq);
    // pannello comandi
    const pg = new THREE.Group(); pg.position.set(0, 1.035, 0.84); pg.rotation.x = 0.17; cab.add(pg);
    pg.add(mk(box(W, 0.035, 0.4), std('#15152a', 0.8)));
    const top = mk(new THREE.PlaneGeometry(W, 0.4), std('#ffffff', 0.7, { map: hero ? panelTex.tex : sideTex, bumpMap: noiseTex, bumpScale: 0.7 }), 0, 0.0185, 0); top.rotation.x = -Math.PI / 2; pg.add(top);
    // schermo
    const sg = new THREE.Group(); sg.position.set(0, 1.355, 0.57); sg.rotation.x = -0.2415; cab.add(sg);
    sg.add(mk(box(W - 0.02, 0.59, 0.03), std('#030308', 0.4), 0, 0, -0.015));
    const scr = mk(new THREE.PlaneGeometry(0.64, 0.48), hdr(basic('#ffffff', { map: screenTex, toneMapped: false }), 1.5), 0, 0, 0.002); sg.add(scr);
    const glass = mk(new THREE.PlaneGeometry(0.64, 0.48), basic('#ffffff', { map: scanTex, transparent: true, depthWrite: false }), 0, 0, 0.004); sg.add(glass);
    sg.add(mk(new THREE.PlaneGeometry(0.64, 0.48), basic('#ffffff', { map: sheenTex, transparent: true, depthWrite: false }), 0, 0, 0.0055));
    const shadow = mk(new THREE.PlaneGeometry(1.7, 1.9), basic('#ffffff', { map: blobTex, transparent: true, depthWrite: false }), 0, 0.01, 0.55);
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
      const slot = mk(box(0.07, 0.014, 0.012), std('#06060f', 0.6, { emissive: COL.ochre, emissiveIntensity: 0.15 }), 0, 0.445, 0.912);
      cab.add(slot); refs.slot = slot;
      const hit = mk(box(0.2, 0.26, 0.03), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), 0, 0.46, 0.915);
      hit.userData.action = 'coin'; pickables.push(hit); cab.add(hit);
      scr.userData.action = 'screen'; pickables.push(scr);
    }
    return cab;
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
    gr.addColorStop(0, 'rgba(120,150,255,.9)'); gr.addColorStop(1, 'rgba(120,150,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    const m = mk(new THREE.PlaneGeometry(3.6, 3.6), basic('#ffffff', { map: tex(c), transparent: true, opacity: 0.38, blending: THREE.AdditiveBlending, depthWrite: false }), 0, 0.015, -2.5);
    m.rotation.x = -Math.PI / 2; return m;
  })();
  scene.add(underglow);

  // pulviscolo luminoso che sale lento nella sala
  const DUST = 140, dpos = new Float32Array(DUST * 3), dr = rng(17);
  for (let i = 0; i < DUST; i++) { dpos[i * 3] = (dr() - 0.5) * 11; dpos[i * 3 + 1] = 0.2 + dr() * 3.2; dpos[i * 3 + 2] = -5 + dr() * 9; }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
  scene.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: new THREE.Color('#9bb0ff').multiplyScalar(2.2), size: 0.045, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })));

  const TINTS = ['#ff9a7a', '#a9b8ff', '#ffd27a', '#c9a6ff'];
  function bgCab(x, z, rot, i) {
    const c = cabinet({ tint: TINTS[i % TINTS.length], screenTex: bgScreens[i % 2].tex });
    c.position.set(x, 0, z); c.rotation.y = rot; scene.add(c);
  }
  [[-4.4, -5.3], [-2.9, -5.3], [2.9, -5.3], [4.4, -5.3]].forEach(([x, z], i) => bgCab(x, z, 0, i));
  [[-RX + 1.05, -2.2], [-RX + 1.05, 0.2]].forEach(([x, z], i) => bgCab(x, z, Math.PI / 2, i + 1));
  [[RX - 1.05, -2.2], [RX - 1.05, 0.2]].forEach(([x, z], i) => bgCab(x, z, -Math.PI / 2, i + 2));

  // sgabello di fronte al cabinato
  const stool = new THREE.Group();
  stool.add(mk(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 24), std(COL.signal, 0.5), 0, 0.62, 0));
  stool.add(mk(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 8), std('#1d1b2a', 0.4, { metalness: 0.6 }), 0, 0.3, 0));
  stool.add(mk(new THREE.CylinderGeometry(0.17, 0.2, 0.02, 24), std('#1d1b2a', 0.4, { metalness: 0.6 }), 0, 0.01, 0));
  stool.position.set(2.3, 0, -2.2); scene.add(stool);

  // ── Poster: le copertine dei brani ai muri ──────────────────
  const slots = [[-5.6, 2.75, ZB + 0.03, 0, 0], [-4.2, 2.75, ZB + 0.03, 0, 0], [4.2, 2.75, ZB + 0.03, 0, 0], [5.6, 2.75, ZB + 0.03, 0, 0],
    [-RX + 0.03, 2.45, -2.2, Math.PI / 2, 0], [-RX + 0.03, 2.45, 0.2, Math.PI / 2, 0], [RX - 0.03, 2.45, -2.2, -Math.PI / 2, 0], [RX - 0.03, 2.45, 0.2, -Math.PI / 2, 0]];
  TRACKS.slice(0, slots.length).forEach((w, i) => {
    const [x, y, z, ry] = slots[i];
    const [c, cx] = cvs(256, 256); drawCover(cx, 256, 256, w);
    const g = new THREE.Group();
    g.add(mk(box(0.98, 0.98, 0.04), std(COL.ink, 0.5), 0, 0, 0));
    g.add(mk(new THREE.PlaneGeometry(0.88, 0.88), basic('#ffffff', { map: tex(c) }), 0, 0, 0.022));
    g.position.set(x, y, z); g.rotation.y = ry; scene.add(g);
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
    fullTall: { look: [0, 1.2, -2.6], w: 1.5, h: 2.75 },    // telefono in verticale: sopra ci stanno le due righe del neon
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

    // la sala respira con la musica: alone, luce dello schermo, insegna del cabinato e neon col nome
    const e = getEnergy();
    underglow.material.opacity = 0.3 + e * 0.9;
    screenLight.intensity += e * 6;
    refs.mq.material[4].color.setScalar(1.7 + 0.25 * Math.sin(t * 3) + e * 1.5);
    const dip = Math.sin(t * 37) > 0.97 && Math.sin(t * 1.3) > 0.6 ? 0.8 : 0; // ogni tanto il neon sfarfalla
    sign.material.color.setScalar(1.8 + e * 0.9 - dip);
    const dp = dustGeo.attributes.position;
    for (let i = 0; i < DUST; i++) {
      let y = dp.getY(i) + dt * (0.04 + (i % 5) * 0.012 + e * 0.15);
      if (y > 3.4) y = 0.2;
      dp.setY(i, y); dp.setX(i, dp.getX(i) + Math.sin(t * 0.4 + i) * dt * 0.05);
    }
    dp.needsUpdate = true;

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
