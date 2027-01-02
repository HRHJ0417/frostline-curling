// Frostline Curling — shared geometry, teams and tuning constants.
// The sheet is drawn left (hack) to right (house) on a 1280x720 stage.

export const STAGE = { width: 1280, height: 720 };

// Geometry tuned so the house and stones carry the frame (broadcast
// framing): the tee sits left of centre and the house rings are large,
// so the target — not empty ice — is the first thing a glance catches,
// with the back line tangent to the twelve-foot. Draw weight still
// lands mid-Draw-zone: hack-to-button is 650px, needing ~260px/s.
export const SHEET = {
  left: 44,
  top: 98,
  right: 972,
  bottom: 662,
  centerY: 380,
  hackX: 118,
  hogX: 272,
  teeX: 768,
  backX: 926,
  houseRadius: 158,
  ringRadii: [158, 105, 53, 19],
};

export const STONE_RADIUS = 21;
// Swept ice is transient: the brush trail fades out completely in this
// many seconds, so it reads as freshly worked ice, never a permanent mark.
export const TRAIL_LIFE = 2.8;
export const STONES_PER_END = 8;

export const TEAMS = [
  {
    id: 0,
    name: 'Crimson',
    short: 'CRI',
    handle: '#d7263d',
    handleDark: '#8f1224',
    handleLight: '#ff8a96',
    ink: '#ffd9de',
  },
  {
    id: 1,
    name: 'Gold',
    short: 'GLD',
    handle: '#f2b705',
    handleDark: '#9a7300',
    handleLight: '#ffe27a',
    ink: '#fff3c4',
  },
];

// Ice physics, in stage pixels and seconds. A draw to the button needs
// roughly sqrt(2 * friction * 694) px/s of release speed.
export const ICE = {
  friction: 52, // px/s^2 of sliding deceleration on clean ice
  sweepFrictionFactor: 0.8, // sweeping warms the ice: the stone runs farther
  sweepCurlFactor: 0.5, // ...and holds a straighter line
  curlStrength: 9.2, // peak sideways acceleration from rotation, px/s^2
  restitution: 0.94, // stone-on-stone bounciness
  restSpeed: 5, // below this a stone is called stopped
};

export const SHOT = {
  minSpeed: 120,
  maxSpeed: 545,
  chargeRate: 0.52, // power units per second while the button is held
  // Named weight zones on the power meter, as fractions of full power.
  zones: [
    { name: 'Guard', from: 0.16, to: 0.27, color: '#7fd4c1' },
    { name: 'Draw', from: 0.29, to: 0.42, color: '#8ecbff' },
    { name: 'Takeout', from: 0.55, to: 0.74, color: '#ffb35c' },
    { name: 'Peel', from: 0.8, to: 0.97, color: '#ff7a8a' },
  ],
};

export function speedForPower(power) {
  return SHOT.minSpeed + (SHOT.maxSpeed - SHOT.minSpeed) * power;
}

export function powerForSpeed(speed) {
  return (speed - SHOT.minSpeed) / (SHOT.maxSpeed - SHOT.minSpeed);
}

// Clickable panel buttons, shared by the renderer and the input handler.
export const PANEL = { x: 992, width: 244 };
export const BUTTONS = [
  { id: 'curlLeft', label: 'Curl ↺', x: 1006, y: 560, w: 70, h: 34 },
  { id: 'curlRight', label: 'Curl ↻', x: 1084, y: 560, w: 70, h: 34 },
  { id: 'sweep', label: 'SWEEP', x: 1162, y: 560, w: 70, h: 34 },
  { id: 'pause', label: 'Pause', x: 1006, y: 604, w: 70, h: 30 },
  { id: 'help', label: 'Help', x: 1084, y: 604, w: 70, h: 30 },
  { id: 'sound', label: 'Sound', x: 1162, y: 604, w: 70, h: 30 },
];

// Same candidate library and position evaluation at every level; difficulty
// is execution error (aim/power) plus noise in which candidate gets called.
export const DIFFICULTIES = [
  { name: 'Club', aimError: 0.011, powerError: 0.028, choiceNoise: 0.55, blurb: 'Club AI: loose aim, loose calls — learn the ice.' },
  { name: 'Pro', aimError: 0.005, powerError: 0.014, choiceNoise: 0.22, blurb: 'Pro AI: tidy execution, occasional loose call.' },
  { name: 'World', aimError: 0.0025, powerError: 0.007, choiceNoise: 0.08, blurb: 'World AI: near-perfect weight, ruthless calls.' },
];

// Small deterministic RNG so the ice texture and demo scenes never change.
export function seededRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
