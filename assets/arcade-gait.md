# Arcade gait

A shared, original procedural locomotion sampler. No animations are downloaded or copied. It does not move characters, change collision or physics, and does not invent footsteps when a character is stationary.

`ArcadeGait.create()` creates one mutable character state. Call `advance(state, dx, dz, dt)` with the **actual displacement after collision** in metres and elapsed seconds. It updates phase by distance, derives pace and stride length from speed, and returns the same object. Opposite leg/arm swings, knee flexion, body bob/roll/yaw and direction are available to the renderer. `reset(state)` clears visual motion on teleports or new scenes. Direction is `atan2(dx,dz)` in world coordinates. When movement ceases, phase stays fixed and the pose settles to a static rest.

- Holiday Trip uses a Three.js rig with hip and knee pivots, attached shoes, shoulder/elbow pivots and torso motion. Camera and FPP visibility are unchanged.
- Goal Atlas uses the same sampler for the actual Canvas striker and other explicitly moving players. The gait is blended out before the original shot contact; aiming, shot/ball model and the tactical football state are unchanged. Overview circles are schematic, not limb sprites.

Source games load `../../assets/arcade-gait.js`. The portfolio Arcade package is one directory shallower and should copy it once to `arcade/assets/arcade-gait.js`, rewriting each public game reference to `../assets/arcade-gait.js`. The existing Goal Atlas standalone packaging tool copies the source into its isolated `_site/assets/` and rewrites the standalone script reference.

Tests: `node --test tests/arcade-gait.test.cjs games/goal-atlas/tests/gait-contact.test.js`.