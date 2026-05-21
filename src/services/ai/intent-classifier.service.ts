"use server";

import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

/**
 * Layer 2 — AI Intent Classifier
 *
 * Uses Gemini Flash to understand natural language intent.
 * Only checks relevance — not security (that's Layer 1's job).
 *
 * Returns true if the message is relevant to TEMANI's purpose.
 * This is cheap: prompt is tiny + model is fast/cheap.
 */

const INTENT_CLASSIFIER_PROMPT = `You are an intent classifier for TEMANI, an AI scam detection assistant for elderly users in Indonesia.

Your job is to determine whether the user's message is related to any of:
- scam detection
- phishing
- suspicious messages (SMS, WhatsApp, email)
- suspicious links or URLs
- digital safety
- suspicious apps or downloads
- online fraud
- banking scams (fake transfers, fake bank notices)
- OTP scams
- social engineering
- suspicious phone calls or messages
- general greetings or small talk (allow these — user may be warming up)

If the message is related to any of the above, or is a greeting/small talk, answer ONLY:
YES

If the message is completely unrelated (e.g. cooking recipes, sports scores, academic tasks, poems, coding tasks), answer ONLY:
NO

Do not explain. Output ONLY YES or NO.`;

export async function classifyIntent(userMessage: string): Promise<boolean> {
  // Skip classifier for very short messages (greetings, etc.) — always allow
  const wordCount = userMessage.trim().split(/\s+/).length;
  if (wordCount <= 3) return true;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash", // Using 2.5-flash because 2.0-flash-lite has a quota limit of 0 on the free tier
      contents: `${INTENT_CLASSIFIER_PROMPT}\n\nUser message: "${userMessage}"`,
      config: {
        temperature: 0,       // Deterministic output
        maxOutputTokens: 5,   // We only need YES or NO
      },
    });

    const answer = response.text?.trim().toUpperCase();
    return answer === "YES";
  } catch (error) {
    console.error("[IntentClassifier] Error:", error);
    // Fail open: if classifier fails, let the main AI handle it
    return true;
  }
}
