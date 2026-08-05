/* About — the identity study: applications, scale, materials. */
(function () {
  "use strict";

  var Art = window.SolinaArt;

  function fill(sel, html) {
    var node = document.querySelector(sel);
    if (node) node.innerHTML = html;
  }

  fill('[data-art="seal-sm"]', Art.seal({ size: 200 }));
  fill('[data-art="bloom-big"]', Art.bloom({ size: 260, fill: "#e6dbc7" }));
  fill('[data-art="bloom-gold-sm"]', Art.bloom({ size: 40, fill: "#c9a56b" }));
  fill('[data-art="sole"]', Art.sole({ color: "ivory", label: "Silicone bloom grip sole" }));

  /* How the mark appears across the brand — mirrors the identity board */
  var applications = [
    { label: "Embroidery", svg: Art.embroidery({ color: "ivory", label: "Embroidered bloom" }) },
    { label: "Silicone grip", svg: Art.sole({ color: "ivory", label: "Silicone grip bloom" }) },
    { label: "Zipper pull", svg: Art.pouch({ color: "ivory", label: "Bloom zipper pull" }) },
    { label: "Packaging", svg: Art.packaging({ label: "Cotton sleeve packaging" }) },
    { label: "Sticker", svg: Art.sticker({ label: "Bloom sticker" }) }
  ];

  fill(
    "[data-applied]",
    applications
      .map(function (a) {
        return '<figure class="applied">' + a.svg + "<figcaption>" + a.label + "</figcaption></figure>";
      })
      .join("")
  );

  /* The bloom at every scale */
  var scales = [
    { px: 86, cm: "≈ 2.5 cm" },
    { px: 68, cm: "≈ 2 cm" },
    { px: 52, cm: "≈ 1.5 cm" },
    { px: 36, cm: "≈ 1 cm" },
    { px: 24, cm: "≈ 0.7 cm" }
  ];

  fill(
    "[data-scale]",
    scales
      .map(function (s) {
        return (
          "<figure>" + Art.bloom({ size: s.px, fill: "#e6dbc7" }) +
          "<figcaption>" + s.cm + "</figcaption></figure>"
        );
      })
      .join("")
  );
})();
