import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packageJson = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const lock = JSON.parse(readFileSync(path.join(root, 'package-lock.json'), 'utf8'));
const currentElectron = lock.packages?.['node_modules/electron']?.version;
const appVersion = packageJson.version;
const repo = process.env.GITHUB_REPOSITORY || 'NightSkyStudio/Skybrowser';

function parseStable(version, label) {
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match) throw new Error(`${label} is not a stable x.y.z version: ${version}`);
  return match.slice(1).map(Number);
}

function compareVersions(left, right) {
  const a = parseStable(left, 'Version');
  const b = parseStable(right, 'Version');
  for (let i = 0; i < 3; i += 1) {
    if (a[i] > b[i]) return 1;
    if (a[i] < b[i]) return -1;
  }
  return 0;
}

if (!currentElectron) throw new Error('The lockfile does not contain node_modules/electron.');
parseStable(currentElectron, 'Locked Electron version');
parseStable(appVersion, 'SkyBrowser app version');

const latestElectron = execFileSync('npm', ['view', 'electron', 'version'], {
  cwd: root,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'inherit']
}).trim();
parseStable(latestElectron, 'npm latest Electron version');

const updateElectron = compareVersions(latestElectron, currentElectron) > 0;
const releaseUrl = `https://api.github.com/repos/${repo}/releases/tags/v${appVersion}`;
const githubToken = process.env.GITHUB_TOKEN;
const response = await fetch(releaseUrl, {
  headers: {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'SkyBrowser-Electron-Update-Check',
    ...(githubToken ? { Authorization: `Bearer ${githubToken}` } : {})
  }
});

let releaseComplete = false;
if (response.status === 200) {
  const release = await response.json();
  if (release.draft || release.prerelease) {
    throw new Error(`Release v${appVersion} exists but is not a published stable release.`);
  }
  const expectedAssets = [
    `SkyBrowser-Setup-${appVersion}.exe`,
    `SkyBrowser-Setup-${appVersion}.exe.blockmap`,
    'latest.yml',
    'SHA256SUMS.txt'
  ];
  const uploaded = new Set((release.assets || [])
    .filter((asset) => asset.state === 'uploaded')
    .map((asset) => asset.name));
  releaseComplete = expectedAssets.every((asset) => uploaded.has(asset));
} else if (response.status !== 404) {
  throw new Error(`GitHub release check failed with HTTP ${response.status}.`);
}

const shouldPublish = updateElectron || !releaseComplete;
const outputs = {
  latest_electron: latestElectron,
  current_electron: currentElectron,
  app_version: appVersion,
  update_electron: String(updateElectron),
  release_complete: String(releaseComplete),
  should_publish: String(shouldPublish)
};

console.log(JSON.stringify(outputs, null, 2));
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `${Object.entries(outputs).map(([key, value]) => `${key}=${value}`).join('\n')}\n`);
}
