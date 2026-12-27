import { expect, test, type Page } from '@playwright/test'

const shop = [
  'Bulbasaur',
  'Ivysaur',
  'Venusaur',
  'Charmander',
  'Charmeleon',
  'Charizard',
  'Squirtle',
].map((name, index) => ({
  id: index + 1,
  name,
  names: {},
  price: 300,
  types: index < 3 ? ['planta', 'veneno'] : index < 6 ? ['fuego'] : ['agua'],
  stats: {},
  image_url: '',
}))

// The response order must not decide which card receives a reading.
const recoveryReport = {
  items: [
    { id: 7, hp: 123, max_hp: 123, pp: 80, max_pp: 80, condition: null },
    { id: 1, hp: 124, max_hp: 124, pp: 85, max_pp: 85, condition: null },
    { id: 4, hp: 119, max_hp: 119, pp: 75, max_pp: 75, condition: null },
  ],
}

async function mockTeam(page: Page) {
  const writes: string[] = []
  await page.route('**/api/v1/adventure/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (route.request().method() !== 'GET') {
      writes.push(path)
      return route.abort()
    }
    if (path.endsWith('/session'))
      return route.fulfill({
        json: {
          username: 'trainer_demo',
          team: [1, 4, 7],
          medals: [],
          credits: 40,
          battle_id: null,
          collection: shop
            .filter((item) => [1, 4, 7].includes(item.id))
            .map((item) => ({
              ...item,
              level: 51,
              sale_price: 150,
              evolutions: item.id === 1 ? [{ id: 2, level: 51, ready: true, cost: 50 }] : [],
            })),
        },
      })
    return route.fulfill({ json: { items: path.endsWith('/shop') ? shop : [] } })
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  return writes
}

