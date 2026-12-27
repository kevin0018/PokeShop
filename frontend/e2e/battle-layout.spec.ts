import { expect, test } from '@playwright/test'

test('a full party and the move list share the same space on every command change', async ({
  page,
}) => {
  const moves = ['Placaje', 'Látigo cepa', 'Hoja afilada', 'Bomba lodo'].map((name, index) => ({
    id: 'move-' + index,
    names: { es: name },
    type: 'planta',
    pp: 12,
    max_pp: 20,
    power: 50,
    accuracy: 100,
    ...(index === 3 && { effect: 'poison', chance: 30 }),
  }))
  const player = ['Bulbasaur', 'Ivysaur', 'Venusaur', 'Charmander', 'Charmeleon', 'Charizard'].map(
    (name, index) => ({
      id: index + 1,
      name,
      names: {},
      types: ['planta'],
      hp: 100,
      max_hp: 100,
      level: 51,
      condition: index % 2 ? 'burn' : null,
      front: '',
      back: '',
      moves,
    }),
  )
  const gym = { id: 1, leader: 'Brock', names: { es: 'Ciudad Plateada' }, type: 'roca' }
  const battle = {
    id: 'test',
    gym_id: gym.id,
    turn: 1,
    status: 'active',
    events: [],
    player,
    player_active: 0,
    opponent: [{ ...player[0], id: 74, name: 'Geodude' }],
    opponent_active: 0,
  }
  const trainer = {
    username: 'demo',
    team: player.map((p) => p.id),
    collection: player,
    medals: [],
    credits: 0,
    battle_id: battle.id,
  }
  const writes: string[] = []
  await page.route('**/api/v1/adventure/**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (route.request().method() !== 'GET') {
      writes.push(path)
      return route.abort()
    }
    if (path.endsWith('/session')) return route.fulfill({ json: trainer })
    if (path.endsWith('/battles/test')) return route.fulfill({ json: battle })
    return route.fulfill({ json: { items: path.endsWith('/gyms') ? [gym] : [] } })
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/aventura')
  const fight = page.getByRole('button', { name: 'Luchar', exact: true })
  const change = page.getByRole('button', { name: 'Cambiar', exact: true })
  await expect(fight).toBeEnabled()
  await page.evaluate(() => document.fonts.ready)
  const geometry = () =>
    page
      .locator(
        '.battle-arena, .battle-sprite, .fighter-hud, .battle-console, .fight-commands, .battle-orders',
      )
      .evaluateAll((elements) => elements.map((el) => el.getBoundingClientRect().toJSON()))
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [667, 375],
    [768, 1024],
    [1366, 850],
  ] as const) {
    await page.setViewportSize({ width, height })
    const initial = await geometry()
    for (let i = 0; i < 3; i++) {
      await change.click()
      await expect(page.locator('.battle-moves')).toBeHidden()
      await expect(page.getByRole('button', { name: /^Sacar a / })).toHaveCount(6)
      expect(await geometry()).toEqual(initial)
      await fight.click()
      await expect(page.locator('.battle-party')).toBeHidden()
      expect(await geometry()).toEqual(initial)
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollHeight <= innerHeight && scrollY === 0,
      ),
    ).toBe(true)
  }
  await change.click()
  await page.getByRole('button', { name: 'Rendirse', exact: true }).press('Tab')
  await expect(page.getByRole('button', { name: 'Sacar a Ivysaur' })).toBeFocused()
  expect(writes).toEqual([])
})
