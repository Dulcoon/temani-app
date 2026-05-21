import { NextRequest } from "next/server";
import { checkSecurityGuardrails } from "@/services/ai/guardrail.service";
import { classifyIntent } from "@/services/ai/intent-classifier.service";
import { TEMANI_SYSTEM_PROMPT } from "@/services/ai/prompts/scamDetectionPrompt";
import {
  extractUrls,
  analyzeLink,
  buildLinkContext,
} from "@/services/ai/link-analysis.service";
import { checkRateLimit } from "@/services/security/rate-limiter.service";

interface ContentPart {
  text?: string;
  inlineData?: { data: string; mimeType: string };
}

interface Content {
  role: "user" | "model";
  parts: ContentPart[];
}

interface ChatHistoryItem {
  role: "user" | "ai";
  text: string;
  image?: string;
  mimeType?: string;
}

const MODELS = ["gemini-2.5-flash", "gemini-2.0-flash"];

function buildContents(
  text: string,
  imageBase64?: string,
  mimeType?: string,
  history?: ChatHistoryItem[]
): Content[] {
  const contents: Content[] = [];

  if (history && history.length > 0) {
    // Window: only last 4 messages — enough for context, saves ~50% tokens.
    // Strip images from history; current image is passed separately below.
    const recentHistory = history.slice(-4);
    for (const msg of recentHistory) {
      const parts: ContentPart[] = [];
      if (msg.text) {
        parts.push({ text: msg.text });
      }
      contents.push({
        role: msg.role === "ai" ? "model" : "user",
        parts,
      });
    }
  }

  const currentParts: ContentPart[] = [];
  if (imageBase64 && mimeType) {
    currentParts.push({ inlineData: { data: imageBase64, mimeType } });
  }
  if (text) {
    currentParts.push({ text });
  }
  if (currentParts.length > 0) {
    contents.push({ role: "user", parts: currentParts });
  }

  return contents;
}

// ── Pre-classifier: pattern-based (0 tokens) ─────────────────
// Catches greetings and clearly irrelevant messages before
// calling any AI, saving token costs.
// ──────────────────────────────────────────────────────────────

