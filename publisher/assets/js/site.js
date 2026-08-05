/**
 * Nestwise site behaviour: renders listing cards, builds the ad slot markup the
 * Prebid wrapper binds to, and publishes the page-level first-party data that
 * the wrapper turns into ortb2 / GPT key-values.
 *
 * Loaded synchronously at the end of <body>, before the wrapper, so the wrapper
 * always sees a fully rendered DOM (including in-feed ad containers).
 */
window.NW = window.NW || {};
window.NW.site = (function () {
  'use strict';

  var data = window.NWData;

  /* ------------------------------------------------------------------ *
   * Page context
   * ------------------------------------------------------------------ */

  function qs(name, fallback) {
    var m = new RegExp('[?&]' + name + '=([^&]*)').exec(window.location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : fallback;
  }

  var pageType = document.body.getAttribute('data-nw-page') || 'home';
  var listing = pageType === 'property' ? (data.byId(qs('id')) || data.listings[0]) : null;

  var query = {
    q: qs('q', ''),
    channel: qs('channel', 'buy'),
    type: qs('type', ''),
    state: qs('state', '')
  };

  /**
   * The key-value payload a publisher would hand to the ad stack. Kept flat and
   * string-valued because that is what GAM targeting and most bidders accept.
   */
  function getPageTargeting() {
    var t = {
      page: pageType,
      env: 'demo',
      channel: listing ? listing.channel : query.channel
    };
    if (listing) {
      t.listing_id = listing.id;
      t.property_type = listing.type;
      t.suburb = listing.suburb.toLowerCase().replace(/\s+/g, '-');
      t.state = listing.state.toLowerCase();
      t.postcode = listing.postcode;
      t.price_bucket = data.priceBucket(listing);
      t.beds = String(listing.beds);
      t.agency = listing.agency.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    } else if (pageType === 'search') {
      if (query.q) t.search_term = query.q.toLowerCase().replace(/\s+/g, '-');
      if (query.type) t.property_type = query.type;
      if (query.state) t.state = query.state.toLowerCase();
      t.results = String(currentResults.length);
    }
    return t;
  }

  /** ortb2 site object — richer, structured counterpart to the flat KVs above. */
  function getOrtb2Site() {
    var site = {
      name: 'Nestwise',
      domain: window.location.hostname || 'localhost',
      page: window.location.href,
      cat: ['IAB21'],           // Real Estate
      sectioncat: ['IAB21-1'],  // Apartments / Buying & Selling Homes
      keywords: ['property', 'real estate', 'australia', pageType].join(','),
      ext: { data: getPageTargeting() }
    };
    if (listing) {
      site.content = {
        id: listing.id,
        title: listing.street + ', ' + listing.suburb,
        keywords: [listing.type, listing.suburb, listing.state].join(',')
      };
    }
    return site;
  }

  /* ------------------------------------------------------------------ *
   * Rendering
   * ------------------------------------------------------------------ */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /**
   * Deterministic SVG stand-in for a listing photo. Avoids third-party image
   * hosts, which would otherwise be an extra network variable during ad tests.
   */
  function photoSvg(listing, seed) {
    var h = (listing.hue + (seed || 0) * 23) % 360;
    var id = 'g' + listing.id.replace(/\W/g, '') + (seed || 0);
    return '<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Listing photo">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="hsl(' + h + ',38%,72%)"/>' +
      '<stop offset="100%" stop-color="hsl(' + ((h + 40) % 360) + ',42%,42%)"/>' +
      '</linearGradient></defs>' +
      '<rect width="400" height="300" fill="url(#' + id + ')"/>' +
      '<path d="M0 214 L96 156 L188 206 L268 162 L400 232 L400 300 L0 300 Z" fill="rgba(255,255,255,.14)"/>' +
      '<g fill="rgba(255,255,255,.9)">' +
      '<path d="M150 150 L200 112 L250 150 L250 208 L150 208 Z"/>' +
      '<rect x="168" y="164" width="24" height="20" fill="hsl(' + h + ',40%,38%)"/>' +
      '<rect x="210" y="164" width="24" height="44" fill="hsl(' + h + ',40%,38%)"/>' +
      '</g></svg>';
  }

  function features(l) {
    if (l.type === 'land') {
      return '<span title="Land size">▦ ' + l.land + 'm²</span>';
    }
    var out = '<span title="Bedrooms">▤ ' + l.beds + '</span>' +
      '<span title="Bathrooms">◍ ' + l.baths + '</span>' +
      '<span title="Car spaces">▭ ' + l.cars + '</span>';
    if (l.land) out += '<span title="Land size">▦ ' + l.land + 'm²</span>';
    return out;
  }

  function cardHtml(l, wide) {
    return '<article class="nw-card' + (wide ? ' nw-card--wide' : '') + '">' +
      '<a class="nw-card__media" href="property.html?id=' + encodeURIComponent(l.id) + '">' +
      photoSvg(l, 0) +
      (l.badge ? '<span class="nw-card__badge">' + esc(l.badge) + '</span>' : '') +
      '<span class="nw-card__count">' + l.photos + ' photos</span>' +
      '</a>' +
      '<div class="nw-card__body">' +
      '<div class="nw-card__price">' + esc(l.priceText) + '</div>' +
      '<a class="nw-card__addr" href="property.html?id=' + encodeURIComponent(l.id) + '">' +
      esc(l.street) + '<br><span class="nw-card__suburb">' + esc(l.suburb) + ', ' + esc(l.state) + ' ' + l.postcode + '</span>' +
      '</a>' +
      '<div class="nw-card__features">' + features(l) + '</div>' +
      '</div>' +
      '<div class="nw-card__foot">' +
      '<span class="nw-card__agency"><i style="background:' + esc(l.agencyColour) + '"></i>' + esc(l.agency) + '</span>' +
      '<span>' + esc(l.inspect) + '</span>' +
      '</div>' +
      '</article>';
  }

  /**
   * In-feed ad container. `name` becomes the wrapper slot name and the GPT div
   * id is prefixed `gpt-ad-` so generic ad debuggers (including the repo's
   * Ad Inspector bookmarklet) discover it.
   */
  function feedAdHtml(name) {
    return '<div class="nw-feed-ad">' +
      '<div class="nw-ad nw-ad--infeed">' +
      '<div class="nw-ad__slot" id="gpt-ad-' + name + '" data-nw-slot="' + name + '">300x250</div>' +
      '</div></div>';
  }

  var currentResults = [];
  var renderedCount = 0;
  var infeedCount = 0;
  var PAGE_SIZE = 6;
  var INFEED_EVERY = 3;

  function renderFeed(container, append) {
    var slice = currentResults.slice(renderedCount, renderedCount + PAGE_SIZE);
    var html = '';
    var newSlots = [];
    slice.forEach(function (l, i) {
      html += cardHtml(l, true);
      var absoluteIndex = renderedCount + i + 1;
      if (absoluteIndex % INFEED_EVERY === 0) {
        infeedCount++;
        var name = 'infeed-' + infeedCount;
        html += feedAdHtml(name);
        newSlots.push(name);
      }
    });
    renderedCount += slice.length;
    if (append) container.insertAdjacentHTML('beforeend', html);
    else container.innerHTML = html;

    var more = document.getElementById('nw-load-more');
    if (more) more.hidden = renderedCount >= currentResults.length;
    return newSlots;
  }

  function initHome() {
    var featured = document.getElementById('nw-featured');
    if (featured) {
      featured.innerHTML = data.listings.slice(0, 6).map(function (l) { return cardHtml(l, false); }).join('');
    }
    var rentals = document.getElementById('nw-rentals');
    if (rentals) {
      rentals.innerHTML = data.filter({ channel: 'rent' }).concat(data.listings.slice(9))
        .slice(0, 3).map(function (l) { return cardHtml(l, false); }).join('');
    }
  }

  function initSearch() {
    var container = document.getElementById('nw-results');
    if (!container) return;

    currentResults = data.filter(query);
    if (!currentResults.length) currentResults = data.listings.slice();

    var heading = document.getElementById('nw-results-heading');
    if (heading) {
      heading.textContent = currentResults.length + ' properties ' +
        (query.channel === 'rent' ? 'for rent' : 'for sale') +
        (query.q ? ' in ' + query.q : ' in Australia');
    }

    renderFeed(container, false);

    var more = document.getElementById('nw-load-more');
    if (more) {
      more.addEventListener('click', function () {
        var newSlots = renderFeed(container, true);
        // New inventory appeared below the fold: hand it to the wrapper so it
        // runs a fresh auction for just those slots.
        if (newSlots.length && window.NW.wrapper && window.NW.wrapper.addSlots) {
          window.NW.wrapper.addSlots(newSlots);
        }
      });
    }
  }

  function initProperty() {
    if (!listing) return;
    var l = listing;
    document.title = l.street + ', ' + l.suburb + ' ' + l.state + ' ' + l.postcode + ' — Nestwise';

    var gallery = document.getElementById('nw-gallery');
    if (gallery) {
      gallery.innerHTML = [0, 1, 2, 3, 4].map(function (i) {
        return '<div>' + photoSvg(l, i) + '</div>';
      }).join('');
    }
    var set = function (id, text) {
      var el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    set('nw-price', l.priceText);
    set('nw-address', l.street + ', ' + l.suburb + ', ' + l.state + ' ' + l.postcode);
    set('nw-blurb', l.blurb);
    set('nw-inspect', l.inspect);
    set('nw-agent-name', l.agent);
    set('nw-agent-agency', l.agency);

    var avatar = document.getElementById('nw-agent-avatar');
    if (avatar) avatar.textContent = l.agent.split(' ').map(function (p) { return p[0]; }).join('');

    var specs = document.getElementById('nw-specs');
    if (specs) {
      specs.innerHTML = (l.type === 'land'
        ? [['Land', l.land + 'm²'], ['Type', 'Land']]
        : [['Beds', l.beds], ['Baths', l.baths], ['Cars', l.cars], ['Land', l.land ? l.land + 'm²' : '—'], ['Type', l.type]]
      ).map(function (p) {
        return '<div><b>' + esc(p[1]) + '</b><br><small>' + esc(p[0]) + '</small></div>';
      }).join('');
    }

    var similar = document.getElementById('nw-similar');
    if (similar) {
      similar.innerHTML = data.listings.filter(function (x) { return x.id !== l.id; })
        .slice(0, 3).map(function (x) { return cardHtml(x, false); }).join('');
    }
  }

  function initSearchBar() {
    document.querySelectorAll('[data-nw-searchbar]').forEach(function (form) {
      var input = form.querySelector('input');
      var channel = form.querySelector('select[name="channel"]');
      var type = form.querySelector('select[name="type"]');
      if (input && query.q) input.value = query.q;
      if (channel && query.channel) channel.value = query.channel;
      if (type && query.type) type.value = query.type;
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var params = new URLSearchParams();
        if (input && input.value) params.set('q', input.value);
        if (channel) params.set('channel', channel.value);
        if (type && type.value) params.set('type', type.value);
        window.location.href = 'search.html?' + params.toString();
      });
    });
  }

  /**
   * Flag preview builds. The CI workflow publishes working branches under
   * /preview/<slug>/, and those look identical to production otherwise — which
   * is exactly how someone ends up testing the wrong build.
   */
  function initPreviewBanner() {
    var m = /\/preview\/([^/]+)\//.exec(window.location.pathname);
    if (!m) return;
    var bar = document.createElement('div');
    bar.className = 'nw-preview';
    bar.innerHTML = '<b>PREVIEW</b><span>' + esc(decodeURIComponent(m[1])) + '</span>' +
      '<a href="/publisher/">go to live site</a>';
    document.body.appendChild(bar);
  }

  initPreviewBanner();
  initSearchBar();
  if (pageType === 'home') initHome();
  if (pageType === 'search') initSearch();
  if (pageType === 'property') initProperty();

  return {
    pageType: pageType,
    listing: listing,
    query: query,
    getPageTargeting: getPageTargeting,
    getOrtb2Site: getOrtb2Site
  };
})();
