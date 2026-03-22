# Switch Model Printer

Browser-based tool to convert game 3D models into multi-color .3mf files for Bambu Studio / multi-filament 3D printers.

## Project Structure

```
src/
  lib/           - Core logic (color quantization, 3MF export, filament data)
  viewer/        - Three.js 3D viewer
  ui/            - UI components and controls
  main.js        - Entry point
  style.css      - Styles
test/            - Vitest tests (mirrors src/ structure)
public/          - Static assets, sample models
```

## Commands

- `pnpm dev` - Start dev server
- `pnpm build` - Production build
- `pnpm test` - Run tests (vitest)
- `pnpm test:watch` - Run tests in watch mode
- `pnpm lint` - Lint with ESLint
- `pnpm lint:fix` - Lint and auto-fix
- `pnpm format` - Format with Prettier
- `pnpm format:check` - Check formatting

## Key Decisions

- Fully client-side, no backend
- Three.js for 3D rendering
- JSZip for 3MF generation (3MF = XML in a ZIP)
- K-means color quantization to map textures → filament colors
- Supports OBJ and GLB/GLTF model input
- Target: Bambu Studio compatible .3mf with per-triangle basematerial assignments

## 3MF Format Notes

- 3MF is a ZIP containing XML files
- `3D/3dmodel.model` is the main file
- Colors defined in `<basematerials>` elements
- Each `<triangle>` gets `pid` (material group) and `p1` (material index)
- Bambu Studio supports up to 32 colors via "Standard 3MF Color Parsing"
- For basematerials, p1=p2=p3 (no gradients for physical materials)
