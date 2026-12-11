import { NextRequest, NextResponse } from "next/server";

/**
 * Optional webhook bridge to push executive story pitches directly into
 * The Sundaze Gazette Newsroom Google Sheet (via free Google Apps Script webhook).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const webhookUrl = process.env.SUNDAZE_GAZETTE_WEBHOOK_URL;

    if (!webhookUrl) {
      return NextResponse.json({
        ok: true,
        forwarded: false,
        message: "Saved in app; add SUNDAZE_GAZETTE_WEBHOOK_URL to auto-append to Google Sheets.",
      });
    }

    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    return NextResponse.json({ ok: res.ok, forwarded: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to forward pitch" },
      { status: 500 }
    );
  }
}
