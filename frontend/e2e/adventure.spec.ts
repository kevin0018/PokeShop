import { expect, test, type Page, type Request } from '@playwright/test'

async function checkBattleWidths(page: Page) {
  const arena = page.locator('.battle-arena')
  const moves = page.locator('.battle-moves button')
  await expect(moves.locator('.move-glyph[aria-hidden="true"]')).toHaveCount(4)
  const gauges = arena.getByRole('progressbar', { name: /.+: \d+ (?:de|of) \d+ (?:PS|HP)$/ })
  for (const width of [320, 375, 414, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await expect(gauges).toHaveCount(2)
    await expect(moves.first()).toBeVisible()
    const overflow = await arena.or(moves).evaluateAll((elements) =>
      elements
        .filter((el) => {
          const box = el.getBoundingClientRect()
          const parent = el.parentElement!.getBoundingClientRect()
          return (
            box.left < Math.max(parent.left, 0) - 1 ||
            box.right > Math.min(parent.right, innerWidth) + 1 ||
            (el.matches('button') && el.scrollWidth > el.clientWidth + 1)
          )
        })
        .map((el) => el.getAttribute('aria-label') || el.className),
    )
    expect(overflow, `Horizontal overflow at ${width}px`).toEqual([])
    const borders = await page
      .locator('.battle-screen, .fighter-hud, .battle-moves button')
      .evaluateAll((elements) =>
        elements
          .filter((el) => {
            const style = getComputedStyle(el)
            const edges = [style.borderTopWidth, style.borderLeftWidth, style.borderRightWidth]
            if (!el.matches('button')) edges.push(style.borderBottomWidth)
            return edges.some((edge) => parseFloat(edge) > 0)
          })
          .map((el) => el.getAttribute('aria-label') || el.className),
      )
    expect(borders, `Decorative borders at ${width}px`).toEqual([])
    for (const button of await moves.all()) {
      const box = await button.boundingBox()
      expect(box!.height).toBeGreaterThanOrEqual(44)
    }
  }
}

test('opening Adventure as a guest checks the session once', async ({ page }) => {
  const sessionPath = '/api/v1/adventure/session'
  const requests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === sessionPath) requests.push(request.method())
  })
  const session = page.waitForResponse(
    (response) => new URL(response.url()).pathname === sessionPath,
  )
  await page.goto('/aventura')
  await expect(page.locator('#trainer-password')).toBeVisible()
  const response = await session
  expect(response.status()).toBe(200)
  expect(await response.json()).toBeNull()
  expect(requests).toEqual(['GET'])
})

