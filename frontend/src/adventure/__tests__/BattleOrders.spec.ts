import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import BattleOrders from '../BattleOrders.vue'
import { adventureEn } from '../messages'
import type { Fighter } from '../store'

function fighter(id: number, pp: number): Fighter {
  return {
    id,
    name: 'Fighter ' + id,
    names: {},
    types: ['veneno'],
    hp: 100,
    max_hp: 100,
    level: 50,
    front: '',
    back: '',
    moves: [
      {
        id: 'sludge-bomb',
        names: { en: 'Sludge bomb' },
        type: 'veneno',
        power: 90,
        accuracy: 100,
        effect: 'poison',
        chance: 30,
        pp,
        max_pp: 10,
      },
    ],
  }
}

function orders(player: Fighter) {
  const i18n = createI18n({
    legacy: false,
    locale: 'en',
    messages: { en: { adventure: adventureEn, types: { veneno: 'Poison' } } },
  })
  return mount(BattleOrders, {
    props: { player, roster: [player], blocked: false },
    global: { plugins: [i18n] },
  })
}

describe('Battle orders', () => {
  it('describes the move and emits intent without spending PP locally', async () => {
    const player = fighter(1, 1)
    const panel = orders(player)
    const move = panel.get('.battle-moves button')
    expect(move.attributes('aria-label')).toBe('Use Sludge bomb')
    const details = panel.get('#' + move.attributes('aria-describedby'))
    for (const value of ['1/10 PP', 'Power 90', 'Accuracy 100%', 'Poison 30%'])
      expect(details.text()).toContain(value)
    await move.trigger('click')
    expect(panel.emitted('play')).toEqual([[{ kind: 'move', move: 'sludge-bomb' }]])
    expect(player.moves[0]!.pp).toBe(1)
    expect(panel.find('.struggle').exists()).toBe(false)
    await panel.setProps({ blocked: true })
    expect(panel.get('.battle-moves button').attributes('disabled')).toBeDefined()
  })

  it('exposes Struggle only when the entire move set is exhausted', async () => {
    const player = fighter(1, 0)
    const reserve = { ...player.moves[0]!, id: 'sludge', pp: 1 }
    player.moves.push(reserve)
    const panel = orders(player)
    expect(panel.find('.struggle').exists()).toBe(false)
    expect(panel.get('[aria-label="Use Sludge bomb"]').attributes('disabled')).toBeDefined()
    await panel.setProps({ player: fighter(1, 0) })
    await panel.get('.struggle').trigger('click')
    expect(panel.emitted('play')).toEqual([[{ kind: 'move', move: 'struggle' }]])
  })

  it('shows conditions and protects the active and fainted slots until the server confirms the swap', async () => {
    const player = fighter(1, 1)
    const next: Fighter = { ...fighter(4, 1), condition: 'burn' }
    const panel = orders(player)
    await panel.setProps({ roster: [player, { ...fighter(7, 1), hp: 0 }, next] })
    const moves = panel.get('.battle-moves')
    const party = panel.get('.battle-party')
    expect(party.attributes('inert')).toBeDefined()
    await panel.get('.fight-commands button:nth-child(2)').trigger('click')
    expect(moves.attributes('inert')).toBeDefined()
    expect(party.attributes('inert')).toBeUndefined()
    const slots = panel.findAll('.battle-bench button')
    expect(slots[0]!.attributes('disabled')).toBeDefined()
    expect(slots[1]!.attributes('disabled')).toBeDefined()
    expect(slots[2]!.text()).toContain('Burn')
    await slots[2]!.trigger('click')
    expect(panel.emitted('play')).toEqual([[{ kind: 'switch', slot: 2 }]])
    await panel.setProps({ blocked: true })
    expect(party.attributes('inert')).toBeUndefined()
    expect(slots[2]!.attributes('disabled')).toBeDefined()
    await panel.setProps({ player: next })
    expect(party.attributes('inert')).toBeDefined()
    expect(moves.attributes('inert')).toBeUndefined()
  })
})
