import { LOFITO_ASSETS_URL } from "~web/constants";

export type LofitoWeatherKind = "rain" | "snow" | "fire";

export interface LofitoScene {
  id: string;
  name: string;
  dayVideo: string;
  nightVideo?: string;
  weatherVideo?: string;
  weatherNightVideo?: string;
  weatherKind?: LofitoWeatherKind;
}

export interface LofitoSet {
  id: string;
  name: string;
  effectIds: Array<string>;
  scenes: Array<LofitoScene>;
}

export interface LofitoEffect {
  id: string;
  name: string;
  url: string;
}

interface SceneVariants {
  night?: string;
  weather?: string;
  weatherNight?: string;
  weatherKind?: LofitoWeatherKind;
}

const toSceneUrl = (scenePath: string) => `${LOFITO_ASSETS_URL}/scenes/${encodeURI(scenePath)}`;

const createScene = (
  id: string,
  name: string,
  dayPath: string,
  variants: SceneVariants = {},
): LofitoScene => ({
  id,
  name,
  dayVideo: toSceneUrl(dayPath),
  nightVideo: variants.night ? toSceneUrl(variants.night) : undefined,
  weatherVideo: variants.weather ? toSceneUrl(variants.weather) : undefined,
  weatherNightVideo: variants.weatherNight ? toSceneUrl(variants.weatherNight) : undefined,
  weatherKind: variants.weather ? (variants.weatherKind ?? "rain") : undefined,
});

const createEffect = (id: string, name: string, fileName: string): LofitoEffect => ({
  id,
  name,
  url: `${LOFITO_ASSETS_URL}/effects/${fileName}`,
});

export const LOFITO_EFFECTS: Array<LofitoEffect> = [
  createEffect("rain_street", "Lluvia en la ciudad", "rain_city.mp3"),
  createEffect("rain_forest", "Lluvia en el bosque", "rain_forest.mp3"),
  createEffect("storm", "Tormenta de verano", "summer_storm.mp3"),
  createEffect("snow", "Ventisca", "snow.mp3"),
  createEffect("wind", "Viento", "wind.mp3"),
  createEffect("fire", "Fogata", "campfire.mp3"),
  createEffect("fireplace", "Chimenea", "fireplace.mp3"),
  createEffect("forest", "Bosque de noche", "forest_night.mp3"),
  createEffect("birds", "Pájaros", "birds.mp3"),
  createEffect("river", "Río", "river.mp3"),
  createEffect("waves", "Olas", "waves.mp3"),
  createEffect("ocean", "Océano", "ocean.mp3"),
  createEffect("underwater", "Bajo el agua", "underwater.mp3"),
  createEffect("city", "Tráfico", "city_traffic.mp3"),
  createEffect("people", "Gente conversando", "people_talk_inside.mp3"),
  createEffect("keyboard", "Teclado", "keyboard.mp3"),
  createEffect("fan", "Ventilador", "fan.mp3"),
  createEffect("space", "Espacio profundo", "deepspace.mp3"),
];

