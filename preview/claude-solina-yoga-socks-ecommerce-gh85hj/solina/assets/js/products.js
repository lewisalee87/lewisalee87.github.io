/* ==========================================================================
   SOLINA — product catalogue
   A single source of truth for the storefront. Swapping this file for a real
   API response (Shopify Storefront, Stripe, etc.) is the only change needed
   to take the shop live.
   ========================================================================== */

(function (global) {
  "use strict";

  var SIZES = [
    { code: "S", label: "S", note: "UK 3 – 5" },
    { code: "M", label: "M", note: "UK 5.5 – 8" },
    { code: "L", label: "L", note: "UK 8.5 – 11" }
  ];

  var ONE_SIZE = [{ code: "OS", label: "One size", note: "" }];

  var CARE =
    "Machine wash cold on a delicate cycle with like colours. Do not tumble dry, " +
    "do not iron the silicone grip. Reshape and dry flat so the cuff keeps its stretch.";

  var SHIPPING =
    "Free UK delivery on orders over £50, otherwise £3.95. Dispatched within one working " +
    "day and sent tracked. Europe from £7.50, rest of world from £12. Unworn returns " +
    "accepted for 30 days.";

  var PRODUCTS = [
    {
      id: "classic-crew",
      title: "The Classic Crew",
      subtitle: "Five-petal grip sock",
      category: "grip-socks",
      price: 24,
      compareAt: null,
      badge: "Bestseller",
      art: { type: "sock", style: "crew" },
      colors: ["ivory", "wine", "blush", "sage", "noir", "oat"],
      sizes: SIZES,
      soldOut: ["noir:S"],
      featured: true,
      blurb:
        "The sock the studio recognises from across the room. A ribbed combed-cotton crew " +
        "with a full silicone bloom sole, a bonded arch band that refuses to twist, and a " +
        "cuff that stays exactly where you put it.",
      specs: [
        ["Fit", "True to size, ribbed crew"],
        ["Grip", "Full-sole silicone bloom pattern"],
        ["Fabric", "72% combed cotton, 24% polyamide, 4% elastane"],
        ["Made in", "Portugal"]
      ],
      points: [
        "Full-coverage silicone bloom grip",
        "Bonded arch band — no mid-flow twisting",
        "Reinforced heel and toe",
        "Embroidered bloom at the cuff"
      ]
    },
    {
      id: "everyday-ankle",
      title: "The Everyday Ankle",
      subtitle: "Low-profile grip sock",
      category: "grip-socks",
      price: 22,
      compareAt: null,
      badge: null,
      art: { type: "sock", style: "ankle" },
      colors: ["ivory", "wine", "blush", "oat"],
      sizes: SIZES,
      soldOut: [],
      featured: true,
      blurb:
        "Cut just above the ankle bone so it disappears under leggings and sits clean with " +
        "cropped hems. The same grip sole as the Classic, in a quieter silhouette.",
      specs: [
        ["Fit", "True to size, ankle height"],
        ["Grip", "Full-sole silicone bloom pattern"],
        ["Fabric", "74% combed cotton, 22% polyamide, 4% elastane"],
        ["Made in", "Portugal"]
      ],
      points: [
        "Sits above the ankle bone",
        "Full-coverage silicone bloom grip",
        "Flat toe seam",
        "Embroidered bloom at the cuff"
      ]
    },
    {
      id: "low-rise",
      title: "The Low-Rise",
      subtitle: "No-show grip sock",
      category: "grip-socks",
      price: 20,
      compareAt: null,
      badge: null,
      art: { type: "sock", style: "low" },
      colors: ["ivory", "blush", "noir"],
      sizes: SIZES,
      soldOut: ["blush:L"],
      featured: false,
      blurb:
        "For reformer days and bare ankles. A silicone heel tab keeps it from slipping down " +
        "mid-class, and the cuff is knitted flat so it never digs in.",
      specs: [
        ["Fit", "True to size, no-show"],
        ["Grip", "Full-sole silicone bloom pattern"],
        ["Fabric", "76% combed cotton, 20% polyamide, 4% elastane"],
        ["Made in", "Portugal"]
      ],
      points: [
        "Silicone heel tab stops slippage",
        "Full-coverage silicone bloom grip",
        "Invisible under trainers",
        "Flat-knit cuff"
      ]
    },
    {
      id: "barre-toeless",
      title: "The Barre Toeless",
      subtitle: "Open-toe grip sock",
      category: "grip-socks",
      price: 26,
      compareAt: null,
      badge: "New",
      art: { type: "sock", style: "toeless" },
      colors: ["ivory", "wine", "noir"],
      sizes: SIZES,
      soldOut: [],
      featured: true,
      blurb:
        "Open toe, open heel, total articulation. Built for barre and mat work where you " +
        "want the floor under your toes and the grip under everything else.",
      specs: [
        ["Fit", "True to size, open toe and heel"],
        ["Grip", "Forefoot and ball silicone bloom pattern"],
        ["Fabric", "70% combed cotton, 25% polyamide, 5% elastane"],
        ["Made in", "Portugal"]
      ],
      points: [
        "Open toe and heel for full articulation",
        "Silicone bloom grip at the forefoot",
        "Elasticated instep strap",
        "Embroidered bloom at the cuff"
      ]
    },
    {
      id: "studio-trio",
      title: "The Studio Trio",
      subtitle: "Three pairs, one bloom",
      category: "bundles",
      price: 58,
      compareAt: 72,
      badge: "Save £14",
      art: { type: "pair", style: "crew", colors: ["ivory", "wine", "blush"] },
      colors: ["ivory", "wine", "blush"],
      sizes: SIZES,
      soldOut: [],
      featured: true,
      blurb:
        "Three pairs of the Classic Crew in Ivory Bloom, Deep Wine and Blush Petal — a week " +
        "of practice without a wash cycle in between. Arrives in the cotton sleeve.",
      specs: [
        ["Includes", "3 × Classic Crew, one of each colourway"],
        ["Fit", "One size per set — choose below"],
        ["Fabric", "72% combed cotton, 24% polyamide, 4% elastane"],
        ["Made in", "Portugal"]
      ],
      points: [
        "Three colourways in one set",
        "Save £14 against buying singly",
        "Gift-ready cotton sleeve",
        "Full-coverage silicone bloom grip"
      ]
    },
    {
      id: "bloom-gift-set",
      title: "The Bloom Gift Set",
      subtitle: "Socks, pouch and sticker",
      category: "bundles",
      price: 68,
      compareAt: 84,
      badge: "Gifting",
      art: { type: "packaging" },
      colors: ["ivory", "wine"],
      sizes: SIZES,
      soldOut: [],
      featured: false,
      blurb:
        "Two pairs of the Classic Crew, the Studio Pouch and a sheet of bloom stickers, " +
        "boxed in the cotton sleeve with a hand-written card if you'd like one.",
      specs: [
        ["Includes", "2 × Classic Crew, 1 × Studio Pouch, 1 × sticker sheet"],
        ["Fit", "One size per set — choose below"],
        ["Packaging", "Cotton sleeve, gold foil bloom"],
        ["Made in", "Portugal"]
      ],
      points: [
        "Everything in one sleeve",
        "Save £16 against buying separately",
        "Free hand-written note at checkout",
        "Plastic-free packaging"
      ]
    },
    {
      id: "studio-pouch",
      title: "The Studio Pouch",
      subtitle: "Bloom zipper pull",
      category: "accessories",
      price: 34,
      compareAt: null,
      badge: null,
      art: { type: "pouch" },
      colors: ["ivory", "wine"],
      sizes: ONE_SIZE,
      soldOut: [],
      featured: false,
      blurb:
        "Heavy cotton canvas, wine leather trim and the bloom charm on a brass ring. Holds " +
        "two pairs, a hair tie and everything you keep losing in the bottom of your bag.",
      specs: [
        ["Size", "24 × 16 cm"],
        ["Material", "16oz cotton canvas, leather trim"],
        ["Hardware", "Brass zip, bloom charm pull"],
        ["Made in", "Portugal"]
      ],
      points: [
        "Bloom charm on a brass ring",
        "Water-resistant lining",
        "Fits two pairs plus essentials",
        "Wine leather trim"
      ]
    },
    {
      id: "bloom-stickers",
      title: "Bloom Sticker Sheet",
      subtitle: "Six embossed blooms",
      category: "accessories",
      price: 6,
      compareAt: null,
      badge: null,
      art: { type: "sticker" },
      colors: ["wine"],
      sizes: ONE_SIZE,
      soldOut: [],
      featured: false,
      blurb:
        "Six blooms in deep wine and gold, printed on a soft-touch matte sheet. For water " +
        "bottles, laptops, journals and the inside of your locker door.",
      specs: [
        ["Size", "Sheet 12 × 16 cm"],
        ["Finish", "Soft-touch matte, waterproof"],
        ["Quantity", "6 stickers, 3 sizes"],
        ["Made in", "United Kingdom"]
      ],
      points: [
        "Waterproof and dishwasher-safe",
        "Three sizes on every sheet",
        "Soft-touch matte finish",
        "Free with orders over £80"
      ]
    }
  ];

  var CATEGORIES = [
    { id: "all", label: "Everything" },
    { id: "grip-socks", label: "Grip socks" },
    { id: "bundles", label: "Sets" },
    { id: "accessories", label: "Accessories" }
  ];

  function byId(id) {
    for (var i = 0; i < PRODUCTS.length; i++) {
      if (PRODUCTS[i].id === id) return PRODUCTS[i];
    }
    return null;
  }

  function isSoldOut(product, colorKey, sizeCode) {
    if (!product.soldOut) return false;
    return product.soldOut.indexOf(colorKey + ":" + sizeCode) !== -1;
  }

  global.SolinaCatalog = {
    products: PRODUCTS,
    categories: CATEGORIES,
    sizes: SIZES,
    byId: byId,
    isSoldOut: isSoldOut,
    CARE: CARE,
    SHIPPING: SHIPPING
  };
})(window);
