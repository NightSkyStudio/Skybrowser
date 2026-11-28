'use strict';

/**
 * Lightweight, dependency-free ad & tracker blocker.
 * A curated list of well-known advertising, analytics and tracking hosts is
 * matched against every sub-resource request. Main-frame navigation is never
 * blocked so the browser cannot lock itself out of a website.
 */

const BLOCKED_DOMAINS = [
  // Google advertising & analytics
  'doubleclick.net',
  'googleadservices.com',
  'googlesyndication.com',
  'googletagservices.com',
  'googletagmanager.com',
  'google-analytics.com',
  'adservice.google.com',
  'pagead2.googlesyndication.com',
  '2mdn.net',
  'imasdk.googleapis.com',
  'adsensecustomsearchads.com',

  // Amazon & other retail ad networks
  'amazon-adsystem.com',
  'assoc-amazon.com',
  'adnxs.com',
  'adnxs-simple.com',
  'rubiconproject.com',
  'pubmatic.com',
  'openx.net',
  'casalemedia.com',
  'contextweb.com',
  'yieldmo.com',
  'gumgum.com',
  'triplelift.com',
  'sharethrough.com',
  '33across.com',
  'indexexchange.com',
  'sovrn.com',
  'lijit.com',
  'smartadserver.com',
  'teads.tv',
  'spotxchange.com',
  'spotx.tv',
  'freewheel.tv',
  'adform.net',
  'adition.com',
  'adtechus.com',
  'advertising.com',
  'atdmt.com',
  'bidswitch.net',
  'criteo.com',
  'criteo.net',
  'dotomi.com',
  'emxdgt.com',
  'exponential.com',
  'eyeota.net',
  'krxd.net',
  'mathtag.com',
  'media.net',
  'ml314.com',
  'nexac.com',
  'rfihub.com',
  'sizmek.com',
  'tapad.com',
  'tidaltv.com',
  'tribalfusion.com',
  'turn.com',
  'zedo.com',
  'yieldmanager.com',
  'serving-sys.com',
  'specificmedia.com',
  'valueclick.com',
  'fastclick.net',
  'burstnet.com',
  'pointroll.com',
  'revsci.net',
  'ru4.com',
  'trafficmarketplace.com',
  'adap.tv',
  'adcolony.com',
  'applovin.com',
  'chartboost.com',
  'inmobi.com',
  'mopub.com',
  'unityads.unity3d.com',
  'vungle.com',

  // Native ads / content recommendation
  'taboola.com',
  'taboolanews.com',
  'outbrain.com',
  'outbrainimg.com',
  'revcontent.com',
  'mgid.com',
  'zergnet.com',
  'plista.com',
  'ligatus.com',
  'emetriq.de',

  // Measurement, verification & heatmaps
  'scorecardresearch.com',
  'quantserve.com',
  'quantcount.com',
  'moatads.com',
  'doubleverify.com',
  'adsafeprotected.com',
  'hotjar.com',
  'hotjar.io',
  'mixpanel.com',
  'segment.com',
  'segment.io',
  'amplitude.com',
  'fullstory.com',
  'mouseflow.com',
  'crazyegg.com',
  'inspectlet.com',
  'luckyorange.com',
  'clicktale.net',
  'optimizely.com',
  'vwo.com',
  'abtasty.com',
  'visualwebsiteoptimizer.com',
  'heapanalytics.com',
  'statcounter.com',
  'histats.com',
  'woopra.com',
  'kissmetrics.com',
  'getclicky.com',
  'chartbeat.com',
  'chartbeat.net',
  'parsely.com',

  // Data brokers / identity graphs
  'bluekai.com',
  'demdex.net',
  'exelator.com',
  'addthis.com',
  'agkn.com',
  'semasio.net',
  'sirdata.co',
  'zeotap.com',
  'narrative.io',
  'liveramp.com',

  // Social pixels & ad tools (login APIs are intentionally not blocked)
  'connect.facebook.net',
  'static.ads-twitter.com',
  'analytics.twitter.com',
  'ads.twitter.com',
  'ads.linkedin.com',
  'px.ads.linkedin.com',
  'analytics.tiktok.com',
  'ads.tiktok.com',
  'ct.pinterest.com',
  'ads.pinterest.com',
  'tr.snapchat.com',
  'analytics.snapchat.com',

  // Pop-under / redirect ad networks
  'popads.net',
  'popcash.net',
  'propellerads.com',
  'propellerclick.com',
  'adsterra.com',
  'exoclick.com',
  'exosrv.com',
  'juicyads.com',
  'trafficjunky.net',
  'trafficfactory.biz',
  'onclickads.net',
  'onclickmax.com',
  'hilltopads.net',
  'adcash.com',
  'adsupply.com',
  'adspyglass.com',
  'clickadu.com',
  'popmyads.com'
];

const BLOCKED_SET = new Set(BLOCKED_DOMAINS);

const counters = new WeakMap();
const attached = new WeakSet();

function hostnameOf(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/\.$/, '');
  } catch {
    return '';
  }
}

function isBlockedHost(host) {
  if (!host) return false;
  if (BLOCKED_SET.has(host)) return true;
  let index = host.indexOf('.');
  while (index !== -1) {
    const parent = host.slice(index + 1);
    if (BLOCKED_SET.has(parent)) return true;
    index = host.indexOf('.', index + 1);
  }
  return false;
}

function getCount(ses) {
  return counters.get(ses) || 0;
}

function attach(ses, isEnabled) {
  if (!ses || attached.has(ses)) return;
  attached.add(ses);
  counters.set(ses, 0);

  ses.webRequest.onBeforeRequest({ urls: ['*://*/*'] }, (details, callback) => {
    try {
      if (!isEnabled() || details.resourceType === 'mainFrame') {
        callback({ cancel: false });
        return;
      }
      if (isBlockedHost(hostnameOf(details.url))) {
        counters.set(ses, (counters.get(ses) || 0) + 1);
        callback({ cancel: true });
        return;
      }
      callback({ cancel: false });
    } catch {
      callback({ cancel: false });
    }
  });
}

module.exports = { attach, getCount, isBlockedHost };
