// The upper 55 rows of the arena. Keep landmarks between the rival and the score.
export function drawSkyline(ctx: CanvasRenderingContext2D, width: number, type: string) {
  const center = Math.round(width * 0.49)
  let seed = 127
  const pick = (limit: number) => (seed = (seed * 16807) % 2147483647) % limit
  function block(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  function sky(...colors: string[]) {
    colors.forEach((color, i) => block(0, i * 8, width, 55 - i * 8, color))
  }
  function buildings(base: number, height: number, wall: string, light?: string) {
    for (let x = -3; x < width; ) {
      const w = 8 + pick(12)
      const y = base - 4 - pick(height)
      block(x, y, w, base - y, wall)
      if (pick(2)) block(x + 2, y - 2, 4, 2, wall)
      if (height > 14 && w > 15) {
        block(x + 5, y - 6, 1, 6, wall)
        block(x + 5, y - 6, 1, 1, '#fac1af')
      }
      if (light) {
        block(x, y, 1, base - y, '#77769c')
        for (let j = y + 2; j < base; j += 3)
          for (let i = x + 2; i < x + w - 2; i += 4)
            if (pick(3)) block(i, j, 2, 1, pick(5) ? light : '#ffd69e')
      }
      x += w + pick(3)
    }
  }

  if (type === 'electrico') {
    sky('#83afc4', '#a8c6ce', '#ccd5c8', '#edd7ae', '#ffe1a0')
    for (let i = 0; i < width / 24; i++) {
      const x = pick(width)
      const y = 7 + pick(17)
      block(x, y, 12 + pick(20), 2, '#f8e6c6')
      block(x + 4, y - 2, 6 + pick(6), 2, '#f8e6c6')
    }
    buildings(46, 11, '#b8aca0')
    buildings(46, 7, '#89919a')
    const steel = '#59677c'
    const span = Math.min(87, Math.round(width * 0.43))
    for (let x = (center % span) - span; x < width + 10; x += span) {
      // Suspended lines curve from one crossarm to the next.
      for (let i = 0; i < span; i++) {
        const sag = Math.round(7 * (1 - ((2 * i) / span - 1) ** 2))
        block(x + i, 16 + sag, 1, 1, '#758390')
        block(x + i, 23 + sag, 1, 1, '#758390')
      }
      for (let i = 0; i < 36; i++) {
        const leg = Math.floor(i / 5)
        const brace = Math.round((leg * Math.abs((i % 10) - 5)) / 5)
        for (const side of [-1, 1]) {
          block(x + side * leg, 10 + i, 1, 1, steel)
          block(x + side * brace, 10 + i, 1, 1, '#768398')
        }
      }
      for (const y of [15, 22]) {
        block(x - 8, y, 17, 1, steel)
        block(x - 5, y + 1, 11, 1, steel)
        for (const offset of [-8, 8]) block(x + offset, y + 1, 1, 2, '#ffe1a0')
      }
      block(x - 1, 9, 3, 2, '#ff926b')
    }
    block(0, 45, width, 2, steel)
    block(0, 47, width, 8, '#829ba8')
    for (let i = 0; i < width / 5; i++)
      block(pick(width), 47 + pick(8), 2 + pick(9), 1, pick(4) ? '#a9bdc1' : '#ffe1a0')
  } else if (type === 'veneno') {
    sky('#8779a7', '#a28eb7', '#bca1c6', '#d2b2ce', '#e3c9d4')
    for (let x = 0; x < width; x += 2) {
      const y = Math.round(31 + 4 * Math.sin(x / 14) + 2 * Math.sin(x / 6))
      block(x, y, 2, 55 - y, '#ab97b8')
    }
    function roof(x: number, y: number, r: number) {
      const tile = x === center ? '#685878' : '#8c7999'
      block(x - r + 5, y + 7, r * 2 - 9, 11, x === center ? '#806980' : '#a18599')
      for (let i = x - r + 7; i <= x + r - 7; i += 4) block(i, y + 10, 2, 5, '#f2c3ad')
      for (let i = -r; i <= r; i++) {
        const d = Math.abs(i) / r
        const top = Math.floor(6 * Math.sin(d * 2.4))
        block(x + i, y + top, 1, 8 - top, tile)
        block(x + i, y + top, 1, 1, '#a18aa8')
      }
      block(x - r + 3, y + 8, 2 * r - 5, 1, '#c6959d')
    }
    for (let x = center % 52; x < width + 20; x += 52) if (x !== center) roof(x, 29 + pick(5), 16)
    block(center, 7, 1, 10, '#685878')
    for (let i = 1; i <= 3; i++) block(center - i, 7 + 2 * i, 2 * i + 1, 1, '#685878')
    roof(center, 14, 14)
    roof(center, 27, 21)
    block(0, 45, width, 10, '#b4a1bf')
    for (let i = 0; i < width / 13; i++)
      block(pick(width), 42 + pick(11), 9 + pick(23), 1, '#d4bed3')
    for (const edge of [8, width - 16]) {
      for (const x of [edge - 4, edge + 3, edge + 10]) {
        const y = 12 + pick(18)
        block(x, y, 2, 55 - y, '#615878')
        for (let j = y; j < 52; j += 8) {
          block(x - 1, j, 4, 1, '#887397')
          const sign = pick(2) ? 1 : -1
          for (let i = 0; i < 5; i++) {
            block(x + i * sign, j - i, 2, 1, '#696283')
            block(x + (i + 2) * sign, j - 3 + Math.floor(i / 2), 3, 1, '#756487')
          }
        }
      }
    }
  } else if (type === 'psiquico') {
    sky('#39376d', '#504780', '#665894', '#8371a4', '#a989b1')
    for (let i = 0; i < width / 4; i++) {
      const x = pick(width)
      const y = 2 + pick(22)
      block(x, y, 1, 1, '#e1d8ef')
      if (!pick(10)) {
        block(x - 1, y, 3, 1, '#e1d8ef')
        block(x, y - 1, 1, 3, '#e1d8ef')
      }
    }
    for (let i = -5; i <= 5; i++) {
      const r = Math.round(Math.sqrt(30 - i * i))
      block(center - r, 12 + i, 2 * r + 1, 1, '#ffedca')
    }
    buildings(45, 16, '#83719d')
    buildings(51, 22, '#575582', '#a89ecb')
    buildings(55, 9, '#484675', '#8886b8')
  }
}
