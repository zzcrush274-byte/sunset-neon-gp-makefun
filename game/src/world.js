// Race state: one job — run the race. Grid, countdown, laps, checkpoints,
// timing, positions, particles and skid marks. Physics lives in physics.js,
// rival decisions in ai.js.
import { CAR, FIELD, LAPS, STEP } from './config.js';
import { buildTrack, sampleAt } from './track.js';
import { makeCar, stepCar, collideCars } from './physics.js';
import { driveCar } from './ai.js';

export const EVENT_FINISH = 1;
export const EVENT_LAP = 2;
export const EVENT_WALL = 4;

const CHECKPOINTS = [0.25, 0.5, 0.75];

export function createWorld(seed) {
  const track = buildTrack();
  const state = {
    track, seed, time: 0, countdown: 0, phase: 'title', // title|countdown|race|finished
    cars: [], particles: [], skids: [], results: null,
    bestLap: null, lastLapStart: 0, message: '', messageUntil: 0,
  };

  function gridSpot(i) {
    // Two abreast, behind the start line, player on pole.
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -42 : 42;
    const s = track.length - 70 - row * 62;
    const p = sampleAt(track, s);
    return { x: p.x + -Math.sin(p.heading) * side, y: p.y + Math.cos(p.heading) * side, heading: p.heading, s };
  }

  function reset() {
    state.time = 0;
    state.countdown = 3.6;
    state.phase = 'title';
    state.particles = [];
    state.skids = [];
    state.results = null;
    state.bestLap = null;
    state.lastLapStart = 0;
    state.message = '';
    state.cars = FIELD.map((def, i) => {
      const spot = gridSpot(i);
      const car = makeCar(def, spot.x, spot.y, spot.heading);
      car.s = spot.s;
      car.trackIndex = 0;
      car.lap = 1;
      car.checkpoint = 0;
      car.totalProgress = spot.s - track.length; // behind the line: negative
      car.raceOffset = [-38, 30, -18, 44, -52, 12][i] || 0;
      car.finished = false;
      car.finishTime = null;
      car.lapTimes = [];
      car.lastLapStart = 0;
      car.lastLapMark = 0;
      car.distance = -70 - Math.floor(i / 2) * 62; // metres behind the line, by grid row
      return car;
    });
    // Locate every car on the track once, so progress starts correct.
    for (const car of state.cars) {
      const p = sampleAt(track, car.s);
      car.trackIndex = p.index;
    }
  }

  function addParticles(car, kind) {
    if (state.particles.length > 420) return;
    const back = car.angle + Math.PI;
    for (let i = 0; i < (kind === 'smoke' ? 2 : 5); i += 1) {
      state.particles.push({
        x: car.x + Math.cos(back) * 20 + (Math.random() - 0.5) * 14,
        y: car.y + Math.sin(back) * 20 + (Math.random() - 0.5) * 14,
        vx: Math.cos(back) * 40 + (Math.random() - 0.5) * 60,
        vy: Math.sin(back) * 40 + (Math.random() - 0.5) * 60,
        life: kind === 'smoke' ? 0.7 : 0.35,
        max: kind === 'smoke' ? 0.7 : 0.35,
        kind,
        size: kind === 'smoke' ? 9 + Math.random() * 8 : 3 + Math.random() * 3,
      });
    }
  }

  function lapProgress(car) {
    // Unwrapped distance covered since the green light: the grid sits
    // behind the line, so this starts negative and grows smoothly.
    return car.distance ?? 0;
  }

  function step(dt, playerInput, autopilot) {
    let events = 0;
    if (state.phase === 'countdown') {
      const prev = Math.ceil(state.countdown);
      state.countdown -= dt;
      if (Math.ceil(state.countdown) !== prev && state.countdown > 0) {
        // Countdown beep handled by main via onCountdown callback.
        if (state.onCountdown) state.onCountdown(Math.ceil(state.countdown));
      }
      if (state.countdown <= 0) {
        state.phase = 'race';
        state.time = 0;
        state.lastLapStart = 0;
        if (state.onCountdown) state.onCountdown(0);
      }
      return 0;
    }
    if (state.phase !== 'race') return 0;
    state.time += dt;

    for (const car of state.cars) {
      if (car.finished) continue;
      let input;
      if (car.def.player && !autopilot) input = playerInput;
      else {
        // Rubber-band against the leader, whoever that is: cars a long
        // way back get a small pace lift, a runaway leader eases off, so
        // the field stays close for a whole race without deciding it.
        const leader = Math.max(...state.cars.map((c) => c.totalProgress));
        const gap = leader - car.totalProgress;
        const band = gap > 500 ? 1.05 : gap < -500 ? 0.97 : 1;
        input = driveCar(car, track, state.cars, dt, band);
      }
      const ev = {};
      stepCar(car, input, track, dt, ev);
      // Unwrap the along-track distance so positions stay smooth across
      // the start/finish line.
      car.prevS = car.lastS;
      if (car.lastS !== undefined) {
        let ds = car.s - car.lastS;
        if (ds > track.length / 2) ds -= track.length;
        if (ds < -track.length / 2) ds += track.length;
        car.distance = (car.distance ?? 0) + ds;
      }
      car.lastS = car.s;
      if (ev.wall && car.def.player) events |= EVENT_WALL;
      if (car.drifting || car.offTrack) addParticles(car, 'smoke');
      if (car.nitroActive) addParticles(car, 'flame');
      if (ev.wall) addParticles(car, 'spark');
      if (car.drifting) {
        state.skids.push({ x: car.x, y: car.y, angle: car.angle, life: 5 });
        if (state.skids.length > 500) state.skids.splice(0, state.skids.length - 500);
      }
      // Checkpoints then the finish line, in order — no shortcut laps.
      const frac = car.s / track.length;
      if (car.checkpoint < CHECKPOINTS.length && frac >= CHECKPOINTS[car.checkpoint] && frac < CHECKPOINTS[car.checkpoint] + 0.2) {
        car.checkpoint += 1;
      }
      if (car.checkpoint >= CHECKPOINTS.length) {
        // Crossed the line: s wraps from near length back to near 0.
        if (car.prevS !== undefined && car.prevS > track.length * 0.92 && car.s < track.length * 0.08) {
          car.lap += 1;
          car.checkpoint = 0;
          const lapTime = state.time - car.lastLapStart;
          car.lastLapStart = state.time;
          car.lapTimes.push(lapTime);
          if (car.def.player) {
            state.bestLap = state.bestLap === null ? lapTime : Math.min(state.bestLap, lapTime);
            events |= EVENT_LAP;
            state.message = car.lap > LAPS ? 'FINISH!' : `LAP ${Math.min(car.lap, LAPS)} / ${LAPS}`;
            state.messageUntil = state.time + 1.6;
          }
          if (car.lap > LAPS) {
            car.finished = true;
            car.finishTime = state.time;
            if (car.def.player) {
              events |= EVENT_FINISH;
              finishRace();
            }
          }
        }
      }
      car.lastS = car.s;
      car.totalProgress = lapProgress(car);
    }

    // Car-to-car contact.
    for (let i = 0; i < state.cars.length; i += 1) {
      for (let j = i + 1; j < state.cars.length; j += 1) {
        if (collideCars(state.cars[i], state.cars[j]) && (state.cars[i].def.player || state.cars[j].def.player)) {
          events |= EVENT_WALL;
        }
      }
    }
    // Particles and skid fade.
    for (const p of state.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const s of state.skids) s.life -= dt * 0.25;
    state.skids = state.skids.filter((s) => s.life > 0);
    return events;
  }

  function finishRace() {
    state.phase = 'finished';
    const player = state.cars[0];
    // Rivals that have not finished get an estimated time from their gap.
    const rows = state.cars.map((car) => {
      let t = car.finishTime;
      if (t === null) {
        const gapPx = player.totalProgress - car.totalProgress;
        t = state.time + Math.max(0, gapPx / 480);
      }
      return { def: car.def, time: t, best: car.lapTimes.length ? Math.min(...car.lapTimes) : null, finished: car.finished };
    }).sort((a, b) => a.time - b.time);
    state.results = rows.map((r, i) => ({ ...r, position: i + 1 }));
  }

  function positionOf(car) {
    const sorted = [...state.cars].sort((a, b) => b.totalProgress - a.totalProgress);
    return sorted.indexOf(car) + 1;
  }

  reset();
  return {
    state, reset, step, positionOf,
    startCountdown() {
      reset();
      state.phase = 'countdown';
      state.countdown = 3.6;
      if (state.onCountdown) state.onCountdown(3);
    },
    player() { return state.cars[0]; },
  };
}
