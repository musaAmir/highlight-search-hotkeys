chrome.storage.sync.get('dict', ({ dict }) => {
    if (!dict) {
        return;
    }

    const settings = dict;
    let hoveredLink = null;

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

    // Track hovered link for copy-on-hover
    if (settings.copyLinkOnHover) {
        document.addEventListener('mouseover', (event) => {
            let target = event.target;
            while (target && target.tagName !== 'A') {
                target = target.parentElement;
            }
            hoveredLink = target && target.href ? target : null;
        });
    }

    document.addEventListener('keydown', (event) => {
        // Don't interfere with normal typing/shortcuts inside input areas
        if (isInputField(event.target)) {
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
            (isMeta || isCtrl) &&
            !event.shiftKey &&
            key === 'c'
        ) {
            event.preventDefault();
            navigator.clipboard.writeText(hoveredLink.href).then(() => {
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
            navigator.clipboard.writeText(url).then(() => {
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
