'use strict';
const assert = require('node:assert/strict');
const { afterEach, beforeEach, test } = require('node:test');
const { focusWindow, openBrowser, sleep, until, xdotool } = require('./harness');

const PAGE = `<title>Article</title>
  <p id="words">black cats &amp; dogs</p><p id="address">example.org/path?a=1</p>
  <a id="link" href="https://link.test/there">A link</a>
  <iframe src="https://frame.test/inner"></iframe>`;

let context;
let page;
let worker;
let id;

beforeEach(async () => {
  ({ context, page, worker, id } = await openBrowser((url) => {
    if (url.host === 'article.test') return PAGE;
    if (url.host === 'frame.test') return '<p id="words">framed words</p>';
    return `<title>${url.host}</title>`;
  }));
  // The defaults are written when the extension is installed
  await until(() => worker.evaluate(async () => (await chrome.storage.sync.get('dict')).dict), 'the defaults');
  await page.goto('https://article.test/');
});
afterEach(() => context?.close());

const select = (target, selector) =>
  target.evaluate((s) => {
    window.focus();
    window.getSelection().selectAllChildren(document.querySelector(s));
  }, selector);

async function pressAndGetTab(shortcut) {
  const [opened] = await Promise.all([
    context.waitForEvent('page', { timeout: 5000 }),
    Promise.resolve().then(() => xdotool('key', shortcut))
  ]);
  await until(() => opened.url() !== 'about:blank', 'the new tab to load');
  return opened;
}

async function openOptions() {
  const options = await context.newPage();
  await options.goto(`chrome-extension://${id}/options.html`);
  await until(() => options.inputValue('#search1'), 'the settings');
  return options;
}

test('Chrome gives all four shortcuts their keys', async () => {
  const commands = await worker.evaluate(() => chrome.commands.getAll());
  const shortcuts = Object.fromEntries(commands.map((c) => [c.name, c.shortcut]));
  assert.deepEqual(
    ['search1', 'search2', 'search3', 'search4'].map((name) => shortcuts[name]),
    ['Alt+Q', 'Alt+W', 'Alt+A', 'Alt+S']
  );
});

test('a shortcut searches for the selected text in a tab next to this one', async () => {
  await context.newPage();
  await focusWindow(page);
  await select(page, '#words');
  const opened = await pressAndGetTab('alt+q');
  assert.equal(opened.url(), 'https://www.google.com/search?q=black%20cats%20%26%20dogs');
  const tabs = await worker.evaluate(() => chrome.tabs.query({}));
  const index = (part) => tabs.find((tab) => tab.url.includes(part)).index;
  assert.equal(index('google.com'), index('article.test') + 1);
});

test('text selected in an iframe works', async () => {
  await focusWindow(page);
  await select(page.frames().find((frame) => frame.url().includes('frame.test')), '#words');
  const opened = await pressAndGetTab('alt+w');
  assert.match(opened.url(), /wikipedia\.org\/wiki\/Special:Search\/framed%20words$/);
});

test('settings reach the shortcut: %s and opening addresses directly', async () => {
  const options = await openOptions();
  await options.fill('#search1', 'find.test/?q=%s&lang=en');
  await options.check('#openURLDirectly');
  await sleep(600);
  await options.close();
  await focusWindow(page);
  await select(page, '#words');
  const found = await pressAndGetTab('alt+q');
  assert.equal(found.url(), 'https://find.test/?q=black%20cats%20%26%20dogs&lang=en');
  await found.close();
  await focusWindow(page);
  await select(page, '#address');
  assert.equal((await pressAndGetTab('alt+q')).url(), 'https://example.org/path?a=1');
});

test('a setting typed right before the tab is closed is kept', async () => {
  const options = await openOptions();
  await focusWindow(options);
  await options.focus('#search1');
  await options.keyboard.press('Control+A');
  await options.keyboard.type('late.test/?q=');
  const closed = options.waitForEvent('close');
  xdotool('key', 'ctrl+w');
  await closed;
  const reopened = await openOptions();
  assert.equal(await reopened.inputValue('#search1'), 'late.test/?q=');
});

test('Ctrl+C copies the link under the pointer, Ctrl+Shift+C the page address', async () => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'https://article.test' });
  await focusWindow(page);
  await page.hover('#link');
  await page.keyboard.press('Control+C');
  await until(async () => /Copied link/.test(await page.textContent('body')), 'the message');
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'https://link.test/there');
  await page.keyboard.press('Control+Shift+C');
  await until(async () => /Copied current URL/.test(await page.textContent('body')), 'the message');
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), 'https://article.test/');
});
