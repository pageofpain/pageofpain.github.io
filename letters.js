// Page of Pain's own hand-cut lettering. Every glyph is a few straight strokes in a 100-high box: [width, path].
export const GLYPHS = {
  A: [66, 'M5 98L33 4L61 98M16 66L50 64'], B: [60, 'M8 96L8 4L42 7L52 25L40 46L10 48M40 46L55 70L44 95L8 97'],
  C: [60, 'M55 19L38 4L16 12L5 50L15 88L38 97L55 82'], D: [62, 'M8 5L8 96L36 92L57 66L55 34L36 8L8 5'],
  E: [54, 'M50 5L8 4L8 96L50 95M8 50L42 48'], F: [52, 'M48 5L8 4L8 97M8 50L40 48'],
  G: [64, 'M57 19L39 4L16 12L5 50L15 88L40 97L58 80L58 56L38 56'], H: [62, 'M8 4L8 97M54 3L54 96M8 50L54 48'],
  I: [24, 'M12 4L12 97'], J: [48, 'M42 4L41 74L27 95L10 90L5 74'], K: [60, 'M8 4L8 97M52 5L10 54L54 96'],
  L: [50, 'M8 4L8 96L46 95'], M: [80, 'M7 97L11 5L40 60L69 4L73 97'], N: [64, 'M8 97L8 5L55 95L56 3'],
  O: [68, 'M34 4L12 16L5 50L13 86L36 97L56 84L63 48L54 15L34 4'], P: [58, 'M8 97L8 5L40 6L53 26L41 50L9 55'],
  Q: [70, 'M34 4L12 16L5 50L13 86L36 97L56 84L63 48L54 15L34 4M42 72L66 98'], R: [60, 'M8 97L8 5L40 6L52 26L40 49L9 53M32 52L55 97'],
  S: [56, 'M51 17L34 4L12 10L8 30L22 45L42 54L50 74L38 94L18 96L4 82'], T: [58, 'M3 6L55 4M29 5L30 97'],
  U: [62, 'M8 4L9 72L22 94L42 94L54 72L54 3'], V: [62, 'M4 4L31 97L58 3'], W: [88, 'M4 4L22 96L44 40L66 96L84 3'],
  X: [60, 'M5 4L55 97M54 4L5 96'], Y: [60, 'M4 4L30 48L56 3M30 48L30 97'], Z: [58, 'M6 6L52 4L6 95L54 94'],
  0: [60, 'M30 4L10 18L5 50L11 84L30 97L49 84L55 50L49 17L30 4'], 1: [36, 'M6 22L22 4L22 97'], 2: [56, 'M6 24L18 5L40 6L50 26L42 48L6 95L52 94'],
  "'": [18, 'M10 4L8 24'], '.': [18, 'M9 95L9 96'], ',': [20, 'M11 92L6 110'], '!': [20, 'M10 4L10 66M10 95L10 96'],
  '?': [52, 'M6 24L18 5L38 6L48 26L38 46L26 58L26 70M26 95L26 96'], '-': [40, 'M6 52L34 51'],
};
const paths = {};
export const glyphPath = ch => (paths[ch] ??= new Path2D((GLYPHS[ch] || GLYPHS['-'])[1]));

/** Draws one glyph stretched into a box, as a cut-out sticker. */
export function drawGlyph(ctx, ch, x, y, w, h, face, edge, tilt = 0) {
  const gw = (GLYPHS[ch] || [60])[0], sx = w / gw, sy = h / 100, thick = 17;
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(tilt); ctx.translate(-w / 2, -h / 2); ctx.scale(sx, sy);
  ctx.lineJoin = ctx.lineCap = 'round'; const p = glyphPath(ch), k = 1 / Math.max(.001, sx);
  ctx.strokeStyle = 'rgba(28,4,18,.45)'; ctx.save(); ctx.translate(5 * k * .8, 7 / sy); ctx.lineWidth = thick + 13; ctx.stroke(p); ctx.restore();
  ctx.strokeStyle = edge; ctx.lineWidth = thick + 13; ctx.stroke(p);
  ctx.strokeStyle = face; ctx.lineWidth = thick; ctx.stroke(p); ctx.restore();
}

/** Turns an element's text into the lettering; screen readers keep the real text. */
export function letter(el) {
  const text = el.textContent.trim(); el.textContent = '';
  const sr = document.createElement('span'); sr.className = 'sr'; sr.textContent = text; el.append(sr);
  for (const word of text.toUpperCase().split(/\s+/)) {
    let x = 0, body = '', back = '';
    [...word].forEach((ch, i) => {
      const [w, d] = GLYPHS[ch] || GLYPHS['-'], r = ((i * 7 + word.length * 3) % 5 - 2) * 1.3, dy = ((i * 5 + word.length) % 3 - 1) * 2.4;
      const g = c => `<path class="${c}" d="${d}" transform="translate(${x + 12} ${14 + dy}) rotate(${r} ${w / 2} 50)"/>`;
      back += g('le'); body += g('lf'); x += w + 13;
    });
    const box = document.createElement('span'); box.className = 'word'; box.setAttribute('aria-hidden', 'true');
    box.innerHTML = `<svg viewBox="0 0 ${x + 12} 130" style="aspect-ratio:${x + 12}/130" focusable="false">${back}${body}</svg>`; el.append(box);
  }
}
