# Lens (escritorio)

App de escritorio hecha con Tauri 2 (Rust + la misma interfaz web). Al abrirse levanta lo que no esté corriendo:

- Agentation en `:4747` (`npx agentation-mcp server`)
- El lens en `:4330` (playground, mockups, galería, biblioteca y las APIs de Claude)
- El mobile-lab en `:4340`
- Workspaces en `:4360` (sesiones de Claude por proyecto, sin terminal; primer botón del dock)

y lo junta en una ventana con barra lateral. Al cerrarla solo detiene lo que levantó ella; lo que ya estaba corriendo sigue.

```sh
pnpm --filter @react-scan/desktop dev
```

La primera compilación de Rust tarda varios minutos y ocupa unos 2 GB en `src-tauri/target`. Después recompila en segundos.

Los logs de cada servidor quedan en `/tmp/lens-desktop-<servicio>.log`.