const GREETING_PATTERNS = [
  /^(halo|hai|hi|hey|test|tes|coba)\b/i,
  /^(pagi|siang|sore|malam)\s*(bu|pak)?$/i,
  /^selamat\s+(pagi|siang|sore|malam)\b/i,
  /^(assalamualaikum|assalamu'alaikum)\b/i,
  /^(permisi|maaf|mau\s+(tanya|nanya)|minta\s+tolong)\b/i,
  /^(apa\s+kabar|gimana\s+kabar|baik|saya\s+baik)/i,
  /^(terima\s+kasih|makasih|trims|thanks|thank\s+you)\b/i,
  /^(ya\s*sudah|oke|ok|baiklah|siap)\b/i,
];

const IRRELEVANT_PATTERNS = [
  /\bresep\s+(makanan|masakan|kue|minuman|nasi|ayam|ikan)\b/i,
  /\b(cara\s+membuat|tutorial|belajar)\s+(nasi|mie|kue|baju|kerajinan)\b/i,
  /\bsoal\s+(matematika|fisika|kimia|biologi|ipa|ips)\b/i,
  /\b(kapan|siapa|dimana|mengapa)\s+(indonesia|presiden|pahlawan|proklamasi)\b/i,
  /\bibukota\s+(indonesia|jepang|prancis|inggris|malaysia)\b/i,
  /\b(lagu|musik|film|drama|sinetron|kpop)\s+(barat|indonesia|korea)\b/i,
  /\b(kode\s+program|coding|programming|bug\s+error|debug|software)\b/i,
  /^(\d+)\s*[+\-*/]\s*(\d+)/,
  /\b(cara\s+download|aplikasi\s+edit|install|aplikasi\s+vpn)\b/i,
  /\b(sejarah|pengertian|definisi|contoh\s+dari)\b/i,
];

interface PreClassifierResult {
  handled: boolean;
  text: string;
}

// ── Scam keyword check (0 tokens) ─────────────────────────
// If the message contains any of these, it's almost certainly
// scam-related — no need to call the intent classifier.
// ──────────────────────────────────────────────────────────

const SCAM_KEYWORD_PATTERNS = [
  // ── STRONG — satu kata sudah cukup indikasi scam ──
  /\b(penipuan|penipu|tipu|scam|phishing|hoax|bohong)\b/i,
  /\b(link|tautan)\b/i,
  /\b(bank|bca|bri|bni|mandiri|btn|cimb|danamon|rekening|atm)\b/i,
  /\b(otp|pin|password)\b/i,
  /\b(kode\s*(rahasia|verifikasi|konfirmasi))\b/i,
  /\b(ktp|kk|data\s*pribadi|identitas)\b/i,
  /\b(mencurigakan|curiga|aneh|janggal)\b/i,
  /\b(undian|hadiah|doorprize|pemenang)\b/i,
  /\b(kurir|paket|jne|jnt|sicepat|pos\s*indonesia)\b/i,
  /\b(ditangkap|polisi|kecelakaan|dirawat|rumah\s*sakit|opname)\b/i,
  /\b(diblokir|terblokir|blokir|dibekukan|bekukan)\b/i,
  /\b(token|kode\s*token|mbanking|mobile\s*banking)\b/i,
  /\b(palsu|asli\s*palsu)\b/i,
  /\b(nomor|telepon|telp|call)\s*(saya|aku|kami)\b/i,
  /\b(minta)\s*(uang|dana|transfer|isi\s*pulsa|topup)\b/i,

  // ── COMPOUND — kata lemah harus berpasangan ──
  /\b(cek|periksa)\b.*\b(link|penipuan|rekening|berbahaya)\b/i,
  /\b(aman|takut|khawatir)\b.*\b(link|pesan|transfer|rekening|penipuan|sms|telepon)\b/i,
  /\b(aplikasi|download|install|apk)\b.*\b(dana|uang|penipuan|rekening|mencurigakan)\b/i,
  /\b(pesan|sms|wa|whatsapp|email|dm|chat)\b.*\b(penipuan|rekening|bank|undian|hadiah)\b/i,
  /\b(kirim|transfer|bayar|topup)\b.*\b(uang|dana|rekening|biaya|penipuan)\b/i,
  /\b(pinjaman|kredit|utang|tagihan)\b.*\b(online|penipuan|bank|dana|sms)\b/i,
  /\b(gratis|free)\b.*\b(chip|saldo|pulsa|kuota|hadiah|dana)\b/i,
  /\b(verifikasi|validasi)\b.*\b(akun|data|rekening|identitas|ktp)\b/i,
];

function hasScamKeywords(text: string): boolean {
  for (const pattern of SCAM_KEYWORD_PATTERNS) {
    if (pattern.test(text)) return true;
  }
  return false;
}

function preClassify(text: string): PreClassifierResult | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const wordCount = trimmed.split(/\s+/).length;

  // Check greetings — ONLY if the message is short (≤4 words).
  // If user starts with "halo" but continues with a real question,
  // it should pass through to the full analysis.
  if (wordCount <= 4) {
    for (const pattern of GREETING_PATTERNS) {
      if (pattern.test(trimmed)) {
        return {
          handled: true,
          text: "Halo! 👋 Ada yang bisa saya bantu? Saya bisa periksa pesan, link, atau screenshot yang mencurigakan untuk Anda, lho!",
        };
      }
    }
  }

  // Check clearly irrelevant topics (any length)
  for (const pattern of IRRELEVANT_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        handled: true,
        text: "Maaf, saya khusus membantu mengecek pesan penipuan, link mencurigakan, atau aplikasi berbahaya. Ada pesan atau link yang mau saya cek?",
      };
    }
  }

  return null;
}

function getErrorMessage(err: unknown): string | undefined {
  if (err instanceof Error) return err.message;
  if (err !== null && typeof err === "object" && "message" in err) {
    return (err as { message?: string }).message;
  }
  return undefined;
}

