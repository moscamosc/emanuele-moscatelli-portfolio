// Il cabinato in 3D dentro uno studio, con la luce del sole calcolata in Blender (sorgenti in tools/studio).
// Le texture in assets/studio contengono già luce e ombre: qui si aggiunge solo ciò che è vivo (schermo, comandi, frontalino, stampe).
// Lo schermo del cabinato è il canvas di arcade.js usato come texture; tutto il gioco vive là.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { screenCanvas, controls, events, getState, getEnergy, TRACKS } from './arcade.js';
import { drawCover } from './player.js';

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
  await Promise.all(['28px "Press Start 2P"', '900 100px Archivo', '500 20px "IBM Plex Mono"'].map(f => document.fonts.load(f))).catch(() => {});

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const aniso = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d5dbe4'); // il cielo fuori dalla finestra
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 60);

  // Un filo di bagliore, solo su schermo e frontalino.
  // Con il post-processing l'anti-aliasing del canvas non basta: si usa un buffer multicampione (MSAA).
  const target = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.12, 0.6, 1.0));
  // tocco "cinema": angoli leggermente scuri e una grana appena percettibile
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, time: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tDiffuse; uniform float time; varying vec2 vUv;' +
      'float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }' +
      'void main(){ vec2 c = vUv - 0.5; float v = smoothstep(0.9, 0.25, length(c) * 1.25); vec4 col = texture2D(tDiffuse, vUv);' +
      'col.rgb *= mix(0.8, 1.0, v); col.rgb += (h(vUv * 900.0 + time) - 0.5) * 0.02 * (0.1 + col.g); gl_FragColor = col; }',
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

  // ── Studio: geometria e luce precalcolata ──────────────────
  const small = matchMedia('(pointer: coarse)').matches || innerWidth <= 720; // sui telefoni texture a metà risoluzione
  const texLoader = new THREE.TextureLoader();
  const baked = name => texLoader.loadAsync(`assets/studio/${name}${small ? '-s' : ''}.webp`).then(tx => { tx.flipY = false; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = aniso; return tx; });
  const PARTS = ['floor', 'back', 'room', 'cab', 'props'];
  const [gltf, light, ...maps] = await Promise.all([new GLTFLoader().loadAsync('assets/studio/studio.glb'), baked('prints'), ...PARTS.map(baked)]);
  const part = n => gltf.scene.getObjectByName(n);
  PARTS.forEach((n, i) => { part(n).material = basic('#ffffff', { map: maps[i] }); });
  light.channel = 1;
  // superfici con grafica viva sotto la luce calcolata: stampe e piano dei comandi
  const lit = (name, canvasTex) => { canvasTex.flipY = false; canvasTex.needsUpdate = true; part(name).material = basic('#ffffff', { map: canvasTex, lightMap: light, lightMapIntensity: Math.PI }); };
  scene.add(gltf.scene);

  // luce per i pochi oggetti vivi (joystick, pulsanti, moneta): stesso sole, stessa direzione
  { const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); }
  scene.add(new THREE.HemisphereLight(0x9fb2d8, 0x3a2a22, 0.5));
  const sun = new THREE.DirectionalLight(0xffc48a, 2.4); sun.position.set(-6.15, 2.6, 4.25); scene.add(sun);

  // ── Cabinato: le parti vive ─────────────────────────────────
  const W = 0.78;
  const panelTex = (() => {
    const [c, x] = cvs(1552, 788); x.scale(2, 2);
    x.fillStyle = '#26262a'; x.fillRect(0, 0, 776, 394);
    const P = (lx, lz) => [(lx / 0.776 + 0.5) * 776, ((lz + 0.197) / 0.394) * 394];
    x.strokeStyle = 'rgba(238,233,223,.55)'; x.lineWidth = 1.5; x.fillStyle = COL.paper; x.font = '500 15px "IBM Plex Mono", monospace'; x.textAlign = 'center';
    for (const [lx, lz, l, rr] of [[0.1, 0.07, 'B', 41], [0.2, 0.02, 'A', 41], [0.0, 0.08, 'PLAY', 48]]) { const [px, py] = P(lx, lz); x.beginPath(); x.arc(px, py, rr, 0, 7); x.stroke(); x.fillText(l, px, py + rr + 19); }
    { const [jx, jy] = P(-0.2, 0.04); x.beginPath(); x.arc(jx, jy, 74, 0, 7); x.stroke(); x.fillText('1P', jx, jy + 95); }
    for (const sx of [22, 754]) for (const sy of [26, 368]) { const gr = x.createRadialGradient(sx - 2, sy - 2, 1, sx, sy, 8); gr.addColorStop(0, '#8b8b90'); gr.addColorStop(0.75, '#4a4a4f'); gr.addColorStop(1, '#101012'); x.fillStyle = gr; x.beginPath(); x.arc(sx, sy, 7, 0, 7); x.fill(); }
    return tex(c);
  })();
  lit('panel', panelTex);
  const marqueeTex = (() => { // frontalino retroilluminato: il nome, come nella testata del sito
    const [c, x] = cvs(1800, 720);
    x.fillStyle = '#fbf1e0'; x.fillRect(0, 0, 1800, 720);
    const H2 = 1616;
    x.textAlign = 'left';
    x.font = '900 300px Archivo'; if ('fontStretch' in x) x.fontStretch = 'extra-condensed';
    const k = Math.min(H2 / x.measureText('MOSCATELLI').width, 1.3), size = 300 * k;
    x.font = `900 ${size}px Archivo`; if ('fontStretch' in x) x.fontStretch = 'extra-condensed'; x.textBaseline = 'alphabetic'; // lo stretch va ridato dopo ogni cambio di font
    const cap = size * 0.686, gap = 44, top = (720 - 2 * cap - gap) / 2;
    x.fillStyle = COL.ink; x.fillText('EMANUELE', 92, top + cap);
    x.fillStyle = COL.signal; x.fillText('MOSCATELLI', 92, top + 2 * cap + gap);
    x.fillStyle = COL.ink; x.font = '500 46px "IBM Plex Mono", monospace'; if ('fontStretch' in x) x.fontStretch = 'normal'; x.textAlign = 'right';
    x.fillText('SOUND', 1708, top + 36); x.fillText('DESIGN', 1708, top + 92);
    // luce del tubo dietro il pannello: più forte al centro
    const gr = x.createRadialGradient(900, 360, 120, 900, 360, 1050); gr.addColorStop(0, 'rgba(90,50,20,0)'); gr.addColorStop(1, 'rgba(90,50,20,.42)'); x.fillStyle = gr; x.fillRect(0, 0, 1800, 720);
    return tex(c);
  })();
  const scanTex = (() => {
    const [c, x] = cvs(2, 2); x.fillStyle = 'rgba(0,0,0,0)'; x.clearRect(0, 0, 2, 2); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(0, 1, 2, 1);
    const tx = tex(c, { repeat: [1, 120], pixel: true }); tx.minFilter = THREE.NearestFilter; return tx;
  })();
  // riflesso diagonale sul vetro dello schermo
  const sheenTex = (() => {
    const [c, x] = cvs(64, 64), gr = x.createLinearGradient(0, 0, 64, 64);
    gr.addColorStop(0, 'rgba(255,240,220,.1)'); gr.addColorStop(0.45, 'rgba(255,240,220,.03)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return tex(c);
  })();
  const blobTex = (() => { const [c, x] = cvs(128, 128); const gr = x.createRadialGradient(64, 64, 4, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); return tex(c); })();

  const heroTex = tex(screenCanvas);
  heroTex.magFilter = THREE.NearestFilter; heroTex.minFilter = THREE.LinearMipmapLinearFilter;
  const pickables = [];
  const refs = {};

  {
    const cab = new THREE.Group(); cab.position.set(0, 0, -3.1); scene.add(cab);
    const mq = mk(new THREE.PlaneGeometry(W - 0.06, 0.288), basic('#ffffff', { map: marqueeTex }), 0, 1.823, 0.5565); cab.add(mq);
    const pg = new THREE.Group(); pg.position.set(0, 1.035, 0.84); pg.rotation.x = 0.17; cab.add(pg);
    const contact = (x, z, rad) => { const b = mk(new THREE.PlaneGeometry(rad * 2, rad * 2), basic('#ffffff', { map: blobTex, transparent: true, depthWrite: false }), x + rad * 0.12, 0.0192, z - rad * 0.08); b.rotation.x = -Math.PI / 2; pg.add(b); };
    contact(-0.2, 0.04, 0.095); contact(0.1, 0.07, 0.055); contact(0.2, 0.02, 0.055); contact(0, 0.08, 0.064);
    const sg = new THREE.Group(); sg.position.set(0, 1.355, 0.57); sg.rotation.x = -0.2415; cab.add(sg);
    const scr = mk(new THREE.PlaneGeometry(0.656, 0.492), hdr(basic('#ffffff', { map: heroTex, toneMapped: false }), 1.15), 0, 0, 0.002); sg.add(scr);
    sg.add(mk(new THREE.PlaneGeometry(0.656, 0.492), basic('#ffffff', { map: scanTex, transparent: true, depthWrite: false }), 0, 0, 0.004));
    sg.add(mk(new THREE.PlaneGeometry(0.656, 0.492), basic('#ffffff', { map: sheenTex, transparent: true, depthWrite: false }), 0, 0, 0.0055));
    refs.mq = mq; refs.scr = scr;
    {
      // joystick: piastra, cuffia di gomma, asta cromata, pomello opaco
      const stick = new THREE.Group(); stick.position.set(-0.2, 0.0185, 0.04); pg.add(stick);
      stick.add(mk(new THREE.CylinderGeometry(0.06, 0.06, 0.004, 28), std('#2b2b34', 0.5, { metalness: 0.7 }), 0, 0.002, 0));
      stick.add(mk(new THREE.CylinderGeometry(0.012, 0.045, 0.036, 24, 1, true), std('#0b0b0e', 0.92, { side: THREE.DoubleSide }), 0, 0.022, 0));
      const tilt = new THREE.Group(); tilt.position.y = 0.006; stick.add(tilt);
      tilt.add(mk(new THREE.CylinderGeometry(0.0065, 0.0065, 0.1, 12), std('#cfd1da', 0.28, { metalness: 0.9 }), 0, 0.05, 0));
      const ball = mk(new THREE.SphereGeometry(0.027, 24, 16), std('#a3260c', 0.35), 0, 0.105, 0); tilt.add(ball);
      ball.userData.action = 'stick'; pickables.push(ball);
      refs.stick = tilt; refs.stickBase = stick;
      // pulsanti: calotta concava opaca dentro un anello metallico, senza bagliori
      const capGeo = r => new THREE.LatheGeometry([[0.0001, 0.0], [r, 0.0], [r, 0.009], [r * 0.9, 0.0125], [r * 0.45, 0.0112], [0.0001, 0.0102]].map(([a, b]) => new THREE.Vector2(a, b)), 28);
      const bt = (x, z, r, color, action) => {
        const grp = new THREE.Group(); grp.position.set(x, 0.0185, z); pg.add(grp);
        grp.add(mk(new THREE.CylinderGeometry(r * 1.42, r * 1.42, 0.005, 28), std('#101015', 0.4, { metalness: 0.8 }), 0, 0.0025, 0));
        const cap = mk(capGeo(r), std(color, 0.42, { emissive: color, emissiveIntensity: 0.04, side: THREE.DoubleSide }), 0, 0.004, 0);
        cap.userData = { action, baseY: 0.004 }; grp.add(cap); pickables.push(cap); return cap;
      };
      refs.btnB = bt(0.1, 0.07, 0.025, '#8f9ed6', 'b');
      refs.btnA = bt(0.2, 0.02, 0.025, '#b8381e', 'a');
      refs.btnPlay = bt(0.0, 0.08, 0.03, '#c98a14', 'play');
      // gettoniera: targhetta con la fessura; il clic vale su tutto lo sportello
      const plateTex = (() => {
        const [c, x] = cvs(440, 280); x.fillStyle = '#141416'; x.fillRect(0, 0, 440, 280);
        x.fillStyle = COL.ochre; x.font = '28px "Press Start 2P", monospace'; x.textAlign = 'center'; x.fillText('INSERT COIN', 222, 92);
        return tex(c);
      })();
      cab.add(mk(new THREE.PlaneGeometry(0.205, 0.13), std('#ffffff', 0.5, { map: plateTex }), 0, 0.5, 0.9078));
      const slot = mk(box(0.07, 0.013, 0.006), std('#06060a', 0.6, { emissive: COL.ochre, emissiveIntensity: 0.15 }), 0, 0.475, 0.909);
      cab.add(slot); refs.slot = slot;
      const hit = mk(box(0.3, 0.4, 0.03), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), 0, 0.43, 0.925);
      hit.userData.action = 'coin'; pickables.push(hit); cab.add(hit);
      scr.userData.action = 'screen'; pickables.push(scr);
    }
  }

  // ── Stampe appoggiate al muro: le copertine dei lavori ──────
  ['print0', 'print1', 'print2'].forEach((n, i) => {
    const w = TRACKS[i % TRACKS.length], [c, cx] = cvs(768, 768); drawCover(cx, 768, 768, w);
    lit(n, tex(c));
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
    close: { look: [0, 1.4, -2.6], w: 1.05, h: 1.3 },
    screen: { look: [0, 1.27, -2.55], w: 0.95, h: 0.95 }, // schermo + joystick e pulsanti
    zoom: { look: [0, 1.355, -2.53], w: 0.7, h: 0.54 },     // solo lo schermo: poi si apre il video
  };
  // Altezza coperta dal menu in alto e dalla barra comandi in basso: il cabinato sta nello spazio libero tra i due.
  const bars = { top: 0, bottom: 0 };
  const autoLevel = () => (getState().mode === 'attract' ? 'full' : 'screen');
  const rig = { level: autoLevel(), pos: new THREE.Vector3(), look: new THREE.Vector3(), yaw: 0, pitch: 0 };
  function setLevel(l) { rig.level = l; $('bView')?.setAttribute('aria-pressed', String(l === 'room')); }
  function framing(level) {
    const a = camera.aspect;
    if (level === 'room') return { pos: new THREE.Vector3(0, 1.75, a < 0.9 ? 5.4 : 3.7), look: new THREE.Vector3(0, 1.6, -3.0) };
    const f = FRAME[level], tn = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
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
  renderer.setAnimationLoop(() => {
    const dt = Math.min(0.05, clock.getDelta()), t = clock.elapsedTime;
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
    camera.position.y = clamp(camera.position.y, 0.25, 3.5); camera.position.x = clamp(camera.position.x, -4.3, 4.8); // sempre dentro la stanza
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
    heroTex.needsUpdate = true;

    refs.mq.material.color.setScalar(1.0 + getEnergy() * 0.22); // il frontalino respira con la musica

    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i]; c.t += dt / 0.4;
      c.m.position.y = c.y0 + (c.y1 - c.y0) * clamp(c.t, 0, 1);
      c.m.rotation.x += dt * 12;
      if (c.t >= 1.05) { scene.remove(c.m); coins.splice(i, 1); }
    }
    if (!reduced) grade.uniforms.time.value = t;
    composer.render();
    document.body.classList.add('ready');
  });
}
