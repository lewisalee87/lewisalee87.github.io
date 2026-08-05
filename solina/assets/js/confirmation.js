/* Order confirmation — reads the order written at checkout. */
(function () {
  "use strict";

  var Art = window.SolinaArt;
  var Catalog = window.SolinaCatalog;
  var S = window.Solina;

  var host = document.querySelector("[data-confirm]");
  var order = S.read(S.ORDER_KEY, null);

  if (!order) {
    host.innerHTML =
      Art.bloom({ size: 64, fill: "#e6dbc7" }) +
      '<h1 style="font-size:2.2rem;margin-top:1.4rem">No recent order</h1>' +
      '<p class="lede center">We couldn\'t find an order to show. If you\'ve just checked out on another ' +
      "device, the confirmation is in your inbox.</p>" +
      '<p style="margin-top:1.6rem"><a class="btn" href="shop.html">Back to the shop</a></p>';
    return;
  }

  var eta = new Date(order.placedAt);
  eta.setDate(eta.getDate() + (order.shippingMethod === "Express delivery" ? 2 : 5));
  var etaLabel = eta.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });

  var lines = order.lines
    .map(function (line) {
      var product = Catalog.byId(line.id);
      return (
        '<div class="summary-line">' +
        '<div class="summary-line__media">' + S.artFor(product, line.colorKey, "main") +
        '<span class="summary-line__qty">' + line.qty + "</span></div>" +
        "<div><div style=\"font-size:.9rem\">" + S.escapeHtml(line.title) + "</div>" +
        '<div style="font-size:.7rem;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-soft)">' +
        S.escapeHtml(line.colorName) +
        (line.size && line.size !== "OS" ? " · " + S.escapeHtml(line.sizeLabel) : "") + "</div></div>" +
        '<div style="font-size:.9rem">' + S.money(line.price * line.qty) + "</div>" +
        "</div>"
      );
    })
    .join("");

  host.innerHTML =
    '<div class="confirm__seal">' + Art.bloom({ size: 92, fill: "#c9a56b" }) + "</div>" +
    '<p class="eyebrow">Order ' + S.escapeHtml(order.number) + "</p>" +
    "<h1>Thank you, " + S.escapeHtml(order.name.split(" ")[0]) + ".</h1>" +
    '<hr class="rule" style="margin-inline:auto">' +
    '<p class="lede center">Your blooms are on their way. We\'ve sent a confirmation to ' +
    "<strong>" + S.escapeHtml(order.email) + "</strong> and you'll get tracking as soon as the parcel leaves us.</p>" +

    '<div class="order-box">' +
    "<dl class=\"kv\">" +
    "<div><dt>Order number</dt><dd>" + S.escapeHtml(order.number) + "</dd></div>" +
    "<div><dt>Estimated delivery</dt><dd>" + etaLabel + "</dd></div>" +
    "<div><dt>Delivery method</dt><dd>" + S.escapeHtml(order.shippingMethod) + "</dd></div>" +
    "<div><dt>Payment</dt><dd>Card ending " + S.escapeHtml(order.cardLast4) + "</dd></div>" +
    "</dl>" +

    '<h2 class="panel__title" style="margin-top:2rem">Delivering to</h2>' +
    "<p style=\"font-size:.9rem;color:var(--ink-soft)\">" +
    S.escapeHtml(order.name) + "<br>" + order.address.map(S.escapeHtml).join("<br>") + "</p>" +

    (order.giftNote
      ? '<h2 class="panel__title" style="margin-top:2rem">Gift note</h2>' +
        '<p class="script-mark" style="font-size:1.2rem">“' + S.escapeHtml(order.giftNote) + "”</p>"
      : "") +

    '<h2 class="panel__title" style="margin-top:2rem">Your order</h2>' +
    lines +

    '<div class="totals" style="margin-top:1.2rem">' +
    '<div class="totals__row"><span>Subtotal</span><span>' + S.money(order.subtotal) + "</span></div>" +
    (order.discount > 0
      ? '<div class="totals__row totals__row--discount"><span>Discount (' + S.escapeHtml(order.code) +
        ")</span><span>−" + S.money(order.discount) + "</span></div>"
      : "") +
    '<div class="totals__row"><span>Delivery</span><span>' +
    (order.shippingCost === 0 ? "Free" : S.money(order.shippingCost)) + "</span></div>" +
    '<div class="totals__row totals__row--sum"><span>Total paid</span><strong>' +
    S.money(order.total) + "</strong></div>" +
    "</div></div>" +

    '<p style="margin-top:2.5rem;display:flex;gap:.8rem;justify-content:center;flex-wrap:wrap">' +
    '<a class="btn" href="shop.html">Continue shopping</a>' +
    '<a class="btn btn--ghost" href="about.html#care">How to care for them</a></p>' +

    '<p class="demo-note" style="margin-top:2.5rem;text-align:left">' +
    "<strong>Demonstration order.</strong> No payment was taken and nothing will be dispatched. " +
    "This confirmation is generated from the cart in your browser.</p>";
})();
