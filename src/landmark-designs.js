export const LANDMARKS = [
  ['Blumen blühen', 'flower-2', 'flowers'],
  ['Leuchtfeuer gehen an', 'sun', 'beacons'],
  ['Wolken steigen auf', 'cloud', 'clouds'],
  ['Sterne leuchten', 'star', 'stars'],
  ['Kristalle wachsen', 'diamond', 'crystals'],
  ['Herbstblätter färben sich', 'wind', 'leaves'],
  ['Glut glimmt im Krater', 'zap', 'embers'],
  ['Polarlichter erscheinen', 'moon', 'aurora'],
  ['Laternen gehen an', 'sparkles', 'lanterns'],
  ['Das Wasserbecken füllt sich', 'waves', 'water'],
  ['Zahnräder greifen ineinander', 'settings', 'gears'],
  ['Muscheln öffnen sich', 'shell', 'shells'],
].map(([label, icon, effect]) => ({ label, icon, effect }))

export const landmarkStage = (boarded, total) => Math.min(4, Math.floor(boarded * 4 / total))
