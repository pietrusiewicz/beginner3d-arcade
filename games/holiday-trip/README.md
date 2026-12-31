# Holiday Trip Simulator

First playable test itinerary: Elbląg → Lipawa (Liepāja, Latvia). Travel options, costs, quest placement, timetable, building appearance and unsurveyed heights are game mechanics, not real travel advice. The walkable central district uses actual street centerlines, building footprints and water/green polygons from OpenStreetMap.

## Offline geographic data

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), data licensed under [Open Database Licence 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
The local machine-readable derived extract is `liepaja-map.js`, containing source OSM way IDs, clipped coordinates, bounds and height provenance. Downloaded 2026-12-31 from [the OSM map API](https://api.openstreetmap.org/api/0.6/map?bbox=20.9955,56.5085,21.0105,56.5165); clipped to bbox west 20.9990, south 56.5100, east 21.0058, north 56.5146. Equirectangular local coordinates in metres (north is -Z). The render includes 134 mapped road/path ways, 176 building footprints, one water polygon and 13 green polygons. Building heights use OSM height or levels where present, otherwise an explicit estimate. Street widths use tags where present, otherwise approximate class widths. Building colors, windows, roofs and terrain are stylized; not a photoreal survey. No real-time map service is called by the game. To regenerate from the original OSM XML export, run `python3 games/holiday-trip/build-map.py downloaded-map.osm`. The extracted OSM database is licensed under ODbL 1.0.

## Play

Choose car, coach or plane, explore freely and optionally complete three activities in any order: information board, museum (8 €) and a simulated souvenir photo. Finish at the departure point before 17:00. No physical camera, accounts, API or music is used.

WASD/arrows move relative to your camera. Click once in the 3D view or click Steruj myszą for mouse-look without holding a button (Esc releases it); drag remains a fallback, and J/L turn and I/K tilt without a mouse. V or the mouse wheel changes from third person to first person. Visible camera buttons and directional controls work by touch. E interacts. Esc pauses. Retry resets the trip.

Open `index.html` in Chromium/Chrome; standalone game assets are in this folder and the MIT-licensed local Three.js dependency is reused from `../road-racer/vendor/`. At Arcade root, run `python3 -m http.server 8000`, then open `http://localhost:8000/games/holiday-trip/`. Targeted integration test: `python3 games/holiday-trip/test_game.py` (Python Playwright and installed Chromium or Google Chrome on Windows).

## Road surfaces
The Road Racer-inspired original periodic asphalt, cobblestone, paving and gravel materials use existing OSM way centerlines and widths unchanged. The road-style.js metadata table preserves the actual surface tags for 99 of 134 road/path ways from the original OSM XML snapshot; missing surfaces, inline sidewalk widths, curb bands and lane paint are illustrative. Mapped separately tagged sidewalks are rendered as their own paths, not duplicated. Narrow one-way roads and pedestrian paths have no invented lane stripes. Road style changes only rendering, not walking/collision geometry.


## Playable air journey
Choose Samolot to start in a fictional departure terminal from first-person view. Walk to check-in, confirm the boarding pass, and enter gate A12. In the simulated Riga transfer terminal, check the onward gate B04 and board to arrive in the existing Lipawa scene. Airport layouts, gate identifiers, flight itinerary and signs are game-only illustrative content, not real aviation advice or schedules. The terminals use original local 3D geometry with no external airport data; OSM attribution applies only in Lipawa. The city clock starts at the same simulated arrival time and the transport price is charged once. Skip the terminals at any time using the visible button, or restart from Pause. Car and coach retain the original journey flow.
