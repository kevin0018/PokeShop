<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { X } from 'lucide-vue-next'
import { useAdventureStore, type Companion } from './store'

defineProps<{ disabled: boolean; errorText: string }>()
const emit = defineEmits<{ evolved: [] }>()
const game = useAdventureStore()
const { t, locale } = useI18n()
const dialog = ref<HTMLDialogElement>()
const choice = ref<{ source: Companion; target: Companion }>()
const success = ref('')
const name = (p: Companion) => p.names[locale.value] || p.name
const options = computed(() =>
  (game.trainer?.collection ?? []).flatMap((source) =>
    source.evolutions.flatMap((option) => {
      const target = game.shop.find((p) => p.id === option.id)
      return target ? [{ source, target, ...option }] : []
    }),
  ),
)
function openDesk() {
  success.value = ''
  dialog.value?.showModal()
}
async function confirm() {
  if (!choice.value) return
  const { source, target } = choice.value
  const result = await game.mutate('/evolutions', 'POST', {
    pokemon_id: source.id,
    target_id: target.id,
  })
  choice.value = undefined
  if (result) {
    success.value = t('adventure.evolved', { source: name(source), target: name(target) })
    emit('evolved')
  }
}
</script>

<template>
  <button
    v-if="options.length"
    class="button secondary"
    aria-haspopup="dialog"
    :disabled="disabled"
    @click="openDesk"
  >
    {{ t('adventure.evolutions') }}
    <span v-if="options.some((o) => o.ready)"> · {{ t('adventure.ready') }}</span>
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
      <p>
        {{
          t('adventure.evolutionWarning', {
            source: name(choice.source),
            target: name(choice.target),
          })
        }}
      </p>
      <button class="button secondary" :disabled="game.busy" @click="choice = undefined">
        {{ t('adventure.cancelSale') }}
      </button>
      <button class="button primary" :disabled="disabled" @click="confirm">
        {{ t('adventure.confirmEvolution') }}
      </button>
    </template>
    <template v-else>
      <p v-if="success" role="status">{{ success }}</p>
      <p v-if="options.length">{{ t('adventure.evolutionHelp') }}</p>
      <button
        v-for="option in options"
        :key="option.id"
        class="evolution-row"
        :disabled="disabled || !option.ready"
        :aria-label="
          t('adventure.evolve', { source: name(option.source), target: name(option.target) })
        "
        @click="choice = option"
      >
        <span
          >{{ name(option.source) }}
          <small>{{ t('adventure.level', { level: option.source.level }) }}</small></span
        >
        <span aria-hidden="true">→</span>
        <span
          >{{ name(option.target) }}
          <small>{{
            game.trainer?.collection.some((p) => p.id === option.id)
              ? t('adventure.owned')
              : option.ready
                ? t('adventure.ready')
                : t('adventure.level', { level: option.level })
          }}</small></span
        >
      </button>
    </template>
  </dialog>
</template>

<style scoped>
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
