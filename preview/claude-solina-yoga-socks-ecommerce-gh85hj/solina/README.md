# Solina

> Brighten your day, move with confidence.

A storefront for **Solina** — combed-cotton grip socks for yoga, pilates and barre. Static
site, no build step, no dependencies. Shopify-style shopping: variant selection, a slide-out
cart, discount codes, delivery options, a validated checkout and an order confirmation.

The whole thing is designed from the Solina identity — deep wine, antique gold, undyed
cotton cream, and the five-petal bloom.

---

## Running it

Any static server works. There's no build, no npm install.

```bash
python3 -m http.server 4000
# then open http://localhost:4000
```

It also opens straight from the filesystem (`open index.html`) — the scripts are classic
scripts, not ES modules, precisely so `file://` works.

## Deploying

It's a plain static site, so anything will host it: GitHub Pages, Netlify, Cloudflare Pages,
S3. For GitHub Pages, push to `main` and set Pages → *Deploy from branch* → `main` / `root`.
`.nojekyll` is included so Jekyll doesn't touch the asset folders.

---

## What's here

| Page | What it does |
| --- | --- |
| `index.html` | Home — hero seal, featured products, grip story, colourway wall, sets |
| `shop.html` | Catalogue with category filters and sorting, deep-linkable (`?c=grip-socks&sort=price-asc`) |
| `product.html` | Product detail (`?id=classic-crew&color=wine`) — colour and size variants, gallery, add to cart |
| `cart.html` | Full cart — quantities, removal, discount codes, running totals |
| `checkout.html` | Contact, address, delivery method, payment, gift note, client-side validation |
| `order-confirmation.html` | Order number, delivery estimate, line items, totals |
| `about.html` | The five-petal bloom identity story, plus sizing / care / delivery |
| `404.html` | Not found |

```
assets/
  css/style.css       design tokens + every component
  js/art.js           all product and brand artwork, generated as SVG
  js/products.js      the catalogue — the only file to swap for a real API
  js/store.js         cart state, drawer, shared header/footer, toasts
  js/home.js  shop.js  product.js  cart.js  checkout.js  confirmation.js  about.js
  img/favicon.svg
```

### Artwork

There are no raster images. Every product shot, the embossed hero seal, the grip sole, the
pouch, the packaging and the stickers are drawn in code from one path — the heart-shaped
petal, repeated five times at 72°. That's what makes the "at every scale" study on the About
page literally true: the same geometry renders at 0.7 cm and at 420 px.

Colourways live in `art.js` (`COLORWAYS`); adding one is a five-value object, and it
immediately becomes available as a swatch, a product shot, a grip sole and an embroidery
close-up.

### Cart

State lives in `localStorage` under `solina.cart.v1` and survives reloads and tab switches
(a `storage` listener keeps multiple tabs in sync). A line's identity is
`productId|colour|size`, so the same sock in two sizes is two lines.

`window.Solina.Cart` exposes `add`, `setQty`, `remove`, `clear`, `count`, `subtotal`,
`applyCode`, `discount`, `shippingFor` and `total`. Every mutation fires a `solina:cart`
event on `window`; the header badge, the drawer and the cart page all just listen.

### Discount codes

| Code | Effect |
| --- | --- |
| `BLOOM10` | 10% off |
| `SUNRISE15` | 15% off orders over £75 |
| `FIRSTBLOOM` | £5 off |

Free UK delivery kicks in over £50 — the drawer shows a progress bar toward it.

---

## Making it a real shop

Checkout is deliberately inert: **no payment is processed and no card details leave the
page.** The demo notice on the checkout and confirmation pages says so to anyone using it.

Two files change when you go live:

1. **`assets/js/products.js`** — replace the `PRODUCTS` array with a fetch against Shopify's
   Storefront API, Stripe products, or whatever backs the catalogue. Keep the shape
   (`id, title, price, colors, sizes, soldOut`) and nothing else needs to know.
2. **`assets/js/checkout.js`** — the `submit` handler builds an `order` object and then fakes
   the round-trip with a `setTimeout`. Swap that for a Stripe Checkout redirect, a Payment
   Intent confirmation, or a Shopify cart permalink. Card fields should be replaced with
   Stripe Elements rather than the plain inputs used here — never take raw card numbers on
   your own page in production.

Stock is currently a `soldOut: ["noir:S"]` list per product; a real integration would read
inventory per variant from the same source as the catalogue.

---

© Solina. Demonstration storefront.
