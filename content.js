chrome.storage.sync.get('dict', ({ dict }) => {
    if (dict && dict.copyLinkOnHover) {
        let hoveredLink = null;

        document.addEventListener("mouseover", (event) => {
            let target = event.target;
            while (target && target.tagName !== "A") {
                target = target.parentElement;
            }
            hoveredLink = target;
        });

        document.addEventListener("keydown", (event) => {
            if (hoveredLink && (event.metaKey || event.ctrlKey) && event.key === "c") {
                event.preventDefault();
                navigator.clipboard.writeText(hoveredLink.href).then(() => {
                    showCopiedIndication();
                });
            }
        });

        function showCopiedIndication() {
            const indication = document.createElement("div");
            indication.textContent = "Copied!";
            indication.style.position = "fixed";
            indication.style.left = "50%";
            indication.style.bottom = "25%";
            indication.style.transform = "translateX(-50%)";
            indication.style.backgroundColor = "rgba(0, 0, 0, 0.7)";
            indication.style.color = "white";
            indication.style.padding = "10px 20px";
            indication.style.borderRadius = "5px";
            indication.style.zIndex = "9999";
            indication.style.opacity = "1";
            indication.style.transition = "opacity 0.5s ease-in-out";
            indication.style.fontFamily = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif, 'Apple Color Emoji', 'Segoe UI Emoji', 'Segoe UI Symbol'";
            document.body.appendChild(indication);

            setTimeout(() => {
                indication.style.opacity = "0";
            }, 1000);

            setTimeout(() => {
                if (document.body.contains(indication)) {
                    document.body.removeChild(indication);
                }
            }, 1500);
        }
    }
});
