/**
 * Self-contained SVG sample plant images so mock/demo records always render
 * crisply offline and inside PDF print exports without external dependencies.
 */
function buildLeafSvg({ title, subtitle, bgStart, bgEnd, leafColor, lesionColor }) {
  const safeTitle = String(title).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const safeSub = String(subtitle).replace(/&/g, '&amp;').replace(/</g, '&lt;');

  const lesions = lesionColor
    ? `
      <ellipse cx="182" cy="112" rx="16" ry="8" transform="rotate(-24 182 112)" fill="${lesionColor}" opacity="0.88" />
      <ellipse cx="182" cy="112" rx="7" ry="3.5" transform="rotate(-24 182 112)" fill="#f8fafc" opacity="0.72" />
      <ellipse cx="222" cy="148" rx="14" ry="7" transform="rotate(18 222 148)" fill="${lesionColor}" opacity="0.82" />
      <circle cx="198" cy="168" r="6" fill="${lesionColor}" opacity="0.7" />
      <circle cx="164" cy="142" r="5" fill="${lesionColor}" opacity="0.65" />
    `
    : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bgStart}" />
        <stop offset="100%" stop-color="${bgEnd}" />
      </linearGradient>
    </defs>
    <rect width="400" height="300" fill="url(#bg)" />
    <circle cx="345" cy="52" r="78" fill="#ffffff" opacity="0.06" />
    <circle cx="52" cy="248" r="90" fill="#000000" opacity="0.08" />
    <g transform="translate(0, -10)">
      <path d="M200 220 C140 198, 128 118, 200 54 C272 118, 260 198, 200 220 Z" fill="${leafColor}" opacity="0.92" />
      <path d="M200 238 L200 66" stroke="#ecfdf5" stroke-width="3" stroke-linecap="round" opacity="0.7" />
      <path d="M200 185 L168 158 M200 155 L164 130 M200 125 L174 102" stroke="#ecfdf5" stroke-width="2" stroke-linecap="round" opacity="0.55" />
      <path d="M200 185 L232 158 M200 155 L236 130 M200 125 L226 102" stroke="#ecfdf5" stroke-width="2" stroke-linecap="round" opacity="0.55" />
      ${lesions}
    </g>
    <rect x="20" y="18" width="66" height="22" rx="11" fill="#0f172a" opacity="0.45" />
    <text x="53" y="33" font-family="Inter, Arial, sans-serif" font-size="10" font-weight="700" fill="#ffffff" text-anchor="middle" letter-spacing="0.8">SAMPLE</text>
    <text x="200" y="256" font-family="Inter, Arial, sans-serif" font-size="20" font-weight="700" fill="#ffffff" text-anchor="middle">${safeTitle}</text>
    <text x="200" y="278" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="500" fill="#e2e8f0" text-anchor="middle" opacity="0.9">${safeSub}</text>
  </svg>`;

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export const SAMPLE_IMAGES = {
  riceBlast: buildLeafSvg({
    title: 'Rice Leaf Blast',
    subtitle: 'Illustrative demo sample',
    bgStart: '#065f46',
    bgEnd: '#0f766e',
    leafColor: '#34d399',
    lesionColor: '#7c2d12',
  }),
  tomatoBlight: buildLeafSvg({
    title: 'Tomato Early Blight',
    subtitle: 'Illustrative demo sample',
    bgStart: '#991b1b',
    bgEnd: '#7f1d1d',
    leafColor: '#4ade80',
    lesionColor: '#451a03',
  }),
  cottonHealthy: buildLeafSvg({
    title: 'Healthy Cotton',
    subtitle: 'Illustrative demo sample',
    bgStart: '#047857',
    bgEnd: '#064e3b',
    leafColor: '#34d399',
    lesionColor: null,
  }),
  chiliCurl: buildLeafSvg({
    title: 'Chili Leaf Curl',
    subtitle: 'Illustrative demo sample',
    bgStart: '#b45309',
    bgEnd: '#92400e',
    leafColor: '#a3e635',
    lesionColor: '#9a3412',
  }),
  maizeBlight: buildLeafSvg({
    title: 'Maize Leaf Blight',
    subtitle: 'Illustrative demo sample',
    bgStart: '#3f6212',
    bgEnd: '#14532d',
    leafColor: '#86efac',
    lesionColor: '#78350f',
  }),
  wheatRust: buildLeafSvg({
    title: 'Wheat Yellow Rust',
    subtitle: 'Illustrative demo sample',
    bgStart: '#854d0e',
    bgEnd: '#713f12',
    leafColor: '#4ade80',
    lesionColor: '#f59e0b',
  }),
};

export function getSampleImageForCrop(crop) {
  switch (crop) {
    case 'Rice':
      return SAMPLE_IMAGES.riceBlast;
    case 'Tomato':
      return SAMPLE_IMAGES.tomatoBlight;
    case 'Cotton':
      return SAMPLE_IMAGES.cottonHealthy;
    case 'Chili':
      return SAMPLE_IMAGES.chiliCurl;
    case 'Maize':
      return SAMPLE_IMAGES.maizeBlight;
    case 'Wheat':
      return SAMPLE_IMAGES.wheatRust;
    default:
      return SAMPLE_IMAGES.riceBlast;
  }
}