async function createGeminiStream(
  contents: Content[],
  signal: AbortSignal
): Promise<ReadableStream> {
  const apiKey = process.env.GEMINI_API_KEY!;

  const requestBody = {
    system_instruction: { parts: [{ text: TEMANI_SYSTEM_PROMPT }] },
    contents,
    generation_config: { temperature: 0.3 },
  };

  return new ReadableStream({
    async start(controller) {
      for (const model of MODELS) {
        for (let attempt = 0; attempt <= 2; attempt++) {
          try {
            if (signal.aborted) {
              controller.close();
              return;
            }

            const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;

            const response = await fetch(url, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(requestBody),
              signal,
            });

            if (!response.ok) {
              const is503 = response.status === 503;
              if (is503 && attempt < 2) {
                await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
                continue;
              }
              if (is503) break;
              controller.enqueue(
                new TextEncoder().encode(
                  "Maaf, saya sedang kesulitan membaca pesan ini. Coba lagi ya."
                )
              );
              controller.close();
              return;
            }

            const reader = response.body!.getReader();
            const decoder = new TextDecoder();
            let buffer = "";

            while (true) {
              const { done, value } = await reader.read();
              if (done) break;

              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split("\n");
              buffer = lines.pop() || "";

              for (const line of lines) {
                if (line.startsWith("data: ")) {
                  const data = line.slice(6).trim();
                  if (data === "[DONE]") continue;
                  try {
                    const parsed = JSON.parse(data);
                    const text =
                      parsed.candidates?.[0]?.content?.parts?.[0]?.text;
                    if (text) {
                      controller.enqueue(new TextEncoder().encode(text));
                    }
                  } catch {
                    /* skip malformed SSE */
                  }
                }
              }
            }

            controller.close();
            return;
          } catch (err: unknown) {
            const aborted =
              err instanceof DOMException && err.name === "AbortError";
            if (aborted) {
              controller.close();
              return;
            }

            if (attempt < 2) {
              await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)));
              continue;
            }
            break;
          }
        }
      }

      controller.enqueue(
        new TextEncoder().encode(
          "Maaf, asisten TEMANI sedang sibuk. Coba lagi ya."
        )
      );
      controller.close();
    },
    cancel() {
      /* client cancelled */
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    // ── 1. Rate Limiting Check (IP Based) ──
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || 
               req.headers.get("x-real-ip") || 
               "unknown-ip";

    const rateLimit = checkRateLimit(ip);
    if (!rateLimit.success) {
      return Response.json(
        {
          text: "Maaf, batas penggunaan asisten TEMANI untuk saat ini sudah habis. Silakan coba lagi beberapa saat lagi ya.",
          blockedBy: "rate-limit",
        },
        { status: 429 }
      );
    }

    if (!process.env.GEMINI_API_KEY) {
      return Response.json(
        {
          text: "Maaf, sistem TEMANI sedang dalam perbaikan. Nanti coba lagi ya.",
          error: "Missing GEMINI_API_KEY",
        },
        { status: 500 }
      );
    }

    const body = await req.json();
    const { text = "", imageBase64, mimeType, history } = body;

    const securityCheck = checkSecurityGuardrails(text);
    if (!securityCheck.isSafe) {
      return Response.json({
        text: securityCheck.reason,
        blockedBy: "security",
      });
    }

    const hasImage = !!imageBase64;

    // Layer 2a — Pre-classifier (regex, 0 tokens)
    // Runs on EVERY message (even mid-conversation).
    // Catches greetings & obviously irrelevant messages before any AI call.
    // Pre-classifier only runs on the FIRST message (no history).
    // Mid-conversation, Gemini handles everything directly.
    if (!hasImage && text.trim().length > 0 && !history?.length) {
      const preCheck = preClassify(text);
      if (preCheck) {
        return Response.json({
          text: preCheck.text,
          blockedBy: "intent",
        });
      }
    }

    // Layer 2b — Scam keyword check (0 tokens)
    // If the message contains scam-related keywords, skip classifier.
    // This saves the ~200 token intent classifier call for obvious scam queries.
    const hasScamKeywordsFlag = !hasImage && text.trim().length > 0 && hasScamKeywords(text);

    // Layer 2c — AI Intent Classifier (cheap model, ~200 tokens)
    // Only runs if no scam keywords were found (ambiguous queries only).
    if (!hasImage && !hasScamKeywordsFlag && text.trim().length > 0) {
      const isRelevant = await classifyIntent(text);
      if (!isRelevant) {
        return Response.json({
          text: "Maaf, pertanyaan tersebut di luar kemampuan saya. TEMANI khusus membantu mengecek pesan penipuan, link mencurigakan, atau aplikasi berbahaya yang Anda terima.",
          blockedBy: "intent",
        });
      }
    }

    if (!text.trim() && !imageBase64) {
      return Response.json({
        text: "Halo, ada pesan atau gambar yang bisa saya bantu cek?",
      });
    }

    // ── Link Analysis Pipeline (0 token, real data) ──
    // Expand short URLs, check Google Safe Browsing & domain age.
    // Results are prepended to the text as context for Gemini.
    let enrichedText = text;
    if (text.trim()) {
      const urls = extractUrls(text);
      if (urls.length > 0) {
        const results = await Promise.all(urls.map(analyzeLink));
        const contextParts = results.map(buildLinkContext);
        const linkContext = contextParts.join("\n---\n");
        enrichedText = `${linkContext}\n\nPERTANYAAN USER:\n${text}`;
      }
    }

    const contents = buildContents(enrichedText, imageBase64, mimeType, history);
    const stream = await createGeminiStream(contents, req.signal);

    return new Response(stream, {
      headers: { "Content-Type": "text/plain" },
    });
  } catch (error: unknown) {
    console.error("API Route Error:", error);
    const message = getErrorMessage(error);
    return Response.json(
      {
        text: "Maaf, saya sedang kesulitan terhubung. Silakan coba lagi sebentar ya.",
        error: message || "Unknown error",
      },
      { status: 500 }
    );
  }
}
