export interface BackgroundPreset {
  value: string;
  color?: string;
  blend?: string;
}

const CONIC_SHINE_LAYERS =
  "conic-gradient(from 180deg at 50% 50%, #000000 0deg, rgba(255, 255, 255, 0.72) 16.88deg, #000000 88.12deg, rgba(255, 255, 255, 0.72) 151.87deg, #000000 225deg, rgba(255, 255, 255, 0.72) 288.75deg, #000000 360deg), conic-gradient(from 180deg at 50% 50%, #000000 0deg, #FFFFFF 30deg, #000000 95.62deg, #FFFFFF 168.75deg, #000000 228.75deg, #FFFFFF 285deg, #000000 360deg)";

const PASTEL_MESH_LAYERS =
  "linear-gradient(123.35deg, #EBF3D0 0%, rgba(235, 243, 208, 0) 18.4%), radial-gradient(29.9% 70.94% at 44.25% 86.96%, #DC8DDC 0%, rgba(220, 141, 220, 0) 100%), radial-gradient(33.83% 53.57% at 35.87% 100%, #DC8DDC 0%, rgba(220, 141, 220, 0) 100%), radial-gradient(42.66% 49.72% at 45.56% 44.65%, #CBADEB 0%, rgba(194, 166, 241, 0) 100%), linear-gradient(134.59deg, #CDF9E8 20.63%, rgba(205, 249, 232, 0) 47.84%), linear-gradient(216.44deg, rgba(192, 169, 240, 0) -16.52%, #C0A9F0 -1.04%, rgba(192, 169, 240, 0) 16.99%), linear-gradient(128.53deg, rgba(192, 169, 240, 0) 28.63%, #C0A9F0 38.5%, rgba(192, 169, 240, 0) 50.26%), radial-gradient(40.75% 97.37% at 90.75% 40.15%, #FFFDB1 0%, #FEE4BF 34.46%, #F0BDD0 69.5%, rgba(255, 129, 38, 0) 100%)";

