/**
 * Nestwise Prebid wrapper.
 *
 * A single, config-driven header bidding wrapper. Everything it does is
 * decided by NW.config.current, which the Prebid Lab edits at runtime, so the
 * same page can be re-run against different auction setups without a rebuild.
 *
 * Flow:
 *   discover slots in the DOM
 *     -> resolve each against the slot inventory for this page + device
 *     -> build Prebid ad units and (optionally) GPT slots
 *     -> load Prebid.js, apply setConfig, wire event instrumentation
 *     -> run an auction for eager slots; defer lazy slots to an observer
 *     -> on bids back, set targeting and release the slot to the ad server
 *        (or render the winner directly when running without an ad server)
 *
 * Public API on window.NW.wrapper:
 *   addSlots(names)      register slots injected after load (e.g. infinite feed)
 *   refreshSlots(names)  re-run the auction for slots already on the page
 *   getState()           slots, auctions, event log, timings
 *   applyConfig(cfg)     persist a config and reload the page with it
 */
window.NW = window.NW || {};
window.NW.wrapper = (function () {
  'use strict';

  var cfg = window.NW.config.current;
  var slotsLib = window.NW.slots;
  var biddersLib = window.NW.bidders;
  var site = window.NW.site;

  var T0 = (window.performance && performance.now) ? performance.now() : Date.now();

  var state = {
    device: slotsLib.device(),
    pageType: site.pageType,
    slots: {},            // name -> runtime slot record
    auctions: {},         // auctionId -> summary
    targeting: {},        // adUnitCode -> key-values as sent to the ad server
    events: [],           // capped event log
    timings: {},
    prebidLoaded: false,
    prebidVersion: null,
    errors: []
  };

  var MAX_EVENTS = 800;
  var listeners = [];

  function now() {
    return Math.round(((window.performance && performance.now) ? performance.now() : Date.now()) - T0);
  }

  function log(type, detail) {
    var entry = { t: now(), type: type, detail: detail };
    state.events.push(entry);
    if (state.events.length > MAX_EVENTS) state.events.shift();
    if (cfg.prebid.debug) {
      // eslint-disable-next-line no-console
      console.log('[NW ' + entry.t + 'ms] ' + type, detail === undefined ? '' : detail);
    }
    listeners.forEach(function (fn) {
      try { fn(entry); } catch (e) { /* a broken listener must not stop the auction */ }
    });
    return entry;
  }

  function fail(where, err) {
    state.errors.push({ t: now(), where: where, message: String(err && err.message || err) });
    log('wrapper.error', { where: where, message: String(err && err.message || err) });
  }

  /* ================================================================== *
   * Seeded RNG — makes mock auctions reproducible when mock.seed is set
   * ================================================================== */

  var rand = (function () {
    if (!cfg.mock.seed) return Math.random;
    var a = cfg.mock.seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();

  function between(min, max) { return min + rand() * (max - min); }

  /* ================================================================== *
   * Slot discovery
   * ================================================================== */

  function enabledBidderCodes() {
    return biddersLib.codes.filter(function (code) {
      return cfg.bidders[code] && cfg.bidders[code].enabled;
    });
  }

  /** Bidders routed through Prebid Server rather than called from the browser. */
  function isServerSide(code) {
    return cfg.s2s.enabled && cfg.s2s.bidders.indexOf(code) !== -1;
  }

  function buildBids(slot) {
    var out = [];
    enabledBidderCodes().forEach(function (code) {
      var def = biddersLib.catalogue[code];
      if (def.supports.indexOf(slot.mediaType) === -1) return;
      try {
        out.push({ bidder: code, params: def.paramsFor(slot, cfg.bidders[code].params) });
      } catch (e) {
        fail('paramsFor:' + code, e);
      }
    });
    return out;
  }

  function buildAdUnit(slot) {
    var mediaTypes = {};
    if (slot.mediaType === 'video') {
      mediaTypes.video = Object.assign({}, slot.video, { playerSize: slot.sizes });
    } else {
      mediaTypes.banner = { sizes: slot.sizes };
    }

    var unit = {
      code: slot.divId,
      mediaTypes: mediaTypes,
      bids: buildBids(slot),
      ortb2Imp: {
        ext: {
          gpid: slot.gamPath + '#' + slot.name,
          data: {
            slotname: slot.name,
            adserver: { name: 'gam', adslot: slot.gamPath },
            pbadslot: slot.gamPath,
            position: slot.atf ? 'atf' : 'btf',
            divid: slot.divId
          }
        }
      }
    };

    if (cfg.floors.enabled && cfg.floors.useSlotFloors && slot.floor != null) {
      unit.floors = {
        currency: cfg.floors.currency,
        schema: { fields: ['mediaType'] },
        values: { banner: slot.floor, video: slot.floor * 2 }
      };
    }
    return unit;
  }

  /**
   * Work out which GAM ad unit path a slot should request, in priority order:
   *   1. an explicit per-slot override in adServer.slotPaths
   *   2. adServer.adUnitPathTemplate, with {network} and {slot} substituted
   *   3. the inventory path declared in slots.js, with its network code
   *      swapped for the configured one
   *
   * Step 3 is what makes "point this at my own GAM account" a one-field change:
   * the inventory structure stays, only the network moves.
   */
  function resolveGamPath(slotDef) {
    var ad = cfg.adServer;
    var network = String(ad.networkCode || '').replace(/^\//, '');

    if (ad.slotPaths && ad.slotPaths[slotDef.name]) return ad.slotPaths[slotDef.name];

    if (ad.adUnitPathTemplate) {
      return ad.adUnitPathTemplate
        .replace(/\{network\}/g, network)
        .replace(/\{slot\}/g, slotDef.name)
        .replace(/\{page\}/g, state.pageType);
    }

    if (!network) return slotDef.gamPath;
    return slotDef.gamPath.replace(/^\/\d+/, '/' + network);
  }

  /**
   * Read the DOM for slot containers and turn each into a runtime record.
   * Containers that resolve to nothing on this device are collapsed so the
   * layout does not keep an empty hole.
   */
  function discoverSlots(root) {
    var found = [];
    (root || document).querySelectorAll('[data-nw-slot]').forEach(function (el) {
      var name = el.getAttribute('data-nw-slot');
      if (state.slots[name]) return;

      var def = slotsLib.resolve(name, state.pageType, state.device);
      if (!def) {
        var container = el.closest('.nw-ad') || el;
        container.style.display = 'none';
        log('slot.skipped', { slot: name, reason: 'no sizes for ' + state.device });
        return;
      }

      var record = Object.assign({}, def, {
        el: el,
        gamPath: resolveGamPath(def),
        inventoryPath: def.gamPath,   // as declared in slots.js, before remapping
        status: 'pending',      // pending -> requested -> bids-back -> rendered
        auctionCount: 0,
        refreshCount: 0,
        viewableAt: null,
        lastAuctionId: null,
        gptSlot: null,
        // Everything GPT tells us about this slot, for the Lab's GPT tab.
        gpt: {
          requestedAt: null, responseAt: null, renderEndedAt: null,
          onloadAt: null, viewableAt: null,
          inViewPercent: null, render: null, queryId: null, renderCount: 0
        }
      });
      state.slots[name] = record;
      el.setAttribute('data-nw-state', 'pending');
      found.push(record);
    });
    return found;
  }

  /* ================================================================== *
   * Prebid.js loading and configuration
   * ================================================================== */

  function loadPrebid(callback) {
    var url = window.NW.config.prebidUrl(cfg);
    var s = document.createElement('script');
    s.async = true;
    s.src = url;
    s.onload = function () {
      state.prebidLoaded = true;
      state.timings.prebidLoaded = now();
      window.pbjs.que.push(function () {
        state.prebidVersion = window.pbjs.version;
        log('prebid.loaded', { version: window.pbjs.version, url: url });
        callback();
      });
    };
    s.onerror = function () {
      fail('loadPrebid', new Error('Could not load ' + url));
      // Without Prebid there is no auction, but the page must still show ads.
      releaseAllToAdServer('prebid-load-failed');
    };
    document.head.appendChild(s);
    log('prebid.loading', { url: url });
  }

  /** True when bids and the ad server disagree on currency. */
  function currencyConversionNeeded() {
    return cfg.currency.bidCurrency !== cfg.currency.adServerCurrency;
  }

  function priceGranularity() {
    return cfg.auction.priceGranularity === 'custom' ? 'custom' : cfg.auction.priceGranularity;
  }

  function buildPrebidConfig() {
    var pbCfg = {
      debug: !!cfg.prebid.debug,
      bidderTimeout: cfg.auction.bidderTimeout,
      priceGranularity: priceGranularity(),
      enableSendAllBids: !!cfg.auction.sendAllBids,
      useBidCache: !!cfg.auction.useBidCache,
      bidderSequence: cfg.auction.bidderSequence,
      maxRequestsPerOrigin: cfg.auction.maxRequestsPerOrigin,
      targetingControls: {
        alwaysIncludeDeals: !!cfg.auction.targetingControls.alwaysIncludeDeals
      },
      userSync: {
        syncDelay: cfg.userIds.syncDelay,
        filterSettings: { iframe: { bidders: '*', filter: 'include' } }
      }
    };

    if (cfg.auction.priceGranularity === 'custom') {
      pbCfg.customPriceGranularity = cfg.auction.customGranularity;
    }
    if (cfg.auction.targetingControls.allowTargetingKeys) {
      pbCfg.targetingControls.allowTargetingKeys = cfg.auction.targetingControls.allowTargetingKeys;
    }
    if (cfg.auction.targetingControls.addTargetingKeys) {
      pbCfg.targetingControls.addTargetingKeys = cfg.auction.targetingControls.addTargetingKeys;
    }

    // The currency module is engaged exactly when a conversion is needed, so
    // there is no separate switch that can be left in the wrong position.
    if (currencyConversionNeeded()) {
      pbCfg.currency = {
        adServerCurrency: cfg.currency.adServerCurrency,
        granularityMultiplier: cfg.currency.granularityMultiplier
      };
      if (cfg.currency.useLiveRates) {
        pbCfg.currency.conversionRateFile = cfg.currency.conversionRateFile;
        pbCfg.currency.defaultRates = cfg.currency.rates;
      } else {
        // Supplying `rates` makes Prebid skip the rate file fetch, which keeps
        // conversions identical run to run.
        pbCfg.currency.rates = cfg.currency.rates;
      }
    }

    if (cfg.adServer.mode === 'gpt' && cfg.adServer.gptPreAuction) {
      pbCfg.gptPreAuction = { enabled: true, useDefaultPreAuction: true };
    }

    if (cfg.floors.enabled) {
      pbCfg.floors = {
        enforcement: cfg.floors.enforcement,
        data: {
          currency: cfg.floors.currency,
          skipRate: cfg.floors.skipRate,
          schema: { fields: ['mediaType'] },
          values: { banner: cfg.floors.defaultFloor, video: cfg.floors.defaultFloor * 2, '*': cfg.floors.defaultFloor }
        }
      };
    }

    if (cfg.schain.enabled) {
      pbCfg.schain = {
        validation: 'strict',
        config: {
          ver: '1.0',
          complete: cfg.schain.complete,
          nodes: [{ asi: cfg.schain.asi, sid: cfg.schain.sid, hp: cfg.schain.hp }]
        }
      };
    }

    // ---- Consent -----------------------------------------------------
    var consent = {};
    if (cfg.consent.tcfMode === 'static') {
      // Prebid enforces TCF per vendor, so an empty consent map silences every
      // bidder. Grant consent to the vendors actually in this auction.
      var vendorConsents = {};
      if (cfg.consent.grantVendorConsent) {
        enabledBidderCodes().forEach(function (code) {
          var gvlid = biddersLib.catalogue[code].gvlid;
          if (gvlid) vendorConsents[gvlid] = true;
        });
        // ID vendors: ID5, Criteo, LiveRamp, UID2.
        [131, 91, 97, 887].forEach(function (id) { vendorConsents[id] = true; });
      }
      consent.gdpr = {
        cmpApi: 'static',
        timeout: cfg.consent.timeout,
        consentData: {
          getTCData: {
            tcString: cfg.consent.tcString,
            gdprApplies: cfg.consent.gdprApplies,
            cmpStatus: 'loaded',
            eventStatus: 'tcloaded',
            purpose: { consents: { 1: true, 2: true, 3: true, 4: true, 7: true, 9: true, 10: true } },
            vendor: { consents: vendorConsents }
          }
        }
      };
    } else if (cfg.consent.tcfMode === 'iab') {
      consent.gdpr = { cmpApi: 'iab', timeout: cfg.consent.timeout };
    }
    if (cfg.consent.uspMode === 'static') {
      consent.usp = { cmpApi: 'static', consentData: { getUSPData: { uspString: cfg.consent.uspString } } };
    } else if (cfg.consent.uspMode === 'iab') {
      consent.usp = { cmpApi: 'iab', timeout: 100 };
    }
    if (cfg.consent.gppMode === 'static') {
      consent.gpp = {
        cmpApi: 'static',
        consentData: { applicableSections: cfg.consent.gppSid, gppString: cfg.consent.gppString }
      };
    } else if (cfg.consent.gppMode === 'iab') {
      consent.gpp = { cmpApi: 'iab', timeout: cfg.consent.timeout };
    }
    if (Object.keys(consent).length) pbCfg.consentManagement = consent;

    // ---- User ID modules --------------------------------------------
    if (cfg.userIds.enabled) {
      var mods = [];
      var m = cfg.userIds.modules;
      if (m.sharedId.enabled) {
        mods.push({ name: 'sharedId', storage: { type: 'cookie', name: '_pubcid', expires: 365 } });
      }
      if (m.id5Id.enabled) {
        mods.push({
          name: 'id5Id',
          params: { partner: Number(m.id5Id.partner) },
          storage: { type: 'html5', name: 'id5id', expires: 90, refreshInSeconds: 8 * 3600 }
        });
      }
      if (m.criteoId.enabled) mods.push({ name: 'criteo' });
      if (m.identityLink.enabled) {
        mods.push({
          name: 'identityLink',
          params: { pid: String(m.identityLink.pid) },
          storage: { type: 'html5', name: 'idl_env', expires: 15, refreshInSeconds: 1800 }
        });
      }
      if (m.uid2.enabled) mods.push({ name: 'uid2' });
      if (m.pubProvidedId.enabled) {
        mods.push({
          name: 'pubProvidedId',
          params: {
            eids: [{
              source: 'nestwise.example',
              uids: [{ id: 'nw-' + Math.abs(hash(navigator.userAgent)).toString(36), atype: 1 }]
            }]
          }
        });
      }
      if (mods.length) {
        pbCfg.userSync.userIds = mods;
        pbCfg.userSync.auctionDelay = cfg.userIds.auctionDelay;
      }
    }

    // ---- Server-side bidding ----------------------------------------
    if (cfg.s2s.enabled && cfg.s2s.bidders.length) {
      pbCfg.s2sConfig = [{
        accountId: cfg.s2s.accountId,
        bidders: cfg.s2s.bidders,
        defaultVendor: undefined,
        enabled: true,
        timeout: cfg.s2s.timeout,
        adapter: 'prebidServer',
        endpoint: { p1Consent: cfg.s2s.endpoint, noP1Consent: cfg.s2s.endpoint },
        syncEndpoint: { p1Consent: cfg.s2s.syncEndpoint, noP1Consent: cfg.s2s.syncEndpoint },
        allowUnknownBidderCodes: !!cfg.s2s.allowUnknownBidderCodes,
        extPrebid: cfg.s2s.extPrebid
      }];
    }

    // ---- First-party data -------------------------------------------
    if (cfg.fpd.enabled) {
      var ortb2Site = site.getOrtb2Site();
      ortb2Site.ext.data = Object.assign({}, ortb2Site.ext.data, cfg.fpd.extraSiteData);
      pbCfg.ortb2 = { site: ortb2Site };
      if (cfg.fpd.userSegments.length || cfg.fpd.userKeywords) {
        pbCfg.ortb2.user = {
          keywords: cfg.fpd.userKeywords || undefined,
          data: cfg.fpd.userSegments.length ? [{
            name: 'nestwise.example',
            ext: { segtax: 4 },
            segment: cfg.fpd.userSegments.map(function (s) { return { id: String(s) }; })
          }] : undefined
        };
      }
    }

    return pbCfg;
  }

  /**
   * Config combinations that are accepted by Prebid but quietly do nothing.
   * Worth surfacing loudly: silent no-ops are the expensive kind of bug in an
   * ad stack, because the page still looks fine.
   */
  function warnAboutSilentNoOps() {
    var bidCurrency = cfg.currency.bidCurrency;

    if (cfg.floors.enabled && !currencyConversionNeeded() && cfg.floors.currency !== bidCurrency) {
      log('config.warning', {
        issue: 'floors will not be enforced',
        why: 'floor currency is ' + cfg.floors.currency + ' but bids arrive in ' + bidCurrency +
          ' and no currency conversion is active, so Prebid cannot compare them',
        fix: 'set the floor currency to ' + bidCurrency
      });
    }

    if (currencyConversionNeeded()) {
      var from = cfg.currency.rates[bidCurrency];
      if (!from || typeof from[cfg.currency.adServerCurrency] !== 'number') {
        log('config.warning', {
          issue: 'bids cannot be converted and will be dropped',
          why: 'no rate is defined for ' + bidCurrency + ' → ' + cfg.currency.adServerCurrency,
          fix: 'add that pair to currency.rates, or enable live rates'
        });
      }
    }

    if (cfg.adServer.mode === 'gpt' && cfg.adServer.networkCode !== '19968336' && cfg.mock.enabled) {
      log('config.warning', {
        issue: 'slots may render empty against your own GAM network',
        why: 'mock CPMs are synthetic, so they only fill if network ' + cfg.adServer.networkCode +
          ' has hb_pb line items covering the mock CPM range',
        fix: 'check your line item setup, or switch the ad server to None to confirm bids are arriving'
      });
    }

    if (cfg.consent.tcfMode === 'static' && !cfg.consent.grantVendorConsent) {
      log('config.warning', {
        issue: 'every bidder will be dropped',
        why: 'static TCF consent is on with no vendor consent granted',
        fix: 'enable consent.grantVendorConsent unless you are testing enforcement'
      });
    }

    if (cfg.adServer.mode === 'gpt' && !cfg.adServer.disableInitialLoad) {
      log('config.warning', {
        issue: 'header bidding will lose most auctions',
        why: 'GPT initial load is not disabled, so slots request the ad server before bids are back',
        fix: 'enable adServer.disableInitialLoad'
      });
    }

    if (cfg.auction.failsafeTimeout <= cfg.auction.bidderTimeout) {
      log('config.warning', {
        issue: 'the failsafe will fire before bidders can respond',
        why: 'failsafeTimeout (' + cfg.auction.failsafeTimeout + 'ms) is not greater than bidderTimeout (' +
          cfg.auction.bidderTimeout + 'ms)',
        fix: 'raise failsafeTimeout above bidderTimeout'
      });
    }

    if (cfg.s2s.enabled && !cfg.s2s.bidders.length) {
      log('config.warning', {
        issue: 's2sConfig is not applied',
        why: 'server-side bidding is enabled but no bidders are routed to Prebid Server',
        fix: 'list bidder codes in s2s.bidders'
      });
    }
  }

  function hash(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return h;
  }

  /* ================================================================== *
   * Mock demand
   * ================================================================== */

  /**
   * Build Prebid `debugging.intercept` rules that answer bid requests locally.
   *
   * Rules are evaluated in order and the first match wins, so each enabled
   * bidder gets a rule that bids, followed by a catch-all that no-bids. Per
   * bidder latency is drawn once per page so the waterfall in the Lab looks
   * like a real one; per bid CPM is drawn at response time.
   */
  function mockRules() {
    var m = cfg.mock;
    var rules = [];

    enabledBidderCodes().forEach(function (code) {
      var willTimeout = rand() < m.timeoutRate;
      var delay = willTimeout
        ? cfg.auction.bidderTimeout + Math.round(between(200, 800))
        : Math.round(between(m.delayMinMs, m.delayMaxMs));

      rules.push({
        when: (function (bidderCode) {
          return function (bid) {
            return bid.bidder === bidderCode && rand() < m.fillRate;
          };
        })(code),
        then: {
          cpm: function () { return Math.round(between(m.cpmMin, m.cpmMax) * 100) / 100; },
          currency: cfg.currency.bidCurrency,
          netRevenue: true,
          ttl: 300,
          creativeId: function (bid) { return 'mock-' + bid.bidder + '-' + Math.floor(rand() * 1e6); },
          dealId: function () { return rand() < m.dealRate ? 'MOCK-PMP-' + Math.floor(rand() * 9000 + 1000) : undefined; },
          meta: {
            advertiserDomains: function (bid) { return [bid.bidder + '-advertiser.example']; },
            mediaType: function (bid) { return Object.keys(bid.mediaTypes || { banner: 1 })[0]; }
          }
        },
        options: { delay: delay, suppressWarnings: true }
      });
      log('mock.bidder', { bidder: code, delayMs: delay, willTimeout: willTimeout });
    });

    // Everything that did not match a bidding rule above is a no-bid.
    rules.push({ when: function () { return true; }, then: null, options: { delay: 20, suppressWarnings: true } });
    return rules;
  }

  function applyMockConfig() {
    if (cfg.mock.enabled) {
      window.pbjs.setConfig({ debugging: { enabled: true, intercept: mockRules() } });
      log('mock.enabled', {
        fillRate: cfg.mock.fillRate,
        cpm: [cfg.mock.cpmMin, cfg.mock.cpmMax],
        currency: cfg.currency.bidCurrency
      });
    } else {
      // Explicitly disable: the debugging module persists to sessionStorage and
      // would otherwise survive into a run where mock demand is off.
      window.pbjs.setConfig({ debugging: { enabled: false } });
    }
  }

  /* ================================================================== *
   * Event instrumentation
   * ================================================================== */

  var PBJS_EVENTS = [
    'auctionInit', 'auctionEnd', 'bidRequested', 'bidResponse', 'bidRejected',
    'noBid', 'bidTimeout', 'bidWon', 'setTargeting', 'bidderDone',
    'adRenderSucceeded', 'adRenderFailed'
  ];

  function auctionRecord(auctionId) {
    if (!state.auctions[auctionId]) {
      state.auctions[auctionId] = {
        id: auctionId,
        startedAt: now(),
        endedAt: null,
        adUnits: [],
        bids: [],
        timeouts: [],
        noBids: [],
        winners: [],
        reason: pendingAuctionReason
      };
    }
    return state.auctions[auctionId];
  }

  var pendingAuctionReason = 'init';

  function registerPbjsEvents() {
    PBJS_EVENTS.forEach(function (evt) {
      window.pbjs.onEvent(evt, function (payload) {
        try { handlePbjsEvent(evt, payload); } catch (e) { fail('event:' + evt, e); }
      });
    });
  }

  function handlePbjsEvent(evt, p) {
    switch (evt) {
      case 'auctionInit':
        auctionRecord(p.auctionId).adUnits = (p.adUnitCodes || []).slice();
        log('pbjs.auctionInit', { auctionId: short(p.auctionId), adUnits: p.adUnitCodes, timeout: p.timeout });
        break;

      case 'bidResponse':
        auctionRecord(p.auctionId).bids.push({
          bidder: p.bidderCode, adUnit: p.adUnitCode, cpm: p.cpm, currency: p.currency,
          // Present when the currency module converted the bid; lets the Lab
          // show what the bidder actually said alongside the settled value.
          originalCpm: p.originalCpm, originalCurrency: p.originalCurrency,
          size: p.size, ttr: p.timeToRespond, dealId: p.dealId, adId: p.adId,
          mediaType: p.mediaType, creativeId: p.creativeId
        });
        log('pbjs.bidResponse', {
          bidder: p.bidderCode, adUnit: p.adUnitCode,
          cpm: p.cpm + ' ' + p.currency, size: p.size, ms: p.timeToRespond
        });
        break;

      case 'bidRejected':
        log('pbjs.bidRejected', { bidder: p.bidderCode, adUnit: p.adUnitCode, cpm: p.cpm, reason: p.rejectionReason });
        break;

      case 'noBid':
        auctionRecord(p.auctionId).noBids.push({ bidder: p.bidder, adUnit: p.adUnitCode });
        break;

      case 'bidTimeout':
        (Array.isArray(p) ? p : [p]).forEach(function (b) {
          auctionRecord(b.auctionId).timeouts.push({ bidder: b.bidder, adUnit: b.adUnitCode });
          log('pbjs.bidTimeout', { bidder: b.bidder, adUnit: b.adUnitCode });
        });
        break;

      case 'auctionEnd':
        var rec = auctionRecord(p.auctionId);
        rec.endedAt = now();
        rec.durationMs = (p.auctionEnd && p.timestamp) ? (p.auctionEnd - p.timestamp) : null;
        log('pbjs.auctionEnd', {
          auctionId: short(p.auctionId), ms: rec.durationMs,
          bids: rec.bids.length, timeouts: rec.timeouts.length, noBids: rec.noBids.length
        });
        break;

      case 'bidWon':
        auctionRecord(p.auctionId).winners.push({
          bidder: p.bidderCode, adUnit: p.adUnitCode, cpm: p.cpm, currency: p.currency, size: p.size
        });
        markSlotByCode(p.adUnitCode, 'rendered');
        log('pbjs.bidWon', { bidder: p.bidderCode, adUnit: p.adUnitCode, cpm: p.cpm, size: p.size });
        break;

      case 'adRenderFailed':
        log('pbjs.adRenderFailed', { reason: p.reason, message: p.message, adId: p.adId });
        break;

      case 'adRenderSucceeded':
        log('pbjs.adRenderSucceeded', { adId: p.bid && p.bid.adId, adUnit: p.bid && p.bid.adUnitCode });
        break;

      default:
        break;
    }
  }

  function short(id) { return id ? String(id).slice(0, 8) : ''; }

  function markSlotByCode(code, status) {
    Object.keys(state.slots).forEach(function (name) {
      var s = state.slots[name];
      if (s.divId === code) {
        s.status = status;
        if (s.el) s.el.setAttribute('data-nw-state', status === 'rendered' ? 'filled' : status);
      }
    });
  }

  /* ================================================================== *
   * Google Ad Manager
   * ================================================================== */

  var gptReady = false;

  function initGpt(slots) {
    if (cfg.adServer.mode !== 'gpt') return;

    if (!document.querySelector('script[data-nw-gpt]')) {
      var s = document.createElement('script');
      s.async = true;
      s.src = 'https://securepubads.g.doubleclick.net/tag/js/gpt.js';
      s.setAttribute('data-nw-gpt', '1');
      document.head.appendChild(s);
    }

    window.googletag.cmd.push(function () {
      var pubads = window.googletag.pubads();

      if (!gptReady) {
        if (cfg.adServer.disableInitialLoad) pubads.disableInitialLoad();
        if (cfg.adServer.singleRequest) pubads.enableSingleRequest();
        if (cfg.adServer.collapseEmptyDivs) pubads.collapseEmptyDivs();
        if (cfg.adServer.centering) pubads.setCentering(true);
        if (cfg.adServer.enableLazyLoad) {
          pubads.enableLazyLoad({ fetchMarginPercent: 100, renderMarginPercent: 50, mobileScaling: 2.0 });
        }

        // Page-level key-values, exactly as a publisher would set them.
        var targeting = site.getPageTargeting();
        Object.keys(targeting).forEach(function (k) { pubads.setTargeting(k, String(targeting[k])); });

        if (cfg.adServer.ppid) pubads.setPublisherProvidedId(cfg.adServer.ppid);

        registerGptEvents(pubads);
        window.googletag.enableServices();
        gptReady = true;
        state.timings.gptReady = now();
      }

      slots.forEach(function (slot) {
        if (slot.gptSlot) return;
        var gptSlot = window.googletag.defineSlot(slot.gamPath, slot.sizes, slot.divId);
        if (!gptSlot) {
          fail('defineSlot', new Error('GPT refused slot ' + slot.name));
          return;
        }
        gptSlot.addService(window.googletag.pubads());
        gptSlot.setTargeting('nw_slot', slot.name);
        gptSlot.setTargeting('nw_pos', slot.atf ? 'atf' : 'btf');
        slot.gptSlot = gptSlot;
        window.googletag.display(slot.divId);
        log('gpt.slotDefined', { slot: slot.name, path: slot.gamPath, sizes: slot.sizes });
      });
    });
  }

  /**
   * Capture the full GPT lifecycle for every slot.
   *
   * This is the data Google's Publisher Console shows — line item, creative,
   * advertiser, yield group, fill state and the timing of each stage. Pulling
   * it in here means one panel answers both "did Prebid bid?" and "what did
   * GAM do with it?", which is where most header bidding investigations end up.
   */
  function registerGptEvents(pubads) {
    function slotOf(e) {
      var name = slotNameByDivId(e.slot.getSlotElementId());
      return name ? state.slots[name] : null;
    }

    pubads.addEventListener('slotRequested', function (e) {
      var s = slotOf(e);
      if (s) s.gpt.requestedAt = now();
      log('gpt.slotRequested', { slot: s && s.name, path: e.slot.getAdUnitPath() });
    });

    pubads.addEventListener('slotResponseReceived', function (e) {
      var s = slotOf(e);
      if (s) s.gpt.responseAt = now();
      log('gpt.slotResponseReceived', { slot: s && s.name });
    });

    pubads.addEventListener('slotRenderEnded', function (e) {
      var s = slotOf(e);
      log('gpt.slotRenderEnded', {
        slot: s && s.name,
        empty: e.isEmpty,
        size: e.size ? e.size.join('x') : null,
        lineItem: e.lineItemId,
        creative: e.creativeId,
        advertiser: e.advertiserId,
        campaign: e.campaignId,
        backfill: e.isBackfill
      });
      if (!s) return;
      s.gpt.renderEndedAt = now();
      s.gpt.renderCount++;
      // Everything slotRenderEnded carries, kept whole rather than sampled.
      s.gpt.render = {
        isEmpty: e.isEmpty,
        size: e.size ? e.size.join('x') : null,
        advertiserId: e.advertiserId,
        campaignId: e.campaignId,
        creativeId: e.creativeId,
        creativeTemplateId: e.creativeTemplateId,
        lineItemId: e.lineItemId,
        sourceAgnosticCreativeId: e.sourceAgnosticCreativeId,
        sourceAgnosticLineItemId: e.sourceAgnosticLineItemId,
        isBackfill: e.isBackfill,
        labelIds: e.labelIds,
        yieldGroupIds: e.yieldGroupIds,
        companyIds: e.companyIds,
        serviceName: e.serviceName,
        slotContentChanged: e.slotContentChanged
      };
      s.gpt.queryId = readQueryId(s);
      s.status = e.isEmpty ? 'empty' : 'rendered';
      s.el.setAttribute('data-nw-state', e.isEmpty ? 'empty' : 'filled');
    });

    pubads.addEventListener('slotOnload', function (e) {
      var s = slotOf(e);
      if (s) s.gpt.onloadAt = now();
      log('gpt.slotOnload', { slot: s && s.name });
    });

    pubads.addEventListener('impressionViewable', function (e) {
      var s = slotOf(e);
      if (s) {
        s.gpt.viewableAt = now();
        s.viewableAt = now();
      }
      log('gpt.impressionViewable', { slot: s && s.name });
    });

    pubads.addEventListener('slotVisibilityChanged', function (e) {
      var s = slotOf(e);
      if (s) s.gpt.inViewPercent = e.inViewPercentage;
    });
  }

  /**
   * The google_query_id for a slot — the identifier GAM support asks for. GPT
   * writes it onto the slot div, a parent, or the rendered iframe depending on
   * version, so check all three.
   */
  function readQueryId(slot) {
    try {
      if (slot.gptSlot && typeof slot.gptSlot.getEscapedQemQueryId === 'function') {
        var q = slot.gptSlot.getEscapedQemQueryId();
        if (q) return q;
      }
    } catch (e) { /* not available in this GPT build */ }

    var el = slot.el;
    return el.getAttribute('data-google-query-id') ||
      (el.parentElement && el.parentElement.getAttribute('data-google-query-id')) ||
      (el.querySelector('[data-google-query-id]') &&
        el.querySelector('[data-google-query-id]').getAttribute('data-google-query-id')) ||
      null;
  }

  /**
   * Snapshot of everything GPT will tell us right now, page level and per slot.
   * Read on demand rather than cached, because targeting and response info can
   * change between refreshes.
   */
  function getGptInfo() {
    if (cfg.adServer.mode !== 'gpt') {
      return { available: false, reason: 'Ad server mode is "none" — GPT is not loaded.' };
    }
    if (!window.googletag || typeof window.googletag.pubads !== 'function' || !gptReady) {
      return { available: false, reason: 'GPT has not finished loading.' };
    }

    var pubads = window.googletag.pubads();
    var info = {
      available: true,
      version: (typeof window.googletag.getVersion === 'function') ? window.googletag.getVersion() : null,
      correlator: null,
      initialLoadDisabled: null,
      singleRequest: cfg.adServer.singleRequest,
      networkCode: cfg.adServer.networkCode,
      ppid: cfg.adServer.ppid || null,
      pageTargeting: {},
      slots: []
    };

    try { info.correlator = pubads.getCorrelator(); } catch (e) { /* older GPT */ }
    try { info.initialLoadDisabled = pubads.isInitialLoadDisabled(); } catch (e) { /* older GPT */ }

    try {
      pubads.getTargetingKeys().forEach(function (k) {
        info.pageTargeting[k] = pubads.getTargeting(k).join(', ');
      });
    } catch (e) { /* ignore */ }

    Object.keys(state.slots).forEach(function (name) {
      var s = state.slots[name];
      if (!s.gptSlot) return;
      var row = {
        name: name,
        divId: s.divId,
        adUnitPath: s.gptSlot.getAdUnitPath(),
        inventoryPath: s.inventoryPath,
        sizes: (s.gptSlot.getSizes() || []).map(function (z) {
          return (z && typeof z.getWidth === 'function') ? z.getWidth() + 'x' + z.getHeight() : String(z);
        }),
        outOfPage: null,
        services: [],
        targeting: {},
        responseInformation: null,
        queryId: s.gpt.queryId || readQueryId(s),
        render: s.gpt.render,
        renderCount: s.gpt.renderCount,
        inViewPercent: s.gpt.inViewPercent,
        timings: {
          requested: s.gpt.requestedAt,
          responseReceived: s.gpt.responseAt,
          renderEnded: s.gpt.renderEndedAt,
          onload: s.gpt.onloadAt,
          viewable: s.gpt.viewableAt
        }
      };

      try { row.outOfPage = s.gptSlot.getOutOfPage(); } catch (e) { /* ignore */ }
      try {
        row.services = (s.gptSlot.getServices() || []).map(function (svc) {
          return typeof svc.getName === 'function' ? svc.getName() : 'service';
        });
      } catch (e) { /* ignore */ }
      try {
        s.gptSlot.getTargetingKeys().forEach(function (k) {
          row.targeting[k] = s.gptSlot.getTargeting(k).join(', ');
        });
      } catch (e) { /* ignore */ }
      try {
        if (typeof s.gptSlot.getResponseInformation === 'function') {
          row.responseInformation = s.gptSlot.getResponseInformation();
        }
      } catch (e) { /* ignore */ }

      info.slots.push(row);
    });

    return info;
  }

  function slotNameByDivId(divId) {
    var match = null;
    Object.keys(state.slots).forEach(function (name) {
      if (state.slots[name].divId === divId) match = name;
    });
    return match;
  }

  /** Fallback when Prebid never loads: let the ad server run unassisted. */
  function releaseAllToAdServer(reason) {
    if (cfg.adServer.mode !== 'gpt') return;
    log('adserver.releaseAll', { reason: reason });
    window.googletag.cmd.push(function () {
      window.googletag.pubads().refresh();
    });
  }

  /* ================================================================== *
   * Auctions
   * ================================================================== */

  function requestAuction(slots, reason) {
    if (!slots.length) return;

    var codes = slots.map(function (s) { return s.divId; });
    slots.forEach(function (s) {
      s.status = 'requested';
      s.auctionCount++;
      s.el.setAttribute('data-nw-state', 'requested');
    });

    pendingAuctionReason = reason;
    log('auction.request', { reason: reason, slots: slots.map(function (s) { return s.name; }), timeout: cfg.auction.bidderTimeout });

    var done = false;
    var startedAt = now();

    function complete(via) {
      if (done) return;
      done = true;
      log('auction.complete', { reason: reason, via: via, ms: now() - startedAt });
      slots.forEach(function (s) { if (s.status === 'requested') s.status = 'bids-back'; });
      sendToAdServer(slots, codes);
    }

    // Failsafe: never let a slow or broken bidder hold the ad server hostage.
    var failsafe = window.setTimeout(function () { complete('failsafe'); }, cfg.auction.failsafeTimeout);

    window.pbjs.que.push(function () {
      window.pbjs.requestBids({
        adUnitCodes: codes,
        timeout: cfg.auction.bidderTimeout,
        bidsBackHandler: function () {
          window.clearTimeout(failsafe);
          complete('bidsBackHandler');
        }
      });
    });
  }

  /**
   * Snapshot the key-values handed to the ad server. Taken at hand-off time
   * rather than read back later, because rendering consumes a bid and
   * getAdserverTargeting() would then report the runner-up.
   */
  function captureTargeting(codes) {
    try {
      var all = window.pbjs.getAdserverTargeting() || {};
      codes.forEach(function (code) {
        if (all[code] && Object.keys(all[code]).length) state.targeting[code] = all[code];
      });
    } catch (e) {
      fail('captureTargeting', e);
    }
  }

  function sendToAdServer(slots, codes) {
    if (cfg.adServer.mode === 'gpt') {
      window.pbjs.que.push(function () {
        // A failure setting targeting must not cost the impression: log it and
        // still release the slots, so the ad server serves without header bids
        // rather than the page sitting blank.
        try {
          window.pbjs.setTargetingForGPTAsync(codes);
          captureTargeting(codes);
          log('adserver.targetingSet', { slots: codes });
        } catch (e) {
          fail('setTargetingForGPTAsync', e);
        }
        window.googletag.cmd.push(function () {
          var gptSlots = slots.map(function (s) { return s.gptSlot; }).filter(Boolean);
          if (!gptSlots.length) return;
          window.googletag.pubads().refresh(gptSlots);
          log('adserver.refresh', { slots: slots.map(function (s) { return s.name; }) });
        });
      });
    } else {
      window.pbjs.que.push(function () { captureTargeting(codes); });
      renderWithoutAdServer(slots);
    }
  }

  /**
   * No-ad-server mode: render the highest bid straight into the slot div.
   * Isolates wrapper behaviour from ad server line item setup, which is the
   * fastest way to tell "no bids" apart from "bids that GAM did not use".
   */
  function renderWithoutAdServer(slots) {
    window.pbjs.que.push(function () {
      slots.forEach(function (slot) {
        var bids = window.pbjs.getHighestCpmBids(slot.divId);
        if (!bids || !bids.length) {
          slot.status = 'empty';
          slot.el.setAttribute('data-nw-state', 'empty');
          slot.el.textContent = 'No bid';
          log('render.noBid', { slot: slot.name });
          return;
        }
        var bid = bids[0];
        try {
          var iframe = document.createElement('iframe');
          iframe.frameBorder = '0';
          iframe.scrolling = 'no';
          iframe.marginHeight = 0;
          iframe.marginWidth = 0;
          iframe.style.border = '0';
          iframe.width = bid.width;
          iframe.height = bid.height;
          slot.el.innerHTML = '';
          slot.el.appendChild(iframe);
          var doc = iframe.contentWindow.document;
          window.pbjs.renderAd(doc, bid.adId);
          slot.status = 'rendered';
          slot.el.setAttribute('data-nw-state', 'filled');
          log('render.direct', { slot: slot.name, bidder: bid.bidderCode, cpm: bid.cpm, size: bid.width + 'x' + bid.height });
        } catch (e) {
          fail('renderAd:' + slot.name, e);
        }
      });
    });
  }

  /* ================================================================== *
   * Lazy loading and refresh
   * ================================================================== */

  var observer = null;

  function observeLazySlots(slots) {
    var lazy = slots.filter(function (s) { return s.lazy && cfg.lazyLoad.enabled; });
    var eager = slots.filter(function (s) { return !s.lazy || !cfg.lazyLoad.enabled; });

    if (eager.length) requestAuction(eager, 'initial');

    if (!lazy.length) return;

    if (!window.IntersectionObserver) {
      requestAuction(lazy, 'lazy-unsupported');
      return;
    }

    if (!observer) {
      observer = new IntersectionObserver(function (entries) {
        var due = [];
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var name = entry.target.getAttribute('data-nw-slot');
          var slot = state.slots[name];
          observer.unobserve(entry.target);
          if (slot && slot.status === 'pending') due.push(slot);
        });
        if (due.length) requestAuction(due, 'lazy');
      }, { rootMargin: cfg.lazyLoad.rootMargin, threshold: cfg.lazyLoad.threshold });
    }

    lazy.forEach(function (s) { observer.observe(s.el); });
    log('lazy.observing', { slots: lazy.map(function (s) { return s.name; }), rootMargin: cfg.lazyLoad.rootMargin });
  }

  var refreshTimer = null;

  function startRefreshTimer() {
    if (!cfg.refresh.enabled || refreshTimer) return;
    refreshTimer = window.setInterval(function () {
      var due = Object.keys(state.slots).map(function (n) { return state.slots[n]; })
        .filter(function (s) {
          if (!s.refreshable) return false;
          if (s.refreshCount >= cfg.refresh.maxRefreshes) return false;
          if (s.status !== 'rendered' && s.status !== 'empty') return false;
          if (cfg.refresh.requireViewable && !isViewable(s)) return false;
          return true;
        });
      if (!due.length) return;
      due.forEach(function (s) { s.refreshCount++; });
      requestAuction(due, 'refresh');
    }, cfg.refresh.intervalSec * 1000);
    log('refresh.started', { everySec: cfg.refresh.intervalSec, max: cfg.refresh.maxRefreshes });
  }

  function isViewable(slot) {
    if (slot.viewableAt != null) return true;   // GPT told us it was seen
    var r = slot.el.getBoundingClientRect();
    var vh = window.innerHeight || document.documentElement.clientHeight;
    var visible = Math.min(r.bottom, vh) - Math.max(r.top, 0);
    return visible > 0 && visible >= r.height * 0.5;
  }

  /* ================================================================== *
   * Boot
   * ================================================================== */

  function addAdUnitsFor(slots, callback) {
    window.pbjs.que.push(function () {
      var units = slots.map(buildAdUnit);
      window.pbjs.addAdUnits(units);
      log('prebid.adUnitsAdded', units.map(function (u) {
        return { code: u.code, bidders: u.bids.map(function (b) { return b.bidder; }) };
      }));
      if (callback) callback();
    });
  }

  function start() {
    var slots = discoverSlots(document);
    if (!slots.length) {
      log('wrapper.noSlots');
      return;
    }
    log('wrapper.init', {
      page: state.pageType, device: state.device,
      slots: slots.map(function (s) { return s.name; }),
      bidders: enabledBidderCodes(),
      adServer: cfg.adServer.mode,
      network: cfg.adServer.mode === 'gpt' ? cfg.adServer.networkCode : null,
      currency: cfg.currency.bidCurrency +
        (currencyConversionNeeded() ? ' → ' + cfg.currency.adServerCurrency : ''),
      mock: cfg.mock.enabled
    });
    warnAboutSilentNoOps();

    initGpt(slots);

    loadPrebid(function () {
      window.pbjs.setConfig(buildPrebidConfig());
      log('prebid.configured', window.pbjs.getConfig());
      applyMockConfig();
      registerPbjsEvents();

      if (cfg.analytics.enabled && cfg.analytics.provider) {
        try {
          window.pbjs.enableAnalytics([{ provider: cfg.analytics.provider, options: cfg.analytics.options }]);
          log('prebid.analyticsEnabled', { provider: cfg.analytics.provider });
        } catch (e) {
          fail('enableAnalytics', e);
        }
      }

      state.timings.configured = now();
      addAdUnitsFor(slots, function () {
        observeLazySlots(slots);
        startRefreshTimer();
      });
    });
  }

  /* ================================================================== *
   * Public API
   * ================================================================== */

  var api = {
    config: cfg,
    getState: function () { return state; },

    /** Everything GPT exposes, page level and per slot. Read on demand. */
    getGptInfo: getGptInfo,

    /** Register slots added to the DOM after boot (infinite feeds, SPA routes). */
    addSlots: function (names) {
      var slots = discoverSlots(document).filter(function (s) {
        return !names || names.indexOf(s.name) !== -1;
      });
      if (!slots.length) return;
      log('wrapper.addSlots', slots.map(function (s) { return s.name; }));
      initGpt(slots);
      addAdUnitsFor(slots, function () { observeLazySlots(slots); });
    },

    /** Force a fresh auction for named slots (or all refreshable slots). */
    refreshSlots: function (names) {
      var slots = Object.keys(state.slots)
        .map(function (n) { return state.slots[n]; })
        .filter(function (s) { return names ? names.indexOf(s.name) !== -1 : s.refreshable; });
      if (!slots.length) return;
      slots.forEach(function (s) { s.refreshCount++; });
      requestAuction(slots, 'manual');
    },

    /** Persist a config and reload so it applies from the very first request. */
    applyConfig: function (next) {
      window.NW.config.save(next);
      window.location.reload();
    },

    onEvent: function (fn) {
      listeners.push(fn);
      return function () { listeners = listeners.filter(function (f) { return f !== fn; }); };
    },

    /** Convenience for the console: NW.wrapper.summary() */
    summary: function () {
      return Object.keys(state.auctions).map(function (id) {
        var a = state.auctions[id];
        return {
          auction: short(id), reason: a.reason, ms: a.durationMs,
          bids: a.bids.length, timeouts: a.timeouts.length, winners: a.winners.length,
          topCpm: a.bids.reduce(function (m, b) { return Math.max(m, b.cpm || 0); }, 0)
        };
      });
    }
  };

  start();
  return api;
})();
