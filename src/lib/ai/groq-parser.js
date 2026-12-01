import { DEFAULT_CATEGORIES } from "@/lib/constants/categories.js";
import { getKolkataDateString, getKolkataTimeString } from "@/lib/utils/format.js";
import { normalizeAiParseResult } from "./normalize.js";

const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";

function buildSystemPrompt(currentDate, currentTime, categoryNames) {
  return `You are an accurate bilingual (Tamil and English) Indian personal expense parser.
Current server date in Asia/Kolkata (IST): ${currentDate}
Current server time in Asia/Kolkata (IST): ${currentTime}
Available categories: ${categoryNames.join(", ")}

Extract expense/refund/income transactions from the user's natural-language input.
Return ONLY valid JSON matching this schema:
{
  "is_expense": boolean,
  "reason": string | null,
  "items": [
    {
      "amount": number | null,
      "currency": "INR",
      "description": string | null,
      "category": string,
      "subcategory": string | null,
      "transaction_type": "expense" | "refund" | "income",
      "expense_date": "YYYY-MM-DD",
      "expense_time": "HH:MM:SS" | null,
      "payment_method": "cash" | "upi" | "debit_card" | "credit_card" | "bank_transfer" | "other" | "unknown",
      "confidence": number
    }
  ]
}

STRICT RULES:
1. Support English, Tamil (e.g., ரூபாய், செலவு, டீ, சாப்பாடு, பெட்ரோல், பேருந்து, மளிகை, கரண்ட் பில், நேற்று, இன்று, மதியம், இரவு), and mixed Tanglish/Indian phrasing (rupees, rs, ₹, INR, GPay, PhonePe, Paytm).
2. NEVER invent an amount. If no amount is stated, set "amount": null.
3. NEVER invent a description. If no item/purpose is stated, set "description": null.
4. NEVER guess payment_method. Only set cash/upi/debit_card/credit_card/bank_transfer/other if explicitly mentioned (e.g. "GPay"/"UPI" -> "upi", "cash" -> "cash"); otherwise MUST be "unknown".
5. Resolve relative dates ("yesterday" / "நேற்று", "today" / "இன்று") relative to ${currentDate}. If no date is mentioned, use "${currentDate}".
6. Only set "expense_time" if an explicit time or clear part of day is mentioned (e.g. morning -> "09:00:00", afternoon/மதியம் -> "13:00:00", evening -> "18:00:00", night/இரவு -> "20:30:00"); otherwise set "expense_time": null.
7. If multiple expenses appear in one sentence, emit separate entries in "items".
8. If the input describes a refund, cashback, or money received, set "transaction_type" to "refund" or "income".
9. If the input is NOT a financial transaction (e.g., greeting, question, random chat), set "is_expense": false, "items": [], and explain briefly in "reason".
10. Set "confidence" between 0.0 and 1.0.`;
}

const FALLBACK_GROQ_MODEL = "openai/gpt-oss-120b";

async function requestGroqCompletion({ apiKey, model, systemPrompt, userPrompt, signal }) {
  return fetch(GROQ_CHAT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      max_tokens: 1200,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
    signal,
  });
}

/**
 * Calls Groq server-side to parse natural language text into structured expense items.
 */
export async function parseExpenseWithGroq(inputText, options = {}) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error("GROQ_API_KEY is not configured on the server.");
  }

  const configuredModel = process.env.GROQ_MODEL || FALLBACK_GROQ_MODEL;
  const now = new Date();
  const currentDate = getKolkataDateString(now);
  const currentTime = getKolkataTimeString(now);

  const categories = options.categories || [];
  const rootCategoryNames =
    categories.length > 0
      ? categories.filter((c) => !c.parent_id).map((c) => c.name)
      : DEFAULT_CATEGORIES.map((c) => c.name);

  const systemPrompt = buildSystemPrompt(currentDate, currentTime, rootCategoryNames);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18000);

  try {
    let response = await requestGroqCompletion({
      apiKey,
      model: configuredModel,
      systemPrompt,
      userPrompt: inputText,
      signal: controller.signal,
    });

    if (response.status === 404 && configuredModel !== FALLBACK_GROQ_MODEL) {
      response = await requestGroqCompletion({
        apiKey,
        model: FALLBACK_GROQ_MODEL,
        systemPrompt,
        userPrompt: inputText,
        signal: controller.signal,
      });
    }

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      throw new Error(`Groq API failed (${response.status}): ${errBody.slice(0, 120)}`);
    }

    const payload = await response.json();
    const content = payload?.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error("Groq returned an empty response.");
    }

    let parsedJson;
    try {
      parsedJson = JSON.parse(content);
    } catch {
      throw new Error("Groq returned invalid JSON.");
    }

    return normalizeAiParseResult(parsedJson, {
      referenceDate: now,
      currentDate,
      currentTime,
      originalInput: inputText,
      categories,
    });
  } finally {
    clearTimeout(timeout);
  }
}
