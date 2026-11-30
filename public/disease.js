document.addEventListener("DOMContentLoaded", () => {

    const page = document.createElement("section");
    page.className = "sc-disease-page";
    page.hidden = true;
    page.id = "scDiseasePage";

    page.innerHTML = `
        <div class="sc-disease-header">
            <h2>🌿 AI Crop Disease Detection</h2>
            <p>Identify possible crop diseases using AI</p>
        </div>

        <div class="sc-disease-upload">
            <div class="sc-disease-upload-icon">🌱</div>
            <h3>Upload Crop Photo</h3>
            <p>Choose a clear photo of the affected crop.</p>

            <img id="scDiseasePreview"
                 class="sc-disease-preview"
                 alt="Crop photo" hidden>
        </div>

        <input type="file" id="scDiseaseFile"
               accept="image/jpeg,image/png,image/webp" hidden>

        <input type="file" id="scDiseaseCamera"
               accept="image/*" capture="environment" hidden>

        <div class="sc-disease-buttons">
            <button type="button" class="sc-disease-btn"
                    id="scOpenCamera">
                📷 Open Camera
            </button>

            <button type="button" class="sc-disease-btn"
                    id="scUploadPhoto">
                🖼️ Upload Photo
            </button>
        </div>

        <label for="scDiseaseLanguage">
            Select Language
        </label>

        <select id="scDiseaseLanguage"
                class="sc-disease-btn"
                style="width:100%; margin:10px 0 20px;">
            <option value="en">English</option>
            <option value="kn">ಕನ್ನಡ</option>
            <option value="hi">हिंदी</option>
        </select>

        <button type="button" id="scAnalyzeDisease"
                class="sc-disease-analyze" disabled>
            🔍 Analyze Crop Disease
        </button>

        <div id="scDiseaseStatus"
             class="sc-disease-status"
             role="status"></div>

        <div id="scDiseaseResult"
             class="sc-disease-result" hidden></div>

        <div class="sc-disease-note">
            ⚠️ AI results are preliminary assessments.
            Consult an agricultural expert for confirmation.
        </div>
    `;

   document.getElementById("appSection").appendChild(page);

    const fileInput = document.getElementById("scDiseaseFile");
    const cameraInput = document.getElementById("scDiseaseCamera");
    const preview = document.getElementById("scDiseasePreview");
    const analyze = document.getElementById("scAnalyzeDisease");
    const status = document.getElementById("scDiseaseStatus");
    const result = document.getElementById("scDiseaseResult");
    const language = document.getElementById("scDiseaseLanguage");
    const cameraButton = document.getElementById("scOpenCamera");
    const uploadButton = document.getElementById("scUploadPhoto");

    let selectedImage = "";
    let busy = false;

const translations = {
    en: {
        title: "🌿 AI Crop Disease Detection",
        subtitle: "Identify possible crop diseases using AI",
        uploadTitle: "Upload Crop Photo",
        uploadText: "Choose a clear photo of the affected crop.",
        camera: "📷 Open Camera",
        upload: "🖼️ Upload Photo",
        selectLanguage: "Select Language",
        analyze: "🔍 Analyze Crop Disease",
        note: "⚠️ AI results are preliminary assessments. Consult an agricultural expert for confirmation.",
        invalid: "Please select a valid image.",
        size: "Please select an image below 20 MB.",
        preparing: "Preparing image...",
        ready: "✅ Photo ready for analysis.",
        readError: "Unable to read this photo.",
        analyzing: "🤖 AI is analyzing your crop. Please wait...",
        completed: "✅ AI analysis completed!",
        failed: "⚠️ Analysis failed. Please try again."
    },

    kn: {
        title: "🌿 AI ಬೆಳೆ ರೋಗ ಪತ್ತೆ",
        subtitle: "ಕೃತಕ ಬುದ್ಧಿಮತ್ತೆಯ ಮೂಲಕ ಬೆಳೆ ರೋಗಗಳನ್ನು ಗುರುತಿಸಿ",
        uploadTitle: "ಬೆಳೆಯ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ",
        uploadText: "ರೋಗ ಬಾಧಿತ ಬೆಳೆಯ ಸ್ಪಷ್ಟವಾದ ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ.",
        camera: "📷 ಕ್ಯಾಮೆರಾ ತೆರೆಯಿರಿ",
        upload: "🖼️ ಫೋಟೋ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ",
        selectLanguage: "ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ",
        analyze: "🔍 ಬೆಳೆ ರೋಗವನ್ನು ವಿಶ್ಲೇಷಿಸಿ",
        note: "⚠️ AI ಫಲಿತಾಂಶವು ಪ್ರಾಥಮಿಕ ಅಂದಾಜು ಮಾತ್ರ. ಖಚಿತ ಮಾಹಿತಿಗಾಗಿ ಕೃಷಿ ತಜ್ಞರನ್ನು ಸಂಪರ್ಕಿಸಿ.",
        invalid: "ದಯವಿಟ್ಟು ಸರಿಯಾದ ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ.",
        size: "ದಯವಿಟ್ಟು 20 MB ಗಿಂತ ಕಡಿಮೆ ಗಾತ್ರದ ಫೋಟೋ ಆಯ್ಕೆಮಾಡಿ.",
        preparing: "ಫೋಟೋ ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ...",
        ready: "✅ ಫೋಟೋ ವಿಶ್ಲೇಷಣೆಗೆ ಸಿದ್ಧವಾಗಿದೆ.",
        readError: "ಈ ಫೋಟೋವನ್ನು ಓದಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.",
        analyzing: "🤖 AI ನಿಮ್ಮ ಬೆಳೆಯನ್ನು ವಿಶ್ಲೇಷಿಸುತ್ತಿದೆ. ದಯವಿಟ್ಟು ಕಾಯಿರಿ...",
        completed: "✅ AI ವಿಶ್ಲೇಷಣೆ ಪೂರ್ಣಗೊಂಡಿದೆ!",
        failed: "⚠️ ವಿಶ್ಲೇಷಣೆ ವಿಫಲವಾಗಿದೆ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ."
    },

    hi: {
        title: "🌿 AI फसल रोग पहचान",
        subtitle: "AI की सहायता से संभावित फसल रोगों की पहचान करें",
        uploadTitle: "फसल की फोटो अपलोड करें",
        uploadText: "प्रभावित फसल की स्पष्ट फोटो चुनें।",
        camera: "📷 कैमरा खोलें",
        upload: "🖼️ फोटो अपलोड करें",
        selectLanguage: "भाषा चुनें",
        analyze: "🔍 फसल रोग का विश्लेषण करें",
        note: "⚠️ AI परिणाम केवल प्रारंभिक आकलन हैं। पुष्टि के लिए कृषि विशेषज्ञ से संपर्क करें।",
        invalid: "कृपया सही फोटो चुनें।",
        size: "कृपया 20 MB से छोटी फोटो चुनें।",
        preparing: "फोटो तैयार की जा रही है...",
        ready: "✅ फोटो विश्लेषण के लिए तैयार है।",
        readError: "इस फोटो को पढ़ने में समस्या हुई।",
        analyzing: "🤖 AI आपकी फसल का विश्लेषण कर रहा है। कृपया प्रतीक्षा करें...",
        completed: "✅ AI विश्लेषण पूरा हुआ!",
        failed: "⚠️ विश्लेषण विफल रहा। पुनः प्रयास करें।"
    }
};

function t(key) {
    return (translations[language.value] || translations.en)[key];
}

function updateDiseaseLanguage() {
    page.querySelector(".sc-disease-header h2").textContent = t("title");
    page.querySelector(".sc-disease-header p").textContent = t("subtitle");
    page.querySelector(".sc-disease-upload h3").textContent = t("uploadTitle");
    page.querySelector(".sc-disease-upload p").textContent = t("uploadText");
    page.querySelector('label[for="scDiseaseLanguage"]').textContent = t("selectLanguage");
    page.querySelector(".sc-disease-note").textContent = t("note");

    cameraButton.textContent = t("camera");
    uploadButton.textContent = t("upload");
    analyze.textContent = t("analyze");
    preview.alt = t("uploadTitle");
}

language.addEventListener("change", () => {
    updateDiseaseLanguage();
    result.hidden = true;
    status.textContent = selectedImage ? t("ready") : "";
});

updateDiseaseLanguage();
function syncDiseaseLanguage() {
    const mainLanguage = document.documentElement.lang;

    if (busy) return;

    if (["en", "kn", "hi"].includes(mainLanguage)) {
        if (language.value !== mainLanguage) {
            language.value = mainLanguage;
            updateDiseaseLanguage();
            result.hidden = true;
            status.textContent = selectedImage ? t("ready") : "";
        }
    }
}

const languageObserver = new MutationObserver(syncDiseaseLanguage);

languageObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["lang"]
});

