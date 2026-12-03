// Rival drivers and the screenshot autopilot: one job — decide throttle,
// steering, braking and nitro for a car that is not the player.
// Each rival follows the racing line (centreline + its own lateral offset),
// brakes for the corner ahead, and eases off when it is about to hit the
// car in front. The same driver steers the player car in ?shot= scenes.
import { CAR } from './config.js';
import { sampleAt } from './track.js';

export function driveCar(car, track, cars, dt, rubberBand) {
  const look = 90 + Math.abs(car.speed) * 0.55;
  const target = sampleAt(track, car.s + look);
  // Racing line: cut toward the inside of the corner ahead.
  const corner = sampleAt(track, car.s + 260);
  const turnSign = Math.sin(corner.heading - target.heading) >= 0 ? 1 : -1;
  const inside = corner.curve > 0.12 ? -turnSign * 34 : 0;
  const lateral = (car.raceOffset || 0) * 0.6 + inside * 0.5 + (car.evadeAge > 0 ? (car.evade || 0) : 0);
  const tx = target.x + -Math.sin(target.heading) * lateral;
  const ty = target.y + Math.cos(target.heading) * lateral;
  const dx = tx - car.x;
  const dy = ty - car.y;
  const want = Math.atan2(dy, dx);
  let steerAngle = want - car.angle;
  while (steerAngle > Math.PI) steerAngle -= 2 * Math.PI;
  while (steerAngle < -Math.PI) steerAngle += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, steerAngle * 2.4));

  // Corner speed: the sharper the turn ahead, the earlier it brakes.
  const ahead = sampleAt(track, car.s + 190);
  const sharp = ahead.curve;
  let targetSpeed = CAR.maxSpeed * (car.def?.pace ?? 0.95) * (rubberBand ?? 1);
  if (sharp > 0.35) targetSpeed = Math.min(targetSpeed, 300);
  else if (sharp > 0.18) targetSpeed = Math.min(targetSpeed, 430);
  else if (sharp > 0.08) targetSpeed = Math.min(targetSpeed, 540);

  // Do not rear-end the car ahead: lift, and pull to the other side to
  // overtake instead of queuing behind it.
  let throttle = car.speed < targetSpeed ? 1 : 0;
  let brake = car.speed > targetSpeed + 30 ? 1 : 0;
  for (const other of cars) {
    if (other === car) continue;
    const gap = other.s - car.s;
    const wrapped = gap < -track.length / 2 ? gap + track.length : gap > track.length / 2 ? gap - track.length : gap;
    if (wrapped > 0 && wrapped < 110 && Math.abs(other.lateral - car.lateral) < 46) {
      if (!car.evade || car.evadeAge === undefined || car.evadeAge <= 0) {
        car.evade = other.lateral > 0 ? -55 : 55;
        car.evadeAge = 1.2;
      }
      // While pulling alongside to pass, keep most of the throttle:
      // the pack stays close, but the faster car still gets past.
      throttle = car.evadeAge > 0 ? 0.85 : 0.6;
      brake = car.speed > other.speed + 80 ? 0.6 : 0;
    }
  }
  if (car.evadeAge !== undefined && car.evadeAge > 0) {
    car.evadeAge -= dt;
  }
  const nitro = targetSpeed > 560 && Math.abs(steer) < 0.25 && car.nitro > 0.4;
  return { steer, throttle, brake, drift: false, nitro };
}
