# Holiday Trip Simulator

First playable test itinerary: Elbląg → Lipawa (Liepāja, Latvia). The compact low-poly town is an original fictional setting inspired by the Baltic coast, not a reconstruction. The game uses an extensible itinerary model. Transport prices, times, transfer and pocket money are fictional game mechanics, not real travel advice.

Choose car, coach or plane, explore freely and optionally complete three activities in any order: information board, museum (8 €) and a simulated souvenir photo. Finish at the departure point before 17:00. No physical camera, accounts, API or music is used.

WASD/arrows move, E interacts, V or the mouse wheel changes the camera from third person to first person. Visible camera buttons and directional controls work by touch. Esc pauses. Retry resets the trip.

Open `index.html` in Chromium/Chrome; standalone game assets are in this folder and the MIT-licensed local Three.js dependency is reused from `../road-racer/vendor/`. At Arcade root, run `python3 -m http.server 8000`, then open `http://localhost:8000/games/holiday-trip/`. Targeted integration test: `python3 games/holiday-trip/test_game.py` (Python Playwright and installed Chromium or Google Chrome on Windows).
