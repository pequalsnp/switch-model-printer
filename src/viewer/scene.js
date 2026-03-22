import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MTLLoader } from 'three/addons/loaders/MTLLoader.js';

export class ModelViewer {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a1a2e);

    this.camera = new THREE.PerspectiveCamera(
      50,
      container.clientWidth / container.clientHeight,
      0.1,
      1000,
    );
    this.camera.position.set(0, 1, 3);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    this.scene.add(ambient);
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(5, 10, 7);
    this.scene.add(dirLight);
    const dirLight2 = new THREE.DirectionalLight(0xffffff, 0.3);
    dirLight2.position.set(-5, -2, -5);
    this.scene.add(dirLight2);

    // Grid
    const grid = new THREE.GridHelper(10, 20, 0x444466, 0x333355);
    this.scene.add(grid);

    this.currentModel = null;
    this.onModelLoaded = null;

    this._animate();
    this._handleResize();
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  _handleResize() {
    const obs = new ResizeObserver(() => {
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
    obs.observe(this.container);
  }

  clearModel() {
    if (this.currentModel) {
      this.scene.remove(this.currentModel);
      this.currentModel.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      });
      this.currentModel = null;
    }
  }

  /**
   * Load a model from a File object (drag-and-drop or file picker).
   * Supports .obj (+.mtl), .glb, .gltf
   * @param {File} file
   * @param {File[]} [additionalFiles] - Associated files (MTL, textures)
   */
  async loadFile(file, additionalFiles = []) {
    this.clearModel();
    const ext = file.name.split('.').pop().toLowerCase();

    if (ext === 'glb' || ext === 'gltf') {
      return this._loadGLTF(file);
    } else if (ext === 'obj') {
      const mtlFile = additionalFiles.find((f) => f.name.toLowerCase().endsWith('.mtl'));
      return this._loadOBJ(file, mtlFile, additionalFiles);
    }
    throw new Error(`Unsupported format: .${ext}`);
  }

  async _loadGLTF(file) {
    const url = URL.createObjectURL(file);
    const loader = new GLTFLoader();
    return new Promise((resolve, reject) => {
      loader.load(
        url,
        (gltf) => {
          URL.revokeObjectURL(url);
          const model = gltf.scene;
          this._addModel(model);
          resolve(model);
        },
        undefined,
        (err) => {
          URL.revokeObjectURL(url);
          reject(err);
        },
      );
    });
  }

  async _loadOBJ(objFile, mtlFile, additionalFiles) {
    // Build a virtual file map for textures
    const fileMap = {};
    for (const f of additionalFiles) {
      fileMap[f.name] = URL.createObjectURL(f);
    }

    let materials = null;
    if (mtlFile) {
      const mtlText = await mtlFile.text();
      const mtlLoader = new MTLLoader();
      // Override texture loading to use our file map
      mtlLoader.setResourcePath('');
      const mtlCreator = mtlLoader.parse(mtlText, '');

      // Remap texture URLs
      for (const [name, mat] of Object.entries(mtlCreator.materialsInfo)) {
        for (const [key, val] of Object.entries(mat)) {
          if (typeof val === 'string' && fileMap[val]) {
            mtlCreator.materialsInfo[name][key] = fileMap[val];
          }
        }
      }
      mtlCreator.preload();
      materials = mtlCreator;
    }

    const objText = await objFile.text();
    const objLoader = new OBJLoader();
    if (materials) objLoader.setMaterials(materials);
    const model = objLoader.parse(objText);

    // Cleanup blob URLs
    Object.values(fileMap).forEach(URL.revokeObjectURL);

    this._addModel(model);
    return model;
  }

  _addModel(model) {
    // Center and scale the model
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    const maxDim = Math.max(size.x, size.y, size.z);
    const scale = 2 / maxDim;
    model.scale.setScalar(scale);
    model.position.sub(center.multiplyScalar(scale));

    this.scene.add(model);
    this.currentModel = model;

    // Reset camera
    this.camera.position.set(0, 1, 3);
    this.controls.target.set(0, 0, 0);
    this.controls.update();

    if (this.onModelLoaded) {
      this.onModelLoaded(model);
    }
  }

  /**
   * Extract all mesh geometries and their textures from the current model.
   * Returns array of { geometry, textureCanvas } per mesh.
   */
  extractMeshData() {
    if (!this.currentModel) return [];
    const meshes = [];

    this.currentModel.traverse((child) => {
      if (!child.isMesh) return;

      const geom = child.geometry;
      let textureCanvas = null;

      const material = Array.isArray(child.material) ? child.material[0] : child.material;
      const map = material?.map;
      if (map?.image) {
        textureCanvas = document.createElement('canvas');
        const img = map.image;
        textureCanvas.width = img.width || img.naturalWidth || 256;
        textureCanvas.height = img.height || img.naturalHeight || 256;
        const ctx = textureCanvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
      }

      meshes.push({ geometry: geom, textureCanvas, material });
    });

    return meshes;
  }

  /**
   * Apply quantized colors to the model for preview.
   * @param {number[][]} faceColors - [r, g, b] per face across all meshes
   */
  applyFaceColors(faceColors) {
    if (!this.currentModel) return;
    let faceOffset = 0;

    this.currentModel.traverse((child) => {
      if (!child.isMesh) return;
      const geom = child.geometry;
      const index = geom.getIndex();
      const faceCount = index ? index.count / 3 : geom.getAttribute('position').count / 3;

      // Create vertex colors from face colors
      const colors = new Float32Array(geom.getAttribute('position').count * 3);
      for (let f = 0; f < faceCount; f++) {
        const c = faceColors[faceOffset + f] || [128, 128, 128];
        for (let j = 0; j < 3; j++) {
          const vi = index ? index.getX(f * 3 + j) : f * 3 + j;
          colors[vi * 3] = c[0] / 255;
          colors[vi * 3 + 1] = c[1] / 255;
          colors[vi * 3 + 2] = c[2] / 255;
        }
      }

      geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true });
      child.material = mat;
      faceOffset += faceCount;
    });
  }
}