// Background presets from CSS Pro's visual editor, in its original order.
export const BACKGROUND_PRESETS: Array<BackgroundPreset> = [
  { value: "linear-gradient(43deg, #4158D0 0%, #C850C0 46%, #FFCC70 100%)", color: "#4158D0" },
  { value: "linear-gradient(160deg, #0093E9 0%, #80D0C7 100%)", color: "#0093E9" },
  { value: "linear-gradient(45deg, #FA8BFF 0%, #2BD2FF 52%, #2BFF88 90%)", color: "#FA8BFF" },
  { value: "linear-gradient(0deg, #08AEEA 0%, #2AF598 100%)", color: "#08AEEA" },
  { value: "linear-gradient(220.55deg, #C5EDF5 0%, #4A879A 100%)" },
  { value: "linear-gradient(19deg, #21D4FD 0%, #B721FF 100%)", color: "#21D4FD" },
  { value: "linear-gradient(147deg, #FFE53B 0%, #FF2525 74%)", color: "#FFE53B" },
  { value: "linear-gradient(90deg, #74EBD5 0%, #9FACE6 100%)", color: "#74EBD5" },
  { value: "linear-gradient(rgb(185, 70, 108), rgb(227, 181, 196))" },
  { value: "linear-gradient(rgb(255, 128, 0), rgb(255, 179, 102))" },
  { value: "linear-gradient(rgb(253, 220, 53), rgb(254, 237, 154))" },
  { value: "linear-gradient(rgb(200, 223, 83), rgb(227, 239, 169))" },
  { value: "linear-gradient(rgb(67, 172, 32), rgb(118, 223, 83))" },
  { value: "linear-gradient(rgb(32, 172, 172), rgb(83, 223, 223))" },
  { value: "linear-gradient(rgb(83, 165, 223), rgb(169, 210, 239))" },
  { value: "linear-gradient(rgb(57, 81, 198), rgb(136, 150, 221))" },
  { value: "linear-gradient(rgb(69, 34, 119), rgb(144, 97, 209))" },
  { value: "linear-gradient(rgb(226, 29, 209), rgb(243, 165, 237))" },
  { value: "linear-gradient(rgb(232, 74, 140), rgb(243, 165, 197))" },
  { value: "linear-gradient(rgb(29, 184, 195), rgb(245, 112, 174))" },
  { value: "linear-gradient(rgb(255, 91, 87), rgb(170, 228, 215))" },
  { value: "linear-gradient(rgb(254, 190, 88), rgb(222, 43, 174))" },
  { value: "linear-gradient(rgb(79, 191, 201), rgb(224, 56, 56))" },
  { value: "linear-gradient(rgb(41, 255, 191), rgb(135, 48, 223))" },
  { value: "linear-gradient(rgb(31, 137, 219), rgb(244, 42, 139))" },
  { value: "radial-gradient(100% 106% at 52% 129%, #FFFFFF 0%, #000353 100%)" },
  { value: "linear-gradient(220.55deg, #A531DC 0%, #4300B1 100%)" },
  { value: "linear-gradient(220.55deg, #FF896D 0%, #D02020 100%)" },
  { value: "linear-gradient(220.55deg, #3793FF 0%, #0017E4 100%)" },
  { value: "linear-gradient(220.55deg, #FFD439 0%, #FF7A00 100%)" },
  { value: "linear-gradient(220.55deg, #7CF7FF 0%, #4B73FF 100%)" },
  { value: "linear-gradient(220.55deg, #FFED46 0%, #FF7EC7 100%)" },
  { value: "linear-gradient(220.55deg, #EAEAEA 0%, #8B8B8B 100%)" },
  { value: "linear-gradient(220.55deg, #565656 0%, #181818 100%)" },
  { value: "linear-gradient(220.55deg, #FFBB89 0%, #7B6AE0 100%)" },
  { value: "linear-gradient(220.55deg, #FFF500 0%, #FFB800 100%)" },
  { value: "linear-gradient(220.55deg, #FFEAF6 0%, #FF9DE4 100%)" },
  { value: "linear-gradient(220.55deg, #00B960 0%, #00552C 100%)" },
  { value: "linear-gradient(220.55deg, #FFE6A4 0%, #AD8211 100%)" },
  { value: "linear-gradient(220.55deg, #FFF6EB 0%, #DFD1C5 100%)" },
  { value: "linear-gradient(220.55deg, #FF9D7E 0%, #4D6AD0 100%)" },
  { value: "linear-gradient(220.55deg, #DD7BFF 0%, #FF6C6C 100%)" },
  { value: "linear-gradient(220.55deg, #E0FF87 0.01%, #8FB85B 100%)" },
  { value: "linear-gradient(220.55deg, #FFDC99 0%, #FF62C0 100%)" },
  { value: "linear-gradient(220.55deg, #DDE4FF 0%, #8DA2EE 100%)" },
  { value: "linear-gradient(220.55deg, #97E8B5 0%, #5CB67F 100%)" },
  { value: "linear-gradient(220.55deg, #24CFC5 0%, #001C63 100%)" },
  { value: "linear-gradient(220.55deg, #FF3F3F 0%, #063CFF 100%)" },
  { value: "linear-gradient(220.55deg, #5D85A6 0%, #0E2C5E 100%)" },
  { value: "linear-gradient(220.55deg, #DEB5FF 0%, #6F00B3 100%)" },
  { value: "linear-gradient(220.55deg, #FF5EEF 0%, #456EFF 100%)" },
  { value: "linear-gradient(220.55deg, #AFCCCB 0%, #616566 100%)" },
  { value: "linear-gradient(220.55deg, #4063BC 0%, #6B0013 100%)" },
  { value: "linear-gradient(220.55deg, #FFF500 0%, #FF00B8 100%)" },
  { value: "linear-gradient(220.55deg, #FF5E98 0%, #0F213E 100%)" },
  { value: "linear-gradient(220.55deg, #FFC328 0%, #E20000 100%)" },
  { value: "linear-gradient(220.55deg, #FFE70B 0%, #27B643 100%)" },
  { value: "linear-gradient(220.55deg, #FFADF7 0%, #B1FF96 100%)" },
  { value: "linear-gradient(220.55deg, #61C695 0%, #133114 100%)" },
  { value: "linear-gradient(220.55deg, #B7DCFF 0%, #FFA4F6 100%)" },
  { value: "linear-gradient(220.55deg, #5EE2FF 0%, #00576A 100%)" },
  { value: "linear-gradient(220.55deg, #D7003A 0%, #19087E 100%)" },
  { value: "linear-gradient(220.55deg, #FADD76 0%, #9F3311 100%)" },
  { value: "linear-gradient(220.55deg, #00E0EE 0%, #AD00FE 100%)" },
  { value: "linear-gradient(220.55deg, #D0004B 0%, #88069D 100%)" },
  { value: "linear-gradient(220.55deg, #FF8570 0%, #418CB7 100%)" },
  { value: "radial-gradient(circle at 30% 110%, #ffdb8b 0%,#ee653d 25%,#d42e81 50%,#a237b6 75%,#3e5fbc 100%)" },
  { value: "linear-gradient(115deg,#4fcf70,#fad648,#a767e5,#12bcfe,#44ce7b)" },
  { value: "linear-gradient(180deg,#04e2f7, #1448d8)" },
  { value: "linear-gradient(180deg,#11AEEB, #c13af1)" },
  { value: "linear-gradient(180deg,#11AEEB, #35F39D)" },
  { value: "linear-gradient(180deg,#12C0DB, #EF04F6)" },
  { value: "linear-gradient(180deg,#C542E3, #FD0300)" },
  { value: "linear-gradient(180deg,#32C7E5, #F078D5)" },
  { value: "linear-gradient(180deg,#CB5EEE, #4BE1EC)" },
  { value: "linear-gradient(180deg,#E3FFFD, #FFEDFB)" },
  { value: "linear-gradient(180deg,#FB1834, #FB2B90)" },
  { value: "linear-gradient(180deg,#ED22C3, #1E5EA0)" },
  { value: "linear-gradient(180deg,#582DF9, #04E0FA)" },
  { value: "linear-gradient(180deg,#DE97F9, #9157FF)" },
  { value: "linear-gradient(180deg,#2C3E50, #4CA0AE)" },
  { value: "linear-gradient(180deg,#0C52C4, #00B1F3)" },
  { value: "linear-gradient(180deg,#FF5050,#C13AF1)" },
  { value: "linear-gradient(180deg,#02C5F5, #92FE9E)" },
  { value: "linear-gradient(180deg,#9560B9, #E5CDF9)" },
  { value: "linear-gradient(180deg,#2DCDB0, #F2FD6C)" },
  { value: "linear-gradient(180deg,#E3EE4C, #18595C)" },
  { value: "linear-gradient(180deg,#F15A91, #993A61)" },
  { value: "linear-gradient(180deg,#DD051B, #1D00DC)" },
  { value: "linear-gradient(180deg,#64DBF3, #7B78E3)" },
  { value: "linear-gradient(180deg,#60FBA3, #0CAAA3)" },
  { value: "linear-gradient(180deg,#BB6CDB, #FFCD41)" },
  { value: "radial-gradient(circle at center top, rgb(209, 213, 219), rgb(192, 38, 211), rgb(234, 88, 12))" },
  { value: "radial-gradient(circle at center bottom, rgb(253, 230, 138), rgb(124, 58, 237), rgb(12, 74, 110))" },
  { value: "radial-gradient(circle at center top, rgb(180, 83, 9), rgb(253, 186, 116), rgb(159, 18, 57))" },
  { value: "radial-gradient(at right center, rgb(56, 189, 248), rgb(49, 46, 129))" },
  { value: "radial-gradient(at center bottom, rgb(120, 53, 15), rgb(252, 211, 77))" },
  { value: "radial-gradient(at center center, rgb(88, 28, 135), rgb(99, 102, 241))" },
  { value: "linear-gradient(rgb(17, 24, 39), rgb(88, 28, 135), rgb(124, 58, 237))" },
  { value: "conic-gradient(at right center, rgb(127, 29, 29), rgb(221, 214, 254), rgb(249, 115, 22))" },
  { value: "linear-gradient(to top, rgb(251, 146, 60), rgb(56, 189, 248))" },
  { value: "linear-gradient(to right top, rgb(139, 92, 246), rgb(253, 186, 116))" },
  { value: "linear-gradient(to right, rgb(251, 191, 36), rgb(249, 250, 251), rgb(94, 234, 212))" },
  { value: "conic-gradient(at center top, rgb(124, 45, 18), rgb(254, 243, 199), rgb(124, 45, 18))" },
  { value: "conic-gradient(at center bottom, rgb(255, 255, 255), rgb(14, 165, 233), rgb(14, 165, 233))" },
  { value: "conic-gradient(at left center, rgb(253, 230, 138), rgb(239, 68, 68), rgb(217, 70, 239))" },
  { value: "conic-gradient(at left center, rgb(56, 189, 248), rgb(30, 64, 175))" },
  { value: "conic-gradient(at left center, rgb(244, 63, 94), rgb(67, 56, 202))" },
  { value: "conic-gradient(at right center, rgb(199, 210, 254), rgb(71, 85, 105), rgb(199, 210, 254))" },
  { value: "conic-gradient(at left bottom, rgb(240, 171, 252), rgb(52, 211, 153), rgb(190, 18, 60))" },
  { value: "conic-gradient(at left top, rgb(14, 165, 233), rgb(254, 215, 170), rgb(217, 119, 6))" },
  { value: "conic-gradient(at left center, rgb(245, 158, 11), rgb(168, 85, 247), rgb(59, 130, 246))" },
  { value: "conic-gradient(at center top, rgb(17, 24, 39), rgb(243, 244, 246), rgb(17, 24, 39))" },
  { value: "linear-gradient(to right, rgb(15, 23, 42), rgb(88, 28, 135), rgb(15, 23, 42))" },
  { value: "linear-gradient(to right, rgb(251, 113, 133), rgb(217, 70, 239), rgb(99, 102, 241))" },
  { value: "linear-gradient(to right, rgb(110, 231, 183), rgb(192, 132, 252))" },
  { value: "linear-gradient(to right, rgb(253, 230, 138), rgb(251, 207, 232), rgb(244, 114, 182))" },
  { value: "linear-gradient(to right, rgb(253, 230, 138), rgb(167, 243, 208), rgb(110, 231, 183))" },
  { value: "linear-gradient(to right, rgb(147, 197, 253), rgb(167, 243, 208), rgb(252, 211, 77))" },
  { value: "linear-gradient(to right, rgb(248, 113, 113), rgb(209, 213, 219), rgb(59, 130, 246))" },
  { value: "linear-gradient(to right, rgb(192, 132, 252), rgb(251, 191, 36))" },
  { value: "linear-gradient(to right, rgb(167, 243, 208), rgb(52, 211, 153), rgb(16, 185, 129))" },
  { value: "linear-gradient(to right, rgb(233, 213, 255), rgb(192, 132, 252), rgb(107, 33, 168))" },
  { value: "linear-gradient(to right, rgb(156, 163, 175), rgb(75, 85, 99), rgb(30, 64, 175))" },
  { value: "linear-gradient(to right, rgb(110, 231, 183), rgb(252, 211, 77), rgb(249, 168, 212))" },
  { value: "linear-gradient(to right, rgb(254, 202, 202), rgb(252, 165, 165), rgb(253, 230, 138))" },
  { value: "linear-gradient(to right, rgb(253, 230, 138), rgb(167, 243, 208), rgb(16, 185, 129))" },
  { value: "linear-gradient(to right, rgb(229, 231, 235), rgb(156, 163, 175), rgb(75, 85, 99))" },
  { value: "linear-gradient(to right, rgb(199, 210, 254), rgb(254, 202, 202), rgb(254, 243, 199))" },
  { value: "linear-gradient(to right, rgb(55, 65, 81), rgb(17, 24, 39), rgb(0, 0, 0))" },
  { value: "linear-gradient(to right, rgb(236, 72, 153), rgb(239, 68, 68), rgb(245, 158, 11))" },
  { value: "linear-gradient(to right, rgb(110, 231, 183), rgb(59, 130, 246), rgb(147, 51, 234))" },
  { value: "linear-gradient(to right, rgb(249, 168, 212), rgb(216, 180, 254), rgb(129, 140, 248))" },
  { value: "radial-gradient(ellipse at center, #f9f9f9 0%, #e1e4e8 62%, #d1d6db 100%)" },
  { value: "conic-gradient(from 80deg at -3% 0%, rgba(255, 255, 255, 1) 0%, rgb(14, 165, 233) 50%, rgb(14, 165, 233) 100%)" },
  { value: "linear-gradient(120deg, #185494, #EE1D23, #FAAF18, #FFFFFF)" },
  { value: "linear-gradient(240deg, #f3f3f5, #E90B8B, #352384, #333447)" },
  { value: "linear-gradient(to top, #040308, #AD4A28, #DD723C, #FC7001, #DCB697, #9BA5AE, #3E5879, #020B1A)" },
  { value: "linear-gradient(240deg, #003087, #009cde, #012169)" },
  {
    value:
      "radial-gradient(at 40% 20%, hsla(28,100%,74%,1) 0, rgba(0, 0, 0, 0) 50%), radial-gradient(at 80% 0%, hsla(189,100%,56%,1) 0, rgba(0, 0, 0, 0) 50%), radial-gradient(at 0% 50%, hsla(355,85%,93%,1) 0, rgba(0, 0, 0, 0) 50%), radial-gradient(at 73% 51%, hsla(340,100%,76%,1) 0, rgba(0, 0, 0, 0) 50%), radial-gradient(at 0% 100%, hsla(22,100%,77%,1) 0, rgba(0, 0, 0, 0) 50%), radial-gradient(at 80% 100%, hsla(242,100%,70%,1) 0, rgba(0, 0, 0, 0) 50%), radial-gradient(at 0% 0%, hsla(343,100%,76%,1) 0, rgba(0, 0, 0, 0) 50%)",
    color: "#ff0000",
  },
  {
    value:
      "radial-gradient(65% 100% at 50% 0%, #00FF94 0%, rgba(0, 255, 148, 0.25) 100%), linear-gradient(230deg, #000000 25%, #170059 100%), linear-gradient(215deg, #FFEBB9 10%, #19004E 80%), radial-gradient(100% 245% at 100% 100%, #FFFFFF 0%, #000353 100%), linear-gradient(125deg, #1400FF 0%, #3A0000 100%), linear-gradient(225deg, #00F0FF 30%, #000B6F 45%, #00EBFC 45%, #001676 65%, #00E1F6 65%, #001676 85%, #00ECFD 85%, #001676 100%), linear-gradient(135deg, #00F0FF 0%, #000B6F 15%, #00EBFC 15%, #001676 35%, #00E1F6 35%, #001676 55%, #00ECFD 55%, #001676 100%)",
    blend: "soft-light, screen, overlay, overlay, difference, overlay, normal",
  },
  {
    value:
      "radial-gradient(65% 100% at 50% 0%, #00FF94 0%, rgba(0, 255, 148, 0.25) 100%), linear-gradient(230deg, #000000 25%, #170059 100%), linear-gradient(215deg, #FFEBB9 10%, #19004E 80%), radial-gradient(100% 245% at 100% 100%, #FFFFFF 0%, #000353 100%), linear-gradient(125deg, #1400FF 0%, #3A0000 100%), linear-gradient(225deg, #00EBFC 3.7%, #00F0FF 11.4%, #000B6F 55.3%, #001676 64.1%, #001676 75%, #00E1F6 100%, #00ECFD 100%, #001676 100%), linear-gradient(135deg, #00F0FF 0%, #000B6F 2.4%, #00EBFC 20.5%, #001676 35%, #00E1F6 47.2%, #001676 66.8%, #00ECFD 84.9%, #001676 100%)",
    blend: "soft-light, screen, overlay, overlay, difference, overlay, normal",
  },
  {
    value:
      "radial-gradient(65% 100% at 50% 0%, #18005B 0%, #000000 100%), radial-gradient(circle at 30% 45%, #FF0000 0%, #FF0000 5%, #FFFF00 5%, #FFFF00 10%, #00FF00 10%, #00FF00 15%, #00FFFF 15%, #00FFFF 20%, #0000FF 20%, #0000FF 30%, #FF00FF 30%, #FF00FF 40%, #FF0000 40%), radial-gradient(circle at 50% 0%, #FF0000 0%, #FF0000 5%, #FFFF00 5%, #FFFF00 10%, #00FF00 10%, #00FF00 20%, #00FFFF 20%, #00FFFF 30%, #0000FF 30%, #0000FF 40%, #FF00FF 40%, #FF00FF 50%, #FF0000 50%)",
    blend: "screen, multiply, multiply",
    color: "#FF00FF",
  },
  {
    value:
      "linear-gradient(115deg, #000000 0%, #00C508 55%, #000000 100%), linear-gradient(115deg, #0057FF 0%, #020077 100%), conic-gradient(from 110deg at -5% 35%, #000000 0deg, #FAFF00 360deg), conic-gradient(from 220deg at 30% 30%, #FF0000 0deg, #0000FF 220deg, #240060 360deg), conic-gradient(from 235deg at 60% 35%, #0089D7 0deg, #0000FF 180deg, #240060 360deg)",
    blend: "soft-light, soft-light, overlay, screen, normal",
  },
  {
    value:
      "linear-gradient(120deg, #FF0000 0%, #2400FF 100%), linear-gradient(120deg, #FA00FF 0%, #208200 100%), linear-gradient(130deg, #00F0FF 0%, #000000 100%), radial-gradient(110% 140% at 15% 90%, #ffffff 0%, #1700A4 100%), radial-gradient(100% 100% at 50% 0%, #AD00FF 0%, #00FFE0 100%), radial-gradient(100% 100% at 50% 0%, #00FFE0 0%, #7300A9 80%), linear-gradient(30deg, #7ca304 0%, #2200AA 100%)",
    blend: "overlay, color, overlay, difference, color-dodge, difference, normal",
  },
  {
    value:
      "linear-gradient(123deg, #FFFFFF 0%, #00B2FF 100%), linear-gradient(236deg, #BAFF99 0%, #005E64 100%), linear-gradient(180deg, #FFFFFF 0%, #002A5A 100%), linear-gradient(225deg, #0094FF 20%, #BFF4ED 45%, #280F34 45%, #280F34 70%, #FF004E 70%, #E41655 85%, #B30753 85%, #B30753 100%), linear-gradient(135deg, #0E0220 15%, #0E0220 35%, #E40475 35%, #E40475 60%, #48E0E4 60%, #48E0E4 68%, #D7FBF6 68%, #D7FBF6 100%)",
    blend: "overlay, overlay, overlay, darken, normal",
  },
  {
    value:
      "linear-gradient(123deg, #FFFFFF 0%, #00B2FF 100%), linear-gradient(236deg, #BAFF99 0%, #005E64 100%), linear-gradient(225deg, #0094FF 1%, #BFF4ED 45.5%, #FF004E 60.6%, #280F34 70.3%, #B30753 81.6%, #E41655 85.1%, #B30753 100%), linear-gradient(135deg, #0E0220 0%, #000000 6px, #E40475 24.8%, #0E0220 35%, #48E0E4 56.3%, #48E0E4 62.4%, #FF00C8 72.9%, #000000DB 78.5%, #48E0E4 100%)",
    blend: "overlay, overlay, darken, normal",
    color: "blue",
  },
  {
    value:
      "linear-gradient(320.54deg, #00069F 0%, #120010 72.37%), linear-gradient(58.72deg, #69D200 0%, #970091 100%), linear-gradient(121.28deg, #8CFF18 0%, #6C0075 100%), linear-gradient(121.28deg, #8000FF 0%, #000000 100%), linear-gradient(180deg, #00FF19 0%, #24FF00 0.01%, #2400FF 100%), linear-gradient(52.23deg, #0500FF 0%, #FF0000 100%), linear-gradient(121.28deg, #32003A 0%, #FF4040 100%), radial-gradient(50% 72.12% at 50% 50%, #EB00FF 0%, #110055 100%)",
    blend: "screen, color-dodge, color-burn, screen, overlay, difference, color-dodge, normal",
  },
  {
    value:
      "linear-gradient(100deg, rgb(255, 255, 255) 10%, rgb(0, 6, 47) 100%), linear-gradient(120deg, rgb(255, 65, 65) 30%, rgb(0, 28, 100) 110%), radial-gradient(100% 220% at 100% 0%, rgb(128, 0, 255) 0%, rgb(255, 255, 255) 30%, rgb(0, 160, 255) 100%), linear-gradient(60deg, rgb(34, 0, 242) 0%, rgb(83, 0, 0) 100%), linear-gradient(190deg, rgb(185, 0, 255) 0%, rgb(0, 136, 123) 90%), linear-gradient(180deg, rgb(252, 0, 0) 0%, rgba(0, 50, 255, 1) 75%), linear-gradient(220deg, rgba(255, 0, 250, 1) 0%, rgb(255, 223, 0) 70%), radial-gradient(80% 110% at 50% 0%, rgb(2, 1, 1) 0%, rgb(0, 52, 187) 100%)",
    blend: "overlay, overlay, color-burn, screen, color-burn, difference, color-dodge, normal",
  },
  { value: "conic-gradient(red, yellow, lime, aqua, blue, fuchsia, red)" },
  {
    value:
      "linear-gradient(115.58deg, #00FC19 0%, #1700A4 100.22%), radial-gradient(92.72% 100% at 50% 0%, #EBFFCB 0%, #651200 100%), radial-gradient(92.72% 100% at 50% 0%, #FAFF00 0%, #820000 100%), radial-gradient(109.21% 213.32% at 100% 0%, #FF4D00 0%, #00C2FF 100%), linear-gradient(127.43deg, #D50000 0%, #7856FF 100%)",
    blend: "lighten, overlay, lighten, screen, normal",
  },
  {
    value:
      "linear-gradient(180deg, #FFB7B7 0%, #727272 100%), radial-gradient(60.91% 100% at 50% 0%, #FFD1D1 0%, #260000 100%), linear-gradient(238.72deg, #FFDDDD 0%, #720066 100%), linear-gradient(127.43deg, #00FFFF 0%, #FF4444 100%), radial-gradient(100.22% 100% at 70.57% 0%, #FF0000 0%, #00FFE0 100%), linear-gradient(127.43deg, #B7D500 0%, #3300FF 100%)",
    blend: "screen, overlay, hard-light, color-burn, color-dodge, normal",
  },
  {
    value:
      "radial-gradient(50% 123.47% at 50% 50%, #00FF94 0%, #720059 100%), linear-gradient(121.28deg, #669600 0%, #FF0000 100%), linear-gradient(360deg, #0029FF 0%, #8FFF00 100%), radial-gradient(100% 164.72% at 100% 100%, #6100FF 0%, #00FF57 100%), radial-gradient(100% 148.07% at 0% 0%, #FFF500 0%, #51D500 100%)",
    blend: "screen, color-dodge, overlay, difference, normal",
  },
  {
    value:
      "radial-gradient(80.99% 100% at 50% 0%, #00FF0A 0%, #36008E 100%), radial-gradient(50% 123.47% at 50% 50%, #EFE7C8 0%, #36008E 100%), linear-gradient(301.28deg, #FF006B 0%, #48DD9E 100%), linear-gradient(294.84deg, #5A60E4 0%, #D30000 100%), linear-gradient(52.29deg, #000000 0%, #00FF85 100%), radial-gradient(100% 138.69% at 100% 0%, #0007A5 0%, #FF7A00 100%), radial-gradient(70.41% 100% at 50% 0%, #D5B300 0%, #2200AA 100%)",
    blend: "screen, screen, lighten, overlay, lighten, difference, normal",
  },
  {
    value:
      "linear-gradient(238.72deg, #FFB864 0%, #006C4C 100%), radial-gradient(100% 224.43% at 0% 0%, #FCC482 0%, #002E74 100%), linear-gradient(121.28deg, #FFD464 0%, #00553B 100%), linear-gradient(229.79deg, #7534FF 0%, #248900 94.19%), radial-gradient(56.26% 101.79% at 50% 0%, #8F00FF 0%, #493500 100%), linear-gradient(96.19deg, #500052 3.37%, #D5B300 96.63%)",
    blend: "overlay, screen, lighten, hard-light, screen, normal",
  },
  {
    value:
      "linear-gradient(114.95deg, rgba(235, 0, 255, 0.5) 0%, rgba(0, 71, 255, 0) 34.35%), linear-gradient(180deg, #004B5B 0%, #FFA7A7 100%), linear-gradient(244.35deg, #FFB26A 0%, #3676B1 50.58%, #00A3FF 100%), linear-gradient(244.35deg, #FFFFFF 0%, #004A74 49.48%, #FF0000 100%), radial-gradient(100% 233.99% at 0% 100%, #B70000 0%, #AD00FF 100%), linear-gradient(307.27deg, #1DAC92 0.37%, #2800C6 100%), radial-gradient(100% 140% at 100% 0%, #EAFF6B 0%, #006C7A 57.29%, #2200AA 100%)",
    blend: "hard-light, overlay, overlay, overlay, difference, difference, normal",
  },
  {
    value:
      "linear-gradient(126.95deg, #000000 0%, #F9FFB1 100%), radial-gradient(91.23% 100% at 50% 100%, #BE002E 0%, #6100FF 100%), linear-gradient(307.27deg, #1DAC92 0.37%, #2800C6 100%), radial-gradient(100% 140% at 100% 0%, #EAFF6B 0%, #006C7A 57.29%, #2200AA 100%)",
    blend: "overlay, difference, difference, normal",
  },
  {
    value:
      "linear-gradient(121.28deg, #0E5432 0%, #D6AD96 100%), linear-gradient(121.28deg, #FF0000 0%, #FFBABA 100%), linear-gradient(140.54deg, #7000FF 0%, #0015D1 72.37%), linear-gradient(307.43deg, #FFE927 0%, #00114D 100%), radial-gradient(107% 142.8% at 15.71% 104.5%, #FFFFFF 0%, #A7AA00 100%)",
    blend: "overlay, overlay, difference, difference, difference, normal",
    color: "#ffffff",
  },
  {
    value:
      "radial-gradient(18% 28% at 24% 50%, #CEFAFFFF 7%, #073AFF00 100%),radial-gradient(18% 28% at 18% 71%, #FFFFFF59 6%, #073AFF00 100%),radial-gradient(70% 53% at 36% 76%, #73F2FFFF 0%, #073AFF00 100%),radial-gradient(42% 53% at 15% 94%, #FFFFFFFF 7%, #073AFF00 100%),radial-gradient(42% 53% at 34% 72%, #FFFFFFFF 7%, #073AFF00 100%),radial-gradient(18% 28% at 35% 87%, #FFFFFFFF 7%, #073AFF00 100%),radial-gradient(31% 43% at 7% 98%, #FFFFFFFF 24%, #073AFF00 100%),radial-gradient(21% 37% at 72% 23%, #D3FF6D9C 24%, #073AFF00 100%),radial-gradient(35% 56% at 91% 74%, #8A4FFFF5 9%, #073AFF00 100%),radial-gradient(74% 86% at 67% 38%, #6DFFAEF5 24%, #073AFF00 100%),linear-gradient(125deg, #4EB5FFFF 1%, #4C00FCFF 100%)",
  },
  {
    value:
      "radial-gradient( at 1% 9%, hsla(279, 69%, 69%, 1) 0, rgba(0, 0, 0, 0) 41% ), radial-gradient(at 1% 94%, hsla(103, 87%, 75%, 1) 0, rgba(0, 0, 0, 0) 48%), radial-gradient(at 82% 94%, hsla(163, 76%, 75%, 1) 0, rgba(0, 0, 0, 0) 57%), radial-gradient(at 72% 22%, hsla(167, 79%, 66%, 1) 0, rgba(0, 0, 0, 0) 46%), radial-gradient(at 79% 46%, hsla(76, 89%, 73%, 1) 0, rgba(0, 0, 0, 0) 47%), radial-gradient(at 34% 66%, hsla(308, 92%, 77%, 1) 0, rgba(0, 0, 0, 0) 45%), radial-gradient(at 41% 98%, hsla(250, 99%, 61%, 1) 0, rgba(0, 0, 0, 0) 41%)",
    color: "#ff99b9",
  },
  {
    value:
      "radial-gradient(ellipse at center, rgba(255,255,255,0.2) 0%,rgba(255,255,255,0) 100%), radial-gradient(ellipse at 70% 60%, rgba(195,224,96,1) 0%,rgba(195,224,96,0) 30%), radial-gradient(ellipse at bottom left, rgba(0,163,203,1) 0%, rgba(0,163,203,0) 70%), linear-gradient(135deg, rgba(18,46,119,0) 0%,rgba(18,46,119,0) 75%,rgba(18,46,119,1) 100%), linear-gradient(to right, rgba(98,87,147,1) 0%, rgba(213,93,100,1) 17%, rgba(228,145,41,1) 74%, rgba(192,103,28,1) 100%)",
    blend: "screen, hue, color, overlay, normal",
  },
  {
    value:
      "linear-gradient( to right, #322424 0%, #473a39 4%, #a9b0ad 9%, #d3ae97 12%, #ff6900 17%, #8d2500 36%, #772100 56%, #ffa900 70%, #ffa700 85%, #cc4c00 87%, #4c322e 91%, #33211e 100% )",
  },
  { value: "linear-gradient( to right, #393939 5%, #e3e3e3 15% 45%, #939393 50% 65%, #d8d8d8 75% 85%, #6c6c6c 95% )" },
  { value: "linear-gradient( to right, #bf953f, #fcf6ba, #b38728, #fbf5b7, #aa771c )" },
  {
    value:
      "linear-gradient(limegreen,transparent),linear-gradient(90deg,skyblue,transparent),linear-gradient(270deg,coral,transparent)",
    blend: "screen, screen, screen",
    color: "rgba(0, 0, 0, 0)",
  },
  {
    value:
      "linear-gradient(101.45deg, #FFFFFF 4.42%, #000000 33.79%, #FFFFFF 59.83%, #000000 86.98%, #FFFFFF 110.81%), linear-gradient(101.45deg, #FFFFFF 4.42%, #000000 33.79%, #FFFFFF 59.83%, #000000 86.98%, #FFFFFF 110.81%), radial-gradient(112.35% 100% at 67.1% 8.5%, #2AD0CA 0%, #E1F664 22.92%, #FEB0FE 46.87%, #ABB3FC 68.23%, #5DF7A4 87.5%, #58C4F6 100%)",
    blend: "screen, difference, normal",
  },
  {
    value:
      "linear-gradient(119.84deg, #FFFFFF -27.71%, #000000 30.54%, #FFFFFF 82.19%, #000000 136.04%, #FFFFFF 183.29%), linear-gradient(119.84deg, #FFFFFF -27.71%, #000000 30.54%, #FFFFFF 82.19%, #000000 136.04%, #FFFFFF 183.29%), radial-gradient(112.35% 100% at 67.1% 8.5%, #2AD0CA 0%, #E1F664 22.92%, #FEB0FE 46.87%, #ABB3FC 68.23%, #5DF7A4 87.5%, #58C4F6 100%)",
    blend: "screen, difference, normal",
  },
  {
    value:
      "linear-gradient(27deg, #FFFFFF 5.4%, #000000 33.6%, #FFFFFF 60.2%, #000000 87.1%, #FFFFFF 109.7%), linear-gradient(27deg, #FFFFFF 5.4%, #000000 34.5%, #FFFFFF 60.2%, #000000 87.1%, #FFFFFF 109.7%)",
    blend: "screen, difference",
    color: "rgba(8, 147, 255, 1)",
  },
  {
    value:
      "linear-gradient(59deg, hsla(0, 0%, 0%, 1) -26.7%, rgba(0, 0, 0, 0) 47.9%, hsla(0, 0%, 0%, 1) 126.2%), linear-gradient(27deg, #FFFFFF 5.4%, #000000 33.6%, #FFFFFF 60.2%, #000000 87.1%, #FFFFFF 109.7%), linear-gradient(27deg, #FFFFFF 5.4%, #000000 34.5%, #FFFFFF 60.2%, #000000 87.1%, #FFFFFF 109.7%)",
    blend: "overlay, screen, difference",
    color: "rgba(8, 147, 255, 1)",
  },
  ...[
    "79.79% 80.25% at 10.11% 28.24%, #F86EFB 7.61%, #7342FF 35.14%, #42E8FF 63.45%, #42FF6B 100%",
    "79.79% 80.25% at 10.11% 28.24%, #FB6EA9 7.61%, #42D2FF 41.67%, #FFEC42 66.67%, #FF4242 100%",
    "79.79% 80.25% at 10.11% 28.24%, #F86EFB 8.33%, #FFD542 35.14%, #42E8FF 63.45%, #FF8642 100%",
    "79.79% 80.25% at 10.11% 28.24%, #90C9FE 8.33%, #C8C8C8 35.14%, #9CFFB8 63.45%, #8E58FF 100%",
    "79.79% 80.25% at 10.11% 28.24%, #FB876E 7.61%, #42FFD2 35.14%, #42D2FF 63.45%, #42A4FF 100%",
    "79.79% 80.25% at 10.11% 28.24%, #FFFFFF 7.61%, #FF42EC 35.14%, #FFD542 63.45%, #FFFFFF 100%",
    "79.79% 80.25% at 10.11% 28.24%, #FB6E90 7.61%, #5142FF 35.14%, #4299FF 63.45%, #FF42B3 100%",
    "79.79% 80.25% at 10.11% 28.24%, #6E8DFB 7.61%, #4255FF 35.14%, #C242FF 63.45%, #FFB342 100%",
    "79.79% 80.25% at 10.11% 28.24%, #6EFBEA 7.61%, #42FFD2 35.14%, #FF4242 63.45%, #225F63 100%",
    "77.6% 81.5% at -3.44% 4.61%, #FFB1EE 7.61%, #AC42FF 35.14%, #9AA51F 63.45%, #83D917 100%",
    "49.03% 66.78% at 5.9% 8.94%, #E46346 7.61%, #9542FF 35.14%, #FF5942 63.45%, #7342FF 100%",
    "79.79% 80.25% at 10.11% 28.24%, #FFFFFF 7.61%, #FFFFFF 35.14%, #CEFF42 63.45%, #FFFFFF 100%",
  ].map((radialLayer) => ({
    value: `${CONIC_SHINE_LAYERS}, radial-gradient(${radialLayer})`,
    blend: "screen, difference, normal",
  })),
  {
    value:
      "conic-gradient(from 180deg at 50% 50%, #FFFFFF 0deg, #000000 51.64deg, #FFFFFF 79.77deg, #000000 141.65deg, #FFFFFF 194.15deg, #000000 254.15deg, #FFFFFF 286.03deg, #000000 331.03deg, #FFFFFF 360deg), conic-gradient(from 180deg at 50% 50%, #FFFFFF 0deg, #000000 51.64deg, #FFFFFF 79.77deg, #000000 141.65deg, #FFFFFF 194.15deg, #000000 254.15deg, #FFFFFF 286.03deg, #000000 331.03deg, #FFFFFF 360deg), radial-gradient(95% 95% at 36.4% 1.4%, #D95C3E 0%, #FEDD32 20.64%, rgba(247, 176, 247, 0.850701) 42.07%, #EEAC7C 62.26%, #F6F17E 80.49%, #79A2F2 100%)",
    blend: "screen, difference, normal",
  },
  {
    value:
      "conic-gradient(from 176.21deg at 50% 50%, #000000 -24.66deg, #FFFFFF 0.25deg, #000000 50.63deg, #000000 51.97deg, #FFFFFF 88.12deg, #000000 142.5deg, #FFFFFF 196.87deg, #000000 256.87deg, #FFFFFF 300deg, #000000 335.2deg, #000000 335.34deg, #FFFFFF 360.25deg), conic-gradient(from 176.21deg at 50% 50%, #000000 -24.66deg, #FFFFFF 0.25deg, #000000 50.63deg, #000000 51.97deg, #FFFFFF 88.12deg, #000000 142.5deg, #FFFFFF 196.87deg, #000000 256.87deg, #FFFFFF 300deg, #000000 335.2deg, #000000 335.34deg, #FFFFFF 360.25deg), radial-gradient(95.11% 95.11% at 36.64% 4.89%, #2AD0CA 0%, #E1F664 22.92%, #FEB0FE 46.88%, #ABB3FC 68.23%, #5DF7A4 87.5%, #58C4F6 100%)",
    blend: "screen, difference, normal",
  },
  { value: "radial-gradient(124.72% 125.65% at -4.92% 20.07%, #F86EFB 7.61%, #7342FF 35.14%, #42E8FF 63.45%, #42FF6B 100%)" },
  {
    value:
      "radial-gradient(50% 158% at 50% 50%, rgba(2, 0, 49, 0) 0%, rgba(2, 0, 49, 0.25) 100%), conic-gradient(from 180deg at 50% 50%, #020031 0%, #090035 5.47%, #2B045E 8.08%, #3E0578 10.3%, #C80EEC 30.18%, #E839DE 40.94%, #F35AAA 44.19%, #F8668A 46.8%, #FF8134 50.8%, #F3C07A 57.2%, #DEDFE3 65.3%, #D8E7F8 72.8%, #94D7FC 77.14%, rgba(0, 156, 233, 0.87) 81.7%, #02205D 89.29%, #020031 100%)",
  },
  { value: PASTEL_MESH_LAYERS, color: "#C2A6F1" },
  { value: PASTEL_MESH_LAYERS, color: "#0000FF" },
  { value: "linear-gradient(151.84deg, #3BC5CE 45.85%, #FFBB0D 72.21%)" },
  { value: "linear-gradient(90deg, #4255FF 0%, #FF6D4D 18.95%, #84FF9F 31.31%, #E4D290 33.36%, #FF5A36 50.3%)" },
  { value: "conic-gradient(from 136.04deg at 71.2% 21.63%, #7CCE7F 0deg, #FF6D4D 69.21deg, #84E9FF 114.38deg, #918FF4 183.75deg, #7CCE7F 360deg)" },
  { value: "linear-gradient(177.48deg, #CE7CAD 6.72%, #FF5F3C 48.69%, #F7DF0A 77.98%)" },
  { value: "linear-gradient(180deg, #99D4AD 0%, #AAC9A7 13.02%, #B7B898 19.27%, #C69E84 25.88%, #D56959 36.28%, #D73A45 45.8%, #B42447 55.23%, #8E1445 64.43%, #5F084F 74.72%, #2A0059 86.46%)" },
  { value: "linear-gradient(180deg, #09191C 0%, #16343C 11.47%, #10393F 18.62%, #054243 25.23%, #024A49 32.64%, #01504D 40.18%, #016058 48.39%, #00716B 57.26%, #008778 68.11%, #3D9271 75.12%, #C1BE50 100%)" },
  { value: "linear-gradient(180deg, #3CA9B0 0%, #3E6DA5 20.47%, #52619C 35.52%, #655A94 44.12%, #745591 52.15%, #AC518C 63.19%, #B8538D 69.36%, #CB7D94 83.26%, #E6C88C 100%)" },
  { value: "linear-gradient(180deg, #021C2C 0.94%, #002841 7.95%, #0D3C76 21.2%, #104183 32.35%, #453A7F 44.03%, #781D6B 60.41%, #B3001A 85.33%, #B4001B 100%)" },
  { value: "linear-gradient(180deg, #FFD40B 0%, #D5B20E 7.45%, #B19317 14.88%, #3C3139 30.98%, #1C0D43 41.03%, #220446 48.21%, #3D0546 55.95%, #580643 62.47%, #A61A43 73.44%, #D62843 92.07%, #D82A42 99.48%)" },
  { value: "linear-gradient(180deg, #01E085 0%, #01E286 8.08%, #01E17F 14.1%, #1FE570 20.26%, #7CE837 26.84%, #C5E014 34.35%, #DFCF00 43.03%, #D6BD01 48.78%, #BC9209 57.58%, #AB761A 63.44%, #6E243B 81.28%, #4A004D 100%)" },
  { value: "linear-gradient(180deg, #7B73A3 0%, #7C75A4 7.84%, #9790BA 23.83%, #A096C0 29.22%, #B49EC2 35.95%, #C7A9C5 46.39%, #D6B2CC 54.61%, #D8BBCF 63.72%, #D5BACD 71.97%, #CBC4D1 80.89%, #A7CACC 90.82%)" },
  { value: "linear-gradient(180deg, #01ED8E 0%, #01EB8D 4.02%, #31E966 11.53%, #6DEA41 17.83%, #CFE80C 30.88%, #D6DC01 38.49%, #D4B800 48.15%, #AE7E12 61.47%, #985D24 71.13%, #7B3534 83.09%, #4F0053 100%)" },
  { value: "linear-gradient(180deg, #0E1638 0.94%, #0F224B 7.95%, #133C71 16.55%, #1C61A2 28.51%, #3780B3 37.04%, #5090B9 41.31%, #ADB6B3 54.1%, #C7C0B6 62.11%, #C1BAB0 70.23%, #C5A77F 80.76%, #D98131 100%)" },
  { value: "linear-gradient(180deg, #A9A7E3 0%, #A6B0E3 8.33%, #A0BAE2 20.31%, #90D3E2 29.17%, #8DD4D5 41.01%, #94C4C4 49.48%, #A6A5AD 59.9%, #B293A2 67.71%, #BE8095 74.48%, #CF5C7D 84.37%, #E93262 100%)" },
  { value: "linear-gradient(180deg, #036567 0%, #095C64 6.9%, #185764 12.44%, #1B5664 18.76%, #1D5360 24.22%, #374D62 31.01%, #50455E 38.14%, #5E415C 48.14%, #763B5B 54.93%, #973158 62.63%, #AF2A54 69.99%, #D01344 80.62%, #EA1F54 100%)" },
  { value: "linear-gradient(180deg, #1C5152 0%, #165C5F 4.13%, #047573 13.26%, #017D79 19.96%, #169182 28.34%, #479D82 35.49%, #87A471 45.7%, #C5A052 59.55%, #D79944 68.69%, #E09549 76.3%, #DC924B 84.52%, #B5B9B8 100%)" },
  {
    value:
      "radial-gradient(at 30% -5%, #92f2f2, #d6cff1, rgba(255, 255, 255, 0) 25%), radial-gradient(at 50% 70%, #c4f2e5, rgba(255, 255, 255, 0) 30%), radial-gradient(at 70% 0%, #d6cff1, rgba(255, 255, 255, 0) 20%), linear-gradient(75deg, #92f2f2 5%, rgba(255, 255, 255, 0), #a8d0f0, rgba(255, 255, 255, 0), #eed5f2, rgba(255, 255, 255, 0), #d6cff1, rgba(255, 255, 255, 0), #c4f2e5 90%), radial-gradient(at 30% 50%, #92f2f2, rgba(255, 255, 255, 0) 30%), radial-gradient(at 30% 50%, #9cb9fc, rgba(255, 255, 255, 0) 30%), radial-gradient(at 100% 50%, #92f2f2, #c2dcf2, rgba(255, 255, 255, 0) 50%), linear-gradient(115deg, #92f2f2 5%, #a8d0f0 10%, #d6cff1, #eed5f2 20%, #a8d0f0, #a8d0f0 30%, #d6cff1, #c2dcf2 40%, #92f2f2, #a8d0f0 70%)",
  },
  { value: "linear-gradient( 65deg, hsl(50,70%,80%) 30%, hsl(50,20%,35%), hsl(50,60%,80%) 70% )" },
  { value: "linear-gradient(45deg, #E55D87 0%, #5FC3E4 100%)" },
  { value: "linear-gradient(45deg, #FFB199 0%, #FF0844 100%)" },
  { value: "linear-gradient(45deg, #92FE9D 0%, #00C9FF 100%)" },
  { value: "linear-gradient(142.78deg, #ADFDA2 -22.92%, #11D3F3 122.49%)" },
  { value: "linear-gradient(142.78deg, #9FCCFA -22.92%, #0974F1 122.49%)" },
  { value: "linear-gradient(142.78deg, #8338E3 -22.92%, #E0A9BB 122.49%)" },
  { value: "linear-gradient(142.78deg, #FFCAA6 -22.92%, #F86594 122.49%)" },
  { value: "linear-gradient(142.78deg, #FC887B -22.92%, #FFDD95 122.49%)" },
  { value: "linear-gradient(142.78deg, #86E3CE -22.92%, #D0E6A5 122.49%)" },
  { value: "linear-gradient(142.78deg, #9A9CE9 -22.92%, #AEEEE0 122.49%)" },
  { value: "linear-gradient(161.15deg, #47B2FE 12.73%, #06ECFE 72.95%)" },
  { value: "linear-gradient(163.3deg, #82E7FE 11.54%, #6DB7FF 90.45%)" },
  { value: "linear-gradient(161.15deg, #6DF7FF 12.73%, #2DC9EB 72.95%)" },
  { value: "linear-gradient(161.15deg, #98ADD9 12.73%, #173E89 72.95%)" },
  { value: "linear-gradient(161.15deg, #77E5D6 12.73%, #9BB2E4 72.95%)" },
  { value: "linear-gradient(161.15deg, #6714CC 12.73%, #2E68F5 72.95%)" },
  { value: "linear-gradient(142.56deg, #322C7A 21.68%, #30ABBD 80.35%)" },
  { value: "linear-gradient(142.29deg, #0068EC 21.8%, #00BBF9 73.22%)" },
  { value: "linear-gradient(161.15deg, #30B486 12.73%, #5EEAB9 72.95%)" },
  { value: "linear-gradient(161.15deg, #28A2B6 12.73%, #4CB879 72.95%)" },
  { value: "linear-gradient(161.15deg, #A0E9E5 12.73%, #5CCDC7 72.95%)" },
  { value: "linear-gradient(161.15deg, #CAC74C 12.73%, #44AA76 72.95%)" },
  { value: "linear-gradient(161.15deg, #DAEAD9 12.73%, #C4E0C6 72.95%)" },
  { value: "linear-gradient(152.43deg, #FFE5CC 17.15%, #A1EA9A 72.73%)" },
  { value: "linear-gradient(142.29deg, #86F3BC 21.8%, #8CDDE3 73.22%)" },
  { value: "linear-gradient(142.29deg, #FECDED 21.8%, #FE9CA1 73.22%)" },
  { value: "linear-gradient(161.15deg, #FA7695 12.73%, #FDBE5B 72.95%)" },
  { value: "linear-gradient(161.15deg, #F7C96B 12.73%, #FCA880 72.95%)" },
  { value: "linear-gradient(161.15deg, #F83800 12.73%, #F8640A 72.95%)" },
  { value: "linear-gradient(163.3deg, #F06D5C 11.54%, #ECB083 90.45%)" },
  { value: "linear-gradient(161.15deg, #F38C25 12.73%, #FB6848 72.95%)" },
  { value: "linear-gradient(161.15deg, #FFE7CD 12.73%, #FCB9A2 72.95%)" },
  { value: "linear-gradient(161.15deg, #F6BFE9 12.73%, #A28CD1 72.95%)" },
  { value: "linear-gradient(161.15deg, #6974DC 12.73%, #9679DD 72.95%)" },
  { value: "linear-gradient(161.15deg, #403E9D 12.73%, #9391F0 72.95%)" },
  { value: "linear-gradient(161.15deg, #321F73 12.73%, #A28CD1 72.95%)" },
  { value: "linear-gradient(161.15deg, #FF877B 12.73%, #D25A6E 72.95%)" },
  { value: "linear-gradient(161.15deg, #FEA4A5 12.73%, #FBC7BD 72.95%)" },
  { value: "linear-gradient(163.3deg, #C73F90 11.54%, #0E4FC1 90.45%)" },
  { value: "linear-gradient(161.15deg, #4F3A8F 12.73%, #EB3A4A 72.95%)" },
  { value: "linear-gradient(142.29deg, #CF9091 21.8%, #C72370 73.22%)" },
  { value: "linear-gradient(142.29deg, #6973DB 21.8%, #FE9CA1 73.22%)" },
  { value: "linear-gradient(161.15deg, #F7F2EE 12.73%, #E7D9CD 72.95%)" },
  { value: "linear-gradient(202.03deg, #F7839A 14.4%, #7CDADA 78.24%)" },
  { value: "linear-gradient(142.29deg, #A86AA3 21.8%, #F1906D 73.22%)" },
  { value: "linear-gradient(147.88deg, #DBA17A 19.29%, #C9927F 62.61%)" },
  { value: "linear-gradient(163.3deg, #B1C0DB 11.54%, #728CBA 90.45%)" },
  { value: "linear-gradient(161.15deg, #E3EDFE 12.73%, #E7D9CD 72.95%)" },
  { value: "linear-gradient(163.3deg, #D9DBDE 11.54%, #A8AAAE 90.45%)" },
  { value: "linear-gradient(163.3deg, #A1BDB1 11.54%, #665263 90.45%)" },
  { value: "linear-gradient(161.15deg, #757575 12.73%, #050505 72.95%)" },
  { value: "linear-gradient(202.03deg, #FDA670 14.4%, #7CDADA 78.24%)" },
  { value: "linear-gradient(163.3deg, #F8D7E3 11.54%, #ACEBE9 90.45%)" },
  { value: "linear-gradient(163.3deg, #A8C1ED 11.54%, #F3C1EB 90.45%)" },
  { value: "linear-gradient(161.15deg, #F6E9D3 12.73%, #D5A0C3 72.95%)" },
  { value: "linear-gradient(163.3deg, #F7EAEA 11.54%, #FF9DA1 90.45%)" },
  { value: "linear-gradient(161.15deg, #C569CF 12.73%, #EE609C 72.95%)" },
  { value: "linear-gradient(163.3deg, #FED0FC 11.54%, #FAD0C8 90.45%)" },
  { value: "linear-gradient(152.43deg, #611447 17.15%, #E66A83 72.73%)" },
  { value: "linear-gradient(161.15deg, #FFA492 12.73%, #FF2C55 72.95%)" },
  { value: "linear-gradient(180deg, #C7CCDA 0%, #DCD5C2 25.52%, #D5C7A4 40.63%, #B49F71 57.29%, #725D37 73.44%, #221B19 96.35%)" },
  { value: "linear-gradient(144deg,#AF40FF, #5B42F3 50%,#00DDEB)" },
  { value: "linear-gradient(to bottom right, #fcd34d, #ef4444, #ec4899)" },
  { value: "linear-gradient(60deg, #f79533, #f37055, #ef4e7b, #a166ab, #5073b8, #1098ad, #07b39b, #6fba82)" },
  { value: "radial-gradient(circle at 20% -5%, #EEEEF0 25%, #E8C375 29%, #EEA242 35%, #EEA242 42.5%, #8D5021 85%, #82611C 100%)" },
  { value: "radial-gradient(circle at 20% -5%, #FFF 25%, #D8D0CD 29%, #8A847E 35%, #8A847E 42.5%, #4D4945 85%, #3F3F47 100%)" },
  {
    value:
      "radial-gradient( 45% 85% at 65% 65%, rgba(13, 58, 216, 0.8) 0%, rgba(0, 0, 0, 0) 100% ), radial-gradient(35% 70% at 35% 50%, #9d0303 0%, rgba(0, 0, 0, 0) 79.09%)",
    color: "#000000",
  },
  { value: "linear-gradient(133.84deg, #4E4E4E -16.04%, #333333 9.33%, #1A1A1A 32.02%, #1A1A1A 62.06%, #262626 87.42%, #4E4E4E 112.12%)" },
  {
    value:
      "conic-gradient(from 230deg at 33% -39%, #3F1F0F 5.1%, #E3A455 7.29%, #F6DBA6 24.48%, #FFEBC4 75.26%, #F0BE79 78.17%, #8F653B 79.99%, #673D22 82.16%, #BA7F3B 85%, #EEBC70 91.13%, #B3874F 92.57%, #3F1F0F 94.9%, #E3A455 107.29%)",
  },
  {
    value:
      "radial-gradient(50% 50% at 50% 50%, #EB5757 0%, rgba(235, 87, 87, 0.67) 31.25%, rgba(235, 87, 87, 0) 100%), conic-gradient(from 180deg at 50% 50%, #5792EB 0deg, #F24AE1 90deg, #FF3535 180deg, #FEBF1E 270deg, #5792EB 360deg)",
  },
  { value: "linear-gradient(180deg, #ECECEC 0%, #BBBBBB 48.44%, #3E3E3E 48.45%, #969696 100%)" },
  { value: "radial-gradient(84.87% 84.87% at 78.68% 24.79%, #DCC8D0 0%, #A3C8D0 20.83%, #66B3BA 33.33%, #386DB2 48.44%, #352214 74.48%, #5F3C2D 86.98%, #2D1C13 100%)" },
  {
    value:
      "radial-gradient(37.67% 37.67% at 50.08% 49.92%, rgba(146, 87, 135, 0.49) 0%, rgba(0, 0, 0, 0) 100%), radial-gradient(79.7% 79.7% at 81.58% 13.01%, #695E0F 0%, #743B15 19.79%, #823B3E 26.56%, #8E4B6E 36.98%, #976EB0 46.35%, #9990DB 56.77%, #90C8F6 67.71%, #7DBBB2 78.12%, #6E9669 87.5%, #6E4913 100%)",
    blend: "soft-light, normal",
  },
  { value: "radial-gradient(90.15% 90.15% at 68.95% 9.85%, #6BD0EA 0%, #ABDEE7 14.06%, #BBE3E7 30.73%, #ECE5CF 46.35%, #E7DBD8 62.5%, #AD8FE5 79.69%, #4F2FE6 97.92%)" },
  {
    value:
      "radial-gradient(23.53% 23.53% at 26.47% 77.52%, rgba(0, 0, 0, 0.2) 0%, rgba(0, 0, 0, 0) 100%), radial-gradient(32.26% 32.26% at 86.54% 64.29%, rgba(255, 255, 255, 0.2) 0%, rgba(255, 255, 255, 0) 100%), radial-gradient(44.89% 44.89% at 60.6% 20%, rgba(0, 14, 116, 0.48) 0%, rgba(0, 0, 0, 0) 100%), linear-gradient(53.86deg, rgba(255, 255, 255, 0.2) 29.08%, rgba(0, 0, 0, 0) 64.4%), linear-gradient(231.06deg, #010103 15.27%, #00107D 34.07%, #3174B1 47%, #AAB2BC 64.23%, #BEB3BD 72.85%, #BBADB8 90.47%)",
    blend: "overlay, screen, overlay, screen, normal",
  },
  { value: "linear-gradient(90deg, #000000 0%, #393D41 10.42%, #848D91 23.96%, #C4C9C5 38.02%, #D6D8C6 45.83%, #E7DCB2 57.81%, #E5CB85 66.15%, #BE8C30 78.12%, #A05031 85.94%, #772F4A 94.27%, #5F177E 100%)" },
  { value: "linear-gradient(90deg, #521385 0%, #1944A6 7.81%, #3C89B8 16.15%, #4EA0AF 25.52%, #8FC8AF 33.85%, #C2DB8D 44.79%, #DBD162 55.21%, #E0BF4A 63.02%, #F0A54D 69.79%, #E58075 77.08%, #C45896 85.42%, #B236A5 91.67%, #9336B8 100%)" },
  { value: "linear-gradient(90deg, #7844BC 0%, #5661BA 6.77%, #3A71AC 10.94%, #489F98 19.79%, #56BD8A 28.65%, #5DC66B 35.42%, #81D05F 43.23%, #BBCE60 50%, #DEBD76 57.29%, #E0B099 65.1%, #E795A5 73.44%, #D77DAD 79.17%, #DB65B2 85.42%, #C861AE 93.75%, #B864A9 100%)" },
  { value: "linear-gradient(103deg,#b7ab99 3.56%,#ffa235 32.81%,#cf5c2a 56.49%,#f6543c 92.71%)" },
  { value: "linear-gradient(225deg, #32C5FF 0%, #B620E0 51%, #F7B500 100%)" },
  { value: "linear-gradient(180deg, #E02020 0%, #FA6400 17%, #F7B500 33%, #6DD400 50%, #0091FF 67%, #6236FF 83%, #B620E0 100%)" },
  { value: "linear-gradient(to bottom, #f3b167, #ec38bc, #7303c0, #03001e)" },
  { value: "linear-gradient(45deg, rgb(255, 25, 125), rgb(45, 13, 255), rgb(0, 255, 179))" },
  { value: "linear-gradient(45deg, rgb(217, 244, 255), rgb(255, 143, 167), rgb(93, 104, 255))" },
  { value: "linear-gradient(45deg, rgb(94, 114, 235), rgb(255, 145, 144), rgb(254, 193, 149))" },
  { value: "linear-gradient(135deg, #0E0220 0%, #000000 6px, #E40475 24.8%, #0E0220 35%, #48E0E4 56.3%, #48E0E4 62.4%, #FF00C8 72.9%, #000000DB 78.5%, #48E0E4 100%)" },
  { value: "linear-gradient(225deg, #0094FF 1%, #BFF4ED 45.5%, #FF004E 60.6%, #280F34 70.3%, #B30753 81.6%, #E41655 85.1%, #B30753 100%)" },
  { value: "linear-gradient(to right,#e4a0f8 0%,#cfa7f7 21.67%,#c5a6f7 39.41%,#abaef6 53.69%,#afd7f5 100%)" },
  {
    value:
      "linear-gradient(rgba(56,53,53,0) 0%,rgba(56,53,53,0.26) 0%,rgba(56,53,53,0.45) 18.66%,rgba(56,53,53,0.58) 31.44%,rgba(56,53,53,0.64) 43.85%,rgba(56,53,53,0.79) 63.55%,rgba(56,53,53,0.84) 85.71%,#383535 100%), linear-gradient(to right,#e4a0f8 0%,#cfa7f7 21.67%,#c5a6f7 39.41%,#abaef6 53.69%,#afd7f5 100%)",
  },
  {
    value:
      "linear-gradient(90deg, rgba(0, 0, 0, 0.51) 0%, rgba(49, 96, 174, 0.51) 30.21%, rgba(67, 117, 191, 0.51) 44.79%, rgba(81, 132, 208, 0.51) 60.42%, rgba(94, 146, 215, 0.51) 100%), linear-gradient(180deg, #25559B 0%, #15458B 13.54%, #285DBD 32.57%, #4175CF 45.51%, #4E84CF 55.22%, #71A7E4 67.75%, #7BAFE6 83.12%, #6196D4 92.83%, #5388CA 100%)",
    blend: "overlay, normal",
  },
  { value: "linear-gradient(90deg, #13141B 0%, #1C1D27 16.15%, #25262F 31.77%, #2F3039 40.1%, #36373E 53.65%, #515154 63.02%, #46444B 75%, #696364 82.81%, #363641 90.1%, #252531 100%)" },
  {
    value:
      "linear-gradient(88.4deg, rgba(255, 255, 255, 0) 45.58%, rgba(255, 255, 255, 0.52) 75.3%, rgba(255, 255, 255, 0) 101.89%), linear-gradient(90deg, #13141B 0%, #1C1D27 16.15%, #25262F 31.77%, #2F3039 40.1%, #36373E 53.65%, #515154 63.02%, #46444B 75%, #696364 82.81%, #363641 90.1%, #252531 100%)",
    blend: "overlay, normal",
  },
  {
    value:
      "radial-gradient(54.57% 21.26% at 50.03% 107.46%, #FFFFFF 0%, rgba(255, 255, 255, 0) 100%), linear-gradient(180deg, #252429 0%, #A5927D 8.33%, #C7BA98 14.58%, #A99C7B 23.16%, #FFEEA4 30.72%, #FFFFCA 33.37%, #615645 45.84%, #383128 58.59%, #554C58 68.27%, #857D92 78.69%, #423C66 85.02%, #33282A 90.23%, #200D0A 93.95%, #2C241D 100%)",
    blend: "soft-light, normal",
  },
  {
    value:
      "radial-gradient(66% 72% at 58% 19%, #FFFFFF 0%, rgba(255, 255, 255, 0) 100%), radial-gradient(42% 42% at 64% 52%, #5B81BE 0%, rgba(44, 47, 141, 0) 100%), radial-gradient(94.45% 94.45% at 65.67% 36.18%, #FFFFFF 0%, rgba(255, 255, 255, 0) 100%), linear-gradient(91deg, #9E405B 0.45%, #713F94 16.7%, #322A8F 33.98%, #4965B5 54.3%, #9EBCD1 71.58%, #40274F 98%), radial-gradient(46% 70% at 60% 78%, #FF001C 0%, rgba(0, 0, 0, 0) 100%), linear-gradient(90deg, #13071C 0%, #292F42 48.96%, #13071C 100%)",
    blend: "overlay, overlay, overlay, soft-light, normal, normal",
  },
  {
    value:
      "radial-gradient(41.67% 41.67% at 91.7% 86.15%, rgba(243, 7, 9, 0.8) 0%, rgba(155, 89, 90, 0) 100%), radial-gradient(49.97% 49.97% at 13.82% 50.03%, #156A62 0%, rgba(21, 106, 98, 0) 100%), linear-gradient(180deg, #B3C2BB 0%, #125561 9.9%, #021519 19.27%, #1E7264 28.13%, #106429 34.38%, #020100 42.19%, #659520 50.52%, #4B8B18 57.29%, #020200 70.83%)",
    blend: "screen, screen, normal",
  },
  {
    value:
      "radial-gradient(100% 100% at 54.5% 0%, rgba(255, 255, 255, 0.2) 0%, rgba(255, 255, 255, 0) 100%), linear-gradient(119.05deg, #E7A375 1.46%, #FA4357 19.64%, #F32F6D 30.43%, #3C62B2 46.33%, #17CED3 63.94%, #54EECD 75.87%, #AAF0B2 93.47%, #E7E1A3 110.51%)",
  },
  {
    value:
      "radial-gradient(67.04% 67.04% at 109.05% 32.96%, #F5B45D 0%, rgba(243, 191, 213, 0) 100%), linear-gradient(338.28deg, #2875BB 14.5%, rgba(241, 191, 213, 0) 65.81%)",
    color: "#F3BFD5",
  },
  {
    value:
      "radial-gradient(145.5% 37.23% at 61.71% 38.29%, #00FFF0 0%, rgba(0, 0, 0, 0) 100%), radial-gradient(93.24% 41.8% at 55.63% 84.46%, #000000 0%, rgba(0, 0, 0, 0) 100%), linear-gradient(180deg, #2E3441 0%, #495062 35.42%, #9BA2B4 46.88%, #707B8F 58.85%, #0C0B11 69.79%)",
    blend: "soft-light, hard-light, normal",
  },
  { value: "linear-gradient(180deg, #342427 0%, #3D1E36 16.15%, #D91C34 30.73%, #FE7D3C 38.02%, #FB7A64 50%, #A33445 61.98%, #6F2E4C 71.35%, #632247 76.04%, #431D44 84.37%, #24213B 92.71%)" },
  { value: "linear-gradient(180deg, #0D0B1C 0%, #15325C 14.06%, #4F72B6 25%, #DFA8BD 38.54%, #F9C6B8 48.44%, #F2E1E8 61.46%, #DBD7FB 67.19%, #A3AEED 77.08%, #B3BBFA 89.58%, #3E6FD8 98.44%)" },
  { value: "linear-gradient(180deg, #1C2735 0%, #04A4DE 18.52%, #3081BB 28.47%, #1681A0 39.58%, #00F5BE 51.56%, #E5FFFF 55.44%, #06EEDC 59.63%, #00A3AD 76.56%, #08C9E9 88.54%, #03B0E8 100%)" },
  { value: "linear-gradient(180deg, #CE375F 0%, #F88032 5.21%, #EEC629 15.62%, #D8BC1D 25.52%, #DB843C 36.98%, #D76258 46.35%, #D24664 55.73%, #AF15B1 66.67%, #873AC6 78.12%, #446AF1 84.9%, #373DBA 100%)" },
  { value: "linear-gradient(180deg, #ECADAF 0%, #E0B6A5 13.54%, #DC8B9D 30.21%, #C05AC9 44.27%, #B865CF 57.81%, #C3A7D9 71.87%, #C5C1E2 84.9%, #C6D8E4 100%)" },
  { value: "linear-gradient(180deg, #E9ECEF 0%, #BFCEDB 40.1%, #8E78E6 51.56%, #C063C4 63.02%, #D46EBE 74.48%, #D965A0 85.42%, #D55E81 92.19%, #E67A78 100%)" },
  { value: "linear-gradient(140deg, hsl(195, 54%, 37%), hsl( 40, 91%, 63%) 29%, hsl(236, 84%, 68%) 71%, hsl( 25, 84%, 78%))" },
  { value: "linear-gradient(180deg, #6990A6 0%, #CDADF7 22.4%, #D6C4FA 38.02%, #CBCDFA 51.04%, #C0CEFA 64.58%, #A3C9F8 74.48%, #69A8F7 86.98%, #537ABB 100%)" },
  { value: "linear-gradient(to bottom right, #F9A8D4, #FED7AA, #FCA5A5)" },
  { value: "linear-gradient(to bottom right, #86EFAC, #FEF08A, #BBF7D0)" },
  { value: "linear-gradient(to bottom right,#BBF7D0,#DBEAFE,#93C5FD)" },
  { value: "linear-gradient(to bottom right,#A5B4FC,#60A5FA,#A855F7)" },
  { value: "linear-gradient(to bottom right,#FCA5A5,#FDBA74,#FEF08A)" },
  { value: "linear-gradient(to bottom right,#F9A8D4,#F472B6,#F87171)" },
  { value: "linear-gradient(to bottom right,#94A3B8,#737373,#404040)" },
  { value: "linear-gradient(to bottom right,#FDBA74,#FB923C,#F87171)" },
  { value: "linear-gradient(to bottom right,#5EEAD4,#22D3EE)" },
  { value: "linear-gradient(to bottom right,#FCA5A5,#9333EA)" },
  {
    value:
      "radial-gradient(57.72% 58.33% at 47.37% 102.73%, rgba(255, 185, 162, 0.5) 0, rgba(36, 31, 71, 0) 100%), radial-gradient(92.32% 103.31% at 7.16% 96.06%, rgba(117, 116, 230, 0.9) 0%, rgba(36, 31, 71, 0) 100%)",
    color: "#241F47",
  },
  {
    value:
      "radial-gradient(48.1% 66.96% at 64.92% 24.83%, rgba(255, 218, 162, 0.56) 0%, rgba(255, 255, 255, 0) 100%),radial-gradient(40.77% 96.07% at 101.48% 80.42%, rgba(255, 150, 150, 0.63) 0%, rgba(255, 255, 255, 0) 100%),radial-gradient(85.19% 200.73% at 4.21% 91.78%, rgba(168, 154, 255, 0.85) 0%, rgba(255, 255, 255, 0) 100%)",
    color: "#FFF",
  },
  { value: "linear-gradient(315deg, #d5ddf8, #fff 57%)" },
  { value: "linear-gradient(180deg, #cbd3ef, #fff 28%)" },
  { value: "linear-gradient(to bottom right, #4361EE, #52EDFF)" },
  { value: "linear-gradient(to bottom right,#F72585,#CC5DE8,#52EDFF)" },
  { value: "linear-gradient(to bottom right,#7209B7,#F06595)" },
  { value: "linear-gradient(to bottom right,#FCC419,#FF922B,#F72585)" },
  { value: "linear-gradient(to top, #fcc5e4 0%, #fda34b 15%, #ff7882 35%, #c8699e 52%, #7046aa 71%, #0c1db8 87%, #020f75 100%)" },
  { value: "linear-gradient(to top, #dbdcd7 0%, #dddcd7 24%, #e2c9cc 30%, #e7627d 46%, #b8235a 59%, #801357 71%, #3d1635 84%, #1c1a27 100%)" },
  { value: "linear-gradient(to top, #3f51b1 0%, #5a55ae 13%, #7b5fac 25%, #8f6aae 38%, #a86aa4 50%, #cc6b8e 62%, #f18271 75%, #f3a469 87%, #f7c978 100%)" },
  { value: "linear-gradient(to top, #4fb576 0%, #44c489 30%, #28a9ae 46%, #28a2b7 59%, #4c7788 71%, #6c4f63 86%, #432c39 100%)" },
  { value: "linear-gradient(to top, #f3e7e9 0%, #e3eeff 99%, #e3eeff 100%)" },
  { value: "linear-gradient(to top, #e8198b 0%, #c7eafd 100%)" },
  { value: "linear-gradient(to top, #3b41c5 0%, #a981bb 49%, #ffc8a9 100%)" },
  { value: "linear-gradient(135deg, #231557 0%, #44107A 29%, #FF1361 67%, #FFF800 100%)" },
  { value: "linear-gradient(135deg,#29323C,#2B5876,#4E4376)" },
  { value: "linear-gradient(135deg,#79CBCA,#E684AE)" },
  { value: "linear-gradient(135deg,#3B2667,#BC78EC)" },
  { value: "linear-gradient(228deg, #ED3F01, #035273)" },
  { value: "linear-gradient(173deg, #4BA8C7, #7F2806)" },
  { value: "linear-gradient(357deg, #421978, #0FFA37)" },
  { value: "linear-gradient(0deg, #5BB14F, #D420F7)" },
  { value: "linear-gradient(181deg, #770738, #DDBB90)" },
  { value: "linear-gradient(91deg, #02B3D0, #7F3024)" },
  { value: "radial-gradient( circle farthest-corner at 10% 20%,  rgba(255,94,247,1) 17.8%, rgba(2,245,255,1) 100.2% )" },
  { value: "linear-gradient( 180.4deg,  rgba(188,120,236,1) -2.2%, rgba(29,133,163,1) 83.5% )" },
  { value: "linear-gradient(to bottom, #151C60, #C6CBF5 40%, black 40%, #E1A0CE 65%, white)" },
  { value: "linear-gradient(184deg, rgba(235,81,254,0.8), rgba(151,99,163,0.4), rgba(228,134,225,0.2))", color: "#fff" },
  {
    value:
      "linear-gradient(rgba(0, 0, 0, .2), rgba(0, 0, 0, .2)), linear-gradient(134deg, #A9CBFE 0%, #FEFFF5 14.1%, #FFCEFF 26.3%, #DFECFF 37.6%, #EBF9F9 47.5%, #AFEBED 62.5%, #B3F5D2 74.9%, #DADAA7 88.8%, #DDA0A2 100%)",
    blend: "soft-light, normal",
  },
  {
    value:
      "conic-gradient(from 90deg at 50% 125%, #1f005c, #003298, #005ac6, #007fdc, #00a2d3, #00c4ae, #00e474, #00ff00, #1f005c, #003298, #005ac6, #007fdc, #00a2d3, #00c4ae, #00e474, #00ff00)",
  },
  { value: "conic-gradient(from 90deg at 50% 125%, #20b2aa, #135da5, #0d0895, #4b0082, #4b0082, #0d0895, #135da5, #20b2aa)" },
  { value: "conic-gradient(from -.5turn at bottom right, deeppink, cyan, rebeccapurple)" },
  { value: "conic-gradient(at bottom left, deeppink, cyan)" },
  { value: "conic-gradient(from -90deg at top left, black, white)" },
  { value: "radial-gradient(100% 100% at 50% 0, #210CA0 48.71%, #266CD5 100%)" },
  { value: "radial-gradient(99.21% 99.21% at 50% 0, #B23BA6 0, #7D20CF 65.66%, #200B9F 100%)" },
  { value: "radial-gradient(100% 100% at 50% 0, #4E28B7 48.71%, #9726D5 100%)" },
  {
    value:
      "radial-gradient(75% 75% at left 0 top 0, #001a39, transparent), radial-gradient(75% 75% at left 100% top 0, #9b70ff, transparent), radial-gradient(75% 75% at left 100% top 100%, #42ffc6, transparent), radial-gradient(75% 75% at left 0 top 100%, #ff3b8d, transparent)",
    color: "#006dca",
  },
  {
    value:
      "radial-gradient(50% 100% at left -10% top 80%, #db0072, transparent), radial-gradient(50% 100% at left 25% top 60%, #ffe53e, transparent), radial-gradient(50% 100% at left 55% top 40%, #00ffe4, transparent), radial-gradient(50% 100% at left 90% top 20%, #d150ff, transparent)",
    color: "#006dca",
  },
  { value: "linear-gradient(103.58deg, #B6D0F7 0.9%, #EEF4E1 21.12%, #E2C1F9 39.05%, #BFD1F9 52.2%, #FAFCFE 62.83%, #BAE4E2 71.67%, #8C6BE3 89.14%)" },
  {
    value:
      "conic-gradient(from 173.92deg at 36.86% 47.86%, #A8C0DC 0deg, #C7D5F8 14.54deg, #64F3F7 41.67deg, #DFE3F9 52.79deg, #AFB7E7 65.63deg, #C6B1C0 98.15deg, #9585BC 123.2deg, #028EDA 138.77deg, #88619A 149.43deg, #F8F085 158.72deg, #3F739D 169.36deg, #35436C 181.63deg, #795FA7 194.73deg, #C377BC 204.59deg, #F096C3 211.1deg, #F0DDB2 217.64deg, #FFFFFF 223.48deg, #B3A7D1 229.88deg, #B0B8E7 256.11deg, #BB93C4 296.3deg, #FFFFFA 331.98deg, #AABFDF 344.63deg, #A8C0DC 360deg)",
  },
  {
    value:
      "linear-gradient(97.92deg, #BC97C6 0%, #F6D2C8 6.33%, #F5E2C8 12.2%, #BDE8D9 21.5%, #E8DFC6 34.83%, #EDC7C6 44.22%, #E6BDCF 52.26%, #C7B2E5 60.55%, #B8BFE7 70.29%, #C3E1D3 79.4%, #EEDFC5 89.06%, #E5B0C9 94.93%, #B495C5 100.7%)",
  },
  {
    value:
      "linear-gradient(180deg, #FFFFFF 0%, #FCFCFC 17.45%, #F3F3F3 30.28%, #E4E4E4 39.2%, #D2D2D2 44.92%, #BDBDBD 48.15%, #A5A5A5 49.6%, #8C8C8C 49.99%, #737373 50.01%, #5A5A5A 50.4%, #424242 51.85%, #2D2D2D 55.08%, #1B1B1B 60.8%, #0C0C0C 69.72%, #030303 82.55%, #000000 100%)",
  },
  { value: "radial-gradient(140% 107% at 50% 10%, #000314 37.41%, #6633EE 69.27%, #FFFFFF 100%)" },
];
