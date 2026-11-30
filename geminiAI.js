require("dotenv").config();

async function geminiChat(url, options) {
  const body = JSON.parse(options.body);

  const system = body.messages
    .filter(m => m.role === "system")
    .map(m => m.content)
    .join("\n");

  const contents = body.messages
    .filter(m => m.role !== "system")
    .map(m => {
      const parts = [{ text: m.content }];

      for (const img of m.images || []) {
        const buffer = Buffer.from(img, "base64");

        let mimeType = "image/jpeg";

        if (buffer[0] === 137 && buffer[1] === 80) {
          mimeType = "image/png";
        } else if (
          buffer.toString("ascii", 8, 12) === "WEBP"
        ) {
          mimeType = "image/webp";
        }

        parts.push({
          inlineData: {
            mimeType,
            data: img
          }
        });
      }

      return {
        role: m.role === "assistant" ? "model" : "user",
        parts
      };
    });

  const payload = {
    contents,
    generationConfig: {
      temperature: body.options?.temperature ?? 0.1,
      maxOutputTokens: 2048
    }
  };

  if (system) {
    payload.systemInstruction = {
      parts: [{ text: system }]
    };
  }

  if (body.format === "json") {
    payload.generationConfig.responseMimeType =
      "application/json";
  }

  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY
      },
      body: JSON.stringify(payload),
      signal: options.signal
    }
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error?.message || "Gemini request failed"
    );
  }

  const text = data.candidates?.[0]?.content?.parts
    ?.filter(p => !p.thought)
    .map(p => p.text || "")
    .join("")
    .trim();

  if (!text) {
    throw new Error("Empty Gemini response");
  }

  return {
    ok: true,
    status: 200,
    json: async () => ({
      message: {
        content: text
      }
    })
  };
}

module.exports = { geminiChat };