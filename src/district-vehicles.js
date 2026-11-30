export const DISTRICT_VEHICLES = [
  ['park', .92, .12, 'rounded', '#d5e8bc'],
  ['coast', .87, .17, 'wide', '#ffedc3'],
  ['cloud', .82, .18, 'wide', '#c8e3f9'],
  ['space', .84, .20, 'port', '#d8d7ff'],
  ['mine', .94, .055, 'rounded', '#a4dbe7'],
  ['wood', .96, .081, 'rounded', '#b97941'],
  ['fire', .86, .053, 'rounded', '#e8a36b'],
  ['ice', .88, .15, 'wide', '#dceffc'],
  ['bamboo', .91, .14, 'rounded', '#d6ae62'],
  ['oasis', .83, .093, 'wide', '#ffdc9c'],
  ['clock', .92, .118, 'rounded', '#d8a656'],
  ['reef', .89, .165, 'port', '#b1eee8'],
].map(([style, cabin, bevel, windows, trim]) => ({ style, cabin, bevel, windows, trim }))

// Equipment sits around the roof signs and keeps the same wheelbase and parking bounds.
export function dressVehicle({ style }, trim, { box, bulb }, { roofDepth, articulated }) {
  const lengths = articulated ? [[-.263, .34], [.265, .34]] : [[0, roofDepth * .84]]
  for (const side of [-1, 1]) {
    for (const [z, length] of lengths) {
      switch (style) {
        case 'park':
          box(trim, .056, .044, length, side * .36, .972, z, .012)
          box('roof', .078, .056, length * .85, side * .31, .945, z, .035)
          break
        case 'coast':
          box(trim, .215, .068, length, side * .353, .949, z, .034, 0, side * .13)
          for (const band of [-.31, 0, .31]) box('body', .213, .018, length * .14, side * .353, .988, z + band * length, .013, 0, side * .13)
          break
        case 'cloud':
          box(trim, .093, .058, length, side * .37, .961, z, .04, 0, side * .13)
          bulb('roof', side * .387, .859, z + length * .37, .066, .14, .24)
          break
        case 'space':
          box(trim, .096, .071, length * .59, side * .441, .418, z + length * .16, .027, .31)
          box('roof', .074, .057, length * .65, side * .315, .971, z + length * .12, .031)
          break
        case 'mine':
          box(trim, .05, .032, length, side * .41, .998, z, .012)
          for (const end of [-.41, .41]) box('lip', .12, .092, .077, side * .376, .948, z + end * length, .016)
          break
        case 'wood':
          box(trim, .107, .043, length, side * .413, .982, z, .016)
          box(trim, .025, .060, length, side * .505, .571, z, .012)
          break
        case 'fire':
          box(trim, .065, .104, length * .50, side * .346, .929, z + length * .17, .014)
          box('lip', .068, .109, length * .9, side * .461, .391, z, .019)
          break
        case 'ice':
          box(trim, .098, .065, length, side * .439, .282, z, .043)
          box(trim, .082, .045, length, side * .415, .957, z, .019)
          break
        case 'bamboo':
          box('roof', .190, .084, length, side * .385, .923, z, .043, 0, side * .25)
          box(trim, .047, .045, length, side * .48, .955, z, .021)
          box('roof', .143, .074, length * .20, side * .439, .978, z - length * .38, .018, 0, side * .34)
          break
        case 'oasis':
          box(trim, .235, .040, length * .99, side * .352, 1.020, z, .022, 0, side * .17)
          for (const end of [-.43, .43]) box('body', .048, .177, .028, side * .438, .92, z + end * length, .01)
          break
        case 'clock':
          box(trim, .065, .052, length, side * .356, .986, z, .014)
          box(trim, .026, .106, length * .89, side * .499, .562, z, .017)
          bulb(trim, side * .466, .684, z - length * .42, .079, .105, .084)
          break
        case 'reef':
          box(trim, .098, .047, length * .89, side * .34, .974, z, .025)
          bulb('roof', side * .35, .872, z + length * .40, .14, .082, .20)
          break
      }
    }
  }
}
