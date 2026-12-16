/**
 * A made-up but plausible jump for the website demo: aircraft run, exit at 4,000 m,
 * freefall to an opening at about 1,150 m, then a canopy flight with a landing pattern.
 * Distances are metres: x = east, z = north, h = height above the landing area.
 */
export type Phase = 'aircraft' | 'freefall' | 'canopy';

export interface TrackPoint {
  t: number; // seconds from the start of the recording
  x: number;
  z: number;
  h: number;
  vSpeed: number; // descent, m/s (positive = down)
  gSpeed: number; // ground speed, m/s
  phase: Phase;
}

const DT = 0.5;

export function sampleJump(): TrackPoint[] {
  const pts: TrackPoint[] = [];
  let t = 0;

  // Aircraft run: 16 s heading east at 45 m/s, 4,000 m.
  let x = -820;
  let z = -260;
  let h = 4000;
  for (; t < 16; t += DT) {
    pts.push({ t, x, z, h, vSpeed: 0, gSpeed: 45, phase: 'aircraft' });
    x += 45 * DT;
    z += 2 * DT;
  }

  // Freefall: throw decays, descent builds up to about 55 m/s.
  const exitT = t;
  while (h > 1150) {
    const s = t - exitT;
    const vDown = 55 * (1 - Math.exp(-s / 4.2));
    const vEast = 45 * Math.exp(-s / 3) + 3;
    const vNorth = 2 * Math.exp(-s / 3) + 1.5;
    pts.push({ t, x, z, h, vSpeed: vDown, gSpeed: Math.hypot(vEast, vNorth), phase: 'freefall' });
    x += vEast * DT;
    z += vNorth * DT;
    h -= vDown * DT;
    t += DT;
  }

  // Canopy: deploy (a few seconds of slowing down), then a pattern to the landing at (0, 0).
  const waypoints: Array<[number, number]> = [
    [x, z],
    [x + 210, z + 120],
    [300, 180],
    [90, 320],
    [-170, 250],
    [-200, -170],
    [0, -210],
    [0, 0],
  ];
  const legs = waypoints.slice(1).map((p, i) => {
    const a = waypoints[i];
    return { a, b: p, len: Math.hypot(p[0] - a[0], p[1] - a[1]) };
  });
  const total = legs.reduce((sum, l) => sum + l.len, 0);
  const openH = h;
  const flight = 10; // m/s forward speed under canopy
  let dist = 0;
  const canopyStart = t;
  while (dist < total) {
    const s = t - canopyStart;
    const slow = Math.min(1, s / 4); // the canopy inflates over ~4 s
    let left = dist;
    const leg = legs.find((l) => (left <= l.len ? true : ((left -= l.len), false))) ?? legs[legs.length - 1];
    const f = leg.len === 0 ? 0 : Math.min(1, left / leg.len);
    const px = leg.a[0] + (leg.b[0] - leg.a[0]) * f;
    const pz = leg.a[1] + (leg.b[1] - leg.a[1]) * f;
    const hNow = Math.max(0, openH * (1 - dist / total));
    const fwd = flight + (1 - slow) * 20;
    const vDown = (openH / total) * fwd; // height falls with distance, so this matches the track
    pts.push({ t, x: px, z: pz, h: hNow, vSpeed: vDown, gSpeed: fwd, phase: 'canopy' });
    dist += fwd * DT;
    t += DT;
  }
  pts.push({ t, x: 0, z: 0, h: 0, vSpeed: 0, gSpeed: 0, phase: 'canopy' });
  return pts;
}

export function summary(pts: TrackPoint[]) {
  const exit = pts.find((p) => p.phase === 'freefall')!;
  const open = pts.find((p) => p.phase === 'canopy')!;
  const maxDescent = Math.max(...pts.map((p) => p.vSpeed));
  return {
    exitHeight: Math.round(exit.h),
    openingHeight: Math.round(open.h),
    freefallSeconds: Math.round(open.t - exit.t),
    maxDescentKmh: Math.round(maxDescent * 3.6),
    duration: Math.round(pts[pts.length - 1].t),
  };
}
