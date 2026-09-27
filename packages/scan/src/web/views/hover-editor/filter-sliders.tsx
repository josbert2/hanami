interface FilterSlidersProps {
  filter: string;
  onChange: (filter: string) => void;
}

interface FilterDefinition {
  name: string;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  defaultValue: number;
}

interface FilterFunction {
  name: string;
  argument: string;
}

const FILTER_DEFINITIONS: Array<FilterDefinition> = [
  { name: "blur", label: "Blur", min: 0, max: 20, step: 0.5, unit: "px", defaultValue: 0 },
  { name: "contrast", label: "Contrast", min: 0, max: 200, step: 1, unit: "%", defaultValue: 100 },
  {
    name: "brightness",
    label: "Brightness",
    min: 0,
    max: 200,
    step: 1,
    unit: "%",
    defaultValue: 100,
  },
  { name: "saturate", label: "Saturate", min: 0, max: 200, step: 1, unit: "%", defaultValue: 100 },
  { name: "invert", label: "Invert", min: 0, max: 100, step: 1, unit: "%", defaultValue: 0 },
  { name: "grayscale", label: "Grayscale", min: 0, max: 100, step: 1, unit: "%", defaultValue: 0 },
  { name: "sepia", label: "Sepia", min: 0, max: 100, step: 1, unit: "%", defaultValue: 0 },
];

const FILTER_FUNCTION_PATTERN = /([a-z-]+)\(([^()]*(?:\([^()]*\)[^()]*)*)\)/gi;

const parseFilterFunctions = (filter: string): Array<FilterFunction> =>
  filter === "none"
    ? []
    : Array.from(filter.matchAll(FILTER_FUNCTION_PATTERN), (match) => ({
        name: match[1],
        argument: match[2].trim(),
      }));

const toSliderValue = (filterDefinition: FilterDefinition, argument: string) => {
  const number = Number.parseFloat(argument);
  if (Number.isNaN(number)) return filterDefinition.defaultValue;
  if (filterDefinition.unit === "%" && !argument.endsWith("%")) return number * 100;
  return number;
};

const getFillPercent = (filterDefinition: FilterDefinition, value: number) =>
  ((value - filterDefinition.min) / (filterDefinition.max - filterDefinition.min)) * 100;

export const FilterSliders = ({ filter, onChange }: FilterSlidersProps) => {
  const filterFunctions = parseFilterFunctions(filter);
  const readValue = (filterDefinition: FilterDefinition) => {
    const filterFunction = filterFunctions.find(
      (candidate) => candidate.name === filterDefinition.name,
    );
    return filterFunction
      ? toSliderValue(filterDefinition, filterFunction.argument)
      : filterDefinition.defaultValue;
  };

  const updateFilter = (changedDefinition: FilterDefinition, nextValue: number) => {
    const knownNames = new Set(FILTER_DEFINITIONS.map((filterDefinition) => filterDefinition.name));
    const preservedFunctions = filterFunctions
      .filter((filterFunction) => !knownNames.has(filterFunction.name))
      .map((filterFunction) => `${filterFunction.name}(${filterFunction.argument})`);
    const sliderFunctions = FILTER_DEFINITIONS.map((filterDefinition) => {
      const value =
        filterDefinition === changedDefinition ? nextValue : readValue(filterDefinition);
      return value === filterDefinition.defaultValue
        ? null
        : `${filterDefinition.name}(${value}${filterDefinition.unit})`;
    }).filter((filterFunction): filterFunction is string => filterFunction !== null);
    const nextFilter = [...sliderFunctions, ...preservedFunctions].join(" ");
    onChange(nextFilter || "none");
  };

  return (
    <div className="flex flex-col gap-4 py-1">
      {FILTER_DEFINITIONS.map((filterDefinition) => {
        const value = readValue(filterDefinition);
        return (
          <label
            key={filterDefinition.name}
            className="grid grid-cols-[96px_1fr] items-center gap-3 text-[13px]"
          >
            <span>{filterDefinition.label}</span>
            <input
              type="range"
              min={filterDefinition.min}
              max={filterDefinition.max}
              step={filterDefinition.step}
              value={value}
              title={`${value}${filterDefinition.unit}`}
              onInput={(event) => updateFilter(filterDefinition, Number(event.currentTarget.value))}
              className="hover-editor-range"
              style={{ "--range-fill": `${getFillPercent(filterDefinition, value)}%` }}
            />
          </label>
        );
      })}
    </div>
  );
};
