/* Checkout — delivery options, validation and order placement.
   The payment step is deliberately inert: nothing is sent anywhere. Swap
   placeOrder() for a Stripe / Shopify call to make this real. */
(function () {
  "use strict";

  var Art = window.SolinaArt;
  var Catalog = window.SolinaCatalog;
  var S = window.Solina;
  var Cart = S.Cart;

  var root = document.querySelector("[data-checkout]");
  var emptyState = document.querySelector("[data-checkout-empty]");
  var form = document.querySelector("[data-checkout-form]");
  var summaryLines = document.querySelector("[data-summary-lines]");
  var summaryTotals = document.querySelector("[data-summary-totals]");
  var shippingHost = document.querySelector("[data-shipping-options]");

  document.querySelector("[data-empty-mark]").innerHTML = Art.bloom({ size: 46, fill: "#e6dbc7" });

  var state = { shipping: "standard" };

  if (!Cart.lines.length) {
    emptyState.hidden = false;
    return;
  }
  root.hidden = false;

  /* ---------- summary ---------- */

  function renderShipping() {
    shippingHost.innerHTML = S.SHIPPING_METHODS.map(function (m) {
      var price = m.id === "standard" && Cart.subtotal() - Cart.discount() >= S.FREE_SHIPPING_THRESHOLD
        ? 0
        : m.price;
      return (
        '<label class="radio-card' + (m.id === state.shipping ? " is-active" : "") + '">' +
        '<input type="radio" name="shipping" value="' + m.id + '"' +
        (m.id === state.shipping ? " checked" : "") + ">" +
        '<span class="radio-card__main">' +
        '<span class="radio-card__name">' + m.name + "</span><br>" +
        '<span class="radio-card__desc">' + m.desc + "</span></span>" +
        '<span class="radio-card__price">' + (price === 0 ? "Free" : S.money(price)) + "</span>" +
        "</label>"
      );
    }).join("");

    shippingHost.querySelectorAll('input[name="shipping"]').forEach(function (input) {
      input.addEventListener("change", function () {
        state.shipping = input.value;
        renderShipping();
        renderSummary();
      });
    });
  }

  function renderSummary() {
    summaryLines.innerHTML = Cart.lines
      .map(function (line) {
        var product = Catalog.byId(line.id);
        return (
          '<div class="summary-line">' +
          '<div class="summary-line__media">' + S.artFor(product, line.colorKey, "main") +
          '<span class="summary-line__qty">' + line.qty + "</span></div>" +
          "<div><div style=\"font-size:.86rem\">" + S.escapeHtml(line.title) + "</div>" +
          '<div style="font-size:.7rem;letter-spacing:.12em;text-transform:uppercase;color:var(--ink-soft)">' +
          S.escapeHtml(line.colorName) +
          (line.size && line.size !== "OS" ? " · " + S.escapeHtml(line.sizeLabel) : "") + "</div></div>" +
          '<div style="font-size:.86rem">' + S.money(line.price * line.qty) + "</div>" +
          "</div>"
        );
      })
      .join("");

    var sub = Cart.subtotal();
    var discount = Cart.discount();
    var ship = Cart.shippingFor(state.shipping);
    var total = sub - discount + ship;

    summaryTotals.innerHTML =
      '<div class="totals__row"><span>Subtotal</span><span>' + S.money(sub) + "</span></div>" +
      (discount > 0
        ? '<div class="totals__row totals__row--discount"><span>Discount (' + S.escapeHtml(Cart.code) +
          ")</span><span>−" + S.money(discount) + "</span></div>"
        : "") +
      '<div class="totals__row"><span>Delivery</span><span>' +
      (ship === 0 ? "Free" : S.money(ship)) + "</span></div>" +
      '<div class="totals__row totals__row--sum"><span>Total</span><strong>' + S.money(total) + "</strong></div>";

    document.querySelector("[data-submit-total]").textContent = S.money(total);
  }

  /* ---------- validation ---------- */

  var POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i;
  var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function setError(input, hasError) {
    var field = input.closest(".field");
    if (field) field.classList.toggle("has-error", hasError);
    input.classList.toggle("is-invalid", hasError);
    return !hasError;
  }

  function digits(value) {
    return String(value).replace(/\D/g, "");
  }

  function validators() {
    return {
      email: function (v) { return EMAIL.test(v.trim()); },
      phone: function (v) { return !v.trim() || digits(v).length >= 7; },
      firstName: function (v) { return v.trim().length > 0; },
      lastName: function (v) { return v.trim().length > 0; },
      address1: function (v) { return v.trim().length > 2; },
      city: function (v) { return v.trim().length > 1; },
      postcode: function (v) {
        var country = form.country.value;
        return country === "United Kingdom" ? POSTCODE.test(v.trim()) : v.trim().length > 2;
      },
      cardName: function (v) { return v.trim().length > 1; },
      cardNumber: function (v) { return digits(v).length === 16; },
      cardExpiry: function (v) {
        var m = /^(\d{2})\s*\/\s*(\d{2})$/.exec(v.trim());
        if (!m) return false;
        var month = parseInt(m[1], 10);
        var year = 2000 + parseInt(m[2], 10);
        if (month < 1 || month > 12) return false;
        var expiry = new Date(year, month, 1);
        return expiry > new Date();
      },
      cardCvc: function (v) { return /^\d{3,4}$/.test(v.trim()); }
    };
  }

  function validate(showAll) {
    var rules = validators();
    var ok = true;
    var firstBad = null;
    Object.keys(rules).forEach(function (name) {
      var input = form.elements[name];
      if (!input) return;
      var valid = rules[name](input.value);
      if (showAll || input.dataset.touched) setError(input, !valid);
      if (!valid) {
        ok = false;
        if (!firstBad) firstBad = input;
      }
    });
    return { ok: ok, firstBad: firstBad };
  }

  Object.keys(validators()).forEach(function (name) {
    var input = form.elements[name];
    if (!input) return;
    input.addEventListener("blur", function () {
      input.dataset.touched = "1";
      validate(false);
    });
    input.addEventListener("input", function () {
      if (input.dataset.touched) validate(false);
    });
  });

  /* light formatting helpers */
  form.cardNumber.addEventListener("input", function (e) {
    var v = digits(e.target.value).slice(0, 16);
    e.target.value = v.replace(/(.{4})/g, "$1 ").trim();
  });

  form.cardExpiry.addEventListener("input", function (e) {
    var v = digits(e.target.value).slice(0, 4);
    e.target.value = v.length > 2 ? v.slice(0, 2) + "/" + v.slice(2) : v;
  });

  form.cardCvc.addEventListener("input", function (e) {
    e.target.value = digits(e.target.value).slice(0, 4);
  });

  form.postcode.addEventListener("blur", function (e) {
    e.target.value = e.target.value.toUpperCase();
  });

  form.country.addEventListener("change", function () {
    if (form.postcode.dataset.touched) validate(false);
  });

  /* ---------- place order ---------- */

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var result = validate(true);
    if (!result.ok) {
      S.toast("Please check the highlighted fields.");
      if (result.firstBad) {
        result.firstBad.focus();
        result.firstBad.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      return;
    }

    var button = form.querySelector("[data-place-order]");
    button.setAttribute("aria-disabled", "true");
    button.textContent = "Placing your order…";

    var method = S.SHIPPING_METHODS.filter(function (m) { return m.id === state.shipping; })[0];

    var order = {
      number: "SOL-" + new Date().getFullYear() + "-" + Math.floor(1000 + Math.random() * 9000),
      placedAt: new Date().toISOString(),
      email: form.email.value.trim(),
      name: form.firstName.value.trim() + " " + form.lastName.value.trim(),
      address: [
        form.address1.value.trim(),
        form.address2.value.trim(),
        form.city.value.trim(),
        form.postcode.value.trim().toUpperCase(),
        form.country.value
      ].filter(Boolean),
      shippingMethod: method.name,
      shippingCost: Cart.shippingFor(state.shipping),
      giftNote: form.giftNote.value.trim(),
      cardLast4: digits(form.cardNumber.value).slice(-4),
      code: Cart.code,
      discount: Cart.discount(),
      subtotal: Cart.subtotal(),
      total: Cart.total(state.shipping),
      lines: Cart.lines.map(function (l) {
        return {
          id: l.id, title: l.title, colorKey: l.colorKey, colorName: l.colorName,
          size: l.size, sizeLabel: l.sizeLabel, price: l.price, qty: l.qty
        };
      })
    };

    S.write(S.ORDER_KEY, order);

    /* stand-in for the payment round-trip */
    setTimeout(function () {
      Cart.clear();
      location.href = "order-confirmation.html";
    }, 900);
  });

  renderShipping();
  renderSummary();
})();
