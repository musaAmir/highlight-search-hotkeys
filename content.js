chrome.storage.sync.get('dict', ({ dict }) => {
    let settings = sanitizeSettings(dict);
    let hoveredLink = null;

    // Apply changes from the options page to tabs that are already open
    chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'sync' && changes.dict && changes.dict.newValue) {
            settings = sanitizeSettings(changes.dict.newValue);
        }
    });

    function isInputField(element) {
        if (!element || !element.tagName) return false;
        const tagName = element.tagName.toLowerCase();
        const type = element.type ? element.type.toLowerCase() : '';

        const inputTypes = ['text', 'password', 'email', 'search', 'tel', 'url', 'number'];

        return (
            tagName === 'textarea' ||
            tagName === 'select' ||
            (tagName === 'input' && inputTypes.includes(type)) ||
            element.isContentEditable
        );
    }

    // navigator.clipboard only exists on https pages, so http pages use the older route
    function copyText(text) {
        if (navigator.clipboard) {
            return navigator.clipboard.writeText(text);
        }
        const previousFocus = document.activeElement;
        const area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const copied = document.execCommand('copy');
        area.remove();
        if (previousFocus && previousFocus.focus) {
            previousFocus.focus();
        }
        return copied ? Promise.resolve() : Promise.reject(new Error('Copy failed'));
    }

    // Track hovered link for copy-on-hover
    document.addEventListener('mouseover', (event) => {
        let target = event.target;
        while (target && target.tagName !== 'A') {
            target = target.parentElement;
        }
        hoveredLink = target && target.href ? target : null;
    });
    document.documentElement.addEventListener('mouseleave', () => {
        hoveredLink = null;
    });

    document.addEventListener('keydown', (event) => {
        // Only real key presses may write to the clipboard, not events made up by the page
        if (!event.isTrusted || event.repeat) {
            return;
        }

        // Don't interfere with normal typing/shortcuts inside input areas
        // composedPath()[0] is the real element, even inside a shadow root
        if (isInputField(event.composedPath()[0])) {
            return;
        }

        // Guard against undefined event.key (e.g., modifier-only key presses)
        if (!event.key) {
            return;
        }

        const key = event.key.toLowerCase();
        const isMeta = event.metaKey;
        const isCtrl = event.ctrlKey;

        // 1) Copy hovered link: Cmd/Ctrl + C (no Shift) when enabled
        if (
            settings.copyLinkOnHover &&
            hoveredLink &&
            hoveredLink.isConnected &&
            !window.getSelection().toString() && // Selected text gets the normal copy
            (isMeta || isCtrl) &&
            !event.shiftKey &&
            key === 'c'
        ) {
            event.preventDefault();
            copyText(hoveredLink.href).then(() => {
                showToast('Copied link');
            }).catch(() => {
                showToast('Could not copy link');
            });
            return;
        }

        // 2) Copy current page URL: Cmd+Shift+C (Mac) or Ctrl+Shift+C (Win/Linux)
        if (
            settings.copyCurrentUrlHotkey &&
            (isMeta || isCtrl) &&
            event.shiftKey &&
            key === 'c'
        ) {
            event.preventDefault();
            const url = window.location.href;
            copyText(url).then(() => {
                showToast('Copied current URL');
            }).catch(() => {
                showToast('Could not copy URL');
            });
        }
    });

    function showToast(message) {
        const existing = document.getElementById('hotkeys-for-search-toast');
        if (existing) {
            existing.remove();
        }

        const toast = document.createElement('div');
        toast.id = 'hotkeys-for-search-toast';
        toast.textContent = message;

        toast.style.position = 'fixed';
        toast.style.top = '12px';
        toast.style.right = '12px';
        toast.style.zIndex = '2147483647';
        toast.style.padding = '10px 18px';
        toast.style.borderRadius = '12px';
        toast.style.backgroundColor = 'rgba(0, 0, 0, 0.85)';
        toast.style.color = '#f5f5f5';
        toast.style.fontSize = '14px';
        toast.style.fontFamily = 'system-ui, -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif';
        toast.style.boxShadow = '0 10px 25px rgba(0, 0, 0, 0.6)';
        toast.style.pointerEvents = 'none';
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-4px)';
        toast.style.transition = 'opacity 0.18s ease, transform 0.18s ease';

        document.body.appendChild(toast);

        requestAnimationFrame(() => {
            toast.style.opacity = '1';
            toast.style.transform = 'translateY(0)';
        });

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(-4px)';
        }, 1200);

        setTimeout(() => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 1600);
    }
});
