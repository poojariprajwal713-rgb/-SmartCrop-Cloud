/* SMARTCROP PREMIUM ANIMATION ENGINE */

document.addEventListener("DOMContentLoaded", () => {

    const reduced = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    );

    const desktop = window.matchMedia(
        "(hover: hover) and (pointer: fine)"
    );

    const cardSelector = [
        ".sc-menu-item",
        ".best-crop-card",
        ".weather-card",
        ".forecast-card"
    ].join(",");

    const prepared = new WeakSet();

    /* Scroll reveal */

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                if (!reduced.matches) {
                    entry.target.classList.add("sc-reveal-visible");
                }
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12 });

    function prepareCards() {

        document.querySelectorAll(cardSelector).forEach(card => {

            if (prepared.has(card)) return;

            prepared.add(card);

            card.classList.add("sc-tilt");

            if (card.classList.contains("sc-menu-item")) {

                const index = Array.from(
                    card.parentElement.children
                ).indexOf(card);

                card.style.setProperty(
                    "--sc-delay",
                    Math.min(index * 45, 450) + "ms"
                );

                card.classList.add("sc-stagger");

            } else {
                observer.observe(card);
            }

        });

        document.querySelectorAll(".main-submit, .sc-back")
            .forEach(button => {
                button.classList.add("sc-magnetic");
            });
    }

    /* Smooth page transitions */

    function animatePage(element) {

        if (reduced.matches || element.hidden) return;

        if (!element.getClientRects().length) return;

        if (typeof element.animate !== "function") return;

        element.animate([
            { opacity: 0.35, transform: "translateY(12px)" },
            { opacity: 1, transform: "translateY(0)" }
        ], {
            duration: 420,
            easing: "cubic-bezier(0.22,1,0.36,1)"
        });
    }

    const app = document.getElementById("appSection");

    if (app) {

        let scheduled = false;

        const changes = new MutationObserver(records => {

            records.forEach(record => {

                if (
                    record.type === "attributes" &&
                    !record.target.hidden &&
                    record.target.matches(
                        "section, .form-section, #scDashboard"
                    )
                ) {
                    animatePage(record.target);
                }

            });

            if (!scheduled) {

                scheduled = true;

                requestAnimationFrame(() => {
                    scheduled = false;
                    prepareCards();
                });
            }

        });

        changes.observe(app, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ["hidden"]
        });
    }

    /* Ripple touch effect */

    document.addEventListener("pointerdown", event => {

        if (reduced.matches) return;

        const button = event.target.closest("button");

        if (!button || button.disabled) return;

        const ripple = document.createElement("span");

        ripple.className = "sc-ripple";
        ripple.setAttribute("aria-hidden", "true");

        ripple.style.left = event.clientX + "px";
        ripple.style.top = event.clientY + "px";

        document.body.appendChild(ripple);

        setTimeout(() => ripple.remove(), 650);

    }, { passive: true });

    /* Desktop cursor glow */

    const cursor = document.createElement("div");

    cursor.className = "sc-cursor-glow";
    cursor.setAttribute("aria-hidden", "true");
    cursor.hidden = true;

    document.body.appendChild(cursor);

    let lastCard = null;
    let lastButton = null;
    let frame = 0;

    /* Magnetic buttons, 3D tilt and parallax */

    document.addEventListener("pointermove", event => {

        if (
            reduced.matches ||
            !desktop.matches ||
            event.pointerType !== "mouse"
        ) return;

        cancelAnimationFrame(frame);

        frame = requestAnimationFrame(() => {

            cursor.hidden = false;

            cursor.style.left = event.clientX + "px";
            cursor.style.top = event.clientY + "px";

            const card = event.target.closest(".sc-tilt");

            if (lastCard && lastCard !== card) {
                lastCard.style.removeProperty("--sc-rx");
                lastCard.style.removeProperty("--sc-ry");
            }

            if (card) {

                const rect = card.getBoundingClientRect();

                const x = (event.clientX - rect.left) / rect.width;
                const y = (event.clientY - rect.top) / rect.height;

                card.style.setProperty(
                    "--sc-rx", ((0.5 - y) * 6) + "deg"
                );

                card.style.setProperty(
                    "--sc-ry", ((x - 0.5) * 6) + "deg"
                );
            }

            lastCard = card;

            const button = event.target.closest(".sc-magnetic");

            if (lastButton && lastButton !== button) {
                lastButton.style.removeProperty("--sc-mx");
                lastButton.style.removeProperty("--sc-my");
            }

            if (button) {

                const rect = button.getBoundingClientRect();

                button.style.setProperty(
                    "--sc-mx",
                    ((event.clientX - rect.left - rect.width / 2)
                    * 0.035) + "px"
                );

                button.style.setProperty(
                    "--sc-my",
                    ((event.clientY - rect.top - rect.height / 2)
                    * 0.08) + "px"
                );
            }

            lastButton = button;

            const welcome = event.target.closest(".sc-welcome");

            if (welcome) {

                const rect = welcome.getBoundingClientRect();

                welcome.style.setProperty(
                    "--sc-px",
                    ((event.clientX - rect.left) / rect.width * 100)
                    + "%"
                );

                welcome.style.setProperty(
                    "--sc-py",
                    ((event.clientY - rect.top) / rect.height * 100)
                    + "%"
                );
            }

        });

    }, { passive: true });

    document.documentElement.addEventListener("pointerleave", () => {
        cancelAnimationFrame(frame);
        cursor.hidden = true;
    });

    /* Cinematic floating particles */

    const particles = document.createElement("div");

    particles.className = "sc-particles";
    particles.setAttribute("aria-hidden", "true");

    const count = desktop.matches ? 14 : 6;

    for (let i = 0; i < count; i++) {

        const particle = document.createElement("span");

        particle.className = "sc-particle";
        particle.style.left = Math.random() * 100 + "%";
        particle.style.animationDelay = -Math.random() * 12 + "s";
        particle.style.animationDuration =
            (10 + Math.random() * 8) + "s";

        particles.appendChild(particle);
    }

    document.body.prepend(particles);

    /* Pause background effects when not needed */

    function updateEffects() {

        const auth = document.getElementById("authSection");

        particles.hidden =
            reduced.matches ||
            document.hidden ||
            !auth ||
            !auth.getClientRects().length;

        if (reduced.matches || !desktop.matches) {
            cursor.hidden = true;
        }
    }

    if (app) {
        new MutationObserver(updateEffects).observe(app, {
            attributes: true,
            attributeFilter: ["hidden", "style", "class"]
        });
    }

    const auth = document.getElementById("authSection");

    if (auth) {
        new MutationObserver(updateEffects).observe(auth, {
            attributes: true,
            attributeFilter: ["hidden", "style", "class"]
        });
    }

    reduced.addEventListener("change", updateEffects);

    document.addEventListener("visibilitychange", updateEffects);

    prepareCards();
    updateEffects();

    console.log("SmartCrop Premium Animation Engine Ready!");

});
