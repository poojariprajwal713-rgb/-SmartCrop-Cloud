let smartCropInstallPrompt = null;

window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    smartCropInstallPrompt = event;
});

document.addEventListener("DOMContentLoaded", () => {

    if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" })
            .catch(error => console.error("PWA error:", error));
    }

    if (
        window.matchMedia("(display-mode: standalone)").matches ||
        navigator.standalone
    ) return;

    const button = document.createElement("button");

    button.id = "smartCropInstall";
    button.type = "button";
    button.textContent = "Install SmartCrop App";

    button.style.cssText = `
        position: fixed;
        bottom: 85px;
        right: 15px;
        z-index: 9999;
        background: linear-gradient(135deg, #166534, #22c55e);
        color: white;
        padding: 14px 20px;
        border: none;
        border-radius: 30px;
        font-size: 14px;
        font-weight: bold;
        box-shadow: 0 5px 20px rgba(0,0,0,0.25);
        cursor: pointer;
    `;

    document.body.appendChild(button);

    button.addEventListener("click", async () => {

        if (smartCropInstallPrompt) {
            await smartCropInstallPrompt.prompt();

            const result = await smartCropInstallPrompt.userChoice;

            if (result.outcome === "accepted") {
                button.remove();
            }

            smartCropInstallPrompt = null;

        } else if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) {

            alert("Open SmartCrop in Safari. Tap Share, then Add to Home Screen.");

        } else {

            alert("Open your browser menu and select Install App or Add to Home Screen, if available.");
        }
    });

    window.addEventListener("appinstalled", () => {
        button.remove();
    });
});