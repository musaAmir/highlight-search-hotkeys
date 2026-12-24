// Shared by the service worker, the content script and the settings page.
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

// Fill in settings that are missing (older versions) or have the wrong type (hand-edited import)
function sanitizeSettings(saved) {
    const settings = getDefaultSettings();
    for (const key of Object.keys(settings)) {
        if (saved && typeof saved[key] === typeof settings[key]) {
            settings[key] = saved[key];
        }
    }
    return settings;
}

// "%s" marks where the text goes. Without it the text is added at the end.
function buildSearchUrl(template, text) {
    let url = template.trim();
    if (!url) return null;
    if (!/^[a-z][a-z\d+.-]*:\/\//i.test(url)) {
        url = 'https://' + url;
    }
    const encoded = encodeURIComponent(text);
    // split/join, because replace() gives "$&" and similar in the text a special meaning
    return url.includes('%s') ? url.split('%s').join(encoded) : url + encoded;
}

// Returns the address when the selected text is one, otherwise null
function toDirectUrl(text) {
    if (/\s/.test(text)) return null;

    const hasScheme = /^https?:\/\//i.test(text);
    if (!hasScheme) {
        const host = text.split(/[/?#]/, 1)[0].replace(/:\d+$/, '');
        const isDomain = /^(?:[\p{L}\p{N}-]+\.)+(?:\p{L}{2,}|xn--[a-z\d-]+)$/iu.test(host);
        const isIPv4 = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(host);
        if (!isDomain && !isIPv4) return null;
    }

    try {
        const url = new URL(hasScheme ? text : 'https://' + text);
        // "https://bank.com@evil.com" opens evil.com, so search for it instead
        return url.username || url.password ? null : url.href;
    } catch {
        return null;
    }
}
