export const DISTRICTS = [
  ['Blumenpark', 'flower-2', 'blumenpark', '#ecf2da', '#295e48', '#154e4a', '#287f65', '#efc780', '#3c5150', '#f2a6c8', 'none'],
  ['Sonnenbucht', 'sun', 'sonnenbucht', '#fff0cd', '#704522', '#693821', '#ac6630', '#f2bd69', '#5c5c55', '#ffde96', 'sepia(.30) hue-rotate(-17deg)'],
  ['Wolkenviertel', 'cloud', 'wolkenviertel', '#eaf5ff', '#314d91', '#2e4b82', '#4775b3', '#c6eaff', '#596c93', '#d9f4ff', 'saturate(.60) hue-rotate(30deg)'],
  ['Sterneninsel', 'sparkles', 'sterneninsel', '#eee6ff', '#513376', '#28214f', '#6452a1', '#ccaeff', '#3d3d66', '#ffe0a6', 'hue-rotate(42deg) saturate(.72) brightness(.76)'],
  ['Kristallgrotte', 'diamond', 'kristallgrotte', '#e8f8ff', '#2a4278', '#2e2357', '#5264a8', '#a4f0fa', '#3d526b', '#a1f2ff', 'hue-rotate(53deg) saturate(.72) brightness(.82)'],
  ['Herbstwald', 'wind', 'herbstwald', '#fff1d5', '#723f28', '#542e27', '#9c532d', '#ffc074', '#5c4944', '#f6a85a', 'sepia(.60) hue-rotate(-26deg)'],
  ['Vulkanhafen', 'zap', 'vulkanhafen', '#ffe8d8', '#71362e', '#45282d', '#a64d38', '#ff9b64', '#4c454d', '#ff9e60', 'sepia(.48) hue-rotate(-36deg) saturate(.92) brightness(.79)'],
  ['Polarlichtstation', 'moon', 'polarlichtstation', '#e3fff9', '#17505e', '#16334b', '#287b82', '#98efdc', '#365369', '#dcfff9', 'hue-rotate(44deg) saturate(.62) brightness(.87)'],
].map(([name, icon, art, color, ink, base, control, rim, road, particle, grade]) =>
  ({ name, icon, art, color, ink, base, control, rim, road, particle, grade, turf: control }))

export const districtArt = district => 'art/panoramen/' + district.art + '.webp'
export const districtCenter = district => 'art/kreisel/' + district.art + '.webp'

// The platform stone follows the panorama. The edge color continues the asphalt outside the viewport.
export const STATION_PALETTES = [
  ['#086fd4', '#d9ae98', '#f4d2ad', '#226052', '#262d2b'],
  ['#428bcf', '#e0ba88', '#ffdda1', '#a24d36', '#302e2b'],
  ['#3174c5', '#a9b9dc', '#dce6f6', '#4a55a4', '#29364d'],
  ['#182a7e', '#7b729f', '#d7c0ac', '#41376f', '#282b46'],
  ['#455f8c', '#708ba1', '#b7d6db', '#2d5772', '#253443'],
  ['#608cc6', '#b88e63', '#ebbd86', '#763e2d', '#312b29'],
  ['#a13f39', '#886b5e', '#cf9b80', '#763a33', '#30282c'],
  ['#12768e', '#9eb7c8', '#d9e9ef', '#235a70', '#243944'],
].map(([sky, stone, curb, canopy, edge]) => ({ sky, stone, curb, canopy, edge }))

// Inside edges of the foreground beds, traced on the original panorama.
// X is the distance from the corresponding side in the 600 × 450 reference.
export const FOREGROUND_OUTLINES = [
  [[[0,282],[20,291],[39,305],[61,321],[65,337],[54,354],[49,369],[72,379],[90,412],[109,449]],
   [[0,280],[18,288],[35,301],[50,320],[63,337],[55,351],[47,370],[68,380],[89,417],[109,449]]],
  [[[0,300],[15,300],[32,312],[29,329],[20,353],[33,356],[51,380],[46,406],[52,449]],
   [[0,301],[20,302],[32,311],[31,326],[23,350],[35,354],[51,379],[42,413],[46,449]]],
  [[[0,365],[14,367],[18,351],[29,344],[42,352],[50,359],[51,370],[46,385],[59,393],[74,418],[83,449]],
   [[0,367],[15,365],[19,354],[30,344],[43,350],[53,361],[50,375],[52,385],[64,399],[76,420],[85,449]]],
  [[[0,316],[10,326],[17,342],[29,348],[38,340],[49,340],[58,348],[52,365],[59,380],[75,399],[75,449]],
   [[0,315],[13,329],[16,341],[34,348],[39,341],[49,340],[58,348],[52,366],[59,383],[69,403],[74,449]]],
  [[[0,313],[15,321],[29,336],[39,347],[55,339],[70,344],[81,353],[79,371],[96,398],[104,422],[108,449]],
   [[0,318],[13,324],[25,337],[38,346],[53,341],[66,347],[81,353],[79,370],[95,396],[105,422],[110,449]]],
  [[[0,331],[18,330],[36,337],[53,345],[62,364],[59,378],[67,395],[58,429],[61,449]],
   [[0,333],[20,332],[38,338],[50,347],[64,366],[66,381],[62,394],[65,423],[63,449]]],
  [[[0,340],[15,338],[25,344],[30,369],[43,371],[55,381],[65,398],[77,415],[80,449]],
   [[0,339],[17,339],[25,347],[29,368],[42,371],[53,383],[63,399],[77,419],[78,449]]],
  [[[0,343],[12,349],[23,363],[28,381],[54,374],[71,382],[87,399],[90,417],[110,449]],
   [[0,344],[13,352],[25,378],[45,371],[66,375],[79,389],[90,402],[99,421],[114,449]]],
]

// The pavement, walking lane, island, and inlay share each district's scene palette.
export const COURSE_PALETTES = [
  ['#a8a87c', '#567569', '#769d78', '#ffe0ad'],
  ['#d5b785', '#44898f', '#caa979', '#eab469'],
  ['#a8b2d2', '#667caa', '#a4b3dc', '#f3e7ff'],
  ['#484768', '#555181', '#7268ac', '#ffe5a6'],
  ['#425e78', '#436984', '#4f87a4', '#c2fcff'],
  ['#b3895b', '#877257', '#8c804a', '#ffe3a4'],
  ['#5d4b4f', '#665255', '#80524b', '#ffb278'],
  ['#9cbfc9', '#648998', '#9fcad2', '#d9fff2'],
]
