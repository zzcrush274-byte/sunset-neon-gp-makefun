// Screenshot scenes behind ?shot=start|play|race|finish. Each one plays
// the real rules forward from a fresh grid for a fixed number of steps,
// steered by the same rival driver that steers the AI cars, so the frame
// is what a real race looks like and the same seed always gives the same
// frame. No mockups: every shot is the game running.
import { STEP } from './config.js';
import { driveCar } from './ai.js';
import { SCREEN_COUNTDOWN, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

/** Drive the player car with the AI driver for `seconds` of race time. */
function autopilotRace(world, seconds) {
  const state = world.state;
  state.phase = 'race';
  state.time = 0;
  state.lastLapStart = 0;
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (state.phase === 'finished') break;
    // Player input is ignored: driveCar steers car 0 via autopilot=true.
    world.step(SAMPLE, null, true);
  }
}

export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'play') {
    autopilotRace(world, 16);
    return { screen: SCREEN_PLAY, best: state.bestLap };
  }
  if (name === 'race') {
    autopilotRace(world, 22);
    return { screen: SCREEN_PLAY, best: state.bestLap };
  }
  if (name === 'finish') {
    autopilotRace(world, 240);
    if (state.phase === 'finished') return { screen: SCREEN_OVER, best: state.bestLap };
    return { screen: SCREEN_PLAY, best: state.bestLap };
  }
  // start (default): cars on the grid under the countdown lights — the
  // track, the field, the lap counter and the speed readout all in frame.
  return { screen: SCREEN_COUNTDOWN, best: 0, countdown: 3 };
}
