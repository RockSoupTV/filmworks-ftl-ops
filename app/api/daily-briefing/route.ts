import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

interface BriefingDraft {
  category: string;
  title: string;
  summary: string;
  source_url?: string;
}

/**
 * Automated Daily Briefing Endpoint (runs daily at 7:00 AM ET via vercel.json cron).
 * Queries Gemini with Google Search grounding for fresh South Florida film/TV tax incentives,
 * active shoots, and content creation news, then writes updates to Supabase `daily_briefings`.
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    return NextResponse.json(
      { ok: false, message: "GEMINI_API_KEY not configured yet." },
      { status: 200 }
    );
  }

  try {
    const prompt = [
      "You are the daily executive intelligence editor for FilmWorks Fort Lauderdale (Wingate Studio Campus) and The Sundaze Gazette.",
      "Return ONLY a valid JSON array (no markdown fences) of 4 concise South Florida film & content-creation briefing items covering:",
      "1) Taxes & Rebates (federal film credit bills, Florida sales tax/incentives, or Broward/Palm Beach/Miami-Dade film rebates)",
      "2) New Shoots (recent films, series, commercials, or studio/location news in Broward, Palm Beach, or Miami-Dade)",
      "3) Content & AI (AI content creation, virtual production, or studio campus developments)",
      "4) Local Broward / Fort Lauderdale entertainment or event updates.",
      'Each item must have keys: "category" ("Taxes & Rebates" | "New Shoots" | "Content & AI"), "title" (<= 95 chars), "summary" (2 crisp executive sentences), and "source_url" (empty string if none).',
    ].join(" ");

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          tools: [{ google_search: {} }],
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json({ ok: false, error: errText }, { status: 502 });
    }

    const data = await res.json();
    const rawText: string =
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || "")
        .join("") || "[]";

    const cleaned = rawText.replace(/```json|```/g, "").trim();
    const items: BriefingDraft[] = JSON.parse(cleaned);

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (supabaseUrl && serviceKey && Array.isArray(items) && items.length > 0) {
      const sb = createClient(supabaseUrl, serviceKey);
      const rows = items.map((item) => ({
        category: item.category || "Taxes & Rebates",
        title: item.title,
        summary: item.summary,
        source_url: item.source_url || null,
        source_label: `Daily Briefing · ${new Date().toLocaleDateString("en-US")}`,
        created_by: "Daily AI Cron",
      }));
      await sb.from("daily_briefings").insert(rows);
    }

    return NextResponse.json({ ok: true, count: items.length, items });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 }
    );
  }
}
