document.addEventListener("DOMContentLoaded", () => {

    const icons = {
        home: '<path d="m3 10 9-7 9 7v11h-6v-7H9v7H3z"/>',

        crops: '<path d="M12 22V3 M12 8C5 8 4 3 4 3c7 0 8 5 8 5 M12 13c7 0 8-5 8-5-7 0-8 5-8 5 M12 18c-7 0-8-5-8-5 7 0 8 5 8 5"/>',

        disease: '<path d="M8 3H3v5 M16 3h5v5 M3 16v5h5 M21 16v5h-5 M7 17C5 8 13 5 18 6c0 9-5 12-11 11 M7 17l8-8"/>',

        weather: '<circle cx="9" cy="8" r="4"/><path d="M9 1v2 M2 8H0 M3 2l2 2 M15 2l-2 2 M7 20a4 4 0 0 1 0-8 6 6 0 0 1 11-1 4.5 4.5 0 0 1 0 9z"/>',

        chat: '<path d="M21 11a9 9 0 0 1-9 9H4l2-5a9 9 0 1 1 15-4z"/><path d="M8 10h8 M8 14h5"/>',

        farmconnect: '<circle cx="7" cy="17" r="4"/><circle cx="19" cy="19" r="2"/><path d="M7 13V4h7l3 9h4v4 M5 4h11 M11 17h6 M19 9v4"/>',

        videos: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m10 9 5 3-5 3z"/>',

        catalogue: '<path d="M12 5v16 M12 5C9 2 5 3 3 4v15c4-1 7-1 9 2 M12 5c3-3 7-2 9-1v15c-4-1-7-1-9 2"/>',

        guide: '<path d="M12 22V10 M12 15C4 15 3 7 3 7c8 0 9 8 9 8 M12 10c0-7 9-8 9-8 0 8-9 8-9 8"/>',

        voice: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2 M12 19v3 M8 22h8"/>',

        profile: '<circle cx="12" cy="8" r="4"/><path d="M4 22v-3a8 8 0 0 1 16 0v3"/>'
    };

    function upgradeIcons() {

        document.querySelectorAll(
            ".sc-menu-item, .sc-bottom-nav button"
        ).forEach(button => {

            const page = button.dataset.scPage;

            const target = button.querySelector(
                ".sc-menu-icon, .sc-nav-icon"
            );

            if (!target || !icons[page]) return;

            if (target.dataset.vectorIcon === page) return;

            target.innerHTML = `
                <svg xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.7"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true">
                    ${icons[page]}
                </svg>
            `;

            target.dataset.vectorIcon = page;

        });
    }

    upgradeIcons();

    const app = document.getElementById("appSection");

    if (app) {
        new MutationObserver(upgradeIcons).observe(app, {
            childList: true,
            subtree: true
        });
    }

    console.log("SmartCrop Premium Icons Ready!");

});
