
/* SMARTCROP 2.0 - NAVIGATION SYSTEM */

document.addEventListener("DOMContentLoaded", function () {

    const app = document.getElementById("appSection");

    if (!app) return;

   const pages = {
        farmconnect: document.getElementById("scFarmConnectPage"),
    crops: document.getElementById("farmSection"),
    weather: document.getElementById("weatherSection"),
    guide: document.getElementById("cultivationSection"),
    catalogue: document.getElementById("catalogueSection"),
    voice: document.querySelector(".assistant-panel"),
    chat: document.querySelector(".chatbot-panel"),
 disease: document.getElementById("scDiseasePage"),
videos: document.getElementById("scVideosPage"),
        profile: document.getElementById("scProfilePage")
};

    const hero = app.querySelector(".hero");

    const menu = [
        {
            id: "farmconnect",
            icon: "🚜",
            title: ["Farm Connect", "ಕೃಷಿ ಸಂಪರ್ಕ", "कृषि संपर्क"],
            desc: ["Machinery rentals, harvesting and nearby shops", "ಕೃಷಿ ಯಂತ್ರಗಳು, ಕೊಯ್ಲು ಮತ್ತು ಹತ್ತಿರದ ಅಂಗಡಿಗಳು", "कृषि मशीनें, कटाई और नजदीकी दुकानें"]
        },
        {
            id: "profile",
            icon: "👤",
            title: ["My Profile", "ನನ್ನ ಪ್ರೊಫೈಲ್", "मेरी प्रोफाइल"],
            desc: ["Manage your farmer account", "ರೈತರ ಖಾತೆಯನ್ನು ನಿರ್ವಹಿಸಿ", "अपना किसान खाता प्रबंधित करें"]
        },
        {
    id: "videos",
    icon: "📺",
    title: ["Farming Videos", "ಕೃಷಿ ವಿಡಿಯೋಗಳು", "कृषि वीडियो"],
    desc: ["Learn farming through YouTube", "ಯೂಟ್ಯೂಬ್ ಮೂಲಕ ಕೃಷಿ ಕಲಿಯಿರಿ", "यूट्यूब से खेती सीखें"]
},
        {
            id: "crops",
            icon: "🌾",
            title: ["Crop Recommendation", "ಬೆಳೆ ಶಿಫಾರಸು", "फसल सुझाव"],
            desc: ["Find suitable crops and estimated profits", "ಸೂಕ್ತ ಬೆಳೆ ಮತ್ತು ಅಂದಾಜು ಲಾಭ", "उपयुक्त फसल और अनुमानित लाभ"]
        },
        {
            id: "weather",
            icon: "🌦️",
            title: ["Weather Forecast", "ಹವಾಮಾನ ಮುನ್ಸೂಚನೆ", "मौसम पूर्वानुमान"],
            desc: ["Check your local weather", "ಸ್ಥಳೀಯ ಹವಾಮಾನ ನೋಡಿ", "स्थानीय मौसम देखें"]
        },
        {
            id: "catalogue",
            icon: "📚",
          title: ["Crop Details", "ಬೆಳೆಗಳ ಮಾಹಿತಿ", "फसलों की जानकारी"],
            desc: ["Explore crop information", "ಬೆಳೆಗಳ ಮಾಹಿತಿ ಪಡೆಯಿರಿ", "फसलों की जानकारी प्राप्त करें"]
        },
        {
    id: "disease",
    icon: "🌿",
    title: ["AI Disease Detection", "AI ಬೆಳೆ ರೋಗ ಪತ್ತೆ", "AI फसल रोग पहचान"],
    desc: ["Detect crop diseases using photos", "ಫೋಟೋ ಮೂಲಕ ಬೆಳೆ ರೋಗ ಪತ್ತೆ ಮಾಡಿ", "फोटो से फसल रोग पहचानें"]
},
        {
            id: "guide",
            icon: "🚜",
            title: ["Farming Guide", "ಕೃಷಿ ಮಾರ್ಗದರ್ಶಿ", "कृषि मार्गदर्शिका"],
            desc: ["Learn cultivation methods", "ಕೃಷಿ ವಿಧಾನಗಳನ್ನು ಕಲಿಯಿರಿ", "खेती के तरीके सीखें"]
        },
        {
            id: "voice",
            icon: "🎙️",
            title: ["Voice Assistant", "ಧ್ವನಿ ಸಹಾಯಕ", "आवाज सहायक"],
            desc: ["Ask farming questions using your voice", "ಧ್ವನಿಯ ಮೂಲಕ ಪ್ರಶ್ನೆ ಕೇಳಿ", "बोलकर सवाल पूछें"]
        },
        {
            id: "chat",
            icon: "💬",
            title: ["Farming Chat", "ಕೃಷಿ ಚಾಟ್", "कृषि चैट"],
            desc: ["Chat with SmartCrop assistant", "SmartCrop ಸಹಾಯಕರೊಂದಿಗೆ ಚಾಟ್ ಮಾಡಿ", "SmartCrop सहायक से बात करें"]
        }
    ];

    const dashboard = document.createElement("section");
    dashboard.className = "sc-dashboard";
    dashboard.id = "scDashboard";

    const back = document.createElement("button");
    back.type = "button";
    back.className = "sc-back";
    back.hidden = true;

    const nav = document.createElement("nav");
    nav.className = "sc-bottom-nav";

    const header = app.querySelector(".main-header");

    if (!header) return;

    header.after(dashboard, back);
    app.appendChild(nav);

    let activePage = "home";

    function languageIndex() {
        const language = document.getElementById("language")?.value;
        return language === "kn" ? 1 : language === "hi" ? 2 : 0;
    }

    function renderNavigation() {

        const i = languageIndex();

       const welcome = [
    "Welcome to SmartCrop",
    "SmartCrop ಗೆ ಸ್ವಾಗತ",
    "SmartCrop में आपका स्वागत है"
];

        const subtitle = [
            "Choose a farming service below",
            "ಕೆಳಗಿನ ಕೃಷಿ ಸೇವೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ",
            "नीचे कृषि सेवा चुनें"
        ];

        dashboard.innerHTML = `
            <div class="sc-welcome">
                <h2>🌱 ${welcome[i]}</h2>
                <p>${subtitle[i]}</p>
            </div>

            <div class="sc-menu">
                ${menu.filter(item => item.id !== "guide" && pages[item.id]).map(item => `
                    <button type="button"
                        class="sc-menu-item"
                        data-sc-page="${item.id}">

                        <span class="sc-menu-icon">
                            ${item.icon}
                        </span>

                        <span class="sc-menu-text">
                            <strong>${item.title[i]}</strong>
                            <small>${item.desc[i]}</small>
                        </span>

                        <span class="sc-arrow">›</span>

                    </button>
                `).join("")}
            </div>
        `;

        const tabs = [
            ["home", "🏠", ["Home", "ಮುಖಪುಟ", "होम"]],
            ["crops", "🌾", ["Crops", "ಬೆಳೆಗಳು", "फसलें"]],
            ["weather", "🌦️", ["Weather", "ಹವಾಮಾನ", "मौसम"]],
            ["voice", "🎙️", ["Voice", "ಧ್ವನಿ", "आवाज"]],
            ["chat", "💬", ["Chat", "ಚಾಟ್", "चैट"]]
        ];

        nav.innerHTML = tabs
            .filter(tab => tab[0] === "home" || pages[tab[0]])
            .map(tab => `
                <button type="button"
                    data-sc-page="${tab[0]}"
                    class="${activePage === tab[0] ? "active" : ""}">

                    <span class="sc-nav-icon">${tab[1]}</span>
                    <span>${tab[2][i]}</span>

                </button>
            `).join("");

        back.textContent = [
            "← Back to Home",
            "← ಮುಖಪುಟಕ್ಕೆ ಹಿಂತಿರುಗಿ",
            "← होम पर वापस जाएं"
        ][i];
    }

    function showPage(page) {

        if (page !== "home" && !pages[page]) return;

        activePage = page;

        Object.entries(pages).forEach(([key, element]) => {
            if (element) {
                element.hidden = key !== page;
            }
        });

        if (hero) hero.hidden = true;

        dashboard.hidden = page !== "home";
        back.hidden = page === "home";

        renderNavigation();

        if (page === "catalogue") {
            window.dispatchEvent(new Event("smartcrop-catalogue-open"));
        }

        window.scrollTo({
            top: 0,
            behavior: "instant"
        });
    }

    app.addEventListener("click", function (event) {

        const button = event.target.closest("[data-sc-page]");

        if (button) {
            showPage(button.dataset.scPage);
        }

    });

    back.addEventListener("click", function () {
        showPage("home");
    });

    document.getElementById("language")
        ?.addEventListener("change", renderNavigation);

    new MutationObserver(function () {
        if (!app.hidden) {
            showPage("home");
        }
    }).observe(app, {
        attributes: true,
        attributeFilter: ["hidden"]
    });

    app.classList.add("sc-navigation-enabled");

    showPage("home");

});

