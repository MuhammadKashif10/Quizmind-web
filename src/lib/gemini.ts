import axios from "axios";

export async function callGemini(payload: unknown) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY in environment variables.");
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
  const response = await axios.post(url, payload, {
    headers: {
      "Content-Type": "application/json",
    },
  });

  return response.data;
}

function extractGeminiText(response: unknown): string {
  const candidates = (response as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> })
    ?.candidates;
  const text = candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join(" ").trim();
  return text ?? "";
}

export async function summarizeContent(text: string): Promise<string> {
  const normalizedText = text.trim();
  if (!normalizedText) {
    throw new Error("Content is empty. Cannot summarize.");
  }

  const payload = {
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Summarize the following study content into a concise, clear summary suitable for quiz generation. Keep key concepts, definitions, and facts.\n\n${normalizedText}`,
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 700,
    },
  };

  const response = await callGemini(payload);
  const summary = extractGeminiText(response);

  if (!summary) {
    throw new Error("Gemini returned an empty summary.");
  }

  return summary;
}
