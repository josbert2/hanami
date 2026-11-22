// Catálogo de «Agregar a <bot>», el mismo de Orca (bot-tool-labels): GitHub, Slack, Linear y Google arriba, los
// servidores MCP remotos y, al final, las apps que Orca conecta con Composio. Sin Supabase. Los logos están en
// public/apps/<logo>.svg (de logos.composio.dev, como en Orca).

export type AppCategory = "coding" | "chat" | "monitoring" | "docs" | "mail" | "sales";

export interface BotApp {
  id: string;
  name: string;
  line: string;
  category: AppCategory;
  logo: string;
  // Cómo se conecta: por `gh` (GitHub), como servidor MCP con su URL, o todavía no.
  route: "gh" | "mcp" | "soon";
  url?: string;
  signIn?: "browser" | "none";
}

export interface ComposioApp {
  id: string;
  name: string;
  line: string;
}

export const APP_CATEGORIES: { id: AppCategory; label: string }[] = [
  { id: "coding", label: "Código" },
  { id: "chat", label: "Chat" },
  { id: "monitoring", label: "Monitoreo" },
  { id: "docs", label: "Docs y proyectos" },
  { id: "mail", label: "Correo y reuniones" },
  { id: "sales", label: "Ventas y soporte" },
];

export const BOT_APPS: BotApp[] = [
  { id: "github", name: "GitHub", line: "Menciones y eventos en issues y PRs", category: "coding", logo: "github", route: "gh" },
  { id: "slack", name: "Slack", line: "Mensajes y menciones", category: "chat", logo: "slack", route: "soon" },
  { id: "linear", name: "Linear", line: "Issues asignados y menciones", category: "docs", logo: "linear", route: "mcp", url: "https://mcp.linear.app/mcp", signIn: "browser" },
  { id: "google", name: "Google", line: "Gmail, Calendar y Drive, como tú", category: "mail", logo: "google", route: "soon" },
  { id: "vercel", name: "Vercel", line: "Revisa deploys y lee sus logs", category: "coding", logo: "vercel", route: "mcp", url: "https://mcp.vercel.com", signIn: "browser" },
  { id: "sentry", name: "Sentry", line: "Investiga errores y los eventos detrás", category: "monitoring", logo: "sentry", route: "mcp", url: "https://mcp.sentry.dev/mcp", signIn: "browser" },
  { id: "datadog", name: "Datadog", line: "Busca logs, métricas y monitores", category: "monitoring", logo: "datadog", route: "mcp", url: "https://mcp.datadoghq.com/v1/mcp", signIn: "browser" },
  { id: "posthog", name: "PostHog", line: "Consulta analítica de producto y feature flags", category: "monitoring", logo: "posthog", route: "mcp", url: "https://mcp.posthog.com/mcp", signIn: "browser" },
  { id: "cloudflare", name: "Cloudflare", line: "Maneja Workers, DNS y el resto de una cuenta", category: "coding", logo: "cloudflare", route: "mcp", url: "https://mcp.cloudflare.com/mcp", signIn: "browser" },
  { id: "neon", name: "Neon", line: "Corre SQL y maneja ramas de Postgres", category: "coding", logo: "neon", route: "mcp", url: "https://mcp.neon.tech/mcp", signIn: "browser" },
  { id: "netlify", name: "Netlify", line: "Publica sitios y revisa sus builds", category: "coding", logo: "netlify", route: "mcp", url: "https://mcp.netlify.com/mcp", signIn: "browser" },
  { id: "gitlab", name: "GitLab", line: "Lee y actualiza issues y merge requests", category: "coding", logo: "gitlab", route: "mcp", url: "https://gitlab.com/api/v4/mcp", signIn: "browser" },
  { id: "context7", name: "Context7", line: "Docs y ejemplos al día de librerías de código", category: "coding", logo: "context7", route: "mcp", url: "https://mcp.context7.com/mcp", signIn: "none" },
  { id: "atlassian", name: "Atlassian", line: "Issues de Jira y páginas de Confluence", category: "docs", logo: "atlassian", route: "mcp", url: "https://mcp.atlassian.com/v2/mcp", signIn: "browser" },
  { id: "notion", name: "Notion", line: "Busca, lee y edita páginas", category: "docs", logo: "notion", route: "mcp", url: "https://mcp.notion.com/mcp", signIn: "browser" },
  { id: "stripe", name: "Stripe", line: "Consulta pagos, clientes y suscripciones", category: "sales", logo: "stripe", route: "mcp", url: "https://mcp.stripe.com", signIn: "browser" },
];

