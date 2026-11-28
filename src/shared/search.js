'use strict';

const SEARCH_ENGINES = {
  duckduckgo: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=%s', suggest: 'https://duckduckgo.com/?q=%s' },
  google: { name: 'Google', url: 'https://www.google.com/search?q=%s' },
  bing: { name: 'Bing', url: 'https://www.bing.com/search?q=%s' },
  ecosia: { name: 'Ecosia', url: 'https://www.ecosia.org/search?q=%s' },
  startpage: { name: 'Startpage', url: 'https://www.startpage.com/sp/search?query=%s' },
  brave: { name: 'Brave Search', url: 'https://search.brave.com/search?q=%s' },
  qwant: { name: 'Qwant', url: 'https://www.qwant.com/?q=%s' }
};

const DEFAULT_SEARCH_ENGINE = 'duckduckgo';

function searchUrl(query, engineKey) {
  const engine = SEARCH_ENGINES[engineKey] || SEARCH_ENGINES[DEFAULT_SEARCH_ENGINE];
  return engine.url.replace('%s', encodeURIComponent(String(query || '').trim()));
}

module.exports = { SEARCH_ENGINES, DEFAULT_SEARCH_ENGINE, searchUrl };
