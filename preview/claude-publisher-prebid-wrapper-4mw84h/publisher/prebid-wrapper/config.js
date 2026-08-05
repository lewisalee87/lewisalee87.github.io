/**
 * Wrapper configuration: defaults, persistence and overrides.
 *
 * Resolution order, lowest priority first:
 *   1. DEFAULTS below
 *   2. localStorage (whatever the Lab last saved)
 *   3. ?pbcfg=<base64 JSON>  — a full or partial config, for sharing setups
 *   4. Individual query-string shortcuts (?pbtimeout=, ?pbmock=, ...)
 *
 * Anything read here is applied before Prebid.js is fetched, so version and
 * module choices can change per page load.
 */
window.NW = window.NW || {};
window.NW.config = (function () {
  'use strict';

  var STORAGE_KEY = 'nw.prebid.config.v1';

  var DEFAULTS = {
    prebid: {
      // Any version published to npm works; the Lab exposes a version box so
      // you can A/B a config across Prebid releases without a rebuild.
      version: '11.28.0',
      // Leave blank to derive the jsDelivr URL from `version`. Set it to point
      // at your own hosted build (e.g. one compiled with only your adapters).
      url: '',
      debug: true
    },

    auction: {
      bidderTimeout: 1200,
      // Hard stop: if bidsBackHandler has not fired by now, go to the ad server
      // anyway. Always larger than bidderTimeout.
      failsafeTimeout: 3000,
      sendAllBids: true,
      useBidCache: false,
      bidderSequence: 'random',
      maxRequestsPerOrigin: 4,
      priceGranularity: 'dense',
      customGranularity: {
        buckets: [
          { precision: 2, min: 0, max: 5, increment: 0.05 },
          { precision: 2, min: 5, max: 20, increment: 0.25 },
          { precision: 2, min: 20, max: 50, increment: 1.00 }
        ]
      },
      targetingControls: {
        allowTargetingKeys: null,   // null = Prebid default set
        alwaysIncludeDeals: true,
        addTargetingKeys: null
      }
    },

    currency: {
      // What bidders — and mock demand — respond in.
      bidCurrency: 'USD',
      // What the auction settles in, and therefore what hb_pb is expressed in.
      // Prebid's currency module is engaged automatically when this differs
      // from bidCurrency; there is no separate on/off switch to forget.
      adServerCurrency: 'USD',
      // Static conversion table. Supplying `rates` makes Prebid skip the
      // network fetch entirely, so conversions are deterministic across runs.
      rates: {
        USD: { USD: 1, AUD: 1.52 },
        AUD: { AUD: 1, USD: 0.66 }
      },
      granularityMultiplier: 1,
      // Fetch live rates instead of using the table above.
      useLiveRates: false,
      conversionRateFile: 'https://cdn.jsdelivr.net/gh/prebid/currency-file@1/latest.json'
    },

    adServer: {
      // 'gpt'  — full header bidding flow through Google Ad Manager
      // 'none' — no ad server; the wrapper renders the winning Prebid bid
      //          directly with pbjs.renderAd. Useful for isolating wrapper
      //          behaviour from GAM line item setup.
      mode: 'gpt',

      // ---- Which GAM account GPT talks to ----------------------------
      // Network code only — no leading slash. The default is Prebid's public
      // test network, whose ad units carry hb_pb line items. Point this at your
      // own network to send real GPT requests to your account.
      networkCode: '19968336',
      // Optional path template applied to every slot, e.g.
      // '/{network}/nestwise/{slot}' or '/{network}/{slot}'. When blank, the
      // inventory paths in slots.js are kept with the network code swapped in.
      adUnitPathTemplate: '',
      // Explicit per-slot ad unit paths, keyed by slot name. Highest priority.
      slotPaths: {},
      // Publisher provided ID passed to GPT, if you use one.
      ppid: '',

      singleRequest: true,
      collapseEmptyDivs: true,
      disableInitialLoad: true,
      enableLazyLoad: false,      // GPT's own lazy load, separate from ours
      gptPreAuction: true,
      centering: true
    },

    lazyLoad: {
      enabled: true,
      // How far ahead of the viewport a slot starts its auction.
      rootMargin: '300px 0px',
      threshold: 0
    },

    refresh: {
      enabled: false,
      intervalSec: 30,
      maxRefreshes: 5,
      requireViewable: true,
      viewableSeconds: 1
    },

    floors: {
      enabled: false,
      // Must match the currency bids actually arrive in, unless the currency
      // module is enabled to convert. Mismatch without conversion makes Prebid
      // skip floor enforcement silently — the wrapper warns when it sees that.
      currency: 'USD',
      useSlotFloors: true,        // take the floor from slots.js per position
      defaultFloor: 0.20,
      skipRate: 0,
      enforcement: { enforceJS: true, floorDeals: false }
    },

    userIds: {
      enabled: true,
      auctionDelay: 50,
      syncDelay: 3000,
      modules: {
        sharedId: { enabled: true },
        id5Id: { enabled: false, partner: 173 },
        criteoId: { enabled: false },
        identityLink: { enabled: false, pid: '14' },
        uid2: { enabled: false },
        pubProvidedId: { enabled: false }
      }
    },

    consent: {
      // 'off'    — no consent module at all
      // 'static' — inject a fixed TCF string, no CMP needed (default here)
      // 'iab'    — talk to a real __tcfapi CMP on the page
      tcfMode: 'off',
      gdprApplies: true,
      // In static mode, grant vendor consent to every enabled bidder (looked up
      // by GVL ID). Turn this off to watch Prebid's TCF enforcement drop
      // bidders out of the auction for lack of consent.
      grantVendorConsent: true,
      // Full-consent string from the Prebid userId example.
      tcString: 'CO-HDlqO-HDlqAKAXCENBDCsAP_AAH_AACiQHKNd_X_fb39j-_59_9t0eY1f9_7_v20zjgeds-8Nyd_X_L8X42M7vF36pq4KuR4Eu3LBIQFlHOHcTUmw6IkVqTPsak2Mr7NKJ7PEinMbe2dYGHtfn9VTuZKYr97s___z__-__v__75f_r-3_3_vp9V---_fA5QAkw1L4CLMSxwJJo0qhRAhCuJDoAQAUUIwtE1hASuCnZXAR-ggYAIDUBGBECDEFGLIIAAAAAkoiAkAPBAIgCIBAACAFSAhAARoAgsAJAwCAAUA0LACKAIQJCDI4KjlMCAiRaKCeSMASi72MMIQyigBoFH4AAAAA.cAAAAAAAAAAA',
      timeout: 8000,
      gppMode: 'off',
      gppString: '',
      gppSid: [],
      uspMode: 'off',
      uspString: '1YNN'
    },

    s2s: {
      enabled: false,
      accountId: '1',
      endpoint: 'https://prebid-server.rubiconproject.com/openrtb2/auction',
      syncEndpoint: 'https://prebid-server.rubiconproject.com/cookie_sync',
      bidders: [],                // bidder codes to route server-side
      timeout: 750,
      defaultTtl: 300,
      allowUnknownBidderCodes: false,
      extPrebid: {}
    },

    schain: {
      enabled: false,
      complete: 1,
      asi: 'nestwise.example',
      sid: '0001',
      hp: 1
    },

    fpd: {
      enabled: true,
      // Merged into ortb2.site.ext.data on top of what the page publishes.
      extraSiteData: {},
      userSegments: [],
      userKeywords: ''
    },

    /**
     * Mock demand. Uses Prebid's own debugging module (`debugging.intercept`)
     * to answer bid requests locally, so the whole wrapper — auction, targeting,
     * ad server hand-off, rendering — is exercised with no network calls to
     * bidders and no live credentials. Turn it off to hit the real test
     * endpoints configured in bidders.js.
     */
    mock: {
      enabled: true,
      fillRate: 0.8,              // probability a given bid responds at all
      cpmMin: 0.40,
      cpmMax: 6.50,
      delayMinMs: 40,
      delayMaxMs: 420,
      timeoutRate: 0.05,          // probability a bid exceeds bidderTimeout
      dealRate: 0.15,             // mock bids respond in currency.bidCurrency
      seed: 0                     // non-zero makes the mock auction repeatable
    },

    analytics: {
      enabled: false,
      provider: '',
      options: {}
    },

    /** Per-bidder enablement and params, seeded from the catalogue defaults. */
    bidders: {}
  };

  // Seed bidder config from the catalogue so the two never drift apart.
  (function seedBidders() {
    var ON_BY_DEFAULT = ['appnexus', 'rubicon', 'pubmatic', 'ix', 'criteo'];
    window.NW.bidders.codes.forEach(function (code) {
      DEFAULTS.bidders[code] = {
        enabled: ON_BY_DEFAULT.indexOf(code) !== -1,
        params: window.NW.bidders.defaultParams(code)
      };
    });
  })();

  /* ------------------------------------------------------------------ *
   * Merge / persistence
   * ------------------------------------------------------------------ */

  function isPlainObject(v) {
    return v !== null && typeof v === 'object' && !Array.isArray(v);
  }

  function deepMerge(base, patch) {
    var out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    if (!isPlainObject(patch)) return patch === undefined ? out : patch;
    Object.keys(patch).forEach(function (k) {
      if (isPlainObject(out[k]) && isPlainObject(patch[k])) out[k] = deepMerge(out[k], patch[k]);
      else out[k] = patch[k];
    });
    return out;
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function b64encode(str) {
    return btoa(unescape(encodeURIComponent(str))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64decode(str) {
    var s = str.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return decodeURIComponent(escape(atob(s)));
  }

  function readStored() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function save(cfg) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
      return true;
    } catch (e) {
      return false;
    }
  }

  function clearStored() {
    try { window.localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
  }

  var params = new URLSearchParams(window.location.search);

  function applyShortcuts(cfg) {
    var num = function (key) {
      var v = params.get(key);
      return v === null ? null : Number(v);
    };
    var bool = function (key) {
      var v = params.get(key);
      if (v === null) return null;
      return v !== '0' && v !== 'false';
    };

    if (num('pbtimeout') !== null) cfg.auction.bidderTimeout = num('pbtimeout');
    if (num('pbfailsafe') !== null) cfg.auction.failsafeTimeout = num('pbfailsafe');
    if (bool('pbmock') !== null) cfg.mock.enabled = bool('pbmock');
    if (bool('pbdebug') !== null) cfg.prebid.debug = bool('pbdebug');
    if (bool('pblazy') !== null) cfg.lazyLoad.enabled = bool('pblazy');
    if (bool('pbrefresh') !== null) cfg.refresh.enabled = bool('pbrefresh');
    if (bool('pbfloors') !== null) cfg.floors.enabled = bool('pbfloors');
    if (bool('pbs2s') !== null) cfg.s2s.enabled = bool('pbs2s');
    if (params.get('pbversion')) cfg.prebid.version = params.get('pbversion');
    if (params.get('pbnetwork')) cfg.adServer.networkCode = params.get('pbnetwork').replace(/^\//, '');
    if (params.get('pbcur')) cfg.currency.bidCurrency = params.get('pbcur').toUpperCase();
    if (params.get('pbadcur')) cfg.currency.adServerCurrency = params.get('pbadcur').toUpperCase();
    if (params.get('pbgranularity')) cfg.auction.priceGranularity = params.get('pbgranularity');
    if (params.get('pbadserver')) cfg.adServer.mode = params.get('pbadserver');
    if (params.get('pbconsent')) cfg.consent.tcfMode = params.get('pbconsent');
    if (params.get('pbbidders')) {
      var wanted = params.get('pbbidders').split(',').map(function (s) { return s.trim(); });
      Object.keys(cfg.bidders).forEach(function (code) {
        cfg.bidders[code].enabled = wanted.indexOf(code) !== -1;
      });
    }
    return cfg;
  }

  function resolve() {
    var cfg = clone(DEFAULTS);

    var stored = readStored();
    if (stored) cfg = deepMerge(cfg, stored);

    var shared = params.get('pbcfg');
    if (shared) {
      try {
        cfg = deepMerge(cfg, JSON.parse(b64decode(shared)));
      } catch (e) {
        // eslint-disable-next-line no-console
        console.warn('[NW] Could not parse ?pbcfg=', e);
      }
    }

    return applyShortcuts(cfg);
  }

  /** Prebid.js URL for the configured version, unless one is pinned. */
  function prebidUrl(cfg) {
    if (cfg.prebid.url) return cfg.prebid.url;
    return 'https://cdn.jsdelivr.net/npm/prebid.js@' + cfg.prebid.version + '/dist/not-for-prod/prebid.js';
  }

  /** Only the keys that differ from DEFAULTS — keeps shared URLs short. */
  function diffFromDefaults(cfg) {
    function diff(a, b) {
      var out = {};
      Object.keys(b).forEach(function (k) {
        if (isPlainObject(a[k]) && isPlainObject(b[k])) {
          var d = diff(a[k], b[k]);
          if (Object.keys(d).length) out[k] = d;
        } else if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) {
          out[k] = b[k];
        }
      });
      return out;
    }
    return diff(DEFAULTS, cfg);
  }

  function shareUrl(cfg) {
    var d = diffFromDefaults(cfg);
    var url = window.location.origin + window.location.pathname;
    var qp = new URLSearchParams(window.location.search);
    qp.delete('pbcfg');
    if (Object.keys(d).length) qp.set('pbcfg', b64encode(JSON.stringify(d)));
    var s = qp.toString();
    return url + (s ? '?' + s : '');
  }

  return {
    DEFAULTS: DEFAULTS,
    current: resolve(),
    resolve: resolve,
    save: save,
    clearStored: clearStored,
    deepMerge: deepMerge,
    clone: clone,
    prebidUrl: prebidUrl,
    diffFromDefaults: diffFromDefaults,
    shareUrl: shareUrl
  };
})();
