/**
 * Slot inventory.
 *
 * One entry per ad position on the site. The wrapper turns each entry into a
 * Prebid ad unit and (when the GAM ad server is enabled) a GPT slot.
 *
 * Sizes are declared per device band so a phone never requests a 970x250. The
 * wrapper picks the band once at init using `matchMedia`, which mirrors how
 * most publishers do responsive header bidding — the alternative, Prebid's
 * global `sizeConfig`, is available as a toggle in the Lab.
 *
 * GAM paths use Prebid's own public test ad units (/19968336/header-bid-tag-*).
 * Those units carry Prebid price-priority line items, so a test bid can
 * genuinely win and render. Point `gamPath` at your own network when you move
 * this to real inventory.
 */
window.NW = window.NW || {};
window.NW.slots = (function () {
  'use strict';

  var GAM_NETWORK = '/19968336';

  var DEFS = [
    {
      name: 'leaderboard-top',
      label: 'Top leaderboard',
      gamPath: GAM_NETWORK + '/header-bid-tag-1',
      pages: ['home', 'search', 'property'],
      atf: true,
      lazy: false,           // above the fold: request immediately
      refreshable: true,
      floor: 0.60,
      sizes: {
        desktop: [[970, 250], [970, 90], [728, 90]],
        tablet: [[728, 90], [468, 60]],
        mobile: [[320, 50], [320, 100], [300, 250]]
      }
    },
    {
      name: 'mrec-rail-1',
      label: 'Rail MREC (upper)',
      gamPath: GAM_NETWORK + '/header-bid-tag-0',
      pages: ['home', 'search', 'property'],
      atf: true,
      lazy: false,
      refreshable: true,
      floor: 0.75,
      sizes: {
        desktop: [[300, 250], [300, 600]],
        tablet: [[300, 250]],
        mobile: []           // rail is not rendered on mobile
      }
    },
    {
      name: 'halfpage-rail-2',
      label: 'Rail half page (lower)',
      gamPath: GAM_NETWORK + '/header-bid-tag-0',
      pages: ['home', 'search', 'property'],
      atf: false,
      lazy: true,
      refreshable: true,
      floor: 0.50,
      sizes: {
        desktop: [[300, 600], [300, 250]],
        tablet: [[300, 250]],
        mobile: []
      }
    },
    {
      name: 'billboard-mid',
      label: 'Mid-content billboard',
      gamPath: GAM_NETWORK + '/header-bid-tag-1',
      pages: ['home'],
      atf: false,
      lazy: true,
      refreshable: true,
      floor: 0.40,
      sizes: {
        desktop: [[970, 250], [728, 90]],
        tablet: [[728, 90]],
        mobile: [[300, 250], [320, 50]]
      }
    },
    {
      name: 'mrec-in-article',
      label: 'In-article MREC',
      gamPath: GAM_NETWORK + '/header-bid-tag-0',
      pages: ['property'],
      atf: false,
      lazy: true,
      refreshable: true,
      floor: 0.45,
      sizes: {
        desktop: [[300, 250]],
        tablet: [[300, 250]],
        mobile: [[300, 250], [320, 50]]
      }
    },
    {
      name: 'outstream-video',
      label: 'Outstream video',
      gamPath: GAM_NETWORK + '/header-bid-tag-0',
      pages: ['property'],
      atf: false,
      lazy: true,
      refreshable: false,
      floor: 1.20,
      mediaType: 'video',
      video: {
        context: 'outstream',
        playerSize: [[640, 360]],
        mimes: ['video/mp4'],
        protocols: [2, 3, 5, 6, 7, 8],
        api: [1, 2],
        maxduration: 30,
        minduration: 5,
        linearity: 1,
        placement: 4,
        plcmt: 4,
        skip: 1
      },
      sizes: { desktop: [[640, 360]], tablet: [[640, 360]], mobile: [[300, 169]] }
    },
    {
      name: 'leaderboard-bottom',
      label: 'Bottom leaderboard',
      gamPath: GAM_NETWORK + '/header-bid-tag-1',
      pages: ['home', 'search', 'property'],
      atf: false,
      lazy: true,
      refreshable: true,
      floor: 0.30,
      sizes: {
        desktop: [[728, 90], [970, 90]],
        tablet: [[728, 90]],
        mobile: [[320, 50], [300, 250]]
      }
    },
    {
      /* Template for the dynamically created search-results in-feed slots.
         Matched by prefix; the wrapper clones it for infeed-1, infeed-2, ... */
      name: 'infeed',
      template: true,
      label: 'In-feed MREC',
      gamPath: GAM_NETWORK + '/header-bid-tag-0',
      pages: ['search'],
      atf: false,
      lazy: true,
      refreshable: true,
      floor: 0.35,
      sizes: {
        desktop: [[300, 250]],
        tablet: [[300, 250]],
        mobile: [[300, 250], [320, 50]]
      }
    }
  ];

  var byName = {};
  DEFS.forEach(function (d) { byName[d.name] = d; });

  /** Which device band the current viewport falls into. */
  function device() {
    var w = window.innerWidth || document.documentElement.clientWidth;
    if (w >= 1024) return 'desktop';
    if (w >= 760) return 'tablet';
    return 'mobile';
  }

  /**
   * Resolve a DOM slot name (e.g. "infeed-3") to a concrete definition for the
   * current page and device. Returns null when the slot has no sizes on this
   * device, which is the signal not to create an ad unit at all.
   */
  function resolve(name, pageType, deviceBand) {
    var def = byName[name];
    if (!def) {
      var base = name.replace(/-\d+$/, '');
      def = byName[base];
      if (!def || !def.template) return null;
    }
    if (def.pages.indexOf(pageType) === -1) return null;

    var sizes = (def.sizes && def.sizes[deviceBand]) || [];
    if (!sizes.length) return null;

    return {
      name: name,
      label: def.label,
      gamPath: def.gamPath,
      divId: 'gpt-ad-' + name,
      pageType: pageType,
      device: deviceBand,
      atf: !!def.atf,
      lazy: !!def.lazy,
      refreshable: def.refreshable !== false,
      floor: def.floor,
      mediaType: def.mediaType || 'banner',
      video: def.video || null,
      sizes: sizes.map(function (s) { return [s[0], s[1]]; })
    };
  }

  return {
    definitions: DEFS,
    byName: byName,
    device: device,
    resolve: resolve
  };
})();