/* SMARTCROP 2.0 - STEP BY STEP CROP WIZARD */

document.addEventListener("DOMContentLoaded", function () {

    const form = document.getElementById("cropForm");
    const submit = document.getElementById("submitBtn");

    if (!form || !submit) return;

    const steps = Array.from(
        form.querySelectorAll(".form-section")
    );

    if (!steps.length) return;

    let currentStep = 0;

    const heading = document.createElement("h3");
    heading.style.color = "#075e54";

    const progress = document.createElement("div");
    progress.className = "sc-progress";

    const bar = document.createElement("div");
    bar.className = "sc-progress-bar";

    progress.appendChild(bar);

    form.prepend(heading, progress);

    const controls = document.createElement("div");
    controls.className = "sc-step-controls";

    const previous = document.createElement("button");
    previous.type = "button";

    const next = document.createElement("button");
    next.type = "button";

    controls.append(previous, next);

    submit.before(controls);

    function languageIndex() {
        const value = document.getElementById("language")?.value;

        return value === "kn" ? 1 :
               value === "hi" ? 2 : 0;
    }

    function showStep(index) {

        currentStep = index;

        const i = languageIndex();

        steps.forEach((step, number) => {
            step.hidden = number !== currentStep;
        });

        heading.textContent = [
            `Step ${currentStep + 1} of ${steps.length}`,
            `ಹಂತ ${currentStep + 1} / ${steps.length}`,
            `चरण ${currentStep + 1} / ${steps.length}`
        ][i];

        bar.style.width =
            ((currentStep + 1) / steps.length * 100) + "%";

        previous.textContent = [
            "← Back",
            "← ಹಿಂದೆ",
            "← वापस"
        ][i];

        next.textContent = [
            "Next →",
            "ಮುಂದೆ →",
            "आगे →"
        ][i];

        previous.disabled = currentStep === 0;

        next.hidden = currentStep === steps.length - 1;

        submit.hidden = currentStep !== steps.length - 1;
    }

    function validateStep(index) {

        const inputs = steps[index].querySelectorAll(
            "input, select, textarea"
        );

        for (const input of inputs) {

            if (!input.checkValidity()) {
                return input;
            }

        }

        return null;
    }

    next.addEventListener("click", function () {

        const invalid = validateStep(currentStep);

        if (invalid) {
            invalid.reportValidity();
            return;
        }

        if (currentStep < steps.length - 1) {
            showStep(currentStep + 1);
        }

    });

    previous.addEventListener("click", function () {

        if (currentStep > 0) {
            showStep(currentStep - 1);
        }

    });

    form.addEventListener("invalid", function (event) {

        const index = steps.findIndex(
            step => step.contains(event.target)
        );

        if (index !== -1 && index !== currentStep) {
            showStep(index);
        }

    }, true);

    form.addEventListener("submit", function (event) {

        if (currentStep !== steps.length - 1) {
            event.preventDefault();
            event.stopImmediatePropagation();
            next.click();
        }

    }, true);

    form.addEventListener("reset", function () {
        showStep(0);
    });

    document.getElementById("language")
        ?.addEventListener("change", function () {
            showStep(currentStep);
        });

    showStep(0);

});



