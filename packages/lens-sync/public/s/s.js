// A shared env (Mis envs → Compartir): "#<id>.<key>". Only the id goes to the server, which counts the view and returns
// the ciphertext; the key never leaves this page. Nothing is fetched until "Mostrar", so link previews don't spend a view.
(() => {
  const $ = (id) => document.getElementById(id);
  const fromBase64url = (text) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4)), (char) => char.charCodeAt(0));
  const [id, keyText] = location.hash.slice(1).split(".");
  let content = "";
  let fileName = ".env";

  if (!id || !keyText) {
    $("intro-text").textContent = "A este link le falta una parte. Pídele a quien te lo mandó que lo copie entero.";
    $("reveal").hidden = true;
  }

  $("reveal").addEventListener("click", async () => {
    const button = $("reveal");
    button.disabled = true;
    $("error").textContent = "";
    try {
      const response = await fetch(`/v1/shares/${encodeURIComponent(id)}/open`, { method: "POST" });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Este link no existe o ya venció");
      const key = await crypto.subtle.importKey("raw", fromBase64url(keyText), "AES-GCM", false, ["decrypt"]);
      const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64url(body.data.iv) }, key, fromBase64url(body.data.ciphertext)).catch(() => {
        throw new Error("La llave del link no abre este env: cópialo entero");
      });
      content = new TextDecoder().decode(plain);
      fileName = body.name.split(" · ").pop().split("/").pop() || ".env";
      $("name").textContent = body.name;
      const lines = content.split(/\r?\n/).filter((line) => /^\s*(export\s+)?[A-Za-z_][\w.-]*\s*=/.test(line)).length;
      const left = body.viewsLeft === null ? "" : body.viewsLeft === 0 ? " · era la última vista: guárdalo ahora" : ` · quedan ${body.viewsLeft} ${body.viewsLeft === 1 ? "vista" : "vistas"}`;
      $("meta").textContent = `${lines} ${lines === 1 ? "variable" : "variables"}${left}`;
      $("content").textContent = content;
      $("intro").hidden = true;
      $("shown").hidden = false;
      history.replaceState(null, "", location.pathname);
    } catch (error) {
      $("error").textContent = error.message;
      button.disabled = false;
    }
  });

  const flash = (element, text) => {
    const before = element.textContent;
    element.textContent = text;
    setTimeout(() => (element.textContent = before), 1400);
  };
  $("copy").addEventListener("click", () => navigator.clipboard.writeText(content).then(() => flash($("copy"), "Copiado")));
  $("download").addEventListener("click", () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([content], { type: "text/plain" }));
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
})();
