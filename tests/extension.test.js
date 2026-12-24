const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');
const { JSDOM } = require('jsdom');

const read = (file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const defaults = {};
vm.runInNewContext(
    `${read('defaults.js')}\nObject.assign(out, { getDefaultSettings, sanitizeSettings, buildSearchUrl, toDirectUrl });`,
    { out: defaults, URL }
);
const { getDefaultSettings, sanitizeSettings, buildSearchUrl, toDirectUrl } = defaults;

test('adds the text at the end, or where %s stands', () => {
    assert.equal(buildSearchUrl('https://a.example/?q=', 'två ord & $&'),
        'https://a.example/?q=tv%C3%A5%20ord%20%26%20%24%26');
    assert.equal(buildSearchUrl('https://a.example/%s?lang=sv', '$& x'), 'https://a.example/%24%26%20x?lang=sv');
    assert.equal(buildSearchUrl(' a.example/?q=', 'x'), 'https://a.example/?q=x');
    assert.equal(buildSearchUrl('localhost:3000/?q=', 'x'), 'https://localhost:3000/?q=x');
    assert.equal(buildSearchUrl('  ', 'x'), null);
});

test('recognizes addresses, and searches for everything else', () => {
    assert.equal(toDirectUrl('example.com/a,b?x=1#/part'), 'https://example.com/a,b?x=1#/part');
    assert.equal(toDirectUrl('http://localhost:8080/x'), 'http://localhost:8080/x');
    assert.equal(toDirectUrl('192.168.1.10:81'), 'https://192.168.1.10:81/');
    assert.equal(toDirectUrl('räksmörgås.se'), 'https://xn--rksmrgs-5wao1o.se/');
    for (const text of ['hello', 'two words.com', '1.5', 'me@example.com', 'https://bank.com@evil.example/',
        'example.com,', '999.1.1.1', 'https://']) {
        assert.equal(toDirectUrl(text), null, text);
    }
});

test('a long word is checked at once', () => {
    const started = Date.now();
    assert.equal(toDirectUrl('a'.repeat(50000) + '!'), null);
    assert.equal(toDirectUrl('a.'.repeat(20000) + '!'), null);
    assert.ok(Date.now() - started < 1000);
});

test('settings with the wrong type fall back to their defaults', () => {
    const settings = sanitizeSettings({ search1: 5, openNewTab: 'no', openOnLeft: true, extra: 1 });
    assert.deepEqual({ ...settings }, { ...getDefaultSettings(), openOnLeft: true });
    assert.deepEqual({ ...sanitizeSettings(undefined) }, { ...getDefaultSettings() });
});

function loadBackground({ dict, selection = 'cats', failWithWindow = false } = {}) {
    const calls = { created: [], updated: [] };
    let onCommand;
    const context = vm.createContext({
        URL,
        console,
        importScripts: (file) => vm.runInContext(read(file), context),
        chrome: {
            runtime: { onInstalled: { addListener() {} } },
            commands: { onCommand: { addListener: (fn) => { onCommand = fn; } } },
            storage: { sync: { get: (key, callback) => callback({ dict }) } },
            scripting: { executeScript: (options, callback) => callback([{ result: '' }, { result: selection }]) },
            tabs: {
                async create(options) {
                    if (failWithWindow && options.windowId !== undefined) throw new Error('not a normal window');
                    calls.created.push({ ...options });
                },
                async update(id, options) { calls.updated.push([id, options.url]); }
            }
        }
    });
    vm.runInContext(read('background.js'), context);
    calls.press = async (command) => {
        onCommand(command, { id: 7, index: 3, windowId: 2 });
        await new Promise(setImmediate);
    };
    return calls;
}

test('opens the search next to its page, in the same window', async () => {
    const calls = loadBackground();
    await calls.press('search1');
    assert.deepEqual(calls.created, [{
        url: 'https://www.google.com/search?q=cats', active: true, index: 4, windowId: 2, openerTabId: 7
    }]);
});

test('still opens from a popup window, which cannot hold more tabs', async () => {
    const calls = loadBackground({ failWithWindow: true });
    await calls.press('search1');
    assert.deepEqual(calls.created, [{ url: 'https://www.google.com/search?q=cats', active: true }]);
});

test('an empty address does nothing, and direct addresses open directly', async () => {
    const empty = loadBackground({ dict: { search1: '' } });
    await empty.press('search1');
    assert.deepEqual(empty.created, []);

    const direct = loadBackground({ dict: { openURLDirectly: true, openNewTab: false }, selection: 'example.com' });
    await direct.press('search1');
    assert.deepEqual(direct.updated, [[7, 'https://example.com/']]);
});

async function loadOptions(dict) {
    const dom = new JSDOM(read('options.html').replace(/<script.*?<\/script>/g, ''), {
        url: 'https://options.example/', runScripts: 'outside-only'
    });
    const { window } = dom;
    const saves = [];
    const runtime = { lastError: null };
    window.chrome = {
        runtime,
        commands: { getAll: (callback) => callback([]) },
        tabs: { create() {} },
        storage: { sync: {
            get: (key, callback) => callback({ dict }),
            set: (value, callback) => { saves.push({ ...value.dict }); callback?.(); }
        } }
    };
    window.eval(`${read('defaults.js')}\n${read('options.js')}`);
    await new Promise((resolve) => window.addEventListener('load', resolve));
    const input = window.document.getElementById('search1');
    return {
        window, saves, runtime,
        type(value) {
            for (let end = 1; end <= value.length; end++) {
                input.value = value.slice(0, end);
                input.dispatchEvent(new window.Event('input'));
            }
        }
    };
}

test('typing an address saves once, not on every letter', async () => {
    const page = await loadOptions();
    page.type('https://a.example/?q=');
    assert.equal(page.saves.length, 0);
    await new Promise((resolve) => setTimeout(resolve, 500));
    assert.equal(page.saves.length, 1);
    assert.equal(page.saves[0].search1, 'https://a.example/?q=');
});

test('closing the popup saves what was just typed', async () => {
    const page = await loadOptions();
    page.type('https://b.example/');
    page.window.dispatchEvent(new page.window.Event('pagehide'));
    assert.equal(page.saves.at(-1).search1, 'https://b.example/');
    page.window.dispatchEvent(new page.window.Event('pagehide'));
    assert.equal(page.saves.length, 1);
});

test('a failed save is shown', async () => {
    const page = await loadOptions();
    page.runtime.lastError = { message: 'quota' };
    page.window.document.getElementById('openNewTab').click();
    assert.match(page.window.document.getElementById('saveStatus').textContent, /quota/);
});

test('events made up by the page never reach the clipboard', async () => {
    const dom = new JSDOM('<body><a href="https://a.example/">x</a></body>', {
        url: 'http://page.example/', runScripts: 'outside-only', pretendToBeVisual: true
    });
    const { window } = dom;
    const copied = [];
    let keydown;
    const add = window.document.addEventListener.bind(window.document);
    window.document.addEventListener = (type, fn, ...rest) => {
        if (type === 'keydown') keydown = fn;
        add(type, fn, ...rest);
    };
    window.document.execCommand = () => { copied.push(window.document.querySelector('textarea').value); return true; };
    window.chrome = { storage: { sync: { get: (key, callback) => callback({}) }, onChanged: { addListener() {} } } };
    window.eval(`(() => {${read('defaults.js')}\n${read('content.js')}\n})()`);

    window.document.querySelector('a').dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true }));
    const event = { key: 'c', ctrlKey: true, composedPath: () => [window.document.body], preventDefault() {} };
    keydown({ ...event, isTrusted: false });
    assert.deepEqual(copied, []);
    keydown({ ...event, isTrusted: true });
    assert.deepEqual(copied, ['https://a.example/']);
});
