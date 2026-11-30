document.addEventListener("DOMContentLoaded", function () {

    const page = document.getElementById("scFarmConnectPage");
    if (!page) return;

    function t(en, kn, hi) {
        const l = document.getElementById("language")?.value;
        return l === "kn" ? kn : l === "hi" ? hi : en;
    }

    function render() {

        document.getElementById("frSimpleHome")?.remove();

        const rental = document.getElementById("scRentalPanel");

        if (!rental) return;

        const home = document.createElement("section");
        home.id = "frSimpleHome";

        home.innerHTML = `
        <div class="fr-welcome">
            <div class="fr-welcome-icon">🌾</div>
            <h2>${t("Your Farming Partner","ನಿಮ್ಮ ಕೃಷಿ ಸಂಗಾತಿ","आपका कृषि साथी")}</h2>
            <p>${t("Save money. Rent equipment easily.","ಹಣ ಉಳಿಸಿ. ಸುಲಭವಾಗಿ ಬಾಡಿಗೆ ಪಡೆಯಿರಿ.","पैसे बचाएं। आसानी से उपकरण किराए पर लें।")}</p>
        </div>

        <h2 class="fr-heading">
            ${t("What do you need?","ನಿಮಗೆ ಏನು ಬೇಕು?","आपको क्या चाहिए?")}
        </h2>

        <div class="fr-simple-grid">

            <button data-rent="tractor">
                <span>🚜</span>
                <strong>${t("Rent Tractor","ಟ್ರ್ಯಾಕ್ಟರ್ ಬಾಡಿಗೆ","ट्रैक्टर किराया")}</strong>
            </button>

            <button data-rent="harvester">
                <span>🌾</span>
                <strong>${t("Rent Harvester","ಕೊಯ್ಲು ಯಂತ್ರ","कटाई मशीन")}</strong>
            </button>

            <button data-rent="all">
                <span>🛠️</span>
                <strong>${t("Farm Tools","ಕೃಷಿ ಉಪಕರಣಗಳು","कृषि उपकरण")}</strong>
            </button>

            <button data-rent="shops">
                <span>🏪</span>
                <strong>${t("Nearby Shops","ಹತ್ತಿರದ ಅಂಗಡಿಗಳು","नजदीकी दुकानें")}</strong>
            </button>

            

            

        </div>

        <button class="fr-voice" data-rent="voice">
            🎙️ ${t("Speak to find equipment","ಮಾತನಾಡಿ ಉಪಕರಣ ಹುಡುಕಿ","बोलकर उपकरण खोजें")}
        </button>

        <div class="fr-owner">
            <h3>${t("Do you own equipment?","ನಿಮ್ಮ ಬಳಿ ಕೃಷಿ ಯಂತ್ರವಿದೆಯೇ?","क्या आपके पास कृषि उपकरण हैं?")}</h3>

            <button data-rent="register">
                ➕ ${t("Register Equipment","ಉಪಕರಣ ನೋಂದಣಿ","उपकरण पंजीकरण")}
            </button>
        </div>
        `;

        rental.before(home);

        rental.hidden = true;

        const calculator = rental.querySelector(".fr-calculator");
        const actions = rental.querySelector(".fr-actions");
        const search = rental.querySelector("#frSearch");
        const form = rental.querySelector("#frForm");

        let back = rental.querySelector("#frSimpleBack");

        if (!back) {
            back = document.createElement("button");
            back.id = "frSimpleBack";
            back.className = "fr-back";
            rental.prepend(back);
        }

        back.textContent = t("← Back","← ಹಿಂದೆ","← वापस");

        back.onclick = () => {
            rental.hidden = true;
            home.hidden = false;
            home.scrollIntoView({behavior:"smooth"});
        };

        function open(mode) {

            home.hidden = true;
            rental.hidden = false;

            if (actions) actions.hidden = true;

            rental.querySelectorAll(":scope > h2, :scope > p")
                .forEach(el => el.hidden = true);

            search.hidden = true;
            form.hidden = true;
            calculator.hidden = true;

            if (mode === "register") {
                form.hidden = false;

            } else if (mode === "calculate" || mode === "share") {

                calculator.hidden = false;

                rental.querySelector("#frFarmers").value =
                    mode === "share" ? 3 : 1;

                rental.querySelector("#frFarmers")
                    .dispatchEvent(new Event("input"));

            } else {

                search.hidden = false;

                rental.querySelector("#frEquipment").value = mode;

                const village = document.getElementById("fcLocation")?.value;

                if (village) {
                    rental.querySelector("#frLocation").value = village;
                }

                rental.querySelector("#frSearchBtn").click();
            }

            rental.scrollIntoView({behavior:"smooth"});
        }

        function voiceSearch() {

            const Speech = window.SpeechRecognition ||
                           window.webkitSpeechRecognition;

            if (!Speech) {
                alert(t(
                    "Voice search is not supported. Please use Chrome or select equipment.",
                    "ಧ್ವನಿ ಹುಡುಕಾಟ ಲಭ್ಯವಿಲ್ಲ. Chrome ಬಳಸಿ.",
                    "वॉइस सर्च उपलब्ध नहीं है। Chrome का उपयोग करें।"
                ));
                return;
            }

            const recognition = new Speech();

            recognition.lang = t("en-IN","kn-IN","hi-IN");

            recognition.onresult = event => {

                const text = event.results[0][0].transcript.toLowerCase();

                if (/tractor|ಟ್ರ್ಯಾಕ್ಟರ್|ट्रैक्टर/.test(text)) {
                    open("tractor");
                } else if (/harvest|ಕೊಯ್ಲು|कटाई/.test(text)) {
                    open("harvester");
                } else {
                    open("all");
                }
            };

            recognition.onerror = () => alert(t(
                "Please allow microphone access and try again.",
                "ಮೈಕ್ರೋಫೋನ್ ಅನುಮತಿ ನೀಡಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
                "माइक्रोफोन की अनुमति दें और फिर प्रयास करें।"
            ));

            try {
                recognition.start();
            } catch (error) {
                alert(t("Unable to start microphone","ಮೈಕ್ರೋಫೋನ್ ಆರಂಭವಾಗಲಿಲ್ಲ","माइक्रोफोन शुरू नहीं हुआ"));
            }
        }

        home.querySelectorAll("[data-rent]").forEach(button => {

            button.onclick = () => {

                const mode = button.dataset.rent;

                if (mode === "voice") {
                    voiceSearch();

                } else if (mode === "shops") {

                    const place = document.getElementById("fcLocation")?.value.trim();

                    if (!place) {
                        document.getElementById("fcLocation")?.focus();
                        alert(t(
                            "Please enter your village or town.",
                            "ದಯವಿಟ್ಟು ನಿಮ್ಮ ಊರಿನ ಹೆಸರು ನಮೂದಿಸಿ.",
                            "कृपया अपने गांव या शहर का नाम दर्ज करें।"
                        ));
                        return;
                    }

                    window.open(
                        "https://www.google.com/maps/search/?api=1&query=" +
                        encodeURIComponent("Agricultural seeds fertilizer shops near " + place),
                        "_blank",
                        "noopener,noreferrer"
                    );

                } else {
                    open(mode);
                }
            };
        });
    }

    document.getElementById("language")?.addEventListener("change", () => {
        setTimeout(render, 0);
    });

    render();
});

