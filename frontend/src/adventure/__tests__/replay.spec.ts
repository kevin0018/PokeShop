import { describe, expect, it } from 'vitest'
import type { Battle, Fighter } from '../store'
import { replayFrames } from '../replay'

const fighter = (id: number): Fighter => ({
  id,
  name: 'Test ' + id,
  names: {},
  hp: 10,
  max_hp: 100,
  level: 50,
  condition: null,
  types: [],
  moves: [],
  front: '',
  back: '',
})
const battle: Battle = {
  id: 'fixture',
  gym_id: 1,
  revision: 3,
  turn: 4,
  status: 'lost',
  player: [fighter(1), fighter(4)],
  opponent: [fighter(1)],
  player_active: 0,
  opponent_active: 0,
  events: [],
  reward: 0,
  history: [
    {
      turn: 1,
      events: [
        { kind: 'condition', side: 'player', pokemon: 1, condition: 'burn' },
        { kind: 'residual', side: 'player', pokemon: 1, hp: 79 },
        { kind: 'damage', side: 'opponent', pokemon: 1, hp: 18 },
      ],
    },
    {
      turn: 2,
      events: [
        { kind: 'switch', side: 'player', pokemon: 4 },
        { kind: 'heal', side: 'opponent', pokemon: 1, hp: 35 },
      ],
    },
    {
      turn: 3,
      events: [
        { kind: 'recoil', side: 'player', pokemon: 4, hp: 0 },
        { kind: 'switch', side: 'player', pokemon: 1 },
      ],
    },
  ],
}
describe('recorded turns', () => {
  it('projects recorded values by side without altering the snapshot or earlier frames', () => {
    const initial = structuredClone(battle)
    const frames = replayFrames(battle)
    expect(frames[0]).toMatchObject([
      { hp: 79, condition: 'burn' },
      { hp: 18, condition: null },
    ])
    expect(frames[1]).toMatchObject([{ hp: 100, condition: null }, { hp: 35 }])
    expect(frames[2]).toMatchObject([{ hp: 79, condition: 'burn' }, { hp: 35 }])
    expect(battle).toEqual(initial)
  })
  it('does not invent HP for partial legacy history', () => {
    expect(replayFrames({ ...battle, history: battle.history?.slice(1) })).toEqual([])
    expect(replayFrames({ ...battle, history: undefined })).toEqual([])
  })
})
