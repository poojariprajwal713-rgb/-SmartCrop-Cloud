
document.addEventListener("DOMContentLoaded", function () {
    const app = document.getElementById("appSection");
    if (!app) return;

    const page = document.createElement("section");
    page.id = "scVideosPage";
    page.className = "sc-video-page";
    page.hidden = true;

    app.appendChild(page);

    const translations = {
        en: {
            title: "Farming Video Tutorials",
            subtitle: "Learn farming through YouTube videos",
            placeholder: "Enter crop name (e.g. Coconut)",
            search: "Search YouTube Videos",
            watch: "Watch on YouTube",
            language: "English",
            topics: [
                "Crop Cultivation",
                "Disease Management",
                "Organic Farming",
                "Fertilizer Management",
                "Irrigation Methods",
                "Harvesting Techniques",
                "Modern Farming",
                "Government Farming Schemes"
            ]
        },
        kn: {
            title: "ಕೃಷಿ ವಿಡಿಯೋ ಪಾಠಗಳು",
            subtitle: "ಯೂಟ್ಯೂಬ್ ವಿಡಿಯೋಗಳ ಮೂಲಕ ಕೃಷಿ ಕಲಿಯಿರಿ",
            placeholder: "ಬೆಳೆಯ ಹೆಸರು ನಮೂದಿಸಿ",
            search: "ಯೂಟ್ಯೂಬ್ ವಿಡಿಯೋ ಹುಡುಕಿ",
            watch: "ಯೂಟ್ಯೂಬ್‌ನಲ್ಲಿ ವೀಕ್ಷಿಸಿ",
            language: "Kannada",
            topics: [
                "ಬೆಳೆ ಕೃಷಿ ವಿಧಾನ",
                "ಬೆಳೆ ರೋಗ ನಿರ್ವಹಣೆ",
                "ಸಾವಯವ ಕೃಷಿ",
                "ಗೊಬ್ಬರ ನಿರ್ವಹಣೆ",
                "ನೀರಾವರಿ ವಿಧಾನಗಳು",
                "ಕೊಯ್ಲು ವಿಧಾನಗಳು",
                "ಆಧುನಿಕ ಕೃಷಿ",
                "ಸರ್ಕಾರದ ಕೃಷಿ ಯೋಜನೆಗಳು"
            ]
        },
        hi: {
            title: "कृषि वीडियो ट्यूटोरियल",
            subtitle: "यूट्यूब वीडियो से खेती सीखें",
            placeholder: "फसल का नाम दर्ज करें",
            search: "यूट्यूब वीडियो खोजें",
            watch: "यूट्यूब पर देखें",
            language: "Hindi",
            topics: [
                "फसल की खेती",
                "फसल रोग प्रबंधन",
                "जैविक खेती",
                "उर्वरक प्रबंधन",
                "सिंचाई के तरीके",
                "कटाई के तरीके",
                "आधुनिक खेती",
                "सरकारी कृषि योजनाएं"
            ]
        }
    };

    const icons = [
        "🌾", "🌿", "🍀", "🧪",
        "💧", "🚜", "🌱", "🏛️"
    ];

    function openYouTube(query) {
        const url =
            "https://www.youtube.com/results?search_query=" +
            encodeURIComponent(query);

        window.open(url, "_blank", "noopener,noreferrer");
    }

    function renderVideos() {
        const lang =
            document.getElementById("language")?.value || "en";

        const t = translations[lang] || translations.en;

        page.innerHTML = `
            <div class="sc-video-header">
                <span class="sc-video-logo">▶</span>
                <h2>${t.title}</h2>
                <p>${t.subtitle}</p>
            </div>

            <form id="scVideoSearch" class="sc-video-search">
                <input
                    id="scVideoCrop"
                    type="text"
                    placeholder="${t.placeholder}"
                    required
                >

                <button type="submit">
                    🔍 ${t.search}
                </button>
            </form>

            <div class="sc-video-grid">
                ${t.topics.map((topic, i) => `
                    <button
                        type="button"
                        class="sc-video-card"
                        data-video-topic="${i}"
                    >
                        <span class="sc-video-icon">
                            ${icons[i]}
                        </span>

                        <strong>${topic}</strong>

                        <span class="sc-video-watch">
                            ▶ ${t.watch}
                        </span>
                    </button>
                `).join("")}
            </div>
        `;

        page.querySelector("#scVideoSearch")
            .addEventListener("submit", function (event) {
                event.preventDefault();

                const crop = page
                    .querySelector("#scVideoCrop")
                    .value.trim();

                if (!crop) return;

                openYouTube(
                    crop + " farming cultivation " + t.language
                );
            });

        page.querySelectorAll("[data-video-topic]")
            .forEach(button => {
                button.addEventListener("click", function () {
                    const index = Number(
                        button.dataset.videoTopic
                    );

                    const crop = page
                        .querySelector("#scVideoCrop")
                        .value.trim();

                    openYouTube(
                        crop + " " +
                        t.topics[index] + " " +
                        t.language + " India agriculture"
                    );
                });
            });
    }

    document.getElementById("language")
        ?.addEventListener("change", renderVideos);

    renderVideos();
});
