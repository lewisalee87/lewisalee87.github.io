/* Home page — featured grids, colourway wall and the hero seal. */
(function () {
  "use strict";

  var Art = window.SolinaArt;
  var Catalog = window.SolinaCatalog;
  var S = window.Solina;

  function fill(selector, html) {
    var node = document.querySelector(selector);
    if (node) node.innerHTML = html;
  }

  /* Hero emboss */
  fill('[data-art="seal"]', Art.seal({ size: 420 }));

  /* Small gold marks */
  document.querySelectorAll('[data-art="icon-bloom"]').forEach(function (node) {
    node.innerHTML = Art.bloom({ size: 34, fill: "#a8842f" });
  });
  fill('[data-art="bloom-gold"]', Art.bloom({ size: 44, fill: "#c9a56b" }));

  /* Grip sole illustration */
  fill('[data-art="grip-sole"]', Art.sole({ color: "ivory", label: "Silicone bloom grip sole" }));

  /* Featured products */
  var featured = Catalog.products.filter(function (p) {
    return p.featured;
  }).slice(0, 4);
  fill("[data-featured-grid]", featured.map(S.cardHtml).join(""));

  /* Sets */
  var bundles = Catalog.products.filter(function (p) {
    return p.category === "bundles" || p.category === "accessories";
  }).slice(0, 4);
  fill("[data-bundle-grid]", bundles.map(S.cardHtml).join(""));

  /* Colourway wall */
  var order = ["ivory", "oat", "blush", "sage", "wine", "noir"];
  fill(
    "[data-colorway-grid]",
    order
      .map(function (key) {
        var c = Art.colorway(key);
        return (
          '<figure class="applied">' +
          Art.embroidery({ color: key, label: c.name + " embroidery detail" }) +
          "<figcaption>" + c.name + "</figcaption></figure>"
        );
      })
      .join("")
  );

  /* Newsletter in the band */
  var form = document.querySelector("[data-hero-subscribe]");
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var input = form.querySelector("input");
      if (!input.value || input.value.indexOf("@") === -1) {
        S.toast("Please enter a valid email address.");
        return;
      }
      input.value = "";
      S.toast("Welcome to Solina — your code is FIRSTBLOOM.");
    });
  }
})();
