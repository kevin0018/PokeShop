import { test, expect } from '@playwright/test'

test('the public atlas opens details, filters and adds a species on a phone', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.route('https://raw.githubusercontent.com/**', (route) => route.abort())
  await page.goto('/catalogo')
  const atlas = page.locator('.visitor-atlas')
  await expect(atlas.getByRole('article')).toHaveCount(3)
  await expect(page.locator('.catalog-demo')).toContainText('Precios ficticios')
  await expect(page.locator('.trainer-shelves, .catalog-trainer')).toHaveCount(0)
  await expect(atlas.locator('.plate')).toContainText('€')
  await page.screenshot({ path: testInfo.outputPath('atlas-mobile.png'), fullPage: true })
  await atlas.getByRole('button', { name: 'Añadir Bulbasaur al carrito', exact: true }).click()
  await expect(page.locator('.cart-notice')).toContainText('Bulbasaur')
  const jump = page.getByRole('textbox', { name: 'Ir a la página' })
  await jump.fill('0')
  await jump.press('Enter')
  await expect(jump).toHaveValue('1')
  await jump.fill('4')
  await jump.press('Enter')
  await expect(page).toHaveURL(/page=4/)
  const { items } = await (await page.request.get('/api/v1/pokemon?offset=9&limit=1')).json()
  await expect(atlas.locator('.card-art').first()).toHaveAttribute(
    'href',
    '/pokemon/' + items[0].id,
  )
  await page.getByRole('button', { name: 'Fuego', exact: true }).click()
  await expect(page).toHaveURL(/type=fuego/)
  await expect(page).not.toHaveURL(/page=/)
  await expect(atlas.getByRole('article').first()).toContainText('Fuego')
  await page.locator('.price-order').click()
  await expect(page).toHaveURL(/sort=price_asc/)
  await page.locator('.price-order').click()
  await expect(page).toHaveURL(/sort=price_desc/)
  const link = atlas.locator('.plate .card-art')
  const href = await link.getAttribute('href')
  await link.click()
  await expect(page).toHaveURL(href!)
  await page.getByRole('link', { name: 'Volver al catálogo' }).click()
  await expect(page).toHaveURL(/type=fuego.*sort=price_desc/)
  await expect(page.locator('.cart-count')).toHaveText('1')
  await expect(link).toHaveAttribute('href', href!)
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
  const rows = page.locator('.shelf-item')
  await expect(page.locator('.catalog-pager')).toContainText('25 Pokémon')
  await expect(rows).toHaveCount(12)
  await expect(rows.first().getByRole('radio')).toHaveAccessibleName('Demo 79')
  await expect(rows.first()).toContainText('100 créditos')
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click()
  await expect(rows.first().getByRole('radio')).toHaveAccessibleName('Demo 91')
  await rows.first().getByRole('radio').press('ArrowRight')
  await expect(rows.nth(1).getByRole('radio')).toBeChecked()
  const counter = page.locator('.shop-counter')
  await expect(counter.getByRole('heading')).toHaveText('Demo 92')
  await rows.last().getByRole('radio').check()
  await expect(counter.getByRole('heading')).toHaveText('Demo 102')
  await page.setViewportSize({ width: 375, height: 812 })
  await expect(page).toHaveURL(/page=4/)
  await expect(rows).toHaveCount(6)
  await expect(rows.last().getByRole('radio')).toBeChecked()
  await expect(counter.getByRole('link')).toHaveAttribute('href', '/pokemon/102')
  await page.setViewportSize({ width: 1280, height: 900 })
  await expect(page).toHaveURL(/page=2/)
  await expect(rows).toHaveCount(12)
  await expect(counter.getByRole('heading')).toHaveText('Demo 102')
  await page.getByRole('button', { name: 'Siguiente', exact: true }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first().getByRole('radio')).toHaveAccessibleName('Demo 103')
  await page.reload()
  await expect(affordable).toBeChecked()
  await expect(rows.first().getByRole('radio')).toHaveAccessibleName('Demo 103')
  await page.getByRole('checkbox', { name: 'Solo Pokémon disponibles para combatir' }).uncheck()
  await expect(page).not.toHaveURL(/affordable|page=/)
  await expect(page).toHaveURL(/type=planta/)
  await expect(page.locator('.catalog-pager')).toContainText('103 Pokémon')
})
