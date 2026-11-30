document.addEventListener("DOMContentLoaded", function () {

    const page = document.getElementById("scFarmConnectPage");
    if (!page) return;

    const types = [
        ["tractor","Tractor","ಟ್ರ್ಯಾಕ್ಟರ್","ट्रैक्टर"],
        ["harvester","Harvester","ಕೊಯ್ಲು ಯಂತ್ರ","कटाई मशीन"],
        ["power-tiller","Power tiller","ಪವರ್ ಟಿಲ್ಲರ್","पावर टिलर"],
        ["sprayer","Sprayer","ಸಿಂಪಡಣೆ ಯಂತ್ರ","स्प्रेयर"],
        ["thresher","Thresher","ಒಕ್ಕಣೆ ಯಂತ್ರ","थ्रेशर"],
        ["seed-drill","Seed drill","ಬಿತ್ತನೆ ಯಂತ್ರ","बीज मशीन"],
        ["rotavator","Rotavator","ರೋಟಾವೇಟರ್","रोटावेटर"],
        ["water-pump","Water pump","ನೀರಿನ ಪಂಪ್","पानी पंप"],
        ["cultivator","Cultivator","ಕಲ್ಟಿವೇಟರ್","कल्टीवेटर"],
        ["plough","Plough","ನೇಗಿಲು","हल"],
        ["brush-cutter","Brush cutter","ಹುಲ್ಲು ಕತ್ತರಿಸುವ ಯಂತ್ರ","घास काटने की मशीन"],
        ["transport","Transport","ಸಾಗಣೆ","परिवहन"],
        ["other","Other equipment","ಇತರ ಉಪಕರಣಗಳು","अन्य उपकरण"]
    ];

    function lang() {
        const l = document.getElementById("language")?.value;
        return l === "kn" ? 2 : l === "hi" ? 3 : 1;
    }

    function t(en, kn, hi) {
        return [en, kn, hi][lang() - 1];
    }

    function options(all = false) {
        return (all
            ? `<option value="all">${t("All equipment","ಎಲ್ಲಾ ಉಪಕರಣಗಳು","सभी उपकरण")}</option>`
            : "") +
            types.map(x =>
                `<option value="${x[0]}">${x[lang()]}</option>`
            ).join("");
    }

    function units(all = false) {
        return (all ? `<option value="">${t("All units","ಎಲ್ಲಾ ಘಟಕಗಳು","सभी इकाइयां")}</option>` : "") +
        `<option value="hour">${t("Per hour","ಪ್ರತಿ ಗಂಟೆ","प्रति घंटा")}</option>
         <option value="day">${t("Per day","ಪ್ರತಿ ದಿನ","प्रति दिन")}</option>
         <option value="acre">${t("Per acre","ಪ್ರತಿ ಎಕರೆ","प्रति एकड़")}</option>`;
    }

    function render() {

        document.getElementById("scRentalPanel")?.remove();

        const panel = document.createElement("section");
        panel.id = "scRentalPanel";
        panel.className = "fc-stage";

        panel.innerHTML = `
        <h2>🚜 ${t("Affordable Equipment Rentals","ಕಡಿಮೆ ದರದ ಕೃಷಿ ಯಂತ್ರ ಬಾಡಿಗೆ","किफायती कृषि उपकरण किराया")}</h2>

        <p>${t(
            "Rent machinery instead of buying expensive equipment.",
            "ದುಬಾರಿ ಯಂತ್ರಗಳನ್ನು ಖರೀದಿಸುವ ಬದಲು ಬಾಡಿಗೆಗೆ ಪಡೆಯಿರಿ.",
            "महंगे उपकरण खरीदने के बजाय किराए पर लें।"
        )}</p>

        <div class="fr-actions">
            <button type="button" class="fc-btn" id="frFind">
                🔍 ${t("Find rentals","ಬಾಡಿಗೆ ಹುಡುಕಿ","किराया खोजें")}
            </button>

            <button type="button" class="fc-btn" id="frRegister">
                ➕ ${t("Register equipment","ಉಪಕರಣ ನೋಂದಣಿ","उपकरण पंजीकरण")}
            </button>
        </div>

        <div id="frSearch">

            <input id="frLocation" placeholder="${t("Village or town","ಊರು ಅಥವಾ ಪಟ್ಟಣ","गांव या शहर")}">

            <select id="frEquipment">${options(true)}</select>

            <select id="frUnit">${units(true)}</select>

            <input id="frBudget" type="number" min="1"
                placeholder="${t("Maximum budget (Rs.)","ಗರಿಷ್ಠ ಬಜೆಟ್ (ರೂ.)","अधिकतम बजट (रु.)")}">

            <button type="button" class="fc-btn" id="frSearchBtn">
                🔍 ${t("Search equipment","ಉಪಕರಣ ಹುಡುಕಿ","उपकरण खोजें")}
            </button>

            <div id="frResults"></div>
        </div>

        <form id="frForm" hidden>

            <h3>${t("Owner registration","ಮಾಲೀಕರ ನೋಂದಣಿ","मालिक पंजीकरण")}</h3>

            <input name="owner" required maxlength="100"
                placeholder="${t("Owner name","ಮಾಲೀಕರ ಹೆಸರು","मालिक का नाम")}">

            <input name="phone" type="tel" required
                pattern="[6-9][0-9]{9}"
                placeholder="${t("10-digit mobile number","10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ","10 अंकों का मोबाइल नंबर")}">

            <select name="equipment">${options()}</select>

            <input name="location" required maxlength="150"
                placeholder="${t("Village and district","ಊರು ಮತ್ತು ಜಿಲ್ಲೆ","गांव और जिला")}">

            <input name="price" type="number" min="1"
                max="1000000" required
                placeholder="${t("Rental charge (Rs.)","ಬಾಡಿಗೆ ದರ (ರೂ.)","किराया शुल्क (रु.)")}">

            <select name="unit">${units()}</select>

            <textarea name="description" maxlength="500"
                placeholder="${t("Equipment details and extra charges","ಉಪಕರಣ ಮಾಹಿತಿ ಮತ್ತು ಹೆಚ್ಚುವರಿ ಶುಲ್ಕ","उपकरण विवरण और अतिरिक्त शुल्क")}"></textarea>

            <label class="fr-check">
                <input type="checkbox" name="available" checked>
                ${t("Currently available","ಪ್ರಸ್ತುತ ಲಭ್ಯವಿದೆ","अभी उपलब्ध है")}
            </label>

            <label class="fr-check">
                <input type="checkbox" name="consent" required>
                ${t(
                    "I agree to publicly share my name, phone number and rental details.",
                    "ನನ್ನ ಹೆಸರು, ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಮತ್ತು ಬಾಡಿಗೆ ವಿವರಗಳನ್ನು ಸಾರ್ವಜನಿಕವಾಗಿ ಹಂಚಿಕೊಳ್ಳಲು ಒಪ್ಪುತ್ತೇನೆ.",
                    "मैं अपना नाम, फोन नंबर और किराया विवरण सार्वजनिक रूप से साझा करने के लिए सहमत हूं।"
                )}
            </label>

            <button class="fc-btn" type="submit">
                ${t("Register equipment","ನೋಂದಣಿ ಮಾಡಿ","पंजीकरण करें")}
            </button>

            <p id="frMessage" role="status"></p>
        </form>

        <div class="fr-calculator">

            <h3>💰 ${t("Shared rental calculator","ಹಂಚಿಕೆ ಬಾಡಿಗೆ ಲೆಕ್ಕಾಚಾರ","साझा किराया कैलकुलेटर")}</h3>

            <label>${t("Rental rate (Rs.)","ಬಾಡಿಗೆ ದರ (ರೂ.)","किराया दर (रु.)")}</label>
            <input id="frRate" type="number" min="0" value="700">

            <label>${t("Rental quantity (hours/days/acres)","ಬಾಡಿಗೆ ಪ್ರಮಾಣ (ಗಂಟೆ/ದಿನ/ಎಕರೆ)","किराया मात्रा (घंटे/दिन/एकड़)")}</label>
            <input id="frQuantity" type="number" min="0.1" step="0.1" value="3">

            <label>${t("Number of farmers sharing","ಹಂಚಿಕೊಳ್ಳುವ ರೈತರ ಸಂಖ್ಯೆ","साझा करने वाले किसानों की संख्या")}</label>
            <input id="frFarmers" type="number" min="1" step="1" value="1">

            <label>${t("Extra charges (Rs.)","ಹೆಚ್ಚುವರಿ ಶುಲ್ಕ (ರೂ.)","अतिरिक्त शुल्क (रु.)")}</label>
            <input id="frExtra" type="number" min="0" value="0">

            <div id="frTotal"></div>
        </div>
        `;

        page.querySelector(".fc-header")?.after(panel);

        const search = panel.querySelector("#frSearch");
        const form = panel.querySelector("#frForm");

        panel.querySelector("#frFind").onclick = () => {
            search.hidden = false;
            form.hidden = true;
            loadRentals();
        };

        panel.querySelector("#frRegister").onclick = () => {
            search.hidden = true;
            form.hidden = false;
        };

        panel.querySelector("#frSearchBtn").onclick = loadRentals;

        async function loadRentals() {

            const results = panel.querySelector("#frResults");

            const unit = panel.querySelector("#frUnit").value;
            const budget = panel.querySelector("#frBudget").value;

            if (Number(budget) > 0 && !unit) {
                results.textContent = t(
                    "Select a rental unit to compare prices.",
                    "ದರ ಹೋಲಿಸಲು ಬಾಡಿಗೆ ಘಟಕ ಆಯ್ಕೆಮಾಡಿ.",
                    "कीमत तुलना के लिए किराया इकाई चुनें।"
                );
                return;
            }

            const params = new URLSearchParams({
                location: panel.querySelector("#frLocation").value.trim(),
                equipment: panel.querySelector("#frEquipment").value,
                unit,
                maxPrice: budget
            });

            results.textContent = t("Loading...","ಲೋಡ್ ಆಗುತ್ತಿದೆ...","लोड हो रहा है...");

            try {

                const response = await fetch("/api/farm-rentals?" + params);

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error("API error");
                }

                results.innerHTML = "";

                if (!data.providers.length) {
                    results.textContent = t(
                        "No matching registered equipment. Try another location or use the Google Maps services below.",
                        "ನೋಂದಾಯಿತ ಉಪಕರಣಗಳು ಕಂಡುಬಂದಿಲ್ಲ. ಬೇರೆ ಸ್ಥಳ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಕೆಳಗಿನ Google Maps ಸೇವೆ ಬಳಸಿ.",
                        "पंजीकृत उपकरण नहीं मिले। दूसरा स्थान या नीचे Google Maps सेवा आजमाएं।"
                    );
                    return;
                }

                data.providers.forEach(p => {

                    const card = document.createElement("div");
                    card.className = "fr-listing";

                    function add(tag, value) {
                        const el = document.createElement(tag);
                        el.textContent = value;
                        card.appendChild(el);
                    }

                    const type = types.find(x => x[0] === p.equipment);

                    add("h3", "🚜 " + (type ? type[lang()] : p.equipment));

                    add("strong", "Rs. " + p.price + " / " +
                        ({
                            hour: t("hour","ಗಂಟೆ","घंटा"),
                            day: t("day","ದಿನ","दिन"),
                            acre: t("acre","ಎಕರೆ","एकड़")
                        }[p.unit] || p.unit)
                    );

                    add("p", "👤 " + p.owner);
                    add("p", "📍 " + p.location);
                    add("p", p.description || "");

                    add("small", t(
                        "Owner-reported availability. Not independently verified.",
                        "ಮಾಲೀಕರು ನೀಡಿದ ಲಭ್ಯತೆ ಮಾಹಿತಿ. ಸ್ವತಂತ್ರವಾಗಿ ಪರಿಶೀಲಿಸಿಲ್ಲ.",
                        "मालिक द्वारा बताई उपलब्धता। स्वतंत्र सत्यापन नहीं हुआ है।"
                    ));

                    const phone = String(p.phone || "");

                    if (/^[6-9][0-9]{9}$/.test(phone)) {

                        const call = document.createElement("a");
                        call.className = "fc-btn";
                        call.href = "tel:+91" + phone;
                        call.textContent = "📞 " + t("Call","ಕರೆ ಮಾಡಿ","कॉल करें");

                        const wa = document.createElement("a");
                        wa.className = "fc-btn";
                        wa.href = "https://wa.me/91" + phone;
                        wa.target = "_blank";
                        wa.rel = "noopener noreferrer";
                        wa.textContent = "WhatsApp";

                        card.append(call, wa);
                    }

                    results.appendChild(card);
                });

            } catch (error) {
                results.textContent = t(
                    "Unable to load rentals. Check server.",
                    "ಬಾಡಿಗೆ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ. ಸರ್ವರ್ ಪರಿಶೀಲಿಸಿ.",
                    "किराया जानकारी नहीं मिली। सर्वर जांचें।"
                );
            }
        }

        form.onsubmit = async function (event) {

            event.preventDefault();

            const fd = new FormData(form);
            const body = Object.fromEntries(fd.entries());

            body.price = Number(body.price);
            body.available = fd.has("available");
            body.consent = fd.has("consent");

            const message = panel.querySelector("#frMessage");
            const submit = form.querySelector('button[type="submit"]');

            submit.disabled = true;

            try {

                const response = await fetch("/api/farm-rentals", {
                    method: "POST",
                    headers: {"Content-Type":"application/json"},
                    body: JSON.stringify(body)
                });

                const data = await response.json();

                if (!response.ok || !data.success) {
                    message.textContent = data.message || "Registration failed";
                    return;
                }

                form.reset();

                message.textContent = t(
                    "Equipment registered successfully!",
                    "ಉಪಕರಣ ಯಶಸ್ವಿಯಾಗಿ ನೋಂದಾಯಿಸಲಾಗಿದೆ!",
                    "उपकरण सफलतापूर्वक पंजीकृत हुआ!"
                );

            } catch (error) {

                message.textContent = t(
                    "Registration failed. Check server.",
                    "ನೋಂದಣಿ ವಿಫಲವಾಗಿದೆ. ಸರ್ವರ್ ಪರಿಶೀಲಿಸಿ.",
                    "पंजीकरण विफल। सर्वर जांचें।"
                );

            } finally {
                submit.disabled = false;
            }
        };

        function calculate() {

            const rate = Math.max(0, Number(panel.querySelector("#frRate").value) || 0);
            const qty = Math.max(0, Number(panel.querySelector("#frQuantity").value) || 0);
            const farmers = Math.max(1, Math.floor(Number(panel.querySelector("#frFarmers").value) || 1));
            const extra = Math.max(0, Number(panel.querySelector("#frExtra").value) || 0);

            const total = rate * qty + extra;

            panel.querySelector("#frTotal").textContent =
                t("Total cost","ಒಟ್ಟು ವೆಚ್ಚ","कुल खर्च") +
                ": Rs. " + total.toFixed(2) + " | " +
                t("Per farmer","ಪ್ರತಿ ರೈತರಿಗೆ","प्रति किसान") +
                ": Rs. " + (total / farmers).toFixed(2);
        }

        ["frRate","frQuantity","frFarmers","frExtra"].forEach(id => {
            panel.querySelector("#" + id).addEventListener("input", calculate);
        });

        calculate();
        loadRentals();
    }

    document.getElementById("language")?.addEventListener("change", render);

    render();

});
