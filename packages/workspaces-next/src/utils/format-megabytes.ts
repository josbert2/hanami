const BYTES_PER_MEGABYTE = 1_048_576;

export const formatMegabytes = (bytes: number) => {
  const megabytes = bytes / BYTES_PER_MEGABYTE;
  return `${megabytes < 10 ? megabytes.toFixed(1).replace(".", ",") : Math.round(megabytes)} MB`;
};
