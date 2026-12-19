
/* SMARTCROP 2.0 - VOICE LIVE ASSISTANT */

document.addEventListener("DOMContentLoaded", () => {

    const panel = document.querySelector(".assistant-panel");

    if (!panel) return;

    const mic = document.getElementById("micBtn");
    const status = document.getElementById("voiceStatus");
    const transcript = document.getElementById("voiceTranscript");
    const answer = document.getElementById("voiceAnswer");
    const speak = document.getElementById("speakAnswerBtn");

    if (!mic || !status || !transcript || !answer || !speak) return;

    panel.classList.add("sc-ai-live");

    const heading = panel.querySelector("h2");

    const orb = document.createElement("div");
    orb.className = "sc-ai-orb";

    heading.after(orb);

    const controls = document.createElement("div");
    controls.className = "sc-ai-controls";

    const camera = document.createElement("button");
    camera.type = "button";
    camera.textContent = "📷";
    camera.title = "Open camera";

    const end = document.createElement("button");
    end.type = "button";
    end.className = "sc-end";
    end.textContent = "⏹";
    end.title = "Stop voice and camera";

    mic.classList.add("sc-mic");

    mic.before(controls);
    controls.append(camera, mic, end);

    const video = document.createElement("video");

    video.className = "sc-ai-camera";
    video.autoplay = true;
    video.playsInline = true;
    video.muted = true;
    video.hidden = true;

    controls.after(video);

    const notice = document.createElement("p");
    notice.textContent =
        "Camera preview only. Rule-based farming assistant.";
    video.after(notice);

    transcript.classList.add("sc-ai-transcript");
    answer.classList.add("sc-ai-answer");
    status.classList.add("sc-ai-status");

    let stream = null;
    let active = false;
    let cameraVersion = 0;

    function stopCamera() {
        cameraVersion++;

        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            stream = null;
        }

        video.srcObject = null;
        video.hidden = true;
    }

    camera.addEventListener("click", async () => {

        if (stream) {
            stopCamera();
            return;
        }

        const version = ++cameraVersion;

        try {

            const newStream =
                await navigator.mediaDevices.getUserMedia({
                    video: {
                        facingMode: { ideal: "environment" }
                    },
                    audio: false
                });

            if (version !== cameraVersion) {
                newStream.getTracks().forEach(t => t.stop());
                return;
            }

            stream = newStream;
            video.srcObject = stream;
            video.hidden = false;

        } catch (error) {
            status.textContent =
                "Camera unavailable. Check permissions.";
        }

    });

    mic.addEventListener("click", () => {
        active = true;
        orb.classList.add("listening");
    });

    new MutationObserver(() => {

        orb.classList.toggle(
            "listening",
            active && mic.disabled
        );

    }).observe(mic, {
        attributes: true,
        attributeFilter: ["disabled"]
    });

    new MutationObserver(() => {

        if (!active || !answer.textContent.trim()) return;

        active = false;
        orb.classList.remove("listening");

        speak.click();

    }).observe(answer, {
        childList: true,
        subtree: true,
        characterData: true
    });

    function stopAssistant() {

        active = false;

        orb.classList.remove("listening");

        window.dispatchEvent(new Event("smartcrop-stop-answer"));
        window.speechSynthesis?.cancel();

        if (typeof recognition !== "undefined") {
            try {
                recognition?.abort();
            } catch (error) {}
        }

        stopCamera();

    }

    end.addEventListener("click", stopAssistant);

    // Stopping an answer must also prevent autoplay of a late AI response.
    document.getElementById("stopAnswerVoiceBtn")?.addEventListener("click", () => {
        active = false;
        orb.classList.remove("listening");
    });

/* CONTINUOUS KANNADA VOICE CONVERSATION */


    const app = document.getElementById("appSection");

    const observer = new MutationObserver(() => {

        if (panel.hidden || panel.getClientRects().length === 0) {
            stopAssistant();
        }

    });

    observer.observe(panel, {
        attributes: true,
        attributeFilter: ["hidden", "style", "class"]
    });

    if (app) {
        observer.observe(app, {
            attributes: true,
            attributeFilter: ["hidden", "style", "class"]
        });
    }

    window.addEventListener("pagehide", stopAssistant);

});
