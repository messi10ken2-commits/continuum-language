# Continuum World: English, Spanish and Portuguese city routes

## Routes and experience

| Learning language | First city | Next city | Transport | Spoken varieties |
| --- | --- | --- | --- | --- |
| Japanese | Tokyo | Osaka | Train | Japanese |
| English | New York | London | Flight | en-US → en-GB |
| Spanish | Madrid | Barcelona | Train | es-ES in both cities |
| Portuguese | São Paulo | Lisboa | Flight | pt-BR → pt-PT |

Each route shares the existing World engine, companion selection, immersive NPC conversation, main/side/daily missions, progressive building unlocks, community/music events, nine shop products with nineteen variants, three linked item stories, persistent collections, memory consent, reviewed learning evidence, weather, ambience, reduced motion and rendering safeguards. The latest inline Inspect item behavior is retained.

Each new route has eleven staffed places, nine enterable interiors and ten main missions. The second departure terminal is unlocked on arrival; the same measured accessible gate/boarding connector supports the return journey. Flight routes have airport gates, a walkable aircraft doorway and cabin, aircraft silhouette and a window-view flight transition. Madrid–Barcelona has train gates, platform, carriage and a rail journey. Signs, products, NPC openings, order lines and announcements use the target language. Barcelona has Catalan place signage with Spanish-speaking practice; Catalan is not required to complete a mission. Departure and arrival announcements select the local variety separately.

These are compact fictional neighbourhoods inspired by the cities, not geographical reconstructions or real transport services. Shop names, events, fares and journeys do not book tickets or take payments. The established coordinate/geometry slot IDs remain internal compatibility keys; city labels and content come from a language catalog.

## City design

New York uses brownstone masonry, fire escapes, water towers, a stepped skyline and yellow taxis. London uses brick façades, a river promenade, clock/bridge silhouettes and a moving red double-decker. Madrid has warm plaza materials, iron balconies and a clocked civic frontage. Barcelona has modernist-inspired balconies, a planted promenade and spires. São Paulo has a high-rise avenue backdrop and a suspended-gallery landmark motif. Lisboa uses blue/white tilework, warm façades, river and bridge silhouettes and a moving yellow tram with tracks.

The new cities use the same PBR surfaces, original labelled product packaging, detailed café/market fixtures, bookshelves, music/community interiors, skinned actors and batched geometry as the Japanese World. Native labels replace Japanese text in signs and painted stock atlases. Dynamic background vehicles stay outside player bounds and fade at route boundaries. The shared collider model keeps doors, aisles, gates and return boarding paths consistent. City-local hour calculations are cached by minute, including daylight-saving changes.

Design references (primary sources, consulted for visual character, not copied artwork):

