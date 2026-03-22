/**
 * K-means color quantization.
 * Takes an array of [r, g, b] colors and reduces to k clusters.
 * Works in LAB space for perceptual accuracy.
 */
import { rgbToLab, deltaE } from './filaments.js';

/**
 * Run K-means clustering on RGB colors in LAB space.
 * @param {number[][]} colors - Array of [r, g, b] values (0-255)
 * @param {number} k - Number of clusters
 * @param {number} maxIter - Maximum iterations
 * @returns {{ centroids: number[][], assignments: number[] }}
 *   centroids in RGB, assignments maps each input color to a centroid index
 */
export function kMeansQuantize(colors, k, maxIter = 20) {
  if (colors.length === 0) return { centroids: [], assignments: [] };
  k = Math.min(k, colors.length);

  // Convert to LAB
  const labs = colors.map(([r, g, b]) => rgbToLab(r, g, b));

  // Initialize centroids via k-means++ in LAB space
  const centroidLabs = [labs[Math.floor(Math.random() * labs.length)]];
  while (centroidLabs.length < k) {
    const dists = labs.map((lab) => {
      let minD = Infinity;
      for (const c of centroidLabs) {
        const d = deltaE(lab, c);
        if (d < minD) minD = d;
      }
      return minD * minD;
    });
    const total = dists.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < dists.length; i++) {
      r -= dists[i];
      if (r <= 0) {
        centroidLabs.push(labs[i]);
        break;
      }
    }
  }

  let assignments = new Array(labs.length).fill(0);

  for (let iter = 0; iter < maxIter; iter++) {
    // Assign each point to nearest centroid
    let changed = false;
    for (let i = 0; i < labs.length; i++) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let j = 0; j < centroidLabs.length; j++) {
        const d = deltaE(labs[i], centroidLabs[j]);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = j;
        }
      }
      if (assignments[i] !== bestIdx) {
        assignments[i] = bestIdx;
        changed = true;
      }
    }

    if (!changed) break;

    // Recompute centroids
    for (let j = 0; j < k; j++) {
      let sumL = 0, sumA = 0, sumB = 0, count = 0;
      for (let i = 0; i < labs.length; i++) {
        if (assignments[i] === j) {
          sumL += labs[i][0];
          sumA += labs[i][1];
          sumB += labs[i][2];
          count++;
        }
      }
      if (count > 0) {
        centroidLabs[j] = [sumL / count, sumA / count, sumB / count];
      }
    }
  }

  // Convert centroids back to RGB (approximate via averaging input colors per cluster)
  const centroids = centroidLabs.map((_, j) => {
    let sumR = 0, sumG = 0, sumB = 0, count = 0;
    for (let i = 0; i < colors.length; i++) {
      if (assignments[i] === j) {
        sumR += colors[i][0];
        sumG += colors[i][1];
        sumB += colors[i][2];
        count++;
      }
    }
    return count > 0
      ? [Math.round(sumR / count), Math.round(sumG / count), Math.round(sumB / count)]
      : [128, 128, 128];
  });

  return { centroids, assignments };
}

/**
 * Sample face colors from a mesh's texture.
 * For each face, samples the texture at the face's UV center and returns the average color.
 * @param {Object} geometry - Three.js BufferGeometry with uv attribute
 * @param {HTMLCanvasElement|ImageData} textureCanvas - Texture as canvas (for getImageData)
 * @returns {number[][]} Array of [r, g, b] per face
 */
export function sampleFaceColors(geometry, textureCanvas) {
  const pos = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const index = geometry.getIndex();

  if (!uv) {
    // No UVs — return gray for every face
    const faceCount = index ? index.count / 3 : pos.count / 3;
    return Array.from({ length: faceCount }, () => [128, 128, 128]);
  }

  const ctx = textureCanvas.getContext('2d');
  const w = textureCanvas.width;
  const h = textureCanvas.height;
  const imgData = ctx.getImageData(0, 0, w, h);
  const pixels = imgData.data;

  const faceCount = index ? index.count / 3 : pos.count / 3;
  const faceColors = [];

  for (let f = 0; f < faceCount; f++) {
    let u = 0, v = 0;
    for (let j = 0; j < 3; j++) {
      const vi = index ? index.getX(f * 3 + j) : f * 3 + j;
      u += uv.getX(vi);
      v += uv.getY(vi);
    }
    u /= 3;
    v /= 3;

    // Wrap UVs to [0, 1]
    u = ((u % 1) + 1) % 1;
    v = ((v % 1) + 1) % 1;

    const px = Math.floor(u * (w - 1));
    const py = Math.floor((1 - v) * (h - 1)); // flip Y
    const idx = (py * w + px) * 4;

    faceColors.push([pixels[idx], pixels[idx + 1], pixels[idx + 2]]);
  }

  return faceColors;
}
