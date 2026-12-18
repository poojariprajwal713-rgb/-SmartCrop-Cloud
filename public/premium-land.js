document.addEventListener("DOMContentLoaded", () => {
    const size = document.getElementById("landSize");
    const unit = document.getElementById("landUnit");

    if (!size || !unit) return;
    if (document.querySelector(".sc-land-quick")) return;

    const wrapper = size.closest(".land-input");
    if (!wrapper) return;

    const quick = document.createElement("div");
    quick.className = "sc-land-quick";

    const conversion = document.createElement("div");
    conversion.className = "sc-land-conversion";
    conversion.setAttribute("aria-live", "polite");

    wrapper.after(quick);
    quick.after(conversion);

    function update() {
        const value = Number(size.value);
        const acre = unit.value === "acre";
        const language = document.documentElement.lang || "en";
        const labels = {
            en: ["Acre", "Gunta"],
            kn: ["ಎಕರೆ", "ಗುಂಟೆ"],
            hi: ["एकड़", "गुंटा"]
        };
        const words = labels[language] || labels.en;

        if (!size.value || !Number.isFinite(value) || value <= 0) {
            conversion.textContent = "1 " + words[0] + " = 40 " + words[1];
        } else {
            const result = acre ? value * 40 : value / 40;
            conversion.textContent =
                Number(result.toFixed(5)) +
                (" " + (acre ? words[1] : words[0]));
        }

        quick.querySelectorAll("button").forEach(button => {
            button.setAttribute(
                "aria-pressed",
                String(size.value !== "" &&
                       Number(button.dataset.area) === value)
            );
        });
    }

    function renderButtons() {
        const values = unit.value === "acre"
            ? [0.5, 1, 2, 5]
            : [10, 20, 40, 80];

        quick.replaceChildren();

        values.forEach(value => {
            const button = document.createElement("button");
            button.type = "button";
            button.textContent = value;
            button.dataset.area = value;

            button.addEventListener("click", () => {
                size.value = value;
                size.dispatchEvent(new Event("input", {
                    bubbles: true
                }));
                size.dispatchEvent(new Event("change", {
                    bubbles: true
                }));
                update();
            });

            quick.appendChild(button);
        });

        update();
    }

    size.addEventListener("input", update);
    size.addEventListener("change", update);
    unit.addEventListener("change", renderButtons);

    size.form?.addEventListener("reset", () => {
        setTimeout(renderButtons, 0);
    });

    new MutationObserver(update).observe(
        document.documentElement,
        { attributes: true, attributeFilter: ["lang"] }
    );

    renderButtons();
});
