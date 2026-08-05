/* ==========================================================================
   SOLINA — brand artwork
   Every image on the site is generated as vector art from the identity system,
   so the bloom stays crisp at every scale (see the "at every scale" study on
   the About page). No raster assets, no external image hosts.
   ========================================================================== */

(function (global) {
  "use strict";

  /* The five-petal bloom: one heart-shaped petal with its tip at the origin,
     repeated at 72° intervals around a raised centre. */
  var PETAL =
    "M0 0C-7-14-31-20-31-36c0-12 13-18 23-10 3 3 5 5 8 7 3-2 5-4 8-7 10-8 23-2 23 10 0 16-24 22-31 36z";

  /* A hairline seam so the five petals stay legible in a single flat colour —
     the printed equivalent of the deboss on the leather mark. CSS can override
     it (see .emboss), and callers' attributes win over these defaults. */
  var SEAM = 'stroke="#2a1219" stroke-opacity=".11" stroke-width="1.6"';

  function bloomPaths(attrs) {
    var out = "";
    for (var i = 0; i < 5; i++) {
      out +=
        '<path class="petal" d="' +
        PETAL +
        '" transform="rotate(' +
        i * 72 +
        ')" ' +
        SEAM + " " +
        (attrs || "") +
        "/>";
    }
    out += '<circle class="core" r="15" ' + SEAM + " " + (attrs || "") + "/>";
    return out;
  }

  /* Solid variant — the wedges between petals close up, which is how the mark
     reads once it's embroidered or moulded at small sizes. */
  function bloomSolid(attrs) {
    return '<circle r="24" ' + (attrs || "") + "/>" + bloomPaths(attrs);
  }

  /**
   * A standalone bloom mark.
   * @param {Object} o  {size, fill, cls, emboss}
   */
  function bloom(o) {
    o = o || {};
    var size = o.size || 120;
    var fill = o.fill ? 'fill="' + o.fill + '"' : "";
    return (
      '<svg class="' +
      (o.cls || "") +
      '" width="' +
      size +
      '" height="' +
      size +
      '" viewBox="-64 -64 128 128" role="img" aria-hidden="true" focusable="false">' +
      "<g>" +
      bloomPaths(fill) +
      "</g></svg>"
    );
  }

  /* Colourways --------------------------------------------------------- */

  var COLORWAYS = {
    ivory: { name: "Ivory Bloom", body: "#efe6d6", shade: "#ddd0b8", accent: "#d9c9ad", motif: "#c9a56b", ink: "#a8917a" },
    wine: { name: "Deep Wine", body: "#6b1029", shade: "#54081e", accent: "#4e0b1c", motif: "#e3c892", ink: "#f6f1e7" },
    blush: { name: "Blush Petal", body: "#e8cdc7", shade: "#d6b1aa", accent: "#d3aaa4", motif: "#a8842f", ink: "#b08d86" },
    sage: { name: "Studio Sage", body: "#cfd6c4", shade: "#b7c0a8", accent: "#b6bda6", motif: "#8a7d3f", ink: "#93a084" },
    noir: { name: "Midnight", body: "#2f2429", shade: "#1f171b", accent: "#1e1519", motif: "#c9a56b", ink: "#c9a56b" },
    oat: { name: "Warm Oat", body: "#ded2bd", shade: "#c8b99f", accent: "#c3b295", motif: "#a8842f", ink: "#9c8a6d" }
  };

  function cw(key) {
    return COLORWAYS[key] || COLORWAYS.ivory;
  }

  /* Sock silhouettes ---------------------------------------------------- */

  var TOPS = { crew: 62, ankle: 186, low: 252, toeless: 186 };

  /* Side profile, toe pointing left. The leg is a soft tube; the foot is a
     long rounded wedge with a heel bulge behind it. */
  function sockPath(style) {
    var t = TOPS[style] != null ? TOPS[style] : TOPS.crew;
    if (style === "toeless") {
      /* the toe is cut away — the classic barre silhouette */
      return (
        "M152 " + t + "L266 " + t +
        "C268 250 269 300 269 344" +
        "C272 374 279 400 275 424" +
        "C271 444 249 454 223 454" +
        "L150 454" +
        "C131 454 121 443 121 428" +
        "L121 386" +
        "C121 371 131 360 150 359" +
        "C152 356 152 348 152 340Z"
      );
    }
    return (
      "M152 " + t + "L266 " + t +
      "C268 250 269 300 269 344" +
      "C272 374 279 400 275 424" +
      "C271 444 249 454 223 454" +
      "L120 454" +
      "C86 454 60 437 57 415" +
      "C54 393 73 371 109 365" +
      "L143 359" +
      "C152 357 152 349 152 340Z"
    );
  }

  function ribs(style, color) {
    var t = TOPS[style] != null ? TOPS[style] : TOPS.crew;
    var out = "";
    for (var x = 158; x < 268; x += 10) {
      out +=
        '<path d="M' + x + " " + (t - 2) + "V352\" stroke=\"" +
        color + '" stroke-width="2" fill="none" opacity=".3" stroke-linecap="round"/>';
    }
    return out;
  }

  function cuffBand(style, c) {
    var t = TOPS[style] != null ? TOPS[style] : TOPS.crew;
    var h = style === "low" ? 24 : 42;
    return (
      '<rect x="140" y="' + (t - 2) + '" width="140" height="' + h + '" fill="' + c.accent + '"/>' +
      '<rect x="140" y="' + (t + h - 5) + '" width="140" height="3" fill="' + c.shade + '" opacity=".55"/>'
    );
  }

  /**
   * Side-profile product shot.
   * @param {Object} o {style, color, label}
   */
  function sock(o) {
    o = o || {};
    var style = o.style || "crew";
    var c = cw(o.color);
    var t = TOPS[style] != null ? TOPS[style] : TOPS.crew;
    var id = "s" + Math.random().toString(36).slice(2, 8);
    var toeless = style === "toeless";
    var bloomY = t + (style === "low" ? 66 : 96);

    /* reinforced toe and heel panels — clipped to the silhouette, so they end
       in the clean vertical seams a real sock has */
    var panels =
      (toeless
        ? ""
        : '<rect x="30" y="340" width="94" height="150" fill="' + c.accent + '" opacity=".85"/>' +
          '<path d="M124 352V470" stroke="' + c.shade + '" stroke-width="2" opacity=".35"/>') +
      '<rect x="234" y="340" width="80" height="150" fill="' + c.accent + '" opacity=".85"/>' +
      '<path d="M234 352V470" stroke="' + c.shade + '" stroke-width="2" opacity=".35"/>';

    /* the open heel on the toeless style is a real hole, not a painted one */
    var mask = toeless
      ? '<mask id="' + id + 'm"><rect width="400" height="500" fill="#fff"/>' +
        '<ellipse cx="238" cy="406" rx="23" ry="26" fill="#000"/></mask>'
      : "";
    var maskAttr = toeless ? ' mask="url(#' + id + 'm)"' : "";

    return (
      '<svg viewBox="0 0 400 500" role="img" aria-label="' +
      (o.label || "Solina grip sock") +
      '" preserveAspectRatio="xMidYMid meet">' +
      "<defs>" +
      '<clipPath id="' + id + '"><path d="' + sockPath(style) + '"/></clipPath>' +
      '<linearGradient id="' + id + 'g" x1="0" y1="0" x2="1" y2="0">' +
      '<stop offset="0" stop-color="#000" stop-opacity=".12"/>' +
      '<stop offset=".3" stop-color="#000" stop-opacity="0"/>' +
      '<stop offset=".8" stop-color="#000" stop-opacity="0"/>' +
      '<stop offset="1" stop-color="#000" stop-opacity=".14"/>' +
      "</linearGradient>" +
      mask +
      "</defs>" +
      '<ellipse cx="176" cy="472" rx="132" ry="12" fill="#2a1219" opacity=".07"/>' +
      "<g" + maskAttr + ">" +
      '<path d="' + sockPath(style) + '" fill="' + c.body + '"/>' +
      '<g clip-path="url(#' + id + ')">' +
      panels +
      cuffBand(style, c) +
      ribs(style, c.shade) +
      '<rect x="0" y="0" width="400" height="500" fill="url(#' + id + 'g)"/>' +
      "</g>" +
      '<path d="' + sockPath(style) + '" fill="none" stroke="' + c.shade + '" stroke-width="2" opacity=".5"/>' +
      (toeless
        ? '<ellipse cx="238" cy="406" rx="23" ry="26" fill="none" stroke="' + c.shade +
          '" stroke-width="2" opacity=".5"/>' +
          '<path d="M124 388v38" stroke="' + c.accent + '" stroke-width="6" opacity=".9"/>'
        : "") +
      "</g>" +
      /* embroidered bloom at the cuff, wordmark along the foot */
      '<g transform="translate(209 ' + bloomY + ') scale(.34)">' +
      bloomSolid('fill="' + c.motif + '"') + "</g>" +
      '<text x="' + (toeless ? 152 : 142) + '" y="428" font-family="Cormorant Garamond, Georgia, serif" ' +
      'font-size="19" letter-spacing="1.2" fill="' + c.motif + '" opacity=".8">Solina</text>' +
      "</svg>"
    );
  }

  /** Sole view showing the silicone grip bloom pattern. */
  function sole(o) {
    o = o || {};
    var c = cw(o.color);
    var grip = o.grip || c.motif;
    var dots = "";
    var rows = [
      { y: 120, xs: [166, 200, 234] },
      { y: 168, xs: [150, 200, 250] },
      { y: 216, xs: [166, 234] },
      { y: 300, xs: [178, 222] },
      { y: 352, xs: [160, 200, 240] },
      { y: 404, xs: [178, 222] }
    ];
    rows.forEach(function (r) {
      r.xs.forEach(function (x) {
        dots +=
          '<g transform="translate(' + x + " " + r.y + ') scale(.22)">' +
          bloomSolid('fill="' + grip + '"') +
          "</g>";
      });
    });

    var solePath =
      "M200 38C258 38 298 90 298 150C298 212 268 250 262 300C256 350 270 380 270 410" +
      "C270 452 240 478 200 478C160 478 130 452 130 410C130 380 144 350 138 300" +
      "C132 250 102 212 102 150C102 90 142 38 200 38Z";

    return (
      '<svg viewBox="0 0 400 500" role="img" aria-label="' +
      (o.label || "Silicone grip sole") +
      '" preserveAspectRatio="xMidYMid meet">' +
      '<ellipse cx="200" cy="470" rx="112" ry="14" fill="#2a1219" opacity=".06"/>' +
      '<path d="' + solePath + '" fill="' + c.body + '" stroke="' + c.shade + '" stroke-width="2"/>' +
      '<path d="' + solePath + '" fill="none" stroke="' + c.shade + '" stroke-width="1" opacity=".5" transform="scale(.92) translate(17 20)"/>' +
      dots +
      '<text x="200" y="266" text-anchor="middle" font-family="Cormorant Garamond, Georgia, serif" font-size="22" letter-spacing="5" fill="' +
      grip + '" opacity=".8">SOLINA</text>' +
      "</svg>"
    );
  }

  /** Flat-lay pair, used for bundles and the studio pouch backdrop. */
  function pair(o) {
    o = o || {};
    var a = o.colors && o.colors[0] ? o.colors[0] : "ivory";
    var b = o.colors && o.colors[1] ? o.colors[1] : "wine";
    var c3 = o.colors && o.colors[2] ? o.colors[2] : null;
    var inner = "";
    var list = c3 ? [a, b, c3] : [a, b];
    list.forEach(function (key, i) {
      var n = list.length;
      var scale = n === 3 ? 0.54 : 0.62;
      var step = n === 3 ? 118 : 132;
      var x = 200 + (i - (n - 1) / 2) * step;
      inner +=
        '<g transform="translate(' + x + " " + (250 + Math.abs(i - (n - 1) / 2) * 14) +
        ") rotate(" + (i - (n - 1) / 2) * 6 +
        ') scale(' + scale + ') translate(-200 -250)">' +
        sock({ style: o.style || "crew", color: key }).replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "") +
        "</g>";
    });
    return (
      '<svg viewBox="0 0 400 500" role="img" aria-label="' +
      (o.label || "Solina sock set") +
      '" preserveAspectRatio="xMidYMid meet">' + inner + "</svg>"
    );
  }

  /** Zip pouch with the bloom zipper pull. */
  function pouch(o) {
    o = o || {};
    var c = cw(o.color || "ivory");
    var trim = cw("wine");
    return (
      '<svg viewBox="0 0 400 500" role="img" aria-label="' + (o.label || "Solina studio pouch") + '" preserveAspectRatio="xMidYMid meet">' +
      '<ellipse cx="200" cy="404" rx="140" ry="14" fill="#2a1219" opacity=".07"/>' +
      '<rect x="70" y="150" width="260" height="250" rx="16" fill="' + c.body + '" stroke="' + c.shade + '" stroke-width="2"/>' +
      '<rect x="70" y="150" width="260" height="34" rx="16" fill="' + trim.body + '"/>' +
      '<rect x="70" y="176" width="260" height="8" fill="' + trim.shade + '" opacity=".5"/>' +
      /* zip teeth */
      (function () {
        var t = "";
        for (var x = 84; x < 318; x += 9) {
          t += '<rect x="' + x + '" y="163" width="5" height="9" rx="1" fill="#c9a56b" opacity=".9"/>';
        }
        return t;
      })() +
      /* pull: gold ring + cream bloom charm */
      '<circle cx="300" cy="196" r="13" fill="none" stroke="#c9a56b" stroke-width="5"/>' +
      '<g transform="translate(300 236) scale(.42)">' + bloomPaths('fill="' + cw("ivory").body + '"') + "</g>" +
      /* face detail */
      '<g transform="translate(200 290) scale(.75)">' + bloomPaths('fill="' + c.motif + '" opacity=".55"') + "</g>" +
      '<text x="200" y="368" text-anchor="middle" font-family="Cormorant Garamond, serif" font-size="26" letter-spacing="7" fill="' +
      c.motif + '">SOLINA</text>' +
      "</svg>"
    );
  }

  /** Wine sticker with the embossed bloom. */
  function sticker(o) {
    o = o || {};
    var w = cw("wine");
    return (
      '<svg viewBox="0 0 400 400" role="img" aria-label="' + (o.label || "Solina bloom sticker") + '" preserveAspectRatio="xMidYMid meet">' +
      '<circle cx="200" cy="200" r="150" fill="' + w.body + '"/>' +
      '<circle cx="200" cy="200" r="140" fill="none" stroke="#c9a56b" stroke-width="1" opacity=".45"/>' +
      '<g transform="translate(200 178) scale(.95)">' + bloomPaths('fill="#f2ead9"') + "</g>" +
      '<text x="200" y="300" text-anchor="middle" font-family="Cormorant Garamond, serif" font-size="30" letter-spacing="8" fill="#e3c892">SOLINA</text>' +
      "</svg>"
    );
  }

  /** Cotton packaging sleeve. */
  function packaging(o) {
    o = o || {};
    var c = cw("ivory");
    return (
      '<svg viewBox="0 0 400 400" role="img" aria-label="' + (o.label || "Solina packaging") + '" preserveAspectRatio="xMidYMid meet">' +
      '<rect x="96" y="52" width="208" height="296" rx="4" fill="' + c.body + '" stroke="' + c.shade + '" stroke-width="2"/>' +
      '<path d="M96 92h208" stroke="' + c.shade + '" stroke-width="1" opacity=".7"/>' +
      '<g transform="translate(200 168) scale(.5)">' + bloomPaths('fill="#c9a56b"') + "</g>" +
      '<text x="200" y="238" text-anchor="middle" font-family="Cormorant Garamond, serif" font-size="30" letter-spacing="9" fill="#6b1029">SOLINA</text>' +
      '<text x="200" y="266" text-anchor="middle" font-family="Jost, sans-serif" font-size="9" letter-spacing="3" fill="#a8842f">BRIGHTEN YOUR DAY,</text>' +
      '<text x="200" y="282" text-anchor="middle" font-family="Jost, sans-serif" font-size="9" letter-spacing="3" fill="#a8842f">MOVE WITH CONFIDENCE.</text>' +
      "</svg>"
    );
  }

  /** Embroidery close-up (cuff detail). */
  function embroidery(o) {
    o = o || {};
    var c = cw((o.color) || "ivory");
    var lines = "";
    for (var x = 40; x < 360; x += 14) {
      lines += '<path d="M' + x + ' 40V360" stroke="' + c.shade + '" stroke-width="3" opacity=".35"/>';
    }
    return (
      '<svg viewBox="0 0 400 400" role="img" aria-label="' + (o.label || "Embroidered bloom detail") + '" preserveAspectRatio="xMidYMid meet">' +
      '<rect width="400" height="400" fill="' + c.body + '"/>' + lines +
      '<g transform="translate(200 180) scale(1.05)">' + bloomPaths('fill="' + c.motif + '"') + "</g>" +
      '<text x="200" y="300" text-anchor="middle" font-family="Cormorant Garamond, serif" font-size="34" letter-spacing="2" fill="' +
      c.motif + '" opacity=".8">Solina</text>' +
      "</svg>"
    );
  }

  /** Wine leather emboss — the hero seal from the brand board. */
  function seal(o) {
    o = o || {};
    var size = o.size || 420;
    return (
      '<svg class="emboss" width="' + size + '" height="' + size +
      '" viewBox="-70 -70 140 140" role="img" aria-label="Solina bloom, embossed">' +
      bloomPaths("") +
      "</svg>"
    );
  }

  global.SolinaArt = {
    bloom: bloom,
    bloomPaths: bloomPaths,
    seal: seal,
    sock: sock,
    sole: sole,
    pair: pair,
    pouch: pouch,
    sticker: sticker,
    packaging: packaging,
    embroidery: embroidery,
    colorways: COLORWAYS,
    colorway: cw,
    PETAL: PETAL
  };
})(window);
