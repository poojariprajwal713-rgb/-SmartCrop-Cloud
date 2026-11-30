document.addEventListener("DOMContentLoaded", function () {

    const page = document.getElementById("scFarmConnectPage");
    if (!page) return;

    function t(en, kn, hi) {
        const lang = document.getElementById("language")?.value;
        return lang === "kn" ? kn : lang === "hi" ? hi : en;
    }

    function render() {

        document.getElementById("frRequestPanel")?.remove();

        const home = document.getElementById("frSimpleHome");
        if (!home) return;

        const panel = document.createElement("section");
        panel.id = "frRequestPanel";

        panel.innerHTML = `
            <button type="button" id="frRequestOpen">
                🤝 ${t("Request Farming Service",
                "ಕೃಷಿ ಸೇವೆಗೆ ವಿನಂತಿಸಿ",
                "कृषि सेवा का अनुरोध करें")}
            </button>

            <form id="frRequestForm" hidden>

                <h2>🚜 ${t("Your Farming Requirements",
                "ನಿಮ್ಮ ಕೃಷಿ ಅಗತ್ಯಗಳು",
                "आपकी कृषि आवश्यकताएं")}</h2>

                <label>${t("Select Equipment",
                "ಯಂತ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ",
                "उपकरण चुनें")}</label>

                <select id="frReqEquipment" required></select>

                <label>${t("Village and District",
                "ಗ್ರಾಮ ಮತ್ತು ಜಿಲ್ಲೆ",
                "गांव और जिला")}</label>

                <input id="frReqLocation" required
                placeholder="${t("Enter village and district",
                "ಗ್ರಾಮ ಮತ್ತು ಜಿಲ್ಲೆ ನಮೂದಿಸಿ",
                "गांव और जिला दर्ज करें")}">

                <label>${t("Required Work Date",
                "ಕೆಲಸದ ದಿನಾಂಕ",
                "काम की तारीख")}</label>

                <input id="frReqDate" type="date" required>

                <label>${t("Land Size",
                "ಜಮೀನಿನ ವಿಸ್ತೀರ್ಣ",
                "जमीन का क्षेत्रफल")}</label>

                <div class="fr-request-row">
                    <input id="frReqLand" type="number"
                    min="0.01" step="0.01" required>

                    <select id="frReqUnit">
                        <option value="Acre">
                            ${t("Acre","ಎಕರೆ","एकड़")}
                        </option>
                        <option value="Gunta">
                            ${t("Gunta","ಗುಂಟೆ","गुंटा")}
                        </option>
                    </select>
                </div>

                <label>${t("Expected Budget (₹) - Optional",
                "ಅಂದಾಜು ಬಜೆಟ್ (₹)",
                "अनुमानित बजट (₹)")}</label>

                <input id="frReqBudget" type="number" min="1">

                <label>${t("Additional Requirements",
                "ಹೆಚ್ಚುವರಿ ಅಗತ್ಯಗಳು",
                "अतिरिक्त आवश्यकताएं")}</label>

                <textarea id="frReqNotes" maxlength="500"
                rows="3"></textarea>

                <button type="submit" class="fr-whatsapp">
                    ${t("Share on WhatsApp",
                    "ವಾಟ್ಸಾಪ್ ಮೂಲಕ ಹಂಚಿಕೊಳ್ಳಿ",
                    "व्हाट्सएप पर साझा करें")}
                </button>

                <button type="button" id="frRequestClose">
                    ${t("Close","ಮುಚ್ಚಿ","बंद करें")}
                </button>

            </form>
        `;

        home.appendChild(panel);

        const form = panel.querySelector("#frRequestForm");
        const equipment = panel.querySelector("#frReqEquipment");

        const original = document.getElementById("frEquipment");

        if (original) {
            Array.from(original.options).forEach(option => {
                if (option.value !== "all" && option.value) {
                    equipment.appendChild(option.cloneNode(true));
                }
            });
        }

        if (!equipment.options.length) {
            ["Tractor","Harvester","Power Tiller",
             "Sprayer","Water Pump","Other"].forEach(name => {
                equipment.add(new Option(name,name));
            });
        }

        const today = new Date();
        const localDate = new Date(
            today.getTime() - today.getTimezoneOffset() * 60000
        ).toISOString().slice(0,10);

        panel.querySelector("#frReqDate").min = localDate;

        panel.querySelector("#frRequestOpen").onclick = () => {

            form.hidden = false;

            panel.querySelector("#frReqLocation").value =
                document.getElementById("fcLocation")?.value || "";

            form.scrollIntoView({behavior:"smooth"});
        };

        panel.querySelector("#frRequestClose").onclick = () => {
            form.hidden = true;
        };

        form.onsubmit = event => {

            event.preventDefault();

            const value = id =>
                panel.querySelector("#" + id).value.trim();

            const message = [
                "🌾 SmartCrop - Farming Service Request",
                "",
                t("Equipment","ಯಂತ್ರ","उपकरण") + ": " +
                    equipment.selectedOptions[0].textContent.trim(),

                t("Location","ಸ್ಥಳ","स्थान") + ": " +
                    value("frReqLocation"),

                t("Work Date","ಕೆಲಸದ ದಿನಾಂಕ","काम की तारीख") +
                    ": " + value("frReqDate"),

                t("Land Size","ಜಮೀನಿನ ವಿಸ್ತೀರ್ಣ","जमीन का क्षेत्रफल") +
                    ": " + value("frReqLand") + " " +
                    value("frReqUnit"),

                t("Budget","ಬಜೆಟ್","बजट") + ": " +
                    (value("frReqBudget")
                    ? "₹" + value("frReqBudget")
                    : t("Negotiable","ಮಾತುಕತೆಯ ಮೂಲಕ","बातचीत योग्य")),

                t("Requirements","ಅಗತ್ಯಗಳು","आवश्यकताएं") +
                    ": " + value("frReqNotes"),

                "",
                t("Please confirm availability and total charges.",
                "ದಯವಿಟ್ಟು ಲಭ್ಯತೆ ಮತ್ತು ಒಟ್ಟು ವೆಚ್ಚ ತಿಳಿಸಿ.",
                "कृपया उपलब्धता और कुल शुल्क बताएं।")

            ].join("\n");

            window.open(
                "https://wa.me/?text=" +
                encodeURIComponent(message),
                "_blank",
                "noopener,noreferrer"
            );
        };
    }

    document.getElementById("language")?.addEventListener(
        "change", () => setTimeout(render, 100)
    );

    render();
});
