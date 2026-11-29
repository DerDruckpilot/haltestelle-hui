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

export const districtArt = district => 'art/' + (district.art === 'blumenpark' ? 'blumenpark-pavillon' : 'districts/' + district.art) + '.webp'
export const districtCenter = district => 'art/kreisel/' + district.art + '.webp'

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
