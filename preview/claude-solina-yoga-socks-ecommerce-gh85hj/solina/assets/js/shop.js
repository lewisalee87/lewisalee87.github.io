/* Shop — category filtering, sorting and deep-linkable URLs. */
(function () {
  "use strict";

  var Catalog = window.SolinaCatalog;
  var S = window.Solina;

  var COPY = {
    all: {
      title: "Everything",
      blurb: "Grip socks, sets and the small things that go with them. Every pair carries the five-petal bloom."
    },
    "grip-socks": {
      title: "Grip socks",
      blurb: "Four heights, one sole. Combed cotton, silicone bloom grip and a bonded arch band that refuses to twist."
    },
    bundles: {
      title: "Sets & gifting",
      blurb: "Three pairs, or the whole bloom in one sleeve. Boxed with a hand-written card if you'd like one."
    },
    accessories: {
      title: "Accessories",
      blurb: "The pouch, the stickers, the bits that make a kit bag feel considered."
    }
  };

  var params = new URLSearchParams(location.search);
  var state = {
    category: params.get("c") || "all",
    sort: params.get("sort") || "featured"
  };
  if (!COPY[state.category]) state.category = "all";

  var grid = document.querySelector("[data-grid]");
  var filters = document.querySelector("[data-filters]");
  var sortSelect = document.querySelector("[data-sort]");
  var countLabel = document.querySelector("[data-count]");

  sortSelect.value = state.sort;

  filters.innerHTML = Catalog.categories
    .map(function (c) {
      return (
        '<button class="chip" type="button" data-cat="' + c.id + '">' + c.label + "</button>"
      );
    })
    .join("");

  function currentList() {
    var list = Catalog.products.filter(function (p) {
      return state.category === "all" || p.category === state.category;
    });
    if (state.sort === "price-asc") list.sort(function (a, b) { return a.price - b.price; });
    if (state.sort === "price-desc") list.sort(function (a, b) { return b.price - a.price; });
    if (state.sort === "name") list.sort(function (a, b) { return a.title.localeCompare(b.title); });
    if (state.sort === "featured") {
      list.sort(function (a, b) { return (b.featured ? 1 : 0) - (a.featured ? 1 : 0); });
    }
    return list;
  }

  function syncUrl() {
    var q = new URLSearchParams();
    if (state.category !== "all") q.set("c", state.category);
    if (state.sort !== "featured") q.set("sort", state.sort);
    var qs = q.toString();
    history.replaceState(null, "", qs ? "?" + qs : location.pathname);
  }

  function render() {
    var list = currentList();
    grid.innerHTML = list.map(S.cardHtml).join("");
    countLabel.textContent = list.length + (list.length === 1 ? " product" : " products");

    filters.querySelectorAll(".chip").forEach(function (chip) {
      chip.classList.toggle("is-active", chip.getAttribute("data-cat") === state.category);
    });

    var copy = COPY[state.category];
    document.querySelector("[data-title]").textContent = copy.title;
    document.querySelector("[data-blurb]").textContent = copy.blurb;
    document.querySelector("[data-crumb]").textContent = copy.title;
    document.title = copy.title + " — Solina";
    syncUrl();
  }

  filters.addEventListener("click", function (e) {
    var chip = e.target.closest("[data-cat]");
    if (!chip) return;
    state.category = chip.getAttribute("data-cat");
    render();
  });

  sortSelect.addEventListener("change", function () {
    state.sort = sortSelect.value;
    render();
  });

  render();
})();
