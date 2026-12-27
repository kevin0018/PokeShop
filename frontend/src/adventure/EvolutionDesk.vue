<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowRight, ChevronsUp, X } from 'lucide-vue-next'
import BattleSprite from './BattleSprite.vue'
import { useAdventureStore, type Companion } from './store'

defineProps<{ disabled: boolean; errorText: string }>()
const emit = defineEmits<{ evolved: [] }>()
const game = useAdventureStore()
const { t, locale } = useI18n()
const dialog = ref<HTMLDialogElement>()
type Option = { source: Companion; target: Companion; cost: number }
const choice = ref<Option>()
const balance = computed(() => game.trainer?.credits ?? 0)
const affordable = computed(
  () =>
    choice.value &&
    Number.isInteger(choice.value.cost) &&
    choice.value.cost > 0 &&
    balance.value >= choice.value.cost,
)
let requestId = ''
function select(option?: Option) {
  choice.value = option
  requestId = option ? crypto.randomUUID() : ''
}
const success = ref('')
const selectedId = ref<number>()
const name = (p: Companion) => p.names[locale.value] || p.name
const options = computed(() =>
  (game.trainer?.collection ?? []).flatMap((source) =>
    source.evolutions.flatMap((option) => {
      const target = game.shop.find((p) => p.id === option.id)
      return target ? [{ source, target, ...option }] : []
    }),
  ),
)
const readyCount = computed(
  () => new Set(options.value.filter((o) => o.ready).map((o) => o.source.id)).size,
)
const visibleOptions = computed(() =>
  selectedId.value ? options.value.filter((o) => o.source.id === selectedId.value) : options.value,
)
function openDesk(id?: number) {
  selectedId.value = id
  const ready = visibleOptions.value.filter((option) => option.ready)
  select(id && ready.length === 1 ? ready[0] : undefined)
  success.value = ''
  dialog.value?.showModal()
}
defineExpose({ openDesk })
async function confirm() {
  if (!choice.value || !affordable.value || game.busy) return
  const { source, target, cost } = choice.value
  const result = await game.mutate('/evolutions', 'POST', {
    pokemon_id: source.id,
    target_id: target.id,
    cost,
    request_id: requestId,
  })
  if (!result && game.error === 'connectionError') return
  choice.value = undefined
  selectedId.value = undefined
  if (result) {
    success.value = t('adventure.evolved', { source: name(source), target: name(target) })
    emit('evolved')
  }
}
</script>

