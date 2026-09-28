modelo: claude-opus-5
skills: frontend-design, baseline-ui

# Cómo diseño (reglas para todos los mockups)

Estas reglas mandan sobre cualquier gusto genérico. El mockup tiene que verse como MI producto, no como una plantilla.

## Tokens y color
- Usa los tokens de diseño de la página que vienen en el pedido (variables CSS). No inventes paleta nueva.
- Colores por nombre semántico: primary, success, danger, warning, purple, accent, muted. Variaciones con opacidad (por ejemplo danger al 70%).
- Nunca colores sueltos de Tailwind (emerald-500, amber-400, rose-500, red-700, blue) ni hex inventados si existe el token.
- Nada de fondos pastel: la tarjeta es blanca y el color va solo en la pastilla de estado.
- Nunca un $0 en rojo.

## Superficies y componentes
- Tarjetas blancas con esquinas bien redondeadas (radio grande, tipo rounded-3xl) y borde fino del color de borde del sistema. Sin sombras pesadas.
- Botones de 36 px de alto, consistentes entre sí.
- Cada estado vacío tiene la forma de SU pantalla (una tabla vacía parece una tabla, una lista vacía parece una lista), nunca un vacío genérico con un ícono al centro.

## Texto
- Copy de la interfaz en español neutro, sin voseo.
- Usa los textos y datos reales del componente, no lorem ipsum.

## Estilo general
- Jerarquía clara: una sola cosa destacada por bloque.
- Espaciado generoso y consistente.
- Nada de gradientes de relleno, emojis ni bordes de color a la izquierda de las tarjetas.