export const COMPOSIO_APPS: ComposioApp[] = [
  { id: "outlook", name: "Outlook", line: "Correo, calendario y contactos" },
  { id: "microsoft_teams", name: "Teams", line: "Chats, canales y reuniones" },
  { id: "hubspot", name: "HubSpot", line: "Contactos, empresas, negocios y tickets" },
  { id: "salesforce", name: "Salesforce", line: "Cuentas, leads y oportunidades" },
  { id: "asana", name: "Asana", line: "Tareas, proyectos y comentarios" },
  { id: "airtable", name: "Airtable", line: "Bases, tablas y registros" },
  { id: "zendesk", name: "Zendesk", line: "Tickets, usuarios y artículos de ayuda" },
  { id: "figma", name: "Figma", line: "Archivos, comentarios y componentes" },
  { id: "dropbox", name: "Dropbox", line: "Archivos y carpetas" },
  { id: "one_drive", name: "OneDrive", line: "Archivos y carpetas" },
  { id: "clickup", name: "ClickUp", line: "Tareas, listas y docs" },
  { id: "monday", name: "Monday", line: "Tableros, ítems y novedades" },
  { id: "intercom", name: "Intercom", line: "Conversaciones, contactos y artículos" },
  { id: "zoom", name: "Zoom", line: "Reuniones, grabaciones y transcripciones" },
  { id: "calendly", name: "Calendly", line: "Eventos, invitados y links de reserva" },
  { id: "trello", name: "Trello", line: "Tableros, listas y tarjetas" },
  { id: "box", name: "Box", line: "Archivos y carpetas" },
  { id: "miro", name: "Miro", line: "Tableros, notas y marcos" },
  { id: "reddit", name: "Reddit", line: "Posts, comentarios y subreddits" },
];

export const appLogo = (logo: string) => `/apps/${logo}.svg`;

// El navegador solo deja abrir pestañas en el mismo clic, y la URL del login tarda (Claude Code la arma): la pestaña se
// abre al tocar, en una página de espera nuestra, y después se lleva al login. Sin «about:blank»: en Windows esa URL la
// abre el sistema y sale «Obtener una aplicación…».
let pendingLoginTab: Window | null = null;
export const openLoginTab = () => {
  pendingLoginTab?.close();
  pendingLoginTab = window.open("/conectando.html", "_blank");
  if (pendingLoginTab) pendingLoginTab.opener = null;
};
export const takeLoginTab = () => {
  const tab = pendingLoginTab && !pendingLoginTab.closed ? pendingLoginTab : null;
  pendingLoginTab = null;
  return tab;
};
export const dropLoginTab = () => takeLoginTab()?.close();

export interface BotConnector {
  id: string;
  url: string;
  // Solo los MCP locales: el comando con que corren (no tienen URL).
  command?: string;
  // Solo los de URL: si Claude Code ya tiene su sesión iniciada.
  auth?: "ok" | "needed" | null;
}

// Qué dice la fila de un conector en el panel: la app conocida, Composio, un MCP local o el host de su URL.
export const connectorLine = (connector: BotConnector, app: BotApp | undefined) => {
  if (connector.id === "composio") return "Las apps que conectaste en Composio";
  if (connector.command) return `Local · ${connector.command}`;
  let base = app?.line ?? "";
  if (!base) {
    try {
      base = new URL(connector.url).host;
    } catch {
      base = connector.url || "Sin dirección";
    }
  }
  if (app?.signIn === "none") return base;
  return connector.auth === "ok" ? `${base} · Sesión iniciada` : base;
};

export interface BotConnectorsResponse {
  connectors: BotConnector[];
  github: string | null;
}

export const botConnectorsKey = (botId: string) => ["bot-conectores", botId] as const;
