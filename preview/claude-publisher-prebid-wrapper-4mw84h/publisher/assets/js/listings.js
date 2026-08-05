/**
 * Mock listing inventory for Nestwise.
 *
 * Kept deliberately plain (no build step, no fetch) so the site works from
 * file:// and GitHub Pages alike. Every listing carries the fields a real
 * property portal would push into first-party data / ad targeting, which the
 * Prebid wrapper reads via NW.site.getPageTargeting().
 */
window.NWData = (function () {
  'use strict';

  var LISTINGS = [
    {
      id: 'nw-100241', channel: 'buy', type: 'house', beds: 4, baths: 2, cars: 2, land: 632,
      price: 1450000, priceText: '$1,450,000', street: '18 Yarranabbe Road',
      suburb: 'Darling Point', state: 'NSW', postcode: '2027', agency: 'Harbourline Property',
      agencyColour: '#0b3d91', agent: 'Priya Raman', badge: 'New',
      hue: 208, photos: 24, inspect: 'Sat 9 Aug, 10:00am',
      blurb: 'A crisp architectural rebuild on one of the harbour’s most tightly held streets. Full-width glazing pulls the north light through an open plan living and dining space, with a discreet second living zone downstairs.'
    },
    {
      id: 'nw-100242', channel: 'buy', type: 'apartment', beds: 2, baths: 2, cars: 1, land: null,
      price: 985000, priceText: '$985,000', street: '804/22 Cambridge Street',
      suburb: 'Surry Hills', state: 'NSW', postcode: '2010', agency: 'Metro Residential',
      agencyColour: '#e4002b', agent: 'Tom Whitfield', badge: null,
      hue: 24, photos: 18, inspect: 'Sat 9 Aug, 11:30am',
      blurb: 'Top-floor corner apartment with dual aspect and a 14sqm entertaining terrace, walking distance to Crown Street.'
    },
    {
      id: 'nw-100243', channel: 'buy', type: 'townhouse', beds: 3, baths: 2, cars: 2, land: 210,
      price: 1195000, priceText: 'Auction Sat 23 Aug', street: '7/44 Rowntree Street',
      suburb: 'Balmain', state: 'NSW', postcode: '2041', agency: 'Peninsula Co.',
      agencyColour: '#1c7c54', agent: 'Alice Nguyen', badge: 'Auction',
      hue: 150, photos: 31, inspect: 'Sat 9 Aug, 12:00pm',
      blurb: 'A quiet rear-of-complex townhouse with a private courtyard, double lock-up garage and a whole-floor main bedroom retreat.'
    },
    {
      id: 'nw-100244', channel: 'buy', type: 'house', beds: 5, baths: 3, cars: 4, land: 1120,
      price: 2650000, priceText: '$2,650,000 - $2,850,000', street: '9 Kalang Avenue',
      suburb: 'Killara', state: 'NSW', postcode: '2071', agency: 'Northshore Partners',
      agencyColour: '#4a1f52', agent: 'Daniel Rossi', badge: 'Price guide',
      hue: 285, photos: 42, inspect: 'Sat 9 Aug, 1:00pm',
      blurb: 'Set well back behind established hedging, this five-bedroom family residence pairs formal and casual living with a north-facing pool terrace.'
    },
    {
      id: 'nw-100245', channel: 'rent', type: 'apartment', beds: 1, baths: 1, cars: 0, land: null,
      price: 720, priceText: '$720 per week', street: '312/155 Brunswick Street',
      suburb: 'Fitzroy', state: 'VIC', postcode: '3065', agency: 'Inner North Leasing',
      agencyColour: '#c2410c', agent: 'Sam Devlin', badge: 'For rent',
      hue: 18, photos: 12, inspect: 'Thu 7 Aug, 5:15pm',
      blurb: 'Warehouse conversion one-bedder with polished concrete, six metre ceilings and secure bike storage.'
    },
    {
      id: 'nw-100246', channel: 'buy', type: 'house', beds: 3, baths: 1, cars: 1, land: 455,
      price: 875000, priceText: '$875,000', street: '31 Kembla Street',
      suburb: 'Coburg', state: 'VIC', postcode: '3058', agency: 'Merri Property Group',
      agencyColour: '#0f766e', agent: 'Hannah Cole', badge: null,
      hue: 172, photos: 21, inspect: 'Sat 9 Aug, 10:45am',
      blurb: 'Californian bungalow with the hard work done — rewired, restumped and re-roofed — leaving room to extend to the north.'
    },
    {
      id: 'nw-100247', channel: 'buy', type: 'apartment', beds: 2, baths: 1, cars: 1, land: null,
      price: 640000, priceText: '$640,000', street: '5/108 Wickham Terrace',
      suburb: 'Spring Hill', state: 'QLD', postcode: '4000', agency: 'Riverbend Realty',
      agencyColour: '#b45309', agent: 'Josh Tan', badge: 'Under offer',
      hue: 42, photos: 15, inspect: 'By appointment',
      blurb: 'City-fringe two bedder in a boutique block of nine, with a genuinely usable balcony and a secure car space on title.'
    },
    {
      id: 'nw-100248', channel: 'buy', type: 'land', beds: 0, baths: 0, cars: 0, land: 4050,
      price: 495000, priceText: '$495,000', street: 'Lot 14 Ridgeway Drive',
      suburb: 'Chirnside Park', state: 'VIC', postcode: '3116', agency: 'Valley Land Co.',
      agencyColour: '#3f6212', agent: 'Marco Ellis', badge: 'Land',
      hue: 95, photos: 8, inspect: 'Open access',
      blurb: 'A gently sloping one-acre parcel with services to the boundary and a building envelope already approved.'
    },
    {
      id: 'nw-100249', channel: 'rent', type: 'house', beds: 4, baths: 2, cars: 2, land: 590,
      price: 1150, priceText: '$1,150 per week', street: '62 Marmion Street',
      suburb: 'Cottesloe', state: 'WA', postcode: '6011', agency: 'Westcoast Leasing',
      agencyColour: '#075985', agent: 'Ella Barnes', badge: 'For rent',
      hue: 200, photos: 26, inspect: 'Sat 9 Aug, 9:30am',
      blurb: 'Renovated four bedroom home a short walk from the beach, with reticulated lawns and a north-facing alfresco.'
    },
    {
      id: 'nw-100250', channel: 'buy', type: 'house', beds: 4, baths: 2, cars: 2, land: 705,
      price: 1090000, priceText: '$1,090,000', street: '3 Fernbank Court',
      suburb: 'Glenelg South', state: 'SA', postcode: '5045', agency: 'Bayline Property',
      agencyColour: '#7c2d12', agent: 'Nadia Petrov', badge: 'New',
      hue: 8, photos: 29, inspect: 'Sat 9 Aug, 2:00pm',
      blurb: 'A quiet cul-de-sac position four streets back from the esplanade, with a self-contained studio at the rear.'
    },
    {
      id: 'nw-100251', channel: 'buy', type: 'apartment', beds: 3, baths: 2, cars: 2, land: null,
      price: 1875000, priceText: '$1,875,000', street: '1201/8 Marine Parade',
      suburb: 'Main Beach', state: 'QLD', postcode: '4217', agency: 'Coastline Prestige',
      agencyColour: '#1d4ed8', agent: 'Ryan Kelso', badge: 'Prestige',
      hue: 220, photos: 36, inspect: 'Sat 9 Aug, 11:00am',
      blurb: 'Full-floor beachfront residence with 180 degree ocean outlook, private lift lobby and two side-by-side car spaces.'
    },
    {
      id: 'nw-100252', channel: 'buy', type: 'townhouse', beds: 2, baths: 2, cars: 1, land: 145,
      price: 749000, priceText: '$749,000', street: '12/6 Hawkins Street',
      suburb: 'Braddon', state: 'ACT', postcode: '2612', agency: 'Capital Residential',
      agencyColour: '#6d28d9', agent: 'Georgia Lim', badge: null,
      hue: 262, photos: 19, inspect: 'Sat 9 Aug, 12:30pm',
      blurb: 'Two-storey terrace in a small complex off Lonsdale Street, with a north-facing courtyard and a study nook upstairs.'
    }
  ];

  /** Bucket a price into a coarse band — the sort of key publishers pass to bidders. */
  function priceBucket(listing) {
    if (listing.channel === 'rent') {
      if (listing.price < 600) return 'rent_lt600';
      if (listing.price < 900) return 'rent_600_900';
      return 'rent_900plus';
    }
    if (listing.price < 750000) return 'buy_lt750k';
    if (listing.price < 1250000) return 'buy_750k_1.25m';
    if (listing.price < 2000000) return 'buy_1.25m_2m';
    return 'buy_2mplus';
  }

  function byId(id) {
    for (var i = 0; i < LISTINGS.length; i++) {
      if (LISTINGS[i].id === id) return LISTINGS[i];
    }
    return null;
  }

  function filter(opts) {
    opts = opts || {};
    return LISTINGS.filter(function (l) {
      if (opts.channel && l.channel !== opts.channel) return false;
      if (opts.type && l.type !== opts.type) return false;
      if (opts.state && l.state !== opts.state) return false;
      if (opts.q) {
        var hay = (l.suburb + ' ' + l.state + ' ' + l.postcode + ' ' + l.street).toLowerCase();
        if (hay.indexOf(String(opts.q).toLowerCase()) === -1) return false;
      }
      return true;
    });
  }

  return {
    listings: LISTINGS,
    byId: byId,
    filter: filter,
    priceBucket: priceBucket
  };
})();
