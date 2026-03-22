/**
 * Bambu Lab PLA Basic/Matte filament color database.
 * Each entry: { name, hex, rgb: [r, g, b], lab: [L, a, b] }
 * LAB values are used for perceptually accurate color matching (Delta-E).
 */

// sRGB -> linear RGB
function srgbToLinear(c) {
  c = c / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

// Linear RGB -> XYZ (D65 illuminant)
function linearRgbToXyz(r, g, b) {
  return [
    0.4124564 * r + 0.3575761 * g + 0.1804375 * b,
    0.2126729 * r + 0.7151522 * g + 0.0721750 * b,
    0.0193339 * r + 0.1191920 * g + 0.9503041 * b,
  ];
}

// XYZ -> CIELAB
function xyzToLab(x, y, z) {
  const xn = 0.95047, yn = 1.0, zn = 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x / xn), fy = f(y / yn), fz = f(z / zn);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function rgbToLab(r, g, b) {
  const lr = srgbToLinear(r), lg = srgbToLinear(g), lb = srgbToLinear(b);
  const [x, y, z] = linearRgbToXyz(lr, lg, lb);
  return xyzToLab(x, y, z);
}

export function deltaE(lab1, lab2) {
  const dL = lab1[0] - lab2[0];
  const da = lab1[1] - lab2[1];
  const db = lab1[2] - lab2[2];
  return Math.sqrt(dL * dL + da * da + db * db);
}

export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function makeFilament(name, hex) {
  const rgb = hexToRgb(hex);
  const lab = rgbToLab(...rgb);
  return { name, hex, rgb, lab };
}

export const BAMBU_PLA_COLORS = [
  makeFilament('Jade White', '#FFFFFF'),
  makeFilament('Black', '#000000'),
  makeFilament('Dark Gray', '#545454'),
  makeFilament('Gray', '#8E9089'),
  makeFilament('Silver', '#A6A9AA'),
  makeFilament('Light Gray', '#D1D3D5'),
  makeFilament('Beige', '#F7E6DE'),
  makeFilament('Red', '#C12E1F'),
  makeFilament('Scarlet Red', '#DE4343'),
  makeFilament('Dark Red', '#BB3D43'),
  makeFilament('Maroon Red', '#9D2235'),
  makeFilament('Orange', '#FF6A13'),
  makeFilament('Pumpkin Orange', '#FF9016'),
  makeFilament('Mandarin Orange', '#F99963'),
  makeFilament('Yellow', '#F4EE2A'),
  makeFilament('Sunflower Yellow', '#FEC600'),
  makeFilament('Lemon Yellow', '#F7D959'),
  makeFilament('Gold', '#E4BD68'),
  makeFilament('Bambu Green', '#00AE42'),
  makeFilament('Mistletoe Green', '#3F8E43'),
  makeFilament('Bright Green', '#BECF00'),
  makeFilament('Grass Green', '#61C680'),
  makeFilament('Apple Green', '#C2E189'),
  makeFilament('Dark Green', '#68724D'),
  makeFilament('Cyan', '#0086D6'),
  makeFilament('Turquoise', '#00B1B7'),
  makeFilament('Cobalt Blue', '#0056B8'),
  makeFilament('Blue', '#0A2989'),
  makeFilament('Blue Grey', '#5B6579'),
  makeFilament('Purple', '#5E43B7'),
  makeFilament('Lilac Purple', '#AE96D4'),
  makeFilament('Indigo Purple', '#482960'),
  makeFilament('Magenta', '#EC008C'),
  makeFilament('Hot Pink', '#F55A74'),
  makeFilament('Sakura Pink', '#E8AFCF'),
  makeFilament('Plum', '#950051'),
  makeFilament('Brown', '#9D432C'),
  makeFilament('Cocoa Brown', '#6F5034'),
  makeFilament('Dark Brown', '#7D6556'),
  makeFilament('Dark Chocolate', '#4D3324'),
  makeFilament('Caramel', '#AE835B'),
  makeFilament('Latte Brown', '#D3B7A7'),
  makeFilament('Terracotta', '#B15533'),
  makeFilament('Desert Tan', '#E8DBB7'),
  makeFilament('Bone White', '#CBC6B8'),
  makeFilament('Bronze', '#847D48'),
];

/**
 * Find the closest filament to a given RGB color.
 * Returns { filament, distance }.
 */
export function findClosestFilament(r, g, b, palette = BAMBU_PLA_COLORS) {
  const lab = rgbToLab(r, g, b);
  let best = null;
  let bestDist = Infinity;
  for (const f of palette) {
    const d = deltaE(lab, f.lab);
    if (d < bestDist) {
      bestDist = d;
      best = f;
    }
  }
  return { filament: best, distance: bestDist };
}
