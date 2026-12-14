export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      ok: false,
      fallback: true,
      error: "GEMINI_API_KEY is not configured on the server; using local rule-based advisor."
    });
  }

  try {
    const { prompt, projectContext, mode } = req.body || {};
    if (!prompt || typeof prompt !== "string") {
      return res.status(400).json({ ok: false, error: "Missing prompt" });
    }

    const systemInstruction = [
      "คุณคือผู้เชี่ยวชาญวิธีวิทยาการวิจัยและพัฒนาทางการศึกษา (R&D) และเกณฑ์ วPA ของไทย",
      "ตอบกระชับ ชัดเจน เป็นภาษาไทยเชิงวิชาการ ห้ามแต่งตัวเลขผลการวิจัยหรืออ้างอิงที่ไม่มีในบริบท",
      mode ? `โหมดงาน: ${mode}` : ""
    ].filter(Boolean).join("\n");

    const userContent = projectContext
      ? `บริบทโครงการ:\n${JSON.stringify(projectContext).slice(0, 4000)}\n\nคำถาม/คำสั่ง:\n${prompt}`
      : prompt;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: "user", parts: [{ text: userContent }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 2048 }
        })
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      return res.status(502).json({ ok: false, fallback: true, error: `Upstream error: ${response.status}`, details: errText.slice(0, 300) });
    }

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    return res.status(200).json({ ok: true, source: "gemini", text });
  } catch (err) {
    return res.status(500).json({ ok: false, fallback: true, error: err.message || "Internal error" });
  }
}
