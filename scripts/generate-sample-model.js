#!/usr/bin/env node
/**
 * Generates a sample multi-colored OBJ model for testing.
 * Creates a simple character-like shape with distinct color regions.
 *
 * Usage: node scripts/generate-sample-model.js
 * Output: public/models/sample.obj + sample.mtl + sample_texture.ppm
 */

import { writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const outDir = join(__dirname, '..', 'public', 'models');
mkdirSync(outDir, { recursive: true });

// Generate a simple mushroom-like shape (Mario-esque)
// Body: cylinder, Head: hemisphere, Eyes: small spheres
const vertices = [];
const normals = [];
const uvs = [];
const faces = []; // { v: [indices], material: name }

let vIdx = 1; // OBJ is 1-indexed

function addVertex(x, y, z, nx, ny, nz, u, v) {
  vertices.push([x, y, z]);
  normals.push([nx, ny, nz]);
  uvs.push([u, v]);
  return vIdx++;
}

function addQuad(a, b, c, d, material) {
  faces.push({ v: [a, b, c], material });
  faces.push({ v: [a, c, d], material });
}

// ---- Body (cylinder) ----
const bodySegs = 16;
const bodyR = 0.4;
const bodyH = 0.8;

for (let i = 0; i < bodySegs; i++) {
  const a1 = (i / bodySegs) * Math.PI * 2;
  const a2 = ((i + 1) / bodySegs) * Math.PI * 2;
  const x1 = Math.cos(a1) * bodyR, z1 = Math.sin(a1) * bodyR;
  const x2 = Math.cos(a2) * bodyR, z2 = Math.sin(a2) * bodyR;
  const u1 = i / bodySegs, u2 = (i + 1) / bodySegs;

  const v1 = addVertex(x1, 0, z1, Math.cos(a1), 0, Math.sin(a1), u1, 0);
  const v2 = addVertex(x2, 0, z2, Math.cos(a2), 0, Math.sin(a2), u2, 0);
  const v3 = addVertex(x2, bodyH, z2, Math.cos(a2), 0, Math.sin(a2), u2, 0.4);
  const v4 = addVertex(x1, bodyH, z1, Math.cos(a1), 0, Math.sin(a1), u1, 0.4);

  addQuad(v1, v2, v3, v4, 'body');
}

// ---- Head (hemisphere) ----
const headSegs = 16;
const headRings = 8;
const headR = 0.6;
const headY = bodyH;

for (let ring = 0; ring < headRings; ring++) {
  const phi1 = (ring / headRings) * (Math.PI / 2);
  const phi2 = ((ring + 1) / headRings) * (Math.PI / 2);
  const r1 = Math.cos(phi1) * headR, y1 = Math.sin(phi1) * headR + headY;
  const r2 = Math.cos(phi2) * headR, y2 = Math.sin(phi2) * headR + headY;

  for (let seg = 0; seg < headSegs; seg++) {
    const t1 = (seg / headSegs) * Math.PI * 2;
    const t2 = ((seg + 1) / headSegs) * Math.PI * 2;

    const x11 = Math.cos(t1) * r1, z11 = Math.sin(t1) * r1;
    const x12 = Math.cos(t2) * r1, z12 = Math.sin(t2) * r1;
    const x21 = Math.cos(t1) * r2, z21 = Math.sin(t1) * r2;
    const x22 = Math.cos(t2) * r2, z22 = Math.sin(t2) * r2;

    const u1 = seg / headSegs, u2 = (seg + 1) / headSegs;
    const v1 = 0.4 + ring / headRings * 0.6;
    const v2 = 0.4 + (ring + 1) / headRings * 0.6;

    // Determine color zone: top half is spots, bottom half is base
    const isTop = ring >= headRings / 2;
    // Alternate segments for spots
    const isSpot = isTop && seg % 4 < 2;
    const mat = isSpot ? 'spots' : 'head';

    const a = addVertex(x11, y1, z11, x11 / headR, (y1 - headY) / headR, z11 / headR, u1, v1);
    const b = addVertex(x12, y1, z12, x12 / headR, (y1 - headY) / headR, z12 / headR, u2, v1);
    const c = addVertex(x22, y2, z22, x22 / headR, (y2 - headY) / headR, z22 / headR, u2, v2);
    const d = addVertex(x21, y2, z21, x21 / headR, (y2 - headY) / headR, z21 / headR, u1, v2);

    addQuad(a, b, c, d, mat);
  }
}

// ---- Write OBJ ----
let obj = '# Sample mushroom model for Switch Model Printer testing\n';
obj += 'mtllib sample.mtl\n\n';

for (const [x, y, z] of vertices) {
  obj += `v ${x.toFixed(4)} ${y.toFixed(4)} ${z.toFixed(4)}\n`;
}
obj += '\n';
for (const [nx, ny, nz] of normals) {
  obj += `vn ${nx.toFixed(4)} ${ny.toFixed(4)} ${nz.toFixed(4)}\n`;
}
obj += '\n';
for (const [u, v] of uvs) {
  obj += `vt ${u.toFixed(4)} ${v.toFixed(4)}\n`;
}
obj += '\n';

// Group faces by material
const byMat = {};
for (const f of faces) {
  if (!byMat[f.material]) byMat[f.material] = [];
  byMat[f.material].push(f);
}

for (const [mat, matFaces] of Object.entries(byMat)) {
  obj += `\nusemtl ${mat}\n`;
  for (const f of matFaces) {
    obj += `f ${f.v.map((i) => `${i}/${i}/${i}`).join(' ')}\n`;
  }
}

writeFileSync(join(outDir, 'sample.obj'), obj);

// ---- Write MTL ----
const mtl = `# Materials for sample mushroom model
newmtl body
Kd 0.95 0.90 0.80
Ka 0.1 0.1 0.1

newmtl head
Kd 0.85 0.10 0.10
Ka 0.1 0.0 0.0

newmtl spots
Kd 1.00 1.00 1.00
Ka 0.1 0.1 0.1
`;

writeFileSync(join(outDir, 'sample.mtl'), mtl);

console.log(`Generated sample model in ${outDir}/`);
console.log('  sample.obj - Mushroom-shaped model');
console.log('  sample.mtl - Materials (body=beige, head=red, spots=white)');
