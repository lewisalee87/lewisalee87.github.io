/* Product detail — variants, gallery, add to cart. */
(function () {
  "use strict";

  var Art = window.SolinaArt;
  var Catalog = window.SolinaCatalog;
  var S = window.Solina;

  var host = document.querySelector("[data-pdp]");
  var params = new URLSearchParams(location.search);
  var product = Catalog.byId(params.get("id")) || Catalog.products[0];

  var state = {
    color: params.get("color") && product.colors.indexOf(params.get("color")) !== -1
      ? params.get("color")
      : product.colors[0],
    size: null,
    qty: 1,
    view: 0
  };

  /* first size that is actually in stock */
  function firstAvailableSize() {
    for (var i = 0; i < product.sizes.length; i++) {
      if (!Catalog.isSoldOut(product, state.color, product.sizes[i].code)) return product.sizes[i].code;
    }
    return null;
  }
  state.size = firstAvailableSize();

  document.title = product.title + " — Solina";
  document.querySelector("[data-crumb]").textContent = product.title;

  function sizeGuideRows() {
    return Catalog.sizes
      .map(function (s) {
        return "<tr><td>" + s.label + "</td><td>" + s.note + "</td></tr>";
      })
      .join("");
  }

  function render() {
    var gallery = S.views(product, state.color);
    if (state.view >= gallery.length) state.view = 0;
    var colorway = Art.colorway(state.color);
    var soldOut = state.size === null;

    var price = product.compareAt
      ? "<del>" + S.money(product.compareAt) + "</del>" + S.money(product.price)
      : S.money(product.price);

    var colorButtons = product.colors
      .map(function (key) {
        var c = Art.colorway(key);
        return (
          '<button class="color-btn' + (key === state.color ? " is-active" : "") +
          '" type="button" data-color="' + key + '" title="' + c.name +
          '" aria-label="' + c.name + '" aria-pressed="' + (key === state.color) + '">' +
          '<span style="background:' + c.body + ';box-shadow:inset 0 0 0 1px rgba(42,18,25,.16)"></span></button>'
        );
      })
      .join("");

    var sizeButtons = product.sizes
      .map(function (s) {
        var oos = Catalog.isSoldOut(product, state.color, s.code);
        return (
          '<button class="size-btn' + (s.code === state.size ? " is-active" : "") +
          (oos ? " is-oos" : "") + '" type="button" data-size="' + s.code + '"' +
          (oos ? " disabled aria-disabled=\"true\"" : "") + ">" + s.label + "</button>"
        );
      })
      .join("");

    var sizeNote = (product.sizes.filter(function (s) { return s.code === state.size; })[0] || {}).note || "";

    host.innerHTML =
      '<div class="pdp__gallery">' +
      '<div class="pdp__stage" data-stage>' + gallery[state.view].svg + "</div>" +
      '<div class="pdp__thumbs">' +
      gallery
        .map(function (v, i) {
          return (
            '<button class="pdp__thumb' + (i === state.view ? " is-active" : "") +
            '" type="button" data-view="' + i + '" aria-label="' + v.label + '">' + v.svg + "</button>"
          );
        })
        .join("") +
      "</div></div>" +

      "<div>" +
      '<p class="eyebrow">' + S.escapeHtml(product.subtitle) + "</p>" +
      "<h1 style=\"font-size:clamp(2rem,3.6vw,3rem)\">" + S.escapeHtml(product.title) + "</h1>" +
      '<p class="pdp__price" style="margin:.8rem 0 1.2rem">' + price + "</p>" +
      "<p>" + S.escapeHtml(product.blurb) + "</p>" +

      (product.colors.length > 1
        ? '<div class="opt"><div class="opt__head">' +
          '<span class="opt__label">Colour</span>' +
          '<span class="opt__value">' + colorway.name + "</span></div>" +
          '<div class="opt__list" data-colors>' + colorButtons + "</div></div>"
        : "") +

      (product.sizes.length > 1
        ? '<div class="opt"><div class="opt__head">' +
          '<span class="opt__label">Size</span>' +
          '<span class="opt__value">' + (sizeNote || "Select a size") + "</span></div>" +
          '<div class="opt__list" data-sizes>' + sizeButtons + "</div></div>"
        : "") +

      '<div class="pdp__buy">' +
      '<div class="qty">' +
      '<button type="button" data-qty="-1" aria-label="Decrease quantity">–</button>' +
      "<span data-qty-value>" + state.qty + "</span>" +
      '<button type="button" data-qty="1" aria-label="Increase quantity">+</button>' +
      "</div>" +
      '<button class="btn" type="button" data-add' + (soldOut ? " disabled" : "") + ">" +
      (soldOut ? "Sold out" : "Add to cart") + "</button>" +
      "</div>" +
      '<button class="btn btn--ghost btn--block" type="button" data-buy style="margin-top:.7rem"' +
      (soldOut ? " disabled" : "") + ">Buy it now</button>" +

      '<ul class="assurances">' +
      product.points
        .map(function (p) {
          return "<li>" + S.escapeHtml(p) + "</li>";
        })
        .join("") +
      "</ul>" +

      '<div class="accordion">' +
      '<div class="accordion__item is-open"><button class="accordion__btn" type="button" aria-expanded="true">Specification</button>' +
      '<div class="accordion__panel"><table><tbody>' +
      product.specs
        .map(function (row) {
          return "<tr><th>" + S.escapeHtml(row[0]) + "</th><td>" + S.escapeHtml(row[1]) + "</td></tr>";
        })
        .join("") +
      "</tbody></table></div></div>" +
      '<div class="accordion__item"><button class="accordion__btn" type="button" aria-expanded="false">Size guide</button>' +
      '<div class="accordion__panel"><table><thead><tr><th>Size</th><th>UK shoe</th></tr></thead><tbody>' +
      sizeGuideRows() +
      "</tbody></table><p style=\"margin-top:.8rem\">Between sizes? Take the larger — the ribbed cuff holds either way.</p></div></div>" +
      '<div class="accordion__item"><button class="accordion__btn" type="button" aria-expanded="false">Care</button>' +
      '<div class="accordion__panel"><p>' + Catalog.CARE + "</p></div></div>" +
      '<div class="accordion__item"><button class="accordion__btn" type="button" aria-expanded="false">Delivery &amp; returns</button>' +
      '<div class="accordion__panel"><p>' + Catalog.SHIPPING + "</p></div></div>" +
      "</div></div>";

    S.initAccordions(host);
    bind();
  }

  function bind() {
    host.querySelectorAll("[data-color]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.color = btn.getAttribute("data-color");
        if (Catalog.isSoldOut(product, state.color, state.size)) state.size = firstAvailableSize();
        var q = new URLSearchParams(location.search);
        q.set("id", product.id);
        q.set("color", state.color);
        history.replaceState(null, "", "?" + q.toString());
        render();
      });
    });

    host.querySelectorAll("[data-size]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (btn.disabled) return;
        state.size = btn.getAttribute("data-size");
        render();
      });
    });

    host.querySelectorAll("[data-view]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.view = parseInt(btn.getAttribute("data-view"), 10);
        render();
      });
    });

    host.querySelectorAll("[data-qty]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var next = state.qty + parseInt(btn.getAttribute("data-qty"), 10);
        state.qty = Math.max(1, Math.min(20, next));
        host.querySelector("[data-qty-value]").textContent = state.qty;
      });
    });

    var addBtn = host.querySelector("[data-add]");
    if (addBtn) addBtn.addEventListener("click", function () { addToCart(false); });

    var buyBtn = host.querySelector("[data-buy]");
    if (buyBtn) buyBtn.addEventListener("click", function () { addToCart(true); });
  }

  function addToCart(goToCheckout) {
    if (!state.size) {
      S.toast("That combination is sold out.");
      return;
    }
    var sizeMeta = product.sizes.filter(function (s) { return s.code === state.size; })[0];
    var colorway = Art.colorway(state.color);

    S.Cart.add({
      id: product.id,
      title: product.title,
      subtitle: product.subtitle,
      colorKey: state.color,
      colorName: colorway.name,
      size: state.size,
      sizeLabel: sizeMeta ? sizeMeta.label : "One size",
      price: product.price,
      qty: state.qty
    });

    if (goToCheckout) {
      location.href = "checkout.html";
      return;
    }
    S.toast(product.title + " added to your cart.");
    S.Drawer.open();
  }

  render();

  /* Related products */
  var related = Catalog.products
    .filter(function (p) {
      return p.id !== product.id;
    })
    .sort(function (a, b) {
      var aScore = a.category === product.category ? 0 : 1;
      var bScore = b.category === product.category ? 0 : 1;
      return aScore - bScore;
    })
    .slice(0, 4);

  document.querySelector("[data-related]").innerHTML = related.map(S.cardHtml).join("");
})();
