// 通信は手元の公開用ファイルだけ。実プレイヤーの記録は読み込まない。
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { chromium } from 'playwright-core';
import { fixture } from './fixture.mjs';
import { inspect } from '../../docs/update/update.js';
import { readJson } from '../lib/files.mjs';

const files = path.resolve('docs/update');
const release = readJson(path.join(files, 'release.json'));
const server = createServer((req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname;
  const file = name === '/update/' ? 'index.html' : name.match(/^\/update\/([\w.-]+)$/)?.[1];
  const type = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.bin': 'application/octet-stream',
  }[path.extname(file || '')];
  if (!type || !fs.existsSync(path.join(files, file))) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { 'Content-Type': type });
  fs.createReadStream(path.join(files, file)).pipe(res);
});
const exe = [
  process.env.CHROME_BIN,
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]
    .filter(Boolean)
    .flatMap(p => [
      path.join(p, 'Microsoft/Edge/Application/msedge.exe'),
      path.join(p, 'Google/Chrome/Application/chrome.exe'),
    ]),
].find(f => f && fs.existsSync(f));
if (!exe) throw Error('ChromeまたはEdgeが必要です。CHROME_BIN で実行ファイルを指定できます');
const dir = fs.mkdtempSync(path.join(tmpdir(), 'asteria-browser-'));
let browser;
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/update/';
  browser = await chromium.launch({ executablePath: exe, headless: true });
  const errors = [];
  fs.mkdirSync('build/browser', { recursive: true });
  const sample = fixture(path.join(dir, 'old'));
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      acceptDownloads: true,
      isMobile: width < 600,
      hasTouch: width < 600,
    });
    page.setDefaultTimeout(12000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => {
      if (!r.ok() && !r.url().endsWith('favicon.ico')) errors.push(r.status() + ' ' + r.url());
    });
    await page.route('**/*', r => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
    await page.goto(url);
    await page.waitForSelector('#choose:enabled');
    assert.equal(await page.textContent('#to'), release.to);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '横にはみ出しています');
    for (const title of ['どのバージョンに対応していますか？', 'どのファイルを選べばいい？']) {
      const summary = page.getByText(title, { exact: true });
      await summary.click();
      assert.ok(await summary.evaluate(s => s.parentElement.open));
      await summary.click();
    }
    await page.evaluate(() => scrollTo(0, 0));
    await page.screenshot({ path: 'build/browser/update-' + width + '.png', fullPage: true });
    const choose = buffer =>
      page.setInputFiles('#input', { name: 'test.mcworld', mimeType: 'application/octet-stream', buffer });
    await choose(Buffer.from('invalid'));
    await page.waitForSelector('#drop.error');
    await choose(sample);
    await page.click('#start');
    await page.waitForSelector('#save:visible');
    const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]);
    assert.ok(download.suggestedFilename().endsWith('.mcworld'));
    await assert.rejects(inspect(fs.readFileSync(await download.path()), release), /すでに/);
    await page.click('#reset');
    await page.waitForSelector('#choose:enabled');
    console.log(width + 'px ファイル拒否・旧版の変換・ダウンロード・選び直しに合格');
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
}
