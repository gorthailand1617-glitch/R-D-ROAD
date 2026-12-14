(function (global) {
  "use strict";

  function cleanText(str) {
    return String(str || "").replace(/\s+/g, " ").trim();
  }

  function buildDocxFromHtml(html, title) {
    const docx = global.docx;
    if (!docx || typeof DOMParser === "undefined") return null;

    const {
      Document,
      Packer,
      Paragraph,
      TextRun,
      HeadingLevel,
      Table,
      TableRow,
      TableCell,
      WidthType,
      BorderStyle,
      AlignmentType,
      Header,
      PageNumber
    } = docx;

    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");
    const body = doc.body;
    if (!body) return null;

    const children = [];
    const FONT_NAME = "TH Sarabun PSK";
    const BASE_SIZE = 32; // 16pt in half-points

    function makeTextRun(text, opts = {}) {
      return new TextRun({
        text,
        font: FONT_NAME,
        size: opts.size || BASE_SIZE,
        bold: !!opts.bold,
        italics: !!opts.italics
      });
    }

    function parseInlineRuns(node, inherited = {}) {
      const runs = [];
      node.childNodes.forEach((child) => {
        if (child.nodeType === 3) {
          const t = child.textContent;
          if (t && t.replace(/\s+/g, " ")) {
            runs.push(makeTextRun(t.replace(/\s+/g, " "), inherited));
          }
        } else if (child.nodeType === 1) {
          const tag = child.tagName.toLowerCase();
          if (tag === "br") {
            runs.push(new TextRun({ break: 1 }));
          } else {
            const nextOpts = {
              ...inherited,
              bold: inherited.bold || tag === "b" || tag === "strong" || tag === "th",
              italics: inherited.italics || tag === "i" || tag === "em"
            };
            runs.push(...parseInlineRuns(child, nextOpts));
          }
        }
      });
      return runs;
    }

    function convertTable(tableEl) {
      const rows = Array.from(tableEl.querySelectorAll("tr"));
      if (!rows.length) return null;

      const noBorder = { style: BorderStyle.NONE, size: 0, color: "auto" };
      const thinBorder = { style: BorderStyle.SINGLE, size: 6, color: "000000" };

      const tableRows = rows.map((tr, rIdx) => {
        const isHeader = rIdx === 0 || !!tr.querySelector("th");
        const isLast = rIdx === rows.length - 1;
        const cells = Array.from(tr.querySelectorAll("th, td"));
        if (!cells.length) return null;

        return new TableRow({
          tableHeader: isHeader,
          children: cells.map((cell) => {
            const text = cleanText(cell.textContent);
            return new TableCell({
              borders: {
                top: isHeader ? thinBorder : noBorder,
                bottom: isHeader || isLast ? thinBorder : noBorder,
                left: noBorder,
                right: noBorder
              },
              children: [
                new Paragraph({
                  spacing: { before: 60, after: 60 },
                  children: [makeTextRun(text, { bold: isHeader, size: 30 })]
                })
              ]
            });
          })
        });
      }).filter(Boolean);

      if (!tableRows.length) return null;
      return new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: tableRows
      });
    }

    function walkBlock(node) {
      if (!node || node.nodeType !== 1) return;
      const tag = node.tagName.toLowerCase();

      if (tag === "style" || tag === "script" || tag === "meta" || tag === "xml") return;

      if (tag === "table") {
        const tbl = convertTable(node);
        if (tbl) {
          children.push(tbl);
          children.push(new Paragraph({ text: "", spacing: { after: 120 } }));
        }
        return;
      }

      if (tag === "h1" || tag === "h2" || tag === "h3" || tag === "h4") {
        const txt = cleanText(node.textContent);
        if (!txt) return;
        const headingMap = {
          h1: HeadingLevel.HEADING_1,
          h2: HeadingLevel.HEADING_2,
          h3: HeadingLevel.HEADING_3,
          h4: HeadingLevel.HEADING_4
        };
        const sizeMap = { h1: 40, h2: 36, h3: 34, h4: 32 };
        children.push(
          new Paragraph({
            heading: headingMap[tag],
            alignment: tag === "h1" ? AlignmentType.CENTER : AlignmentType.LEFT,
            spacing: { before: 160, after: 100 },
            children: [makeTextRun(txt, { bold: true, size: sizeMap[tag] })]
          })
        );
        return;
      }

      if (tag === "p" || tag === "li") {
        const prefix = tag === "li" ? "• " : "";
        const runs = parseInlineRuns(node);
        if (!runs.length) return;
        if (prefix) runs.unshift(makeTextRun(prefix));
        children.push(
          new Paragraph({
            spacing: { before: 40, after: 100, line: 276 },
            children: runs
          })
        );
        return;
      }

      // Container elements (div, section, article, ul, ol)
      const hasBlockChildren = Array.from(node.children || []).some((c) =>
        ["div", "section", "p", "h1", "h2", "h3", "h4", "table", "ul", "ol", "li"].includes(c.tagName.toLowerCase())
      );
      if (hasBlockChildren) {
        Array.from(node.children).forEach(walkBlock);
      } else {
        const txt = cleanText(node.textContent);
        if (txt) {
          children.push(
            new Paragraph({
              spacing: { before: 40, after: 100, line: 276 },
              children: parseInlineRuns(node)
            })
          );
        }
      }
    }

    Array.from(body.children).forEach(walkBlock);
    if (!children.length) {
      children.push(new Paragraph({ children: [makeTextRun(cleanText(body.textContent) || title || "ROAD Research Document")] }));
    }

    const document = new Document({
      sections: [
        {
          properties: {
            page: {
              size: { width: 11906, height: 16838 }, // A4
              margin: { top: 2160, left: 2160, right: 1440, bottom: 1440 } // 1.5", 1.5", 1.0", 1.0"
            }
          },
          headers: {
            default: new Header({
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({ children: [PageNumber.CURRENT], font: FONT_NAME, size: 28 })
                  ]
                })
              ]
            })
          },
          children
        }
      ]
    });

    return Packer.toBlob(document);
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 200);
  }

  async function exportHtmlToDocx(html, filename) {
    const docxName = String(filename || "document.docx").replace(/\.doc$/i, ".docx");
    try {
      const blob = await buildDocxFromHtml(html, docxName);
      if (blob) {
        triggerDownload(blob, docxName);
        return true;
      }
    } catch (err) {
      console.warn("DOCX generation failed, falling back to .doc HTML:", err);
    }
    const fallbackBlob = new Blob([html], { type: "application/msword;charset=utf-8" });
    triggerDownload(fallbackBlob, filename);
    return false;
  }

  global.ROAD_DOCX = {
    exportHtmlToDocx,
    buildDocxFromHtml
  };
})(typeof window !== "undefined" ? window : globalThis);
