// Architectural Geometric SVG Shape Renderer
// Used by Spot-the-Difference & Clever Pattern Logic for crisp, tactile puzzle pieces

export const SHAPE_PALETTE = [
  { id: 'emerald', fill: '#0E6B58', label: 'زمردي' },
  { id: 'terracotta', fill: '#D14925', label: 'طيني' },
  { id: 'ochre', fill: '#D49218', label: 'خردلي' },
  { id: 'cobalt', fill: '#1E4D7B', label: 'أزرق' },
  { id: 'ink', fill: '#2B3137', label: 'فحمي' },
];

export const SHAPE_TYPES = [
  'circle',
  'square',
  'triangle',
  'diamond',
  'hexagon',
  'semicircle',
  'arch',
  'cross',
];

export const INNER_MARKS = ['none', 'dot', 'ring', 'slash', 'smallSquare'];

/**
 * Renders a crisp geometric SVG tile from a descriptor object:
 * { shape, color, rotation (0/90/180/270), inner, hollow (bool), scale (0.72|1), dots (0..3) }
 */
export function renderGeometricSVG(piece, size = 64) {
  const {
    shape = 'circle',
    color = '#0E6B58',
    rotation = 0,
    inner = 'none',
    hollow = false,
    scale = 1,
    cornerDot = false,
  } = piece;

  const stroke = 'var(--ink, #171A1E)';
  const fillColor = hollow ? 'none' : color;
  const strokeColor = hollow ? color : stroke;
  const strokeW = hollow ? 5 : 2.6;

  let mainPath = '';
  switch (shape) {
    case 'circle':
      mainPath = `<circle cx="50" cy="50" r="32" fill="${fillColor}" stroke="${strokeColor}" stroke-width="${strokeW}" />`;
      break;
    case 'square':
      mainPath = `<rect x="20" y="20" width="60" height="60" rx="6" fill="${fillColor}" stroke="${strokeColor}" stroke-width="${strokeW}" />`;
      break;
    case 'triangle':
      mainPath = `<polygon points="50,15 84,79 16,79" fill="${fillColor}" stroke="${strokeColor}" stroke-width="${strokeW}" stroke-linejoin="round" />`;
      break;
    case 'diamond':
      mainPath = `<polygon points="50,14 86,50 50,86 14,50" fill="${fillColor}" stroke="${strokeColor}" stroke-width="${strokeW}" stroke-linejoin="round" />`;
      break;
    case 'hexagon':
      mainPath = `<polygon points="50,15 81,32 81,68 50,85 19,68 19,32" fill="${fillColor}" stroke="${strokeColor}" stroke-width="${strokeW}" stroke-linejoin="round" />`;
      break;
    case 'semicircle':
      mainPath = `<path d="M18,62 A32,32 0 0,1 82,62 Z" fill="${fillColor}" stroke="${strokeColor}" stroke-width="${strokeW}" stroke-linejoin="round" />`;
      break;
    case 'arch':
      mainPath = `<path d="M22,80 L22,46 A28,28 0 0,1 78,46 L78,80 Z" fill="${fillColor}" stroke="${strokeColor}" stroke-width="${strokeW}" stroke-linejoin="round" />`;
      break;
    case 'cross':
      mainPath = `<path d="M39,17 H61 V39 H83 V61 H61 V83 H39 V61 H17 V39 H39 Z" fill="${fillColor}" stroke="${strokeColor}" stroke-width="${strokeW}" stroke-linejoin="round" />`;
      break;
    default:
      mainPath = `<circle cx="50" cy="50" r="30" fill="${fillColor}" stroke="${strokeColor}" stroke-width="${strokeW}" />`;
  }

  const innerStroke = hollow ? color : '#FFFDF8';
  const innerFill = hollow ? color : '#FFFDF8';
  let innerSvg = '';
  if (inner === 'dot') {
    innerSvg = `<circle cx="50" cy="52" r="8" fill="${innerFill}" stroke="${stroke}" stroke-width="1.5" />`;
  } else if (inner === 'ring') {
    innerSvg = `<circle cx="50" cy="52" r="12" fill="none" stroke="${innerStroke}" stroke-width="3.2" />`;
  } else if (inner === 'slash') {
    innerSvg = `<line x1="35" y1="67" x2="65" y2="37" stroke="${innerStroke}" stroke-width="4" stroke-linecap="round" />`;
  } else if (inner === 'smallSquare') {
    innerSvg = `<rect x="42" y="44" width="16" height="16" rx="2" fill="${innerFill}" stroke="${stroke}" stroke-width="1.5" />`;
  }

  const cornerSvg = cornerDot
    ? `<circle cx="84" cy="18" r="6" fill="var(--accent-terracotta, #D14925)" stroke="${stroke}" stroke-width="1.5" />`
    : '';

  return `
    <svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
      <g transform="translate(50 50) scale(${scale}) rotate(${rotation}) translate(-50 -50)">
        ${mainPath}
        ${innerSvg}
      </g>
      ${cornerSvg}
    </svg>
  `;
}
