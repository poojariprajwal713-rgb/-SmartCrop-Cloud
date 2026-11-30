(function () {
    const words = {
        en: ["My History & Reports", "Crop Recommendations", "Disease Reports", "AI Conversations", "No history available", "View Report", "Save PDF", "Delete", "Close", "Delete this report?", "Unable to load history"],
        kn: ["ನನ್ನ ಇತಿಹಾಸ ಮತ್ತು ವರದಿಗಳು", "ಬೆಳೆ ಶಿಫಾರಸುಗಳು", "ಬೆಳೆ ರೋಗ ವರದಿಗಳು", "AI ಸಂಭಾಷಣೆಗಳು", "ಯಾವುದೇ ಇತಿಹಾಸ ಲಭ್ಯವಿಲ್ಲ", "ವರದಿ ನೋಡಿ", "PDF ಉಳಿಸಿ", "ಅಳಿಸಿ", "ಮುಚ್ಚಿ", "ಈ ವರದಿಯನ್ನು ಅಳಿಸಬೇಕೇ?", "ಇತಿಹಾಸವನ್ನು ತೆರೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ"],
        hi: ["मेरा इतिहास और रिपोर्ट", "फसल सुझाव", "फसल रोग रिपोर्ट", "AI बातचीत", "कोई इतिहास उपलब्ध नहीं है", "रिपोर्ट देखें", "PDF सहेजें", "हटाएं", "बंद करें", "इस रिपोर्ट को हटाएं?", "इतिहास लोड नहीं हो सका"]
    };

    const t = () => words[
        document.getElementById("language")?.value
    ] || words.en;

    function element(tag, text, className) {
        const node = document.createElement(tag);
        if (text) node.textContent = text;
        if (className) node.className = className;
        return node;
    }

    function reportText(record) {
        const lang = document.getElementById("language")?.value || "en";

        const labels = {
            en: {
                date: "Date",
                farm: "FARM INFORMATION",
                soil: "Soil type",
                season: "Season",
                rainfall: "Rainfall",
                water: "Water availability",
                land: "Land size",
                district: "District",
                best: "BEST RECOMMENDED CROP",
                score: "Suitability score",
                duration: "Crop duration",
                finance: "FINANCIAL ESTIMATION",
                income: "Expected income",
                cost: "Cultivation cost",
                profit: "Estimated profit / loss",
                question: "Farmer question",
                answer: "AI response",
                disease: "CROP HEALTH REPORT",
                other: "OTHER RECOMMENDED CROPS",
                missing: "Not available",
                note: "Note: Financial values are estimates. Actual results may vary.",
                healthNote: "Note: This is a preliminary AI assessment."
            },
            kn: {
                date: "ದಿನಾಂಕ",
                farm: "ಕೃಷಿ ಭೂಮಿಯ ಮಾಹಿತಿ",
                soil: "ಮಣ್ಣಿನ ವಿಧ",
                season: "ಋತು",
                rainfall: "ಮಳೆ",
                water: "ನೀರಿನ ಲಭ್ಯತೆ",
                land: "ಭೂಮಿಯ ವಿಸ್ತೀರ್ಣ",
                district: "ಜಿಲ್ಲೆ",
                best: "ಅತ್ಯುತ್ತಮ ಬೆಳೆ ಶಿಫಾರಸು",
                score: "ಸೂಕ್ತತೆಯ ಅಂಕ",
                duration: "ಬೆಳೆಯ ಅವಧಿ",
                finance: "ಆದಾಯ ಮತ್ತು ಲಾಭದ ಅಂದಾಜು",
                income: "ನಿರೀಕ್ಷಿತ ಆದಾಯ",
                cost: "ಕೃಷಿ ವೆಚ್ಚ",
                profit: "ನಿರೀಕ್ಷಿತ ಲಾಭ / ನಷ್ಟ",
                question: "ರೈತರ ಪ್ರಶ್ನೆ",
                answer: "AI ಉತ್ತರ",
                disease: "ಬೆಳೆ ಆರೋಗ್ಯ ವರದಿ",
                other: "ಇತರ ಶಿಫಾರಸು ಮಾಡಿದ ಬೆಳೆಗಳು",
                missing: "ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ",
                note: "ಸೂಚನೆ: ಆದಾಯ, ವೆಚ್ಚ ಮತ್ತು ಲಾಭವು ಅಂದಾಜು ಮೌಲ್ಯಗಳಾಗಿವೆ.",
                healthNote: "ಸೂಚನೆ: ಇದು ಪ್ರಾಥಮಿಕ AI ವಿಶ್ಲೇಷಣೆಯಾಗಿದೆ."
            },
            hi: {
                date: "दिनांक",
                farm: "कृषि भूमि की जानकारी",
                soil: "मिट्टी का प्रकार",
                season: "मौसम",
                rainfall: "वर्षा",
                water: "पानी की उपलब्धता",
                land: "भूमि का क्षेत्रफल",
                district: "जिला",
                best: "सर्वश्रेष्ठ अनुशंसित फसल",
                score: "उपयुक्तता अंक",
                duration: "फसल की अवधि",
                finance: "आय और लाभ का अनुमान",
                income: "अनुमानित आय",
                cost: "खेती की लागत",
                profit: "अनुमानित लाभ / हानि",
                question: "किसान का प्रश्न",
                answer: "AI उत्तर",
                disease: "फसल स्वास्थ्य रिपोर्ट",
                other: "अन्य अनुशंसित फसलें",
                missing: "जानकारी उपलब्ध नहीं है",
                note: "नोट: आय, लागत और लाभ अनुमानित हैं।",
                healthNote: "नोट: यह प्रारंभिक AI आकलन है।"
            }
        };

        const translations = {
            red: ["Red soil", "ಕೆಂಪು ಮಣ್ಣು", "लाल मिट्टी"],
            black: ["Black soil", "ಕಪ್ಪು ಮಣ್ಣು", "काली मिट्टी"],
            clay: ["Clay soil", "ಜೇಡಿ ಮಣ್ಣು", "चिकनी मिट्टी"],
            sandy: ["Sandy soil", "ಮರಳು ಮಣ್ಣು", "रेतीली मिट्टी"],
            laterite: ["Laterite soil", "ಲ್ಯಾಟರೈಟ್ ಮಣ್ಣು", "लैटेराइट मिट्टी"],
            alluvial: ["Alluvial soil", "ಮೆಕ್ಕಲು ಮಣ್ಣು", "जलोढ़ मिट्टी"],
            kharif: ["Kharif", "ಮುಂಗಾರು", "खरीफ"],
            rabi: ["Rabi", "ಹಿಂಗಾರು", "रबी"],
            summer: ["Summer", "ಬೇಸಿಗೆ", "गर्मी"],
            low: ["Low", "ಕಡಿಮೆ", "कम"],
            medium: ["Medium", "ಮಧ್ಯಮ", "मध्यम"],
            high: ["High", "ಹೆಚ್ಚು", "अधिक"],
            acre: ["Acre", "ಎಕರೆ", "एकड़"],
            gunta: ["Gunta", "ಗುಂಟೆ", "गुंटा"],
            udupi: ["Udupi", "ಉಡುಪಿ", "उडुपी"]
        };

        const L = labels[lang] || labels.en;
        const index = lang === "kn" ? 1 : lang === "hi" ? 2 : 0;

        const translate = value => {
            if (value == null || value === "") return L.missing;
            return translations[String(value).toLowerCase()]?.[index] || String(value);
        };

        const money = value => {
            if (value == null || value === "" || !Number.isFinite(Number(value))) {
                return L.missing;
            }
            return "₹" + Number(value).toLocaleString("en-IN");
        };

        const input = record.input || {};
        const output = record.output || {};

        const lines = [
            L.date + ": " + new Date(record.date).toLocaleString("en-IN"),
            ""
        ];

        if (record.type === "recommendation") {
            const crop = output.bestCrop;

            lines.push(
                "🌱 " + L.farm,
                "━━━━━━━━━━━━━━━━━━━━",
                L.soil + ": " + translate(input.soil),
                L.season + ": " + translate(input.season),
                L.rainfall + ": " + (input.rainfall != null ? input.rainfall + " mm" : L.missing),
                L.water + ": " + translate(input.water),
                L.land + ": " + (input.landSize != null ? input.landSize + " " + translate(input.landUnit) : L.missing),
                L.district + ": " + translate(input.district),
                ""
            );

            if (crop) {
                lines.push(
                    "🌾 " + L.best,
                    "━━━━━━━━━━━━━━━━━━━━",
                    crop.names?.[lang] || crop.name || L.missing,
                    L.score + ": " + (crop.score != null ? crop.score + "%" : L.missing),
                    L.duration + ": " + (crop.durations?.[lang] || crop.duration || L.missing),
                    "",
                    "💰 " + L.finance,
                    "━━━━━━━━━━━━━━━━━━━━",
                    L.income + ": " + (crop.hasFinancialData === false ? L.missing : money(crop.income)),
                    L.cost + ": " + (crop.hasFinancialData === false ? L.missing : money(crop.cost)),
                    L.profit + ": " + (crop.hasFinancialData === false ? L.missing : money(crop.profit)),
                    "",
                    L.note
                );
            } else {
                lines.push(L.best + ": " + L.missing);
            }

            const others = (output.recommendations || [])
                .filter(c => c.id !== crop?.id);

            if (others.length) {
                lines.push("", L.other, "━━━━━━━━━━━━━━━━━━━━");

                others.forEach((c, i) => {
                    lines.push(
                        (i + 1) + ". " + (c.names?.[lang] || c.name || L.missing),
                        L.score + ": " + (c.score != null ? c.score + "%" : L.missing),
                        L.profit + ": " + (c.hasFinancialData === false ? L.missing : money(c.profit)),
                        ""
                    );
                });
            }

        } else if (record.type === "disease") {
            lines.push(
                "🍃 " + L.disease,
                "━━━━━━━━━━━━━━━━━━━━",
                output.answer || L.missing,
                "",
                L.healthNote
            );

        } else if (record.type === "chat") {
            lines.push(
                "💬 " + L.question,
                "━━━━━━━━━━━━━━━━━━━━",
                input.message || L.missing,
                "",
                "🤖 " + L.answer,
                "━━━━━━━━━━━━━━━━━━━━",
                output.answer || L.missing
            );
        } else {
            lines.push(output.answer || L.missing);
        }

        return lines.join("\n");
    }

    function printReport(record) {
        const win = window.open("", "_blank");
        if (!win) return alert("Please allow popups.");

        win.document.title = "SmartCrop Report";
        win.document.body.style.cssText =
            "font-family:Arial,sans-serif;padding:30px;color:#154e32";

        win.document.body.appendChild(
            element("h1", "SmartCrop")
        );

        win.document.body.appendChild(
            element("h2", t()[0])
        );

        const content = element("pre", reportText(record));
        content.style.cssText =
            "white-space:pre-wrap;overflow-wrap:anywhere;font:15px Arial;line-height:1.6";

        win.document.body.appendChild(content);
        win.focus();
        win.print();
    }

    async function openHistory() {
        document.getElementById("scHistoryOverlay")?.remove();

        const overlay = element("div", "", "sch-overlay");
        overlay.id = "scHistoryOverlay";

        const panel = element("div", "", "sch-panel");
        overlay.appendChild(panel);
        document.body.appendChild(overlay);

        const close = element("button", "×", "sch-close");
        close.onclick = () => overlay.remove();

        panel.appendChild(close);
        panel.appendChild(element("h2", t()[0]));

        const body = element("div");
        panel.appendChild(body);

        body.textContent = "Loading...";

        try {
            const response = await fetch("/api/history", {
                cache: "no-store"
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error("History failed");
            }

            if (!overlay.isConnected) return;

            const records = data.history || [];
            body.replaceChildren();

            const types = [
                ["recommendation", t()[1], "🌱"],
                ["disease", t()[2], "🍃"],
                ["chat", t()[3], "💬"]
            ];

            const stats = element("div", "", "sch-stats");
            body.appendChild(stats);

            types.forEach(([type, label, icon]) => {
                const card = element("div", "", "sch-stat");

                card.appendChild(element("div", icon));
                card.appendChild(element("h2", String(
                    records.filter(r => r.type === type).length
                )));
                card.appendChild(element("div", label));

                stats.appendChild(card);
            });

            if (!records.length) {
                body.appendChild(element("p", t()[4]));
                return;
            }

            records.forEach(record => {
                const card = element("div", "", "sch-record");
                const type = types.find(x => x[0] === record.type);

                card.appendChild(element("h3",
                    type ? type[2] + " " + type[1] : record.type
                ));

                card.appendChild(element("p",
                    new Date(record.date).toLocaleString()
                ));

                const details = element("pre", reportText(record));
                details.className = "sch-details";
                details.hidden = true;

                const buttons = element("div", "", "sch-buttons");

                const view = element("button", t()[5]);
                view.onclick = () => {
                    details.hidden = !details.hidden;
                };

                const pdf = element("button", t()[6]);
                pdf.onclick = () => printReport(record);

                const remove = element("button", t()[7]);
                remove.className = "sch-delete";

                remove.onclick = async () => {
                    if (!confirm(t()[9])) return;

                    try {
                        const response = await fetch(
                            "/api/history/" + encodeURIComponent(record.id),
                            { method: "DELETE" }
                        );

                        const result = await response.json();

                        if (!response.ok || !result.success) {
                            throw new Error("Delete failed");
                        }

                        openHistory();
                    } catch {
                        alert(t()[10]);
                    }
                };

                buttons.append(view, pdf, remove);
                card.append(buttons, details);
                body.appendChild(card);
            });

        } catch {
            body.textContent = t()[10];
        }
    }

    function addHistoryButton() {
        const logout = document.getElementById("scAccountLogout");

        if (!logout || document.getElementById("scHistoryBtn")) return;

        const button = element("button", "📋 " + t()[0]);
        button.id = "scHistoryBtn";
        button.type = "button";
        button.className = "sch-menu-button";

        logout.before(button);

        button.onclick = () => {
            document.getElementById("scCloseAccount")?.click();
            openHistory();
        };
    }

    const observer = new MutationObserver(addHistoryButton);

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    document.addEventListener("change", event => {
        if (event.target.id === "language") {
            const button = document.getElementById("scHistoryBtn");
            if (button) button.textContent = "📋 " + t()[0];
        }
    });

    addHistoryButton();
})();