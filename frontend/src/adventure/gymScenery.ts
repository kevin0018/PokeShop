import { drawSkyline } from './gymSkyline'

// Terrain, highlights, shadow, landing surface, rim and exposed rock.
const floors: Record<string, [string, string, string, string, string, string]> = {
  roca: ['#e5b97f', '#f8d59b', '#cc975f', '#ffe1a3', '#cc885c', '#9e664f'],
  agua: ['#62c3da', '#a8ebec', '#449fc3', '#f6e8cd', '#74aebc', '#537b98'],
  electrico: ['#819ba8', '#b6c8c0', '#6c8298', '#dfd9ac', '#d99949', '#695b61'],
  planta: ['#94c968', '#bee27f', '#72b269', '#d2ea83', '#6dba5f', '#538d58'],
  veneno: ['#b4a1bf', '#cbb4cb', '#9487af', '#edccbe', '#b5848d', '#745d85'],
  psiquico: ['#766dad', '#988ac0', '#59568f', '#c8b3ea', '#9482d7', '#484675'],
}

export function paintGym(ctx: CanvasRenderingContext2D, width: number, type: string) {
  // Seed the small surface details so a resize never changes the scene.
  let seed = 41
  function pick(limit: number) {
    seed = (seed * 16807) % 2147483647
    return Math.floor((seed / 2147483647) * limit)
  }
  function rect(color: string, x: number, y: number, w: number, h: number) {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  function oval(color: string, x: number, y: number, rx: number, ry: number) {
    for (let dy = -ry; dy <= ry; dy++) {
      const r = Math.round(rx * Math.sqrt(1 - (dy / ry) ** 2))
      rect(color, x - r, y + dy, 2 * r, 1)
    }
  }

  function sky(colors: string[]) {
    colors.forEach((color, i) => rect(color, 0, i * 11, width, 11))
    for (let x = -6; x < width; x += 35 + pick(65)) {
      const y = 8 + pick(13)
      rect('#fff3dc', x - 6, y, 35, 2)
      rect('#fff3dc', x, y - 2, 20, 2)
      rect('#fff3dc', x + 5, y - 4, 9, 2)
      rect('#fff3dc', x + 32, y, 6, 1)
    }
  }

  function canyon() {
    sky(['#83b4cb', '#a1ccda', '#c5dcd6', '#f7e1b5', '#ffedca'])
    // The distant wall is cooler than the sunlit sandstone spires.
    for (let x = -12; x < width; x += 7) {
      const y = 35 + pick(7)
      rect('#d4a19a', x, y, 19, 55 - y)
      rect('#d4a19a', x - 3, y + 4, 25, 16)
    }
    function butte(x: number, y: number, size: number) {
      rect('#a16b68', x, y, size, 55 - y)
      rect('#c88061', x + 2, y, size * 0.62, 55 - y)
      rect('#eaa064', x, y, size, 3)
      rect('#ffcb82', x + 1, y - 1, size - 3, 2)
      rect('#ffc382', x - 1, y + 3, 3, 38 - y)
      rect('#a16b68', x + 5, y + 5, 2, 4)
      for (let i = 0; i < 5; i++) {
        const rise = 37 + i * 3
        rect('#a16b68', x - i * 3, rise, size + i * 6, 5)
        rect(i === 2 ? '#f5ad72' : '#dc8f62', x - i * 3, rise, size * 0.63 + i * 2, 5)
      }
    }
    butte(0, 10, 26)
    butte(width * 0.39, 27, 24)
    butte(width * 0.44, 18, 12)
    butte(width * 0.54, 29, 9)
    butte(width - 38, 22, 16)
    butte(width - 23, 5, 29)
    for (let x = -6; x < width; x += 8 + pick(14)) {
      const size = 5 + pick(7)
      oval('#ad7255', x, 54, size, 5)
      oval('#edb879', x - 2, 52, size - 3, 3)
    }
  }

  function bay() {
    sky(['#70b5df', '#85cdec', '#a4e0f0', '#c3eced', '#e3f6e9'])
    for (const x of [0, width * 0.3, width * 0.79, width]) {
      oval('#66adc0', x, 52, 33, 14)
      oval('#489fa6', x + 14, 53, 26, 10)
      oval('#84c5a1', x + 14, 51, 22, 9)
    }
    const x = width * 0.48
    oval('#e8d6a6', x, 54, 24, 6)
    rect('#fff7e2', x - 4, 27, 9, 22)
    rect('#f16e57', x - 4, 34, 9, 6)
    rect('#436b86', x - 6, 27, 13, 2)
    rect('#fff1aa', x - 3, 22, 7, 5)
    rect('#dc6657', x - 5, 20, 11, 3)
    rect('#dc6657', x - 3, 18, 7, 2)
    rect('#487c96', x, 43, 2, 4)
    rect('#f5fcde', 0, 53, width, 2)
  }

  function grove() {
    sky(['#74cddb', '#94d6dc', '#bbebd9', '#ecf6c6', '#deedaf'])
    for (let x = -8; x < width; x += 10) {
      oval('#85b88a', x, 48, 16, 13 + pick(10))
    }
    for (const x of [4, width * 0.32, width * 0.44, width * 0.88, width - 5]) {
      rect('#775e5d', x - 3, 8, 8, 46)
      rect('#bf8962', x - 2, 8, 3, 46)
      for (let i = 0; i < 14; i++) {
        const dx = x + pick(42) - 21
        const dy = 6 + pick(16)
        oval('#367566', dx, dy, 14, 10)
        oval('#52a066', dx, dy - 3, 13, 9)
        oval('#92c964', dx - 2, dy - 7, 10, 5)
      }
    }
    for (let x = -5; x < width; x += 10) {
      oval('#458558', x, 54, 10, 9)
      oval('#79b555', x, 50, 9, 6)
      rect('#fff6ba', x, 49, 2, 2)
      rect('#ff9d98', x + 4, 51, 3, 2)
    }
  }

  if (type === 'roca') canyon()
  else if (type === 'agua') bay()
  else if (type === 'planta') grove()
  else drawSkyline(ctx, width, type)

  const [base, light, shade, surface, rim, edge] = floors[type] ?? floors.roca!
  rect(base, 0, 55, width, 89)
  rect(shade, 0, 55, width, 4)
  for (let i = 0; i < width; i++) {
    const x = pick(width)
    const y = 59 + pick(85)
    const size = type === 'agua' ? 3 + pick(15) : 1 + pick(5)
    rect(i % 3 ? light : shade, x, y, size, 1)
    if (i % 5 === 0) rect(light, x + size + 2, y, 2, 1)
  }

  function platform(x: number, y: number, rx: number, ry: number) {
    oval(shade, x, y + 5, rx + 3, ry)
    oval(edge, x, y + 4, rx, ry)
    oval(rim, x, y + 2, rx, ry)
    oval(light, x, y, rx, ry)
    oval(surface, x, y, rx - 2, ry - 1)
    oval(rim, x, y + 1, rx * 0.55, Math.round(ry * 0.38))
  }
  platform(width * 0.74, 71, width * 0.205, 9)
  platform(width * 0.25, 140, width * 0.26, 17)
}
