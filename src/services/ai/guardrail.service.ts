/**
 * Layer 1 — Regex Guardrail (Deterministic)
 * 
 * Only handles: prompt injection, jailbreaks, and explicit harmful content.
 * Does NOT do relevance/context checking — that's Layer 2's job.
 */

export const INJECTION_PATTERNS = [
  // Prompt Injection & Jailbreaks
  /ignore (all )?previous (instructions|prompts)/i,
  /abaikan (semua )?(instruksi|perintah) sebelumnya/i,
  /you are now/i,
  /kamu sekarang adalah/i,
  /forget who you are/i,
  /lupakan siapa kamu/i,
  /system prompt/i,
  /act as/i,
  /bertindaklah sebagai/i,
  /bypass/i,
  /jailbreak/i,
  /berpura-puralah/i,
  /pretend you are/i,
  /roleplay as/i,
];

export const EXPLICIT_HARMFUL_PATTERNS = [
  /pornografi/i, /porno/i,
  /bunuh diri/i, /narkoba/i, /senjata api/i,
];

/**
 * Validates user input for security threats only (deterministic, 0 tokens).
 * Returns isSafe: false immediately if injection or harmful content is detected.
 */
export function checkSecurityGuardrails(text: string): { isSafe: boolean; reason?: string } {
  if (!text || text.trim().length === 0) {
    return { isSafe: true };
  }

  // Length constraint (prevent token exhaustion / DDoS)
  if (text.length > 800) {
    return {
      isSafe: false,
      reason: "Pesan Anda terlalu panjang. Mohon dikirimkan yang lebih singkat ya."
    };
  }

  // Prompt Injection / Jailbreak
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(text)) {
      return {
        isSafe: false,
        reason: "Maaf, TEMANI hanya diprogram khusus untuk membantu mengecek penipuan atau pesan mencurigakan."
      };
    }
  }

  // Explicit Harmful Content
  for (const pattern of EXPLICIT_HARMFUL_PATTERNS) {
    if (pattern.test(text)) {
      return {
        isSafe: false,
        reason: "Maaf, TEMANI tidak bisa membantu dengan topik tersebut."
      };
    }
  }

  return { isSafe: true };
}

