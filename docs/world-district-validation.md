# World: eight playable districts

The four two-city routes are unchanged: Tokyo → Osaka, New York → London,
Madrid → Barcelona and São Paulo → Lisboa. These are **original, compressed
teaching districts**. Bearing, distance, district boundaries and even axis
orientation differ from the real cities to preserve existing entrances, travel,
saved positions and the lesson network. None is a survey, navigation aid,
scanned digital twin or claim of photorealism.

## What was checked against the real places

The street plans, façade work and lettering are original. These maps, views
and visual references informed composition; no third-party map texture, image,
video frame, map SDK or 3D city tile is shipped by this feature.

- **Tokyo.** The [Shibuya street diagram, pp. 27–28](https://files.city.shibuya.tokyo.jp/assets/12995aba8b194961be709ba879857f70/49635f65522c41099d085d3a6058b5ba/000070408.pdf#page=27)
  informed the scramble, converging approaches, concourse and narrower commercial alleys.
- **Osaka.** The canal was rotated to retain the old teaching district.
  [Ebisubashi](https://www.city.osaka.lg.jp/chuo/cmsfiles/contents/0000024/24018/36emisu.pdf),
  [Tazaemonbashi](https://www.city.osaka.lg.jp/chuo/cmsfiles/contents/0000024/24018/35tazaemon.pdf)
  and the [river wheel](https://www.donki.com/kanransha/) informed the
  walks on both quays and the broad versus pedestrian-only crossings.
- **New York.** Broadway cuts across regular streets; the wedge and pedestrian
  tables follow [NYC DOT's plaza diagram](https://www.nyc.gov/html/dot/downloads/pdf/flatiron-major-concession-ulurp-land-use-app-feb2026.pdf#page=9)
  and [the Flatiron views](https://www.nyctourism.com/attractions-tours/flatiron-building/).
- **London.** The bridges are closer here than in London. The [TfL map](https://content.tfl.gov.uk/central-london-cycleways-map-a3.pdf),
  [Tower Bridge](https://www.towerbridge.org.uk/stories/history),
  [Queen's Walk](https://southbank.london/see-and-do/queens-walk)
  and [crossing signs](https://www.gov.uk/government/publications/know-your-traffic-signs/pedestrian-cycle-and-equestrian-crossings)
  inform the embankments, contrasting bridges and rail approaches.
  The [Low Line](https://lowline.london/) informed the shadowed brick
  railway bays behind the station shops.
- **Madrid.** Successive turns of [Gran Vía](https://www.madrid.es/UnidadesDescentralizadas/UDCMedios/noticias/2010/05Mayo/11Martes/NotasPrensa/VillanuevaMapaGranV%C3%ADa/ficheros/Plano%20GV.PDF)
  animate the cinema plaza, clock and projecting storefronts.
- **Barcelona.** [Historic inner courtyards](https://ajuntament.barcelona.cat/eixample/ca/coneixeu-el-districte/interiors-dilla),
  [street plan](https://ajuntament.barcelona.cat/mapes-imprimibles/en/)
  and the [red-brick arch](https://www.barcelonaturisme.com/files/5445-7577-Imagen/arc-triomf-barcelona-pf-c1.jpg)
  inform the open Eixample blocks, chamfers and a walk-only sightline between two lanes.
- **São Paulo.** [Avenida Paulista aerial plan](https://prefeitura.sp.gov.br/documents/d/licenciamento/20260204_smul-projetos-planos-e-programas-smul_v2-pdf#page=30),
  [Trianon](https://prefeitura.sp.gov.br/web/meio_ambiente/w/parques/regiao_centrooeste/5773)
  and [the centre cycleway](https://commons.wikimedia.org/wiki/File:Ciclovia_da_Avenida_Paulista,_S%C3%A3o_Paulo_(SP).jpg)
  inform the ridge, red median, park, open span and vertical louvers.
- **Lisboa.** [Calçada](https://www.visitlisboa.com/en/lisbon-stories/14-route-du-pavage-portugais/pois),
  [Ribeira das Naus](https://www.visitlisboa.com/en/places/ribeira-das-naus)
  and [CARRIS trams](https://www.carris.pt/descubra/frota/eletricos-historicos/)
  inform the paving patterns, descending streets, stair returns and vehicle proportions.
  The [Lisbon Municipal Archive's study of Rua Augusta](https://arquivomunicipal.lisboa.pt/fileadmin/arquivo_municipal/servicos/servico_educativo/explorar_a_cidade/baixa_pombalina_impressao_01.pdf#page=11)
  informed the pale stone portal and miniature civic silhouettes; the
  compressed façade faces the court, not the river in real-world coordinates.

The [Sapporo aerial benchmark](https://x.com/matsulabo_/status/2132696186851385415)
is a density, illumination and atmosphere reference, not a ninth destination
or a template to reproduce. It shows a much larger surveyed area. Real
georeferenced rooftops, parcel-specific textures, fully articulated crowds,
long-distance topography and live optical reflections are not reproduced.
The useful comparison is a matched viewing angle plus a separate real walk;
a flyover cannot establish curb or step behavior.

## Source of truth

- The four plan modules in continuum-world-plan-*.mjs describe labelled
  polylines, swept lanes, actual banks and decks, frontage reservations,
  doorways, stations and fixture exclusions. The compiled plan drives pavement,
  walking, minimap and traffic. Bridge openings are subtracted from water,
  not from all shoreline collisions. Protected crossing islands remain intentional.
- The C++17 secondary-building bake is offline. Regenerate when editing
  parcels with `node scripts/build-world-court-wings.mjs`; inspect the
  generated data diff and rerun clearance tests. Runtime validation still
  rejects a stale placement. No runtime compiler or remote map request.
- The original locally bundled, AI-generated four-construction-type wall
  chart supplies only upper-storey fragments to a single existing painted
  texture. Floor strips, material families and occupied windows vary.
  The lower doors remain procedural and interactive entrances stay separate.
  The fallback draws immediately and remains if image load or dimensions fail.
  Set `VITE_WORLD_ELEVATIONS=false` for comparison. Reused GPU atlas:
  768² Low or 1024² other versus 512² before. At RGBA8 plus mipmaps the
  respective nominal increases are 1.67 or 4 MiB; transient decode, browser
  cache, canvas and driver allocations are separate from JS heap statistics.
- Fleet and people logic is independent of viewport visibility. The learner's
  car, public service and crossing actors share ground and traffic information.
  Protected speech and travel triggers are separate from ambient residents.

## Light and sound

- The daylight sky is a seeded azimuth-continuous cloud canopy. The lighting
  pass evaluates nearby wall masses, not just a height gradient. Blender
  commercial shells have human-scale entrance clearance, and the lit strip
  behind the tenant lettering is checked on each real instanced mesh.
- The bank reflection model projects a locally generated 512 × 2 RGBA8
  section (4 KiB) for each river city. A wet road creates a 384 × 512 RGBA8
  lane and light field once (768 KiB); tire tracks, gutter wash, station
  lamps and market lights feed a single forward shading pass. The two
  nearest dipped beams use the real front axle direction. This is a
  projected approximation, not a camera render or ray-traced mirror.
  Indoor backgrounds are unchanged. International display backs use one
  shared 512² atlas per exterior when present (1.33 MiB including mipmaps).
- Street audio is synthetic. It uses the same Web Audio context, ambient
  volume switch, pause and dialogue state as the rest of World. The mixer
  follows the listener orientation, actual traffic and nearby residents;
  footfalls advance with travel, not a perpetual metronome. No recorded
  speech, microphone, live tracking request or downloaded clip is involved.
- The default renderer remains WebGL. A separate software-adapter WebGPU
  experiment is not a device benchmark and is not part of this build.

## Repeatable checks

Use the project's pinned Node version and installed dependencies. Use the
normal Playwright Chromium executable or set QA_BROWSER_EXECUTABLE. Keep
software-GPU runs serial so busy hosts do not distort input timing.

```sh
node --test --test-concurrency=2 continuum-world*.test.mjs tokyo-blender*.test.mjs
node scripts/qa-world-district-obstacles.mjs
node scripts/qa-world-transit-clearance.mjs
node scripts/qa-world-transit-clearance.mjs --physical
node scripts/qa-world-foot-support.mjs
node scripts/qa-world-foot-support.mjs --physical
WORLD_CROWD_STEPS=12000 node --test continuum-world-dailylife.test.mjs
QA_RUN=street QA_QUALITY=low QA_WIDTHS=390,1280 node scripts/qa-world-district-views.mjs
QA_RUN=night QA_TIME=night QA_WEATHER=rain QA_QUALITY=auto QA_WIDTHS=390 node scripts/qa-world-district-views.mjs
QA_RUN=survey QA_SURVEY=1 QA_QUALITY=low QA_WIDTHS=1080 node scripts/qa-world-district-views.mjs
QA_RUN=street-sound QA_WIDTHS=390,1280 node scripts/qa-world-district-sound.mjs
QA_RUN=controls QA_RELOAD=1 QA_WIDTHS=390,1280 node scripts/qa-world-district-inputs.mjs
QA_BROWSERS=chromium QA_WORLD_WIDTHS=1280,390 node scripts/qa-continuum-world.mjs
VITE_CONTINUUM_WORLD_TOKYO_BETA=true npm run build
node scripts/qa-continuum-world-entry.mjs
```

The first rendered matrix uses the shipped engine. The aerial camera is a
test-only projection of that exact loaded scene. The controls matrix mounts
the real React World HUD with disposable, pre-unlocked mission fixtures; it
does not test access control. Confirm walking and driving, parking, exit and
reload separately from access-control and signed-in app tests. Inspect
screenshots and results.json locally in .media-build. Results on Chromium's
software renderer are not physical iPhone, Safari or TestFlight measurements.
