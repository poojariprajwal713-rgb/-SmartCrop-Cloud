document.addEventListener("DOMContentLoaded", () => {

    const page = document.getElementById("scFarmConnectPage");
    if (!page) return;

    function t(en, kn, hi) {
        const lang = document.getElementById("language")?.value;
        return lang === "kn" ? kn : lang === "hi" ? hi : en;
    }

    const equipment = [
        ["tractor","🚜","Tractor","ಟ್ರ್ಯಾಕ್ಟರ್","ट्रैक्टर"],
        ["harvester","🌾","Harvester","ಕೊಯ್ಲು ಯಂತ್ರ","हार्वेस्टर"],
        ["water-pump","💧","Water Pump","ನೀರಿನ ಪಂಪ್","पानी का पंप"],
        ["power-tiller","⚙️","Power Tiller","ಪವರ್ ಟಿಲ್ಲರ್","पावर टिलर"],
        ["sprayer","🌱","Sprayer","ಸಿಂಪಡಿಸುವ ಯಂತ್ರ","स्प्रेयर"],
        ["thresher","🌾","Thresher","ಒಕ್ಕಣೆ ಯಂತ್ರ","थ्रेशर"],
        ["seed-drill","🌱","Seed Drill","ಬಿತ್ತನೆ ಯಂತ್ರ","बीज मशीन"],
        ["rotavator","⚙️","Rotavator","ರೋಟಾವೇಟರ್","रोटावेटर"],
        ["cultivator","🛠️","Cultivator","ಕಲ್ಟಿವೇಟರ್","कल्टीवेटर"],
        ["plough","🛠️","Plough","ನೇಗಿಲು","हल"],
        ["brush-cutter","🌿","Brush Cutter","ಹುಲ್ಲು ಕತ್ತರಿಸುವ ಯಂತ್ರ","घास काटने की मशीन"],
        ["transport","🚚","Transport","ಸಾರಿಗೆ","परिवहन"],
        ["all","🧰","All Equipment","ಎಲ್ಲಾ ಉಪಕರಣಗಳು","सभी उपकरण"]
    ];

    function render() {

        document.getElementById("easyBooking")?.remove();

        const centre = document.getElementById("frBookingCentre");
        if (!centre) return;

        const panel = document.createElement("section");
        panel.id = "easyBooking";

        let selected = "tractor";

        panel.innerHTML = `
            <div class="eb-header">
                <h2>🌾 ${t(
                    "Your Farming Partner",
                    "ನಿಮ್ಮ ಕೃಷಿ ಸಂಗಾತಿ",
                    "आपका कृषि साथी"
                )}</h2>
                <p>${t(
                    "Find equipment easily",
                    "ಕೃಷಿ ಯಂತ್ರಗಳನ್ನು ಸುಲಭವಾಗಿ ಹುಡುಕಿ",
                    "कृषि उपकरण आसानी से खोजें"
                )}</p>
            </div>

            <h3>1. ${t(
                "Select Equipment",
                "ಯಂತ್ರವನ್ನು ಆಯ್ಕೆ ಮಾಡಿ",
                "उपकरण चुनें"
            )}</h3>

            <div id="ebEquipment"></div>

            <h3>2. ${t(
                "Your Village",
                "ನಿಮ್ಮ ಊರು",
                "आपका गांव"
            )}</h3>

            <input id="ebLocation" placeholder="${t(
                "Village, district or PIN code",
                "ಊರು, ಜಿಲ್ಲೆ ಅಥವಾ ಪಿನ್ ಕೋಡ್",
                "गांव, जिला या पिन कोड"
            )}">

            <button id="ebGPS">📍 ${t(
                "Use My Location",
                "ನನ್ನ ಸ್ಥಳ ಬಳಸಿ",
                "मेरा स्थान उपयोग करें"
            )}</button>

            <button id="ebFind">🔍 ${t(
                "Find Equipment",
                "ಯಂತ್ರಗಳನ್ನು ಹುಡುಕಿ",
                "उपकरण खोजें"
            )}</button>

            <div id="ebResults"></div>

            <button id="ebMaps">🗺️ ${t(
                "Find Nearby Services on Maps",
                "ಹತ್ತಿರದ ಸೇವೆಗಳನ್ನು ನಕ್ಷೆಯಲ್ಲಿ ಹುಡುಕಿ",
                "नजदीकी सेवाएं खोजें"
            )}</button>
        `;

        centre.before(panel);

        const location = panel.querySelector("#ebLocation");
        const results = panel.querySelector("#ebResults");

        location.value =
            document.getElementById("fcLocation")?.value || "";

        equipment.forEach(item => {

            const button = document.createElement("button");

            button.type = "button";
            button.dataset.type = item[0];

            button.innerHTML = `
                <span>${item[1]}</span>
                <strong>${t(item[2],item[3],item[4])}</strong>
            `;

            if (item[0] === selected) {
                button.classList.add("eb-selected");
            }

            button.onclick = () => {

                selected = item[0];

                panel.querySelectorAll("[data-type]")
                    .forEach(b => b.classList.remove("eb-selected"));

                button.classList.add("eb-selected");

                results.replaceChildren();
            };

            panel.querySelector("#ebEquipment").appendChild(button);
        });

        panel.querySelector("#ebGPS").onclick = () => {

            if (!navigator.geolocation) {
                alert(t("Enter your village manually",
                    "ನಿಮ್ಮ ಊರಿನ ಹೆಸರು ನಮೂದಿಸಿ",
                    "अपने गांव का नाम लिखें"));
                return;
            }

            navigator.geolocation.getCurrentPosition(position => {

                location.value =
                    position.coords.latitude.toFixed(5) + "," +
                    position.coords.longitude.toFixed(5);

            }, () => {

                alert(t("Please enter your village",
                    "ದಯವಿಟ್ಟು ನಿಮ್ಮ ಊರನ್ನು ನಮೂದಿಸಿ",
                    "कृपया अपना गांव लिखें"));

            }, {timeout:10000});
        };

        function openMaps() {

            if (!location.value.trim()) {
                location.focus();
                return;
            }

            const item = equipment.find(e => e[0] === selected);

            const name = selected === "all"
                ? "Agricultural equipment"
                : item[2];

            window.open(
                "https://www.google.com/maps/search/?api=1&query=" +
                encodeURIComponent(
                    name + " rental services near " + location.value
                ),
                "_blank",
                "noopener,noreferrer"
            );
        }

        panel.querySelector("#ebMaps").onclick = openMaps;

        panel.querySelector("#ebFind").onclick = async () => {

            results.textContent = t(
                "Searching...",
                "ಹುಡುಕಲಾಗುತ್ತಿದೆ...",
                "खोज रहे हैं..."
            );

            try {

                const params = new URLSearchParams({
                    equipment: selected
                });

                const place = location.value.trim();

                const gps = /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(place);

                if (place && !gps) {
                    params.set("location", place);
                }

                const response = await fetch(
                    "/api/farm-rentals?" + params
                );

                if (!response.ok) {
                    throw new Error("Search failed");
                }

                const data = await response.json();

                results.replaceChildren();

                if (!data.providers?.length) {

                    const message = document.createElement("p");

                    message.textContent = t(
                        "No registered owners found. Search nearby services using Maps.",
                        "ನೋಂದಾಯಿತ ಮಾಲೀಕರು ಕಂಡುಬಂದಿಲ್ಲ. ನಕ್ಷೆಯಲ್ಲಿ ಹತ್ತಿರದ ಸೇವೆಗಳನ್ನು ಹುಡುಕಿ.",
                        "पंजीकृत मालिक नहीं मिले। मैप पर नजदीकी सेवाएं खोजें।"
                    );

                    results.appendChild(message);

                    return;
                }

                if (gps) {
                    const note = document.createElement("p");
                    note.textContent = t(
                        "Registered listings are not sorted by GPS distance.",
                        "ಪಟ್ಟಿಯನ್ನು ದೂರದ ಆಧಾರದಲ್ಲಿ ವಿಂಗಡಿಸಲಾಗಿಲ್ಲ.",
                        "सूची दूरी के अनुसार नहीं है।"
                    );
                    results.appendChild(note);
                }

                data.providers.forEach(p => {

                    const card = document.createElement("article");
                    card.className = "eb-card";

                    const item = equipment.find(e => e[0] === p.equipment);

                    const details = [
                        item ? item[1] + " " + t(item[2],item[3],item[4]) : p.equipment,
                        p.owner,
                        "📍 " + p.location,
                        "₹" + p.price + " / " + p.unit,
                        t("Provider not verified",
                            "ಮಾಲೀಕರ ಪರಿಶೀಲನೆ ಆಗಿಲ್ಲ",
                            "मालिक सत्यापित नहीं है")
                    ];

                    details.forEach(text => {
                        const line = document.createElement("p");
                        line.textContent = text;
                        card.appendChild(line);
                    });

                    if (/^[6-9]\d{9}$/.test(p.phone)) {

                        const call = document.createElement("a");
                        call.href = "tel:+91" + p.phone;
                        call.textContent = t(
                            "📞 Call Owner",
                            "📞 ಮಾಲೀಕರಿಗೆ ಕರೆ ಮಾಡಿ",
                            "📞 मालिक को कॉल करें"
                        );

                        const whatsapp = document.createElement("a");
                        whatsapp.href = "https://wa.me/91" + p.phone;
                        whatsapp.target = "_blank";
                        whatsapp.rel = "noopener noreferrer";
                        whatsapp.textContent = "💬 WhatsApp";

                        card.append(call, whatsapp);
                    }

                    const book = document.createElement("button");

                    book.textContent = t(
                        "Book Equipment",
                        "ಯಂತ್ರ ಬುಕ್ ಮಾಡಿ",
                        "उपकरण बुक करें"
                    );

                    book.onclick = () => {

                        document.getElementById("fbBook")?.click();

                        centre.scrollIntoView({
                            behavior:"smooth"
                        });
                    };

                    card.appendChild(book);
                    results.appendChild(card);
                });

            } catch (error) {

                results.textContent = t(
                    "Unable to load equipment. Try again.",
                    "ಯಂತ್ರಗಳ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
                    "उपकरण लोड नहीं हुए। फिर प्रयास करें।"
                );
            }
        };
    }

    document.getElementById("language")?.addEventListener(
        "change", () => setTimeout(render, 250)
    );

    render();
});
