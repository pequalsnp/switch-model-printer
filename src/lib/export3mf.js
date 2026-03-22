import JSZip from 'jszip';

/**
 * Generate a .3mf file (as a Blob) from mesh data with per-triangle material assignments.
 *
 * @param {Object} params
 * @param {Float32Array|number[]} params.vertices - Flat array of vertex positions [x,y,z, x,y,z, ...]
 * @param {Uint32Array|number[]} params.indices - Triangle indices [v1,v2,v3, v1,v2,v3, ...]
 * @param {Array<{name: string, hex: string}>} params.materials - Material palette
 * @param {number[]} params.triangleMaterials - Material index per triangle
 * @param {string} [params.modelName='model'] - Name for metadata
 * @returns {Promise<Blob>} The .3mf file as a Blob
 */
export async function generate3MF({
  vertices,
  indices,
  materials,
  triangleMaterials,
  modelName = 'model',
}) {
  const vertexCount = vertices.length / 3;
  const triangleCount = indices.length / 3;

  // Build vertices XML
  const vertexLines = [];
  for (let i = 0; i < vertexCount; i++) {
    const x = vertices[i * 3].toFixed(6);
    const y = vertices[i * 3 + 1].toFixed(6);
    const z = vertices[i * 3 + 2].toFixed(6);
    vertexLines.push(`        <vertex x="${x}" y="${y}" z="${z}" />`);
  }

  // Build triangles XML
  const triangleLines = [];
  for (let i = 0; i < triangleCount; i++) {
    const v1 = indices[i * 3];
    const v2 = indices[i * 3 + 1];
    const v3 = indices[i * 3 + 2];
    const matIdx = triangleMaterials[i] ?? 0;
    triangleLines.push(
      `        <triangle v1="${v1}" v2="${v2}" v3="${v3}" pid="1" p1="${matIdx}" />`,
    );
  }

  // Build materials XML
  const materialLines = materials.map(
    (m) => `      <base name="${escapeXml(m.name)}" displaycolor="${m.hex}FF" />`,
  );

  const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US"
  xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
  <metadata name="Title">${escapeXml(modelName)}</metadata>
  <metadata name="Application">SwitchModelPrinter</metadata>
  <resources>
    <basematerials id="1">
${materialLines.join('\n')}
    </basematerials>
    <object id="2" type="model" pid="1" pindex="0">
      <mesh>
        <vertices>
${vertexLines.join('\n')}
        </vertices>
        <triangles>
${triangleLines.join('\n')}
        </triangles>
      </mesh>
    </object>
  </resources>
  <build>
    <item objectid="2" />
  </build>
</model>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" />
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml" />
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" />
</Relationships>`;

  const zip = new JSZip();
  zip.file('[Content_Types].xml', contentTypesXml);
  zip.file('_rels/.rels', relsXml);
  zip.file('3D/3dmodel.model', modelXml);

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}

function escapeXml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
