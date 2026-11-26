// Falcon Ridge — tuning numbers for the whole game.
// One place for speeds, sizes, colours and the course layout so the
// other modules never hard-code a magic number twice.
export const CFG = {
  // World
  seed: 20261126,
  courseLength: 4600, // z of the far runway threshold
  valleyHalf: 150, // |x| below this is mostly flat valley floor
  mountainStart: 225, // |x| above this rises into peaks
  mountainPeak: 320, // typical peak height
  waterLevel: 2.5, // a lake sits in the valley floor

  // Runways (x centre, z start, length, width)
  runwayA: { x: 0, z0: -30, length: 300, width: 26 },
  runwayB: { x: 40, z0: 4400, length: 320, width: 26 },

  // Flight model
  minSpeed: 30,
  maxSpeed: 210,
  cruiseSpeed: 120,
  accel: 55, // speed gained per second toward the throttle target
  maxPitch: 0.55,
  maxRoll: 1.05,
  turnRate: 1.0, // heading change per second at full roll
  rollRate: 2.6,
  pitchRate: 1.9,
  sinkRate: 14, // gentle sink when the engine is idle

  // Fuel and scoring
  fuelMax: 100,
  fuelBurn: 0.55, // per second at cruise throttle
  fuelBurnFull: 1.05, // per second at full throttle
  ringFuel: 5,
  ringScore: 100,
  landScore: 500,

  // Rings
  ringCount: 12,
  ringRadius: 22,
  ringFirstZ: 420,
  ringSpacing: 360,

  // Camera
  camBehind: 14,
  camAbove: 4.5,
  fov: 1.05, // vertical field of view, radians

  // Colours
  skyTop: '#1d4e89',
  skyMid: '#7fb2e5',
  skyLow: '#f7c98b',
  sunColor: '#fff3c4',
  grassLow: '#4d7a3a',
  grassHigh: '#7d9b52',
  rock: '#6e6258',
  snow: '#eef3f7',
  water: '#2f6f9e',
  runwayDark: '#2c2f36',
  runwayMark: '#f2f2e8',
  ringGold: '#ffc233',
  ringGreen: '#7dff8a',
};

export const SHOTS = {
  start: { x: 0, y: 9, z: 20, heading: 0, pitch: 0, roll: 0, speed: 0, throttle: 0.55 },
  play: { x: -28, y: 64, z: 1360, heading: 0.12, pitch: -0.04, roll: 0.28, speed: 150, throttle: 0.72 },
  approach: { x: 22, y: 58, z: 4200, heading: 0.05, pitch: -0.08, roll: -0.1, speed: 105, throttle: 0.42 },
  canyon: { x: -95, y: 150, z: 2650, heading: -0.22, pitch: 0.05, roll: -0.62, speed: 175, throttle: 0.85 },
};
