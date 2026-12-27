import type { Battle, Fighter } from './store'

// Project only recorded HP, conditions and switches. Never re-run combat or guess missing turns.
export function replayFrames(battle: Battle) {
  const history = battle.history ?? []
  if (history.some((turn, i) => turn.turn !== i + 1) || history.length !== battle.revision)
    return []
  function roster(team: Fighter[]) {
    return new Map(
      team.map(({ id, name, names, max_hp }) => [
        id,
        { name, names, max_hp, hp: max_hp, condition: null as Fighter['condition'] },
      ]),
    )
  }
  const teams = { player: roster(battle.player), opponent: roster(battle.opponent) }
  const active = { player: battle.player[0]!.id, opponent: battle.opponent[0]!.id }
  return history.map((turn) => {
    for (const event of turn.events) {
      if (!event.side || !event.pokemon) continue
      const member = teams[event.side].get(event.pokemon)
      if (!member) continue
      if (event.kind === 'switch') active[event.side] = event.pokemon
      if (event.hp !== undefined) member.hp = event.hp
      if (event.condition) member.condition = event.condition
    }
    return [{ ...teams.player.get(active.player)! }, { ...teams.opponent.get(active.opponent)! }]
  })
}
