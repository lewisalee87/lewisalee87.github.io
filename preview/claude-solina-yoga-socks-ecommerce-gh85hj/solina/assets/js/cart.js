/* Cart page — line items, quantities and discount codes. */
(function () {
  "use strict";

  var Art = window.SolinaArt;
  var Catalog = window.SolinaCatalog;
  var S = window.Solina;
  var Cart = S.Cart;

  var layout = document.querySelector("[data-cart-layout]");
  var emptyState = document.querySelector("[data-cart-empty]");
  var linesHost = document.querySelector("[data-cart-lines]");
  var totalsHost = document.querySelector("[data-totals]");
  var codeInput = document.querySelector("[data-code-input]");
  var codeMsg = document.querySelector("[data-code-msg]");

  document.querySelector("[data-empty-mark]").innerHTML = Art.bloom({ size: 46, fill: "#e6dbc7" });

  function lineHtml(line) {
    var product = Catalog.byId(line.id);
    return (
      '<div class="line">' +
      '<a class="line__media" href="product.html?id=' + line.id + "&color=" + line.colorKey + '">' +
      S.artFor(product, line.colorKey, "main") + "</a>" +
      "<div>" +
      '<a class="line__name" href="product.html?id=' + line.id + "&color=" + line.colorKey + '">' +
      S.escapeHtml(line.title) + "</a>" +
      '<p class="line__variant">' + S.escapeHtml(line.colorName) +
      (line.size && line.size !== "OS" ? " · Size " + S.escapeHtml(line.sizeLabel) : "") +
      " · " + S.money(line.price) + " each</p>" +
      '<div class="line__controls">' +
      '<div class="qty qty--sm">' +
      '<button type="button" data-action="dec" data-key="' + line.key + '" aria-label="Decrease quantity">–</button>' +
      "<span>" + line.qty + "</span>" +
      '<button type="button" data-action="inc" data-key="' + line.key + '" aria-label="Increase quantity">+</button>' +
      "</div>" +
      '<button class="line__remove" type="button" data-action="remove" data-key="' + line.key + '">Remove</button>' +
      "</div></div>" +
      '<div class="line__price">' + S.money(line.price * line.qty) + "</div>" +
      "</div>"
    );
  }

  function totalsHtml() {
    var sub = Cart.subtotal();
    var discount = Cart.discount();
    var freeShip = sub - discount >= S.FREE_SHIPPING_THRESHOLD;

    return (
      '<div class="totals__row"><span>Subtotal</span><span>' + S.money(sub) + "</span></div>" +
      (discount > 0
        ? '<div class="totals__row totals__row--discount"><span>Discount (' +
          S.escapeHtml(Cart.code) + ') <button class="line__remove" type="button" data-clear-code style="margin-left:.4rem">clear</button></span><span>−' +
          S.money(discount) + "</span></div>"
        : "") +
      '<div class="totals__row"><span>Delivery</span><span>' +
      (freeShip ? "Free" : "From " + S.money(3.95)) + "</span></div>" +
      '<div class="totals__row totals__row--sum"><span>Estimated total</span><strong>' +
      S.money(sub - discount + (freeShip ? 0 : 3.95)) + "</strong></div>"
    );
  }

  function render() {
    var hasItems = Cart.lines.length > 0;
    layout.hidden = !hasItems;
    emptyState.hidden = hasItems;
    if (!hasItems) return;

    linesHost.innerHTML = Cart.lines.map(lineHtml).join("");
    totalsHost.innerHTML = totalsHtml();

    var clear = totalsHost.querySelector("[data-clear-code]");
    if (clear) {
      clear.addEventListener("click", function () {
        Cart.clearCode();
        codeMsg.textContent = "";
        codeMsg.className = "promo__msg";
      });
    }
  }

  linesHost.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-action]");
    if (!btn) return;
    var key = btn.getAttribute("data-key");
    var action = btn.getAttribute("data-action");
    var line = Cart.lines.filter(function (l) { return l.key === key; })[0];
    if (!line) return;
    if (action === "inc") Cart.setQty(key, line.qty + 1);
    if (action === "dec") Cart.setQty(key, line.qty - 1);
    if (action === "remove") {
      Cart.remove(key);
      S.toast(line.title + " removed.");
    }
  });

  document.querySelector("[data-code-apply]").addEventListener("click", applyCode);
  codeInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      applyCode();
    }
  });

  function applyCode() {
    var result = Cart.applyCode(codeInput.value);
    codeMsg.textContent = result.message;
    codeMsg.className = "promo__msg " + (result.ok ? "is-ok" : "is-bad");
    if (result.ok) codeInput.value = "";
  }

  if (Cart.code) {
    codeMsg.textContent = S.CODES[Cart.code].label + " applied.";
    codeMsg.className = "promo__msg is-ok";
  }

  window.onSolinaCart = render;
  render();
})();
