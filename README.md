<p align="center">
  <img src=".github/assets/hanami-cover.png" alt="Hanami: la ventana de la app con sesiones, chat y lista de tareas, y Mochi al lado" width="100%" />
</p>

<h1 align="center">
  <img src=".github/assets/hanami-icon.png" width="56" height="56" align="absmiddle" alt="" />
  Hanami
</h1>

<p align="center">
  <a href="https://github.com/josbert2/hanami/stargazers"><img src="https://img.shields.io/github/stars/josbert2/hanami?style=flat&label=%E2%98%85&color=2b7bb9" alt="Estrellas" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-2b7bb9?style=flat" alt="Licencia MIT" /></a>
  <img src="https://img.shields.io/badge/Windows%20%7C%20Linux-4c8bf5?style=flat" alt="Windows y Linux" />
</p>

<h3 align="center">Todos tus agentes de código, en una sola ventana.</h3>

<p align="center">
  Open source y local. Trae tus propios agentes: Claude Code, Codex y los que vengan. Cada proyecto es un workspace
  con sus sesiones, agentes, listas de tareas y vistas previas. Sin terminal: cuando un agente te necesita, está a una pestaña.
</p>

<p align="center">
  <a href="https://sync.josbert.dev"><b>Web</b></a> ·
  <a href="https://sync.josbert.dev/downloads"><b>Descargar Hanami</b></a> ·
  <a href="#uso"><b>Levantarlo en local →</b></a>
</p>

---

Corre en tu máquina: un servidor en `:4360` que maneja varios agentes (Claude Code con el
[Claude Agent SDK](https://code.claude.com/docs/en/agent-sdk), Codex y otros) y una interfaz en `:5180`. Las sesiones son las mismas de Claude Code (`~/.claude/projects`): lo que empiezas aquí se
retoma con `claude --resume` y al revés, con tus `CLAUDE.md`, skills, hooks y MCP.

## Galería

<table>
  <tr>
    <td width="50%"><img src=".github/assets/galeria/main.webp" alt="Sesión con plan en curso, pestañas y barra lateral de workspaces" /><br /><sub><b>Sesiones en pestañas</b> · el plan del agente avanza en vivo</sub></td>
    <td width="50%"><img src=".github/assets/galeria/plan.webp" alt="Panel de la lista de tareas con fases y progreso" /><br /><sub><b>Lista de tareas</b> · fases, progreso y lo que está en curso</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/assets/galeria/buscar.webp" alt="Buscador con sesiones recientes y vista previa" /><br /><sub><b>Buscar o ir a…</b> · sesiones, acciones y mensajes con vista previa</sub></td>
    <td width="50%"><img src=".github/assets/galeria/proyectos.webp" alt="Vista de proyectos" /><br /><sub><b>Proyectos</b> · chats que comparten contexto e instrucciones</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/assets/galeria/login.webp" alt="Pantalla de entrada con Mochi" /><br /><sub><b>Entrada</b> · tu cuenta sincroniza entre PCs</sub></td>
    <td width="50%"></td>
  </tr>
</table>

## Qué tiene

- **Workspaces y sesiones:** proyectos agrupados, con modelo, esfuerzo y nivel de acceso propios, y pestañas para
  tener varias sesiones abiertas a la vez.
- **Permisos en tarjetas:** cuando Claude quiere usar una herramienta, aparece una tarjeta para permitir una vez,
  siempre o rechazar.
- **Agentes:** subagentes con nombre, descripción y herramientas, que se eligen por pedido.
- **Listas y planes:** las listas de tareas que escribe Claude salen como checklist interactivo, con progreso y fases.
- **Cola y panel de trabajo:** mensajes en cola mientras Claude trabaja, y un panel con todos los pedidos de todos los
  workspaces (en curso, esperándote, terminados, con error).
- **Terminal y vista previa:** la app del proyecto en un iframe y sus terminales al lado.
- **Mockups, pizarra y artefactos:** piezas que Claude arma para ver al lado del chat.
- **Mochi:** una mascota que muestra el estado de cada sesión en la barra lateral y en la isla flotante.
- **Apariencia:** temas, vidrio, fondos, fuentes, sonidos y barra de uso del plan.
- **Sincronización:** preferencias, agentes y notas entre PCs (`packages/lens-sync`, Node + MySQL).

## Paquetes

| Paquete | Qué es |
|---|---|
| `packages/workspaces` | El servidor (`:4360`): sesiones, permisos, eventos, API |
| `packages/workspaces-next` | La interfaz en Vite + React + TypeScript (`:5180`) |
| `packages/workspaces-desktop` | App de Windows (Tauri) que abre la interfaz |
| `packages/workspaces-linux` | App de Linux (Electron) |
| `packages/lens-sync` | Backend de sincronización entre PCs |
| `packages/lens` | Inspector visual para React (sobre el motor de react-scan) |
| `packages/mockups` | Historial de mockups por workspace |
| `packages/doop` | Lienzo de diseño en vivo con Claude |
| `packages/captura` | App de captura y grabación |

## Uso

Necesitas Node 22+, pnpm y Claude Code con sesión iniciada.

```sh
pnpm install
pnpm --filter @react-scan/workspaces dev        # servidor, http://localhost:4360
pnpm --filter @react-scan/workspaces-next dev   # interfaz, http://localhost:5180
```

Los datos se guardan en `~/.config/react-scan-lens`.

## Origen

Nació como fork de [react-scan](https://github.com/aidenybai/react-scan) (MIT, Aiden Bai y Million Software). El
paquete `packages/scan` sigue siendo react-scan; ver [LICENSE](LICENSE).