- [NYC Tourism: Brooklyn architecture](https://business.nyctourism.com/press-media/press-releases/nyc-company-invites-visitors-to-brooklyn-like-a-new-yorker?preview=true)
- [Visit London: neighbourhoods](https://www.visitlondon.com/things-to-do/london-areas)
- [Madrid Tourism: Gran Vía](https://www.esmadrid.com/en/tourist-information/la-gran-via)
- [Barcelona Tourism: Eixample](https://bid.barcelonaturisme.com/wv3/en/page/19/eixample.html)
- [MASP: architecture and the city](https://masp.org.br/acervo/obra/estudo-preliminar-esculturas-praticaveis-do-belvedere-do-museu-de-arte-trianon)
- [Visit Lisboa: azulejo façades](https://www.visitlisboa.com/pt-pt/lisbon-stories/18-route-du-azulejo/pois?page=1)

## State, privacy and compatibility

Japanese progress and its existing local storage key stay intact. Other languages get separate local exploration keys and `world_language_profiles` rows keyed by learner and language. Mission and NPC IDs are language scoped; XP, unlocks, choices, collections, trips and records cannot unlock another language. The new table has a user deletion cascade. Global NPC-memory consent/version and retention remain shared so revocation invalidates cached private speech. NPC memories now allow ja/en/es/pt and retain language-scoped NPC identities. No authored purchase or event creates assessed learning evidence or course completion.

World learning records enter the existing learning-pattern and teacher paths in their actual language. Teacher queries filter to the learner-authorized language scope, and World evidence panels filter the selected language. Class-note context selects only the current learning language and remains opt-in. Regional speech uses the existing studio service and private conversation cache guards; there is no added device-voice fallback.

The migration is additive except for broadening the NPC-memory language check. Rolling back application code leaves the new language-profile rows intact. Disable World entry before rolling back to a version that assumes every World record is Japanese.

## Validation contract

Data tests cover the city registry, all main prerequisites, target-language openings and order lines, speech allowlists/varieties, local clocks, supported-language gating and reachable return paths. Synthetic real-API tests earn all ten missions in each new language through reviewed learner quotes and test separate XP, inventory, records, saved memories, login persistence, regional audio metadata, physical round trips, ownership and deletion. Teacher tests include World evidence in allowed and forbidden languages.

`qa-continuum-world-international.mjs` runs Chromium and WebKit at phone/desktop widths for each language. It captures both exteriors, renders every interior on desktop Chromium, checks native HUD content, immediate item inspection at 200% phone text, ordering and reload persistence, connected stories, physical boarding, flight/train transitions, announcement locale, rain, reduced-motion return, Japanese/Arabic enlarged UI, renderer/model reuse and geometry budgets. Existing Japanese World and application regression workflows remain required.

Physical iPhone frame pacing, heat, battery and VoiceOver acceptance require a real device and are not established by software-browser results.

## City identity rebuild (revision 2)

International exteriors now use dedicated brownstone, Victorian, Castilian, Modernista, Paulista-modernist and Pombaline building construction. The international renderer no longer calls the Tokyo shop shell or the Japanese café, convenience store and expansion-interior builders. Internal scene IDs, entrance positions, collision envelopes and save keys stay compatible; the authored building shapes, street surfaces, local business programs and furnishings change.

Madrid is a pedestrian plaza with arcades and a fountain and has no through-driving cars. New York has a road grid, fire-escape stairs, brownstone frontage, cast-iron shopfronts and a deli. São Paulo uses concrete pilotis, brise-soleil and a planted boulevard, padaria ovens and a cultural bookshop/gallery. London has projecting bays, gabled slate roofs, chimney pots, pub snugs, an iron market canopy and a broad river backdrop. Barcelona has chamfered building corners, curved balconies, mosaic spandrels, panot paving, a planted promenade and iron/glass market stalls. Lisboa has tile-clad Pombaline façades, red roofs, calçada wave paving, a river esplanade, tram and a pastelaria vitrine. The narrow Osaka canal is removed from both London and Lisboa. Rail signs and the Spanish intercity carriage use Spanish/Catalan context rather than Shinkansen signs.

All 27 interiors have dedicated room programs: local counter/display styles, food geometry, book stock, instruments, structural beams/arches/canopies and lighting. Native NPC openings, roles and scenario context name the visible local business and products. Generic authoring helpers are shared; Japanese room geometry is not. The worlds remain fictional neighbourhoods inspired by the city, not exact geographical reconstructions.

Additional primary references: [Madrid tiled taberna](https://www.esmadrid.com/en/restaurants/taberna-de-la-dolores), [Barcelona markets](https://www.barcelonaturisme.cat/wv3/en/page/101/barcelona-s-markets.html), [Lisboa calçada](https://www.visitlisboa.com/en/places/calcada-portuguesa), [São Paulo Municipal Market architectural research, USP](https://arquitalianasaopaulo.iau.usp.br/obras/mercado-municipal/), [NYC Landmarks rowhouse guide](https://media.villagepreservation.org/wp-content/uploads/2020/04/15071105/Landmarks-Preservation-Commission-Owners-Guide.pdf), [London Victorian market neighbourhood](https://www.visitlondon.com/things-to-do/london-areas/city-of-london/things-to-do-in-the-city-of-london).

Geometry tests build every international scene, reject non-finite attributes and enforce mobile mesh/triangle budgets. Browser evidence includes every interior, six exteriors, additional day/night façade views and physical passage through the boarding gates. These supplement, rather than establish, visual acceptance; screenshots must be reviewed before release.

## Owner exploration preview

The authenticated platform owner, identified by the existing `isPlatformOwner` predicate and configured owner user ID, can explore every building and both districts in ja/en/es/pt without mission prerequisites. The profile projects places, districts, story choices and currently listed missions as accessible. Visit, travel, choice and shop APIs apply the same owner-only rule. Client flags, reviewer access and teacher roles cannot grant it.

This does not insert mission awards, XP or learning evidence, alter consent, grant a membership, or change ordinary learner progression. Physical boarding/proximity, valid item/choice IDs, event item prerequisites and request limits still apply. Disabling/changing the owner binding immediately restores ordinary access on the next profile/API request; no fake progress has to be removed.
