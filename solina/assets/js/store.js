/* ==========================================================================
   SOLINA — storefront runtime
   Cart state (localStorage), the slide-out cart drawer, shared chrome and
   the small UI helpers every page leans on.
   ========================================================================== */

(function (global) {
  "use strict";

  var Art = global.SolinaArt;
  var Catalog = global.SolinaCatalog;

  var KEY = "solina.cart.v1";
  var CODE_KEY = "solina.discount.v1";
  var ORDER_KEY = "solina.lastOrder.v1";

  var FREE_SHIPPING_THRESHOLD = 50;
  var STANDARD_SHIPPING = 3.95;

  var SHIPPING_METHODS = [
    { id: "standard", name: "Standard delivery", desc: "3 – 5 working days, tracked", price: STANDARD_SHIPPING },
    { id: "express", name: "Express delivery", desc: "Next working day if ordered before 2pm", price: 6.95 },
    { id: "collect", name: "Studio collection", desc: "Collect from our Shoreditch studio", price: 0 }
  ];

  var CODES = {
    BLOOM10: { type: "percent", value: 10, label: "BLOOM10 — 10% off" },
    SUNRISE15: { type: "percent", value: 15, min: 75, label: "SUNRISE15 — 15% off orders over £75" },
    FIRSTBLOOM: { type: "fixed", value: 5, label: "FIRSTBLOOM — £5 off" }
  };

  /* ---------- utilities ---------- */

  var gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });

  function money(n) {
    return gbp.format(Math.max(0, Math.round(n * 100) / 100));
  }

  function el(html) {
    var t = document.createElement("template");
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* private mode — the cart simply won't persist */
    }
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  /* ---------- artwork lookup ---------- */

  function artFor(product, colorKey, view) {
    if (!product) return "";
    var a = product.art || { type: "sock", style: "crew" };
    if (view === "sole") {
      return Art.sole({ color: colorKey || product.colors[0], label: product.title + " — grip sole" });
    }
    switch (a.type) {
      case "pair":
        return Art.pair({ style: a.style, colors: a.colors, label: product.title });
      case "pouch":
        return Art.pouch({ color: colorKey || "ivory", label: product.title });
      case "sticker":
        return Art.sticker({ label: product.title });
      case "packaging":
        return Art.packaging({ label: product.title });
      default:
        return Art.sock({ style: a.style, color: colorKey || product.colors[0], label: product.title });
    }
  }

  function views(product, colorKey) {
    var list = [{ id: "main", svg: artFor(product, colorKey, "main"), label: "Front" }];
    if (product.category === "grip-socks" || product.category === "bundles") {
      list.push({ id: "sole", svg: artFor(product, colorKey, "sole"), label: "Grip sole" });
    }
    if (product.art.type === "sock" || product.art.type === "pair") {
      list.push({
        id: "detail",
        svg: Art.embroidery({ color: colorKey || product.colors[0], label: product.title + " — embroidery" }),
        label: "Detail"
      });
    }
    if (product.art.type === "pouch" || product.art.type === "packaging" || product.art.type === "sticker") {
      list.push({ id: "detail", svg: Art.packaging({ label: "Solina packaging" }), label: "Packaging" });
    }
    return list;
  }

  /* ---------- cart ---------- */

  var Cart = {
    lines: read(KEY, []),
    code: read(CODE_KEY, null),

    save: function () {
      write(KEY, this.lines);
      write(CODE_KEY, this.code);
      this.emit();
    },

    emit: function () {
      global.dispatchEvent(new CustomEvent("solina:cart", { detail: { lines: this.lines } }));
    },

    keyFor: function (id, color, size) {
      return [id, color, size].join("|");
    },

    add: function (item) {
      var key = this.keyFor(item.id, item.colorKey, item.size);
      var existing = null;
      for (var i = 0; i < this.lines.length; i++) {
        if (this.lines[i].key === key) existing = this.lines[i];
      }
      if (existing) {
        existing.qty = Math.min(20, existing.qty + (item.qty || 1));
      } else {
        this.lines.push({
          key: key,
          id: item.id,
          title: item.title,
          subtitle: item.subtitle || "",
          colorKey: item.colorKey,
          colorName: item.colorName,
          size: item.size,
          sizeLabel: item.sizeLabel,
          price: item.price,
          qty: Math.min(20, item.qty || 1)
        });
      }
      this.save();
      return key;
    },

    setQty: function (key, qty) {
      qty = Math.max(0, Math.min(20, qty));
      this.lines = this.lines.filter(function (l) {
        if (l.key !== key) return true;
        l.qty = qty;
        return qty > 0;
      });
      this.save();
    },

    remove: function (key) {
      this.lines = this.lines.filter(function (l) {
        return l.key !== key;
      });
      this.save();
    },

    clear: function () {
      this.lines = [];
      this.code = null;
      this.save();
    },

    count: function () {
      return this.lines.reduce(function (n, l) {
        return n + l.qty;
      }, 0);
    },

    subtotal: function () {
      return this.lines.reduce(function (n, l) {
        return n + l.price * l.qty;
      }, 0);
    },

    applyCode: function (raw) {
      var code = String(raw || "").trim().toUpperCase();
      if (!code) return { ok: false, message: "Enter a code to continue." };
      var rule = CODES[code];
      if (!rule) return { ok: false, message: "That code isn't recognised." };
      if (rule.min && this.subtotal() < rule.min) {
        return { ok: false, message: "Spend " + money(rule.min) + " or more to use this code." };
      }
      this.code = code;
      this.save();
      return { ok: true, message: rule.label + " applied." };
    },

    clearCode: function () {
      this.code = null;
      this.save();
    },

    discount: function () {
      var rule = this.code ? CODES[this.code] : null;
      if (!rule) return 0;
      var sub = this.subtotal();
      if (rule.min && sub < rule.min) return 0;
      return rule.type === "percent" ? (sub * rule.value) / 100 : Math.min(rule.value, sub);
    },

    shippingFor: function (methodId) {
      var method = SHIPPING_METHODS.filter(function (m) {
        return m.id === methodId;
      })[0] || SHIPPING_METHODS[0];
      if (method.id === "standard" && this.subtotal() - this.discount() >= FREE_SHIPPING_THRESHOLD) return 0;
      return method.price;
    },

    total: function (methodId) {
      return this.subtotal() - this.discount() + this.shippingFor(methodId);
    }
  };

  /* keep tabs in sync */
  global.addEventListener("storage", function (e) {
    if (e.key === KEY) {
      Cart.lines = read(KEY, []);
      Cart.emit();
    }
  });

  /* ---------- toasts ---------- */

  function toast(message) {
    var stack = document.querySelector(".toast-stack");
    if (!stack) {
      stack = el('<div class="toast-stack" aria-live="polite"></div>');
      document.body.appendChild(stack);
    }
    var node = el('<div class="toast">' + escapeHtml(message) + "</div>");
    stack.appendChild(node);
    setTimeout(function () {
      node.style.transition = "opacity .4s, transform .4s";
      node.style.opacity = "0";
      node.style.transform = "translateY(10px)";
      setTimeout(function () {
        node.remove();
      }, 420);
    }, 3200);
  }

  /* ---------- shared chrome ---------- */

  var NAV = [
    { href: "shop.html", label: "Shop" },
    { href: "shop.html?c=grip-socks", label: "Grip socks" },
    { href: "shop.html?c=bundles", label: "Sets" },
    { href: "about.html", label: "The bloom" }
  ];

  function markSvg(size) {
    return Art.bloom({ size: size || 26, cls: "brand__mark" });
  }

  function currentPage() {
    var path = location.pathname.split("/").pop();
    return path || "index.html";
  }

  function renderHeader() {
    var host = document.querySelector("[data-chrome=header]");
    if (!host) return;
    var page = currentPage();
    var navLinks = NAV.map(function (item) {
      var isCurrent = item.href.split("?")[0] === page && (page !== "shop.html" || item.href === "shop.html");
      return '<a href="' + item.href + '"' + (isCurrent ? ' aria-current="page"' : "") + ">" + item.label + "</a>";
    }).join("");

    host.innerHTML =
      '<div class="announce"><span>Free UK delivery over £50</span>' +
      '<span class="announce__more"> · 30-day returns · Brighten your day, move with confidence</span></div>' +
      '<header class="site-header">' +
      '<div class="wrap header-inner">' +
      '<nav class="nav nav--left" aria-label="Primary">' + navLinks + "</nav>" +
      '<button class="icon-btn menu-toggle" type="button" data-menu-open aria-label="Open menu">' +
      '<svg viewBox="0 0 24 24"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button>' +
      '<a class="brand" href="index.html" aria-label="Solina, home">' +
      markSvg(24) +
      '<span class="brand__word">SOLINA</span></a>' +
      '<div class="nav nav--right">' +
      '<a class="icon-btn" href="about.html" aria-label="About Solina"><span class="icon-btn__label">Our story</span></a>' +
      '<button class="icon-btn" type="button" data-cart-open aria-label="Open cart">' +
      '<svg viewBox="0 0 24 24"><path d="M6 8h12l1 12H5L6 8Z"/><path d="M9 8a3 3 0 0 1 6 0"/></svg>' +
      '<span class="cart-count is-empty" data-cart-count>0</span></button>' +
      "</div></div></header>" +
      '<div class="mobile-menu" data-menu hidden-until-open>' +
      '<button class="mobile-menu__close" type="button" data-menu-close>Close</button>' +
      '<nav aria-label="Mobile">' +
      NAV.map(function (i) {
        return '<a href="' + i.href + '">' + i.label + "</a>";
      }).join("") +
      '<a href="cart.html">Cart</a></nav></div>';

    host.querySelector("[data-menu-open]").addEventListener("click", function () {
      host.querySelector("[data-menu]").classList.add("is-open");
      document.body.classList.add("is-locked");
    });
    host.querySelector("[data-menu-close]").addEventListener("click", function () {
      host.querySelector("[data-menu]").classList.remove("is-open");
      document.body.classList.remove("is-locked");
    });
    host.querySelector("[data-cart-open]").addEventListener("click", function () {
      Drawer.open();
    });
  }

  function renderFooter() {
    var host = document.querySelector("[data-chrome=footer]");
    if (!host) return;
    host.innerHTML =
      '<footer class="site-footer">' +
      '<div class="wrap">' +
      '<div class="footer-grid">' +
      "<div>" +
      '<a class="brand" href="index.html" style="align-items:flex-start">' +
      markSvg(26) +
      '<span class="brand__word">SOLINA</span></a>' +
      '<p style="margin-top:1rem;max-width:34ch">Grip socks for yoga, pilates and barre — made in Portugal, ' +
      "finished with the five-petal bloom.</p>" +
      '<form class="subscribe" data-subscribe novalidate>' +
      '<input type="email" name="email" placeholder="Email address" aria-label="Email address" required>' +
      '<button class="btn btn--gold btn--sm" type="submit">Join</button>' +
      "</form>" +
      "</div>" +
      "<div><h4>Shop</h4><ul>" +
      '<li><a href="shop.html">All products</a></li>' +
      '<li><a href="shop.html?c=grip-socks">Grip socks</a></li>' +
      '<li><a href="shop.html?c=bundles">Sets &amp; gifting</a></li>' +
      '<li><a href="shop.html?c=accessories">Accessories</a></li>' +
      "</ul></div>" +
      "<div><h4>Help</h4><ul>" +
      '<li><a href="about.html#sizing">Size guide</a></li>' +
      '<li><a href="about.html#care">Care &amp; washing</a></li>' +
      '<li><a href="about.html#delivery">Delivery &amp; returns</a></li>' +
      '<li><a href="cart.html">Your cart</a></li>' +
      "</ul></div>" +
      "<div><h4>The brand</h4><ul>" +
      '<li><a href="about.html">Our story</a></li>' +
      '<li><a href="about.html#bloom">The five-petal bloom</a></li>' +
      '<li><a href="about.html#made">How they\'re made</a></li>' +
      "</ul></div>" +
      "</div>" +
      '<div class="footer-bottom">' +
      "<span>© " + new Date().getFullYear() + " Solina. Brighten your day, move with confidence.</span>" +
      "<span>Demonstration storefront — no payment is taken.</span>" +
      "</div></div></footer>";

    var form = host.querySelector("[data-subscribe]");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var input = form.querySelector("input");
      if (!input.value || input.value.indexOf("@") === -1) {
        toast("Please enter a valid email address.");
        return;
      }
      input.value = "";
      toast("You're on the list — welcome to Solina.");
    });
  }

  /* ---------- cart drawer ---------- */

  var Drawer = {
    node: null,
    scrim: null,
    lastFocus: null,

    mount: function () {
      if (this.node) return;
      this.scrim = el('<div class="scrim" data-drawer-scrim></div>');
      this.node = el(
        '<aside class="drawer" role="dialog" aria-modal="true" aria-label="Your cart" tabindex="-1">' +
          '<div class="drawer__head">' +
          '<span class="drawer__title">Your cart (<span data-drawer-count>0</span>)</span>' +
          '<button class="drawer__close" type="button" data-drawer-close aria-label="Close cart">×</button>' +
          "</div>" +
          '<div class="drawer__ship" data-drawer-ship></div>' +
          '<div class="drawer__body" data-drawer-body></div>' +
          '<div class="drawer__foot" data-drawer-foot></div>' +
          "</aside>"
      );
      document.body.appendChild(this.scrim);
      document.body.appendChild(this.node);

      this.scrim.addEventListener("click", this.close.bind(this));
      this.node.querySelector("[data-drawer-close]").addEventListener("click", this.close.bind(this));
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") Drawer.close();
      });

      this.node.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-line-action]");
        if (!btn) return;
        var key = btn.getAttribute("data-key");
        var action = btn.getAttribute("data-line-action");
        var line = Cart.lines.filter(function (l) {
          return l.key === key;
        })[0];
        if (!line) return;
        if (action === "inc") Cart.setQty(key, line.qty + 1);
        if (action === "dec") Cart.setQty(key, line.qty - 1);
        if (action === "remove") {
          Cart.remove(key);
          toast(line.title + " removed.");
        }
      });

      this.render();
    },

    open: function () {
      this.mount();
      this.lastFocus = document.activeElement;
      this.scrim.classList.add("is-open");
      this.node.classList.add("is-open");
      document.body.classList.add("is-locked");
      this.node.focus();
    },

    close: function () {
      if (!this.node) return;
      this.scrim.classList.remove("is-open");
      this.node.classList.remove("is-open");
      document.body.classList.remove("is-locked");
      if (this.lastFocus) this.lastFocus.focus();
    },

    render: function () {
      if (!this.node) return;
      var body = this.node.querySelector("[data-drawer-body]");
      var foot = this.node.querySelector("[data-drawer-foot]");
      var ship = this.node.querySelector("[data-drawer-ship]");
      this.node.querySelector("[data-drawer-count]").textContent = Cart.count();

      if (!Cart.lines.length) {
        body.innerHTML =
          '<div class="empty">' +
          Art.bloom({ size: 46, fill: "#e6dbc7" }) +
          "<p>Your cart is empty.</p>" +
          '<a class="btn btn--ghost btn--sm" href="shop.html">Shop grip socks</a>' +
          "</div>";
        foot.innerHTML = "";
        ship.innerHTML = '<span>Free UK delivery over ' + money(FREE_SHIPPING_THRESHOLD) + "</span>";
        return;
      }

      body.innerHTML = Cart.lines.map(lineHtml).join("");

      var remaining = FREE_SHIPPING_THRESHOLD - Cart.subtotal();
      var pct = Math.min(100, (Cart.subtotal() / FREE_SHIPPING_THRESHOLD) * 100);
      ship.innerHTML =
        (remaining > 0
          ? "<span>You're " + money(remaining) + " away from free UK delivery</span>"
          : "<span>Free UK delivery unlocked ✦</span>") +
        '<div class="progress"><span style="width:' + pct + '%"></span></div>';

      foot.innerHTML =
        '<div class="drawer__totals"><span>Subtotal</span><strong>' + money(Cart.subtotal()) + "</strong></div>" +
        '<p class="drawer__note">Taxes included. Shipping calculated at checkout.</p>' +
        '<a class="btn btn--block" href="checkout.html">Checkout</a>' +
        '<a class="btn btn--ghost btn--block" href="cart.html" style="margin-top:.6rem">View cart</a>';
    }
  };

  function lineHtml(line) {
    var product = Catalog.byId(line.id);
    var color = Art.colorway(line.colorKey);
    return (
      '<div class="line">' +
      '<div class="line__media">' + artFor(product, line.colorKey, "main") + "</div>" +
      "<div>" +
      '<div class="line__name">' + escapeHtml(line.title) + "</div>" +
      '<p class="line__variant">' + escapeHtml(color.name) +
      (line.size && line.size !== "OS" ? " · Size " + escapeHtml(line.sizeLabel) : "") + "</p>" +
      '<div class="line__controls">' +
      '<div class="qty qty--sm">' +
      '<button type="button" data-line-action="dec" data-key="' + line.key + '" aria-label="Decrease quantity">–</button>' +
      "<span>" + line.qty + "</span>" +
      '<button type="button" data-line-action="inc" data-key="' + line.key + '" aria-label="Increase quantity">+</button>' +
      "</div>" +
      '<button class="line__remove" type="button" data-line-action="remove" data-key="' + line.key + '">Remove</button>' +
      "</div></div>" +
      '<div class="line__price">' + money(line.price * line.qty) + "</div>" +
      "</div>"
    );
  }

  /* ---------- header badge ---------- */

  function syncBadges() {
    var count = Cart.count();
    document.querySelectorAll("[data-cart-count]").forEach(function (node) {
      node.textContent = count;
      node.classList.toggle("is-empty", count === 0);
      node.classList.add("is-bump");
      setTimeout(function () {
        node.classList.remove("is-bump");
      }, 320);
    });
  }

  /* ---------- reveal on scroll ---------- */

  function initReveal() {
    var nodes = document.querySelectorAll(".reveal");
    if (!nodes.length || !("IntersectionObserver" in global)) {
      nodes.forEach(function (n) {
        n.classList.add("is-in");
      });
      return;
    }
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    nodes.forEach(function (n, i) {
      n.style.transitionDelay = Math.min(i % 4, 3) * 70 + "ms";
      io.observe(n);
    });
  }

  /* ---------- accordions ---------- */

  function initAccordions(scope) {
    (scope || document).querySelectorAll(".accordion__btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var item = btn.closest(".accordion__item");
        var open = item.classList.toggle("is-open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
    });
  }

  /* ---------- product card ---------- */

  function cardHtml(product) {
    var color = product.colors[0];
    var badge = product.badge
      ? '<span class="card__badge' + (product.compareAt ? " card__badge--gold" : "") + '">' +
        escapeHtml(product.badge) + "</span>"
      : "";
    var swatches = product.colors
      .map(function (key) {
        var c = Art.colorway(key);
        return '<span class="swatch" title="' + escapeHtml(c.name) + '" style="background:' + c.body + '"></span>';
      })
      .join("");
    var price = product.compareAt
      ? "<del>" + money(product.compareAt) + "</del>" + money(product.price)
      : money(product.price);
    var alt =
      product.category === "grip-socks"
        ? '<div class="art--alt">' + artFor(product, color, "sole") + "</div>"
        : "";

    return (
      '<article class="card">' +
      badge +
      '<a class="card__media" href="product.html?id=' + product.id + '" aria-label="' + escapeHtml(product.title) + '">' +
      artFor(product, color, "main") + alt +
      "</a>" +
      '<div class="card__quick">' +
      '<a class="btn btn--light btn--sm btn--block" href="product.html?id=' + product.id + '">Choose options</a>' +
      "</div>" +
      '<div class="card__body">' +
      '<a class="card__name" href="product.html?id=' + product.id + '">' + escapeHtml(product.title) + "</a>" +
      '<span class="card__meta">' + escapeHtml(product.subtitle) + "</span>" +
      '<span class="card__price">' + price + "</span>" +
      '<div class="swatches">' + swatches + "</div>" +
      "</div></article>"
    );
  }

  /* ---------- boot ---------- */

  function boot() {
    renderHeader();
    renderFooter();
    Drawer.mount();
    syncBadges();
    initReveal();
    initAccordions();

    global.addEventListener("solina:cart", function () {
      syncBadges();
      Drawer.render();
      if (typeof global.onSolinaCart === "function") global.onSolinaCart();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

  global.Solina = {
    Cart: Cart,
    Drawer: Drawer,
    money: money,
    toast: toast,
    el: el,
    escapeHtml: escapeHtml,
    artFor: artFor,
    views: views,
    cardHtml: cardHtml,
    initAccordions: initAccordions,
    SHIPPING_METHODS: SHIPPING_METHODS,
    FREE_SHIPPING_THRESHOLD: FREE_SHIPPING_THRESHOLD,
    CODES: CODES,
    ORDER_KEY: ORDER_KEY,
    read: read,
    write: write
  };
})(window);
