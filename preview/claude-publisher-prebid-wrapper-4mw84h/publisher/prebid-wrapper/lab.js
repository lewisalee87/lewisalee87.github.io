/**
 * Prebid Lab — an in-page console for the Nestwise wrapper.
 *
 * Two halves:
 *   - Editors that mutate a working copy of NW.config. Most Prebid settings
 *     only take effect from the first auction, so "Apply & reload" persists the
 *     working copy to localStorage and reloads. Anything that can be changed
 *     live (running an auction, adding slots) acts immediately.
 *   - Read-outs driven by the wrapper's event stream: slot states, per-auction
 *     bid waterfalls, targeting keys and a raw log.
 *
 * Open with the floating button, the "Prebid Lab" nav button, or Ctrl+Shift+P.
 */
(function () {
  'use strict';

  var NW = window.NW;
  var cfgLib = NW.config;
  var wrapper = NW.wrapper;
  var biddersLib = NW.bidders;

  /** Working copy: edited freely, only persisted when the user applies it. */
  var work = cfgLib.clone(cfgLib.current);

  /* ------------------------------------------------------------------ *
   * Small DOM helpers
   * ------------------------------------------------------------------ */

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') node.textContent = attrs[k];
      else if (k === 'html') node.innerHTML = attrs[k];
      else if (k.indexOf('on') === 0 && typeof attrs[k] === 'function') node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) node.appendChild(c); });
    return node;
  }

  function get(obj, path) {
    return path.split('.').reduce(function (o, k) { return o == null ? o : o[k]; }, obj);
  }

  function set(obj, path, value) {
    var parts = path.split('.');
    var last = parts.pop();
    var target = parts.reduce(function (o, k) {
      if (o[k] == null) o[k] = {};
      return o[k];
    }, obj);
    target[last] = value;
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function fmt(v) {
    if (v === null || v === undefined) return '';
    if (typeof v === 'object') {
      try { return JSON.stringify(v); } catch (e) { return String(v); }
    }
    return String(v);
  }

  /* ------------------------------------------------------------------ *
   * Field builders — each returns a labelled row bound to `work`
   * ------------------------------------------------------------------ */

  function row(labelText, control, hint) {
    var label = el('label', { text: labelText });
    if (hint) label.appendChild(el('small', { text: hint }));
    return el('div', { class: 'pblab__row' }, [label, control]);
  }

  function toggle(path, labelText, hint) {
    var input = el('input', { type: 'checkbox' });
    input.checked = !!get(work, path);
    input.addEventListener('change', function () { set(work, path, input.checked); markDirty(); });
    return row(labelText, input, hint);
  }

  function number(path, labelText, hint, step) {
    var input = el('input', { type: 'number', step: step || 1, value: get(work, path) });
    input.addEventListener('input', function () { set(work, path, Number(input.value)); markDirty(); });
    return row(labelText, input, hint);
  }

  function text(path, labelText, hint) {
    var input = el('input', { type: 'text', value: fmt(get(work, path)) });
    input.addEventListener('input', function () { set(work, path, input.value); markDirty(); });
    return row(labelText, input, hint);
  }

  function select(path, labelText, options, hint) {
    var sel = el('select', {});
    options.forEach(function (o) {
      var value = Array.isArray(o) ? o[0] : o;
      var label = Array.isArray(o) ? o[1] : o;
      sel.appendChild(el('option', { value: value, text: label }));
    });
    sel.value = String(get(work, path));
    sel.addEventListener('change', function () { set(work, path, sel.value); markDirty(); });
    return row(labelText, sel, hint);
  }

  function csv(path, labelText, hint) {
    var current = get(work, path) || [];
    var input = el('input', { type: 'text', value: current.join(', ') });
    input.addEventListener('input', function () {
      set(work, path, input.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean));
      markDirty();
    });
    return row(labelText, input, hint);
  }

  /**
   * The ad unit path a slot would request under the working config — shown as
   * placeholder text so the effect of the network code and template is visible
   * before you apply anything.
   */
  function resolvedPathFor(def) {
    var ad = work.adServer;
    var network = String(ad.networkCode || '').replace(/^\//, '');
    if (ad.adUnitPathTemplate) {
      return ad.adUnitPathTemplate
        .replace(/\{network\}/g, network)
        .replace(/\{slot\}/g, def.name)
        .replace(/\{page\}/g, NW.site.pageType);
    }
    return network ? def.gamPath.replace(/^\/\d+/, '/' + network) : def.gamPath;
  }

  /* ------------------------------------------------------------------ *
   * Panels
   * ------------------------------------------------------------------ */

  function panelSetup() {
    var p = el('div', { class: 'pblab__panel', 'data-panel': 'setup' });

    p.appendChild(el('h4', { text: 'Prebid.js' }));
    p.appendChild(text('prebid.version', 'Version', 'Any npm version, e.g. 11.28.0 or 9.53.5'));
    p.appendChild(text('prebid.url', 'Custom build URL', 'Blank = jsDelivr all-modules build'));
    p.appendChild(toggle('prebid.debug', 'Prebid debug logging'));

    p.appendChild(el('h4', { text: 'Auction' }));
    p.appendChild(number('auction.bidderTimeout', 'Bidder timeout (ms)', 'Bids arriving later are discarded', 50));
    p.appendChild(number('auction.failsafeTimeout', 'Failsafe timeout (ms)', 'Hard stop before the ad server is called', 100));
    p.appendChild(select('auction.priceGranularity', 'Price granularity',
      ['low', 'medium', 'high', 'auto', 'dense', 'custom']));
    p.appendChild(select('auction.bidderSequence', 'Bidder sequence', ['random', 'fixed']));
    p.appendChild(toggle('auction.sendAllBids', 'Send all bids', 'Sets hb_pb_<bidder> keys, not just the winner'));
    p.appendChild(toggle('auction.useBidCache', 'Use bid cache', 'Reuse unexpired bids on refresh'));
    p.appendChild(toggle('auction.targetingControls.alwaysIncludeDeals', 'Always include deals'));
    p.appendChild(number('auction.maxRequestsPerOrigin', 'Max requests per origin', null, 1));

    p.appendChild(el('h4', { text: 'Ad server' }));
    p.appendChild(select('adServer.mode', 'Mode', [
      ['gpt', 'Google Ad Manager (GPT)'],
      ['none', 'None — render winner directly']
    ], 'Switch to "none" to test the wrapper without GAM line items'));
    p.appendChild(toggle('adServer.singleRequest', 'GPT single request (SRA)'));
    p.appendChild(toggle('adServer.disableInitialLoad', 'Disable initial load', 'Required for header bidding'));
    p.appendChild(toggle('adServer.collapseEmptyDivs', 'Collapse empty divs'));
    p.appendChild(toggle('adServer.gptPreAuction', 'gptPreAuction module', 'Derives GPIDs from the GAM path'));
    p.appendChild(toggle('adServer.enableLazyLoad', 'GPT native lazy load'));

    p.appendChild(el('h4', { text: 'GAM account' }));
    p.appendChild(el('p', {
      class: 'pblab__hint',
      text: 'Network code only, no slash. The default is Prebid\'s public test network, whose ad units ' +
        'carry hb_pb line items. Point it at your own network to send GPT requests to your account — ' +
        'slots will only fill if that network has matching line items.'
    }));
    p.appendChild(text('adServer.networkCode', 'Network code'));
    p.appendChild(text('adServer.adUnitPathTemplate', 'Path template',
      'Blank keeps the slots.js paths with the network swapped. Tokens: {network} {slot} {page}'));
    p.appendChild(text('adServer.ppid', 'Publisher provided ID'));

    p.appendChild(el('h4', { text: 'Per-slot ad unit paths' }));
    p.appendChild(el('p', {
      class: 'pblab__hint',
      text: 'Overrides both of the above for one position. Leave blank to inherit.'
    }));
    NW.slots.definitions.forEach(function (def) {
      var input = el('input', {
        type: 'text',
        value: (work.adServer.slotPaths && work.adServer.slotPaths[def.name]) || '',
        placeholder: resolvedPathFor(def)
      });
      input.addEventListener('input', function () {
        if (!work.adServer.slotPaths) work.adServer.slotPaths = {};
        if (input.value) work.adServer.slotPaths[def.name] = input.value;
        else delete work.adServer.slotPaths[def.name];
        markDirty();
      });
      p.appendChild(row(def.name + (def.template ? ' (template)' : ''), input));
    });

    p.appendChild(el('h4', { text: 'Loading behaviour' }));
    p.appendChild(toggle('lazyLoad.enabled', 'Wrapper lazy load', 'Auction starts as a slot nears the viewport'));
    p.appendChild(text('lazyLoad.rootMargin', 'Lazy root margin'));
    p.appendChild(toggle('refresh.enabled', 'Auto refresh'));
    p.appendChild(number('refresh.intervalSec', 'Refresh interval (s)', null, 5));
    p.appendChild(number('refresh.maxRefreshes', 'Max refreshes per slot', null, 1));
    p.appendChild(toggle('refresh.requireViewable', 'Only refresh viewable slots'));

    p.appendChild(el('h4', { text: 'Currency' }));
    p.appendChild(el('p', {
      class: 'pblab__hint',
      text: 'Prebid\'s currency module switches on by itself when these two differ, so there is no ' +
        'separate toggle to leave in the wrong position.'
    }));
    p.appendChild(select('currency.bidCurrency', 'Bid currency', ['USD', 'AUD'],
      'What bidders and mock demand respond in'));
    p.appendChild(select('currency.adServerCurrency', 'Ad server currency', ['USD', 'AUD'],
      'What the auction settles in, and what hb_pb carries'));
    p.appendChild(number('currency.rates.USD.AUD', 'Rate USD → AUD', null, 0.01));
    p.appendChild(number('currency.rates.AUD.USD', 'Rate AUD → USD', null, 0.01));
    p.appendChild(toggle('currency.useLiveRates', 'Fetch live rates',
      'Off uses the static rates above, so runs stay comparable'));
    p.appendChild(number('currency.granularityMultiplier', 'Granularity multiplier',
      'Scales price buckets when the ad server currency is not USD', 0.1));

    p.appendChild(el('h4', { text: 'Mock demand' }));
    p.appendChild(el('p', {
      class: 'pblab__hint',
      text: 'Answers bid requests locally via Prebid\'s debugging module. Turn off to call the real bidder test endpoints.'
    }));
    p.appendChild(toggle('mock.enabled', 'Mock bid responses'));
    p.appendChild(number('mock.fillRate', 'Fill rate (0-1)', null, 0.05));
    p.appendChild(number('mock.cpmMin', 'Min CPM', null, 0.05));
    p.appendChild(number('mock.cpmMax', 'Max CPM', null, 0.05));
    p.appendChild(number('mock.delayMinMs', 'Min response delay (ms)', null, 10));
    p.appendChild(number('mock.delayMaxMs', 'Max response delay (ms)', null, 10));
    p.appendChild(number('mock.timeoutRate', 'Timeout rate (0-1)', 'Chance a bidder blows the timeout', 0.05));
    p.appendChild(number('mock.dealRate', 'Deal rate (0-1)', null, 0.05));
    p.appendChild(number('mock.seed', 'Random seed', '0 = non-deterministic', 1));

    return p;
  }

  function panelBidders() {
    var p = el('div', { class: 'pblab__panel', 'data-panel': 'bidders' });
    p.appendChild(el('p', {
      class: 'pblab__hint',
      html: 'Params below are the public test credentials from the Prebid.js examples. ' +
        'Replace them with your own before pointing this at live inventory.'
    }));

    biddersLib.codes.forEach(function (code) {
      var def = biddersLib.catalogue[code];
      var enabled = el('input', { type: 'checkbox' });
      enabled.checked = !!work.bidders[code].enabled;
      enabled.addEventListener('change', function () {
        work.bidders[code].enabled = enabled.checked;
        markDirty();
      });
      enabled.addEventListener('click', function (e) { e.stopPropagation(); });

      var body = el('div', { class: 'pblab__bidder__body' });
      (def.fields || []).forEach(function (f) {
        body.appendChild(text('bidders.' + code + '.params.' + f.key, f.label));
      });
      body.appendChild(el('div', {
        class: 'pblab__row',
        html: '<label>Supports<small>' + def.supports.join(', ') + ' · GVL ' + def.gvlid + '</small></label>'
      }));

      var summary = el('summary', {}, [
        enabled,
        el('b', { text: def.label }),
        el('a', { href: def.docs, target: '_blank', rel: 'noopener', text: 'docs' })
      ]);
      p.appendChild(el('details', { class: 'pblab__bidder' }, [summary, body]));
    });

    p.appendChild(el('h4', { text: 'Server-side (Prebid Server)' }));
    p.appendChild(toggle('s2s.enabled', 'Enable s2sConfig'));
    p.appendChild(csv('s2s.bidders', 'Server-side bidders', 'Bidder codes routed via Prebid Server'));
    p.appendChild(text('s2s.accountId', 'Account ID'));
    p.appendChild(text('s2s.endpoint', 'Auction endpoint'));
    p.appendChild(number('s2s.timeout', 'S2S timeout (ms)', null, 50));

    return p;
  }

  function panelPrivacy() {
    var p = el('div', { class: 'pblab__panel', 'data-panel': 'privacy' });

    p.appendChild(el('h4', { text: 'Consent' }));
    p.appendChild(select('consent.tcfMode', 'TCF v2', [
      ['off', 'Off'], ['static', 'Static string (no CMP)'], ['iab', 'Real CMP (__tcfapi)']
    ], 'Static injects a fixed consent string, so no CMP is needed'));
    p.appendChild(toggle('consent.gdprApplies', 'gdprApplies'));
    p.appendChild(toggle('consent.grantVendorConsent', 'Grant vendor consent',
      'Off = watch TCF enforcement drop bidders from the auction'));
    p.appendChild(number('consent.timeout', 'CMP timeout (ms)', null, 100));
    p.appendChild(select('consent.uspMode', 'US Privacy', [['off', 'Off'], ['static', 'Static'], ['iab', 'Real CMP']]));
    p.appendChild(text('consent.uspString', 'USP string'));
    p.appendChild(select('consent.gppMode', 'GPP', [['off', 'Off'], ['static', 'Static'], ['iab', 'Real CMP']]));
    p.appendChild(text('consent.gppString', 'GPP string'));
    p.appendChild(csv('consent.gppSid', 'GPP applicable sections'));

    p.appendChild(el('h4', { text: 'User ID modules' }));
    p.appendChild(toggle('userIds.enabled', 'Enable userId module'));
    p.appendChild(number('userIds.auctionDelay', 'Auction delay (ms)', 'How long the auction waits for IDs', 10));
    p.appendChild(number('userIds.syncDelay', 'Sync delay (ms)', null, 100));
    p.appendChild(toggle('userIds.modules.sharedId.enabled', 'SharedID / pubcid'));
    p.appendChild(toggle('userIds.modules.id5Id.enabled', 'ID5'));
    p.appendChild(text('userIds.modules.id5Id.partner', 'ID5 partner ID'));
    p.appendChild(toggle('userIds.modules.criteoId.enabled', 'Criteo ID'));
    p.appendChild(toggle('userIds.modules.identityLink.enabled', 'LiveRamp IdentityLink'));
    p.appendChild(text('userIds.modules.identityLink.pid', 'IdentityLink PID'));
    p.appendChild(toggle('userIds.modules.uid2.enabled', 'UID2'));
    p.appendChild(toggle('userIds.modules.pubProvidedId.enabled', 'Publisher provided ID'));

    p.appendChild(el('h4', { text: 'Price floors' }));
    p.appendChild(toggle('floors.enabled', 'Price floors module'));
    p.appendChild(toggle('floors.useSlotFloors', 'Per-slot floors', 'Uses the floor declared in slots.js'));
    p.appendChild(number('floors.defaultFloor', 'Default floor', null, 0.05));
    p.appendChild(text('floors.currency', 'Floor currency'));
    p.appendChild(number('floors.skipRate', 'Skip rate (0-100)', null, 5));
    p.appendChild(toggle('floors.enforcement.enforceJS', 'Enforce in Prebid.js'));
    p.appendChild(toggle('floors.enforcement.floorDeals', 'Apply floors to deals'));

    p.appendChild(el('h4', { text: 'Supply chain' }));
    p.appendChild(toggle('schain.enabled', 'Send schain'));
    p.appendChild(text('schain.asi', 'ASI'));
    p.appendChild(text('schain.sid', 'SID'));

    p.appendChild(el('h4', { text: 'First-party data' }));
    p.appendChild(toggle('fpd.enabled', 'Send ortb2 site data'));
    p.appendChild(csv('fpd.userSegments', 'User segment IDs', 'Sent as ortb2.user.data segments'));
    p.appendChild(text('fpd.userKeywords', 'User keywords'));

    var current = el('div', { class: 'pblab__note' });
    var t = NW.site.getPageTargeting();
    current.innerHTML = '<b>Page targeting sent this load</b><dl class="pblab__kv">' +
      Object.keys(t).map(function (k) {
        return '<dt>' + esc(k) + '</dt><dd>' + esc(t[k]) + '</dd>';
      }).join('') + '</dl>';
    p.appendChild(current);

    return p;
  }

  function panelAuction() {
    return el('div', { class: 'pblab__panel', 'data-panel': 'auction', 'data-active': 'true' });
  }

  function renderAuctionPanel(panel) {
    var state = wrapper.getState();
    var html = '';

    // ---- Config warnings ---------------------------------------------
    // Combinations Prebid accepts but silently ignores. Shown first because
    // the page looks perfectly healthy while they are in force.
    var warnings = state.events.filter(function (e) { return e.type === 'config.warning'; });
    warnings.forEach(function (w) {
      html += '<div class="pblab__note" style="border-left-color:#e3b341">' +
        '<b>' + esc(w.detail.issue) + '</b><br>' + esc(w.detail.why) +
        '<br><span style="color:#6fdc8c">Fix: ' + esc(w.detail.fix) + '</span></div>';
    });

    // ---- Slots -------------------------------------------------------
    var slotNames = Object.keys(state.slots);
    html += '<h4>Slots on this page (' + slotNames.length + ')</h4>';
    html += '<table><thead><tr><th>Slot</th><th>Sizes</th><th>Status</th><th class="pblab__num">Auctions</th></tr></thead><tbody>';
    slotNames.forEach(function (name) {
      var s = state.slots[name];
      var cls = s.status === 'rendered' ? 'ok' : (s.status === 'empty' ? 'warn' : 'idle');
      html += '<tr><td>' + esc(name) + (s.lazy ? ' <span class="pblab__pill pblab__pill--idle">lazy</span>' : '') + '</td>' +
        '<td>' + s.sizes.map(function (z) { return z.join('x'); }).join(', ') + '</td>' +
        '<td><span class="pblab__pill pblab__pill--' + cls + '">' + esc(s.status) + '</span></td>' +
        '<td class="pblab__num">' + s.auctionCount + '</td></tr>';
    });
    html += '</tbody></table>';

    // ---- Auctions ----------------------------------------------------
    var auctionIds = Object.keys(state.auctions);
    if (!auctionIds.length) {
      html += '<p class="pblab__hint" style="margin-top:16px">No auction has run yet. ' +
        'Lazy slots wait until you scroll near them.</p>';
    }

    auctionIds.slice(-6).reverse().forEach(function (id) {
      var a = state.auctions[id];
      var scale = Math.max(work.auction.bidderTimeout, 200);
      html += '<h4>Auction ' + esc(id.slice(0, 8)) + ' · ' + esc(a.reason) +
        (a.durationMs != null ? ' · ' + a.durationMs + 'ms' : ' · running') + '</h4>';
      html += '<p class="pblab__hint">' + a.adUnits.length + ' slots · ' + a.bids.length + ' bids · ' +
        a.timeouts.length + ' timeouts · ' + a.noBids.length + ' no-bids</p>';

      if (a.bids.length || a.timeouts.length) {
        html += '<table><thead><tr><th>Bidder</th><th>Slot</th><th class="pblab__num">CPM</th>' +
          '<th class="pblab__num">ms</th><th style="width:70px">Response</th></tr></thead><tbody>';

        var topByUnit = {};
        a.bids.forEach(function (b) {
          if (!topByUnit[b.adUnit] || b.cpm > topByUnit[b.adUnit]) topByUnit[b.adUnit] = b.cpm;
        });

        a.bids.slice().sort(function (x, y) { return (y.cpm || 0) - (x.cpm || 0); }).forEach(function (b) {
          var isTop = topByUnit[b.adUnit] === b.cpm;
          var pct = Math.min(100, Math.round((b.ttr / scale) * 100));
          // Show the pre-conversion value too when the currency module ran.
          var cpmCell = Number(b.cpm).toFixed(2) + ' ' + esc(b.currency || '');
          if (b.originalCurrency && b.originalCurrency !== b.currency) {
            cpmCell += '<br><small style="color:#6f7a90">was ' +
              Number(b.originalCpm).toFixed(2) + ' ' + esc(b.originalCurrency) + '</small>';
          }
          html += '<tr data-winner="' + isTop + '">' +
            '<td>' + esc(b.bidder) + (b.dealId ? ' <span class="pblab__pill pblab__pill--warn">deal</span>' : '') + '</td>' +
            '<td>' + esc(String(b.adUnit).replace(/^gpt-ad-/, '')) + '</td>' +
            '<td class="pblab__num">' + cpmCell + '</td>' +
            '<td class="pblab__num">' + (b.ttr == null ? '' : b.ttr) + '</td>' +
            '<td><div class="pblab__bar"><i style="left:0;width:' + pct + '%" data-win="' + isTop + '"></i></div></td>' +
            '</tr>';
        });

        a.timeouts.forEach(function (t) {
          html += '<tr data-timeout="true"><td>' + esc(t.bidder) + '</td>' +
            '<td>' + esc(String(t.adUnit).replace(/^gpt-ad-/, '')) + '</td>' +
            '<td class="pblab__num">—</td><td class="pblab__num">timeout</td>' +
            '<td><div class="pblab__bar"><i style="left:0;width:100%" data-timeout="true"></i></div></td></tr>';
        });
        html += '</tbody></table>';
      }
    });

    // ---- Targeting ---------------------------------------------------
    // Snapshotted by the wrapper at ad server hand-off, not read back live:
    // rendering consumes the winning bid, so a later read reports the runner-up.
    var targetedCodes = Object.keys(state.targeting);
    if (targetedCodes.length) {
      html += '<h4>Ad server targeting</h4>';
      targetedCodes.forEach(function (code) {
        var kv = state.targeting[code];
        html += '<p class="pblab__hint" style="margin-bottom:2px">' + esc(code.replace(/^gpt-ad-/, '')) + '</p>';
        html += '<dl class="pblab__kv">' + Object.keys(kv).map(function (k) {
          return '<dt>' + esc(k) + '</dt><dd>' + esc(fmt(kv[k])) + '</dd>';
        }).join('') + '</dl>';
      });
    }

    if (state.errors.length) {
      html += '<h4>Errors</h4>';
      state.errors.forEach(function (e) {
        html += '<p class="pblab__hint" style="color:#ff8f8f">' + esc(e.where) + ': ' + esc(e.message) + '</p>';
      });
    }

    panel.innerHTML = html;
  }

  function panelGpt() {
    return el('div', { class: 'pblab__panel', 'data-panel': 'gpt' });
  }

  function kvList(obj, emptyText) {
    var keys = Object.keys(obj || {}).filter(function (k) {
      return obj[k] !== null && obj[k] !== undefined && obj[k] !== '';
    });
    if (!keys.length) return '<p class="pblab__hint">' + esc(emptyText || 'None') + '</p>';
    return '<dl class="pblab__kv">' + keys.map(function (k) {
      return '<dt>' + esc(k) + '</dt><dd>' + esc(fmt(obj[k])) + '</dd>';
    }).join('') + '</dl>';
  }

  /**
   * The GPT tab: everything Google's Publisher Console would show, in the same
   * panel as the Prebid auction data so a blank slot can be diagnosed without
   * switching tools.
   */
  function renderGptPanel(panel) {
    var info = wrapper.getGptInfo();

    if (!info.available) {
      panel.innerHTML = '<div class="pblab__note">' + esc(info.reason) +
        '</div><p class="pblab__hint">Set the ad server to Google Ad Manager in the Setup tab to ' +
        'populate this view.</p>';
      return;
    }

    var html = '<h4>Page</h4>';
    html += kvList({
      'GPT version': info.version,
      'Network code': info.networkCode,
      'Correlator': info.correlator,
      'Single request (SRA)': info.singleRequest,
      'Initial load disabled': info.initialLoadDisabled,
      'PPID': info.ppid,
      'Slots defined': info.slots.length
    });

    html += '<h4>Page-level targeting</h4>';
    html += kvList(info.pageTargeting, 'No page-level key-values set.');

    info.slots.forEach(function (s) {
      var r = s.render;
      var pill = !r
        ? '<span class="pblab__pill pblab__pill--idle">no render yet</span>'
        : (r.isEmpty
          ? '<span class="pblab__pill pblab__pill--warn">empty</span>'
          : '<span class="pblab__pill pblab__pill--ok">filled ' + esc(r.size || '') + '</span>');

      html += '<h4>' + esc(s.name) + ' ' + pill + '</h4>';

      html += kvList({
        'Div id': s.divId,
        'Ad unit path': s.adUnitPath,
        'Inventory path': s.inventoryPath !== s.adUnitPath ? s.inventoryPath : null,
        'Sizes': s.sizes.join(', '),
        'Out of page': s.outOfPage,
        'Services': s.services.join(', '),
        'Google query id': s.queryId,
        'Renders': s.renderCount,
        'In view': s.inViewPercent === null ? null : s.inViewPercent + '%'
      });

      // Timings, relative to wrapper init.
      var t = s.timings;
      if (t.requested != null || t.renderEnded != null) {
        html += '<p class="pblab__hint" style="margin:6px 0 2px">Timeline (ms from wrapper init)</p>';
        html += kvList({
          'Requested': t.requested,
          'Response received': t.responseReceived,
          'Render ended': t.renderEnded,
          'Creative onload': t.onload,
          'Viewable': t.viewable
        }, 'No GPT events yet.');
      }

      if (r) {
        html += '<p class="pblab__hint" style="margin:6px 0 2px">Delivery</p>';
        html += kvList({
          'Line item ID': r.lineItemId,
          'Creative ID': r.creativeId,
          'Creative template ID': r.creativeTemplateId,
          'Advertiser ID': r.advertiserId,
          'Campaign ID': r.campaignId,
          'Source agnostic line item': r.sourceAgnosticLineItemId,
          'Source agnostic creative': r.sourceAgnosticCreativeId,
          'Backfill': r.isBackfill,
          'Label IDs': r.labelIds,
          'Yield group IDs': r.yieldGroupIds,
          'Company IDs': r.companyIds,
          'Service': r.serviceName,
          'Content changed': r.slotContentChanged
        }, 'GAM returned no delivery details.');
      }

      if (s.responseInformation) {
        html += '<p class="pblab__hint" style="margin:6px 0 2px">getResponseInformation()</p>';
        html += kvList(s.responseInformation);
      }

      html += '<p class="pblab__hint" style="margin:6px 0 2px">Slot targeting</p>';
      html += kvList(s.targeting, 'No slot-level key-values — Prebid sets these at ad server hand-off.');
    });

    panel.innerHTML = html;
  }

  function panelLog() {
    var p = el('div', { class: 'pblab__panel', 'data-panel': 'log' });
    p.appendChild(el('div', { class: 'pblab__log', id: 'pblab-log' }));
    return p;
  }

  function renderLog(panel) {
    var logEl = panel.querySelector('#pblab-log');
    if (!logEl) return;
    var state = wrapper.getState();
    logEl.innerHTML = state.events.slice(-250).reverse().map(function (e) {
      var kind = e.type.indexOf('error') !== -1 || e.type.indexOf('Failed') !== -1 ? 'error'
        : (e.type.indexOf('bidWon') !== -1 ? 'win' : 'info');
      return '<div data-kind="' + kind + '"><time>' + e.t + '</time><b>' + esc(e.type) + '</b>' +
        '<span>' + esc(fmt(e.detail)) + '</span></div>';
    }).join('');
  }

  function panelJson() {
    var p = el('div', { class: 'pblab__panel', 'data-panel': 'json' });

    p.appendChild(el('h4', { text: 'Config (editable)' }));
    p.appendChild(el('p', { class: 'pblab__hint', text: 'Edit and press Apply & reload. Invalid JSON is rejected.' }));

    var ta = el('textarea', { spellcheck: 'false', id: 'pblab-json' });
    ta.value = JSON.stringify(work, null, 2);
    ta.style.minHeight = '320px';
    ta.addEventListener('change', function () {
      try {
        work = JSON.parse(ta.value);
        status('Config parsed');
        markDirty();
      } catch (e) {
        status('Invalid JSON: ' + e.message, true);
      }
    });
    p.appendChild(ta);

    p.appendChild(el('h4', { text: 'Share this setup' }));
    p.appendChild(el('p', {
      class: 'pblab__hint',
      text: 'A URL carrying only the values that differ from the defaults.'
    }));
    var shareBox = el('textarea', { spellcheck: 'false', readonly: 'readonly', id: 'pblab-share' });
    shareBox.style.minHeight = '70px';
    p.appendChild(shareBox);
    p.appendChild(el('div', { class: 'pblab__row' }, [
      el('label', { text: 'Copy to clipboard' }),
      el('button', {
        class: 'pblab__btn', text: 'Copy URL', onclick: function () {
          shareBox.select();
          navigator.clipboard.writeText(shareBox.value).then(function () { status('URL copied'); },
            function () { status('Copy blocked — select manually', true); });
        }
      })
    ]));

    p.appendChild(el('h4', { text: 'Query string shortcuts' }));
    p.appendChild(el('div', {
      class: 'pblab__note',
      html: '<dl class="pblab__kv">' +
        '<dt>?pbtimeout=</dt><dd>bidder timeout in ms</dd>' +
        '<dt>?pbmock=0</dt><dd>call real bidder endpoints</dd>' +
        '<dt>?pbadserver=none</dt><dd>skip GAM, render winner directly</dd>' +
        '<dt>?pbversion=</dt><dd>load a different Prebid.js version</dd>' +
        '<dt>?pbbidders=</dt><dd>comma separated list of bidders to enable</dd>' +
        '<dt>?pbgranularity=</dt><dd>low/medium/high/auto/dense/custom</dd>' +
        '<dt>?pblazy=0</dt><dd>request every slot up front</dd>' +
        '<dt>?pbfloors=1</dt><dd>enable the price floors module</dd>' +
        '<dt>?pbdebug=0</dt><dd>quieten Prebid logging</dd>' +
        '</dl>'
    }));

    p.appendChild(el('h4', { text: 'Diagnostics' }));
    p.appendChild(el('div', { class: 'pblab__row' }, [
      el('label', { text: 'Ad Inspector', html: 'Ad Inspector<small>Overlay the repo bookmarklet on every slot</small>' }),
      el('button', { class: 'pblab__btn', text: 'Inject', onclick: injectAdInspector })
    ]));
    p.appendChild(el('div', { class: 'pblab__row' }, [
      el('label', { text: 'Console', html: 'Console<small>NW.wrapper.summary() / NW.wrapper.getState()</small>' }),
      el('button', {
        class: 'pblab__btn', text: 'Log summary', onclick: function () {
          // eslint-disable-next-line no-console
          console.table(wrapper.summary());
          status('Summary written to console');
        }
      })
    ]));

    return p;
  }

  function injectAdInspector() {
    var s = document.createElement('script');
    s.src = '../Ad%20Inspector%20Ad%20Unit%20071125.js';
    s.onerror = function () { status('Ad Inspector script not found', true); };
    s.onload = function () { status('Ad Inspector injected'); };
    document.body.appendChild(s);
  }

  /* ------------------------------------------------------------------ *
   * Shell
   * ------------------------------------------------------------------ */

  var TABS = [
    ['auction', 'Auction'],
    ['gpt', 'GPT'],
    ['setup', 'Setup'],
    ['bidders', 'Bidders'],
    ['privacy', 'Privacy & IDs'],
    ['log', 'Log'],
    ['json', 'JSON']
  ];

  var root, body, statusEl, toggleBtn, dirty = false;
  var panels = {};

  function markDirty() {
    dirty = true;
    status('Unapplied changes — press Apply & reload');
    var jsonTa = document.getElementById('pblab-json');
    if (jsonTa && document.activeElement !== jsonTa) jsonTa.value = JSON.stringify(work, null, 2);
    var share = document.getElementById('pblab-share');
    if (share) share.value = cfgLib.shareUrl(work);
  }

  function status(msg, isError) {
    if (!statusEl) return;
    statusEl.textContent = msg;
    statusEl.style.color = isError ? '#ff8f8f' : '#6f7a90';
  }

  function build() {
    panels.auction = panelAuction();
    panels.gpt = panelGpt();
    panels.setup = panelSetup();
    panels.bidders = panelBidders();
    panels.privacy = panelPrivacy();
    panels.log = panelLog();
    panels.json = panelJson();

    body = el('div', { class: 'pblab__body' }, TABS.map(function (t) { return panels[t[0]]; }));

    var tabBar = el('div', { class: 'pblab__tabs' });
    TABS.forEach(function (t) {
      tabBar.appendChild(el('button', {
        type: 'button', 'data-tab': t[0], text: t[1],
        'aria-selected': t[0] === 'auction' ? 'true' : 'false',
        onclick: function () { selectTab(t[0]); }
      }));
    });

    statusEl = el('span', { style: 'flex:1;color:#6f7a90;align-self:center', text: 'Ready' });

    var foot = el('div', { class: 'pblab__foot' }, [
      el('button', {
        class: 'pblab__btn pblab__btn--primary', text: 'Apply & reload',
        onclick: function () { wrapper.applyConfig(work); }
      }),
      el('button', {
        class: 'pblab__btn', text: 'Run auction',
        onclick: function () { wrapper.refreshSlots(); status('Auction requested'); }
      }),
      el('button', {
        class: 'pblab__btn pblab__btn--ghost', text: 'Reset',
        onclick: function () {
          cfgLib.clearStored();
          window.location.href = window.location.pathname;
        }
      }),
      statusEl
    ]);

    root = el('aside', { class: 'pblab', 'data-open': 'false', role: 'complementary', 'aria-label': 'Prebid Lab' }, [
      el('div', { class: 'pblab__head' }, [
        el('span', { class: 'pblab__title', html: 'Prebid Lab <span class="pblab__ver" id="pblab-ver"></span>' }),
        el('button', { class: 'pblab__close', type: 'button', text: '✕', 'aria-label': 'Close', onclick: function () { open(false); } })
      ]),
      tabBar, body, foot
    ]);

    toggleBtn = el('button', {
      class: 'pblab-toggle', type: 'button',
      html: 'Prebid Lab <b id="pblab-count">0</b>',
      onclick: function () { open(root.getAttribute('data-open') !== 'true'); }
    });

    document.body.appendChild(root);
    document.body.appendChild(toggleBtn);

    document.querySelectorAll('[data-nw-lab-open]').forEach(function (btn) {
      btn.addEventListener('click', function (e) { e.preventDefault(); open(true); });
    });

    document.addEventListener('keydown', function (e) {
      if (e.ctrlKey && e.shiftKey && (e.key === 'P' || e.key === 'p')) {
        e.preventDefault();
        open(root.getAttribute('data-open') !== 'true');
      }
    });

    var share = document.getElementById('pblab-share');
    if (share) share.value = cfgLib.shareUrl(work);
  }

  function selectTab(name) {
    root.querySelectorAll('.pblab__tabs button').forEach(function (b) {
      b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === name));
    });
    TABS.forEach(function (t) {
      panels[t[0]].setAttribute('data-active', String(t[0] === name));
    });
    render();
  }

  function open(shouldOpen) {
    root.setAttribute('data-open', String(!!shouldOpen));
    // The panel covers the bottom-right corner, so the floating button would
    // otherwise sit underneath it and swallow clicks.
    toggleBtn.hidden = !!shouldOpen;
    if (shouldOpen) render();
  }

  /* ------------------------------------------------------------------ *
   * Live rendering
   * ------------------------------------------------------------------ */

  var pending = false;

  function render() {
    var state = wrapper.getState();

    var count = document.getElementById('pblab-count');
    if (count) {
      var bids = 0, top = 0;
      Object.keys(state.auctions).forEach(function (id) {
        state.auctions[id].bids.forEach(function (b) {
          bids++;
          if (b.cpm > top) top = b.cpm;
        });
      });
      count.textContent = bids + (top ? ' · $' + top.toFixed(2) : '');
    }

    var ver = document.getElementById('pblab-ver');
    if (ver) {
      ver.textContent = state.prebidVersion
        ? 'pbjs ' + state.prebidVersion + ' · ' + state.device
        : 'loading pbjs…';
    }

    if (root.getAttribute('data-open') !== 'true') return;
    if (panels.auction.getAttribute('data-active') === 'true') renderAuctionPanel(panels.auction);
    if (panels.gpt.getAttribute('data-active') === 'true') renderGptPanel(panels.gpt);
    if (panels.log.getAttribute('data-active') === 'true') renderLog(panels.log);
  }

  function scheduleRender() {
    if (pending) return;
    pending = true;
    window.setTimeout(function () {
      pending = false;
      try { render(); } catch (e) { /* never let the UI break the page */ }
    }, 150);
  }

  build();
  wrapper.onEvent(scheduleRender);
  render();
  window.setInterval(render, 2000);

  // Auto-open when a config came in over the URL — you asked for this setup,
  // so show what it produced.
  if (/[?&]pb(cfg|debug|mock|timeout|bidders)=/.test(window.location.search)) open(true);
})();
