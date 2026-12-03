// Aurora Ridge centreline: a closed Catmull-Rom spline through the control
// points, sampled densely so every car can be located on the track, laps
// and checkpoints can be counted, and rivals can follow a racing line.
import { TRACK_POINTS, TRACK_WIDTH } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack() {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const samples = [];
  const per = 64;
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < per; j += 1) samples.push(catmullRom(p0, p1, p2, p3, j / per));
  }
  // Cumulative distance along the loop, and heading at each sample.
  const dist = [0];
  for (let i = 1; i <= samples.length; i += 1) {
    const a = samples[i - 1];
    const b = samples[i % samples.length];
    dist.push(dist[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = dist[samples.length];
  const headings = samples.map((_, i) => {
    const a = samples[i];
    const b = samples[(i + 1) % samples.length];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  });
  // Curvature ahead: how sharply the track turns in the next stretch.
  const curve = samples.map((_, i) => {
    const ahead = headings[(i + 40) % samples.length];
    let d = ahead - headings[i];
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return Math.abs(d);
  });
  return { samples, dist, length, headings, curve, halfWidth: TRACK_WIDTH / 2 };
}

export function sampleAt(track, s) {
  const len = track.length;
  let x = ((s % len) + len) % len;
  // Binary search on cumulative distance.
  let lo = 0;
  let hi = track.samples.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (track.dist[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  const i = Math.max(0, lo - 1);
  const segLen = track.dist[i + 1] - track.dist[i] || 1;
  const t = (x - track.dist[i]) / segLen;
  const a = track.samples[i];
  const b = track.samples[(i + 1) % track.samples.length];
  return {
    x: a[0] + (b[0] - a[0]) * t,
    y: a[1] + (b[1] - a[1]) * t,
    heading: track.headings[i],
    curve: track.curve[i],
    index: i,
  };
}

/** Nearest point on the centreline to (x, y), searching near a hint index. */
export function locate(track, x, y, hint) {
  const n = track.samples.length;
  let best = hint || 0;
  let bestD = Infinity;
  const span = 90;
  for (let k = -span; k <= span; k += 1) {
    const i = (((hint || 0) + k) % n + n) % n;
    const p = track.samples[i];
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  // If the hint was stale (teleport / reset), fall back to a full scan.
  if (bestD > 400 * 400) {
    for (let i = 0; i < n; i += 1) {
      const p = track.samples[i];
      const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y);
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  const p = track.samples[best];
  const q = track.samples[(best + 1) % n];
  // Project onto the segment for a smooth along-track distance.
  const vx = q[0] - p[0];
  const vy = q[1] - p[1];
  const segLen2 = vx * vx + vy * vy || 1;
  let t = ((x - p[0]) * vx + (y - p[1]) * vy) / segLen2;
  t = Math.max(0, Math.min(1, t));
  const s = track.dist[best] + t * Math.sqrt(segLen2);
  const px = p[0] + vx * t;
  const py = p[1] + vy * t;
  const lateral = (x - px) * -Math.sin(track.headings[best]) + (y - py) * Math.cos(track.headings[best]);
  return { s, lateral, dist: Math.sqrt(bestD), index: best, heading: track.headings[best] };
}
