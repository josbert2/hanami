import { ANNOTATION_COLORS } from "@/constants";
import { cn } from "@/utils/cn";

interface ColorSwatchesProps {
  value: string;
  onChange: (color: string) => void;
  colors?: string[];
}

export const ColorSwatches = ({ value, onChange, colors = ANNOTATION_COLORS }: ColorSwatchesProps) => (
  <div className="flex flex-wrap items-center gap-1.5">
    {colors.map((color) => (
      <button
        key={color}
        type="button"
        title={color}
        onClick={() => onChange(color)}
        className={cn(
          "size-[22px] rounded-full ring-1 ring-black/15 transition-transform hover:scale-110",
          value.toUpperCase() === color.toUpperCase() && "ring-2 ring-sky-500 ring-offset-2 ring-offset-[var(--surface-menu)]",
        )}
        style={{ background: color }}
      />
    ))}
    <label
      title="Color personalizado"
      className="relative size-[22px] cursor-pointer overflow-hidden rounded-full ring-1 ring-black/15"
      style={{ background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)" }}
    >
      <input type="color" value={value.slice(0, 7)} onChange={(event) => onChange(event.target.value.toUpperCase())} className="absolute inset-0 opacity-0" />
    </label>
  </div>
);
