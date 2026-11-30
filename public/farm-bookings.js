document.addEventListener("DOMContentLoaded", () => {

    const page = document.getElementById("scFarmConnectPage");
    if (!page) return;

    function t(en, kn, hi) {
        const lang = document.getElementById("language")?.value;
        return lang === "kn" ? kn : lang === "hi" ? hi : en;
    }

    function element(tag, text = "") {
        const el = document.createElement(tag);
        el.textContent = text;
        return el;
    }

    async function api(url, method = "GET", body) {

        const response = await fetch(url, {
            method,
            credentials: "same-origin",
            headers: {"Content-Type": "application/json"},
            body: body ? JSON.stringify(body) : undefined
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Request failed");
        }

        return data;
    }

    function render() {

        document.getElementById("frBookingCentre")?.remove();

        const home = document.getElementById("frSimpleHome");
        if (!home) return;

        const panel = element("section");
        panel.id = "frBookingCentre";

        panel.innerHTML = `
            <h2>🚜 ${t("Booking Centre",
            "ಕೃಷಿ ಬುಕ್ಕಿಂಗ್ ಕೇಂದ್ರ",
            "कृषि बुकिंग केंद्र")}</h2>

            <div class="fb-grid">

                <button id="fbBook">
                    🚜<br>${t("Book Equipment",
                    "ಯಂತ್ರ ಬುಕ್ ಮಾಡಿ","उपकरण बुक करें")}
                </button>

                <button id="fbMine">
                    📋<br>${t("My Bookings",
                    "ನನ್ನ ಬುಕ್ಕಿಂಗ್‌ಗಳು","मेरी बुकिंग")}
                </button>

                <button id="fbOwner">
                    👨‍🌾<br>${t("Owner Dashboard",
                    "ಮಾಲೀಕರ ವಿಭಾಗ","मालिक डैशबोर्ड")}
                </button>

                <button id="fbChat">
                    💬<br>${t("Messages",
                    "ಸಂದೇಶಗಳು","संदेश")}
                </button>

            </div>

            <div id="fbContent"></div>
        `;

        home.appendChild(panel);

        const content = panel.querySelector("#fbContent");

        function button(text, action) {

            const btn = element("button", text);
            btn.type = "button";

            btn.onclick = async () => {
                btn.disabled = true;

                try {
                    await action();
                } catch (error) {
                    alert(error.message);
                } finally {
                    btn.disabled = false;
                }
            };

            return btn;
        }

        async function showProviders() {

            content.textContent = t(
                "Loading equipment...",
                "ಯಂತ್ರಗಳನ್ನು ಹುಡುಕಲಾಗುತ್ತಿದೆ...",
                "उपकरण खोज रहे हैं..."
            );

            const data = await api("/api/farm-rentals");
            const me = await api("/api/farm-bookings");

            content.replaceChildren();

            const search = element("input");

            search.placeholder = t(
                "Search equipment or location",
                "ಯಂತ್ರ ಅಥವಾ ಸ್ಥಳ ಹುಡುಕಿ",
                "उपकरण या स्थान खोजें"
            );

            const results = element("div");

            content.append(search, results);

            function show() {

                results.replaceChildren();

                const query = search.value.trim().toLowerCase();

                const providers = data.providers.filter(p =>
                    p.ownerUserId &&
                    p.ownerUserId !== me.userId &&
                    [p.equipment, p.location, p.owner]
                        .join(" ").toLowerCase().includes(query)
                );

                if (!providers.length) {

                    results.append(element("p", t(
                        "No registered equipment found.",
                        "ನೋಂದಾಯಿತ ಯಂತ್ರಗಳು ಕಂಡುಬಂದಿಲ್ಲ.",
                        "पंजीकृत उपकरण नहीं मिले।"
                    )));

                    return;
                }

                providers.forEach(p => {

                    const card = element("article");
                    card.className = "fb-card";

                    card.append(
                        element("h3", "🚜 " + p.equipment),
                        element("p", p.owner),
                        element("p", "📍 " + p.location),
                        element("p", "₹" + p.price + " / " + p.unit),
                        element("p", t(
                            "Provider not independently verified",
                            "ಮಾಲೀಕರ ಪರಿಶೀಲನೆ ಆಗಿಲ್ಲ",
                            "मालिक का स्वतंत्र सत्यापन नहीं हुआ"
                        )),
                        button(t("Book Now",
                            "ಬುಕ್ ಮಾಡಿ","बुक करें"),
                            () => bookingForm(p))
                    );

                    results.append(card);
                });
            }

            search.oninput = show;
            show();
        }

        function bookingForm(provider) {

            content.replaceChildren();

            const form = element("form");

            form.innerHTML = `
                <h3>${t("Request Equipment",
                "ಯಂತ್ರಕ್ಕಾಗಿ ವಿನಂತಿಸಿ","उपकरण का अनुरोध")}</h3>

                <label>${t("Work Date",
                "ಕೆಲಸದ ದಿನಾಂಕ","काम की तारीख")}</label>

                <input type="date" id="fbDate" required>

                <label>${t("Work Location",
                "ಕೆಲಸದ ಸ್ಥಳ","काम का स्थान")}</label>

                <input id="fbLocation" maxlength="150" required>

                <label>${t("Rental Quantity",
                "ಬಾಡಿಗೆ ಪ್ರಮಾಣ","किराये की मात्रा")}</label>

                <input type="number" id="fbQuantity"
                    min="0.01" max="10000"
                    step="0.01" value="1" required>

                <p id="fbEstimate"></p>

                <label>${t("Work Details",
                "ಕೆಲಸದ ವಿವರ","काम का विवरण")}</label>

                <textarea id="fbNotes" maxlength="500"></textarea>

                <button type="submit">${t("Send Booking Request",
                "ಬುಕ್ಕಿಂಗ್ ವಿನಂತಿ ಕಳುಹಿಸಿ",
                "बुकिंग अनुरोध भेजें")}</button>
            `;

            const quantity = form.querySelector("#fbQuantity");
            const date = form.querySelector("#fbDate");

            date.min = new Date(Date.now() + 19800000)
                .toISOString().slice(0,10);

            form.querySelector("#fbLocation").value =
                document.getElementById("fcLocation")?.value || "";

            function estimate() {

                form.querySelector("#fbEstimate").textContent =
                    "₹" + provider.price + " / " + provider.unit +
                    " | " + t("Estimated total",
                    "ಅಂದಾಜು ಒಟ್ಟು","अनुमानित कुल") +
                    ": ₹" +
                    (Number(quantity.value) * provider.price).toFixed(2);
            }

            quantity.oninput = estimate;
            estimate();

            form.onsubmit = async event => {

                event.preventDefault();

                const submit = form.querySelector('[type="submit"]');
                submit.disabled = true;

                try {

                    await api("/api/farm-bookings", "POST", {
                        providerId: provider.id,
                        date: date.value,
                        location: form.querySelector("#fbLocation").value,
                        quantity: Number(quantity.value),
                        notes: form.querySelector("#fbNotes").value
                    });

                    alert(t("Booking request submitted!",
                        "ಬುಕ್ಕಿಂಗ್ ವಿನಂತಿ ಕಳುಹಿಸಲಾಗಿದೆ!",
                        "बुकिंग अनुरोध भेज दिया गया!"));

                    await showBookings("farmer");

                } catch (error) {
                    alert(error.message);
                } finally {
                    submit.disabled = false;
                }
            };

            content.append(
                form,
                button(t("Back","ಹಿಂದೆ","वापस"), showProviders)
            );
        }

        async function showBookings(mode) {

            const data = await api("/api/farm-bookings");

            content.replaceChildren();

            const bookings = data.bookings.filter(b =>
                mode === "all" ||
                (mode === "owner" && b.ownerId === data.userId) ||
                (mode === "farmer" && b.farmerId === data.userId)
            );

            if (!bookings.length) {

                content.append(element("p", t(
                    "No bookings yet.",
                    "ಇನ್ನೂ ಬುಕ್ಕಿಂಗ್‌ಗಳಿಲ್ಲ.",
                    "अभी कोई बुकिंग नहीं है।"
                )));
            }

            bookings.reverse().forEach(b => {

                const card = element("article");
                card.className = "fb-card";

                const statuses = {
                    pending: t("Pending","ಬಾಕಿ","लंबित"),
                    accepted: t("Accepted","ಸ್ವೀಕರಿಸಲಾಗಿದೆ","स्वीकृत"),
                    rejected: t("Rejected","ತಿರಸ್ಕರಿಸಲಾಗಿದೆ","अस्वीकृत"),
                    completed: t("Completed","ಪೂರ್ಣಗೊಂಡಿದೆ","पूर्ण"),
                    cancelled: t("Cancelled","ರದ್ದಾಗಿದೆ","रद्द")
                };

                card.append(
                    element("h3", "🚜 " + b.equipment),
                    element("p", b.owner),
                    element("p", "📅 " + b.date),
                    element("p", "📍 " + b.location),
                    element("p", b.quantity + " " + b.unit),
                    element("p", "₹" + b.estimatedTotal),
                    element("p", b.notes),
                    element("strong", statuses[b.status] || b.status)
                );

                function statusButton(label, status) {

                    card.append(button(label, async () => {

                        await api(
                            "/api/farm-bookings/" + b.id + "/status",
                            "PATCH", {status}
                        );

                        await showBookings(mode);
                    }));
                }

                const owner = b.ownerId === data.userId;

                if (owner && b.status === "pending") {

                    statusButton(t("Accept","ಸ್ವೀಕರಿಸಿ","स्वीकार करें"),
                        "accepted");

                    statusButton(t("Reject","ತಿರಸ್ಕರಿಸಿ","अस्वीकार करें"),
                        "rejected");
                }

                if (owner && b.status === "accepted") {

                    statusButton(t("Mark Completed",
                        "ಪೂರ್ಣಗೊಂಡಿದೆ","पूर्ण करें"), "completed");
                }

                if (!owner && b.status === "pending") {

                    statusButton(t("Cancel","ರದ್ದು ಮಾಡಿ","रद्द करें"),
                        "cancelled");
                }

                card.append(button(t("Open Messages",
                    "ಸಂದೇಶಗಳು","संदेश खोलें"),
                    () => showChat(b.id, mode)));

                content.append(card);
            });

            content.append(button(t("Refresh",
                "ನವೀಕರಿಸಿ","रीफ्रेश"), () => showBookings(mode)));
        }

        async function showChat(id, mode) {

            const data = await api("/api/farm-bookings");
            const booking = data.bookings.find(b => b.id === id);

            if (!booking) throw new Error("Booking not found");

            content.replaceChildren();

            content.append(element("h3", t(
                "Private Messages",
                "ಖಾಸಗಿ ಸಂದೇಶಗಳು",
                "निजी संदेश"
            )));

            booking.messages.forEach(m => {

                const bubble = element("div");

                bubble.className = m.senderId === data.userId
                    ? "fb-message fb-mine"
                    : "fb-message";

                bubble.textContent = m.text;

                content.append(bubble);
            });

            const input = element("textarea");
            input.maxLength = 1000;

            input.placeholder = t(
                "Type your message",
                "ನಿಮ್ಮ ಸಂದೇಶ ಬರೆಯಿರಿ",
                "अपना संदेश लिखें"
            );

            content.append(
                input,
                button(t("Send Message",
                    "ಸಂದೇಶ ಕಳುಹಿಸಿ","संदेश भेजें"), async () => {

                    if (!input.value.trim()) return;

                    await api(
                        "/api/farm-bookings/" + id + "/messages",
                        "POST", {text: input.value.trim()}
                    );

                    await showChat(id, mode);
                }),
                button(t("Refresh Messages",
                    "ಸಂದೇಶಗಳನ್ನು ನವೀಕರಿಸಿ","संदेश रीफ्रेश करें"),
                    () => showChat(id, mode)),
                button(t("Back","ಹಿಂದೆ","वापस"),
                    () => showBookings(mode))
            );
        }

        function bind(id, action) {

            panel.querySelector(id).onclick = async () => {

                try {
                    await action();
                } catch (error) {
                    content.textContent = error.message;
                }
            };
        }

        bind("#fbBook", showProviders);
        bind("#fbMine", () => showBookings("farmer"));
        bind("#fbOwner", () => showBookings("owner"));
        bind("#fbChat", () => showBookings("all"));
    }

    document.getElementById("language")?.addEventListener(
        "change", () => setTimeout(render, 150)
    );

    render();
});
