// Both motifs are centered and fit within a circle of radius 10.
export const triquetraPath = 'M0 -9 C-5 -5 -5 5 7.79 4.5 C6.83 -1.83 -1.83 -6.83 -7.79 4.5 C-1.83 6.83 6.83 1.83 0 -9 Z';
export const trisquelArmPath = 'M0 0 C-1 -3 0 -8 3 -8 C6 -8 7 -4 5 -3 C3 -2 2 -4 3 -5';
export const trisquelAngles = [0, 120, 240];


// Coordinates are in units of one hundredth of the shorter frame edge.
const oakTrunk = 'M0 0 C-1 -2 -.8 -5 -1 -7 C-1.6 -9 -.1 -11 -.8 -13 M-1 -7 C-2 -9 -5 -9 -6 -11 M-1 -8 C.6 -10 3 -9.5 5.5 -12 M-.3 -10 C.8 -11.2 1 -12.8 2 -14 M-3.4 -9.4 C-4.1 -11 -4 -12 -5 -13.1 M-5.8 -11 C-7.5 -11.1 -8.6 -11.7 -10 -12.6 M4 -10.6 C6.3 -10.6 8.5 -12.1 9.5 -13 M0 0 Q-1.5 .4 -3 .7 M0 0 Q1.6 .1 3.4 .65';
const oakTwigs = 'M-8.3 -11.8 Q-9 -13 -10.3 -13.25 M-7.6 -11.5 Q-8 -10.4 -10 -10.2 M-6 -11 Q-6.1 -12.9 -7.5 -13.5 M-4.1 -11.1 Q-2.7 -12.1 -2.4 -13.2 M-.6 -12 Q-1.7 -13.8 -1.6 -15 M1.1 -12.5 Q2.9 -12.7 3.6 -14.1 M5.4 -12 Q5.4 -13.6 6.7 -14.1 M6 -11.6 Q7.7 -11.4 9.2 -11.6 M7.9 -12 Q8.1 -13.5 9.1 -14';
const cornerTwig = 'M0 7 C.8 3 -.9 1 1 0 C3 -.9 6 .8 10 -.6 M.4 3.7 Q2 2.4 2.1 1.1 M4 .1 Q5 -.9 5 -2 M6.2 .1 Q7 1.25 8.3 1.35 M.2 5 Q-.8 4.1 -1.1 3';

const panderetaPath = [
  'M-8.8 1.8 A9 5.9 -24 1 1 8.8 -1.8 A9 5.9 -24 1 1 -8.8 1.8 Z',
  'M-7.1 1.5 A7.3 4.5 -24 1 1 7.1 -1.5 A7.3 4.5 -24 1 1 -7.1 1.5 Z',
  'M-8.8 1.8 C-8.1 7.4 4.4 6.3 8.8 -1.8 M-8.8 1.8 L-8.5 3.8',
  'M-7 4.1 L-5 4.3 M-6.7 5 L-4.8 5.1 M-2.7 4.6 L-.7 4.25 M-2.5 5.4 L-.55 5 M2 3.5 L3.8 2.7 M2.3 4.3 L4.2 3.45 M5.8 1.2 L7 .05 M6.2 1.95 L7.55 .75',
].join(' ');
const celticCrossPath = 'M-5.7 -3 A6.4 6.4 0 0 1 -2 -6 M2 -6 A6.4 6.4 0 0 1 5.7 -3 M5.7 1 A6.4 6.4 0 0 1 2 4 M-2 4 A6.4 6.4 0 0 1 -5.7 1 M-2 -9 H2 V-3 H8 V1 H2 V9 H-2 V1 H-8 V-3 H-2 Z';
const fourLoopKnotPath = 'M0 -3 C-8 -11 -12 0 -7 2 C-4 3 -2 0 0 -3 C8 -11 12 0 7 2 C4 3 2 0 0 -3 Z M-3 0 C-11 8 0 12 2 7 C3 4 0 2 -3 0 C-11 -8 0 -12 2 -7 C3 -4 0 -2 -3 0 Z';