test('invited trainer buys a team, resumes a battle and earns the first badge', async ({
  page,
}, testInfo) => {
  // Only run registration against an explicitly configured disposable database.
  // eslint-disable-next-line playwright/no-skipped-test
  test.skip(
    !process.env.PLAYWRIGHT_ADVENTURE_CODE,
    'Requires an invitation from a disposable adventure preview database',
  )
  test.setTimeout(180000)
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' })
  await page.setViewportSize({ width: 375, height: 900 })
  await page.goto('/catalogo')
  const atlas = page.locator('.visitor-atlas')
  const shelves = page.locator('.trainer-shelves')
  const cartCount = page.locator('.cart-count')
  await atlas.getByRole('button', { name: 'Añadir Bulbasaur al carrito', exact: true }).click()
  await expect(cartCount).toHaveText('1')
  await page.locator('.site-header a[href="/aventura"]').click()
  await expect(
    page.getByRole('heading', { name: 'Acceso de entrenadores', exact: true }),
  ).toBeVisible()
  const account = page.getByRole('button', { name: 'Mi cuenta', exact: true })
  await account.click()
  await expect(page.getByRole('menuitem', { name: 'Entrar', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(account).toBeFocused()
  await account.click()
  await page.getByRole('menuitem', { name: 'Crear entrenador', exact: true }).click()
  await expect(page.getByLabel('Código de invitación', { exact: true })).toBeVisible()
  const username = `trainer_${Date.now()}`
  await page.getByLabel('Nombre de entrenador', { exact: true }).fill(username)
  await page.getByLabel('Contraseña', { exact: true }).fill('adventure-test-password')
  await page.getByLabel('Código de invitación', { exact: true }).fill('invalid-invitation-code')
  await page.getByRole('button', { name: 'Crear entrenador', exact: true }).last().click()
  await expect(page.getByRole('alert')).toContainText('invitación')
  await page
    .getByLabel('Código de invitación', { exact: true })
    .fill(process.env.PLAYWRIGHT_ADVENTURE_CODE!)
  await page.getByRole('button', { name: 'Crear entrenador', exact: true }).last().click()
  await expect(page.getByRole('heading', { name: 'Centro Pokémon' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /Mi equipo/, level: 2 })).toBeVisible()
  await expect(page.locator('.team-slot .empty-slot-access')).toHaveCount(6)
  await expect(page.locator('.care-access')).toBeDisabled()
  await expect(page.locator('.trainer-strip')).not.toContainText('créditos')
  await page.getByRole('button', { name: 'Mi cuenta', exact: true }).click()
  await expect(page.getByRole('menu')).toContainText('1000 créditos')
  await page.keyboard.press('Escape')
  await page.locator('.trainer-navigation').getByRole('link', { name: 'Catálogo' }).click()
  await expect(page).toHaveURL(/\/catalogo/)
  await expect(page.locator('.catalog-trainer')).toContainText('1000 créditos')
  await expect(page.locator('.catalog-pager')).toContainText('26 Pokémon')
  await expect(shelves).toBeVisible()
  await expect(atlas).toHaveCount(0)
  await expect(cartCount).toHaveText('0')
  await page.screenshot({ path: testInfo.outputPath('shelves-mobile.png'), fullPage: true })

  // Switch identities through the real menu without reloading the application.
  await page.getByRole('radio', { name: 'Charmander', exact: true }).check()
  await shelves.getByRole('button', { name: 'Añadir Charmander al carrito', exact: true }).click()
  const notice = page.locator('.cart-notice')
  await expect(notice).toContainText('Charmander')
  const noticeBounds = (await notice.boundingBox())!
  expect(noticeBounds.y + noticeBounds.height).toBeLessThan(
    (await shelves.locator('.shop-counter').boundingBox())!.y,
  )
  await account.click()
  await page.getByRole('menuitem', { name: 'Cerrar sesión', exact: true }).click()
  await expect(page).toHaveURL(/mode=login/)
  await page.locator('.site-header a[href="/catalogo"]').click()
  await expect(atlas).toBeVisible()
  await expect(shelves).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText(username)
  await expect(page.locator('body')).not.toContainText('créditos')
  await expect(cartCount).toHaveText('1')
  await page.locator('.shop-links a[href="/carrito"]').click()
  await expect(page.locator('.cart-line')).toContainText('Bulbasaur')
  await account.click()
  await page.getByRole('menuitem', { name: 'Entrar', exact: true }).click()
  await page.getByLabel('Nombre de entrenador', { exact: true }).fill(username)
  await page.getByLabel('Contraseña', { exact: true }).fill('adventure-test-password')
  await page.getByRole('button', { name: 'Entrar', exact: true }).last().click()
  await expect(page.locator('.trainer-strip')).toBeVisible()
  await page.locator('.site-header a[href="/catalogo"]').click()
  await expect(shelves.locator('[data-state=cart]')).toHaveCount(1)
  await expect(shelves.locator('.shelf-item:has([data-state=cart])')).toContainText('Charmander')
  await expect(page.locator('.catalog-trainer')).toContainText('1000 créditos')
  await expect(atlas).toHaveCount(0)
  await page.locator('.shop-links a[href="/carrito"]').click()
  await page.getByRole('button', { name: 'Vaciar carrito', exact: true }).click()
  await expect(cartCount).toHaveText('0')
  await page.locator('.site-header a[href="/catalogo"]').click()
  await expect(shelves).toBeVisible()
  for (const width of [320, 375, 414, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(shelves.getByRole('radio')).toHaveCount(width <= 700 ? 6 : 12)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const buy = shelves.locator('.catalog-purchase button')
    await expect(buy).toBeVisible()
    expect((await buy.boundingBox())!.height).toBeGreaterThanOrEqual(44)
  }
  await page.setViewportSize({ width: 1366, height: 768 })
  await expect(shelves.locator('.catalog-purchase button')).toBeInViewport({ ratio: 1 })
  await expect(notice).toBeHidden()
  await page.screenshot({ path: testInfo.outputPath('shelves-laptop.png'), fullPage: true })
  await page.goto('/catalogo?sort=price_asc')
  await expect(page.locator('.catalog-purchase strong').first()).toHaveText('100 créditos')
  await page.goto('/catalogo?sort=price_desc')
  await expect(page.locator('.catalog-purchase strong').first()).toHaveText('800 créditos')
  await page.goto('/catalogo')
  await page.getByRole('checkbox', { name: 'Solo Pokémon disponibles para combatir' }).uncheck()
  await expect(page.locator('.catalog-pager')).toContainText('1351 Pokémon')
  await page.locator('.shelf-item:has([data-state="unavailable"]) input').first().check()
  await expect(page.getByText('Todavía no disponible para combatir').first()).toBeVisible()
  await page.getByRole('checkbox', { name: 'Solo Pokémon disponibles para combatir' }).check()
  const counter = page.locator('.shop-counter')
  for (const name of ['Bulbasaur', 'Squirtle']) {
    await page.getByRole('radio', { name, exact: true }).check()
    await counter.getByRole('button', { name: `Añadir ${name} al carrito`, exact: true }).click()
    await expect(counter.getByRole('button')).toHaveAccessibleName('En el carrito')
    await expect(counter.getByRole('button')).toBeDisabled()
  }
  await page.getByRole('radio', { name: 'Charmander', exact: true }).check()
  await counter.getByRole('link', { name: 'Ver ficha' }).click()
  await expect(page.locator('.detail-purchase .catalog-purchase strong')).toHaveText('220 créditos')
  await expect(page.locator('.detail-price')).toHaveCount(0)
  await page.getByRole('button', { name: 'Añadir Charmander al carrito', exact: true }).click()
  await expect(page.getByRole('button', { name: 'En el carrito', exact: true })).toBeDisabled()
  await page.getByRole('link', { name: 'Volver al catálogo', exact: true }).click()
  await expect(page.getByRole('radio', { name: 'Charmander' })).toBeChecked()
  await expect(counter.getByRole('button')).toHaveAccessibleName('En el carrito')
  const beforeCheckout = await (await page.request.get('/api/v1/adventure/me')).json()
  expect(beforeCheckout.credits).toBe(1000)
  expect(beforeCheckout.collection).toHaveLength(0)
  await page.goto('/carrito')
  await page.reload()
  await expect(page.locator('.cart-line')).toHaveCount(3)
  await expect(page.locator('.summary-total')).toContainText('690 créditos')
  await expect(page.locator('.quantity-control')).toHaveCount(0)
  for (const width of [320, 375, 414, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  await page.route(
    '**/api/v1/adventure/checkout',
    async (route) => {
      await route.fetch()
      await route.abort()
    },
    { times: 1 },
  )
  await page.getByRole('button', { name: 'Confirmar compra', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('recuperado tu progreso')
  await page.reload()
  await page.getByRole('button', { name: 'Confirmar compra', exact: true }).click()
  await expect(page.locator('.mart-receipt li')).toHaveCount(3)
  await expect(page.locator('.mart-receipt')).toContainText('690 créditos')
  await expect(page.locator('.cart-line')).toHaveCount(0)
  await page.goto('/catalogo')
  await expect(page.locator('.catalog-trainer')).toContainText('310 créditos')
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.addStyleTag({ content: '#vue-devtools__anchor { display: none !important; }' })
  await page.screenshot({ path: testInfo.outputPath('catalog-trainer.png'), fullPage: true })
  await page.getByRole('link', { name: 'Mi equipo', exact: true }).click()
  await expect(page).toHaveURL(/tab=team/)
  await expect(page.locator('.center-hub .lobby-map')).toBeVisible()
  await expect(page.locator('.team-slot')).toHaveCount(6)
  await page.getByRole('button', { name: 'Gestionar colección', exact: true }).click()
  await expect(page.locator('.pc-box-grid > div')).toHaveCount(30)
  await page.getByRole('button', { name: 'Caja 2', exact: true }).click()
  await expect(page.locator('.pc-empty-slot')).toHaveCount(30)
  await page.getByRole('button', { name: 'Caja 1', exact: true }).click()
  for (const name of ['Bulbasaur', 'Squirtle', 'Charmander'])
    await page.getByRole('button', { name: `Seleccionar a ${name}`, exact: true }).click()
  await page.screenshot({ path: testInfo.outputPath('pc-desktop.png'), fullPage: true })
  for (const width of [320, 375, 414, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    const pc = await page.getByRole('dialog', { name: 'Tu colección', exact: true }).boundingBox()
    expect(pc!.x).toBeGreaterThanOrEqual(0)
    expect(pc!.x + pc!.width).toBeLessThanOrEqual(width)
  }
  await page.setViewportSize({ width: 375, height: 900 })
  await page.screenshot({ path: testInfo.outputPath('pc-mobile.png'), fullPage: true })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Gestionar colección', exact: true })).toBeFocused()
  await page.getByRole('button', { name: 'Guardar equipo', exact: true }).click()
  await expect(
    page.locator('.team-save').getByText('Equipo guardado', { exact: true }),
  ).toBeVisible()
  await page.reload()
  await expect(page.locator('.team-slot.occupied')).toHaveCount(3)
  await page.getByRole('button', { name: 'Mover a Squirtle antes', exact: true }).click()
  await expect(page.locator('.team-slot > strong')).toHaveText([
    'Squirtle',
    'Bulbasaur',
    'Charmander',
  ])
  await page.getByRole('button', { name: 'Guardar equipo', exact: true }).click()
  await page.reload()
  await expect(page.locator('.team-slot > strong')).toHaveText([
    'Squirtle',
    'Bulbasaur',
    'Charmander',
  ])
  await page.locator('.team-slot').nth(1).dragTo(page.locator('.team-slot').first())
  await expect(page.locator('.team-slot > strong')).toHaveText([
    'Bulbasaur',
    'Squirtle',
    'Charmander',
  ])
  await page.locator('.team-slot').first().focus()
  await page.keyboard.press('Alt+ArrowRight')
  await expect(page.locator('.team-slot > strong')).toHaveText([
    'Squirtle',
    'Bulbasaur',
    'Charmander',
  ])
  await expect(page.locator('.team-slot').nth(1)).toBeFocused()
  await page.keyboard.press('Alt+ArrowLeft')
  await page.getByRole('button', { name: 'Guardar equipo', exact: true }).click()
  for (const width of [320, 375, 414, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const remove = await page.locator('.slot-remove').first().boundingBox()
    expect(remove!.width).toBeGreaterThanOrEqual(44)
    expect(remove!.height).toBeGreaterThanOrEqual(44)
  }
  await page.screenshot({ path: testInfo.outputPath('team-desktop.png'), fullPage: true })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.setViewportSize({ width: 375, height: 900 })
  await page.screenshot({ path: testInfo.outputPath('team-mobile-dark.png'), fullPage: true })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.getByRole('button', { name: 'Gimnasios', exact: true }).click()
  const markers = page.locator('.city-marker')
  await expect(markers).toHaveCount(6)
  await expect(page.locator('.kanto-terrain img')).toHaveJSProperty('naturalWidth', 192)
  for (const width of [320, 375, 414, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    for (const marker of await markers.all()) await expect(marker).toBeVisible()
  }
  await page.screenshot({ path: testInfo.outputPath('gyms-desktop.png'), fullPage: true })
  await page.setViewportSize({ width: 375, height: 900 })
  await page.screenshot({ path: testInfo.outputPath('gyms-mobile.png'), fullPage: true })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.screenshot({ path: testInfo.outputPath('gyms-dark.png'), fullPage: true })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.getByRole('button', { name: 'Ver gimnasio de Misty', exact: true }).click()
  await expect(page.locator('.gym-dossier h3')).toHaveText('Misty')
  await expect(page.locator('.gym-dossier button')).toBeDisabled()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await markers.getByText('1', { exact: true }).click()
  await expect(page.locator('.gym-door-map:not(.interior)')).toBeVisible()
  await expect(page.locator('.gym-door-map.interior')).toBeVisible()
  await expect(page.locator('.gym-door-shot strong')).toHaveText('Brock')
  await expect(page.locator('.battle-arena')).toBeHidden()
  await expect(page.locator('.leader-line')).toContainText('Onix')
  await expect(page.locator('.pitched-ball')).toBeVisible()
  await expect(page.locator('.battle-entry')).toBeHidden()
  await expect(page.locator('.throwing-player')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Luchar', exact: true })).toBeDisabled()
  await expect(page.locator('.throwing-player')).toBeHidden()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.gym-world')).toHaveAttribute('data-type', 'roca')
  expect(await page.locator('.gym-world').boundingBox()).toMatchObject({
    x: 0,
    y: 0,
    ...page.viewportSize(),
  })
  await expect(page.locator('.battle-arena')).toBeVisible()
  await expect(page.locator('.adventure-heading')).toBeHidden()
  await expect(page.locator('.trainer-strip')).toBeHidden()
  await expect(page.locator('.site-header')).toBeHidden()
  await expect(page.locator('.site-footer')).toBeHidden()
  await expect(page.getByRole('button', { name: 'Ayuda de aventura' })).toHaveCount(0)
  await expect(page.locator('.battle-arena')).toHaveAttribute('data-type', 'roca')
  await expect(page.locator('.player-sprite')).toHaveAttribute('data-view', 'back')
  await page.reload()
  await expect(page.locator('.battle-arena')).toBeVisible()
  await checkBattleWidths(page)
  await page.setViewportSize({ width: 320, height: 740 })
  const commandRequests: string[] = []
  const recordTurn = (request: Request) => {
    commandRequests.push(request.method() + ' ' + new URL(request.url()).pathname)
  }
  page.on('request', recordTurn)
  await expect(page.getByRole('button', { name: 'Usar Látigo cepa' })).toContainText('25/25 PP')
  await page.getByRole('button', { name: 'Cambiar', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Sacar a Bulbasaur' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Sacar a Squirtle' })).toBeEnabled()
  await expect(page.locator('.battle-party')).toContainText('Cambiar consume un turno')
  await page.screenshot({ path: testInfo.outputPath('bench-mobile.png'), fullPage: true })
  const forfeit = page.getByRole('button', { name: 'Rendirse', exact: true })
  await forfeit.click()
  const confirmation = page.getByRole('dialog', { name: '¿Abandonar este combate?' })
  await expect(confirmation.getByRole('button', { name: 'Seguir luchando' })).toBeFocused()
  const fieldColor = await page
    .locator('.battle-screen')
    .evaluate((el) => getComputedStyle(el).backgroundColor)
  await expect(confirmation).toHaveCSS('background-color', fieldColor)
  await page.screenshot({ path: testInfo.outputPath('forfeit-mobile.png') })
  for (const [width, height] of [
    [320, 568],
    [667, 375],
    [1600, 500],
    [1280, 800],
  ] as const) {
    await page.setViewportSize({ width, height })
    const clipped = await confirmation.evaluate(
      (el) =>
        el.scrollWidth > el.clientWidth ||
        [...el.querySelectorAll('button')].some(
          (button) =>
            button.scrollWidth > button.clientWidth ||
            button.getBoundingClientRect().bottom > innerHeight,
        ),
    )
    expect(clipped, `Forfeit choices at ${width}×${height}`).toBe(false)
  }
  await page.screenshot({ path: testInfo.outputPath('forfeit-desktop.png') })
  await page.setViewportSize({ width: 320, height: 740 })
  await page.keyboard.press('Escape')
  await expect(forfeit).toBeFocused()
  await page.getByRole('button', { name: 'Luchar', exact: true }).click()
  await forfeit.focus()
  await page.keyboard.press('Tab')
  const firstMove = page.locator('.battle-moves button').first()
  await expect(firstMove).toBeFocused()
  await expect(firstMove).not.toHaveCSS('outline-style', 'none')
  await expect(firstMove).not.toHaveCSS('outline-width', '0px')
  await expect(page.locator('.gym-intro')).toContainText('Turno 1')
  expect(commandRequests).not.toContainEqual(expect.stringMatching(/^POST .*\/turns$/))
  page.off('request', recordTurn)
  await page.evaluate(() => localStorage.setItem('pokeshop.locale', 'en'))
  await page.reload()
  await page.getByRole('button', { name: 'Fight', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Use Vine whip', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Use Sludge bomb' })).toContainText('Poison 30%')
  await checkBattleWidths(page)
  await page.evaluate(() => localStorage.setItem('pokeshop.locale', 'es'))
  await page.reload()
  await page.setViewportSize({ width: 375, height: 900 })
  await page.addStyleTag({ content: '#vue-devtools__anchor { display: none !important; }' })
  await page.locator('h1').click()
  await page.screenshot({ path: testInfo.outputPath('battle-mobile.png'), fullPage: true })
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.screenshot({ path: testInfo.outputPath('battle-desktop.png'), fullPage: true })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.screenshot({ path: testInfo.outputPath('battle-dark.png'), fullPage: true })
  // Commit a real turn, then lose only its HTTP response. Recovery must not replay it.
  await page.route(
    '**/api/v1/adventure/battles/*/turns',
    async (route) => {
      await route.fetch()
      await route.abort()
    },
    { times: 1 },
  )
  await page.getByRole('button', { name: 'Luchar', exact: true }).click()
  await page.getByRole('button', { name: 'Usar Látigo cepa', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('recuperado tu progreso')
  await expect(page.locator('.gym-intro')).toContainText('Turno 2')
  const me = await (await page.request.get('/api/v1/adventure/me')).json()
  const replay = await page.request.post(`/api/v1/adventure/battles/${me.battle_id}/turns`, {
    headers: { 'X-CSRF-Token': me.csrf_token },
    data: { revision: 0, kind: 'move', move: 'vine-whip' },
  })
  expect(replay.status()).toBe(409)
  await page.getByRole('button', { name: 'Volver a intentar', exact: true }).click()
  await expect(page.locator('.gym-intro')).toContainText('Turno 2')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.reload()
  await page.getByRole('button', { name: 'Ver historial: turno 2', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Historial del combate' })).toContainText('Turno 1')
  await expect(page.locator('.history-turn')).toHaveCount(1)
  await expect(page.locator('.history-turn')).toContainText('Tú')
  await expect(page.locator('.history-turn')).toContainText('Brock')
  await page.keyboard.press('Escape')
  await expect(
    page.getByRole('button', { name: 'Ver historial: turno 2', exact: true }),
  ).toBeFocused()
  const move = page.getByRole('button', { name: 'Usar Látigo cepa', exact: true })
  await page.getByRole('button', { name: 'Luchar', exact: true }).click()
  await expect(move).toBeEnabled()
  const previousHp = await page.locator('.enemy-hud progress').getAttribute('value')
  await move.click()
  await expect(page.locator('.move-effect[data-move="vine-whip"]')).toBeVisible()
  await expect(page.locator('.enemy-hud progress')).toHaveAttribute('value', previousHp!)
  await expect(page.locator('.battle-arena')).toHaveAttribute('aria-busy', 'false')
  await expect(
    page.getByRole('heading', { name: '¡Medalla conseguida!', exact: true }),
  ).toBeVisible()
  await expect(page.locator('.battle-result')).toContainText('Subida de nivel')
  await expect(page.getByText('Has ganado 150 créditos.', { exact: true })).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Volver a los gimnasios', exact: true }),
  ).toBeFocused()
  await page.getByRole('button', { name: 'Ver historial: turno 2', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Historial del combate' })).toHaveCSS(
    'background-color',
    fieldColor,
  )
  await expect(page.locator('.history-turn')).toHaveCount(2)
  await page.screenshot({ path: testInfo.outputPath('history-desktop.png'), fullPage: true })
  await page.setViewportSize({ width: 375, height: 900 })
  await page.screenshot({ path: testInfo.outputPath('history-mobile.png'), fullPage: true })
  await page.getByRole('button', { name: 'Cerrar historial', exact: true }).click()
  await page.getByRole('button', { name: 'Volver a los gimnasios', exact: true }).click()
  await expect(page.locator('.site-header')).toBeVisible()
  await expect(page.locator('.site-footer')).toBeVisible()
  await expect(page.locator('.gym-world')).toBeHidden()
  await expect(page.locator('.trainer-strip')).toContainText('1 / 6 medallas')
  await page.getByRole('button', { name: 'Retar a Misty', exact: true }).and(markers).focus()
  await expect(page.locator('.gym-dossier button')).toHaveAccessibleName('Retar a Misty')
  await expect(page.locator('.gym-dossier button')).toBeEnabled()
  await page.getByRole('button', { name: 'Mi cuenta', exact: true }).click()
  await expect(page.getByRole('menu')).toContainText(username)
  await expect(page.getByRole('menu')).toContainText('460 créditos')
  await expect(page.getByRole('menu')).toContainText('1 / 6 medallas')
  await page.getByRole('menuitem', { name: 'Cerrar sesión', exact: true }).click()
  await expect(page.locator('.trainer-form')).toBeVisible()
  await page.getByLabel('Nombre de entrenador', { exact: true }).fill(username)
  await page.getByLabel('Contraseña', { exact: true }).fill('adventure-test-password')
  await page.getByRole('button', { name: 'Entrar', exact: true }).last().click()
  await expect(page.locator('.trainer-strip')).toContainText('1 / 6 medallas')
  await expect(page.locator('.team-slot.occupied')).toHaveCount(3)
  await page.getByRole('button', { name: 'Gestionar colección', exact: true }).click()
  await page.getByRole('button', { name: /Vender a Charmander/ }).click()
  await expect(page.getByRole('dialog', { name: 'Vender Pokémon', exact: true })).toContainText(
    '110 créditos',
  )
  for (const width of [320, 375, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    const box = await page
      .getByRole('dialog', { name: 'Vender Pokémon', exact: true })
      .boundingBox()
    expect(Math.abs(box!.x + box!.width / 2 - width / 2)).toBeLessThan(2)
    expect(Math.abs(box!.y + box!.height / 2 - 450)).toBeLessThan(2)
  }
  await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(page.locator('.team-slot.occupied')).toHaveCount(3)
  await page.getByRole('button', { name: /Vender a Charmander/ }).click()
  await page.getByRole('button', { name: 'Confirmar venta', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Vender Pokémon', exact: true })).toBeHidden()
  await page.getByRole('button', { name: 'Cerrar PC', exact: true }).click()
  await expect(page.locator('.trainer-strip')).not.toContainText('créditos')
  await expect(page.locator('.team-slot.occupied')).toHaveCount(2)
  await page.reload()
  await page.getByRole('button', { name: 'Mi cuenta', exact: true }).click()
  await expect(page.getByRole('menu')).toContainText('570 créditos')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Gestionar colección', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Seleccionar a Charmander' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/aventura$/)
  const care = page.getByRole('button', { name: 'Curación' })
  const checkup = page.locator('.nurse-message').getByRole('status')
  const readings = page.locator('.team-slot .slot-recovery')
  const recovery = page.waitForResponse('**/api/v1/adventure/recovery')
  await care.click()
  const response = await recovery
  expect(response.request().method()).toBe('GET')
  expect(response.status()).toBe(200)
  await expect(checkup).toContainText('PS y PP completos')
  await expect(care).toBeFocused()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.team-slot > strong')).toHaveText(['Bulbasaur', 'Squirtle'])
  await expect(readings).toHaveCount(2)
  const { items } = await response.json()
  expect(items).toHaveLength(2)
  for (const [index, item] of items.entries()) {
    await expect(readings.nth(index)).toContainText(`${item.hp}/${item.max_hp}`)
    await expect(readings.nth(index)).toContainText(`${item.pp}/${item.max_pp}`)
  }
  await page.getByRole('button', { name: /Evoluciones/ }).click()
  await page.getByRole('button', { name: 'Evolucionar de Bulbasaur a Ivysaur' }).click()
  await expect(page.locator('.evolution-quote dd')).toHaveText([
    '570 créditos',
    '50 créditos',
    '520 créditos',
  ])
  const request = page.waitForRequest('**/api/v1/adventure/evolutions')
  await page.getByRole('button', { name: 'Confirmar evolución' }).click()
  const transaction = (await request).postDataJSON()
  expect(transaction).toMatchObject({
    pokemon_id: 1,
    target_id: 2,
    cost: 50,
    request_id: expect.any(String),
  })
  await expect(page.getByRole('dialog')).toContainText('Bulbasaur ha evolucionado a Ivysaur')
  await page.keyboard.press('Escape')
  await expect(readings).toHaveCount(0)
  await expect(checkup).not.toContainText('PS y PP completos')
  await page.reload()
  await account.click()
  await expect(page.getByRole('menu')).toContainText('520 créditos')
  await page.keyboard.press('Escape')
  await expect(page.locator('.team-slot > strong')).toHaveText(['Ivysaur', 'Squirtle'])
  await expect(page.locator('.team-slot').first()).toContainText('Nivel 51')
  await page.getByRole('button', { name: /Evoluciones/ }).click()
  await expect(
    page.getByRole('button', { name: 'Evolucionar de Ivysaur a Venusaur' }),
  ).toBeDisabled()
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 320, height: 900 })
  await page.getByRole('button', { name: 'Gimnasios', exact: true }).click()
  const writes: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('/adventure/') && request.method() !== 'GET')
      writes.push(request.method())
  })
  await page.getByRole('button', { name: 'Repeticiones' }).click()
  await page.getByRole('button', { name: /Repetir combate contra Brock/ }).click()
  const archive = page.getByRole('dialog', { name: 'Repeticiones' })
  await expect(archive).toContainText('Turno 1')
  await expect(archive.locator('.replay-board')).toContainText('Bulbasaur')
  await expect(archive.locator('.replay-board')).toContainText('Onix')
  await page.getByRole('button', { name: 'Turno siguiente' }).click()
  await expect(archive).toContainText('Turno 2')
  await expect(archive.locator('progress').last()).toHaveAttribute('value', '0')
  await page.getByRole('button', { name: 'Turno anterior' }).click()
  await page.getByRole('button', { name: 'Reproducir' }).click()
  await expect(archive).toContainText('Turno 2')
  expect(await archive.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.screenshot({ path: testInfo.outputPath('replay-mobile.png') })
  await page.keyboard.press('Escape')
  expect(writes).toEqual([])
  expect(errors).toEqual([])
})
