'use strict';

const packageJson = require('./package.json');
const config = { ...packageJson.build };
const owner = process.env.NB_GITHUB_OWNER || 'NightSkyStudio';
const repo = process.env.NB_GITHUB_REPO || 'Skybrowser';
const feedUrl = process.env.NB_UPDATE_URL;

if (feedUrl) {
  let parsed;
  try {
    parsed = new URL(feedUrl);
  } catch {
    throw new Error('NB_UPDATE_URL must be a valid HTTPS URL.');
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new Error('NB_UPDATE_URL must be an HTTPS base URL without embedded credentials, query, or fragment.');
  }
  config.publish = [{ provider: 'generic', url: parsed.toString().replace(/\/$/, '') }];
} else {
  if (!/^[A-Za-z0-9_.-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo)) {
    throw new Error('NB_GITHUB_OWNER und NB_GITHUB_REPO müssen gültige GitHub-Namen sein.');
  }
  config.publish = [{ provider: 'github', owner, repo }];
}

module.exports = config;