// The long roncón points back over the bag and the punteiro angles down from the neck.
const gaitaPath = [
  'M1 -2.6 C-.5 -3.4 -1 -4.9 -2.9 -4.6 C-4.4 -4.3 -5.5 -2.2 -6.5 -.9 C-8.4 1.8 -7.3 4.7 -4.1 5.2 C-.2 5.8 2.8 2.9 3.1 .7 C3.3 -.5 2.4 -1.7 1 -2.6 Z',
  'M-3.4 -4.4 L-9.9 -13.1 L-11.2 -13.9 L-9.4 -15.2 L-9 -13.7 L-1.6 -4.35 M-8.6 -11.2 L-7.4 -12 M-6.7 -8.8 L-5.6 -9.6 M-4.8 -6.3 L-3.7 -7.1',
  'M.75 -2.8 L3.8 -7.1 L5 -6.55 L2.15 -1.8 M3.1 .5 L9.35 6 L10.25 6.1 L9.15 7.55 L8.8 6.8 L2.5 2.15 M5.65 3.95 L6.1 3.45 M7.25 5.2 L7.7 4.7',
  'M-7 1.45 Q-4.9 3.8 -.7 3.65 M-7.4 .3 Q-8.4 1.1 -8.9 2.4 M-8.9 2.4 L-9.9 3.75 M-8.9 2.4 L-8.9 4.1',
].join(' ');

interface Ornament {
  path: string;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  opacity: number;
  lineWidth: number;
  rotation?: number;
}

export function collectionOrnaments(style: 'aurea' | 'escena' | 'galicia-gaita' | 'noite-estrelada', width: number, height: number): Ornament[] {
  const edge = Math.min(width, height) * 0.01;
  const left = 5.2 * edge;
  const top = 5.2 * edge;
  const right = width - left;
  const bottom = height - top;
  if (style === 'galicia-gaita') {
    return [
      { path: gaitaPath, x: 10.7 * edge, y: height - 5.3 * edge, scaleX: edge * 0.53, scaleY: edge * 0.53, opacity: 0.78, lineWidth: 0.65 },
      { path: panderetaPath, x: width - 8.5 * edge, y: height - 6.9 * edge, scaleX: edge * 0.57, scaleY: edge * 0.57, opacity: 0.74, lineWidth: 0.68 },
      { path: triquetraPath, x: 7 * edge, y: 7.2 * edge, scaleX: edge * 0.49, scaleY: edge * 0.49, opacity: 0.65, lineWidth: 0.68 },
      ...trisquelAngles.map(rotation => ({
        path: trisquelArmPath, x: width - 7 * edge, y: 7.2 * edge,
        scaleX: edge * 0.51, scaleY: edge * 0.51, opacity: 0.65, lineWidth: 0.75, rotation,
      })),
    ];
  }
  if (style === 'noite-estrelada') {
    return [
      { path: triquetraPath, x: 7 * edge, y: 7.2 * edge, scaleX: edge * 0.49, scaleY: edge * 0.49, opacity: 0.63, lineWidth: 0.68 },
      { path: fourLoopKnotPath, x: 7 * edge, y: height - 7.2 * edge, scaleX: edge * 0.49, scaleY: edge * 0.49, opacity: 0.59, lineWidth: 0.65 },
      { path: celticCrossPath, x: width - 7 * edge, y: height - 7.2 * edge, scaleX: edge * 0.46, scaleY: edge * 0.46, opacity: 0.58, lineWidth: 0.65 },
      ...trisquelAngles.map(rotation => ({
        path: trisquelArmPath, x: width - 7 * edge, y: 7.2 * edge,
        scaleX: edge * 0.51, scaleY: edge * 0.51, opacity: 0.64, lineWidth: 0.75, rotation,
      })),
    ];
  }
  if (style === 'aurea') {
    return [[left, top], [right, top], [left, bottom], [right, bottom]].flatMap(([x, y]) => [
      { path: triquetraPath, x, y, scaleX: edge * 0.31, scaleY: edge * 0.31, opacity: 0.66, lineWidth: 0.65 },
      { path: 'M-11 0 A11 11 0 1 0 11 0 A11 11 0 1 0 -11 0 Z', x, y, scaleX: edge * 0.31, scaleY: edge * 0.31, opacity: 0.32, lineWidth: 0.45 },
    ]);
  }

  return [
    { path: cornerTwig, x: left, y: top, scaleX: edge, scaleY: edge, opacity: 0.53, lineWidth: 0.24 },
    { path: cornerTwig, x: right, y: top, scaleX: -edge, scaleY: edge, opacity: 0.53, lineWidth: 0.24 },
    { path: cornerTwig, x: right, y: bottom, scaleX: -edge, scaleY: -edge, opacity: 0.46, lineWidth: 0.22 },
    { path: oakTrunk, x: 10.2 * edge, y: height - 2.65 * edge, scaleX: edge * 0.72, scaleY: edge * 0.72, opacity: 0.52, lineWidth: 0.46 },
    { path: oakTwigs, x: 10.2 * edge, y: height - 2.65 * edge, scaleX: edge * 0.72, scaleY: edge * 0.72, opacity: 0.4, lineWidth: 0.23 },
  ];
}
