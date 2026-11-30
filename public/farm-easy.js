document.addEventListener("DOMContentLoaded", function () {

    const page = document.getElementById("scFarmConnectPage");

    if (!page) return;

    function t(en, kn, hi) {
        const l = document.getElementById("language")?.value;
        return l === "kn" ? kn : l === "hi" ? hi : en;
    }

    function improve() {

        const rental = document.getElementById("scRentalPanel");
        const home = document.getElementById("frSimpleHome");

        if (!rental || !home) return;

        const search = rental.querySelector("#frSearch");
        const equipment = rental.querySelector("#frEquipment");
        const location = rental.querySelector("#frLocation");
        const budget = rental.querySelector("#frBudget");
        const unit = rental.querySelector("#frUnit");

        if (!search || !equipment || !location || !budget || !unit) return;

        if (search.querySelector("#frEasyControls")) return;

        const controls = document.createElement("div");

        controls.id = "frEasyControls";

        controls.innerHTML = `
            <h2 id="frEquipmentTitle"></h2>

            <h3>📍 ${t("Your village","ನಿಮ್ಮ ಊರು","आपका गांव")}</h3>

            <div id="frLocationMount"></div>

            <button type="button" id="frUseLocation" class="fc-btn">
                📍 ${t("Use saved location","ಉಳಿಸಿದ ಸ್ಥಳ ಬಳಸಿ","सहेजा स्थान उपयोग करें")}
            </button>

            <h3>${t("Choose equipment","ಉಪಕರಣ ಆಯ್ಕೆಮಾಡಿ","उपकरण चुनें")}</h3>

            <div id="frTypeButtons" class="fr-easy-grid"></div>

            <h3>💰 ${t("Your budget","ನಿಮ್ಮ ಬಜೆಟ್","आपका बजट")}</h3>

            <div id="frUnitButtons" class="fr-easy-grid"></div>

            <div id="frBudgetButtons" class="fr-easy-grid">
                <button data-budget="500">₹500</button>
                <button data-budget="1000">₹1,000</button>
                <button data-budget="1500">₹1,500</button>
                <button data-budget="">${t("Any price","ಯಾವುದೇ ದರ","कोई भी कीमत")}</button>
            </div>

            <button type="button" id="frNearbyMaps" class="fc-btn">
                📍 ${t("Find nearby rental services","ಹತ್ತಿರದ ಬಾಡಿಗೆ ಸೇವೆಗಳು","नजदीकी किराया सेवाएं")}
            </button>
        `;

        search.prepend(controls);

        controls.querySelector("#frLocationMount").appendChild(location);

        equipment.hidden = true;
        budget.hidden = true;
        unit.hidden = true;

        const icons = {
            all:"🛠️",
            tractor:"🚜",
            harvester:"🌾",
            "power-tiller":"⚙️",
            sprayer:"🌿",
            thresher:"🌾",
            "seed-drill":"🌱",
            rotavator:"⚙️",
            "water-pump":"💧",
            cultivator:"🚜",
            plough:"⛏️",
            "brush-cutter":"🌿",
            transport:"🚚",
            other:"🛠️"
        };

        function updateSelection() {

            const title = controls.querySelector("#frEquipmentTitle");

            title.textContent =
                (icons[equipment.value] || "🛠️") + " " +
                equipment.options[equipment.selectedIndex].text;

            controls.querySelectorAll("[data-equipment]").forEach(btn => {
                btn.classList.toggle(
                    "fr-selected",
                    btn.dataset.equipment === equipment.value
                );
            });

            controls.querySelectorAll("[data-unit]").forEach(btn => {
                btn.classList.toggle(
                    "fr-selected",
                    btn.dataset.unit === unit.value
                );
            });

            controls.querySelectorAll("[data-budget]").forEach(btn => {
                btn.classList.toggle(
                    "fr-selected",
                    btn.dataset.budget === budget.value
                );
            });
        }

        Array.from(equipment.options).forEach(option => {

            const button = document.createElement("button");

            button.type = "button";
            button.dataset.equipment = option.value;

            button.textContent =
                (icons[option.value] || "🛠️") + " " + option.text;

            button.onclick = () => {
                equipment.value = option.value;
                updateSelection();
            };

            controls.querySelector("#frTypeButtons").appendChild(button);
        });

        Array.from(unit.options).forEach(option => {

            const button = document.createElement("button");

            button.type = "button";
            button.dataset.unit = option.value;
            button.textContent = option.text;

            button.onclick = () => {

                unit.value = option.value;

                if (!unit.value) budget.value = "";

                updateSelection();
            };

            controls.querySelector("#frUnitButtons").appendChild(button);
        });

        controls.querySelectorAll("[data-budget]").forEach(button => {

            button.type = "button";

            button.onclick = () => {

                budget.value = button.dataset.budget;

                if (budget.value && !unit.value) {
                    unit.value = "hour";
                }

                updateSelection();
            };
        });

        controls.querySelector("#frUseLocation").onclick = () => {

            const saved = document.getElementById("fcLocation")?.value.trim();

            if (saved) {
                location.value = saved;
            } else {
                location.focus();
            }
        };

                const statewide = document.createElement("button");

        statewide.type = "button";
        statewide.id = "frKarnatakaMaps";
        statewide.className = "fc-btn";

        statewide.textContent = t(
            "Search All Karnataka",
            "ಕರ್ನಾಟಕದಾದ್ಯಂತ ಹುಡುಕಿ",
            "पूरे कर्नाटक में खोजें"
        );

        statewide.onclick = () => {

            const name = equipment.value === "all" ||
                         equipment.value === "other"
                ? "Agricultural equipment"
                : equipment.value.replace(/-/g, " ");

            window.open(
                "https://www.google.com/maps/search/?api=1&query=" +
                encodeURIComponent(
                    name + " rental services Karnataka India"
                ),
                "_blank",
                "noopener,noreferrer"
            );
        };

        controls.querySelector("#frNearbyMaps").after(statewide);

        const india = document.createElement("button");

        india.type = "button";
        india.id = "frIndiaMaps";
        india.className = "fc-btn";

        india.textContent = t(
            "Search All India",
            "ಭಾರತದಾದ್ಯಂತ ಹುಡುಕಿ",
            "पूरे भारत में खोजें"
        );

        india.onclick = () => {

            const name = equipment.value === "all" ||
                         equipment.value === "other"
                ? "Agricultural equipment"
                : equipment.value.replace(/-/g, " ");

            window.open(
                "https://www.google.com/maps/search/?api=1&query=" +
                encodeURIComponent(name + " rental services India"),
                "_blank",
                "noopener,noreferrer"
            );
        };

        statewide.after(india);


        controls.querySelector("#frNearbyMaps").onclick = () => {

            const place = location.value.trim();

            if (!place) {

                location.focus();

                alert(t(
                    "Please enter your village.",
                    "ದಯವಿಟ್ಟು ನಿಮ್ಮ ಊರಿನ ಹೆಸರು ನಮೂದಿಸಿ.",
                    "कृपया अपने गांव का नाम दर्ज करें।"
                ));

                return;
            }

            const name = equipment.value === "all" ||
                         equipment.value === "other"
                ? "Agricultural equipment"
                : equipment.value.replace(/-/g, " ");

            window.open(
                "https://www.google.com/maps/search/?api=1&query=" +
                encodeURIComponent(name + " rental services near " + place),
                "_blank",
                "noopener,noreferrer"
            );
        };

        function sync() {

            page.classList.toggle(
                "fr-rental-open",
                !rental.hidden
            );

            updateSelection();
        }

        const observer = new MutationObserver(sync);

        observer.observe(rental, {
            attributes: true,
            attributeFilter: ["hidden"]
        });

        home.addEventListener("click", () => {
            setTimeout(sync, 0);
        });

        sync();
    }

    document.getElementById("language")?.addEventListener("change", () => {
        setTimeout(improve, 50);
    });

    improve();
});


