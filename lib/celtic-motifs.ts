// Both motifs are centered and fit within a circle of radius 10.
export const triquetraPath = 'M0 -9 C-5 -5 -5 5 7.79 4.5 C6.83 -1.83 -1.83 -6.83 -7.79 4.5 C-1.83 6.83 6.83 1.83 0 -9 Z';
export const trisquelArmPath = 'M0 0 C-1 -3 0 -8 3 -8 C6 -8 7 -4 5 -3 C3 -2 2 -4 3 -5';
export const trisquelAngles = [0, 120, 240];


// Coordinates are in units of one hundredth of the shorter frame edge.
const oakTrunk = 'M0 0 C-1 -2 -.8 -5 -1 -7 C-1.6 -9 -.1 -11 -.8 -13 M-1 -7 C-2 -9 -5 -9 -6 -11 M-1 -8 C.6 -10 3 -9.5 5.5 -12 M-.3 -10 C.8 -11.2 1 -12.8 2 -14 M-3.4 -9.4 C-4.1 -11 -4 -12 -5 -13.1 M-5.8 -11 C-7.5 -11.1 -8.6 -11.7 -10 -12.6 M4 -10.6 C6.3 -10.6 8.5 -12.1 9.5 -13 M0 0 Q-1.5 .4 -3 .7 M0 0 Q1.6 .1 3.4 .65';
const oakTwigs = 'M-8.3 -11.8 Q-9 -13 -10.3 -13.25 M-7.6 -11.5 Q-8 -10.4 -10 -10.2 M-6 -11 Q-6.1 -12.9 -7.5 -13.5 M-4.1 -11.1 Q-2.7 -12.1 -2.4 -13.2 M-.6 -12 Q-1.7 -13.8 -1.6 -15 M1.1 -12.5 Q2.9 -12.7 3.6 -14.1 M5.4 -12 Q5.4 -13.6 6.7 -14.1 M6 -11.6 Q7.7 -11.4 9.2 -11.6 M7.9 -12 Q8.1 -13.5 9.1 -14';
const cornerTwig = 'M0 7 C.8 3 -.9 1 1 0 C3 -.9 6 .8 10 -.6 M.4 3.7 Q2 2.4 2.1 1.1 M4 .1 Q5 -.9 5 -2 M6.2 .1 Q7 1.25 8.3 1.35 M.2 5 Q-.8 4.1 -1.1 3';

export function collectionOrnaments(style: 'aurea' | 'escena', width: number, height: number) {
  const edge = Math.min(width, height) * 0.01;
  const left = 5.2 * edge;
  const top = 5.2 * edge;
  const right = width - left;
  const bottom = height - top;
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
