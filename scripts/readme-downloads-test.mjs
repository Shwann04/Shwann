import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { syncDownloads } from './readme-downloads.mjs';

const readme = readFileSync('README.md', 'utf8');
const prefix = 'https://github.com/Shwann04/Shwann/releases/download/';
function sample(tag = 'v3.10.1') {
  const base = 'Shwann-' + tag.replace(/^v/, '') + '-';
  const names = ['Setup-x64.exe', 'Android.apk', 'macOS-Universal.dmg', 'Offline.html'].map(n => base + n);
  names.push('SHA256SUMS.txt');
  return {
    tag_name: tag, draft: false, prerelease: false,
    assets: names.map(name => ({
      name, state: 'uploaded', size: 1234, browser_download_url: prefix + tag + '/' + name,
    })),
  };
}

test('all buttons follow the latest assets and preserve the rest of the README', () => {
  const prior = syncDownloads(readme, sample('v3.10.0')).text;
  const release = sample();
  const { text, missing } = syncDownloads(prior, release);
  assert.deepEqual(missing, []);
  assert.ok(!text.includes('v3.10.0'));
  assert.ok(text.includes('下载最新版 · v3.10.1'));
  for (const a of release.assets) assert.ok(text.includes('href="' + a.browser_download_url + '"'));
  const section = /<!-- downloads:start -->[\s\S]*?<!-- downloads:end -->/;
  assert.equal(prior.replace(section, ''), text.replace(section, ''));
  assert.equal(syncDownloads(text, release).text, text);
  const panel = text.match(section)[0];
  assert.equal(panel.match(/href="[^"]+\/app#start"/g).length, 2);
  const images = [...panel.matchAll(/src="(docs\/download\/[a-z]+\.svg)"/g)];
  assert.equal(images.length, 6);
  for (const [, file] of images) assert.match(readFileSync(file, 'utf8'), /<title /);
});

test('partial uploads, incorrect URLs and absent checksums never produce fake links', () => {
  const release = sample('3.0.0');
  release.assets[0].size = 0;
  release.assets[1].state = 'starter';
  release.assets[2].browser_download_url = 'https://example.invalid/other.dmg';
  release.assets.pop();
  const { text, missing } = syncDownloads(readme, release);
  assert.equal(missing.length, 3);
  assert.ok(text.includes('3.0.0/Shwann-3.0.0-Offline.html'));
  assert.doesNotMatch(text, /href="[^"]+\.(exe|apk|dmg|txt)"|example\.invalid/);
  assert.deepEqual(syncDownloads(text, sample('3.0.0')).missing, []);
});

test('ignore drafts, pre-releases and malformed release tags', () => {
  for (const bad of [{ draft: true }, { prerelease: true }, { tag_name: 'v3.0.0-rc1' }, { tag_name: '"><img>' }]) {
    assert.throws(() => syncDownloads(readme, { ...sample(), ...bad }));
  }
});

test('missing, inverted or repeated markers cannot replace unrelated text', () => {
  const a = '<!-- downloads:start -->';
  const b = '<!-- downloads:end -->';
  for (const bad of [a, b + a, readme + a, a + b + b]) assert.throws(() => syncDownloads(bad, sample()));
});
