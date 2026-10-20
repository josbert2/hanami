# Luces Govee

Integración de las luces Govee con Workspaces. Está en **Ajustes → Integraciones → Luces Govee** (Workspaces Next, `localhost:5180`).

Hace dos cosas:

1. **Seguir las sesiones:** las luces cambian según lo que hace Claude.
2. **Reaccionar al sonido:** para jugar. Cada disparo o explosión del audio del PC hace un flash en las luces.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `govee.mjs` | Módulo del servidor (4360): config, API en la nube, estados de las sesiones y arranque del proceso de sonido |
| `govee-sound.py` | Proceso de Windows: escucha el audio y manda los flashes por LAN |
| `server.mjs` | Rutas `/api/govee*` y el hook en `broadcast()` para los eventos `run` |
| `../workspaces-next/src/components/settings/integrations/govee-group.tsx` | La tarjeta de Ajustes |
| `~/.config/react-scan-lens/govee.json` | Config guardada (permisos 600; incluye la API key, fuera de los ajustes que se sincronizan) |
| `C:\Users\Jos\.govee-sound\` | venv de Python en Windows, copia del script y archivo pid |

## 1. Seguir las sesiones (API en la nube)

- Usa `https://openapi.api.govee.com/router/api/v1` con el header `Govee-API-Key`.
- La key se pide en la app **Govee Home** del celular: Perfil → ⚙️ → *Apply for API Key*. Llega por correo.
- Estados:
  - **Trabajando:** azul mientras alguna sesión corre.
  - **Te espera:** ámbar con 3 pulsos cuando pide un permiso o hace una pregunta.
  - **Terminó:** verde durante 3 s (6 s si es un efecto).
- Cada estado puede usar un **color fijo** o un **efecto** (las escenas de Govee, `lightScene`). Las escenas son distintas en cada luz; la que no tiene ese efecto usa el color.
- **Volver al original:** antes del primer cambio lee el estado de cada luz (`/device/state`: encendido, brillo, color o temperatura). Al terminar lo restaura. Una escena o el modo música no se pueden leer, así que vuelve el color base.
- Prioridad entre sesiones: te espera > trabajando > terminó > normal.
- **Límite:** unas 10.000 llamadas al día por cuenta. Un ciclo de sesión gasta unas 8 llamadas por luz, así que conviene elegir solo las luces del PC.

### Rutas

| Ruta | Para qué |
| --- | --- |
| `GET /api/govee` | Estado (la key nunca se devuelve, solo `••••` y los últimos 4 caracteres) |
| `PATCH /api/govee` | Guarda cambios; si viene una key nueva, primero la prueba contra Govee |
| `GET /api/govee/devices` | Luces de la cuenta que aceptan color |
| `GET /api/govee/effects` | Escenas de las luces elegidas, con en cuántas existe cada una |
| `POST /api/govee/test` | Botón *Probar* (`{ state }`) |
| `GET /api/govee/sound` | Lo que lee `govee-sound.py` cada 2 s |
| `POST /api/govee/sound/status` | Latido del proceso de sonido: dispositivo que escucha, salidas disponibles, luces por LAN |

## 2. Reaccionar al sonido (LAN)

