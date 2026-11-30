document.addEventListener("DOMContentLoaded", () => {
    const app = document.getElementById("appSection");
    if (!app) return;

    const page = document.createElement("section");
    page.id = "scProfilePage";
    page.className = "sc-profile";
    page.hidden = true;
    app.appendChild(page);

    const translations = {
        en: [
            "My Profile", "Farmer Account", "Full Name",
            "Mobile Number", "Email", "Village", "District",
            "Land Size", "Land Unit", "Soil Type",
            "Preferred Language", "Save Profile", "Logout",
            "Profile saved successfully!", "Select Soil",
            "Unable to complete request. Please try again.",
            "Loading profile..."
        ],
        kn: [
            "ನನ್ನ ಪ್ರೊಫೈಲ್", "ರೈತರ ಖಾತೆ", "ಪೂರ್ಣ ಹೆಸರು",
            "ಮೊಬೈಲ್ ಸಂಖ್ಯೆ", "ಇಮೇಲ್", "ಗ್ರಾಮ", "ಜಿಲ್ಲೆ",
            "ಜಮೀನಿನ ವಿಸ್ತೀರ್ಣ", "ಅಳತೆಯ ಘಟಕ", "ಮಣ್ಣಿನ ವಿಧ",
            "ಆದ್ಯತೆಯ ಭಾಷೆ", "ಪ್ರೊಫೈಲ್ ಉಳಿಸಿ", "ಲಾಗ್ ಔಟ್",
            "ಪ್ರೊಫೈಲ್ ಯಶಸ್ವಿಯಾಗಿ ಉಳಿಸಲಾಗಿದೆ!", "ಮಣ್ಣನ್ನು ಆಯ್ಕೆಮಾಡಿ",
            "ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
            "ಪ್ರೊಫೈಲ್ ಲೋಡ್ ಆಗುತ್ತಿದೆ..."
        ],
        hi: [
            "मेरी प्रोफाइल", "किसान खाता", "पूरा नाम",
            "मोबाइल नंबर", "ईमेल", "गाँव", "जिला",
            "भूमि का क्षेत्रफल", "भूमि की इकाई", "मिट्टी का प्रकार",
            "पसंदीदा भाषा", "प्रोफाइल सहेजें", "लॉग आउट",
            "प्रोफाइल सफलतापूर्वक सहेजी गई!", "मिट्टी चुनें",
            "कृपया दोबारा प्रयास करें।",
            "प्रोफाइल लोड हो रही है..."
        ]
    };

    const soils = [
        ["red", "Red Soil", "ಕೆಂಪು ಮಣ್ಣು", "लाल मिट्टी"],
        ["black", "Black Soil", "ಕಪ್ಪು ಮಣ್ಣು", "काली मिट्टी"],
        ["clay", "Clay Soil", "ಜೇಡಿ ಮಣ್ಣು", "चिकनी मिट्टी"],
        ["sandy", "Sandy Soil", "ಮರಳು ಮಣ್ಣು", "रेतीली मिट्टी"],
        ["laterite", "Laterite Soil", "ಲ್ಯಾಟರೈಟ್ ಮಣ್ಣು", "लैटेराइट मिट्टी"],
        ["alluvial", "Alluvial Soil", "ಮೆಕ್ಕಲು ಮಣ್ಣು", "जलोढ़ मिट्टी"]
    ];

    let profile = {};
    let loading = false;

    function language() {
        return document.getElementById("language")?.value || "en";
    }

    function render() {
        const l = language();
        const t = translations[l] || translations.en;
        const i = l === "kn" ? 2 : l === "hi" ? 3 : 1;

        page.innerHTML = `
          <div class="scp-header">
            <div class="scp-avatar">👤</div>
            <h2 id="scpDisplayName"></h2>
            <p>${t[1]}</p>
          </div>

          <form id="scpForm" class="scp-form">
            <h2>👤 ${t[0]}</h2>

            <label>${t[2]}
              <input id="scpName" readonly>
            </label>

            <label>${t[3]}
              <input id="scpMobile" readonly>
            </label>

            <label>${t[4]}
              <input id="scpEmail" readonly>
            </label>

            <label>${t[5]}
              <input id="scpVillage" maxlength="100">
            </label>

            <label>${t[6]}
              <input id="scpDistrict" maxlength="100">
            </label>

            <label>${t[7]}
              <input id="scpLand" type="number" min="0" step="any">
            </label>

            <label>${t[8]}
              <select id="scpUnit">
                <option value="acre">Acre / ಎಕರೆ / एकड़</option>
                <option value="gunta">Gunta / ಗುಂಟೆ / गुंटा</option>
              </select>
            </label>

            <label>${t[9]}
              <select id="scpSoil">
                <option value="">${t[14]}</option>
                ${soils.map(s =>
                    `<option value="${s[0]}">${s[i]}</option>`
                ).join("")}
              </select>
            </label>

            <label>${t[10]}
              <select id="scpLanguage">
                <option value="en">English</option>
                <option value="kn">ಕನ್ನಡ</option>
                <option value="hi">हिन्दी</option>
              </select>
            </label>

            <button class="scp-save" type="submit">
                💾 ${t[11]}
            </button>

            <p id="scpStatus" role="status"></p>

            <button class="scp-logout" type="button" id="scpLogout">
                🚪 ${t[12]}
            </button>
          </form>
        `;

        const el = id => document.getElementById(id);

        el("scpDisplayName").textContent = profile.name || t[1];
        el("scpName").value = profile.name || "";
        el("scpMobile").value = profile.mobile || "";
        el("scpEmail").value = profile.email || "";
        el("scpVillage").value = profile.village || "";
        el("scpDistrict").value = profile.district || "";
        el("scpLand").value = profile.landSize ?? "";
        el("scpUnit").value = profile.landUnit || "acre";
        el("scpSoil").value = profile.soil || "";
        el("scpLanguage").value = profile.language || l;

        el("scpForm").onsubmit = async event => {
            event.preventDefault();

            const button = page.querySelector(".scp-save");
            button.disabled = true;

            const data = {
                village: el("scpVillage").value,
                district: el("scpDistrict").value,
                landSize: el("scpLand").value,
                landUnit: el("scpUnit").value,
                soil: el("scpSoil").value,
                language: el("scpLanguage").value
            };

            try {
                const response = await fetch("/api/profile", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(data)
                });

                const result = await response.json();

                if (!response.ok || !result.success) {
                    throw new Error("Save failed");
                }

                profile = {...profile, ...data};
                el("scpStatus").textContent = "✓ " + t[13];

            } catch (error) {
                el("scpStatus").textContent = t[15];
            } finally {
                button.disabled = false;
            }
        };

        el("scpLogout").onclick = async () => {
            try {
                const response = await fetch("/api/logout", {
                    method: "POST"
                });

                if (!response.ok) throw new Error("Logout failed");

                location.reload();
            } catch (error) {
                el("scpStatus").textContent = t[15];
            }
        };
    }

    async function loadProfile() {
        if (loading) return;
        loading = true;

        const t = translations[language()] || translations.en;
        page.textContent = t[16];

        try {
            const response = await fetch("/api/profile", {
                cache: "no-store"
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                throw new Error("Load failed");
            }

            profile = result.profile;
            render();
        } catch (error) {
            page.textContent = t[15];
        } finally {
            loading = false;
        }
    }

    document.addEventListener("click", event => {
        const button = event.target.closest(
            '[data-sc-page="profile"]'
        );

        if (button) loadProfile();
    });

    document.getElementById("language")
        ?.addEventListener("change", () => {
            if (page.querySelector("#scpForm")) render();
        });

    render();
});

