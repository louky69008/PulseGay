const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

async function getGeminiKeys(): Promise<string[]> {
  let raw: string | null = null;
  try {
    const { env } = await import("../../runtime/environment");
    if ((env as Record<string, unknown>)?.GEMINI_API_KEY) {
      raw = String((env as Record<string, unknown>).GEMINI_API_KEY);
    }
  } catch {
    // Not in worker context
  }
  if (!raw) raw = process.env.GEMINI_API_KEY ?? null;
  if (!raw) return [];
  return raw.split(",").map((k) => k.trim()).filter(Boolean);
}

export async function callGemini(prompt: string): Promise<string | null> {
  const keys = await getGeminiKeys();
  if (keys.length === 0) return null;

  for (const key of keys) {
    try {
      const response = await fetch(`${GEMINI_API_URL}?key=${key}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 200 },
        }),
      });
      if (!response.ok) continue;
      const data = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) return text;
    } catch {
      continue;
    }
  }
  return null;
}

export async function generateChillDescription(title: string, city: string, ambiance: string): Promise<string | null> {
  const prompt = `Tu es un rédacteur pour PulseGay, un site de rencontres gay/bi pour organiser des chills (sorties en groupe). Rédige une description attractive et chaleureuse pour un chill avec ces informations :
- Titre : ${title}
- Ville : ${city}
- Ambiance : ${ambiance}

La description doit faire 2-3 phrases, être en français, et donner envie de participer. Ne mentionne pas d'adresse exacte.`;
  return callGemini(prompt);
}

export async function suggestProfileTags(bio: string, city: string): Promise<string[] | null> {
  const prompt = `Analyse cette bio d'utilisateur PulseGay et suggère 3 à 5 tags descriptifs (en minuscules, sans espaces, séparés par des virgules). Tags possibles : sportif, culturel, fêtard, gastronome, voyageur, cinéphile, musicien, lecteur, aventurier, calme, sociable, créatif, romantique, geek, nature.

Bio : ${bio}
Ville : ${city}

Réponds uniquement avec les tags séparés par des virgules, sans explication.`;
  const result = await callGemini(prompt);
  if (!result) return null;
  return result.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean).slice(0, 5);
}

export async function improveMessage(message: string, context: string): Promise<string | null> {
  const prompt = `Améliore ce message pour qu'il soit plus clair, chaleureux et professionnel, sans changer son objectif. Contexte : ${context}.

Message original : ${message}

Réponds uniquement avec le message amélioré, sans explication.`;
  return callGemini(prompt);
}

export async function isAvailable(): Promise<boolean> {
  const keys = await getGeminiKeys();
  return keys.length > 0;
}
path: "/Volumes/AI_SSD/Projects/site PulseGay/PulseGay/lib/ai.ts"