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
  const preview = async (page, name, selector) => {
    if (!process.env.PREVIEW_DIR) return;
    const target = selector ? await page.$(selector) : page;
    await target.screenshot({path: path.join(process.env.PREVIEW_DIR, name + '.png')});
  };
  try {
    browser = await start();
    let page = await popup();
    await visible(page, 'key');
    await preview(page, 'setup', 'body');
    if (process.env.STORE_SCREENSHOT) {
      await page.setViewport({width: 1280, height: 800});
      const style = await page.addStyleTag({content: `
        html { display: grid; place-items: center; height: 100%; background: #dfefeb; }
        body { background: white; border-radius: 16px; overflow: hidden;
          box-shadow: 0 18px 56px #14383223; zoom: 1.5; }
      `});
      await page.screenshot({path: 'store/setup.png'});
      await style.evaluate(node => node.remove());
    }
    await page.type('#key', 'sk-or-v1-' + 'a'.repeat(64));
    await page.click('#save');
    await visible(page, 'saved');
    await browser.close();
    browser = await start();
    page = await popup();
    await visible(page, 'saved');
    assert.equal(await page.$eval('#key', input => input.value), '');
    await preview(page, 'ready', 'body');
    assert.equal(await page.$eval('#manage', el => el.open), false);
    await page.click('#manage summary');
    await page.click('#replace');
    await page.click('#cancel');
    await page.click('#replace');
    await page.type('#key', 'sk-or-v1-' + 'b'.repeat(64));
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
    assert.equal(calls[0].auth, 'Bearer sk-or-v1-' + 'b'.repeat(64));
    assert.match(calls[0].body.messages[1].content, /We knew it was a long shot\.\n\nSURROUNDING CONTEXT.*\n.*festival/);
    assert.equal(await article.$eval('.nr-translation', el => el.textContent), '我们知道，成功的希望很渺茫。');
    await new Promise(resolve => setTimeout(resolve, 350));
    await preview(article, 'translation');
    if (process.env.STORE_SCREENSHOT) await article.screenshot({path: 'store/translation.png'});
    await translate();
    assert.match(await article.$eval('.nr-error-text', el => el.textContent), /API Key/);
    assert.equal((await article.$$('#natural-reader-card')).length, 1);
    await article.keyboard.press('Escape');
    assert.equal((await article.$$('#natural-reader-card')).length, 0);
    console.log('Passed selection, contextual translation, repeated injection, 401 and dismissal');

    await article.setViewport({width: 320, height: 480});
    const select = text => article.evaluate(value => {
      const el = document.querySelector('span');
      el.textContent = value;
      window.getSelection().selectAllChildren(el);
    }, text);
    await select('Bottom line');
    await article.evaluate(() => {
      document.querySelector('span').style.cssText = 'position:fixed;right:18px;bottom:18px';
    });
    await worker.evaluate(() => {
      globalThis.fetch = async () => Response.json({choices: [{message: {content: '最后一行'}}]});
    });
    await translate();
    assert.ok(await article.$eval('#natural-reader-card', card =>
      card.getBoundingClientRect().bottom < document.querySelector('span').getBoundingClientRect().top));
    await article.evaluate(() => { document.querySelector('span').style.cssText = ''; });
    await worker.evaluate(() => {
      globalThis.fetch = () => { calls.push({}); throw Error(); };
    });
    await select('x'.repeat(501));
    await translate();
    assert.match(await article.$eval('.nr-error-text', el => el.textContent), /500/);
    assert.equal(await worker.evaluate(() => calls.length), 2);
    await select('x'.repeat(500));
    await worker.evaluate(() => {
      globalThis.fetch = () => new Promise(resolve => {
        globalThis.finish = () => resolve(Response.json({choices: [{message: {content: '迟到的翻译'}}]}));
      });
    });
    const pending = translate();
    await article.waitForSelector('.nr-loading-card');
    await article.click('.nr-close');
    await worker.evaluate(() => finish());
    await pending;
    assert.equal((await article.$$('#natural-reader-card')).length, 0);
    await select('Test');
    await worker.evaluate(() => {
      globalThis.fetch = async () => Response.json({choices: [{message: {content: '译文'.repeat(160)}}]});
    });
    await translate();
    assert.ok(await article.$eval('.nr-translation', el => {
      const card = el.parentElement;
      const box = card.getBoundingClientRect();
      return box.left >= 0 && box.right <= innerWidth && box.bottom <= innerHeight &&
        card.scrollWidth <= card.clientWidth && card.scrollHeight > card.clientHeight;
    }));
    await article.mouse.click(2, 2);
    assert.equal((await article.$$('#natural-reader-card')).length, 0);
    console.log('Passed selection limit, late response dismissal and narrow layout');
    await page.bringToFront();
    await page.click('#manage summary');
    await page.click('#remove');
    await page.click('#keep');
    await page.click('#remove');
    await page.click('#delete');
    await visible(page, 'key');
    await page.reload();
    await visible(page, 'key');
    await article.bringToFront();
    await select('Test again');
    await worker.evaluate(() => { globalThis.fetch = () => { calls.push({}); throw Error(); }; });
    await translate();
    assert.match(await article.$eval('.nr-error-text', el => el.textContent), /保存/);
    assert.equal(await worker.evaluate(() => calls.length), 2);
    console.log('Passed removal, reload and no request without key');
    await page.bringToFront();
    await page.evaluate(() => chrome.storage.local.set({openRouterKey: 'sk-proj-' + 'x'.repeat(64)}));
    assert.equal(await worker.evaluate(() => getCredential()), null);
    await page.evaluate(() => chrome.storage.local.set({openRouterKey: 'sk-or-v1-' + 'c'.repeat(64)}));
    await page.reload();
    await visible(page, 'saved');
    assert.equal(await page.$eval('#provider', el => el.textContent), 'OpenRouter');
    await page.click('#manage summary');
    await page.click('#replace');
    await page.type('#key', 'sk-unknown-key');
    await page.click('#save');
    await visible(page, 'status');
    assert.match(await page.$eval('#status', el => el.textContent), /Unknown/);
    const setInput = value => page.$eval('#key', (el, key) => {
      el.value = key;
      el.dispatchEvent(new Event('input'));
    }, value);
    const project = 'sk-proj-' + 'x'.repeat(64);
    await setInput(project);
    await page.evaluate(() => { chrome.permissions.request = async () => false; });
    await page.click('#save');
    await page.waitForFunction(() => document.querySelector('#status').textContent.includes('declined'));
    assert.equal(await worker.evaluate(async () => (await getCredential()).provider), 'OpenRouter');
    await worker.evaluate(() => {
      chrome.permissions.contains = async () => true;
      globalThis.fetch = async (url, options) => {
        calls.push({url, body: JSON.parse(options.body), auth: options.headers.Authorization});
        return Response.json({choices: [{message: {content: '成功'}}]});
      };
    });
    for (const [provider, key, origin, model] of [
      ['OpenAI', project, 'https://api.openai.com', 'gpt-5.4-mini'],
      ['Gemini', 'AQ.' + 'y'.repeat(60), 'https://generativelanguage.googleapis.com', 'gemini-3.8-flash'],
      ['Gemini', 'AIza' + 'z'.repeat(35), 'https://generativelanguage.googleapis.com', 'gemini-3.8-flash']
    ]) {
      await page.bringToFront();
      if (key !== project) {
        await page.click('#manage summary');
        await page.click('#replace');
      }
      await setInput(key);
      assert.equal(await page.$eval('#detected', el => el.textContent), provider + ' detected');
      await page.evaluate(() => {
        chrome.permissions.request = async ({origins}) => {
          window.requested = origins;
          return true;
        };
      });
      await page.click('#save');
      await visible(page, 'saved');
      assert.deepEqual(await page.evaluate(() => window.requested), [origin + '/*']);
      assert.equal(await page.$eval('#provider', el => el.textContent), provider);
      assert.equal(await page.evaluate(async () => (await chrome.storage.local.get('openRouterKey')).openRouterKey), null);
      await article.bringToFront();
      await select('Try this');
      const before = await worker.evaluate(() => calls.length);
      await translate();
      assert.equal(await worker.evaluate(() => calls.length), before + 1);
      const last = await worker.evaluate(() => calls.at(-1));
      assert.equal(new URL(last.url).origin, origin);
      assert.equal(last.body.model, model);
      assert.equal(last.auth, 'Bearer ' + key);
      assert.equal(await article.$eval('.nr-translation', el => el.textContent), '成功');
    }
    console.log('Passed legacy key, unknown format, denied permission and provider routing (mock permissions and API)');
  } finally {
    await browser?.close();
    fs.rmSync(tmp, {recursive: true, force: true});
  }
}
check().catch(error => { console.error(error); process.exitCode = 1; });
