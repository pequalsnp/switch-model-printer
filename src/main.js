import './style.css';
import { ModelViewer } from './viewer/scene.js';
import { ControlPanel } from './ui/controls.js';

const app = document.querySelector('#app');
app.innerHTML = `
  <header>
    <h1>Switch Model Printer</h1>
    <p class="subtitle">Game models → multi-color 3MF for Bambu Studio</p>
  </header>
  <main>
    <div id="viewer-container"></div>
    <aside id="controls"></aside>
  </main>
`;

const viewer = new ModelViewer(document.querySelector('#viewer-container'));
new ControlPanel(document.querySelector('#controls'), viewer);
