export interface AnalyzeResult {
  text: string;
  error?: string;
  blockedBy?: "security" | "intent";
}

export type ChatHistory = {
  role: "user" | "ai";
  text: string;
  image?: string;
  mimeType?: string;
}[];

/**
 * Sends a message to the API route for scam analysis.
 * - If the response is JSON (blocked/error), returns the result directly.
 * - If the response is streaming text, calls onChunk progressively
 *   and returns the full text when done.
 * - Supports cancellation via AbortSignal.
 */
export async function analyzeScamMessage(
  textMessage: string,
  imageBase64?: string,
  mimeType?: string,
  history?: ChatHistory,
  signal?: AbortSignal,
  onChunk?: (fullText: string) => void
): Promise<AnalyzeResult> {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: textMessage,
      imageBase64,
      mimeType,
      history,
    }),
    signal,
  });

  const contentType = response.headers.get("Content-Type") || "";

  if (contentType.includes("application/json")) {
    return response.json();
  }

  if (!response.ok) {
    return { text: "Maaf, saya sedang kesulitan. Coba lagi ya." };
  }

  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let fullText = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      fullText += chunk;
      onChunk?.(fullText);
    }
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
  }

  return { text: fullText || "Maaf, saya agak bingung membaca pesan ini. Bisa dikirim ulang?" };
}
