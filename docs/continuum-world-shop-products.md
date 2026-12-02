# World retail products

The four supported World languages cover Tokyo/Osaka, New York/London,
Madrid/Barcelona and São Paulo/Lisboa. Store displays and all 36 browse cards
now share the identities in `continuum-world-product-catalog.mjs` and meshes
from `continuum-world-shop-products.mjs`. Existing order IDs, choices, membership
checks and collectibles are unchanged.

Fruit has irregular silhouettes, peel textures, stalks and leaves. Food includes
cut bread, fillings, scored crust, custard, layered cake and toppings. Bottles
have shoulders, necks, caps and printed labels. Books have separate covers,
spines and paper blocks; gift packs and postcards use local-language printing.
International shelves now have open support frames instead of opaque blocks
that concealed lower rows. Placement stays inside existing fixture envelopes.

The photographic organic-surface atlas was generated for this project, using
this prompt specification: a borderless 3×3 grid of evenly lit material swatches
(red apple skin, orange peel, pear skin, bread crust, bread crumb, coffee, cream
cardboard, caramelized custard and pastry crust), with no brands or labels.
The packaging and printed designs are original fictional assets. The surface
atlas is shared; no runtime image-generation or external image service is used.

Browse images are offline studio renders of the actual models, packed into one
3×3 WebP sheet per language. The panel adds no live WebGL renderer or render loop.
`public/world-products/manifest.json` records recipe/content hashes and sizes.

To regenerate (development only; Playwright WebKit and Python/Pillow required):

```sh
node scripts/build-world-product-images.mjs
python3 scripts/pack-world-product-images.py
```

The normal web/native build uses the committed assets. It does not need these
image-building dependencies. Geometry/draw budgets remain enforced by the
existing World tests. A full photorealistic environment is still limited by the
mobile renderer and the surrounding scene assets; this change focuses on stock.
