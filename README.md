This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
# temani-app



Pesan user (termasuk tengah chat)
  │
  ├─ Layer 1: Guardrail (0 token, regex)
  │   ↓ aman
  ├─ Layer 2a: Pre-classifier (0 token, regex)
  │   ↓ bukan greeting/irrelevant
  ├─ Layer 2b: Scam keyword check (0 token, regex) ← BARU
  │   ├─ ADA keyword scam → langsung Gemini streaming (irit ~200 token)
  │   └─ TIDAK ADA keyword scam → lanjut
  │
  ├─ Layer 2c: Intent classifier (~200 token, Flash Lite)
  │   ├─ NO → template response (gratis)
  │   └─ YES → Gemini streaming
  │
  └─ Layer 3: Gemini streaming (ratusan token)
Hematannya: Pesan scam seperti "saya dapat SMS dari bank minta OTP" langsung kena keyword → skip classifier → hemat ~200 token per pesan. Classifier hanya jalan untuk pesan ambigu yang tidak mengandung kata scam sama sekali.



Tentu, ini lokasi kode masing-masing layer:
Layer 1 — Guardrail
File: src/services/ai/guardrail.service.ts (semua)
Dipanggil di src/app/api/analyze/route.ts:277-283:
const securityCheck = checkSecurityGuardrails(text);
if (!securityCheck.isSafe) {
  return Response.json({ text: securityCheck.reason, blockedBy: "security" });
}
Isinya regex untuk injection/jailbreak/harmful content — 0 token.

Layer 2a — Pre-classifier (Greeting + Irrelevant)
File: src/app/api/analyze/route.ts:63-116
Dua kumpulan regex:
- 
GREETING_PATTERNS (baris 68-77) — "halo", "pagi", "makasih", dll. Cuma trigger kalau ≤4 kata.
- 
IRRELEVANT_PATTERNS (baris 82-97) — "resep masakan", "soal matematika", coding, dll.
Fungsi preClassify() (baris 118-148) yang nge-loop pattern.
Dipanggil di baris 275-283:
const preCheck = preClassify(text);
if (preCheck) {
  return Response.json({ text: preCheck.text, blockedBy: "intent" });
}
0 token.
Layer 2b — Scam Keyword Check
File: src/app/api/analyze/route.ts:150-171
SCAM_KEYWORD_PATTERNS (baris 154-170) — 18 regex untuk kata seperti penipuan, link, bank, ktp, otp, transfer, kurir, polisi, dll.
Fungsi hasScamKeywords() (baris 173-177):
function hasScamKeywords(text: string): boolean {
  for (const pattern of SCAM_KEYWORD_PATTERNS) {
    if (pattern.test(text)) return true;
  }
  return false;
}
Dipanggil di baris 286:
const hasScamKeywordsFlag = !hasImage && text.trim().length > 0 && hasScamKeywords(text);
Kalau true → skip Layer 2c langsung ke Layer 3. 0 token.
Layer 2c — AI Intent Classifier
File: src/services/ai/intent-classifier.service.ts (semua)
Dipanggil di src/app/api/analyze/route.ts:289-297:
if (!hasImage && !hasScamKeywordsFlag && text.trim().length > 0) {
  const isRelevant = await classifyIntent(text);
  if (!isRelevant) {
    return Response.json({ text: "Maaf, ..." });
  }
}
Cuma jalan kalau tidak ada scam keyword. Pakai gemini-2.0-flash-lite dengan maxOutputTokens: 5 dan temperature: 0. Sekitar ~200 token.
Layer 3 — Gemini Streaming
File: src/app/api/analyze/route.ts
Fungsi createGeminiStream() (baris 215-280):
- 
Panggil REST API Gemini langsung (streamGenerateContent?alt=sse)
- 
Parse SSE events per baris
- 
Kirim chunk teks ke client via ReadableStream
- 
Retry 3× + fallback model (gemini-2.5-flash → gemini-2.0-flash)
Dipanggil di baris 304:
const stream = await createGeminiStream(contents, req.signal);
return new Response(stream, {
  headers: { "Content-Type": "text/plain" },
});
Ratusan token — hanya untuk pertanyaan yang benar-benar relevan.