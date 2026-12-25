const { geminiChat } = require("./geminiAI");

function validTranslation(text, language) {
    if (!text || !text.trim()) return false;

    const unwanted =
        /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

    if (unwanted.test(text)) return false;

    const expected = language === "kn"
        ? /\p{Script=Kannada}/u
        : /\p{Script=Devanagari}/u;

    const letters = text.match(/\p{L}/gu) || [];

    if (!letters.length) return false;

    const nativeLetters =
        letters.filter(letter => expected.test(letter));

    return nativeLetters.length / letters.length >= 0.5;
}

async function translateText(text, language) {
    if (!["kn", "hi"].includes(language)) {
        return text;
    }

    const targetLanguage =
        language === "kn" ? "Kannada" : "Hindi";

    const signal = AbortSignal.timeout(60000);

    for (let attempt = 1; attempt <= 2; attempt++) {

        const response = await geminiChat("", {
            body: JSON.stringify({
                messages: [
                    {
                        role: "system",
                        content: `
You are a professional agricultural translator.

Translate the supplied information into ${targetLanguage}.

Use natural, grammatically correct language.
Use simple words that farmers understand.
Use the correct native script.
Never include Chinese, Japanese or Korean characters.
Preserve scientific names in English when necessary.
Preserve disease names and agricultural terminology.
Preserve numbers, units and currency values.
Preserve numbered points, headings and paragraphs.
Preserve uncertainty and safety warnings.
Do not invent, add or remove information.
Check spelling and grammar before answering.
Return only the translated text.

Attempt: ${attempt}
`
                    },
                    {
                        role: "user",
                        content: text
                    }
                ],
                options: {
                    temperature: 0
                }
            }),
            signal
        });

        const data = await response.json();
        const translation = data.message?.content?.trim();

        if (validTranslation(translation, language)) {
            console.log(
                "Verified translation successful:",
                targetLanguage
            );

            return translation;
        }

        console.log(
            "Translation quality check failed:",
            targetLanguage,
            "Attempt:",
            attempt
        );
    }

    throw new Error("Translation quality validation failed");
}

function stopTranslationService() {
    // No local Python worker required.
}

module.exports = {
    translateText,
    validTranslation,
    stopTranslationService
};
