// The 3D replay scene of the track demo, loaded only when the demo comes into view.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { sampleJump, type Phase } from './sampleJump';

// The app's phase colours (light theme): cyan, primary blue, success green.
const COLORS: Record<Phase, number> = { aircraft: 0x00737d, freefall: 0x1d6bbe, canopy: 0x2b7a2f };
const LABEL: Record<Phase, string> = { aircraft: 'Aircraft', freefall: 'Freefall', canopy: 'Canopy' };

export function setup(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>('[data-stage]')!;
  const playBtn = root.querySelector<HTMLButtonElement>('[data-play]')!;
  const scrub = root.querySelector<HTMLInputElement>('[data-scrub]')!;
  const out = {
    phase: root.querySelector<HTMLElement>('[data-phase]')!,
    alt: root.querySelector<HTMLElement>('[data-alt]')!,
    vs: root.querySelector<HTMLElement>('[data-vs]')!,
    gs: root.querySelector<HTMLElement>('[data-gs]')!,
    meta: root.querySelector<HTMLElement>('[data-meta]')!,
  };

  const pts = sampleJump();
  const duration = pts[pts.length - 1].t;
  const exitHeight = Math.round(pts.find((p) => p.phase === 'freefall')!.h);
  // Scene units are metres, 1:1 on every axis. Three.js: y up, so north goes to -z.
  const v = (p: { x: number; z: number; h: number }) => new THREE.Vector3(p.x, p.h, -p.z);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 10, 40000);

  // Flat, unlit colours, like the app's 2D-drawn track.
  const flat = (color: number, opacity = 1) =>
    new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, side: THREE.DoubleSide });

  // Ground: a grey square a few times wider than the track's reach, with white cell lines.
  const reach = Math.max(...pts.map((p) => Math.max(Math.abs(p.x), Math.abs(p.z))));
  const groundSize = Math.ceil((reach * 2.4) / 500) * 500;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(groundSize, groundSize), flat(0x8a8a8a));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const grid = new THREE.GridHelper(groundSize, 14, 0xffffff, 0xffffff);
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.85;
  grid.position.y = 1;
  scene.add(grid);

  // The track, one tube per phase.
  const phases: Phase[] = ['aircraft', 'freefall', 'canopy'];
  for (const phase of phases) {
    const idx = pts.map((p, i) => (p.phase === phase ? i : -1)).filter((i) => i >= 0);
    // Join each phase to the next so the line has no gaps.
    const last = idx[idx.length - 1];
    if (last + 1 < pts.length) idx.push(last + 1);
    const curve = new THREE.CatmullRomCurve3(idx.map((i) => v(pts[i])));
    scene.add(new THREE.Mesh(new THREE.TubeGeometry(curve, idx.length * 2, 14, 8, false), flat(COLORS[phase])));
  }
  // Shadow of the track on the ground, and thin lines down from it as in the app.
  scene.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(p.x, 3, -p.z))),
    new THREE.LineBasicMaterial({ color: 0x5f6772, transparent: true, opacity: 0.7 }),
  ));
  const drops = pts.filter((_, i) => i % 40 === 0 || i === pts.length - 1);
  scene.add(new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(drops.flatMap((p) => [v(p), new THREE.Vector3(p.x, 0, -p.z)])),
    new THREE.LineBasicMaterial({ color: 0xdcdcdc, transparent: true, opacity: 0.9 }),
  ));

  // The skydiver: a dark dot with a ring in the current phase's colour.
  const marker = new THREE.Group();
  const dot = new THREE.Mesh(new THREE.SphereGeometry(34, 24, 16), flat(0x1c1c1c));
  const ringMaterial = flat(COLORS.aircraft);
  const ring = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), ringMaterial);
  ring.renderOrder = -1;
  (ring.material as THREE.Material).side = THREE.BackSide;
  marker.add(ring, dot);
  scene.add(marker);

  // Three-quarter view, as the app opens it: frame the whole track from about 22 degrees above.
  // Frame the track and the whole ground square.
  const half = groundSize / 2;
  const box = new THREE.Box3().setFromPoints([
    ...pts.map(v),
    new THREE.Vector3(-half, 0, -half),
    new THREE.Vector3(half, 0, half),
  ]);
  const centre = box.getCenter(new THREE.Vector3());
  const radius = box.getBoundingSphere(new THREE.Sphere()).radius;
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(centre);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = radius * 0.5;
  controls.maxDistance = radius * 6;
  controls.maxPolarAngle = Math.PI / 2 - 0.05; // never under the ground

  function frameTrack() {
    // Fit the bounding sphere in the narrower of the two fields of view.
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
    const dist = (radius * 1.1) / Math.sin(Math.min(vFov, hFov) / 2);
    const yaw = THREE.MathUtils.degToRad(40);
    const pitch = THREE.MathUtils.degToRad(22);
    camera.position.set(
      centre.x + dist * Math.cos(pitch) * Math.sin(yaw),
      centre.y + dist * Math.sin(pitch),
      centre.z + dist * Math.cos(pitch) * Math.cos(yaw),
    );
    controls.update();
  }

  function resize() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage);
  resize();
  frameTrack();

  let time = 0;
  let playing = false;
  let lastFrame = 0;
  const SPEED = 12; // replay is 12x real time

  function pointAt(t: number) {
    let i = Math.min(pts.length - 2, Math.max(0, Math.floor(t / 0.5)));
    while (i < pts.length - 2 && pts[i + 1].t < t) i++;
    const a = pts[i];
    const b = pts[i + 1];
    const f = Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t)));
    const lerp = (k: 'x' | 'z' | 'h' | 'vSpeed' | 'gSpeed') => a[k] + (b[k] - a[k]) * f;
    return { x: lerp('x'), z: lerp('z'), h: lerp('h'), vSpeed: lerp('vSpeed'), gSpeed: lerp('gSpeed'), phase: f < 0.5 ? a.phase : b.phase };
  }

  function show(t: number) {
    const p = pointAt(t);
    marker.position.copy(v(p));
    ringMaterial.color.setHex(COLORS[p.phase]);
    out.phase.textContent = LABEL[p.phase];
    out.phase.style.color = '#' + COLORS[p.phase].toString(16).padStart(6, '0');
    out.alt.textContent = `${Math.round(p.h)} m`;
    out.vs.textContent = `${Math.round(p.vSpeed * 3.6)} km/h`;
    out.gs.textContent = `${Math.round(p.gSpeed * 3.6)} km/h`;
    const s = Math.round(t);
    out.meta.textContent = `Time ${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s · Exit ${exitHeight} m`;
    scrub.value = String(Math.round((t / duration) * 1000));
  }

  function setPlaying(on: boolean) {
    playing = on;
    playBtn.textContent = on ? 'Pause' : 'Play';
  }

  playBtn.addEventListener('click', () => {
    if (!playing && time >= duration) time = 0;
    setPlaying(!playing);
  });
  scrub.addEventListener('input', () => {
    setPlaying(false);
    time = (Number(scrub.value) / 1000) * duration;
    show(time);
  });

  function frame(now: number) {
    const dt = lastFrame ? (now - lastFrame) / 1000 : 0;
    lastFrame = now;
    if (playing) {
      time = Math.min(duration, time + dt * SPEED);
      if (time >= duration) setPlaying(false);
      show(time);
    }
    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  show(0);
  requestAnimationFrame(frame);

  // Start playing once it is on screen, unless the visitor prefers less motion.
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setPlaying(true);
        io.disconnect();
      }
    }, { threshold: 0.4 });
    io.observe(root);
  }
}
