import type { VisualStyleId } from './types';

const atmosphere = {
  sonceibe: 'fireflies',
  'rock-galego': 'lights',
  'folk-atlantico': 'mist',
  'ska-ceibe': 'lights',
  'galicia-gaita': 'mist',
  'taberna-galega': 'embers',
  'noite-estrelada': 'stars',
  'papel-e-tinta': 'dust',
  'rustico-ramas': 'dust',
  'bosque-da-triquetra': 'fireflies',
  'pedra-do-trisquel': 'mist',
  aurea: 'dust',
  atlantico: 'mist',
  escena: 'lights',
} as const satisfies Partial<Record<VisualStyleId, keyof typeof palettes>>;

const palettes = {
  stars: ['#e3efff', '#b9c9ef'],
  fireflies: ['#e9ca76', '#bbc77d'],
  embers: ['#eb9351', '#dcc183'],
  dust: ['#cfb982', '#bca674'],
  lights: ['#d3a178', '#e7bf9c'],
  mist: ['#92c4c0', '#bacbd9'],
};

function drawMist(ctx: CanvasRenderingContext2D, w: number, h: number, time: number, side: number) {
  for (const direction of [-1, 1]) {
    const x = w * 0.5 + direction * w * 0.36 + Math.sin(time * 0.21 + direction) * side * 0.055;
    const y = h * 0.79 + Math.cos(time * 0.17 + direction) * side * 0.04;
    const radius = side * 0.23;
    const haze = ctx.createRadialGradient(x, y, 0, x, y, radius);
    haze.addColorStop(0, 'rgba(152,192,201,0.12)');
    haze.addColorStop(1, 'rgba(152,192,201,0)');
    ctx.fillStyle = haze;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
}

export function drawStyleAtmosphere(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  style: VisualStyleId | undefined,
  time: number,
  animated: boolean,
) {
  if (!style || !Object.prototype.hasOwnProperty.call(atmosphere, style)) return;
  const kind = atmosphere[style as keyof typeof atmosphere];
  if (!animated && kind !== 'stars') return;
  const side = Math.min(w, h);
  ctx.save();
  if (kind === 'mist') {
    drawMist(ctx, w, h, time, side);
  } else {
    const stars = kind === 'stars';
    for (let i = 0; i < (stars ? 42 : 20); i++) {
      const unitX = (i * 193 % 251) / 251;
      const unitY = (i * 211 % 257) / 257;
      const outer = 0.035 + unitX * 0.11;
      const phase = i * 2.4;
      const speed = 0.52 + (i % 5) * 0.12;
      const twinkle = animated ? ((1 + Math.sin(time * speed + phase)) / 2) ** 2 : 0.48;
      const drift = stars ? 0 : Math.sin(time * 0.26 + phase) * side * 0.026;
      const x = w * (i % 2 ? 1 - outer : outer) + drift * 0.35;
      const y = h * (0.055 + unitY * 0.89) - drift;
      const radius = side * (0.0015 + (i % 3) * 0.0007);
      ctx.globalAlpha = twinkle * (stars ? 0.46 : 0.27);
      ctx.fillStyle = style === 'papel-e-tinta' ? '#836343' : palettes[kind][i % 2];
      ctx.beginPath();
      if (kind === 'lights') {
        ctx.ellipse(x, y, radius * 1.8, radius * 0.75, -0.5, 0, Math.PI * 2);
      } else {
        ctx.arc(x, y, radius, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }
  ctx.restore();
}
