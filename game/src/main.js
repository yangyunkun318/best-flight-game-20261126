// Falcon Ridge — game loop, flight model, scoring and screenshot poses.
// The plane flies a winding valley course: take off from runway A, thread
// twelve glowing rings, and put it down on runway B. Keyboard and mouse.
import { CFG, SHOTS } from './config.js';
import { buildRings, buildClouds, buildTrees, terrainHeight, isOverRunway } from './world.js';
import { bindInput, readPilot, endFrame } from './input.js';
import { render } from './render.js';
import { clamp, lerp } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const shotPose = shotName ? SHOTS[shotName] : null;

const game = {
  plane: null,
  rings: [],
  clouds: [],
  trees: [],
  nextRing: 0,
  ringsPassed: 0,
  score: 0,
  fuel: CFG.fuelMax,
  state: 'title',
  message: '',
  messageAt: -10,
  time: 0,
  distance: 0,
  shot: !!shotPose,
};

function resetPlane(pose) {
  game.plane = {
    x: pose.x,
    y: pose.y,
    z: pose.z,
    heading: pose.heading,
    pitch: pose.pitch,
    roll: pose.roll,
    speed: pose.speed,
    throttle: pose.throttle,
    rollTarget: pose.roll,
    pitchTarget: pose.pitch,
  };
}

function resetGame() {
  game.rings = buildRings();
  game.clouds = buildClouds();
  game.trees = buildTrees();
  game.nextRing = 0;
  game.ringsPassed = 0;
  game.score = 0;
  game.fuel = CFG.fuelMax;
  game.distance = 0;
  game.message = '';
  game.messageAt = -10;
  resetPlane({ x: 0, y: 9, z: 20, heading: 0, pitch: 0, roll: 0, speed: 0, throttle: 0.55 });
}

function say(text) {
  game.message = text;
  game.messageAt = game.time;
  if (statusEl) statusEl.textContent = text;
}

// Test-only autopilot (?auto=1): steers toward the next ring so a
// headless run can prove the loop, the rings and the landing work.
function autoPilot() {
  const p = game.plane;
  const ring = game.rings[game.nextRing];
  // After the last ring, aim for runway B and slow down to land on it.
  const target = ring || { x: CFG.runwayB.x, y: 12, z: CFG.runwayB.z0 + CFG.runwayB.length / 2 };
  const cruise = ring ? 0.65 : 0.25;
  let roll = 0;
  let pitch = 0;
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const dz = Math.max(30, target.z - p.z);
  const wantHeading = Math.atan2(dx, dz);
  let dh = wantHeading - p.heading;
  while (dh > Math.PI) dh -= 2 * Math.PI;
  while (dh < -Math.PI) dh += 2 * Math.PI;
  // Damp the bank with the current roll so the turn does not overshoot.
  roll = clamp(dh * 1.2 - p.roll * 0.6, -1, 1);
  const wantPitch = clamp(Math.atan2(dy, dz), -0.4, 0.4);
  pitch = clamp((wantPitch - p.pitch) * 1.5, -1, 1);
  // Hold the throttle near the cruise setting: the input is a rate,
  // so feed the error.
  const throttle = clamp((cruise - p.throttle) * 2.5, -1, 1);
  return {
    pitch,
    roll,
    throttle,
    brake: false,
    pause: false,
    restart: false,
    start: true,
  };
}

