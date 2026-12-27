import type { Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { type Battle, type BattleEvent, useAdventureStore } from './store'

export function useBattleText(battle: Ref<Battle | null>) {
  const { t, locale } = useI18n()
  const game = useAdventureStore()
  function eventActor(event: BattleEvent) {
    const side =
      event.kind === 'damage'
        ? event.side === 'player'
          ? 'opponent'
          : 'player'
        : (event.side ?? 'player')
    return side === 'player'
      ? t('adventure.you')
      : game.gyms.find((g) => g.id === battle.value?.gym_id)?.leader
  }
  function eventText(event: BattleEvent) {
    const fighters = event.side
      ? (battle.value?.[event.side] ?? [])
      : [...(battle.value?.player ?? []), ...(battle.value?.opponent ?? [])]
    const pokemon = fighters.find((p) => p.id === event.pokemon)
    const move = pokemon?.moves.find((m) => m.id === event.move)
    const pokemonName = pokemon ? pokemon.names[locale.value] || pokemon.name : ''
    if (event.kind === 'attack')
      return t('adventure.attackLine', {
        name: pokemonName,
        move:
          move?.names[locale.value] ??
          (event.move === 'struggle'
            ? locale.value === 'es'
              ? 'Forcejeo'
              : 'Struggle'
            : event.move),
      })
    if (event.kind === 'damage') {
      const effect =
        event.effectiveness === 0
          ? 'immune'
          : (event.effectiveness ?? 1) > 1
            ? 'superEffective'
            : (event.effectiveness ?? 1) < 1
              ? 'notEffective'
              : ''
      return `${t('adventure.damageLine', { name: pokemonName, amount: event.amount })}${effect ? ' ' + t(`adventure.${effect}`) : ''}`
    }
    if (event.kind === 'condition' || event.kind === 'residual')
      return t(`adventure.${event.kind}Line`, {
        name: pokemonName,
        condition: t(`adventure.effects.${event.condition}`),
        amount: event.amount ?? 0,
      })
    if (event.kind === 'heal')
      return t('adventure.healLine', { name: pokemonName, amount: event.amount })
    const key = {
      immobile: 'immobileLine',
      miss: 'missLine',
      switch: 'switchLine',
      faint: 'faintLine',
      recoil: 'recoilLine',
      surrender: 'surrenderLine',
    }[event.kind]
    return t(`adventure.${key}`, { name: pokemonName })
  }

  return { eventText, eventActor }
}
