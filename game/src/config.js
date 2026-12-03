// Sunset Neon GP — tuning, colours and the race format in one place.
// Original game: "Aurora Ridge", a sunset-neon circuit racer. No borrowed
// names, art or music from any commercial game.

export const STEP = 1 / 60;
export const LAPS = 3;
export const WORLD = { width: 2600, height: 1700 };
export const TRACK_WIDTH = 176;
export const BEST_KEY = 'sunset-neon-gp.best-lap';

// Control points of the Aurora Ridge circuit (closed loop, clockwise).
// A long start straight, a fast right kink, a hairpin, an S-bend, a
// downhill chicane and a sweeping last corner back onto the straight.
export const TRACK_POINTS = [
  [520, 1280], [980, 1330], [1450, 1290], [1880, 1150], [2160, 930],
  [2280, 660], [2180, 420], [1880, 300], [1520, 330], [1240, 210],
  [900, 240], [620, 420], [430, 700], [380, 1020],
];

export const CAR = {
  length: 46,
  width: 24,
  accel: 430,
  brake: 760,
  reverseMax: 190,
  maxSpeed: 640,
  grip: 3.1,
  offTrackGrip: 1.6,
  offTrackMax: 330,
};

// The six-car field. The player is #07 "Comet"; rivals are original
// characters with their own colour, silhouette accent and pace.
export const FIELD = [
  { name: 'Comet',   driver: 'YOU',    colour: '#ff9f1c', accent: '#ffd166', number: '07', player: true,  pace: 1.0 },
  { name: 'Vesper',  driver: 'MARA',   colour: '#ff2e88', accent: '#ff7ab8', number: '22', player: false, pace: 0.985 },
  { name: 'Halo',    driver: 'JUNO',   colour: '#22d3ee', accent: '#a5f3fc', number: '13', player: false, pace: 0.97 },
  { name: 'Ember',   driver: 'KAI',    colour: '#f43f5e', accent: '#fda4af', number: '41', player: false, pace: 0.955 },
  { name: 'Lumen',   driver: 'SABLE',  colour: '#a3e635', accent: '#d9f99d', number: '58', player: false, pace: 0.94 },
  { name: 'Nova',    driver: 'RUE',    colour: '#a78bfa', accent: '#ddd6fe', number: '90', player: false, pace: 0.925 },
];

export const PALETTE = {
  grassA: '#1d5c33',
  grassB: '#174a2a',
  sand: '#c98f4e',
  asphalt: '#2b2f3a',
  asphaltEdge: '#ff2e88',
  asphaltEdge2: '#22d3ee',
  kerbRed: '#e5484d',
  kerbWhite: '#f5f0e6',
  line: '#f5f0e6',
  text: '#f8fafc',
  muted: '#cbd5e1',
  panel: 'rgba(10, 12, 24, 0.72)',
  gold: '#ffd166',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
