// Sunset Neon GP — boot and the one loop. Input is read every frame, the
// world advances in fixed 1/60 s steps, and the renderer paints what is
// there. Screens: title, countdown, play, paused, results.
// ?seed=N fixes the decoration seed. ?shot=start|play|race|finish (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FINISH, EVENT_LAP, EVENT_WALL } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261203;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) renderer.showTouch = true;

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best lap then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, scene.countdown ?? 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastCountdown = 4;

  function announce(message) {
    status.textContent = message;
  }

  world.state.onCountdown = (n) => {
    lastCountdown = n;
    audio.countdown(n);
    if (n === 0) announce('Go!');
    else announce(`${n}…`);
  };

  function startRace() {
    audio.unlock();
    world.startCountdown();
    screen = SCREEN_COUNTDOWN;
    lastCountdown = 3;
    announce('3… 2… 1… Go!');
  }

  function endRace() {
    screen = SCREEN_OVER;
    audio.finish();
    if (world.state.bestLap && (!best || world.state.bestLap < best)) {
      best = world.state.bestLap;
      saveBest(best);
    }
    const pos = world.state.results ? world.state.results.find((r) => r.def.player)?.position : null;
    announce(`Race complete. You finished P${pos}. Best lap ${world.state.bestLap ? world.state.bestLap.toFixed(2) : '—'} seconds.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) audio.setMuted(!audio.isMuted());
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) {
      world.reset();
      screen = SCREEN_TITLE;
      announce('Sunset Neon GP. Press Enter or click to start.');
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startRace();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    if (screen === SCREEN_COUNTDOWN) {
      world.step(STEP, null, false);
      if (world.state.phase === 'race') screen = SCREEN_PLAY;
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const playerInput = {
      steer: input.steer(),
      throttle: input.throttle(),
      brake: input.brake(),
      drift: input.drift(),
      nitro: input.nitro(),
    };
    const events = world.step(STEP, playerInput, false);
    const player = world.player();
    audio.update(Math.min(1, Math.abs(player.speed) / 640), player.drifting, true);
    if (events & EVENT_WALL) {
      renderer.setShake(0.6);
      audio.bump();
    }
    if (events & EVENT_LAP) announce(`Lap ${Math.min(player.lap, 3)} of 3.`);
    if (events & EVENT_FINISH) endRace();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_COUNTDOWN || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const countdownValue = screen === SCREEN_COUNTDOWN ? Math.max(0, Math.ceil(world.state.countdown)) : lastCountdown;
    renderer.draw(world.state, screen, best, countdownValue);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  canvas.addEventListener('pointerdown', () => { audio.unlock(); renderer.showTouch = true; }, { once: false });

  announce('Sunset Neon GP. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
