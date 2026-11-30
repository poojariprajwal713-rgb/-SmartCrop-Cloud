document.addEventListener("DOMContentLoaded", function () {

    const app = document.getElementById("appSection");
    if (!app) return;

    const page = document.createElement("section");
    page.id = "scFarmConnectPage";
    page.className = "fc-container";
    page.hidden = true;
    app.appendChild(page);

    let location = "";
    let stage = "all";

    const services = [
        ["tractor", "🚜", "Tractor rental",
         "ಟ್ರ್ಯಾಕ್ಟರ್ ಬಾಡಿಗೆ", "ट्रैक्टर किराया",
         "tractor rental agricultural services"],

        ["harvest", "🌾", "Harvesting machines",
         "ಕೊಯ್ಲು ಯಂತ್ರಗಳು", "कटाई मशीनें",
         "combine harvester rental services"],

        ["shop", "🏪", "Agriculture shops",
         "ಕೃಷಿ ಅಂಗಡಿಗಳು", "कृषि दुकानें",
         "agriculture input shops"],

        ["tools", "🛠️", "Farming tools",
         "ಕೃಷಿ ಉಪಕರಣಗಳು", "कृषि उपकरण",
         "agricultural equipment rental and dealers"],

        ["seeds", "🌱", "Seeds and fertilizers",
         "ಬೀಜ ಮತ್ತು ಗೊಬ್ಬರ", "बीज और खाद",
         "agricultural seeds and fertilizer shops"],

        ["water", "💧", "Irrigation equipment",
         "ನೀರಾವರಿ ಉಪಕರಣಗಳು", "सिंचाई उपकरण",
         "agricultural irrigation equipment shops"],

        ["transport", "🚚", "Crop transport",
         "ಬೆಳೆ ಸಾಗಣೆ", "फसल परिवहन",
         "agricultural goods transport services"],

        ["market", "🛒", "Crop markets",
         "ಕೃಷಿ ಮಾರುಕಟ್ಟೆಗಳು", "कृषि मंडी",
         "APMC agricultural produce market"],

        ["sprayer", "🌿", "Spraying equipment",
         "ಸಿಂಪಡಣೆ ಉಪಕರಣಗಳು", "छिड़काव उपकरण",
         "agricultural sprayer equipment rental"],

        ["tiller", "⚙️", "Power tiller",
         "ಪವರ್ ಟಿಲ್ಲರ್", "पावर टिलर",
         "power tiller rental agricultural machinery"],

        ["thresher", "🌾", "Threshing machines",
         "ಒಕ್ಕಣೆ ಯಂತ್ರಗಳು", "थ्रेशर मशीन",
         "agricultural thresher machine rental"],

        ["storage", "🏠", "Crop storage",
         "ಬೆಳೆ ಸಂಗ್ರಹಣೆ", "फसल भंडारण",
         "agricultural warehouse cold storage"]
    ];

    const stages = [
        ["all", "All farming services",
         "ಎಲ್ಲಾ ಕೃಷಿ ಸೇವೆಗಳು", "सभी कृषि सेवाएं"],

        ["preparation", "Land preparation",
         "ಭೂಮಿ ಸಿದ್ಧತೆ", "भूमि की तैयारी"],

        ["sowing", "Sowing stage",
         "ಬಿತ್ತನೆ ಹಂತ", "बुवाई का चरण"],

        ["growing", "Growing stage",
         "ಬೆಳವಣಿಗೆಯ ಹಂತ", "विकास का चरण"],

        ["harvesting", "Harvesting stage",
         "ಕೊಯ್ಲು ಹಂತ", "कटाई का चरण"],

        ["selling", "Post-harvesting and selling",
         "ಕೊಯ್ಲಿನ ನಂತರ ಮತ್ತು ಮಾರಾಟ", "कटाई के बाद और बिक्री"]
    ];

    const stageServices = {
        preparation: ["tractor", "tiller", "tools"],
        sowing: ["seeds", "shop", "tools", "tractor"],
        growing: ["seeds", "water", "sprayer", "shop"],
        harvesting: ["harvest", "tractor", "thresher", "transport"],
        selling: ["transport", "market", "storage"]
    };

    function lang() {
        const value = document.getElementById("language")?.value;
        return value === "kn" ? 1 : value === "hi" ? 2 : 0;
    }

    function t(en, kn, hi) {
        return [en, kn, hi][lang()];
    }

    function searchMaps(query) {

        const place = page.querySelector("#fcLocation").value.trim();

        if (!place) {
            alert(t(
                "Please enter your village or use GPS.",
                "ದಯವಿಟ್ಟು ನಿಮ್ಮ ಊರನ್ನು ನಮೂದಿಸಿ ಅಥವಾ GPS ಬಳಸಿ.",
                "कृपया अपना गांव दर्ज करें या GPS का उपयोग करें।"
            ));
            return;
        }

        const url = "https://www.google.com/maps/search/?api=1&query=" +
            encodeURIComponent(query + " near " + place);

        window.open(url, "_blank", "noopener,noreferrer");
    }

    function render() {

        const i = lang();

        page.innerHTML = `
            <div class="fc-header">
                <h2>🚜 ${t(
                    "SmartCrop Farm Connect",
                    "ಸ್ಮಾರ್ಟ್‌ಕ್ರಾಪ್ ಕೃಷಿ ಸಂಪರ್ಕ",
                    "स्मार्टक्रॉप कृषि संपर्क"
                )}</h2>

                <p>${t(
                    "Find machinery, shops and farming services.",
                    "ಕೃಷಿ ಯಂತ್ರಗಳು, ಅಂಗಡಿಗಳು ಮತ್ತು ಸೇವೆಗಳನ್ನು ಹುಡುಕಿ.",
                    "कृषि मशीनें, दुकानें और सेवाएं खोजें।"
                )}</p>
            </div>

            <div class="fc-location">
                <strong>📍 ${t(
                    "Your farm location",
                    "ನಿಮ್ಮ ಜಮೀನಿನ ಸ್ಥಳ",
                    "आपके खेत का स्थान"
                )}</strong>

                <input id="fcLocation" type="text"
                    placeholder="${t(
                        "Village, town or PIN code",
                        "ಊರು, ಪಟ್ಟಣ ಅಥವಾ ಪಿನ್ ಕೋಡ್",
                        "गांव, शहर या पिन कोड"
                    )}">

                <button type="button" class="fc-btn" id="fcGPS">
                    📍 ${t(
                        "Use current location",
                        "ಪ್ರಸ್ತುತ ಸ್ಥಳ ಬಳಸಿ",
                        "वर्तमान स्थान का उपयोग करें"
                    )}
                </button>

                <p id="fcStatus" role="status"></p>
            </div>

            <div class="fc-stage">
                <h3>🌱 ${t(
                    "Crop stage assistant",
                    "ಬೆಳೆ ಹಂತದ ಸಹಾಯಕ",
                    "फसल चरण सहायक"
                )}</h3>

                <select id="fcStage">
                    ${stages.map(s => `
                        <option value="${s[0]}">
                            ${s[i + 1]}
                        </option>
                    `).join("")}
                </select>

                <p>${t(
                    "Select your farming stage to find suitable services.",
                    "ಸೂಕ್ತ ಸೇವೆಗಳಿಗಾಗಿ ಕೃಷಿ ಹಂತವನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
                    "उपयुक्त सेवाओं के लिए खेती का चरण चुनें।"
                )}</p>
            </div>

            <div class="fc-grid" id="fcServices"></div>

            <div class="fc-stage">
                <h3>🤝 ${t(
                    "Connect with service providers",
                    "ಸೇವಾ ಪೂರೈಕೆದಾರರನ್ನು ಸಂಪರ್ಕಿಸಿ",
                    "सेवा प्रदाताओं से संपर्क करें"
                )}</h3>

                <p>${t(
                    "Find owners and shops on Google Maps. Check their contact numbers, directions and availability.",
                    "Google Maps ಮೂಲಕ ಮಾಲೀಕರು ಮತ್ತು ಅಂಗಡಿಗಳನ್ನು ಹುಡುಕಿ. ಸಂಪರ್ಕ ಸಂಖ್ಯೆ ಮತ್ತು ಲಭ್ಯತೆಯನ್ನು ಪರಿಶೀಲಿಸಿ.",
                    "Google Maps पर मालिकों और दुकानों को खोजें। संपर्क नंबर और उपलब्धता जांचें।"
                )}</p>
            </div>
        `;

        const input = page.querySelector("#fcLocation");
        input.value = location;

        input.addEventListener("input", function () {
            location = input.value;
        });

        const select = page.querySelector("#fcStage");
        select.value = stage;

        select.addEventListener("change", function () {
            stage = select.value;
            renderServices();
        });

        page.querySelector("#fcGPS").onclick = function () {

            const status = page.querySelector("#fcStatus");

            if (!navigator.geolocation) {
                status.textContent = t(
                    "GPS is unavailable. Enter location manually.",
                    "GPS ಲಭ್ಯವಿಲ್ಲ. ಸ್ಥಳವನ್ನು ನಮೂದಿಸಿ.",
                    "GPS उपलब्ध नहीं है। स्थान दर्ज करें।"
                );
                return;
            }

            status.textContent = t(
                "Detecting location...",
                "ಸ್ಥಳ ಪತ್ತೆ ಮಾಡಲಾಗುತ್ತಿದೆ...",
                "स्थान खोजा जा रहा है..."
            );

            navigator.geolocation.getCurrentPosition(
                function (position) {

                    location =
                        position.coords.latitude.toFixed(5) + "," +
                        position.coords.longitude.toFixed(5);

                    page.querySelector("#fcLocation").value = location;

                    status.textContent = t(
                        "Location detected successfully!",
                        "ಸ್ಥಳ ಯಶಸ್ವಿಯಾಗಿ ಪತ್ತೆಯಾಗಿದೆ!",
                        "स्थान सफलतापूर्वक मिल गया!"
                    );
                },
                function () {
                    status.textContent = t(
                        "Location unavailable. Enter your village manually.",
                        "ಸ್ಥಳ ಲಭ್ಯವಿಲ್ಲ. ನಿಮ್ಮ ಊರನ್ನು ನಮೂದಿಸಿ.",
                        "स्थान उपलब्ध नहीं है। अपना गांव दर्ज करें।"
                    );
                },
                {
                    enableHighAccuracy: true,
                    timeout: 15000
                }
            );
        };

        renderServices();
    }

    function renderServices() {

        const grid = page.querySelector("#fcServices");
        grid.dataset.stage = stage;

        const filtered = stage === "all"
            ? services
            : services.filter(s =>
                stageServices[stage]?.includes(s[0])
            );

        grid.innerHTML = "";

        filtered.forEach(function (service) {

            const button = document.createElement("button");
            button.type = "button";
            button.className = "fc-card";

            const icon = document.createElement("span");
            icon.className = "fc-icon";
            icon.textContent = service[1];

            const title = document.createElement("strong");
            title.textContent = service[lang() + 2];

            const desc = document.createElement("small");
            desc.textContent = t(
                "Find nearby →",
                "ಹತ್ತಿರದಲ್ಲಿ ಹುಡುಕಿ →",
                "पास में खोजें →"
            );

            button.append(icon, title, desc);

            button.onclick = function () {
                searchMaps(service[5]);
            };

            grid.appendChild(button);
        });
    }

    document.getElementById("language")
        ?.addEventListener("change", render);

    render();

});

