<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BattleSprite from './BattleSprite.vue'
import MoveGlyph from './MoveGlyph.vue'
import type { Fighter, Move } from './store'

export type BattleAction =
  | { kind: 'move'; move: string }
  | { kind: 'switch'; slot: number }
  | { kind: 'surrender' }

const props = defineProps<{ player: Fighter; roster: Fighter[]; blocked: boolean }>()
const emit = defineEmits<{ play: [action: BattleAction] }>()
const { t, locale } = useI18n()
const command = ref<'moves' | 'team'>('moves')
const leaveDialog = ref<HTMLDialogElement>()
const fightButton = ref<HTMLButtonElement>()
const allPpGone = computed(() => props.player.moves.every((move) => move.pp <= 0))
const name = (member: Fighter) => member.names[locale.value] || member.name

function effect(move: Move) {
  if (!move.effect) return ''
  return move.effect === 'drain'
    ? t('adventure.lifeDrain')
    : t('adventure.effects.' + move.effect) + ' ' + move.chance + '%'
}
function benchStatus(fighter: Fighter) {
  if (!fighter.hp) return t('adventure.fainted')
  if (fighter.id === props.player.id) return t('adventure.inBattle')
  return t('adventure.levelShort', { level: fighter.level })
}
function surrender() {
  leaveDialog.value?.close()
  emit('play', { kind: 'surrender' })
}

// Keep the bench in view while the server resolves a switch.
watch(
  () => props.player.id,
  () => {
    command.value = 'moves'
  },
)
watch(
  () => props.blocked,
  (blocked) => {
    if (!blocked && document.activeElement === document.body)
      fightButton.value?.focus({ preventScroll: true })
  },
  { flush: 'post' },
)
</script>

<template>
  <div class="battle-orders">
    <div class="fight-commands">
      <button
        ref="fightButton"
        :aria-pressed="command === 'moves'"
        :disabled="blocked"
        @click="command = 'moves'"
      >
        {{ t('adventure.fight') }}
      </button>
      <button :aria-pressed="command === 'team'" :disabled="blocked" @click="command = 'team'">
        {{ t('adventure.change') }}
      </button>
      <button
        class="battle-leave"
        :disabled="blocked"
        aria-haspopup="dialog"
        @click="leaveDialog?.showModal()"
      >
        {{ t('adventure.retire') }}
      </button>
    </div>
    <div class="battle-moves" :inert="command !== 'moves' || undefined">
      <button
        v-if="allPpGone"
        class="struggle"
        :disabled="blocked"
        @click="emit('play', { kind: 'move', move: 'struggle' })"
      >
        <strong>{{ t('adventure.struggle') }}</strong>
        <span>{{ t('adventure.struggleHelp') }}</span>
      </button>
      <button
        v-for="move in player.moves"
        :key="move.id"
        class="battle-move"
        :data-type="move.type"
        :disabled="blocked || move.pp <= 0"
        :aria-label="t('adventure.move', { name: move.names[locale] })"
        :aria-describedby="'move-' + move.id"
        @click="emit('play', { kind: 'move', move: move.id })"
      >
        <MoveGlyph :type="move.type" />
        <strong>{{ move.names[locale] }}</strong>
        <span :id="'move-' + move.id" class="move-details">
          <span class="move-type">{{ t('types.' + move.type) }}</span>
          <span class="move-pp">{{
            t('adventure.pp', { current: move.pp, max: move.max_pp })
          }}</span>
          <span class="move-strength">
            <span>{{ t('adventure.power', { power: move.power }) }}</span>
            <span>{{ t('adventure.accuracy', { accuracy: move.accuracy }) }}</span>
          </span>
          <span class="move-compact" aria-hidden="true">{{
            t('adventure.moveStats', { power: move.power, accuracy: move.accuracy })
          }}</span>
          <span v-if="move.effect" class="move-effect-label">{{ effect(move) }}</span>
        </span>
      </button>
    </div>
    <div class="battle-party" :inert="command !== 'team' || undefined">
      <p id="switch-cost">{{ t('adventure.switchCost') }}</p>
      <div
        class="battle-bench"
        role="group"
        :aria-label="t('adventure.yourTeam')"
        aria-describedby="switch-cost"
      >
        <button
          v-for="(member, slot) in roster"
          :key="member.id"
          :disabled="blocked || !member.hp || member.id === player.id"
          :aria-label="t('adventure.switch', { name: name(member) })"
          :aria-describedby="'reserve-' + member.id"
          @click="emit('play', { kind: 'switch', slot })"
        >
          <BattleSprite
            :id="member.id"
            :src="member.front"
            :name="name(member)"
            aria-hidden="true"
          />
          <span>
            <strong>{{ name(member) }}</strong>
            <span :id="'reserve-' + member.id">
              <small>{{ benchStatus(member) }}</small>
              <span>{{ member.hp }}/{{ member.max_hp }} {{ t('adventure.hp') }}</span>
              <b
                v-if="member.hp && member.condition"
                class="battle-condition"
                :data-condition="member.condition"
              >
                {{ t('adventure.effects.' + member.condition) }}
              </b>
            </span>
          </span>
        </button>
      </div>
    </div>
    <dialog
      ref="leaveDialog"
      class="leave-confirm"
      aria-labelledby="leave-title"
      aria-describedby="leave-help"
    >
      <div class="leave-question">
        <h2 id="leave-title">{{ t('adventure.confirmSurrender') }}</h2>
        <p id="leave-help">{{ t('adventure.surrenderHelp') }}</p>
      </div>
      <div class="leave-actions">
        <button autofocus @click="leaveDialog?.close()">
          {{ t('adventure.cancel') }}
        </button>
        <button :disabled="blocked" @click="surrender">
          {{ t('adventure.surrender') }}
        </button>
      </div>
    </dialog>
  </div>
</template>
