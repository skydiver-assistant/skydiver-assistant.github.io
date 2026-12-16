// The 3D replay scene of the track demo, loaded only when the demo comes into view.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { sampleJump, type Phase } from './sampleJump';

const COLORS: Record<Phase, number> = { aircraft: 0x14b0b0, freefall: 0x4c9bff, canopy: 0x45c25a };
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
    time: root.querySelector<HTMLElement>('[data-time]')!,
  };

  const pts = sampleJump();
  const duration = pts[pts.length - 1].t;
  // Scene units are metres, 1:1 on every axis. Three.js: y up, so north goes to -z.
  const v = (p: { x: number; z: number; h: number }) => new THREE.Vector3(p.x, p.h, -p.z);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x2b5f99, 9000, 16000);
  const camera = new THREE.PerspectiveCamera(45, 1, 10, 40000);

  scene.add(new THREE.HemisphereLight(0xdfeeff, 0x2d4a2a, 1.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(2000, 5000, 1500);
  scene.add(sun);

  // Ground: fields around the drop zone.
  const groundSize = 9000;
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(groundSize, groundSize),
    new THREE.MeshLambertMaterial({ color: 0x4f7a3f }),
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const grid = new THREE.GridHelper(groundSize, 45, 0x8fb37a, 0x8fb37a);
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.35;
  grid.position.y = 1;
  scene.add(grid);
  // Landing target.
  const target = new THREE.Mesh(
    new THREE.RingGeometry(18, 34, 40),
    new THREE.MeshBasicMaterial({ color: 0xffd34d, side: THREE.DoubleSide }),
  );
  target.rotation.x = -Math.PI / 2;
  target.position.y = 2;
  scene.add(target);

  // The track, one tube per phase.
  const phases: Phase[] = ['aircraft', 'freefall', 'canopy'];
  for (const phase of phases) {
    const idx = pts.map((p, i) => (p.phase === phase ? i : -1)).filter((i) => i >= 0);
    // Join each phase to the next so the line has no gaps.
    const last = idx[idx.length - 1];
    if (last + 1 < pts.length) idx.push(last + 1);
    const curve = new THREE.CatmullRomCurve3(idx.map((i) => v(pts[i])));
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, idx.length * 2, 16, 8, false),
      new THREE.MeshLambertMaterial({ color: COLORS[phase], emissive: COLORS[phase], emissiveIntensity: 0.35 }),
    );
    scene.add(tube);
  }
  // Shadow of the track on the ground.
  const shadow = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts.map((p) => new THREE.Vector3(p.x, 3, -p.z))),
    new THREE.LineBasicMaterial({ color: 0x1d3320, transparent: true, opacity: 0.6 }),
  );
  scene.add(shadow);
  // Drop lines at the exit and the opening.
  for (const phase of ['freefall', 'canopy'] as Phase[]) {
    const p = pts.find((q) => q.phase === phase)!;
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([v(p), new THREE.Vector3(p.x, 0, -p.z)]),
      new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 60, gapSize: 40, transparent: true, opacity: 0.5 }),
    );
    line.computeLineDistances();
    scene.add(line);
  }

  // The skydiver.
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(48, 24, 16),
    new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xff5a4e, emissiveIntensity: 0.8 }),
  );
  scene.add(marker);
  const markerDrop = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: 0xff5a4e, transparent: true, opacity: 0.6 }),
  );
  scene.add(markerDrop);

  // Three-quarter view, as the app opens it: frame the whole track from about 22 degrees above.
  const box = new THREE.Box3().setFromPoints(pts.map(v));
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
    const dist = (radius * 1.08) / Math.sin(Math.min(vFov, hFov) / 2);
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
    const pos = markerDrop.geometry.attributes.position as THREE.BufferAttribute;
    pos.setXYZ(0, p.x, p.h, -p.z);
    pos.setXYZ(1, p.x, 0, -p.z);
    pos.needsUpdate = true;
    out.phase.textContent = LABEL[p.phase];
    out.phase.style.color = '#' + COLORS[p.phase].toString(16).padStart(6, '0');
    out.alt.textContent = `${Math.round(p.h)} m`;
    out.vs.textContent = `${Math.round(p.vSpeed * 3.6)} km/h`;
    out.gs.textContent = `${Math.round(p.gSpeed * 3.6)} km/h`;
    const s = Math.round(t);
    out.time.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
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
