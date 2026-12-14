(function (global) {
  "use strict";

  /**
   * Ensures every form control in a rendered container has deterministic id, name,
   * and accessible label/aria-label attributes for screen readers and autofill.
   */
  function ensureFormAccessibility(root) {
    if (!root || typeof root.querySelectorAll !== "function") return;
    const controls = root.querySelectorAll("input, select, textarea");
    if (!controls || !controls.length) return;

    const usedIds = new Set();
    for (let i = 0; i < controls.length; i++) {
      if (controls[i].id) usedIds.add(controls[i].id);
    }

    let autoIdx = 1;
    for (let i = 0; i < controls.length; i++) {
      const el = controls[i];
      if (!el.id) {
        while (usedIds.has(`road-field-${autoIdx}`)) autoIdx++;
        el.id = `road-field-${autoIdx}`;
        usedIds.add(el.id);
        autoIdx++;
      }
      if (!el.name) {
        el.name = el.id;
      }

      const hasAria = !!(el.getAttribute && (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby")));
      let hasForLabel = false;
      if (!hasAria && typeof document !== "undefined" && typeof document.querySelector === "function") {
        try {
          hasForLabel = !!document.querySelector(`label[for="${el.id}"]`);
        } catch (_) {
          hasForLabel = false;
        }
      }

      if (!hasAria && !hasForLabel && typeof el.setAttribute === "function") {
        const fallbackLabel =
          (el.getAttribute && el.getAttribute("placeholder")) ||
          el.placeholder ||
          el.title ||
          (el.dataset && el.dataset.label) ||
          el.name ||
          "ช่องกรอกข้อมูล";
        el.setAttribute("aria-label", String(fallbackLabel).trim());
      }
    }
  }

  global.ROAD_A11Y = {
    ensureFormAccessibility
  };
})(typeof window !== "undefined" ? window : globalThis);
