/**
 * Bidder catalogue.
 *
 * Each entry describes one demand partner: its Prebid bidder code, which
 * params it needs, and how to derive those params for a given slot. Params
 * below are the public test/demo credentials published in the Prebid.js
 * integration examples — they return bids from the bidders' test endpoints and
 * are worthless for real monetisation. Swap them for your own IDs before
 * pointing this at anything that matters.
 *
 * `paramsFor(slot, ctx)` receives the resolved slot definition and page context
 * so a bidder can vary placement IDs per position, which is what a real wrapper
 * has to do.
 */
window.NW = window.NW || {};
window.NW.bidders = (function () {
  'use strict';

  /**
   * Map a wrapper slot name to a stable per-position integer, so bidders that
   * key on numeric placements get a different value per slot instead of every
   * slot sharing one ID.
   */
  function positionIndex(slot) {
    var order = ['leaderboard-top', 'mrec-rail-1', 'halfpage-rail-2', 'billboard-mid',
      'mrec-in-article', 'outstream-video', 'leaderboard-bottom'];
    var i = order.indexOf(slot.name);
    if (i >= 0) return i;
    var m = /(\d+)$/.exec(slot.name);
    return order.length + (m ? parseInt(m[1], 10) : 0);
  }

  var CATALOGUE = {
    appnexus: {
      code: 'appnexus',
      label: 'AppNexus / Xandr',
      gvlid: 32,
      docs: 'https://docs.prebid.org/dev-docs/bidders/appnexus.html',
      // 13144370 is the long-standing AppNexus test placement: it always bids.
      fields: [{ key: 'placementId', label: 'Placement ID', default: '13144370' }],
      supports: ['banner', 'video'],
      paramsFor: function (slot, cfg) {
        return {
          placementId: Number(cfg.placementId) || 13144370,
          keywords: { nw_slot: [slot.name], nw_page: [slot.pageType] }
        };
      }
    },

    rubicon: {
      code: 'rubicon',
      label: 'Magnite / Rubicon',
      gvlid: 52,
      docs: 'https://docs.prebid.org/dev-docs/bidders/rubicon.html',
      fields: [
        { key: 'accountId', label: 'Account ID', default: '14062' },
        { key: 'siteId', label: 'Site ID', default: '70608' },
        { key: 'zoneId', label: 'Zone ID', default: '498816' }
      ],
      supports: ['banner', 'video'],
      paramsFor: function (slot, cfg) {
        return {
          accountId: Number(cfg.accountId),
          siteId: Number(cfg.siteId),
          zoneId: Number(cfg.zoneId),
          position: slot.atf ? 'atf' : 'btf',
          inventory: { slot: [slot.name], page: [slot.pageType] }
        };
      }
    },

    pubmatic: {
      code: 'pubmatic',
      label: 'PubMatic',
      gvlid: 76,
      docs: 'https://docs.prebid.org/dev-docs/bidders/pubmatic.html',
      fields: [
        { key: 'publisherId', label: 'Publisher ID', default: '156276' },
        { key: 'adSlot', label: 'Ad slot prefix', default: 'nestwise' }
      ],
      supports: ['banner', 'video'],
      paramsFor: function (slot, cfg) {
        return {
          publisherId: String(cfg.publisherId),
          adSlot: cfg.adSlot + '_' + slot.name,
          pmzoneid: slot.pageType
        };
      }
    },

    ix: {
      code: 'ix',
      label: 'Index Exchange',
      gvlid: 10,
      docs: 'https://docs.prebid.org/dev-docs/bidders/ix.html',
      fields: [{ key: 'siteId', label: 'Site ID', default: '300' }],
      supports: ['banner', 'video'],
      paramsFor: function (slot, cfg) {
        return { siteId: String(cfg.siteId) };
      }
    },

    criteo: {
      code: 'criteo',
      label: 'Criteo',
      gvlid: 91,
      docs: 'https://docs.prebid.org/dev-docs/bidders/criteo.html',
      fields: [{ key: 'networkId', label: 'Network ID', default: '4948' }],
      supports: ['banner'],
      paramsFor: function (slot, cfg) {
        return { networkId: Number(cfg.networkId) };
      }
    },

    openx: {
      code: 'openx',
      label: 'OpenX',
      gvlid: 69,
      docs: 'https://docs.prebid.org/dev-docs/bidders/openx.html',
      fields: [
        { key: 'delDomain', label: 'Delivery domain', default: 'test-qa-d.openx.net' },
        { key: 'unit', label: 'Ad unit ID', default: '540141567' }
      ],
      supports: ['banner', 'video'],
      paramsFor: function (slot, cfg) {
        return { unit: String(cfg.unit), delDomain: cfg.delDomain };
      }
    },

    triplelift: {
      code: 'triplelift',
      label: 'TripleLift',
      gvlid: 28,
      docs: 'https://docs.prebid.org/dev-docs/bidders/triplelift.html',
      fields: [{ key: 'inventoryCode', label: 'Inventory code', default: 'testPrebid_pbjs' }],
      supports: ['banner'],
      paramsFor: function (slot, cfg) {
        return { inventoryCode: cfg.inventoryCode };
      }
    },

    sovrn: {
      code: 'sovrn',
      label: 'Sovrn',
      gvlid: 13,
      docs: 'https://docs.prebid.org/dev-docs/bidders/sovrn.html',
      fields: [{ key: 'tagid', label: 'Tag ID', default: '403370' }],
      supports: ['banner'],
      paramsFor: function (slot, cfg) {
        return { tagid: String(cfg.tagid) };
      }
    },

    medianet: {
      code: 'medianet',
      label: 'Media.net',
      gvlid: 142,
      docs: 'https://docs.prebid.org/dev-docs/bidders/medianet.html',
      fields: [{ key: 'cid', label: 'Customer ID', default: '8CUV090MC' }],
      supports: ['banner'],
      paramsFor: function (slot, cfg) {
        return { cid: cfg.cid, crid: String(700000000 + positionIndex(slot)) };
      }
    },

    smartadserver: {
      code: 'smartadserver',
      label: 'Equativ / Smart',
      gvlid: 45,
      docs: 'https://docs.prebid.org/dev-docs/bidders/smartadserver.html',
      fields: [
        { key: 'siteId', label: 'Site ID', default: '207435' },
        { key: 'pageId', label: 'Page ID', default: '896536' },
        { key: 'formatId', label: 'Format ID', default: '62913' },
        { key: 'networkId', label: 'Network ID', default: '73' }
      ],
      supports: ['banner', 'video'],
      paramsFor: function (slot, cfg) {
        return {
          siteId: Number(cfg.siteId), pageId: Number(cfg.pageId),
          formatId: Number(cfg.formatId), networkId: Number(cfg.networkId)
        };
      }
    }
  };

  return {
    catalogue: CATALOGUE,
    codes: Object.keys(CATALOGUE),
    positionIndex: positionIndex,
    /** Default field values for a bidder, used to seed config. */
    defaultParams: function (code) {
      var out = {};
      (CATALOGUE[code].fields || []).forEach(function (f) { out[f.key] = f.default; });
      return out;
    }
  };
})();
