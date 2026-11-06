
function getDefaultSettings() {
    return {
        "search1": "https://www.google.com/search?q=",
        "search2": "https://en.wikipedia.org/wiki/Special:Search/",
        "search3": "https://www.google.com/search?&tbm=isch&q=",
        "search4": "https://www.youtube.com/results?search_query=",
        "openNewTab": true,
        "openOnLeft": false,
        "openInBackground": false,
        "openURLDirectly": false,
        "copyLinkOnHover": true,
        "copyCurrentUrlHotkey": true
    };
}

function validURL(str) {
    var pattern = new RegExp('^(https?:\\/\\/)?' + // protocol
        '((([a-z\\d]([a-z\\d-]*[a-z\\d])*)\\.)+[a-z]{2,}|' + // domain name
        '((\\d{1,3}\\.){3}\\d{1,3}))' + // OR ip (v4) address
        '(\\:\\d+)?(\\/[-a-z\\d%_.~+]*)*' + // port and path
        '(\\?[;&a-z\\d%_.~+=-]*)?' + // query string
        '(\\#[-a-z\\d_]*)?$', 'i'); // fragment locator
    return !!pattern.test(str);
}

chrome.runtime.onInstalled.addListener(() => {
    chrome.storage.sync.get('dict', ({ dict }) => {
        // Merge so settings added in newer versions get their defaults on update
        chrome.storage.sync.set({ dict: Object.assign(getDefaultSettings(), dict) });
    });
});

chrome.commands.onCommand.addListener((command, tab) => {
    // Chrome passes no tab when the shortcut fires outside a page, e.g. in DevTools
    if (!tab || tab.id === undefined) { return; }

    chrome.storage.sync.get('dict', ({ dict }) => {
        if (!dict) { return; }

        const searchURL = dict[command];
        if (!searchURL) { return; }

        chrome.scripting.executeScript({
            target: { tabId: tab.id, allFrames: true },
            function: () => window.getSelection().toString()
        }, (injectionResults) => {
            if (chrome.runtime.lastError) {
                console.error(chrome.runtime.lastError.message);
                return;
            }
            if (injectionResults && injectionResults.length > 0) {
                // The selection can be inside an iframe, so take the first frame that has one
                const selectedText = injectionResults.map(r => (r.result || '').trim()).find(Boolean);
                if (selectedText) {
                    let targetURL;
                    if (dict.openURLDirectly && validURL(selectedText)) {
                        targetURL = /^https?:\/\//i.test(selectedText) ? selectedText : "https://" + selectedText;
                    } else {
                        targetURL = searchURL + encodeURIComponent(selectedText);
                    }

                    if (dict.openNewTab) {
                        chrome.tabs.create({
                            url: targetURL,
                            index: dict.openOnLeft ? tab.index : tab.index + 1,
                            active: !dict.openInBackground
                        });
                    } else {
                        chrome.tabs.update(tab.id, { url: targetURL });
                    }
                }
            }
        });
    });
});
