// Run against the release ZIP using Puppeteer 25 and a temporary Chrome profile.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const puppeteer = require('puppeteer').default;
const {version} = require('../manifest.json');

async function check() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'reader-test-'));
  const dir = path.join(tmp, 'extension');
  execFileSync('unzip', ['-q', 'dist/natural-reader-' + version + '.zip', '-d', dir]);
  const start = () => puppeteer.launch({
    pipe: true, headless: true, enableExtensions: true,
    userDataDir: path.join(tmp, 'profile'),
    executablePath: process.env.CHROME_PATH
  });
  let browser;
  async function popup() {
    const id = await browser.installExtension(dir);
    const page = await browser.newPage();
    page.setDefaultTimeout(5000);
    await page.goto('chrome-extension://' + id + '/popup.html');
    return page;
  }
  const visible = (page, id) => page.waitForSelector('#' + id, {visible: true});
  try {
    browser = await start();
    let page = await popup();
    await visible(page, 'key');
    await page.type('#key', 'test-only');
    await page.click('#save');
    await visible(page, 'saved');
    await browser.close();
    browser = await start();
    page = await popup();
    await visible(page, 'saved');
    assert.equal(await page.$eval('#key', input => input.value), '');
    await page.click('#replace');
    await page.type('#key', 'replacement-only');
    await page.click('#save');
    await visible(page, 'saved');
    console.log('Passed setup, full Chrome restart, and replacement');

    // Intercept a permitted origin locally so scripting works without a physical shortcut.
    const article = await browser.newPage();
    await article.setViewport({width: 1280, height: 800});
    await article.setRequestInterception(true);
    const body = fs.readFileSync(path.join(__dirname, 'reading.html'), 'utf8');
    article.on('request', r => r.respond({status: 200, contentType: 'text/html; charset=utf-8', body}));
    await article.goto('https://openrouter.ai/reader-test');
    await article.evaluate(() => window.getSelection().selectAllChildren(document.querySelector('span')));
    const worker = await (await browser.waitForTarget(t => t.type() === 'service_worker')).worker();
    worker.on('console', msg => console.log(msg.text()));
    await worker.evaluate(() => {
      globalThis.calls = [];
      globalThis.fetch = async (url, options) => {
        calls.push({url, body: JSON.parse(options.body), auth: options.headers.Authorization});
        if (calls.length === 2) return new Response('do not display', {status: 401});
        return Response.json({choices: [{message: {content: '我们知道，成功的希望很渺茫。'}}]});
      };
    });
    const translate = () => worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({active: true, lastFocusedWindow: true});
      await translateTabSelection(tab.id);
    });
    await translate();
    const calls = await worker.evaluate(() => calls);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://openrouter.ai/api/v1/chat/completions');
    assert.equal(calls[0].auth, 'Bearer replacement-only');
    assert.match(calls[0].body.messages[1].content, /We knew it was a long shot\.\n\nSURROUNDING CONTEXT.*\n.*festival/);
    assert.equal(await article.$eval('.nr-translation', el => el.textContent), '我们知道，成功的希望很渺茫。');
    await new Promise(resolve => setTimeout(resolve, 350));
    if (process.env.STORE_SCREENSHOT) await article.screenshot({path: 'store/translation.png'});
    await translate();
    assert.match(await article.$eval('.nr-error-text', el => el.textContent), /API Key/);
    assert.equal((await article.$$('#natural-reader-card')).length, 1);
    await article.keyboard.press('Escape');
    assert.equal((await article.$$('#natural-reader-card')).length, 0);
    console.log('Passed selection, contextual translation, repeated injection, 401 and dismissal');

    await page.bringToFront();
    await page.click('#remove');
    await page.click('#delete');
    await visible(page, 'key');
    await page.reload();
    await visible(page, 'key');
    await article.bringToFront();
    await translate();
    assert.match(await article.$eval('.nr-error-text', el => el.textContent), /保存/);
    assert.equal(await worker.evaluate(() => calls.length), 2);
    console.log('Passed removal, reload and no request without key');
  } finally {
    await browser?.close();
    fs.rmSync(tmp, {recursive: true, force: true});
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
