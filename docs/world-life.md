# Continuum World: everyday interactions and connected stories

## Implemented experience

- Nine authored products across the café, market, bookstore, takoyaki shop and arcade. Each has inspectable artwork, Japanese product descriptions and two or three selectable variants. The Japanese order is shown before confirmation; the staff reply and collection receipt follow. The learner can also start the existing staff conversation practice.
- Nineteen item/variant combinations persist on the authenticated account. A row lock serializes concurrent orders; collecting the same combination again is idempotent. Items are fictional and require no real payment.
- Three linked stories connect a guidebook to an Asahi gathering and Osaka postcard, a café order to an Osaka food trip and return, and a short-story edition to a music workshop. Events require their story item. Story stamps, inventory and visited cities persist independently of the bounded recent-trip journal.
- Confirmed game activities are available to NPC prompts as fictional context. They do not grant assessed language evidence, course completion or XP. They do not authorize personal familiarity when NPC memory is off. Existing reviewed conversation evidence remains separate.
- Both station routes retain their walkable gates/platform/carriage. Gate panels slide open as the learner approaches. Departure boards, a World ticket, a moving window-view journey, Japanese departure/arrival announcements and an arrival transition are added. Announcements use the existing allowlisted studio voice service, with text and a manual playback retry if browser permission is required; no device voice fallback is added. Full announcements are allowed to finish within a bounded journey window. Arrive now and reduced motion skip the ride.
- Indoor customers browse and queue in checked aisles, staff have smooth service gestures, and outdoor pedestrians pause and turn toward storefronts. Night pedestrian density remains lower. Existing model pooling still decodes only two public people assets per World session.
- Clear/rain/automatic weather controls, bounded rain particles, reflective wet paving, contextual ambient sound and quiet shop/train cues. Tokyo has two moving vehicles that brake for the learner and companion, stay on the clear southern road and fade at loop boundaries. Osaka never receives road traffic through its canal.

## Performance and lifecycle

Rain uses one draw submission and at most 240 points (80 on Low or under a slow-frame condition). Rain motion is disabled for reduced motion; wet ground remains visible. Vehicles are batched per moving root and use no new image downloads. Rain geometry/materials and all scene-owned resources are disposed. Indoor population is one customer on Low and two on the other profiles. Existing adaptive pixel ratio, hidden-page suspension, one renderer across doors and two decoded person models are retained.

The browser evidence records mount time, draw calls, triangles, frame rate and renderer/model reuse. These are software-browser measurements, not a claim of physical iPhone frame rate or battery life. No physical iPhone is connected in this environment; heat, battery use, VoiceOver and real-device Safari audio remain an explicit device acceptance step.

## Data and rollback

One additive `world_profiles.experience_state` JSONB column stores only allowlisted game IDs, variants and timestamps: up to 32 item combinations, 8 events, 20 recent trips and the two visited-city flags. No free-form memories or recordings enter it. Authentication, place unlocks and physical display proximity (or explicit accessible list mode) are enforced on the server. Existing account-erasure ownership and cascade rules cover the profile row. Rolling back application code leaves the new column inert without deleting progress.

## Validation

Node/API tests cover catalog/voice allowlists, all display-language copy, linked prerequisites, invalid/locked/proximity-rejected orders, repeat/concurrent orders, ownership, login persistence, physical travel both ways, no fabricated learning evidence, deletion, customer route safety, reduced motion, rain/traffic budgets, braking and GPU disposal. Existing World, audio, privacy, missions and return-route tests remain required.

`qa-continuum-world-life.mjs` tests Chromium and WebKit at phone/desktop widths: physical shop browsing, collection reload, connected gathering/postcard stamp, departure board, actual ride/announcement, arrival, rain, customer/traffic populations, renderer reuse, reduced-motion return and Japanese/Arabic 200% text. The existing Phase 3 test still walks the full street→station→gate→platform→carriage path in both cities.

Physical device acceptance: use an iPhone for a 15-minute mixed walk/shop/conversation/train session; check frame pacing, temperature and battery change, background/foreground audio, touch/rotation/safe areas, large text and VoiceOver. Record the device, iOS version and actual observations before calling that acceptance complete.