export const LOFITO_SETS: Array<LofitoSet> = [
  {
    id: "seoul",
    name: "Seoul",
    effectIds: ["keyboard", "city", "rain_street"],
    scenes: [
      createScene("seoul-outside", "Afuera", "seoul/outside-day.mp4", {
        night: "seoul/outside-night.mp4",
        weather: "seoul/Outside-day-rain.mp4",
        weatherNight: "seoul/outside-night-rain.mp4",
      }),
      createScene("seoul-inside", "Adentro", "seoul/inside-day.mp4", {
        night: "seoul/inside-night.mp4",
        weather: "seoul/inside-day-rain.mp4",
        weatherNight: "seoul/inside-night-rain.mp4",
      }),
    ],
  },
  {
    id: "green-house",
    name: "Green House",
    effectIds: ["rain_forest", "river", "birds"],
    scenes: [
      createScene("green-house-garden", "Jardín", "green-house/garden-day.mp4", {
        night: "green-house/garden-night.mp4",
        weather: "green-house/garden-day-rain.mp4",
        weatherNight: "green-house/garden-night-rain.mp4",
      }),
    ],
  },
  {
    id: "book-cafe",
    name: "Book Cafe",
    effectIds: ["city", "rain_street", "keyboard"],
    scenes: [
      createScene("book-cafe-outside", "Afuera", "book-cafe/exterior-day.mp4", {
        night: "book-cafe/exterior-night.mp4",
        weather: "book-cafe/exterior-rainy-day.mp4",
        weatherNight: "book-cafe/exterior-rainy-night.mp4",
      }),
      createScene("book-cafe-inside", "Adentro", "book-cafe/interior-sunny-day.mp4", {
        night: "book-cafe/interior-night.mp4",
        weather: "book-cafe/interior-rainy-day.mp4",
        weatherNight: "book-cafe/interior-rainy-night.mp4",
      }),
    ],
  },
  {
    id: "dreaming",
    name: "Am I Dreaming?",
    effectIds: ["keyboard", "space", "underwater"],
    scenes: [
      createScene("dreaming-space", "Espacio", "am_i_dreaming/space.mp4"),
      createScene("dreaming-underwater", "Bajo el agua", "am_i_dreaming/underwater.mp4"),
    ],
  },
  {
    id: "kyoto",
    name: "Kyoto",
    effectIds: ["city", "birds", "river"],
    scenes: [
      createScene("kyoto-street", "Calle", "kyoto/kyoto-street-day.mp4", {
        night: "kyoto/kyoto-street-night.mp4",
      }),
      createScene("kyoto-park", "Parque", "kyoto/kyoto-park-day.mp4", {
        night: "kyoto/kyoto-park-night.mp4",
      }),
    ],
  },
  {
    id: "honolulu",
    name: "Honolulu",
    effectIds: ["keyboard", "storm", "ocean"],
    scenes: [
      createScene("honolulu-inside", "Balcón", "honolulu/inside-day.mp4", {
        night: "honolulu/inside-night.mp4",
        weather: "honolulu/inside-day-rain.mp4",
        weatherNight: "honolulu/inside-night-rain.mp4",
      }),
      createScene("honolulu-outside", "Playa", "honolulu/outside-day.mp4", {
        night: "honolulu/outside-night.mp4",
        weather: "honolulu/outside-day-rain.mp4",
        weatherNight: "honolulu/outside-rain-night.mp4",
      }),
    ],
  },
  {
    id: "cottage",
    name: "Northern Lights",
    effectIds: ["snow", "keyboard", "fireplace"],
    scenes: [
      createScene("cottage-inside", "Adentro", "cottage/cottage-interior-final.mp4", {
        weather: "cottage/cottage-interior-snow.mp4",
        weatherKind: "snow",
      }),
      createScene("cottage-outside", "Afuera", "cottage/cottage-exterior-final.mp4", {
        weather: "cottage/cottage-exterior-snow.mp4",
        weatherKind: "snow",
      }),
    ],
  },
  {
    id: "lofi-desk",
    name: "Lofi Desk",
    effectIds: ["city", "waves", "snow"],
    scenes: [
      createScene("lofi-desk-city", "Ciudad", "study/city-scene.mp4"),
      createScene("lofi-desk-beach", "Playa", "study/beach-scene.mp4"),
      createScene("lofi-desk-snow", "Nieve", "study/snow-scene.mp4", {
        weather: "study/snow-blizzard-scene.mp4",
        weatherKind: "snow",
      }),
    ],
  },
  {
    id: "forest-house",
    name: "Forest House",
    effectIds: ["rain_forest", "birds", "river"],
    scenes: [
      createScene("forest-house-inside", "Adentro", "forest/inside.mp4", {
        weather: "forest/inside-rain.mp4",
      }),
      createScene("forest-house-outside", "Afuera", "forest/outside.mp4", {
        weather: "forest/outside-rain.mp4",
      }),
    ],
  },
  {
    id: "ocean-tales",
    name: "Ocean Tales",
    effectIds: ["ocean", "wind", "storm"],
    scenes: [
      createScene("ocean-tales-inside", "Adentro", "ocean/ocean-tales.mp4", {
        weather: "ocean/ocean-tales-rain.mp4",
      }),
      createScene("ocean-tales-outside", "Afuera", "ocean/ocean-tales-out.mp4", {
        weather: "ocean/ocean-tales-out-rain.mp4",
      }),
    ],
  },
  {
    id: "lofi-cafe",
    name: "Lofi Café",
    effectIds: ["city", "rain_street", "people"],
    scenes: [
      createScene("lofi-cafe-inside", "Adentro", "cafe/inside.mp4", {
        night: "cafe/inside-night.mp4",
        weather: "cafe/inside-rain.mp4",
        weatherNight: "cafe/inside-night-rain.mp4",
      }),
      createScene("lofi-cafe-outside", "Afuera", "cafe/outside.mp4", {
        night: "cafe/outside-night.mp4",
        weather: "cafe/outside-rain.mp4",
        weatherNight: "cafe/outside-night-rain.mp4",
      }),
    ],
  },
  {
    id: "van-life",
    name: "Van Life",
    effectIds: ["fire", "forest", "rain_forest"],
    scenes: [
      createScene("van-life-inside", "Adentro", "van/van.mp4", { weather: "van/van-rain.mp4" }),
      createScene("van-life-outside", "Afuera", "van/van-out.mp4", {
        weather: "van/van-out-fire.mp4",
        weatherKind: "fire",
      }),
    ],
  },
  {
    id: "summer-days",
    name: "Summer Days",
    effectIds: ["storm", "fan", "waves"],
    scenes: [
      createScene("summer-days-inside", "Adentro", "summer/summer.mp4", {
        weather: "summer/summer-rain.mp4",
      }),
      createScene("summer-days-outside", "Afuera", "summer/summer-out.mp4", {
        weather: "summer/summer-out-rain.mp4",
      }),
    ],
  },
  {
    id: "cozy-studio",
    name: "Cozy Studio",
    effectIds: ["keyboard", "rain_street", "fan"],
    scenes: [
      createScene("cozy-studio", "Estudio", "Cozy_Studio/Studio_day.mp4", {
        night: "Cozy_Studio/Studio_night.mp4",
        weather: "Cozy_Studio/Studio_day_rain.mp4",
        weatherNight: "Cozy_Studio/Studio_night_rain.mp4",
      }),
    ],
  },
  {
    id: "art-room",
    name: "Art Room",
    effectIds: ["keyboard", "rain_street", "birds"],
    scenes: [
      createScene("art-room", "Taller", "artroom/day.mp4", {
        night: "artroom/night.mp4",
        weather: "artroom/day-rain.mp4",
        weatherNight: "artroom/night-rain.mp4",
      }),
    ],
  },
  {
    id: "seaside",
    name: "Seaside",
    effectIds: ["waves", "ocean", "wind"],
    scenes: [
      createScene("seaside-room", "Cuarto", "Seaside/day_room.mp4", {
        night: "Seaside/night_room.mp4",
        weather: "Seaside/day_room_rain.mp4",
        weatherNight: "Seaside/night_room_rain.mp4",
      }),
      createScene("seaside-outside", "Afuera", "Seaside/day_outside.mp4", {
        night: "Seaside/night_outside.mp4",
        weather: "Seaside/day_outside_rain.mp4",
        weatherNight: "Seaside/night_outside_rain.mp4",
      }),
    ],
  },
  {
    id: "lake-house",
    name: "Lake House",
    effectIds: ["river", "birds", "rain_forest"],
    scenes: [
      createScene("lake-house-inside", "Adentro", "lake-house/Inside_Day.mp4", {
        night: "lake-house/Inside_Night.mp4",
        weather: "lake-house/Inside_Day_Rain.mp4",
        weatherNight: "lake-house/Inside_Night_Rain.mp4",
      }),
      createScene("lake-house-outside", "Afuera", "lake-house/Outside_Day.mp4", {
        night: "lake-house/outside_night.mp4",
        weather: "lake-house/Outside_Day_Rain.mp4",
        weatherNight: "lake-house/outside_night_rain.mp4",
      }),
    ],
  },
  {
    id: "new-york",
    name: "New York",
    effectIds: ["city", "rain_street", "people"],
    scenes: [
      createScene("new-york-bedroom", "Cuarto", "new-york/bedroom-day.mp4", {
        night: "new-york/bedroom-night.mp4",
        weather: "new-york/bedroom-rainy-day.mp4",
        weatherNight: "new-york/bedroom-rainy-night.mp4",
      }),
      createScene("new-york-central-park", "Central Park", "new-york/central-park-day.mp4", {
        night: "new-york/central-park-night.mp4",
        weather: "new-york/central-park-rainy-day.mp4",
        weatherNight: "new-york/central-park-rainy-night.mp4",
      }),
    ],
  },
  {
    id: "train",
    name: "Train Journey",
    effectIds: ["rain_street", "wind", "keyboard"],
    scenes: [
      createScene("train-city", "Ciudad", "train/city-day.mp4", {
        night: "train/city-night.mp4",
        weather: "train/city-day-rain.mp4",
        weatherNight: "train/city-night-rain.mp4",
      }),
      createScene("train-country", "Campo", "train/country-day.mp4", {
        night: "train/country-night.mp4",
        weather: "train/country-day-rain.mp4",
        weatherNight: "train/country-night-rain.mp4",
      }),
    ],
  },
  {
    id: "tokyo-night",
    name: "Tokyo Night",
    effectIds: ["city", "rain_street", "people"],
    scenes: [
      createScene("tokyo-night-alley", "Callejón", "TokyoNight/Alley.mp4", {
        weather: "TokyoNight/Alley-Rain.mp4",
      }),
      createScene("tokyo-night-ramen", "Ramen", "TokyoNight/RamenShop.mp4", {
        weather: "TokyoNight/RamenShop-Rain.mp4",
      }),
    ],
  },
  {
    id: "in-the-woods",
    name: "In the Woods",
    effectIds: ["forest", "birds", "rain_forest"],
    scenes: [
      createScene("in-the-woods-inside", "Adentro", "inthewoods/inside_sun.mp4", {
        weather: "inthewoods/inside_rain.mp4",
      }),
      createScene("in-the-woods-outside", "Afuera", "inthewoods/outside_sun.mp4", {
        weather: "inthewoods/outside_rain.mp4",
      }),
    ],
  },
  {
    id: "tree-house",
    name: "Tree House",
    effectIds: ["forest", "birds", "rain_forest"],
    scenes: [
      createScene("tree-house", "Casa del árbol", "treehouse/treehouse_day_sun.mp4", {
        night: "treehouse/treehouse_night.mp4",
        weather: "treehouse/treehouse_day_rain.mp4",
        weatherNight: "treehouse/treehouse_night_rain.mp4",
      }),
    ],
  },
  {
    id: "sunset-camping",
    name: "Sunset Camping",
    effectIds: ["fire", "forest", "rain_forest"],
    scenes: [
      createScene("sunset-camping", "Campamento", "Sunset-camping/Sunny.mp4", {
        weather: "Sunset-camping/rainy.mp4",
      }),
    ],
  },
  {
    id: "winter-night",
    name: "Winter Night",
    effectIds: ["snow", "wind", "fireplace"],
    scenes: [
      createScene("winter-night", "Noche de invierno", "WinterNight/winternight.mp4", {
        weather: "WinterNight/winternight_blizzard.mp4",
        weatherKind: "snow",
      }),
    ],
  },
  {
    id: "fuji",
    name: "Fuji",
    effectIds: ["wind", "birds", "river"],
    scenes: [createScene("fuji", "Monte Fuji", "Fuji/Day.mp4", { night: "Fuji/Night.mp4" })],
  },
  {
    id: "dreamy-forest",
    name: "Dreamy Forest",
    effectIds: ["forest", "river", "birds"],
    scenes: [
      createScene("dreamy-forest", "Bosque", "Dreamy_forest/Forest-day.mp4", {
        night: "Dreamy_forest/Forest-night.mp4",
      }),
    ],
  },
  {
    id: "floating",
    name: "Floating",
    effectIds: ["wind", "space", "birds"],
    scenes: [
      createScene("floating", "Isla flotante", "Floating/day.mp4", { night: "Floating/night.mp4" }),
    ],
  },
  {
    id: "slow-garden",
    name: "Slow Garden",
    effectIds: ["birds", "river", "wind"],
    scenes: [
      createScene("slow-garden", "Jardín", "slowgarden/slow-garden-day.mp4", {
        night: "slowgarden/slow-garden-night.mp4",
      }),
    ],
  },
  {
    id: "plane",
    name: "Plane",
    effectIds: ["wind", "people", "keyboard"],
    scenes: [
      createScene("plane", "Avión", "plane/plane-day.mp4", { night: "plane/plane-night.mp4" }),
    ],
  },
  {
    id: "backseat",
    name: "Backseat",
    effectIds: ["rain_street", "city", "wind"],
    scenes: [
      createScene("backseat", "Asiento trasero", "backseat/backseat-night.mp4", {
        weather: "backseat/backseat-night-rain.mp4",
      }),
    ],
  },
  {
    id: "library",
    name: "Library",
    effectIds: ["keyboard", "rain_street", "people"],
    scenes: [
      createScene("library", "Biblioteca", "library/library-norain.mp4", {
        weather: "library/library-rain.mp4",
      }),
    ],
  },
  {
    id: "future",
    name: "Future",
    effectIds: ["space", "keyboard", "city"],
    scenes: [
      createScene("future-bedroom-city", "Cuarto · ciudad", "future/bedroom-city.mp4"),
      createScene("future-bedroom-galaxy", "Cuarto · galaxia", "future/bedroom-galaxy.mp4"),
      createScene("future-desk-city", "Escritorio · ciudad", "future/desk-city.mp4"),
      createScene("future-desk-galaxy", "Escritorio · galaxia", "future/desk-galaxy.mp4"),
    ],
  },
  {
    id: "noise",
    name: "Noise",
    effectIds: ["fan", "wind", "rain_street"],
    scenes: [
      createScene("noise-brown", "Marrón", "noise/brown.mp4"),
      createScene("noise-pink", "Rosa", "noise/pink.mp4"),
      createScene("noise-white", "Blanco", "noise/white.mp4"),
    ],
  },
];

export const findLofitoScene = (sceneId: string | null) => {
  if (!sceneId) return null;
  for (const lofitoSet of LOFITO_SETS) {
    const scene = lofitoSet.scenes.find((setScene) => setScene.id === sceneId);
    if (scene) return { lofitoSet, scene };
  }
  return null;
};