<template>
  <button
    v-if="options.length"
    class="button secondary evolution-trigger"
    aria-haspopup="dialog"
    :disabled="disabled"
    @click="openDesk()"
  >
    <ChevronsUp :size="18" aria-hidden="true" />{{ t('adventure.evolutions') }}
    <b v-if="readyCount" :title="t('adventure.ready')">{{ readyCount }}</b>
  </button>
  <dialog
    ref="dialog"
    class="sale-dialog history-dialog"
    aria-labelledby="evolution-title"
    @close="choice = undefined"
  >
    <div class="history-heading">
      <h2 id="evolution-title">{{ t('adventure.evolutions') }}</h2>
      <button
        class="history-close"
        :aria-label="t('adventure.closeEvolutions')"
        @click="dialog?.close()"
      >
        <X :size="18" />
      </button>
    </div>
    <p v-if="game.error" role="alert">{{ errorText }}</p>
    <template v-if="choice">
      <div class="evolution-preview">
        <BattleSprite
          :id="choice.source.id"
          :name="name(choice.source)"
          :src="choice.source.image_url"
        />
        <ArrowRight :size="22" aria-hidden="true" />
        <BattleSprite
          :id="choice.target.id"
          :name="name(choice.target)"
          :src="choice.target.image_url"
        />
      </div>
      <p>
        {{
          t('adventure.evolutionWarning', {
            source: name(choice.source),
            target: name(choice.target),
          })
        }}
      </p>
      <dl class="evolution-quote">
        <div>
          <dt>{{ t('adventure.funds') }}</dt>
          <dd>{{ t('adventure.credits', { amount: balance }) }}</dd>
        </div>
        <div>
          <dt>{{ t('adventure.cost') }}</dt>
          <dd>{{ t('adventure.credits', { amount: choice.cost }) }}</dd>
        </div>
        <div v-if="affordable">
          <dt>{{ t('adventure.afterEvolution') }}</dt>
          <dd>{{ t('adventure.credits', { amount: balance - choice.cost }) }}</dd>
        </div>
      </dl>
      <p v-if="!affordable" role="status">
        {{ t('adventure.shortfall', { amount: choice.cost - balance }) }}
      </p>
      <button
        class="button secondary"
        :disabled="game.busy"
        @click="selectedId && visibleOptions.length === 1 ? dialog?.close() : (choice = undefined)"
      >
        {{ t('adventure.cancelSale') }}
      </button>
      <button class="button primary" :disabled="disabled || !affordable" @click="confirm">
        {{ t('adventure.confirmEvolution') }}
      </button>
    </template>
    <template v-else>
      <p v-if="success" role="status">{{ success }}</p>
      <p v-if="options.length && !selectedId">{{ t('adventure.evolutionHelp') }}</p>
      <button
        v-for="option in visibleOptions"
        :key="option.id"
        class="evolution-row"
        :disabled="disabled || !option.ready"
        :aria-label="
          t('adventure.evolve', { source: name(option.source), target: name(option.target) })
        "
        :aria-describedby="'evolution-price-' + option.id"
        @click="select(option)"
      >
        <span class="evolution-pokemon">
          <BattleSprite
            :id="option.source.id"
            :name="name(option.source)"
            :src="option.source.image_url"
            aria-hidden="true"
          />
          {{ name(option.source) }}
          <small>{{ t('adventure.level', { level: option.source.level }) }}</small></span
        >
        <span aria-hidden="true">→</span>
        <span class="evolution-pokemon">
          <BattleSprite
            :id="option.target.id"
            :name="name(option.target)"
            :src="option.target.image_url"
            aria-hidden="true"
          />
          {{ name(option.target) }}
          <small>{{
            game.trainer?.collection.some((p) => p.id === option.id)
              ? t('adventure.owned')
              : option.ready
                ? t('adventure.ready')
                : t('adventure.level', { level: option.level })
          }}</small></span
        >
        <span class="option-cost" :id="'evolution-price-' + option.id">{{
          t('adventure.credits', { amount: option.cost })
        }}</span>
      </button>
    </template>
  </dialog>
</template>

<style scoped>
.evolution-quote {
  margin: 16px 0;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
.evolution-quote div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 5px 0;
}
.evolution-quote div:last-child {
  border-top: 1px solid var(--line);
  margin-top: 5px;
  padding-top: 10px;
  font-weight: 700;
}
.evolution-quote dd {
  margin: 0;
  text-align: right;
}
.option-cost {
  grid-column: 1/-1;
  color: var(--purple);
}

.evolution-preview {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin-block: 14px;
  padding: 12px 0 20px;
  background: var(--feature);
  border-radius: 10px;
}
.evolution-preview .fighter-figure {
  width: min(30vw, 118px);
  aspect-ratio: 1;
}
.evolution-pokemon .fighter-figure {
  display: block;
  width: 58px;
  height: 58px;
  margin: 0 auto 6px;
}
.evolution-row:disabled {
  opacity: 0.78;
}
@media (max-width: 480px) {
  .history-dialog {
    padding: 16px;
  }
  .history-dialog .button {
    width: 100%;
    margin: 4px 0;
  }
}

.evolution-row {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 8px;
  width: 100%;
  margin-top: 8px;
  font: 700 14px/1.5 var(--font-mono);
  overflow-wrap: anywhere;
  padding: 12px 6px;
  color: var(--ink);
  background: color-mix(in srgb, var(--center-mint) 18%, var(--surface));
  border: 1px solid var(--center-mint);
  border-left-width: 5px;
  border-radius: 8px;
}
.evolution-row:disabled {
  background: var(--surface);
  border-color: var(--line);
  color: var(--muted-strong);
}
.evolution-row:enabled:is(:hover, :focus-visible) {
  border-color: var(--center-red);
  cursor: pointer;
}
.evolution-row small {
  display: block;
}
</style>
