import { BAMBU_PLA_COLORS, findClosestFilament } from '../lib/filaments.js';
import { kMeansQuantize, sampleFaceColors } from '../lib/quantize.js';
import { generate3MF } from '../lib/export3mf.js';

export class ControlPanel {
  constructor(container, viewer) {
    this.container = container;
    this.viewer = viewer;
    this.colorCount = 4;
    this.selectedFilaments = [];
    this.quantizedData = null;
    this._render();
  }

  _render() {
    this.container.innerHTML = `
      <div class="panel-section">
        <h3>Load Model</h3>
        <div id="drop-zone" class="drop-zone">
          <p>Drop .OBJ, .GLB, or .GLTF files here</p>
          <p class="hint">Include .MTL and texture files for OBJ</p>
          <input type="file" id="file-input" multiple accept=".obj,.mtl,.glb,.gltf,.png,.jpg,.jpeg,.tga,.bmp" />
        </div>
      </div>

      <div class="panel-section" id="color-section" style="display:none">
        <h3>Color Mapping</h3>
        <div class="color-count-row">
          <label>Filament count:</label>
          <input type="range" id="color-count" min="2" max="16" value="${this.colorCount}" />
          <span id="color-count-val">${this.colorCount}</span>
        </div>
        <button id="btn-quantize" class="btn btn-primary">Analyze Colors</button>
        <div id="palette-preview"></div>
      </div>

      <div class="panel-section" id="filament-section" style="display:none">
        <h3>Filament Assignments</h3>
        <div id="filament-assignments"></div>
      </div>

      <div class="panel-section" id="export-section" style="display:none">
        <h3>Export</h3>
        <div class="export-options">
          <label>Model scale (mm):</label>
          <input type="number" id="export-scale" value="50" min="1" max="1000" step="1" />
        </div>
        <button id="btn-export" class="btn btn-primary">Export .3MF</button>
        <div id="export-status"></div>
      </div>
    `;

    this._setupDropZone();
    this._setupColorControls();
  }

