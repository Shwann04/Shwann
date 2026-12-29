// Only replace the marked download panel. Run from the repository root with Node and gh.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const repo = 'Shwann04/Shwann';
const releases = 'https://github.com/' + repo + '/releases';
const web = 'https://shwann.neighborlyhatch10.chatgpt.site/app#start';
const start = '<!-- downloads:start -->';
const end = '<!-- downloads:end -->';

export function syncDownloads(readme, release) {
  const tag = release.tag_name;
  if (release.draft || release.prerelease || !/^v?\d+\.\d+(?:\.\d+){0,2}$/.test(tag)) {
    throw new Error('Expected a numeric stable release tag');
  }
  const before = readme.split(start);
  const after = readme.split(end);
  if (before.length !== 2 || after.length !== 2 || !before[1].includes(end)) {
    throw new Error('Expected exactly one pair of download markers');
  }

  const version = tag.replace(/^v/, '');
  const base = releases + '/download/' + tag + '/';
  const uploaded = new Set(release.assets
    .filter(a => a.state === 'uploaded' && a.size > 0 && a.browser_download_url === base + a.name)
    .map(a => a.name));
  const missing = [];

  function button(icon, label, suffix) {
    const name = 'Shwann-' + version + '-' + suffix;
    if (suffix && !uploaded.has(name)) {
      missing.push(name);
      return '<span>' + label + '（暂不可用）</span>';
    }
    const href = suffix ? base + name : web;
    return '<a href="' + href + '"><img src="docs/download/' + icon + '.svg" alt="' +
      label + '" width="158" height="51"></a>';
  }

  const links = [
    '<a href="' + releases + '/latest">版本说明</a>',
    '<a href="#安装与使用">安装说明</a>',
  ];
  if (uploaded.has('SHA256SUMS.txt')) {
    links.push('<a href="' + base + 'SHA256SUMS.txt">SHA-256 校验</a>');
  }
  const panel = [
    '<p align="center"><strong>下载最新版 · v' + version + '</strong>　GitHub 下载无需邀请码</p>',
    '',
    '<p align="center">',
    '  ' + button('windows', '下载 Windows x64 安装包（EXE）', 'Setup-x64.exe'),
    '  ' + button('android', '下载安卓安装包（APK）', 'Android.apk'),
    '  ' + button('macos', '下载 macOS 通用安装包（DMG 测试版）', 'macOS-Universal.dmg'),
    '</p>',
    '',
    '<p align="center">',
    '  ' + button('ios', 'iPhone / iPad 打开网页版'),
    '  ' + button('harmony', '鸿蒙设备打开网页版'),
    '  ' + button('offline', '下载离线网页版（HTML）', 'Offline.html'),
    '</p>',
    '',
    '<p align="center">' + links.join('　·　') + '</p>',
  ].join('\n');
  const eol = readme.includes('\r\n') ? '\r\n' : '\n';
  return {
    text: before[0] + start + eol + panel.replaceAll('\n', eol) + eol + end + after[1],
    missing,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const release = JSON.parse(execFileSync('gh', ['api', 'repos/' + repo + '/releases/latest'], { encoding: 'utf8' }));
  const file = 'README.md';
  const current = readFileSync(file, 'utf8');
  const { text, missing } = syncDownloads(current, release);
  if (missing.length) console.warn('Missing or incomplete assets:', missing.join(', '));
  if (text === current) console.log('README already matches ' + release.tag_name);
  else if (process.argv.includes('--check')) {
    console.error('README is out of sync with ' + release.tag_name);
    process.exitCode = 1;
  } else {
    writeFileSync(file, text);
    console.log('Updated README for ' + release.tag_name);
  }
  if (missing.length && process.argv.includes('--check')) process.exitCode = 1;
}