test('the team editor previews a leader, undo and evolution without changing the saved roster', async ({
  page,
}, testInfo) => {
  const writes = await mockTeam(page)
  await page.goto('/aventura')
  const center = page.locator('.center-hub')
  const slots = page.locator('.team-slot')
  await expect(center.getByRole('heading', { name: 'Centro Pokémon' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Mi equipo/, level: 2 })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mi equipo' })).toHaveCount(0)
  await expect(slots).toHaveCount(6)
  await expect(slots.first()).toContainText('Líder')
  await expect(slots.first()).toContainText('Nivel 51')
  await expect(slots.first()).toContainText('Veneno')
  await expect(slots.first().locator('.fighter-pixels')).toBeVisible()
  for (const width of [1340, 1100, 1024, 900, 768, 414, 375, 320]) {
    await page.setViewportSize({ width, height: 820 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const top = (await center.locator('.lobby').boundingBox())!.y
    for (const label of await center.locator('.lobby-map button span').all())
      expect((await label.boundingBox())!.y).toBeGreaterThan(top + 3)
    expect(
      await slots.evaluateAll((cards) =>
        cards.every((card) => card.scrollWidth <= card.clientWidth),
      ),
    ).toBe(true)
    const sprite = await slots.first().locator('.fighter-pixels').boundingBox()
    expect(sprite!.width).toBeGreaterThan(60)
    const actions = page.locator('.lobby-map button, .team-slot button')
    expect(
      await actions.evaluateAll((buttons) =>
        buttons.every((button) => {
          const box = button.getBoundingClientRect()
          return box.height >= 44 && box.width >= 44
        }),
      ),
    ).toBe(true)
  }
  await center.getByRole('button', { name: 'Abrir PC' }).click()
  await expect(page.getByRole('dialog', { name: 'Tu colección' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(center.getByRole('button', { name: 'Abrir PC' })).toBeFocused()
  await page.getByRole('button', { name: 'Hacer líder a Charmander' }).click()
  await expect(slots.first()).toContainText('Charmander')
  await expect(page.getByRole('button', { name: 'Ver evolución de Bulbasaur' })).toBeDisabled()
  await page.getByRole('button', { name: 'Deshacer cambios' }).click()
  await expect(slots.first()).toContainText('Bulbasaur')
  await page.getByRole('button', { name: 'Ver evolución de Bulbasaur' }).click()
  const modal = page.getByRole('dialog', { name: 'Evoluciones' })
  await expect(modal).toContainText('Ivysaur')
  await expect(modal).toContainText('Te faltan 10 créditos')
  await expect(modal.getByRole('button', { name: 'Confirmar evolución' })).toBeDisabled()
  await expect(modal.locator('.fighter-pixels')).toHaveCount(2)
  await modal.getByRole('button', { name: 'Cancelar' }).click()
  await expect(modal).toBeHidden()
  await slots.last().getByRole('button').click()
  await expect(page.getByRole('dialog', { name: 'Tu colección' })).toBeVisible()
  await page.keyboard.press('Escape')
  expect(writes).toEqual([])
  await page.screenshot({ path: testInfo.outputPath('team-narrow.png'), fullPage: true })
})

test('keyboard help follows the current station on a narrow screen', async ({ page }) => {
  await mockTeam(page)
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/aventura')
  const trigger = page.getByRole('button', { name: 'Ayuda de aventura' })
  const help = page.getByRole('dialog', { name: 'Ayuda de aventura' })
  await expect(
    page.locator('.team-slot.occupied[aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"]'),
  ).toHaveCount(3)
  await expect(page.locator('.adventure-rules, .team-order-help')).toHaveCount(0)
  await expect(help).toBeHidden()
  await trigger.press('Enter')
  await expect(help).toContainText('Reglas de combate')
  await expect(help).toContainText('Alt')
  await expect(help).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Escape')
  await expect(help).toBeHidden()
  await expect(trigger).toBeFocused()

  await page.getByRole('button', { name: 'Gimnasios', exact: true }).press('Enter')
  await expect(page.locator('.kanto-terrain')).toBeVisible()
  await trigger.press('Space')
  await expect(help).toContainText('Reglas de combate')
  await expect(help).not.toContainText('Alt')
  await page.keyboard.press('Escape')
  await expect(help).toBeHidden()
  await expect(trigger).toBeFocused()
})

test('the nurse waits for the trainer to reach the counter before checking the team', async ({
  page,
}) => {
  await mockTeam(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const visits: string[] = []
  await page.route('**/api/v1/adventure/recovery', async (route) => {
    const arrived = await page
      .locator('.lobby-player[data-position="counter"]:not([data-walking-to])')
      .count()
    visits.push(arrived ? route.request().method() : 'before arrival')
    return route.fulfill({ json: recoveryReport })
  })
  await page.goto('/aventura')
  // Hold each walk until the test finishes it, independent of the frame rate.
  await page.addStyleTag({
    content: '.lobby-player[data-walking-to] { animation-play-state: paused !important }',
  })
  const player = page.locator('.lobby-player')
  const care = page.getByRole('button', { name: 'Curación' })
  const pc = page.getByRole('dialog', { name: 'Tu colección' })
  const finishWalk = () => player.evaluate((el) => el.getAnimations().forEach((a) => a.finish()))

  await care.press('Enter')
  await expect(player).toHaveAttribute('data-walking-to', 'counter')
  await expect(player).toHaveAttribute('data-position', 'lobby')
  await page.keyboard.press('Enter')
  expect(visits).toEqual([])
  await finishWalk()
  await expect(page.locator('.slot-recovery')).toHaveCount(3)
  expect(visits).toEqual(['GET'])
  await care.click()
  await expect.poll(() => visits).toEqual(['GET', 'GET'])

  await page.getByRole('button', { name: 'Abrir PC', exact: true }).click()
  await expect(player).toHaveAttribute('data-walking-to', 'pc')
  await expect(player).toHaveAttribute('data-position', 'counter')
  await expect(pc).toBeHidden()
  await finishWalk()
  await expect(pc).toBeVisible()
  await expect(player).toHaveAttribute('data-position', 'pc')
  await expect(player).not.toHaveAttribute('data-walking-to')
  await page.keyboard.press('Escape')
  await care.click()
  await expect(player).toHaveAttribute('data-walking-to', 'counter')
  await expect(player).toHaveAttribute('data-position', 'pc')
  await page.getByRole('button', { name: 'Gimnasios', exact: true }).click()
  await expect(player).toHaveCount(0)
  expect(visits).toEqual(['GET', 'GET'])

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button', { name: 'Centro', exact: true }).click()
  await care.click()
  await expect(page.locator('.slot-recovery')).toHaveCount(3)
  expect(visits).toEqual(['GET', 'GET', 'GET'])
})

test('the nurse checks the saved team inline, allows retry and discards late results', async ({
  page,
}) => {
  const writes = await mockTeam(page)
  const recovery = '**/api/v1/adventure/recovery'
  const methods: string[] = []
  const first = Promise.withResolvers<void>()
  const late = Promise.withResolvers<void>()
  await page.route(recovery, async (route) => {
    methods.push(route.request().method())
    if (methods.length === 1) {
      await first.promise
      return route.fulfill({ status: 503, json: { detail: 'catalogNotReady' } })
    }
    if (methods.length === 3) await late.promise
    return route.fulfill({ json: recoveryReport })
  })

  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/aventura?tab=team')
  const care = page.getByRole('button', { name: 'Curación' })
  const status = page.locator('.nurse-message').getByRole('status')
  const readings = page.locator('.team-slot .slot-recovery')
  await expect(page.locator('.lobby-map')).toBeVisible()
  await expect(page.locator('.team-slot.occupied')).toHaveCount(3)

  await care.focus()
  await page.keyboard.press('Enter')
  await expect(status).toContainText('Revisando')
  await expect(care).toBeFocused()
  await page.keyboard.press('Enter')
  first.resolve()
  await expect(status).toContainText('No se pudo revisar')
  await expect(care).toBeFocused()
  await expect(readings).toHaveCount(0)
  expect(methods).toEqual(['GET'])

  await care.click()
  await expect(status).toContainText('PS y PP completos')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(care).toBeFocused()
  await expect(readings).toHaveText([/124\/124.*85\/85/s, /119\/119.*75\/75/s, /123\/123.*80\/80/s])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  const promote = page.getByRole('button', { name: 'Hacer líder a Charmander' })
  const undo = page.getByRole('button', { name: 'Deshacer cambios' })
  await promote.click()
  await expect(readings).toHaveCount(0)
  await expect(care).toBeDisabled()
  await undo.click()
  await expect(readings).toHaveCount(0)

  const response = page.waitForResponse(recovery)
  await care.click()
  await expect(status).toContainText('Revisando')
  await promote.click()
  await expect(status).toContainText('Guarda o deshaz')
  // Undo before the response arrives, so checking only the final roster would be insufficient.
  await undo.click()
  late.resolve()
  await (await response).finished()
  await expect(care).toBeEnabled()
  await expect(status).not.toContainText('PS y PP completos')
  await expect(readings).toHaveCount(0)
  expect(methods).toEqual(['GET', 'GET', 'GET'])
  expect(writes).toEqual([])
})
