import { expect, test, type Page, type Request } from '@playwright/test'

async function openCenter(
  page: Page,
  { retry, loseResponse = false }: { retry?: Promise<void>; loseResponse?: boolean } = {},
) {
  const writes: Request[] = []
  const collection = [
    { id: 1, name: 'Bulbasaur', types: ['planta', 'veneno'] },
    { id: 4, name: 'Charmander', types: ['fuego'] },
    { id: 7, name: 'Squirtle', types: ['agua'] },
  ].map((member) => ({
    ...member,
    names: {},
    price: 300,
    sale_price: 150,
    stats: {},
    image_url: '',
    level: 50,
    evolutions: [],
  }))
  const trainer = {
    username: 'pc_demo',
    team: [1, 4],
    medals: [],
    credits: 300,
    battle_id: null,
    csrf_token: 'demo',
    collection,
  }
  await page.route('**/api/v1/adventure/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (request.method() === 'GET') {
      if (path.endsWith('/session')) return route.fulfill({ json: trainer })
      return route.fulfill({ json: { items: path.endsWith('/shop') ? collection : [] } })
    }
    writes.push(request)
    if (request.method() === 'POST' && path.endsWith('/sales')) {
      const { pokemon_id } = request.postDataJSON()
      trainer.collection = trainer.collection.filter((member) => member.id !== pokemon_id)
      trainer.team = trainer.team.filter((id) => id !== pokemon_id)
      trainer.credits += 150
      return route.fulfill({ json: { ok: true, refund: 150 } })
    }
    if (request.method() !== 'PUT' || !path.endsWith('/team')) return route.abort()
    if (retry && writes.length === 1)
      return route.fulfill({ status: 503, json: { detail: 'connectionError' } })
    await retry
    trainer.team = request.postDataJSON().ids
    if (loseResponse) return route.abort()
    return route.fulfill({ json: { ok: true } })
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/aventura')
  return writes
}

const transfer = (page: Page, name = 'Bulbasaur') =>
  page.getByRole('dialog', { name: `¿Enviar a ${name} al PC?`, exact: true })

test('sending a member to the PC from the Center only edits the draft', async ({ page }) => {
  const writes = await openCenter(page)
  const remove = page.locator('.team-slot .slot-remove').first()
  const names = page.locator('.team-slot > strong')
  const dialog = transfer(page)
  await remove.click()
  await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(remove).toBeFocused()
  await expect(names).toHaveText(['Bulbasaur', 'Charmander'])

  await remove.press('Enter')
  await dialog.getByRole('button', { name: 'Enviar al PC', exact: true }).click()
  await expect(names).toHaveText(['Charmander'])
  await page.getByRole('button', { name: 'Deshacer cambios' }).click()
  await expect(names).toHaveText(['Bulbasaur', 'Charmander'])
  expect(writes).toEqual([])
})

test('party buttons, selected box cells and drops ask about storage separately from sales', async ({
  page,
}) => {
  const writes = await openCenter(page)
  await page.getByRole('button', { name: 'Abrir PC', exact: true }).click()
  const party = page.locator('.storage-party-slot button').first()
  const selected = page.locator('.pc-box-grid button[aria-pressed="true"]')
  const dialog = transfer(page)
  for (const action of [
    () => party.click(),
    () => selected.first().click(),
    () => party.dragTo(page.locator('.storage-box')),
  ]) {
    await action()
    const cancel = dialog.getByRole('button', { name: 'Cancelar' })
    await expect(cancel).toBeFocused()
    await cancel.click()
    await expect(dialog).toBeHidden()
    await expect(selected).toHaveCount(2)
  }
  await page.getByRole('button', { name: /Vender a Bulbasaur/ }).click()
  const sale = page.getByRole('dialog', { name: 'Vender Pokémon', exact: true })
  await expect(sale.getByRole('button', { name: 'Cancelar' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(sale).toBeHidden()
  await expect(selected).toHaveCount(2)
  expect(writes).toEqual([])
})

test('the mobile PC preserves a failed draft and saves once on repeated Enter without shifting actions', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 })
  const retry = Promise.withResolvers<void>()
  const writes = await openCenter(page, { retry: retry.promise })
  await page.getByRole('button', { name: 'Abrir PC', exact: true }).click()
  const pc = page.getByRole('dialog', { name: 'Tu colección' })
  const add = pc.getByRole('button', { name: 'Seleccionar a Squirtle' })
  const footer = pc.locator('.pc-footer')
  const buttons = footer.getByRole('button')
  const save = footer.getByRole('button', { name: 'Guardar equipo' })
  const back = footer.getByRole('button', { name: 'Volver al equipo' })
  await add.click()
  await expect(buttons).toHaveCount(2)
  await expect(back).toBeVisible()
  await save.click()
  await expect(pc.getByRole('alert')).toBeVisible()
  await expect(add).toHaveAttribute('aria-pressed', 'true')
  await expect(save).toBeEnabled()

  await save.press('Enter')
  await page.keyboard.press('Enter')
  await expect(save).toBeDisabled()
  await footer.scrollIntoViewIfNeeded()
  const positions = () =>
    buttons.evaluateAll((elements) =>
      elements.map((element) => {
        const { x, y } = element.getBoundingClientRect()
        return [x, y]
      }),
    )
  const pending = await positions()
  retry.resolve()
  await expect(footer.getByRole('status').filter({ hasText: 'Equipo guardado' })).toBeVisible()
  await expect(save).toBeDisabled()
  await expect(back).toBeInViewport({ ratio: 1 })
  expect(await positions()).toEqual(pending)
  expect(writes.map((r) => r.postDataJSON())).toEqual([{ ids: [1, 4, 7] }, { ids: [1, 4, 7] }])
  await back.click()
  await page.reload()
  await expect(page.locator('.team-slot > strong')).toHaveText([
    'Bulbasaur',
    'Charmander',
    'Squirtle',
  ])
})

