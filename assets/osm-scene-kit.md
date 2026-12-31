# OSM Scene Kit

**Original, stylized architecture.** This library renders data from a caller-owned map, not a reconstruction of actual elevations, paint, windows or balconies. It does not retrieve map data, modify collisions, invent source metadata, or load external textures. Credit the actual OSM extract separately: [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0.

## API

Load `assets/osm-scene-kit.js` after the existing Three.js dependency. The entry point is `OSMSceneKit`; Node tests can `require()` it.

- `describeBuilding({id, footprint, heightMeters, heightSource, levels, kind, roof, tags, seed})` returns deterministic dimensions, original facade and roof colors, actual/estimated provenance, reported and rendered roof form, utility/commercial classification. Footprint coordinates are local `[x,z]` metres. `heightMeters` is the maximum visible height; the renderer never increases it. Unknown architecture remains stylized.
- `createThree(THREE, document)` supplies reusable atlas and geometry methods. `emitBuilding(input, emit)` emits triangles with vertices `[Vector2(x,z), y, u, v]`, color and material category (`facade`, `roof`, `plain`). The caller batches triangles by material, maintains its own scene and collision geometry, and owns geometry/material lifetime.
- `facadeTexture()`, `buildingRoofTexture()`, `facadePanels(...)`, `buildingRoof(...)`, `gableRoof(...)`, `roofChimney(...)` are lower-level adapters matching the shared visual vocabulary: plaster colors, recessed window frames and sills, entrances, utility/commercial facades, illustrated balcony rails, original roof tile texture. Hipped/pyramidal roofs require a convex quadrilateral; an irregular footprint uses a bounded gable while recording the distinction in the descriptor.

Holiday Trip uses the existing clipped Lipawa footprints and height provenance, with a combined static batch for each building material. Road Racer delegates its actual-footprint roof and facade geometry, textures and material palette to these same functions, while retaining its pre-existing terrain, foundation heights, local estimated dimensions, batch culling and collision rules. The lazy loader loads the library only with Free Drive or the DK63 mapped scenery. Goal Atlas uses a fictional Canvas stadium: there is no OSM building renderer there, so fictional scenery is not passed off as actual OSM buildings.

## Tests

`node --test tests/osm-scene-kit.test.cjs` uses the existing bundled Three.js; tests deterministic appearance, both footprint windings, concave/convex plans, roof area and height, and explicit provenance.