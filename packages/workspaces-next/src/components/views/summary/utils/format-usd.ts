export const formatUsd = (value: number) => `US$ ${value.toLocaleString("es", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
