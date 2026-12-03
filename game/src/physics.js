// Car physics: one job — move a car for one fixed step, on or off the track.
// Steering bites harder at low speed, drifts bleed speed, grass slows you,
// and the walls (track edge + a margin) bounce you back with a spark.
import { CAR } from './config.js';
import { locate } from './track.js';

export function makeCar(def, x, y, heading) {
  return {
    def, x, y, angle: heading, speed: 0,
    steer: 0, drifting: false, offTrack: false, wallHit: 0,
    s: 0, lateral: 0, trackIndex: 0, nitro: 1.0, nitroActive: false,
  };
}

/**
 * input: { steer: -1..1, throttle: 0..1, brake: 0..1, drift: bool, nitro: bool }
 * Returns events: { wall: bool, offTrack: bool }.
 */
export function stepCar(car, input, track, dt, events) {
  const loc = locate(track, car.x, car.y, car.trackIndex);
  car.s = loc.s;
  car.lateral = loc.lateral;
  car.trackIndex = loc.index;
  car.offTrack = Math.abs(loc.lateral) > track.halfWidth + 6;
  const maxSpeed = car.offTrack ? CAR.offTrackMax : CAR.maxSpeed;
  const grip = car.offTrack ? CAR.offTrackGrip : CAR.grip;

  // Longitudinal: throttle, brake, reverse, drag, nitro. Nitro adds on
  // top of full throttle — it is a boost, never a slower substitute.
  car.nitroActive = false;
  if (input.nitro && car.nitro > 0.05 && input.throttle > 0 && !car.offTrack) {
    car.speed += CAR.accel * (input.throttle + 0.9) * dt;
    car.nitro = Math.max(0, car.nitro - dt * 0.35);
    car.nitroActive = true;
  } else if (input.throttle > 0) {
    car.speed += CAR.accel * input.throttle * dt;
  }
  if (input.brake > 0) {
    if (car.speed > 20) car.speed -= CAR.brake * input.brake * dt;
    else car.speed -= CAR.accel * 0.55 * input.brake * dt; // reverse
  }
  car.speed -= car.speed * 0.22 * dt; // drag
  if (car.speed > maxSpeed) car.speed = Math.max(maxSpeed, car.speed - 900 * dt);
  if (car.speed < -CAR.reverseMax) car.speed = -CAR.reverseMax;
  if (Math.abs(car.speed) < 4 && input.throttle === 0 && input.brake === 0) car.speed = 0;

  // Steering: sharper when slow, lazier at full speed; drift loosens the rear.
  const speedRatio = Math.min(1, Math.abs(car.speed) / CAR.maxSpeed);
  const steerAuthority = 2.9 - speedRatio * 1.5;
  car.drifting = input.drift && Math.abs(car.speed) > 180 && Math.abs(input.steer) > 0.2;
  const turn = input.steer * steerAuthority * (car.drifting ? 1.45 : 1) * (car.offTrack ? 0.7 : 1);
  car.angle += turn * dt * Math.sign(car.speed || 1) * Math.min(1, Math.abs(car.speed) / 120 + 0.25);
  if (car.drifting) car.speed *= 1 - 0.35 * dt;

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // Wall: past the asphalt edge plus a gravel margin, push back and slow.
  const after = locate(track, car.x, car.y, car.trackIndex);
  car.trackIndex = after.index;
  const limit = track.halfWidth + 34;
  let wall = false;
  if (Math.abs(after.lateral) > limit) {
    const over = Math.abs(after.lateral) - limit;
    const nx = -Math.sin(after.heading) * Math.sign(after.lateral);
    const ny = Math.cos(after.heading) * Math.sign(after.lateral);
    car.x -= nx * over;
    car.y -= ny * over;
    // A fresh hit costs speed; scraping along the wall only drags a
    // little, and the wall guides the car back parallel to the track
    // instead of trapping it in a bounce loop.
    if (car.wallHit <= 0) {
      car.speed *= 0.7;
      car.wallHit = 0.5;
    } else {
      car.speed *= 0.995;
    }
    let diff = after.heading - car.angle;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    // Only align when the car is pointing well off the track direction
    // (headed into the wall), never when reversing out of a spin.
    if (car.speed > 0 && Math.abs(diff) > 0.5) car.angle += diff * 0.22;
    wall = true;
  }
  if (car.wallHit > 0) car.wallHit -= dt;
  if (events) { events.wall = wall; events.offTrack = car.offTrack; }
  // Nitro slowly refills on the straight.
  if (!car.nitroActive) car.nitro = Math.min(1, car.nitro + dt * 0.03);
  return events;
}

/** Soft circle collision between two cars: push apart, share speed only
 * when one is clearly faster — a pack must not grind itself to a stop
 * by colliding every frame. */
export function collideCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 44;
  if (d === 0 || d >= min) return false;
  const nx = dx / d;
  const ny = dy / d;
  const push = (min - d) / 2;
  a.x -= nx * push; a.y -= ny * push;
  b.x += nx * push; b.y += ny * push;
  const faster = Math.max(a.speed, b.speed);
  const slower = Math.min(a.speed, b.speed);
  // Only exchange speed when one car is clearly closing on the other,
  // and do it symmetrically: both cars leave at the shared speed, so
  // no car is systematically taxed for being first in the pair order.
  if (faster - slower > 30) {
    const shared = ((a.speed + b.speed) / 2) * 0.99;
    a.speed = shared;
    b.speed = shared;
  }
  return true;
}