  _setupDropZone() {
    const dropZone = this.container.querySelector('#drop-zone');
    const fileInput = this.container.querySelector('#file-input');

    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('drag-over');
    });

    dropZone.addEventListener('dragleave', () => {
      dropZone.classList.remove('drag-over');
    });

    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('drag-over');
      this._handleFiles(Array.from(e.dataTransfer.files));
    });

    fileInput.addEventListener('change', () => {
      this._handleFiles(Array.from(fileInput.files));
    });

    dropZone.addEventListener('click', () => fileInput.click());
  }

  async _handleFiles(files) {
    const modelFile = files.find((f) => {
      const ext = f.name.split('.').pop().toLowerCase();
      return ['obj', 'glb', 'gltf'].includes(ext);
    });

    if (!modelFile) {
      alert('Please include an .OBJ, .GLB, or .GLTF file');
      return;
    }

    const dropZone = this.container.querySelector('#drop-zone');
    dropZone.innerHTML = `<p>Loading ${modelFile.name}...</p>`;

    try {
      const others = files.filter((f) => f !== modelFile);
      await this.viewer.loadFile(modelFile, others);

      dropZone.innerHTML = `<p>Loaded: ${modelFile.name}</p><p class="hint">Drop new files to replace</p>`;
      this.container.querySelector('#color-section').style.display = '';
    } catch (err) {
      dropZone.innerHTML = `<p class="error">Error: ${err.message}</p><p class="hint">Try again</p>`;
      console.error(err);
    }
  }

  _setupColorControls() {
    this.container.querySelector('#color-count')?.addEventListener('input', (e) => {
      this.colorCount = parseInt(e.target.value);
      this.container.querySelector('#color-count-val').textContent = this.colorCount;
    });

    this.container.querySelector('#btn-quantize')?.addEventListener('click', () => {
      this._runQuantization();
    });
  }

  _runQuantization() {
    const meshData = this.viewer.extractMeshData();
    if (meshData.length === 0) {
      alert('No mesh data found');
      return;
    }

    const btn = this.container.querySelector('#btn-quantize');
    btn.textContent = 'Analyzing...';
    btn.disabled = true;

    // Use setTimeout to let the UI update
    setTimeout(() => {
      try {
        // Collect face colors across all meshes
        let allFaceColors = [];
        for (const { geometry, textureCanvas, material } of meshData) {
          if (textureCanvas) {
            const colors = sampleFaceColors(geometry, textureCanvas);
            allFaceColors = allFaceColors.concat(colors);
          } else {
            // Use material color or default gray
            const mat = material;
            const c = mat?.color;
            const rgb = c ? [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)] : [128, 128, 128];
            const index = geometry.getIndex();
            const faceCount = index ? index.count / 3 : geometry.getAttribute('position').count / 3;
            for (let i = 0; i < faceCount; i++) {
              allFaceColors.push(rgb);
            }
          }
        }

        // Subsample for k-means performance (max 10k faces for clustering)
        let sampleColors = allFaceColors;
        if (allFaceColors.length > 10000) {
          const step = Math.ceil(allFaceColors.length / 10000);
          sampleColors = allFaceColors.filter((_, i) => i % step === 0);
        }

        const { centroids } = kMeansQuantize(sampleColors, this.colorCount);

        // Match each centroid to the closest Bambu filament
        this.selectedFilaments = centroids.map(([r, g, b]) => {
          const { filament } = findClosestFilament(r, g, b);
          return { original: [r, g, b], filament };
        });

        // Now assign ALL faces to nearest centroid, then map to filament
        const assignments = allFaceColors.map(([r, g, b]) => {
          let bestIdx = 0;
          let bestDist = Infinity;
          for (let i = 0; i < centroids.length; i++) {
            const dr = r - centroids[i][0];
            const dg = g - centroids[i][1];
            const db = b - centroids[i][2];
            const d = dr * dr + dg * dg + db * db;
            if (d < bestDist) {
              bestDist = d;
              bestIdx = i;
            }
          }
          return bestIdx;
        });

        this.quantizedData = {
          faceColors: allFaceColors,
          assignments,
          centroids,
        };

        // Apply colors to preview
        const previewColors = assignments.map((idx) => this.selectedFilaments[idx].filament.rgb);
        this.viewer.applyFaceColors(previewColors);

        this._renderPalette();
        this._renderFilamentAssignments();
        this.container.querySelector('#filament-section').style.display = '';
        this.container.querySelector('#export-section').style.display = '';
      } catch (err) {
        console.error(err);
        alert('Color analysis failed: ' + err.message);
      } finally {
        btn.textContent = 'Analyze Colors';
        btn.disabled = false;
      }
    }, 50);
  }

  _renderPalette() {
    const container = this.container.querySelector('#palette-preview');
    container.innerHTML = '<div class="palette-row">' +
      this.selectedFilaments
        .map(
          (sf) =>
            `<div class="palette-swatch">
              <div class="swatch-pair">
                <div class="swatch original" style="background:rgb(${sf.original.join(',')});" title="Original: rgb(${sf.original.join(',')})"></div>
                <span class="arrow">→</span>
                <div class="swatch matched" style="background:${sf.filament.hex};" title="${sf.filament.name}"></div>
              </div>
              <span class="swatch-label">${sf.filament.name}</span>
            </div>`,
        )
        .join('') +
      '</div>';
  }

  _renderFilamentAssignments() {
    const container = this.container.querySelector('#filament-assignments');
    container.innerHTML = this.selectedFilaments
      .map(
        (sf, i) => `
        <div class="filament-row" data-index="${i}">
          <div class="swatch" style="background:${sf.filament.hex};" title="${sf.filament.name}"></div>
          <select class="filament-select" data-index="${i}">
            ${BAMBU_PLA_COLORS.map(
              (f) =>
                `<option value="${f.name}" ${f.name === sf.filament.name ? 'selected' : ''} style="background:${f.hex};">${f.name}</option>`,
            ).join('')}
          </select>
        </div>`,
      )
      .join('');

    // Handle filament swaps
    container.querySelectorAll('.filament-select').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        const idx = parseInt(e.target.dataset.index);
        const newFilament = BAMBU_PLA_COLORS.find((f) => f.name === e.target.value);
        if (newFilament) {
          this.selectedFilaments[idx].filament = newFilament;
          this._renderPalette();
          this._updatePreview();
          // Update the swatch next to the dropdown
          const row = container.querySelector(`.filament-row[data-index="${idx}"]`);
          row.querySelector('.swatch').style.background = newFilament.hex;
        }
      });
    });

    // Export button
    this.container.querySelector('#btn-export')?.addEventListener('click', () => {
      this._export3MF();
    });
  }

  _updatePreview() {
    if (!this.quantizedData) return;
    const previewColors = this.quantizedData.assignments.map(
      (idx) => this.selectedFilaments[idx].filament.rgb,
    );
    this.viewer.applyFaceColors(previewColors);
  }

  async _export3MF() {
    if (!this.quantizedData) return;

    const btn = this.container.querySelector('#btn-export');
    const status = this.container.querySelector('#export-status');
    btn.disabled = true;
    btn.textContent = 'Exporting...';
    status.textContent = '';

    try {
      const scale = parseFloat(this.container.querySelector('#export-scale').value) || 50;
      const meshData = this.viewer.extractMeshData();

      // Merge all meshes into a single indexed mesh
      let allVerts = [];
      let allIndices = [];
      let allTriMaterials = [];
      let vertexOffset = 0;
      let faceOffset = 0;

      for (const { geometry } of meshData) {
        const pos = geometry.getAttribute('position');
        const index = geometry.getIndex();
        const faceCount = index ? index.count / 3 : pos.count / 3;

        // Collect vertices (scale from normalized to mm)
        for (let i = 0; i < pos.count; i++) {
          allVerts.push(pos.getX(i) * scale, pos.getY(i) * scale, pos.getZ(i) * scale);
        }

        // Collect indices
        for (let f = 0; f < faceCount; f++) {
          for (let j = 0; j < 3; j++) {
            const vi = index ? index.getX(f * 3 + j) : f * 3 + j;
            allIndices.push(vi + vertexOffset);
          }
          allTriMaterials.push(this.quantizedData.assignments[faceOffset + f] ?? 0);
        }

        vertexOffset += pos.count;
        faceOffset += faceCount;
      }

      // De-duplicate materials (some centroids may map to the same filament)
      const uniqueFilaments = [];
      const filamentRemap = [];
      for (const sf of this.selectedFilaments) {
        let idx = uniqueFilaments.findIndex((f) => f.name === sf.filament.name);
        if (idx === -1) {
          idx = uniqueFilaments.length;
          uniqueFilaments.push(sf.filament);
        }
        filamentRemap.push(idx);
      }

      const remappedTriMaterials = allTriMaterials.map((m) => filamentRemap[m]);

      const blob = await generate3MF({
        vertices: new Float32Array(allVerts),
        indices: new Uint32Array(allIndices),
        materials: uniqueFilaments.map((f) => ({ name: f.name, hex: f.hex })),
        triangleMaterials: remappedTriMaterials,
        modelName: 'SwitchModel',
      });

      // Download
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'model.3mf';
      a.click();
      URL.revokeObjectURL(url);

      status.textContent = `Exported! (${(blob.size / 1024).toFixed(1)} KB, ${uniqueFilaments.length} colors)`;
    } catch (err) {
      console.error(err);
      status.textContent = 'Export failed: ' + err.message;
    } finally {
      btn.textContent = 'Export .3MF';
      btn.disabled = false;
    }
  }
}
