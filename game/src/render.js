// Canvas renderer: one job — paint the race. World (grass, track, cars,
// particles) under a camera that follows the player, then the HUD
// (lap, speed, time, position, minimap) in screen space, then the
// title / countdown / paused / results screens.
import { FONT, LAPS, PALETTE, TRACK_WIDTH, WORLD } from './config.js';
import { createRandom } from './random.js';
import { sampleAt } from './track.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function fmtTime(t) {
  if (t === null || t === undefined || !Number.isFinite(t)) return '--:--.--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  let shake = 0;
  // Deterministic decoration: trees, tyre stacks, stands, billboards.
  const rng = createRandom(20261203);
  const trees = [];
  const stands = [];
  for (let i = 0; i < 90; i += 1) {
    trees.push({ x: rng() * WORLD.width, y: rng() * WORLD.height, r: 14 + rng() * 16 });
  }
  for (let i = 0; i < 6; i += 1) {
    stands.push({ x: 300 + rng() * 2000, y: 150 + rng() * 1400, w: 180 + rng() * 120, h: 46 });
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawTrack(state) {
    const track = state.track;
    const pts = track.samples;
    // Grass.
    const g = ctx.createLinearGradient(0, 0, 0, WORLD.height);
    g.addColorStop(0, '#2a7a44');
    g.addColorStop(0.55, PALETTE.grassA);
    g.addColorStop(1, PALETTE.grassB);
    ctx.fillStyle = g;
    ctx.fillRect(-80, -80, WORLD.width + 160, WORLD.height + 160);
    // Grass mowing stripes.
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    for (let y = 0; y < WORLD.height; y += 160) ctx.fillRect(-80, y, WORLD.width + 160, 80);
    // Sand run-off outside the hairpin.
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath(); ctx.ellipse(2160, 620, 150, 110, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(640, 420, 120, 90, -0.3, 0, Math.PI * 2); ctx.fill();

    // Track: neon rim, asphalt, centre dashes.
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
    };
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    path(); ctx.strokeStyle = PALETTE.asphaltEdge; ctx.lineWidth = TRACK_WIDTH + 12; ctx.stroke();
    path(); ctx.strokeStyle = PALETTE.asphalt; ctx.lineWidth = TRACK_WIDTH; ctx.stroke();
    path(); ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = TRACK_WIDTH - 26; ctx.stroke();
    // Centre dashed line.
    path(); ctx.strokeStyle = 'rgba(245,240,230,0.55)'; ctx.lineWidth = 4; ctx.setLineDash([26, 34]); ctx.stroke();
    ctx.setLineDash([]);
    // Red/white kerbs on the sharp corners.
    for (let i = 0; i < pts.length; i += 12) {
      if (track.curve[i] > 0.22) {
        const p = pts[i];
        const h = track.headings[i];
        for (const side of [-1, 1]) {
          const kx = p[0] + -Math.sin(h) * side * (TRACK_WIDTH / 2 - 4);
          const ky = p[1] + Math.cos(h) * side * (TRACK_WIDTH / 2 - 4);
          ctx.fillStyle = ((i / 12) % 2 === 0) ? PALETTE.kerbRed : PALETTE.kerbWhite;
          ctx.save();
          ctx.translate(kx, ky);
          ctx.rotate(h);
          ctx.fillRect(-7, -7, 14, 14);
          ctx.restore();
        }
      }
    }
    // Start / finish: checkered band across the track at s = 0.
    const start = sampleAt(track, 0);
    ctx.save();
    ctx.translate(start.x, start.y);
    ctx.rotate(start.heading);
    const cols = 8;
    const cw = TRACK_WIDTH / cols;
    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f8fafc';
        ctx.fillRect(-TRACK_WIDTH / 2 + c * cw, -14 + r * 14, cw, 14);
      }
    }
    ctx.restore();
    // "START" painted on the asphalt just after the line.
    const after = sampleAt(track, 60);
    ctx.save();
    ctx.translate(after.x, after.y);
    ctx.rotate(after.heading);
    ctx.fillStyle = 'rgba(245,240,230,0.9)';
    ctx.font = `900 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('START', 0, 0);
    ctx.restore();

    // Trees (skip ones on the track) and grandstands.
    for (const t of trees) {
      ctx.fillStyle = '#14532d';
      ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22c55e';
      ctx.beginPath(); ctx.arc(t.x - 4, t.y - 4, t.r * 0.62, 0, Math.PI * 2); ctx.fill();
    }
    for (const s of stands) {
      ctx.fillStyle = '#7c3aed';
      roundRect(s.x, s.y, s.w, s.h, 8); ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = `900 20px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('AURORA RIDGE', s.x + s.w / 2, s.y + s.h / 2);
    }
    // Sunset billboards are the purple AURORA RIDGE stands above.
  }

  function drawCar(car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(-22, -10, 46, 24, 8); ctx.fill();
    // Nitro flame.
    if (car.nitroActive) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(-24, -8); ctx.lineTo(-44 - Math.random() * 14, 0); ctx.lineTo(-24, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.moveTo(-24, -5); ctx.lineTo(-36, 0); ctx.lineTo(-24, 5); ctx.closePath(); ctx.fill();
    }
    // Body: silhouette differs by accent stripe.
    ctx.fillStyle = car.def.colour;
    roundRect(-23, -12, 46, 24, 8); ctx.fill();
    ctx.fillStyle = car.def.accent;
    ctx.fillRect(-6, -12, 10, 24);
    ctx.fillStyle = '#0f172a';
    roundRect(-4, -9, 14, 18, 4); ctx.fill(); // cockpit
    ctx.fillStyle = '#e2e8f0';
    roundRect(2, -8, 8, 16, 3); ctx.fill(); // windshield
    // Rear wing + headlights.
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-25, -13, 4, 26);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(21, -9, 3, 5);
    ctx.fillRect(21, 4, 3, 5);
    // Number.
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(-12, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = `900 10px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(car.def.number, -12, 0.5);
    ctx.restore();
    // Player marker.
    if (car.def.player) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(car.x, car.y, 34, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function drawMinimap(state, player) {
    const mw = 230;
    const mh = 150;
    const mx = W - mw - 16;
    const my = H - mh - 16;
    panel(mx, my, mw, mh);
    const sx = mw / WORLD.width;
    const sy = mh / WORLD.height;
    ctx.save();
    ctx.translate(mx, my);
    ctx.beginPath();
    ctx.moveTo(state.track.samples[0][0] * sx, state.track.samples[0][1] * sy);
    for (const p of state.track.samples) ctx.lineTo(p[0] * sx, p[1] * sy);
    ctx.closePath();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = PALETTE.asphaltEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    for (const car of state.cars) {
      ctx.fillStyle = car.def.colour;
      ctx.beginPath();
      ctx.arc(car.x * sx, car.y * sy, car.def.player ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (car.def.player) {
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(car.x * sx, car.y * sy, 8, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.restore();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('AURORA RIDGE', mx + 10, my + 18);
  }

  function drawHud(state, player, position) {
    const speedKmh = Math.round(Math.abs(player.speed) * 0.55);
    // Lap + position.
    panel(16, 16, 250, 92);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 40px ${FONT}`;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(`LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 32, 56);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 30px ${FONT}`;
    ctx.fillText(`P${position}/6`, 32, 94);
    // Time.
    panel(W / 2 - 190, 16, 380, 92);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(fmtTime(state.time), W / 2, 52);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText(`BEST LAP  ${fmtTime(state.bestLap)}`, W / 2, 82);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 15px ${FONT}`;
    const lapStart = state.time - (player.lapTimes.length ? 0 : 0);
    void lapStart;
    // Speed + nitro.
    panel(W - 266, 16, 250, 92);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `900 44px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${speedKmh}`, W - 66, 60);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText('km/h', W - 28, 60);
    // Nitro bar.
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(W - 250, 78, 218, 12, 6); ctx.fill();
    ctx.fillStyle = player.nitroActive ? '#38bdf8' : '#22d3ee';
    roundRect(W - 250, 78, 218 * Math.max(0, player.nitro), 12, 6); ctx.fill();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('NITRO  [SHIFT]', W - 250, 72);
    if (player.offTrack) {
      ctx.fillStyle = '#fbbf24';
      ctx.font = `900 22px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('OFF TRACK — SLOW!', W / 2, 132);
    }
    if (state.message && state.time < state.messageUntil) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `900 44px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(state.message, W / 2, 190);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('↑/W accelerate · ↓/S brake · ←/→ steer · SPACE drift · SHIFT nitro · P pause · R restart', 16, H - 14);
    drawMinimap(state, player);
  }

  function drawTouchButtons() {
    const btn = (x, y, label) => {
      ctx.fillStyle = 'rgba(10,12,24,0.45)';
      ctx.beginPath(); ctx.arc(x + 42, y + 42, 42, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = `900 30px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, x + 42, y + 44);
    };
    btn(18, H - 108, '◀');
    btn(114, H - 108, '▶');
    btn(18, H - 200, '▼');
    btn(W - 210, H - 108, '▲');
    btn(W - 114, H - 200, '⚡');
  }

  function drawTitle(state, best) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, 'rgba(30,10,60,0.55)');
    grad.addColorStop(1, 'rgba(10,12,24,0.82)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = `900 84px ${FONT}`;
    ctx.fillText('SUNSET NEON GP', W / 2, 190);
    ctx.fillStyle = '#ff2e88';
    ctx.font = `900 34px ${FONT}`;
    ctx.fillText('★ AURORA RIDGE ★', W / 2, 245);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 26px ${FONT}`;
    ctx.fillText('3 LAPS  ·  6 CARS  ·  HAIRPIN, S-BENDS & A LAST-CORNER DASH', W / 2, 300);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 22px ${FONT}`;
    ctx.fillText('Arrows / WASD to drive  ·  SPACE drift  ·  SHIFT nitro  ·  P pause  ·  R restart', W / 2, 350);
    ctx.fillText('Beat the field, watch the checkpoints — cutting the track never counts a lap.', W / 2, 384);
    ctx.fillStyle = '#22d3ee';
    ctx.font = `900 30px ${FONT}`;
    ctx.fillText('— PRESS ENTER OR CLICK TO START —', W / 2, 450);
    if (best) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `700 20px ${FONT}`;
      ctx.fillText(`Best lap here: ${fmtTime(best)}`, W / 2, 500);
    }
  }

  function drawResults(state) {
    ctx.fillStyle = 'rgba(10,12,24,0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd166';
    ctx.font = `900 64px ${FONT}`;
    ctx.fillText('RACE COMPLETE', W / 2, 120);
    const rows = state.results || [];
    const y0 = 190;
    panel(W / 2 - 330, y0 - 44, 660, 52 + rows.length * 44);
    ctx.font = `700 22px ${FONT}`;
    rows.forEach((r, i) => {
      const y = y0 + i * 44;
      ctx.fillStyle = i === 0 ? '#ffd166' : PALETTE.text;
      ctx.textAlign = 'left';
      ctx.fillText(`${r.position}`, W / 2 - 300, y);
      ctx.fillText(`${r.def.number}  ${r.def.driver} — ${r.def.name}`, W / 2 - 260, y);
      ctx.textAlign = 'right';
      ctx.fillText(fmtTime(r.time), W / 2 + 300, y);
    });
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText('Press R to race again  ·  Enter for a new grid', W / 2, y0 + rows.length * 44 + 90);
  }

  return {
    setShake(v) { shake = v; },
    showTouch: false,
    draw(state, screen, best, countdownValue) {
      ctx.clearRect(0, 0, W, H);
      // Grass beyond the world edge, so the camera never shows a void.
      ctx.fillStyle = PALETTE.grassB;
      ctx.fillRect(0, 0, W, H);
      const player = state.cars[0];
      // Camera follows the player, zooms out slightly at speed.
      const speedRatio = Math.min(1, Math.abs(player.speed) / 640);
      const zoom = 0.98 - speedRatio * 0.14;
      let cx = player.x - W / 2 / zoom;
      let cy = player.y - H / 2 / zoom;
      cx = Math.max(-160, Math.min(WORLD.width - W / zoom + 160, cx));
      cy = Math.max(-160, Math.min(WORLD.height - H / zoom + 160, cy));
      if (shake > 0) {
        cx += (Math.random() - 0.5) * shake * 14;
        cy += (Math.random() - 0.5) * shake * 14;
        shake = Math.max(0, shake - 0.03);
      }
      ctx.save();
      ctx.scale(zoom, zoom);
      ctx.translate(-cx, -cy);
      drawTrack(state);
      // Skid marks.
      for (const s of state.skids) {
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        ctx.fillStyle = `rgba(10,10,14,${0.35 * Math.min(1, s.life / 5)})`;
        ctx.fillRect(-14, -11, 26, 4);
        ctx.fillRect(-14, 7, 26, 4);
        ctx.restore();
      }
      // Cars, slowest first so the player draws on top.
      const order = [...state.cars].sort((a, b) => a.totalProgress - b.totalProgress);
      for (const car of order) drawCar(car);
      // Particles.
      for (const p of state.particles) {
        const a = Math.max(0, p.life / p.max);
        ctx.fillStyle = p.kind === 'smoke' ? `rgba(220,220,220,${a * 0.5})` : p.kind === 'spark' ? `rgba(253,224,71,${a})` : `rgba(56,189,248,${a})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (p.kind === 'smoke' ? 1.6 - a * 0.6 : 1), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      const pos = state.cars ? [...state.cars].sort((a, b) => b.totalProgress - a.totalProgress).indexOf(player) + 1 : 1;
      if (screen === SCREEN_TITLE) {
        drawHud(state, player, pos);
        drawTitle(state, best);
      } else if (screen === SCREEN_COUNTDOWN) {
        drawHud(state, player, pos);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffd166';
        ctx.font = `900 150px ${FONT}`;
        const label = countdownValue > 0 ? String(countdownValue) : 'GO!';
        ctx.fillText(label, W / 2, H / 2 + 50);
        ctx.fillStyle = PALETTE.text;
        ctx.font = `700 28px ${FONT}`;
        ctx.fillText('Lights out in…', W / 2, H / 2 - 90);
      } else if (screen === SCREEN_PAUSED) {
        drawHud(state, player, pos);
        ctx.fillStyle = 'rgba(10,12,24,0.7)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = PALETTE.text;
        ctx.font = `900 72px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('PAUSED', W / 2, H / 2);
        ctx.font = `700 24px ${FONT}`;
        ctx.fillText('P / Enter to resume  ·  R to restart', W / 2, H / 2 + 50);
      } else if (screen === SCREEN_OVER) {
        drawResults(state);
      } else {
        drawHud(state, player, pos);
      }
      if (this.showTouch) drawTouchButtons();
    },
  };
}
