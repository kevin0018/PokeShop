<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { CircleQuestionMark, X } from 'lucide-vue-next'
import { PopoverRoot, PopoverTrigger, PopoverPortal, PopoverContent, PopoverClose } from 'reka-ui'

defineProps<{ showShortcut: boolean }>()
const { t } = useI18n()
</script>

<template>
  <PopoverRoot>
    <PopoverTrigger
      class="help-trigger"
      :aria-label="t('adventure.help')"
      :title="t('adventure.help')"
    >
      <CircleQuestionMark :size="18" aria-hidden="true" />
    </PopoverTrigger>
    <PopoverPortal>
      <PopoverContent
        class="adventure-help"
        :aria-label="t('adventure.help')"
        :side-offset="6"
        :collision-padding="12"
      >
        <header>
          <h2>{{ t('adventure.rulesTitle') }}</h2>
          <PopoverClose :aria-label="t('close')">
            <X :size="18" aria-hidden="true" />
          </PopoverClose>
        </header>
        <p v-if="showShortcut" class="team-shortcut">
          <span aria-hidden="true"><kbd>Alt</kbd> + <kbd>←</kbd> / <kbd>→</kbd></span>
          <span class="sr-only">{{ t('adventure.arrowKeys') }}</span>
          {{ t('adventure.moveSlot') }}
        </p>
        <p>{{ t('adventure.turnRules') }}</p>
        <p>{{ t('adventure.trainingRules') }}</p>
        <p>{{ t('adventure.conditionRules') }}</p>
        <ul>
          <li v-for="effect in ['poison', 'burn', 'paralysis', 'drain']" :key="effect">
            <strong>{{ t('adventure.effects.' + effect) }}</strong>
            {{ t('adventure.ruleEffects.' + effect) }}
          </li>
        </ul>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>

<style scoped>
:global(.adventure-help) {
  z-index: 120;
  width: min(360px, calc(100vw - 32px));
  max-height: var(--reka-popover-content-available-height);
  overflow-y: auto;
  padding: 6px 16px 16px;
  color: var(--muted-strong);
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
  box-shadow: 0 8px 26px #24163026;
  font-size: 0.875rem;
  line-height: 1.45;
}
header,
button {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
h2,
strong {
  color: var(--ink);
}
h2 {
  font-size: 1rem;
}
button {
  justify-content: center;
  width: 44px;
  height: 44px;
  margin-right: -10px;
  border-radius: 8px;
}
button:hover {
  background: var(--feature);
}
button:focus-visible {
  outline-offset: -3px;
}
.team-shortcut {
  padding: 8px 0 12px;
  border-bottom: 1px solid var(--line);
}
.team-shortcut > span:first-child {
  white-space: nowrap;
  color: var(--purple);
  margin-right: 4px;
}
kbd {
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--feature);
  font: 700 13px/1.5 var(--font-mono);
}
p + p,
ul {
  margin-top: 10px;
}
li + li {
  margin-top: 5px;
}
strong {
  margin-right: 4px;
}
</style>
