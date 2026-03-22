import { describe, it, expect } from 'vitest';
import { generate3MF } from '../src/lib/export3mf.js';
import JSZip from 'jszip';

describe('generate3MF', () => {
  const triangle = {
    vertices: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
    indices: new Uint32Array([0, 1, 2]),
    materials: [
      { name: 'Red', hex: '#FF0000' },
      { name: 'Blue', hex: '#0000FF' },
    ],
    triangleMaterials: [0],
    modelName: 'test',
  };

  it('generates a valid zip blob', async () => {
    const blob = await generate3MF(triangle);
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.size).toBeGreaterThan(0);
  });

  it('contains required 3MF files', async () => {
    const blob = await generate3MF(triangle);
    const arrayBuffer = await blob.arrayBuffer();
    const zip = await JSZip.loadAsync(arrayBuffer);

    expect(zip.file('[Content_Types].xml')).not.toBeNull();
    expect(zip.file('_rels/.rels')).not.toBeNull();
    expect(zip.file('3D/3dmodel.model')).not.toBeNull();
  });

  it('contains correct model XML structure', async () => {
    const blob = await generate3MF(triangle);
    const arrayBuffer = await blob.arrayBuffer();
    const zip = await JSZip.loadAsync(arrayBuffer);
    const modelXml = await zip.file('3D/3dmodel.model').async('string');

    expect(modelXml).toContain('<basematerials id="1">');
    expect(modelXml).toContain('name="Red"');
    expect(modelXml).toContain('name="Blue"');
    expect(modelXml).toContain('displaycolor="#FF0000FF"');
    expect(modelXml).toContain('<vertex');
    expect(modelXml).toContain('<triangle');
    expect(modelXml).toContain('pid="1"');
    expect(modelXml).toContain('p1="0"');
    expect(modelXml).toContain('<item objectid="2"');
  });

  it('handles multiple triangles with different materials', async () => {
    const blob = await generate3MF({
      vertices: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0, 0, 0, 1, 1, 0, 1]),
      indices: new Uint32Array([0, 1, 2, 3, 4, 5]),
      materials: [
        { name: 'White', hex: '#FFFFFF' },
        { name: 'Black', hex: '#000000' },
      ],
      triangleMaterials: [0, 1],
    });

    const arrayBuffer = await blob.arrayBuffer();
    const zip = await JSZip.loadAsync(arrayBuffer);
    const modelXml = await zip.file('3D/3dmodel.model').async('string');

    // Should have two triangles with different material assignments
    // Match only <triangle elements (not the <triangles> wrapper)
    const triangleMatches = modelXml.match(/<triangle\s/g);
    expect(triangleMatches).toHaveLength(2);
    expect(modelXml).toContain('p1="0"');
    expect(modelXml).toContain('p1="1"');
  });

  it('escapes XML special characters in model name', async () => {
    const blob = await generate3MF({
      ...triangle,
      modelName: 'Test <Model> & "Stuff"',
    });

    const arrayBuffer = await blob.arrayBuffer();
    const zip = await JSZip.loadAsync(arrayBuffer);
    const modelXml = await zip.file('3D/3dmodel.model').async('string');

    expect(modelXml).toContain('Test &lt;Model&gt; &amp; &quot;Stuff&quot;');
  });
});
