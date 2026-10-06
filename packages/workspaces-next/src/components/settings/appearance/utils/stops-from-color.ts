// One color made into the three stops: deep, icy highlight, the color itself.
export const stopsFromColor = (color: string) => [`color-mix(in oklch, ${color} 75%, black)`, `color-mix(in oklch, ${color} 25%, white)`, color];
