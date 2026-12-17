'use strict';

const coverCache = new Map();

function svgDataUri(svg) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function escapeXml(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function coverImage(entry) {
  if (coverCache.has(entry.id)) return coverCache.get(entry.id);
  const h1 = entry.palette[0];
  const h2 = entry.palette[1];
  const r = entry.id % 7;
  const shapes =
    '<circle cx="' + (60 + r * 25) + '" cy="110" r="70" fill="hsla(' + h2 + ',60%,70%,0.25)"/>' +
    '<circle cx="' + (240 - r * 12) + '" cy="300" r="90" fill="hsla(' + h1 + ',70%,75%,0.18)"/>' +
    '<rect x="0" y="330" width="300" height="90" fill="hsla(0,0%,0%,0.35)"/>';
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 420">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="hsl(' + h1 + ',45%,38%)"/>' +
    '<stop offset="1" stop-color="hsl(' + h2 + ',55%,22%)"/>' +
    '</linearGradient></defs>' +
    '<rect width="300" height="420" fill="url(#g)"/>' + shapes +
    '<text x="20" y="378" font-family="Georgia, serif" font-size="20" fill="#ffffff">' + escapeXml(entry.title) + '</text>' +
    '<text x="20" y="402" font-family="Arial, sans-serif" font-size="13" fill="#dddddd">#' + entry.id + '</text>' +
    '</svg>';
  const uri = svgDataUri(svg);
  coverCache.set(entry.id, uri);
  return uri;
}

function pageImage(entry, n) {
  const span = entry.palette[1] - entry.palette[0];
  const hue = (entry.palette[0] + span * (n / Math.max(1, entry.pages)) + 360) % 360;
  const radius = 120 + ((entry.id + n) % 100);
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200">' +
    '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="hsl(' + hue.toFixed(1) + ',35%,30%)"/>' +
    '<stop offset="1" stop-color="hsl(' + ((hue + 40) % 360).toFixed(1) + ',45%,16%)"/>' +
    '</linearGradient></defs>' +
    '<rect width="800" height="1200" fill="url(#g)"/>' +
    '<circle cx="400" cy="480" r="' + radius + '" fill="hsla(0,0%,100%,0.08)"/>' +
    '<text x="400" y="560" text-anchor="middle" font-family="Georgia, serif" font-size="220" fill="hsla(0,0%,100%,0.85)">' + n + '</text>' +
    '<text x="400" y="1120" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" fill="hsla(0,0%,100%,0.6)">' + escapeXml(entry.title) + ' — ' + n + ' / ' + entry.pages + '</text>' +
    '</svg>';
  return svgDataUri(svg);
}
