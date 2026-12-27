<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { History, ChevronLeft, ChevronRight, X } from 'lucide-vue-next'
import { useAdventureStore, type Battle, type BattleSummary } from './store'
import { useBattleText } from './battleText'
import { replayFrames } from './replay'

const game = useAdventureStore()
const { t, locale } = useI18n()
const dialog = ref<HTMLDialogElement>()
const list = ref<BattleSummary[]>([])
const more = ref(false)
const recording = shallowRef<Battle | null>(null)
const { eventActor, eventText } = useBattleText(recording)
const loading = ref(false)
const failed = ref(false)
const index = ref(0)
const frames = computed(() => (recording.value ? replayFrames(recording.value) : []))
const turns = computed(() => recording.value?.history ?? [])
const turn = computed(() => turns.value[index.value])
const last = computed(() => index.value === turns.value.length - 1)
const leader = (id: number) => game.gyms.find((g) => g.id === id)?.leader
const timestamp = (value: string) =>
  new Date(value).toLocaleString(locale.value, { dateStyle: 'medium', timeStyle: 'short' })
const timer = ref<number>()

function pause() {
  window.clearInterval(timer.value)
  timer.value = undefined
}
function jump(i: number) {
  pause()
  index.value = i
}
function toggle() {
  if (timer.value !== undefined) return pause()
  if (last.value) index.value = 0
  timer.value = window.setInterval(() => {
    index.value++
    if (last.value) pause()
  }, 3000)
}
function back() {
  jump(0)
  recording.value = null
}
onUnmounted(pause)

async function load(id?: string) {
  if (loading.value) return
  loading.value = true
  failed.value = false
  try {
    if (id) {
      recording.value = await game.replay(id)
      dialog.value?.scrollTo(0, 0)
    } else {
      const page = await game.archive(list.value[list.value.length - 1]?.id)
      list.value.push(...page.items)
      more.value = page.more
    }
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}
function open() {
  back()
  list.value = []
  more.value = false
  dialog.value?.showModal()
  void load()
}
</script>

<template>
  <button
    class="button secondary archive-trigger"
    :disabled="loading || game.busy"
    aria-haspopup="dialog"
    @click="open"
  >
    <History :size="17" />{{ t('adventure.archive') }}
  </button>
  <dialog
    ref="dialog"
    class="sale-dialog history-dialog"
    aria-labelledby="archive-title"
    @close="back"
  >
    <div class="history-heading">
      <h2 id="archive-title">{{ t('adventure.archive') }}</h2>
      <button
        class="history-close"
        :aria-label="t('adventure.closeHistory')"
        @click="dialog?.close()"
      >
        <X :size="20" />
      </button>
    </div>
    <p v-if="failed" role="alert">{{ t('adventure.archiveError') }}</p>
    <p v-if="loading" role="status">{{ t('adventure.loading') }}</p>
    <template v-if="!recording">
      <p v-if="!list.length && !loading && !failed">{{ t('adventure.archiveEmpty') }}</p>
      <button
        v-for="match in list"
        :key="match.id"
        class="archive-entry"
        :disabled="loading"
        :aria-label="
          t('adventure.replay', { leader: leader(match.gym_id) }) +
          ' · ' +
          timestamp(match.created_at) +
          ' · ' +
          t('adventure.results.' + match.status)
        "
        @click="load(match.id)"
      >
        <img :src="`/studio/badges/${match.gym_id}.png`" alt="" width="34" height="34" />
        <span
          >{{ leader(match.gym_id) }}<small>{{ timestamp(match.created_at) }}</small></span
        >
        <strong>{{ t('adventure.results.' + match.status) }}</strong>
        <ChevronRight :size="16" />
      </button>
      <button v-if="more" class="button secondary" :disabled="loading" @click="load()">
        {{ t('adventure.moreBattles') }}
      </button>
    </template>
    <template v-else>
      <p>
        {{ leader(recording.gym_id) }} · {{ t('adventure.results.' + recording.status) }} ·
        {{ t('adventure.credits', { amount: recording.reward }) }}
      </p>
      <p v-if="!turn">{{ t('adventure.emptyHistory') }}</p>
      <template v-else>
        <div v-if="frames[index]" class="replay-board">
          <div v-for="(member, i) in frames[index]" :key="i">
            <small>{{ i === 0 ? t('adventure.you') : leader(recording.gym_id) }}</small>
            <strong>{{ member.names[locale] || member.name }}</strong>
            <progress
              :value="member.hp"
              :max="member.max_hp"
              :aria-label="
                t('adventure.health', {
                  name: member.names[locale] || member.name,
                  hp: member.hp,
                  max: member.max_hp,
                })
              "
            />
            <span>{{ member.hp }} / {{ member.max_hp }}</span>
            <b
              v-if="member.condition"
              class="battle-condition"
              :data-condition="member.condition"
              >{{ t('adventure.effects.' + member.condition) }}</b
            >
          </div>
        </div>
        <p v-else>{{ t('adventure.partialHistory') }}</p>
        <div v-if="turns.length > 1" class="replay-controls">
          <button
            class="history-close"
            :aria-label="t('adventure.previousTurn')"
            :disabled="index === 0"
            @click="jump(index - 1)"
          >
            <ChevronLeft :size="18" />
          </button>
          <button class="button primary" @click="toggle">
            {{ t(timer === undefined ? 'adventure.playReplay' : 'adventure.pauseReplay') }}
          </button>
          <button
            class="history-close"
            :aria-label="t('adventure.nextTurn')"
            :disabled="last"
            @click="jump(index + 1)"
          >
            <ChevronRight :size="18" />
          </button>
        </div>
        <div class="history-turn" aria-live="polite" aria-atomic="true">
          <h3>{{ t('adventure.turn', { turn: turn.turn }) }}</h3>
          <ol>
            <li v-for="(event, i) in turn.events" :key="i">
              <strong>{{ eventActor(event) }}</strong
              ><span>{{ eventText(event) }}</span>
            </li>
          </ol>
        </div>
      </template>
      <button class="button secondary" @click="back">{{ t('adventure.backToList') }}</button>
    </template>
  </dialog>
</template>

<style scoped>
.archive-trigger {
  margin-bottom: 14px;
}
.archive-entry {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  align-items: center;
  text-align: left;
  gap: 8px;
  padding: 12px 0;
  width: 100%;
  color: var(--ink);
  background: none;
  border: 0;
  border-bottom: 1px solid var(--line);
  cursor: pointer;
  font: 700 14px/1.5 var(--font-mono);
}
.archive-entry:hover,
.archive-entry:focus-visible {
  color: var(--purple);
}
.archive-entry small {
  display: block;
  color: var(--muted-strong);
  font-weight: 500;
}
.replay-board {
  background: #304b59;
  border: 4px solid #304b59;
  border-radius: 6px;
  display: grid;
  gap: 4px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  color: #29393b;
  font: 700 13px/1.5 var(--font-mono);
}
.replay-board > div {
  background: #f7f5dc;
  padding: 8px;
  overflow-wrap: anywhere;
  border-radius: 3px;
}
.replay-board strong,
.replay-board progress {
  display: block;
  width: 100%;
  accent-color: #28785a;
}
.replay-board span {
  margin-right: 6px;
}
.replay-controls {
  margin-top: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.replay-controls button:disabled {
  opacity: 0.4;
  cursor: default;
}
@media (max-width: 420px) {
  .history-dialog {
    padding: 14px;
  }
  .replay-controls .button {
    padding-inline: 10px;
  }
}
</style>
