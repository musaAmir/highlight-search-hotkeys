document.addEventListener('DOMContentLoaded', function() {
    // --- UI Elements ---
    const search1Input = document.getElementById("search1");
    const search2Input = document.getElementById("search2");
    const search3Input = document.getElementById("search3");
    const search4Input = document.getElementById("search4");
    const openNewTabCheckbox = document.getElementById("openNewTab");
    const openOnLeftCheckbox = document.getElementById("openOnLeft");
    const openInBackgroundCheckbox = document.getElementById("openInBackground");
    const openURLDirectlyCheckbox = document.getElementById("openURLDirectly");
    const copyLinkOnHoverCheckbox = document.getElementById("copyLinkOnHover");
    const copyCurrentUrlHotkeyCheckbox = document.getElementById("copyCurrentUrlHotkey");
    const defaultsButton = document.getElementById("Defaults");
    const shortcutsLink = document.getElementById('shortcutsLink');
    const openOnLeftLabel = document.getElementById("openOnLeftLabel");
    const openInBackgroundLabel = document.getElementById("openInBackgroundLabel");
    const exportSettingsButton = document.getElementById("exportSettings");
    const importSettingsButton = document.getElementById("importSettings");
    const settingsJsonTextarea = document.getElementById("settingsJson");
    const importExportStatus = document.getElementById("importExportStatus");
    const saveStatus = document.getElementById("saveStatus");

    // --- Functions ---

    // Toggles the disabled state of sub-options for "Open in new tab"
    function enableNewTabSettings() {
        const isNewTabEnabled = openNewTabCheckbox.checked;
        openOnLeftCheckbox.disabled = !isNewTabEnabled;
        openInBackgroundCheckbox.disabled = !isNewTabEnabled;
        openOnLeftLabel.classList.toggle("disabled", !isNewTabEnabled);
        openInBackgroundLabel.classList.toggle("disabled", !isNewTabEnabled);
    }

    // Chrome allows about 120 saves a minute and drops the rest, so typing an address
    // must not save on every letter
    let pendingSave = null;
    function saveSettingsSoon() {
        clearTimeout(pendingSave);
        pendingSave = setTimeout(saveSettings, 400);
    }

    // Saves all current settings from the form to chrome.storage
    function saveSettings() {
        clearTimeout(pendingSave);
        pendingSave = null;
        const settings = {
            "search1": search1Input.value,
            "search2": search2Input.value,
            "search3": search3Input.value,
            "search4": search4Input.value,
            "openNewTab": openNewTabCheckbox.checked,
            "openOnLeft": openOnLeftCheckbox.checked,
            "openInBackground": openInBackgroundCheckbox.checked,
            "openURLDirectly": openURLDirectlyCheckbox.checked,
            "copyLinkOnHover": copyLinkOnHoverCheckbox.checked,
            "copyCurrentUrlHotkey": copyCurrentUrlHotkeyCheckbox.checked
        };
        chrome.storage.sync.set({ 'dict': settings }, () => {
            const error = chrome.runtime.lastError;
            saveStatus.textContent = error ? `Settings were not saved: ${error.message}` : "";
        });
    }

    // Populates the form with settings
    function populateOptions(settings) {
        search1Input.value = settings.search1;
        search2Input.value = settings.search2;
        search3Input.value = settings.search3;
        search4Input.value = settings.search4;
        openNewTabCheckbox.checked = settings.openNewTab;
        openOnLeftCheckbox.checked = settings.openOnLeft;
        openInBackgroundCheckbox.checked = settings.openInBackground;
        openURLDirectlyCheckbox.checked = settings.openURLDirectly;
        copyLinkOnHoverCheckbox.checked = settings.copyLinkOnHover;
        copyCurrentUrlHotkeyCheckbox.checked = settings.copyCurrentUrlHotkey;
        enableNewTabSettings();
    }

    function setImportExportStatus(message) {
        if (!importExportStatus) return;
        importExportStatus.textContent = message || "";
    }

    function exportSettings() {
        chrome.storage.sync.get('dict', storageData => {
            const settings = sanitizeSettings(storageData.dict);
            const json = JSON.stringify(settings, null, 2);
            settingsJsonTextarea.value = json;

            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(json)
                    .then(() => setImportExportStatus("Settings copied to clipboard."))
                    .catch(() => setImportExportStatus("Settings ready in the text area."));
            } else {
                setImportExportStatus("Settings ready in the text area.");
            }
        });
    }

    function importSettings() {
        const raw = settingsJsonTextarea.value.trim();
        if (!raw) {
            setImportExportStatus("Paste settings JSON before importing.");
            return;
        }

        let parsed;
        try {
            parsed = JSON.parse(raw);
        } catch (e) {
            setImportExportStatus("Invalid JSON. Please check and try again.");
            return;
        }

        if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
            setImportExportStatus("Invalid settings format.");
            return;
        }

        const mergedSettings = sanitizeSettings(parsed);
        clearTimeout(pendingSave);
        pendingSave = null;

        chrome.storage.sync.set({ 'dict': mergedSettings }, () => {
            if (chrome.runtime.lastError) {
                setImportExportStatus(`Settings were not imported: ${chrome.runtime.lastError.message}`);
                return;
            }
            populateOptions(mergedSettings);
            setImportExportStatus("Settings imported successfully.");
        });
    }
    
    // --- Event Listeners ---

    // Restore Defaults
    defaultsButton.addEventListener("click", () => {
        const defaultSettings = getDefaultSettings();
        populateOptions(defaultSettings);
        saveSettings(); // Save defaults immediately
    });

    // Link to Chrome extensions page
    shortcutsLink.addEventListener('click', () => {
        chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
        window.close();
    });

    // Enable/disable sub-options when "Open in new tab" is toggled
    openNewTabCheckbox.addEventListener("change", enableNewTabSettings);

    // Add event listeners to all inputs to save settings on change
    const inputs = [
        search1Input, search2Input, search3Input, search4Input,
        openNewTabCheckbox, openOnLeftCheckbox, openInBackgroundCheckbox,
        openURLDirectlyCheckbox, copyLinkOnHoverCheckbox, copyCurrentUrlHotkeyCheckbox
    ];
    inputs.forEach(input => {
        if (input.type !== 'checkbox') {
            input.addEventListener('input', saveSettingsSoon);
        }
        input.addEventListener('change', saveSettings);
    });

    // The popup closes as soon as it loses focus, so save what is still waiting
    window.addEventListener('pagehide', () => {
        if (pendingSave !== null) saveSettings();
    });

    if (exportSettingsButton) {
        exportSettingsButton.addEventListener("click", exportSettings);
    }

    if (importSettingsButton) {
        importSettingsButton.addEventListener("click", importSettings);
    }

    // --- Initial Load ---

    // Get current hotkeys for displaying on the page
    chrome.commands.getAll(commands => {
        document.getElementById("shortcut1").textContent = commands.find(c => c.name === 'search1')?.shortcut || 'N/A';
        document.getElementById("shortcut2").textContent = commands.find(c => c.name === 'search2')?.shortcut || 'N/A';
        document.getElementById("shortcut3").textContent = commands.find(c => c.name === 'search3')?.shortcut || 'N/A';
        document.getElementById("shortcut4").textContent = commands.find(c => c.name === 'search4')?.shortcut || 'N/A';
    });

    // Get stored settings and populate the options page
    chrome.storage.sync.get('dict', storageData => {
        // Merge so settings added in newer versions get their defaults
        populateOptions(sanitizeSettings(storageData.dict));
    });
});
