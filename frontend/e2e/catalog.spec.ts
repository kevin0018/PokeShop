import { test, expect } from '@playwright/test'

test('the catalog previews, adds and navigates to the same selection on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.route('https://raw.githubusercontent.com/**', (route) => route.abort())
  await page.goto('/catalogo')
  const rows = page.locator('.channel-row')
  const stage = page.locator('.catalog-stage')
  await expect(rows.first()).toBeVisible()
  await rows.first().getByRole('radio').press('ArrowDown')
  await expect(rows.nth(1).getByRole('radio')).toBeChecked()
  await expect(stage.getByRole('heading')).toHaveText(
    await rows.nth(1).getByRole('heading').innerText(),
  )
  await rows.nth(3).getByRole('radio').check()
  const name = await rows.nth(3).getByRole('heading').innerText()
  const link = rows.nth(3).getByRole('link')
  await expect(stage.getByRole('heading')).toHaveText(name)
  await expect(stage.getByRole('link')).toHaveAttribute('href', (await link.getAttribute('href'))!)
  await stage.getByRole('button', { name: 'Añadir al carrito' }).click()
  await expect(page.locator('.cart-notice')).toContainText(name)
  await rows.nth(16).getByRole('radio').check()
  await expect(stage.getByRole('heading')).toHaveText(
    await rows.nth(16).getByRole('heading').innerText(),
  )
  await expect(stage).toBeInViewport({ ratio: 0.95 })
  await expect(rows.nth(16)).toBeInViewport()
  await page.getByRole('button', { name: 'Fuego', exact: true }).click()
  await expect(page).toHaveURL(/type=fuego/)
  await expect(rows.first()).toContainText('Fuego')
  await page.locator('.price-order').click()
  await expect(page).toHaveURL(/sort=price_asc/)
  await page.locator('.price-order').click()
  await expect(page).toHaveURL(/sort=price_desc/)
  await stage.getByRole('link').click()
  await page.getByRole('link', { name: 'Volver al catálogo' }).click()
  await expect(page).toHaveURL(/type=fuego.*sort=price_desc/)
  await expect(page.locator('.cart-count')).toHaveText('1')
})

test('the budget filter uses trainer offers before pagination, including later API batches', async ({
  page,
}) => {
  const fixtures = Array.from({ length: 103 }, (_, index) => ({
    id: index + 1,
    name: 'Demo ' + (index + 1),
    types: ['planta'],
    image_url: '/studio/1.webp',
    stock: 1,
    price_cents: 500,
    price: index >= 78 ? 100 : 300,
  }))
  await page.route('**/api/v1/adventure/session', (route) =>
    route.fulfill({
      json: {
        username: 'test',
        credits: 100,
        team: [],
        collection: [],
        medals: [],
        battle_id: null,
      },
    }),
  )
  await page.route('**/api/v1/adventure/shop', (route) =>
    route.fulfill({ json: { items: fixtures } }),
  )
  await page.route('**/api/v1/pokemon?**', (route) => {
    const params = new URL(route.request().url()).searchParams
    const start = Number(params.get('offset'))
    const end = start + Number(params.get('limit'))
    const items = fixtures.slice(start, end)
    return route.fulfill({ json: { items, total: fixtures.length } })
  })
  await page.goto('/catalogo?type=planta')
  const affordable = page.getByRole('checkbox', { name: 'Con mi saldo' })
  await affordable.check()
  await expect(page).toHaveURL(/affordable=true/)
  const rows = page.locator('.channel-row')
  await expect(page.locator('.results-bar')).toContainText('25 Pokémon')
  await expect(rows).toHaveCount(24)
  await expect(rows.first().getByRole('heading')).toHaveText('Demo 79')
  await expect(rows.first()).toContainText('100 créditos')
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first().getByRole('heading')).toHaveText('Demo 103')
  await page.reload()
  await expect(affordable).toBeChecked()
  await expect(rows.first().getByRole('heading')).toHaveText('Demo 103')
  await page.getByRole('checkbox', { name: 'Solo Pokémon disponibles para combatir' }).uncheck()
  await expect(page).not.toHaveURL(/affordable|page=/)
  await expect(page).toHaveURL(/type=planta/)
  await expect(page.locator('.results-bar')).toContainText('103 Pokémon')
})
