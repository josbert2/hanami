# Plugins de Workspaces

Un marketplace de Claude Code con extras para Workspaces. Cada plugin es un plugin normal de Claude Code; lo propio de
Workspaces va en una sección `workspaces` de su `.claude-plugin/plugin.json`, que Claude Code ignora al cargar.

```json
"workspaces": {
  "themes": [
    { "id": "nord", "name": "Nord", "hint": "Gris ártico", "accent": "#88c0d0", "tokens": { "--ground": "#2e3440" } }
  ]
}
```

- `themes`: paletas para el modo oscuro. `tokens` acepta los mismos colores que el editor de temas (`--ground`,
  `--raised`, `--raised-2`, `--card`, `--card-flat`, `--tab-on`, `--hairline`, `--hairline-strong`, `--ink`, `--ink-2`,
  `--dim`, `--dim-3`), solo en `#rrggbb`; lo que falte se calcula. `accent` también va en `#rrggbb`.

Se agrega con `claude plugin marketplace add <esta carpeta>` y se instala desde Ajustes → Plugins.
