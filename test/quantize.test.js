import { describe, it, expect } from 'vitest';
import { kMeansQuantize } from '../src/lib/quantize.js';

describe('kMeansQuantize', () => {
  it('returns empty for empty input', () => {
    const { centroids, assignments } = kMeansQuantize([], 3);
    expect(centroids).toEqual([]);
    expect(assignments).toEqual([]);
  });

  it('returns k centroids', () => {
    const colors = [
      [255, 0, 0],
      [250, 5, 5],
      [0, 255, 0],
      [5, 250, 5],
      [0, 0, 255],
      [5, 5, 250],
    ];
    const { centroids } = kMeansQuantize(colors, 3);
    expect(centroids).toHaveLength(3);
  });

  it('assigns each input to a cluster', () => {
    const colors = Array.from({ length: 20 }, () => [
      Math.floor(Math.random() * 256),
      Math.floor(Math.random() * 256),
      Math.floor(Math.random() * 256),
    ]);
    const { assignments } = kMeansQuantize(colors, 4);
    expect(assignments).toHaveLength(20);
    for (const a of assignments) {
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(4);
    }
  });

  it('clusters clearly separated colors correctly', () => {
    const colors = [
      // Cluster 1: reds
      [255, 0, 0], [240, 10, 10], [230, 20, 5],
      // Cluster 2: blues
      [0, 0, 255], [10, 10, 240], [5, 20, 230],
    ];
    const { centroids, assignments } = kMeansQuantize(colors, 2);
    expect(centroids).toHaveLength(2);

    // All reds should be in the same cluster
    expect(assignments[0]).toBe(assignments[1]);
    expect(assignments[1]).toBe(assignments[2]);
    // All blues should be in the same cluster
    expect(assignments[3]).toBe(assignments[4]);
    expect(assignments[4]).toBe(assignments[5]);
    // Reds and blues should be in different clusters
    expect(assignments[0]).not.toBe(assignments[3]);
  });

  it('handles k larger than input', () => {
    const colors = [[255, 0, 0], [0, 255, 0]];
    const { centroids } = kMeansQuantize(colors, 5);
    expect(centroids).toHaveLength(2); // capped to input size
  });
});
