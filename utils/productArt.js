// Generates elegant SVG packshots so the catalog looks finished before real product photos are uploaded.
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function bottle(shape, h) {
  const glass = `hsl(${h} 45% 62%)`, glassDark = `hsl(${h} 40% 42%)`, cap = `hsl(${h} 25% 18%)`, gold = '#c9a227';
  switch (shape) {
    case 'pump':
      return `<rect x="168" y="70" width="64" height="18" rx="4" fill="${cap}"/><rect x="186" y="40" width="10" height="32" fill="${cap}"/><rect x="186" y="40" width="44" height="10" rx="3" fill="${cap}"/>
        <rect x="176" y="86" width="48" height="30" rx="6" fill="${gold}"/>
        <rect x="132" y="112" width="136" height="230" rx="26" fill="url(#g)"/>`;
    case 'jar':
      return `<rect x="110" y="150" width="180" height="46" rx="12" fill="${cap}"/><rect x="110" y="186" width="180" height="10" fill="${gold}"/>
        <rect x="100" y="194" width="200" height="150" rx="30" fill="url(#g)"/>`;
    case 'tube':
      return `<path d="M150 70 L250 70 L238 300 L162 300 Z" fill="url(#g)"/><rect x="156" y="56" width="88" height="18" rx="3" fill="${glassDark}"/>
        <rect x="170" y="298" width="60" height="46" rx="8" fill="${cap}"/>`;
    case 'lipstick':
      return `<path d="M180 70 Q200 40 220 62 L220 160 L180 160 Z" fill="hsl(${h} 70% 45%)"/><rect x="172" y="156" width="56" height="40" rx="4" fill="${gold}"/>
        <rect x="166" y="194" width="68" height="150" rx="8" fill="${cap}"/>`;
    case 'compact':
      return `<ellipse cx="200" cy="230" rx="120" ry="110" fill="${cap}"/><ellipse cx="200" cy="230" rx="104" ry="94" fill="${gold}"/>
        <ellipse cx="200" cy="230" rx="96" ry="86" fill="url(#g)"/>`;
    default: // dropper
      return `<ellipse cx="200" cy="60" rx="22" ry="26" fill="${cap}"/><rect x="186" y="72" width="28" height="22" fill="${cap}"/>
        <rect x="170" y="92" width="60" height="38" rx="6" fill="${gold}"/>
        <rect x="140" y="126" width="120" height="216" rx="22" fill="url(#g)"/>`;
  }
}

function productSVG({ h = 300, shape = 'dropper', label = 'EMPIREONE', sub = '' }) {
  const hue = Math.max(0, Math.min(360, parseInt(h, 10) || 300));
  const L = esc(String(label).slice(0, 14).toUpperCase());
  const maxSub = shape === 'jar' || shape === 'compact' ? 24 : 16;
  const rawSub = String(sub);
  const S = esc(rawSub.length > maxSub ? rawSub.slice(0, maxSub - 1).trim() + '…' : rawSub);
  const labelY = shape === 'jar' ? 270 : shape === 'compact' ? 236 : 232;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" role="img" aria-label="${L} ${S}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 50% 95%)"/><stop offset="1" stop-color="hsl(${(hue + 30) % 360} 45% 86%)"/></linearGradient>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="hsl(${hue} 45% 52%)"/><stop offset=".45" stop-color="hsl(${hue} 55% 70%)"/><stop offset="1" stop-color="hsl(${hue} 45% 45%)"/></linearGradient>
  </defs>
  <rect width="400" height="400" fill="url(#bg)"/>
  <ellipse cx="200" cy="350" rx="120" ry="12" fill="hsl(${hue} 30% 40% / .18)"/>
  ${bottle(shape, hue)}
  ${shape === 'lipstick' ? '' : `<text x="200" y="${labelY}" text-anchor="middle" font-family="Georgia,serif" font-size="17" letter-spacing="2" fill="#fff">${L}</text>
  <text x="200" y="${labelY + 22}" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="11" fill="#ffffffcc">${S}</text>`}
</svg>`;
}

module.exports = { productSVG };
