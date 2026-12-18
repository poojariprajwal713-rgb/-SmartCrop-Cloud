document.addEventListener("DOMContentLoaded", () => {

    const soil = document.getElementById("soil");

    if (!soil) return;

    const colors = {
        red: "#a34e32",
        black: "#39332d",
        clay: "#99735c",
        sandy: "#d9bd85",
        laterite: "#b96842",
        alluvial: "#958366"
    };

    const grid = document.createElement("div");
    grid.className = "sc-soil-grid";

    soil.after(grid);

    function renderCards() {

        grid.replaceChildren();

        Array.from(soil.options)
            .filter(option => option.value)
            .forEach(option => {

                const card = document.createElement("button");

                card.type = "button";
                card.className = "sc-soil-card";

                card.setAttribute(
                    "aria-pressed",
                    String(soil.value === option.value)
                );

                const art = document.createElement("span");

                art.className = "sc-soil-art";
                art.setAttribute("aria-hidden", "true");

                art.style.setProperty(
                    "--soil-color",
                    colors[option.value] || "#958366"
                );

                const title = document.createElement("span");
                title.textContent = option.textContent.trim();

                card.append(art, title);

                card.addEventListener("click", () => {

                    soil.value = option.value;

                    soil.dispatchEvent(
                        new Event("input", { bubbles: true })
                    );

                    soil.dispatchEvent(
                        new Event("change", { bubbles: true })
                    );

                });

                grid.appendChild(card);
            });
    }

    function updateSelection() {

        Array.from(grid.children).forEach((card, index) => {

            const options = Array.from(soil.options)
                .filter(option => option.value);

            card.setAttribute(
                "aria-pressed",
                String(soil.value === options[index]?.value)
            );

        });
    }

    soil.addEventListener("change", updateSelection);

    new MutationObserver(renderCards).observe(soil, {
        childList: true,
        subtree: true,
        characterData: true
    });

    document.getElementById("cropForm")
        ?.addEventListener("reset", () => {
            requestAnimationFrame(updateSelection);
        });

    renderCards();

    console.log("SmartCrop Premium Crop Wizard Ready!");

});
