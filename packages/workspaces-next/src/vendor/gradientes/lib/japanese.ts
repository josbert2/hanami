// @ts-nocheck
import { hexToOklab, hexToRgb, luminance } from './color';

// Colores tradicionales japoneses (kanji, romaji, nombre en inglés y hex).
export interface NamedColor { k: string; r: string; e: string; x: string }

export const JAPANESE_COLORS: NamedColor[] = [
  { k: "胡粉色", r: "GOFUN-IRO", e: "SHELL WHITE", x: '#FFFFFC' },
  { k: "生成り色", r: "KINARI-IRO", e: "UNBLEACHED SILK", x: '#FBFAF5' },
  { k: "象牙色", r: "ZOUGE-IRO", e: "IVORY", x: '#F8F4E6' },
  { k: "月白", r: "GEPPAKU", e: "MOON WHITE", x: '#EAF4FC' },
  { k: "藍白", r: "AIJIRO", e: "INDIGO WHITE", x: '#EBF6F7' },
  { k: "白鼠", r: "SHIRONEZU", e: "WHITE GREY", x: '#DCDDDD' },
  { k: "絹鼠", r: "KINU-NEZU", e: "SILK GREY", x: '#DDDDD6' },
  { k: "白霞", r: "SHIROKASUMI", e: "WHITE HAZE", x: '#CDD3D9' },
  { k: "月霞", r: "TSUKIKASUMI", e: "MOON HAZE", x: '#DDDBE0' },
  { k: "桜色", r: "SAKURA-IRO", e: "CHERRY BLOSSOM", x: '#FEF4F4' },
  { k: "薄桜", r: "USUZAKURA", e: "PALE CHERRY", x: '#FDEFF2' },
  { k: "撫子色", r: "NADESHIKO-IRO", e: "PINK DIANTHUS", x: '#EEBBCB' },
  { k: "鴇色", r: "TOKI-IRO", e: "IBIS PINK", x: '#F4B3C2' },
  { k: "桃色", r: "MOMO-IRO", e: "PEACH PINK", x: '#F09199' },
  { k: "珊瑚色", r: "SANGO-IRO", e: "CORAL", x: '#F5B1AA' },
  { k: "紅梅色", r: "KOUBAI-IRO", e: "RED PLUM", x: '#F2A0A1' },
  { k: "薄紅", r: "USUBENI", e: "PALE CRIMSON", x: '#F0908D' },
  { k: "薄紅藤", r: "USU-BENI-FUJI", e: "PALE CRIMSON WISTERIA", x: '#D6BBC6' },
  { k: "韓紅", r: "KARAKURENAI", e: "DEEP CRIMSON", x: '#E95464' },
  { k: "紅色", r: "BENI-IRO", e: "CRIMSON", x: '#D7003A' },
  { k: "茜色", r: "AKANE-IRO", e: "MADDER RED", x: '#B7282E' },
  { k: "真紅", r: "SHINKU", e: "DEEP RED", x: '#A22041' },
  { k: "臙脂", r: "ENJI", e: "DARK RED", x: '#B94047' },
  { k: "蘇芳", r: "SUOU", e: "SAPPANWOOD", x: '#9E3D3F' },
  { k: "小豆色", r: "AZUKI-IRO", e: "ADZUKI BEAN", x: '#96514D' },
  { k: "海老茶", r: "EBICHA", e: "SHRIMP BROWN", x: '#773C30' },
  { k: "朱色", r: "SHU-IRO", e: "VERMILION", x: '#EB6101' },
  { k: "柿色", r: "KAKI-IRO", e: "PERSIMMON", x: '#ED6D3D' },
  { k: "橙色", r: "DAIDAI-IRO", e: "BITTER ORANGE", x: '#EE7800' },
  { k: "肉桂色", r: "NIKKEI-IRO", e: "CINNAMON", x: '#D2691E' },
  { k: "琥珀色", r: "KOHAKU-IRO", e: "AMBER", x: '#BF783A' },
  { k: "黄土色", r: "OUDO-IRO", e: "OCHRE", x: '#C39143' },
  { k: "山吹色", r: "YAMABUKI-IRO", e: "KERRIA GOLD", x: '#F8B500' },
  { k: "向日葵色", r: "HIMAWARI-IRO", e: "SUNFLOWER", x: '#FCC800' },
  { k: "黄檗色", r: "KIHADA-IRO", e: "CORK TREE YELLOW", x: '#FEF263' },
  { k: "淡黄", r: "TANKOU", e: "PALE YELLOW", x: '#F8E58C' },
  { k: "鳥の子色", r: "TORINOKO-IRO", e: "EGGSHELL", x: '#FFF1CF' },
  { k: "亜麻色", r: "AMA-IRO", e: "FLAX", x: '#D6C6AF' },
  { k: "利休白茶", r: "RIKYU-SHIROCHA", e: "RIKYU PALE BROWN", x: '#C8BFAE' },
  { k: "胡桃色", r: "KURUMI-IRO", e: "WALNUT", x: '#A86F4C' },
  { k: "焦茶", r: "KOGECHA", e: "DARK BROWN", x: '#6F4B3E' },
  { k: "栗色", r: "KURI-IRO", e: "CHESTNUT", x: '#762F07' },
  { k: "煤竹色", r: "SUSUTAKE-IRO", e: "SOOTY BAMBOO", x: '#5A544B' },
  { k: "黄緑", r: "KIMIDORI", e: "YELLOW GREEN", x: '#A7C636' },
  { k: "若草色", r: "WAKAKUSA-IRO", e: "YOUNG GRASS", x: '#C3D825' },
  { k: "萌黄", r: "MOEGI", e: "SPROUT GREEN", x: '#AACF53' },
  { k: "柳色", r: "YANAGI-IRO", e: "WILLOW", x: '#A8C97F' },
  { k: "白緑", r: "BYAKUROKU", e: "PALE GREEN", x: '#D6E9CA' },
  { k: "若竹色", r: "WAKATAKE-IRO", e: "YOUNG BAMBOO", x: '#68BE8D' },
  { k: "常磐色", r: "TOKIWA-IRO", e: "EVERGREEN", x: '#007B43' },
  { k: "千歳緑", r: "CHITOSE-MIDORI", e: "PINE GREEN", x: '#316745' },
  { k: "松葉色", r: "MATSUBA-IRO", e: "PINE NEEDLE", x: '#839B5C' },
  { k: "老竹色", r: "OITAKE-IRO", e: "AGED BAMBOO", x: '#6B7F59' },
  { k: "柳鼠", r: "YANAGI-NEZU", e: "WILLOW GREY", x: '#9FAF9F' },
  { k: "青白橡", r: "AOSHIRO-TSURUBAMI", e: "PALE OAK", x: '#A5B7A5' },
  { k: "錆御納戸", r: "SABI-ONANDO", e: "RUSTED STOREROOM", x: '#5B6F57' },
  { k: "苔色", r: "KOKE-IRO", e: "MOSS", x: '#69821B' },
  { k: "鶯色", r: "UGUISU-IRO", e: "NIGHTINGALE", x: '#928C36' },
  { k: "海松色", r: "MIRU-IRO", e: "SEAWEED", x: '#726D40' },
  { k: "青磁色", r: "SEIJI-IRO", e: "CELADON", x: '#7EBEA5' },
  { k: "瓶覗", r: "KAMENOZOKI", e: "GLIMPSE OF INDIGO", x: '#A2D7DD' },
  { k: "水色", r: "MIZU-IRO", e: "WATER", x: '#BCE2E8' },
  { k: "空色", r: "SORA-IRO", e: "SKY", x: '#A0D8EF' },
  { k: "白縹", r: "SHIRAHANADA", e: "PALE HANADA", x: '#D6EAF3' },
  { k: "浅葱色", r: "ASAGI-IRO", e: "PALE BLUE GREEN", x: '#00A3AF' },
  { k: "納戸色", r: "NANDO-IRO", e: "STOREROOM BLUE", x: '#008899' },
  { k: "縹色", r: "HANADA-IRO", e: "LIGHT INDIGO", x: '#007BBB' },
  { k: "群青色", r: "GUNJOU-IRO", e: "ULTRAMARINE", x: '#4C6CB3' },
  { k: "瑠璃色", r: "RURI-IRO", e: "LAPIS", x: '#1E50A2' },
  { k: "藍色", r: "AI-IRO", e: "INDIGO", x: '#274A78' },
  { k: "紺色", r: "KON-IRO", e: "NAVY", x: '#223A70' },
  { k: "勝色", r: "KACHI-IRO", e: "SAMURAI INDIGO", x: '#181B3A' },
  { k: "藤色", r: "FUJI-IRO", e: "WISTERIA", x: '#B28FCE' },
  { k: "藤紫", r: "FUJIMURASAKI", e: "WISTERIA PURPLE", x: '#A59ACA' },
  { k: "菫色", r: "SUMIRE-IRO", e: "VIOLET", x: '#7058A3' },
  { k: "桔梗色", r: "KIKYOU-IRO", e: "BELLFLOWER", x: '#5654A2' },
  { k: "江戸紫", r: "EDOMURASAKI", e: "EDO PURPLE", x: '#745399' },
  { k: "紫紺", r: "SHIKON", e: "DARK PURPLE", x: '#460E44' },
  { k: "濃紫", r: "KOIMURASAKI", e: "DEEP PURPLE", x: '#3B1E4A' },
  { k: "茄子紺", r: "NASUKON", e: "AUBERGINE", x: '#824880' },
  { k: "古代紫", r: "KODAIMURASAKI", e: "ANCIENT PURPLE", x: '#895B8A' },
  { k: "半色", r: "HASHITA-IRO", e: "IN-BETWEEN PURPLE", x: '#A69ABD' },
  { k: "藤紙", r: "FUJIGAMI", e: "WISTERIA PAPER", x: '#D4CEDB' },
  { k: "梅煙", r: "UMEKEMURI", e: "PLUM SMOKE", x: '#BEB6C4' },
  { k: "茄子霞", r: "NASUKASUMI", e: "AUBERGINE HAZE", x: '#AEA4B4' },
  { k: "深梅鼠", r: "FUKAUMENEZUMI", e: "DEEP PLUM GREY", x: '#84788B' },
  { k: "夜紫", r: "YORUMURASAKI", e: "NIGHT PURPLE", x: '#3C3044' },
  { k: "夕寺鼠", r: "YUUDERA-NEZUMI", e: "DUSK TEMPLE GREY", x: '#6A6070' },
  { k: "銀鼠", r: "GIN-NEZU", e: "SILVER GREY", x: '#AFAFB0' },
  { k: "藤鼠", r: "FUJI-NEZUMI", e: "WISTERIA GREY", x: '#B0A8B8' },
  { k: "茶鼠", r: "CHANEZUMI", e: "TEA GREY", x: '#A99E93' },
  { k: "鳩羽鼠", r: "HATOBA-NEZU", e: "DOVE GREY", x: '#9E8B8E' },
  { k: "利休鼠", r: "RIKYU-NEZU", e: "RIKYU GREY", x: '#888E7E' },
  { k: "源氏鼠", r: "GENJI-NEZU", e: "GENJI GREY", x: '#888084' },
  { k: "煙鼠", r: "KEMURI-NEZUMI", e: "SMOKE GREY", x: '#807870' },
  { k: "鈍色", r: "NIBI-IRO", e: "DULL GREY", x: '#727171' },
  { k: "墨鼠", r: "SUMINEZUMI", e: "INK GREY", x: '#707070' },
  { k: "紅消鼠", r: "BENIKESHI-NEZUMI", e: "QUENCHED CRIMSON GREY", x: '#524748' },
  { k: "消炭色", r: "KESHIZUMI-IRO", e: "CHARCOAL", x: '#524E4D' },
  { k: "天草黒", r: "AMAKUSA-GURO", e: "AMAKUSA BLACK", x: '#36363B' },
  { k: "墨色", r: "SUMI-IRO", e: "INK BLACK", x: '#1C1C1C' },
  { k: "黒", r: "KURO", e: "BLACK", x: '#0D0D0D' },
];

