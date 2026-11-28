'use strict';

/**
 * Blocks cookies on cross-site sub-resource requests when the user enables
 * "Cookies von Drittanbietern blockieren". First-party cookies are untouched.
 */

const attached = new WeakSet();

// Common second-level suffixes so that e.g. example.co.uk and other.example.co.uk
// are recognised as the same site.
const MULTI_PART_SUFFIXES = new Set([
  'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'me.uk', 'ltd.uk', 'plc.uk',
  'com.au', 'net.au', 'org.au', 'edu.au', 'gov.au', 'co.nz', 'net.nz', 'org.nz',
  'co.jp', 'ne.jp', 'or.jp', 'ac.jp', 'go.jp',
  'co.kr', 'or.kr', 'ne.kr',
  'com.br', 'net.br', 'org.br', 'com.mx', 'com.ar', 'com.tr', 'com.cn', 'com.tw',
  'com.hk', 'com.sg', 'co.in', 'net.in', 'org.in', 'co.za', 'co.il', 'com.ua',
  'com.pl', 'com.ru', 'co.id', 'co.th', 'com.vn', 'com.ph', 'com.my'
]);

function baseDomain(hostname) {
  const host = String(hostname || '').toLowerCase().replace(/\.$/, '');
  if (!host || host === 'localhost' || /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) {
    return host;
  }
  const parts = host.split('.');
  if (parts.length <= 2) return host;
  const lastTwo = parts.slice(-2).join('.');
  if (MULTI_PART_SUFFIXES.has(lastTwo)) return parts.slice(-3).join('.');
  return lastTwo;
}

function topUrlFor(details) {
  try {
    const top = details.frame && details.frame.top;
    if (top && !top.isDestroyed()) return top.url;
  } catch {
    /* frame may be disposed */
  }
  return '';
}

function attach(ses, isEnabled) {
  if (!ses || attached.has(ses)) return;
  attached.add(ses);

  ses.webRequest.onBeforeSendHeaders({ urls: ['*://*/*'] }, (details, callback) => {
    try {
      if (!isEnabled() || details.resourceType === 'mainFrame') {
        callback({ requestHeaders: details.requestHeaders });
        return;
      }
      const topUrl = topUrlFor(details);
      if (!topUrl || !/^https?:/i.test(topUrl)) {
        callback({ requestHeaders: details.requestHeaders });
        return;
      }
      const target = new URL(details.url);
      const top = new URL(topUrl);
      if (baseDomain(target.hostname) !== baseDomain(top.hostname)) {
        const headers = details.requestHeaders;
        for (const name of Object.keys(headers)) {
          if (name.toLowerCase() === 'cookie') delete headers[name];
        }
      }
      callback({ requestHeaders: details.requestHeaders });
    } catch {
      callback({ requestHeaders: details.requestHeaders });
    }
  });
}

module.exports = { attach, baseDomain };
