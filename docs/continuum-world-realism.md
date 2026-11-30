# World realism and storefront clearance

Madrid's former semicircular shop arches rose into the shop fascia. Retail signs now occupy a consistent 3.475–4.125 m band on a physical backing. Castilian arches terminate below 3.0 m and Victorian awnings below that band. The regression test checks every modeled EN/ES/PT shop in both districts, including rotated facades. Barcelona's market sign has its own high mounting band.

Tokyo Tower is an original open steel lattice model in the northern Tokyo vista, with orange/white members, main and top observatories, antenna and night illumination. The compressed composition uses the official 150/250/333 deck-to-height proportions: https://www.tokyotower.co.jp/index.html . It is scenery outside the existing playable bounds, rather than a new enterable attraction. Lower central skyline blocks and their room lights use the same height limit.

Standard Auto quality now uses the existing scanned normal/roughness maps and one 1024² cached static building shadow map. Low retains its previous lower-cost materials/shadow policy; resolution adaptation and the existing renderer/model pool remain. Two static scene-owned sky panoramas provide a horizon gradient, subtle clouds and restrained night stars. New procedural masonry joints, occupied upper windows and transparent recessed retail displays add depth without external requests. Existing interiors receive the material and lighting changes too.

London and Lisboa street vehicles have open furnished cabins, separately framed glazing, rounded roofs, transverse wheels, lights and local destination signs. Fade preserves each material's original transparency. Barcelona's church composition has eighteen differentiated towers, open ribbed belfries, nested portal surrounds and sculptural relief. Benches and flower kiosks gain slats and planted displays.

People retain the shipped reference rig and clothing. Surface roughness distinguishes skin/eyes/hair/fabric; short per-actor blinks respect reduced motion. The contact shadow sits close to the ground. Foot IK, heading-independent locomotion, ownership of pooled geometry and existing saved scenes/routes remain covered by tests.

`node --test --test-concurrency=2 continuum-world*.test.mjs` checks geometry, sign clearance, tower openings, rig grounding, reduced-motion blinks and resource disposal. `scripts/qa-continuum-world-realism.mjs` renders Auto at 390 and 1280 pixels across all eight cities, night scenes, the reported Madrid frontage, street vehicles and four bookshop interiors. Existing international browser suites cover boarding and both directions of travel. Screenshot metrics are software-renderer evidence, not physical-phone performance measurements.

This is an authored mobile 3D world with richer physical lighting and construction, not a claim of photographic asset fidelity or geographically exact city reconstruction.
