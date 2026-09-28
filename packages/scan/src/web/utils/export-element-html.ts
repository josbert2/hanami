const collectPageCss = () =>
  Array.from(document.styleSheets)
    .map((styleSheet) => {
      try {
        return Array.from(styleSheet.cssRules)
          .map((rule) => rule.cssText)
          .join("\n");
      } catch {
        return "";
      }
    })
    .join("\n");

export const buildStandaloneHtml = (element: Element) => `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${element.tagName.toLowerCase()} exportado</title>
<style>
${collectPageCss()}
</style>
</head>
<body>
${element.outerHTML}
</body>
</html>`;

export const exportElementHtml = (element: Element) => {
  const exportedHtml = buildStandaloneHtml(element);
  const blobUrl = URL.createObjectURL(new Blob([exportedHtml], { type: "text/html" }));
  window.open(blobUrl, "_blank", "noopener");
  return exportedHtml;
};
