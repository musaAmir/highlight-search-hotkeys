importScripts('defaults.js');

chrome.runtime.onInstalled.addListener(() => {
    chrome.storage.sync.get('dict', ({ dict }) => {
        // Merge so settings added in newer versions get their defaults on update
        chrome.storage.sync.set({ dict: sanitizeSettings(dict) });
    });
});

chrome.commands.onCommand.addListener((command, tab) => {
    // Chrome passes no tab when the shortcut fires outside a page, e.g. in DevTools
    if (!tab || tab.id === undefined) { return; }

    chrome.storage.sync.get('dict', ({ dict }) => {
        const settings = sanitizeSettings(dict);
        if (!settings[command]) { return; }

        chrome.scripting.executeScript({
            target: { tabId: tab.id, allFrames: true },
            function: () => window.getSelection().toString()
        }, (injectionResults) => {
            if (chrome.runtime.lastError) {
                console.error(chrome.runtime.lastError.message);
                return;
            }
            // The selection can be inside an iframe, so take the first frame that has one
            const selectedText = (injectionResults || [])
                .map(r => (r.result || '').trim())
                .find(Boolean);
            if (!selectedText) { return; }

            const url = (settings.openURLDirectly && toDirectUrl(selectedText)) ||
                buildSearchUrl(settings[command], selectedText);
            if (url) { openUrl(url, tab, settings); }
        });
    });
});

async function openUrl(url, tab, settings) {
    if (!settings.openNewTab) {
        await chrome.tabs.update(tab.id, { url });
        return;
    }

    const active = !settings.openInBackground;
    try {
        await chrome.tabs.create({
            url,
            active,
            index: settings.openOnLeft ? tab.index : tab.index + 1,
            // The window the text was selected in, which isn't always the one Chrome would pick
            windowId: tab.windowId,
            // Closing the search returns to the page it came from
            openerTabId: tab.id
        });
    } catch {
        // Popup and app windows can't hold more tabs, so let Chrome choose a window
        await chrome.tabs.create({ url, active });
    }
}
