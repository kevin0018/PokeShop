import { expect, test } from '@playwright/test'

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

test('the team editor previews a leader, undo and evolution without changing the saved roster', async ({
  page,
}, testInfo) => {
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
  await page.goto('/aventura')
  const center = page.locator('.center-hub')
  await expect(center.getByRole('heading', { name: 'Centro Pokémon' })).toBeVisible()
  await expect(page.locator('.team-slot')).toHaveCount(0)
  for (const width of [1340, 900, 375, 320]) {
    await page.setViewportSize({ width, height: 820 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const top = (await center.locator('.lobby').boundingBox())!.y
    for (const label of await center.locator('.lobby-map button span').all())
      expect((await label.boundingBox())!.y).toBeGreaterThan(top + 3)
  }
  await center.getByRole('button', { name: 'Abrir PC' }).click()
  await expect(page.getByRole('dialog', { name: 'Tu colección' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(center.getByRole('button', { name: 'Abrir PC' })).toBeFocused()
  await center.getByRole('button', { name: 'Mi equipo' }).click()
  await expect(page).toHaveURL(/tab=team/)
  const slots = page.locator('.team-slot')
  await expect(slots).toHaveCount(6)
  await expect(slots.first()).toContainText('Líder')
  await expect(slots.first()).toContainText('Nivel 51')
  await expect(slots.first()).toContainText('Veneno')
  await expect(slots.first().locator('.fighter-pixels')).toBeVisible()
  for (const width of [1340, 768, 414, 375, 320]) {
    await page.setViewportSize({ width, height: 820 })
    expect(
      await slots.evaluateAll((cards) =>
        cards.every((card) => card.scrollWidth <= card.clientWidth),
      ),
    ).toBe(true)
    const sprite = await slots.first().locator('.fighter-pixels').boundingBox()
    expect(sprite!.width).toBeGreaterThan(60)
    const actions = page.locator('.team-slot button')
    expect(
      await actions.evaluateAll((buttons) =>
        buttons.every((button) => button.clientHeight >= 44 && button.clientWidth >= 44),
      ),
    ).toBe(true)
  }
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