test('saving an empty team keeps every companion in the PC', async ({ page }) => {
  const writes = await openCenter(page)
  await page.getByRole('button', { name: 'Abrir PC', exact: true }).click()
  for (const name of ['Bulbasaur', 'Charmander']) {
    await page.locator('.storage-party-slot button').first().click()
    await transfer(page, name).getByRole('button', { name: 'Enviar al PC' }).click()
  }
  await page.locator('.pc-footer').getByRole('button', { name: 'Guardar equipo' }).click()
  await expect(page.locator('.pc-footer').getByRole('status')).toContainText('Equipo guardado')
  expect(writes.map((request) => request.postDataJSON())).toEqual([{ ids: [] }])
  await page.reload()
  await expect(page.getByRole('button', { name: 'Curación' })).toBeDisabled()
  await page.getByRole('button', { name: 'Abrir PC', exact: true }).click()
  await expect(page.locator('.pc-box-grid button[aria-pressed="false"]')).toHaveCount(3)
})

test('a lost save response reconciles the committed team without another PUT', async ({ page }) => {
  const writes = await openCenter(page, { loseResponse: true })
  await page.getByRole('button', { name: 'Abrir PC', exact: true }).click()
  await page.getByRole('button', { name: 'Seleccionar a Squirtle' }).click()
  const footer = page.locator('.pc-footer')
  const save = footer.getByRole('button', { name: 'Guardar equipo' })
  await save.click()
  await expect(footer.getByRole('alert')).toContainText('recuperado tu progreso')
  await expect(save).toBeDisabled()
  await footer.getByRole('button', { name: 'Volver al equipo' }).click()
  await expect(page.locator('.team-save').getByRole('button')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.team-slot > strong')).toHaveText([
    'Bulbasaur',
    'Charmander',
    'Squirtle',
  ])
  expect(writes.map((request) => request.postDataJSON())).toEqual([{ ids: [1, 4, 7] }])
})

test('selling a member preserves unrelated draft edits until undo', async ({ page }) => {
  const writes = await openCenter(page)
  await page.getByRole('button', { name: 'Abrir PC', exact: true }).click()
  await page.getByRole('button', { name: 'Seleccionar a Squirtle' }).click()
  await page.getByRole('button', { name: 'Vender a Bulbasaur' }).click()
  await page.getByRole('button', { name: 'Confirmar venta' }).click()
  await page.getByRole('button', { name: 'Volver al equipo' }).click()
  const names = page.locator('.team-slot > strong')
  await expect(names).toHaveText(['Charmander', 'Squirtle'])
  await page.getByRole('button', { name: 'Deshacer cambios' }).click()
  await expect(names).toHaveText(['Charmander'])
  expect(writes.map((request) => request.postDataJSON())).toEqual([
    { pokemon_id: 1, request_id: expect.any(String) },
  ])
})

test('the saved message leaves mobile team controls uncovered', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 })
  const writes = await openCenter(page)
  const slots = page.locator('.team-slot')
  await slots.first().press('Alt+ArrowRight')
  await page.getByRole('button', { name: 'Guardar equipo', exact: true }).click()
  const status = page.locator('.team-save [role="status"]')
  await expect(status).toHaveText('Equipo guardado')
  await slots.nth(1).evaluate((slot) => slot.scrollIntoView({ block: 'end', behavior: 'instant' }))
  const bottom = await slots.last().evaluate((slot) => slot.getBoundingClientRect().bottom)
  expect((await status.boundingBox())!.y).toBeGreaterThanOrEqual(bottom)
  expect(writes).toHaveLength(1)
})

test('keyboard focus returns to the edited slot after saving or undoing an edit', async ({
  page,
}) => {
  const writes = await openCenter(page)
  const slots = page.locator('.team-slot')
  await slots.first().press('Alt+ArrowRight')
  await page.getByRole('button', { name: 'Guardar equipo', exact: true }).press('Enter')
  await expect(page.locator('.team-save [role="status"]')).toHaveText('Equipo guardado')
  await expect(slots.nth(1)).toBeFocused()
  await page.keyboard.press('Alt+ArrowLeft')
  await page.getByRole('button', { name: 'Deshacer cambios' }).press('Enter')
  await expect(slots.first()).toBeFocused()
  await expect(slots.first()).toContainText('Charmander')
  expect(writes).toHaveLength(1)
})

test('closing the PC returns focus to the slot even when its add button was replaced', async ({
  page,
}) => {
  const writes = await openCenter(page)
  const slot = page.locator('.team-slot').nth(2)
  await slot.getByRole('button').press('Enter')
  await page.getByRole('button', { name: 'Seleccionar a Squirtle' }).press('Enter')
  await page.keyboard.press('Escape')
  await expect(slot).toContainText('Squirtle')
  await expect(slot).toBeFocused()
  expect(writes).toHaveLength(0)
})
