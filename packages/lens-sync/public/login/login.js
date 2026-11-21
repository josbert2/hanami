// Login web (server.mjs → /v1/auth/web-login): la app local abre /login/?device=…&redirect=http://127.0.0.1:…&state=…
// y, al entrar, el navegador vuelve a ella con un código de un solo uso que la app canjea por la sesión.
const params = new URLSearchParams(location.search);
const form = document.getElementById("form");
const error = document.getElementById("error");
const submit = document.getElementById("submit");
const password = document.getElementById("password");
const showError = (text) => {
  error.textContent = text;
  error.hidden = !text;
};
if (!params.get("redirect")) {
  document.querySelector(".login").classList.add("is-done");
  document.getElementById("sub").textContent = "Abre esta página desde Workspaces: Ajustes → General → Sync → Iniciar sesión.";
}
document.getElementById("peek").addEventListener("click", () => {
  password.type = password.type === "password" ? "text" : "password";
});
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showError("");
  submit.disabled = true;
  submit.textContent = "Entrando…";
  try {
    const response = await fetch("/v1/auth/web-login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.email.value.trim(), password: password.value, device: params.get("device") ?? "", redirect: params.get("redirect"), state: params.get("state") ?? "" }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error ?? `El servidor respondió ${response.status}`);
    document.querySelector(".login").classList.add("is-done");
    document.getElementById("sub").textContent = "Listo. Volviendo a Workspaces…";
    location.href = body.redirect;
  } catch (caught) {
    showError(caught.message);
    submit.disabled = false;
    submit.textContent = "Iniciar sesión";
  }
});