- Corre en **Windows** porque WSL (en modo NAT) no puede escuchar el audio de Windows ni llegar al multicast de la red local.
- El interruptor de Ajustes lo arranca: `govee.mjs` copia el script a `C:\Users\<user>\.govee-sound\` y lo ejecuta con su venv. Al apagarlo, el script lo ve en su siguiente consulta, devuelve las luces a su estado y se cierra.
- **Audio:** captura con WASAPI loopback (`pyaudiowpatch`). El selector *Escuchar* elige la salida: *Por defecto de Windows* (sigue los cambios en vivo) o un dispositivo fijo.
- **Detección:** compara la energía de cada bloque de 10 ms con una *línea base* que baja rápido y sube lento. Así, en una ráfaga cada bala resalta contra el silencio entre tiros. La sensibilidad va de 1 a 10.
- **Flash:**
  - Primer tiro: color del flash al 100 %.
  - En una ráfaga: un comando por bala, alternando el brillo entre 100 y 45 %.
  - Con 150 ms sin tiros: vuelve al estado original de la luz.
  - Nunca manda más de un comando cada 60 ms. Si se manda más rápido, las tiras se saturan y se apagan.
- **Protocolo LAN de Govee (UDP):**
  - Búsqueda: `scan` al multicast `239.255.255.250:4001`.
  - Respuestas: llegan al puerto `4002`.
  - Comandos: van al puerto `4003` de cada luz (`colorwc`, `brightness`, `turn`, `devStatus`).
- La búsqueda sale por la interfaz que llega al router (`IP_MULTICAST_IF`). Sin eso salía por los adaptadores virtuales de VirtualBox (192.168.56.x) y ninguna luz respondía.
- **Una sola instancia:** cada proceso nuevo cierra al anterior con el archivo pid, y si el servidor no responde durante 15 s el proceso se cierra solo. Cuando el servidor se reinicia, WSL deja vivo el proceso de Windows, y así se juntaron 4 escuchando a la vez.
- Mientras está prendido, las luces **no** siguen a las sesiones, para que no se peleen.

## 3. Tus luces, modos y pantallas

- **Tarjetas por luz** (`govee-light-card.tsx`), como en Govee Home: color actual, brillo, encendida/apagada/sin conexión. Desde cada una se puede:
  - prender y apagar;
  - cambiar el color (se manda al soltar el selector, para no gastar el límite);
  - elegir un modo o una escena de Govee;
  - cambiar el brillo.
- **Modos propios** (Chill, Gaming, Lectura, Cine y Fiesta). Se editan en *Modo para todas → Editar* (`govee-presets-editor.tsx`) y se guardan en `govee.json` (`presets`). Cada modo tiene:
  - un nombre;
  - un tipo: color, blanco (2700–6500 K) o escena de Govee, con un color de respaldo para las luces que no tienen esa escena;
  - el brillo de las luces;
  - opcionalmente, el brillo de las **pantallas**.
  - *Restaurar* vuelve a los modos de fábrica.
- **Pantallas** (`screens.py` + `screens.mjs`, tarjeta `screens-card.tsx`):
  - Brillo de los monitores externos por **DDC/CI** (librería `monitorcontrol`, en el mismo venv).
  - Windows tarda unos 25 s en encontrar los monitores, así que el proceso se queda vivo: los busca una vez y después cambia el brillo al instante.
  - Protocolo: un comando JSON por línea en stdin, una respuesta por línea en stdout.
  - Rutas: `GET /api/screens`, `POST /api/screens/brightness` (`{ value, indexes? }`), `POST /api/screens/refresh`.
  - Monitores detectados: Legion Y25-25, FI25F (AORUS) y SAMSUNG.

## Requisitos

En **Govee Home**, para cada luz:

1. Conectarla al **WiFi de 2.4 GHz**. Por Bluetooth solo, la API la ve *offline*.
2. Activar **LAN Control** (necesario para el modo sonido).

En **Windows**:

- Red en perfil **Privado** y regla de firewall para recibir UDP en el 4002 (PowerShell como administrador):
  ```powershell
  Set-NetConnectionProfile -Name "Red" -NetworkCategory Private
  New-NetFirewallRule -DisplayName "Govee LAN" -Direction Inbound -Protocol UDP -LocalPort 4002 -Action Allow
  ```
- El venv de Python, una sola vez:
  ```powershell
  cd $HOME\.govee-sound; python -m venv venv; .\venv\Scripts\python.exe -m pip install pyaudiowpatch numpy monitorcontrol
  ```

## Estado (2026-10-12)

- Funcionan por LAN: **5 metros pc 1** (H61A2, 192.168.100.131) y **3 metros cama** (H61A0, 192.168.100.130).
- **5 metros escritorio** (H61A2) sigue offline: falta reconectarla al WiFi.
- Hay 14 luces elegidas en Ajustes (incluidas cocina y cuarto). Para no gastar el límite de la nube, conviene dejar solo las del PC.