syncDiseaseLanguage();

    uploadButton.onclick = () => fileInput.click();
    cameraButton.onclick = () => cameraInput.click();

    async function loadImage(file) {

        if (!file || busy) return;

        selectedImage = "";
        analyze.disabled = true;
        preview.hidden = true;
        result.hidden = true;

        if (!file.type.startsWith("image/")) {
            status.textContent = "Please select a valid image.";
            return;
        }

        if (file.size > 20 * 1024 * 1024) {
            status.textContent = "Please select an image below 20 MB.";
            return;
        }

        status.textContent = "Preparing image...";

        const url = URL.createObjectURL(file);

        try {
            const img = new Image();
            img.src = url;
            await img.decode();

            const canvas = document.createElement("canvas");

            const scale = Math.min(
                1,
                1024 / Math.max(img.width, img.height)
            );

            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));

            const ctx = canvas.getContext("2d");

            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.drawImage(
                img, 0, 0,
                canvas.width, canvas.height
            );

            selectedImage = canvas.toDataURL("image/jpeg", 0.85);

            preview.src = selectedImage;
            preview.hidden = false;

            analyze.disabled = false;

            status.textContent = "✅ Photo ready for analysis.";

        } catch (error) {
            status.textContent = "Unable to read this photo.";
        } finally {
            URL.revokeObjectURL(url);
        }
    }

    fileInput.onchange = () => loadImage(fileInput.files[0]);

    cameraInput.onchange = () => loadImage(cameraInput.files[0]);

    analyze.onclick = async () => {

        if (!selectedImage || busy) return;

        busy = true;
        analyze.disabled = true;
        cameraButton.disabled = true;
        uploadButton.disabled = true;
        language.disabled = true;
        result.hidden = true;

        status.textContent = t("analyzing");

        try {

            const response = await fetch("/api/disease-detection", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(200000),
                body: JSON.stringify({
                    image: selectedImage,
                    language: language.value
                })
            });

            let data;

if (!(response.headers.get("content-type") || "").includes("application/json")) {
    throw new Error("Server connection failed. Please try again.");
}

data = await response.json();

if (response.ok && data.jobId) {
    const jobId = data.jobId;
    const deadline = Date.now() + 540000;

    while (true) {
        if (Date.now() > deadline) {
            throw new Error("Analysis is taking too long. Please try again.");
        }

        await new Promise(resolve => setTimeout(resolve, 3000));

        const poll = await fetch(
            "/api/disease-result/" + encodeURIComponent(jobId),
            {
                cache: "no-store",
                signal: AbortSignal.timeout(15000)
            }
        );

        if (!(poll.headers.get("content-type") || "").includes("application/json")) {
            throw new Error("Server connection interrupted. Please try again.");
        }

        const update = await poll.json();

        if (!poll.ok || !update.success) {
            throw new Error(update.answer || "Analysis failed.");
        }

        if (update.status === "completed") {
            data = update.result;
            break;
        }
    }
}

            if (!response.ok || !data.success) {
                throw new Error(data.answer || "Analysis failed.");
            }

const answer = data.answer
    .replace(/\*/g, "")
    .replace(/^#+\s*/gm, "")
    .trim();

const reportLabels = {
    en: {
        title: "🌿 AI Crop Health Report",
        listen: "🔊 Listen to Report",
        details: "Analysis Result",
        unavailable: "Voice is not available on this device."
    },
    kn: {
        title: "🌿 ಬೆಳೆ ಆರೋಗ್ಯ ವರದಿ",
        listen: "🔊 ವರದಿಯನ್ನು ಆಲಿಸಿ",
        details: "ವಿಶ್ಲೇಷಣೆಯ ಫಲಿತಾಂಶ",
        unavailable: "ಈ ಸಾಧನದಲ್ಲಿ ಧ್ವನಿ ಲಭ್ಯವಿಲ್ಲ."
    },
    hi: {
        title: "🌿 फसल स्वास्थ्य रिपोर्ट",
        listen: "🔊 रिपोर्ट सुनें",
        details: "विश्लेषण का परिणाम",
        unavailable: "इस उपकरण पर आवाज उपलब्ध नहीं है।"
    }
};

const lang = language.value;
const labels = reportLabels[lang] || reportLabels.en;

result.replaceChildren();

const title = document.createElement("div");
title.className = "sc-disease-report-title";
title.textContent = labels.title;
result.appendChild(title);

const grid = document.createElement("div");
grid.className = "sc-disease-report-grid";

const sections = answer.split(/(?:^|\n)\s*\d+[.)]\s*/);

const icons = ["🌱", "🩺", "🔍", "🦠", "🌧️", "🛡️", "👨‍🌾"];

let sectionIndex = 0;

sections.forEach(section => {
    section = section.trim();

    if (!section) return;

    const card = document.createElement("div");
    card.className = "sc-disease-report-card";

    const heading = document.createElement("h3");
    const paragraph = document.createElement("p");

    const colon = section.search(/[:：]/);

    if (colon > 0 && colon < 100) {
        heading.textContent =
            (icons[sectionIndex] || "📋") + " " +
            section.slice(0, colon).trim();

        paragraph.textContent =
            section.slice(colon + 1).trim();

        sectionIndex++;
    } else {
        heading.textContent = "📋 " + labels.details;
        paragraph.textContent = section;
    }

    card.appendChild(heading);
    card.appendChild(paragraph);
    grid.appendChild(card);
});

result.appendChild(grid);

const voiceButton = document.createElement("button");
voiceButton.type = "button";
voiceButton.className = "sc-disease-voice-btn";
voiceButton.textContent = labels.listen;


voiceButton.onclick = async () => {

    if (lang === "kn") {

        voiceButton.disabled = true;
        voiceButton.textContent = "🔊 ಧ್ವನಿ ಸಿದ್ಧವಾಗುತ್ತಿದೆ...";

        let audioUrl;

        try {

            const response = await fetch("/api/kannada-voice", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    text: answer
                })
            });

            if (!response.ok) {
                throw new Error(await response.text());
            }

            const audioBlob = await response.blob();

            audioUrl = URL.createObjectURL(audioBlob);

            const audio = new Audio(audioUrl);

            audio.onended = () => {
                URL.revokeObjectURL(audioUrl);
                voiceButton.disabled = false;
                voiceButton.textContent = labels.listen;
            };

            audio.onerror = () => {
                URL.revokeObjectURL(audioUrl);
                voiceButton.disabled = false;
                voiceButton.textContent = labels.listen;
                alert("ಧ್ವನಿ ಪ್ಲೇ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.");
            };

            await audio.play();

            voiceButton.textContent = "🔊 ವರದಿ ಓದುತ್ತಿದೆ...";

        } catch (error) {

            console.error("Kannada voice error:", error);

            if (audioUrl) URL.revokeObjectURL(audioUrl);

            alert("ಧ್ವನಿ ಸಿದ್ಧಪಡಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.");

            voiceButton.disabled = false;
            voiceButton.textContent = labels.listen;
        }

        return;
    }

    if (!("speechSynthesis" in window)) {
        alert(labels.unavailable);
        return;
    }

    const voiceLanguages = {
        en: "en-IN",
        kn: "kn-IN",
        hi: "hi-IN"
    };

    const voiceLang = voiceLanguages[lang] || "en-IN";

    const voices = speechSynthesis.getVoices();

    const matchingVoice = voices.find(v =>
        v.lang.toLowerCase().startsWith(lang)
    );

    if (!matchingVoice) {
        alert(labels.unavailable);
        return;
    }

    speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(answer);

    speech.lang = voiceLang;
    speech.voice = matchingVoice;
    speech.rate = 0.85;
    speech.pitch = 1;

    speechSynthesis.speak(speech);
};

result.appendChild(voiceButton);


            result.hidden = false;

           status.textContent = t("completed");

        } catch (error) {

            status.textContent = "⚠️ " + error.message;

        } finally {

            busy = false;
            analyze.disabled = !selectedImage;
            cameraButton.disabled = false;
            uploadButton.disabled = false;
            language.disabled = false;

        }
    };

});