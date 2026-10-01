# Pendientes

## Base de datos para los estados del lens

Hoy el estado está repartido:

- **Agentation:** pedidos, hilos, `tomadoPor`, `estado`, `actividad`.
- **localStorage del navegador, por sitio:**
  - `react-scan-dismissed-mockups-v1`: mockups ocultos.
  - `react-scan-island-opened-mockups-v1`: mockups que ya abrieron la isla.
  - `react-scan-tracked-mockups-v1`: mockups listos que se siguen por id.
- **Nombres de sesión:** `~/.cache/agentation/nombres-sesion/<id>.json`.

La idea es moverlo a una base de datos local, en un solo lugar compartido entre páginas y apps. Así cada pedido y cada mockup tendría su estado completo:

- Enviado → tomado → trabajando → listo → pasado al código / oculto.
- Su historial y su relación con el mockup anterior (`mockupOrigen`).

## Linkear skills

Poder vincular una skill de Claude Code a los pedidos que salen del lens. Por ejemplo:

- Un mockup se arma con la skill de diseño que elijas.
- Un pedido de vacío usa `empty-state`.

Así la sesión que lo recibe la carga sola. Falta definir dónde se elige: en la isla, en el pedido o por proyecto.
