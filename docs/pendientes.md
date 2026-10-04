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

## Kits (hecho, primera versión)

Postgres en Docker (`packages/lens/docker-compose.yml`, `react-scan-lens-db`, puerto 5450). El servidor del lens (`packages/lens/lens-kits.ts`, `/__react-scan/kits`) guarda los kits: skills, comandos, agente, íconos e indicaciones por tipo de pedido (Mockup, Arreglo de UI, Rendimiento, Bug). Se editan en Ajustes → Kits, donde también se crean, renombran y borran. El hook de presencia le pasa el kit a la sesión.

## Estados de los pedidos (hecho)

Tabla `pedidos` en la misma base (`/__react-scan/kits/pedidos`): estado actual e historial de cada pedido o mockup. El hook registra tomado, listo y respondido; la isla registra pasado-al-codigo y oculto. Falta que la isla lea de ahí en vez del localStorage.

## Linkear skills

Poder vincular una skill de Claude Code a los pedidos que salen del lens. Por ejemplo:

- Un mockup se arma con la skill de diseño que elijas.
- Un pedido de vacío usa `empty-state`.

Así la sesión que lo recibe la carga sola. Hecho por proyecto: Ajustes → Kits → «Skills de este proyecto» (tabla `proyecto_skills`, por origen de la página); el hook las suma al kit de cada pedido.