document.addEventListener("DOMContentLoaded", () => {

    const header = document.querySelector(".header-right");

    if (!header || document.getElementById("scAccount")) return;

    const account = document.createElement("div");
    account.id = "scAccount";
    account.className = "sc-account";

    account.innerHTML = `
        <button type="button" id="scAvatarBtn"
            class="sc-account-avatar"
            aria-label="Profile"
            aria-expanded="false">👤</button>

        <div id="scAccountMenu" class="sc-account-menu" hidden>

            <button type="button" id="scCloseAccount"
                class="sc-account-close">×</button>

            <p id="scAccountEmail"></p>

            <div id="scBigAvatar"
                class="sc-big-avatar">👤</div>

            <h2 id="scAccountName">Farmer</h2>

            <p id="scAccountSubtitle">SmartCrop Account</p>

            <button type="button" id="scManageProfile"
                class="sc-manage-profile">
                Manage your profile
            </button>

            <hr>

            <button type="button" id="scFarmDetails"
                class="sc-account-option">
                🌱 My Farm Details
            </button>

            <button type="button" id="scLanguageSettings"
                class="sc-account-option">
                🌐 Language Settings
            </button>

            <hr>

            <button type="button" id="scAccountLogout"
                class="sc-account-logout">
                🚪 Sign out
            </button>

        </div>
    `;

    header.appendChild(account);

    const el = id => document.getElementById(id);
    const menu = el("scAccountMenu");
    const avatar = el("scAvatarBtn");

    const words = {
        en: [
            "Hi", "SmartCrop Account",
            "Manage your profile", "My Farm Details",
            "Language Settings", "Sign out"
        ],
        kn: [
            "ನಮಸ್ಕಾರ", "SmartCrop ಖಾತೆ",
            "ನಿಮ್ಮ ಪ್ರೊಫೈಲ್ ನಿರ್ವಹಿಸಿ", "ನನ್ನ ಜಮೀನಿನ ವಿವರಗಳು",
            "ಭಾಷೆಯ ಸೆಟ್ಟಿಂಗ್‌ಗಳು", "ಲಾಗ್ ಔಟ್"
        ],
        hi: [
            "नमस्ते", "SmartCrop खाता",
            "अपनी प्रोफाइल प्रबंधित करें", "मेरे खेत का विवरण",
            "भाषा सेटिंग्स", "लॉग आउट"
        ]
    };

    let currentUser = {};

    function updateAccount() {

        const language = el("language")?.value || "en";
        const t = words[language] || words.en;

        const name = currentUser.name || "Farmer";
        const initial = Array.from(name.trim())[0]?.toUpperCase() || "F";

        avatar.textContent = initial;
        el("scBigAvatar").textContent = initial;

        el("scAccountEmail").textContent =
            currentUser.email || currentUser.mobile || "";

        el("scAccountName").textContent =
            t[0] + ", " + name + "!";

        el("scAccountSubtitle").textContent = t[1];
        el("scManageProfile").textContent = t[2];
        el("scFarmDetails").textContent = "🌱 " + t[3];
        el("scLanguageSettings").textContent = "🌐 " + t[4];
        el("scAccountLogout").textContent = "🚪 " + t[5];
    }

    async function loadAccount() {

        try {
            const response = await fetch("/api/me", {
                cache: "no-store"
            });

            if (!response.ok) {
                currentUser = {};
                updateAccount();
                return;
            }

            const result = await response.json();

            currentUser = result.user || {};
            updateAccount();

        } catch (error) {
            console.error("Account error:", error);
        }
    }

    function closeMenu() {
        menu.hidden = true;
        avatar.setAttribute("aria-expanded", "false");
    }

    avatar.onclick = () => {

        if (!menu.hidden) {
            closeMenu();
            return;
        }

        currentUser = {};
        updateAccount();

        menu.hidden = false;
        avatar.setAttribute("aria-expanded", "true");

        loadAccount();
    };

    el("scCloseAccount").onclick = closeMenu;

    document.addEventListener("click", event => {
        if (!account.contains(event.target)) closeMenu();
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeMenu();
    });

    function openProfile() {

        const button = document.querySelector(
            '[data-sc-page="profile"]'
        );

        if (button) {
            closeMenu();
            button.click();
        } else {
            alert("Profile navigation is unavailable.");
        }
    }

    el("scManageProfile").onclick = openProfile;
    el("scFarmDetails").onclick = openProfile;

    el("scLanguageSettings").onclick = () => {
        closeMenu();
        el("language")?.focus();
    };

    el("scAccountLogout").onclick = () => {
        closeMenu();
        el("logoutBtn")?.click();
    };

    el("language")?.addEventListener(
        "change", updateAccount
    );

    updateAccount();
    loadAccount();

    const app = el("appSection");

    if (app) {
        new MutationObserver(() => {
            if (!app.hidden && getComputedStyle(app).display !== "none") {
                loadAccount();
            } else {
                closeMenu();
                currentUser = {};
                updateAccount();
            }
        }).observe(app, {
            attributes: true,
            attributeFilter: ["class", "style", "hidden"]
        });
    }
});

