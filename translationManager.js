const { geminiChat } = require("./geminiAI");

async function translateText(text, language) {

    if (!["kn", "hi"].includes(language)) {
        return text;
    }

    const targetLanguage =
        language === "kn" ? "Kannada" : "Hindi";

    const response = await geminiChat("", {
        body: JSON.stringify({
            messages: [
                {
                    role: "system",
                    content: `
Translate agricultural information into ${targetLanguage}.

Use simple language that farmers understand.
Use the correct native script.
Preserve the original meaning.
Preserve numbers, units and currency values.
Preserve numbered points and paragraphs.
Do not add or remove information.
Return only the translated text.
`
                },
                {
                    role: "user",
                    content: text
                }
            ],
            options: {
                temperature: 0.1
            }
        }),
        signal: AbortSignal.timeout(60000)
    });

    const data = await response.json();

    const translation = data.message?.content?.trim();

    if (!translation) {
        throw new Error("Cloud translation failed");
    }

    console.log("Cloud translation successful:", targetLanguage);

    return translation;
}

function stopTranslationService() {
    // No local Python worker required.
}

module.exports = {
    translateText,
    stopTranslationService
};