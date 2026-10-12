const ICON_WIDTH_PX = 96;
const ICON_HEIGHT_PX = 64;

let cachedIcon: string | null = null;

export const recordingDragIcon = () => {
  if (cachedIcon) return cachedIcon;
  const canvas = document.createElement("canvas");
  canvas.width = ICON_WIDTH_PX;
  canvas.height = ICON_HEIGHT_PX;
  const context = canvas.getContext("2d");
  if (context) {
    context.fillStyle = "#18181B";
    context.beginPath();
    context.roundRect(0, 0, ICON_WIDTH_PX, ICON_HEIGHT_PX, 10);
    context.fill();
    context.fillStyle = "#FFFFFF";
    context.beginPath();
    context.moveTo(40, 20);
    context.lineTo(60, 32);
    context.lineTo(40, 44);
    context.closePath();
    context.fill();
  }
  cachedIcon = canvas.toDataURL("image/png");
  return cachedIcon;
};
