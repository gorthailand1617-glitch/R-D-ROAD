(function (global) {
  "use strict";

  async function ask(prompt, project, mode = "co-pilot") {
    const projectContext = project
      ? {
          title: project.title,
          abcd: project.abcd,
          targetGroup: project.targetGroup,
          plansCount: Array.isArray(project.lessonPlans) ? project.lessonPlans.length : undefined
        }
      : null;

    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, projectContext, mode })
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.ok && data.text) {
          return { ok: true, source: "gemini", text: data.text };
        }
      }
    } catch (_) {
      // Offline or local static mode — fall back gracefully
    }

    if (global.ROAD_ADVISOR && typeof global.ROAD_ADVISOR.analyzeProject === "function" && project) {
      const analysis = global.ROAD_ADVISOR.analyzeProject(project);
      return {
        ok: true,
        source: "local-advisor",
        text: analysis?.summary || "วิเคราะห์ด้วย Rule-Based Advisor ภายในเครื่องเรียบร้อยแล้ว"
      };
    }

    return {
      ok: false,
      source: "offline",
      text: "ระบบทำงานในโหมด Offline (Rule-Based Advisor)"
    };
  }

  global.ROAD_AI_CLIENT = { ask };
})(typeof window !== "undefined" ? window : globalThis);