function step(dt) {
  const p = game.plane;
  const pilot = game.auto ? autoPilot() : readPilot();
  if (pilot.pause && (game.state === 'flying' || game.state === 'paused')) {
    game.state = game.state === 'paused' ? 'flying' : 'paused';
  }
  if (pilot.restart) {
    resetGame();
    game.state = 'flying';
    return;
  }
  if (game.state === 'title') {
    if (pilot.start) game.state = 'flying';
    return;
  }
  if (game.state !== 'flying') return;

  // Throttle: Shift up, Ctrl down, eased toward its target.
  p.throttle = clamp(p.throttle + pilot.throttle * dt * 0.55, 0, 1);
  const targetSpeed = CFG.minSpeed + p.throttle * (CFG.maxSpeed - CFG.minSpeed);
  const brake = pilot.brake ? 0.45 : 1;
  p.speed = lerp(p.speed, targetSpeed * brake, clamp(dt * 0.9, 0, 1));

  // Bank and pitch follow the stick directly: holding a key holds a
  // bank angle, releasing it levels the wings. (An integrator here
  // made the heading oscillate: two lags in series never settle.)
  p.pitchTarget = pilot.pitch * CFG.maxPitch;
  p.rollTarget = pilot.roll * CFG.maxRoll;
  p.pitch = lerp(p.pitch, p.pitchTarget, clamp(dt * 4, 0, 1));
  p.roll = lerp(p.roll, p.rollTarget, clamp(dt * 4, 0, 1));

  // Heading follows the bank; the nose follows the pitch.
  p.heading += p.roll * CFG.turnRate * dt * (0.65 + 0.35 * clamp(p.speed / CFG.cruiseSpeed, 0, 1));
  const climb = Math.sin(p.pitch) * p.speed;
  p.y += climb * dt;
  p.x += Math.sin(p.heading) * Math.cos(p.pitch) * p.speed * dt;
  p.z += Math.cos(p.heading) * Math.cos(p.pitch) * p.speed * dt;
  game.distance += p.speed * dt;
  game.score += Math.floor(p.speed * dt * 0.05);

  // Idle engine sinks; fuel burns with the throttle.
  if (p.throttle < 0.15) p.y -= CFG.sinkRate * dt * 0.4;
  const burn = lerp(CFG.fuelBurn, CFG.fuelBurnFull, p.throttle);
  game.fuel = Math.max(0, game.fuel - burn * dt);
  if (game.fuel <= 0 && p.throttle > 0.1) {
    p.throttle = 0.1;
    say('FUEL EMPTY — gliding!');
  } else if (game.fuel < 20 && Math.floor(game.time * 2) % 2 === 0) {
    say('LOW FUEL');
  }

  // Rings: crossing a ring's plane inside its radius scores.
  const ring = game.rings[game.nextRing];
  if (ring) {
    const dz = p.z - ring.z;
    if (dz > -2 && dz < 14) {
      const dx = p.x - ring.x;
      const dy = p.y - ring.y;
      if (Math.hypot(dx, dy) < ring.r + 4) {
        ring.passed = true;
        game.ringsPassed += 1;
        game.score += CFG.ringScore;
        game.fuel = Math.min(CFG.fuelMax, game.fuel + CFG.ringFuel);
        say(`RING +${CFG.ringScore}${ring.bonus ? '  BONUS!' : ''}`);
        game.nextRing += 1;
      } else if (dz > 10) {
        game.nextRing += 1;
        say('RING MISSED');
      }
    } else if (dz > 14) {
      game.nextRing += 1;
    }
  }

  // Ground: crash on terrain, land on a runway when slow and gentle.
  const ground = terrainHeight(p.x, p.z);
  const rw = isOverRunway(p.x, p.z);
  if (p.y <= ground + 1.2) {
    if (rw && p.speed < 95 && climb > -14 && Math.abs(p.roll) < 0.35) {
      game.state = 'landed';
      game.score += CFG.landScore + Math.round(game.fuel);
      say(`LANDED +${CFG.landScore}`);
    } else {
      game.state = 'crashed';
      say('CRASHED');
    }
    p.y = ground + 1.2;
    return;
  }
  if (p.y < ground + 6 && p.speed < 40 && !rw) {
    game.state = 'crashed';
    say('STALLED INTO THE HILLSIDE');
    return;
  }
  // Soft ceiling so the plane cannot leave the valley's sky.
  if (p.y > 420) {
    p.y = 420;
    p.pitch = Math.min(p.pitch, 0);
  }
  // Flying past the far runway without landing ends the run as a fly-by.
  if (p.z > CFG.courseLength + 260 && game.state === 'flying') {
    game.state = 'landed';
    game.score += 150;
    say('COURSE COMPLETE +150');
  }
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(innerWidth * dpr);
  canvas.height = Math.floor(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  game.time += dt;
  if (game.auto && game.time > 60 && !game.autoDone) {
    game.autoDone = true;
    const p = game.plane;
    document.title = JSON.stringify({
      auto: 'done',
      state: game.state,
      score: game.score,
      rings: game.ringsPassed,
      fuel: Math.round(game.fuel),
      x: Math.round(p.x),
      y: Math.round(p.y),
      z: Math.round(p.z),
      speed: Math.round(p.speed),
      time: Math.round(game.time),
    });
  }
  if (game.state === 'paused') {
    render(ctx, game, game.time);
  } else {
    step(dt);
    render(ctx, game, game.time);
  }
  endFrame();
  requestAnimationFrame(frame);
}

function poseForShot() {
  resetGame();
  resetPlane(shotPose);
  game.state = 'flying';
  // Settle the pose with a few fixed steps so the picture is stable.
  for (let i = 0; i < 24; i++) {
    game.time += 1 / 60;
    const p = game.plane;
    p.x += Math.sin(p.heading) * Math.cos(p.pitch) * p.speed * (1 / 60);
    p.z += Math.cos(p.heading) * Math.cos(p.pitch) * p.speed * (1 / 60);
    p.y += Math.sin(p.pitch) * p.speed * (1 / 60);
  }
  // Score the pose honestly: rings already behind the pose count.
  for (const ring of game.rings) {
    if (ring.z < game.plane.z - 5) {
      ring.passed = true;
      game.ringsPassed += 1;
      game.nextRing += 1;
      game.score += CFG.ringScore;
    }
  }
  if (shotName === 'start') {
    game.state = 'title';
    game.score = 0;
    game.ringsPassed = 0;
    game.nextRing = 0;
    for (const ring of game.rings) ring.passed = false;
  }
}

function boot() {
  window.__flightErrors = [];
  addEventListener('error', (e) => window.__flightErrors.push(String(e.message)));
  bindInput(canvas);
  resize();
  addEventListener('resize', resize);
  game.auto = params.get('auto') === '1';
  window.__flight = game;
  if (shotPose) {
    poseForShot();
    // In shot mode the picture is frozen: render once, then keep the
    // same frame so headless screenshots are deterministic.
    render(ctx, game, game.time);
    return;
  }
  resetGame();
  if (game.auto) game.state = 'flying';
  requestAnimationFrame(frame);
}

boot();
