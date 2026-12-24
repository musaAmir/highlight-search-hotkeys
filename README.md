# Highlight Search Hotkeys

Chrome extension to quick-search highlighted text with keyboard shortcuts.

## How it works

1. Select text on any web page.
2. Press a shortcut to search for it on your chosen website.

Default shortcuts:

| Shortcut | Searches on |
|----------|-------------|
| Alt+Q    | Google |
| Alt+W    | Wikipedia |
| Alt+A    | Google Images |
| Alt+S    | YouTube |

Search websites and shortcuts are customizable from the extension's settings. The selected text is added at the end of the address, or where you write `%s`, for example `https://example.com/find?q=%s&lang=en`.

## More features

- Open selected text as a URL directly.
- Copy a link by hovering over it and pressing Cmd/Ctrl+C.
- Copy the current page URL with Cmd/Ctrl+Shift+C.
- Import and export your settings as JSON.

## Tests

`npm install` and `npm test` (only needed for development, leave `node_modules` out of the store upload).

GitHub also runs `npm run test:browser` on every pull request: it loads the extension in Chromium and presses real keys. See `.github/workflows/test.yml` for what it needs.

## Credits

Originally forked from [Juuso-h/hotkeys-for-search](https://github.com/Juuso-h/hotkeys-for-search).