export type Family = 'Grey' | 'Red' | 'Yellow' | 'Green' | 'Blue' | 'Purple' | 'Brown';
export const FAMILIES: Family[] = ['Grey', 'Red', 'Yellow', 'Green', 'Blue', 'Purple', 'Brown'];

function hsl(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

/** Familia por tono, saturación y luz. */
export function familyOf(hex: string): Family {
  const [h, s, l] = hsl(hex);
  if (s < 0.13) return 'Grey';
  if (h >= 12 && h < 48 && l < 0.62 && s < 0.72) return 'Brown';
  if (h >= 255 && h < 330) return 'Purple';
  if (h >= 48 && h < 170) return h < 68 && l > 0.5 ? 'Yellow' : 'Green';
  if (h >= 170 && h < 255) return 'Blue';
  return 'Red';
}

const contrast = (a: string, b: string) => {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

/** Nivel WCAG del mejor contraste con texto oscuro o blanco. */
export function contrastGrade(hex: string) {
  const c = Math.max(contrast(hex, '#2A2622'), contrast(hex, '#FFFFFF'));
  return c >= 7 ? 'AAA' : c >= 4.5 ? 'AA' : 'A';
}

const labs = JAPANESE_COLORS.map((c) => hexToOklab(c.x));
const byHex = new Map(JAPANESE_COLORS.map((c) => [c.x, c]));

/** El color con ese hex exacto o, si no está en la lista, el más cercano en OKLab. */
export function nearestName(hex: string): NamedColor {
  const exact = byHex.get(hex.toUpperCase());
  if (exact) return exact;
  const [L, a, b] = hexToOklab(hex);
  let best = 0, bestD = Infinity;
  labs.forEach(([L2, a2, b2], i) => {
    const d = (L - L2) ** 2 + (a - a2) ** 2 + (b - b2) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  });
  return JAPANESE_COLORS[best];
}
