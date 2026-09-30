# desktop-lab

El gemelo de escritorio del mobile-lab. Es la misma app y el mismo servidor (`packages/mobile-lab`), arrancados con `LAB_MODE=desktop` en otro puerto, así lo que se mejora en uno llega al otro.

```sh
pnpm --filter @react-scan/desktop-lab dev   # http://localhost:4341
```

Viewports: HD, Laptop, Escritorio (1440×900), Laptop grande, Full HD y 2K, dentro de un marco de ventana y a escala cuando no entran. Arranca en modo Mouse. Tiene todo lo del mobile-lab: inspeccionar, revisar desborde, consola y red, red y CPU lentas, capturas, anotar y el panel del lens.
