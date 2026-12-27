<script setup lang="ts">
import { ArrowLeft, ArrowRight } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  page: number
  pages: number
  pageSize: number
  total: number
  shelves: boolean
}>()
const emit = defineEmits<{ go: [page: number] }>()
const { t } = useI18n()
function jump(event: Event) {
  const input = event.target as HTMLInputElement
  const destination = Number(input.value)
  if (Number.isSafeInteger(destination) && destination >= 1 && destination <= props.pages)
    emit('go', destination)
  input.value = String(props.page)
}
</script>

<template>
  <nav v-if="shelves || pages > 1" class="catalog-pager" :aria-label="t('pagination')">
    <span v-if="shelves" role="status">{{
      t('guide.range', {
        first: (page - 1) * pageSize + 1,
        last: Math.min(page * pageSize, total),
        total,
      })
    }}</span>
    <template v-if="pages > 1">
      <button
        type="button"
        :disabled="page <= 1"
        :aria-label="t('previous')"
        @click="emit('go', page - 1)"
      >
        <ArrowLeft :size="18" aria-hidden="true" /><span v-if="!shelves">{{ t('previous') }}</span>
      </button>
      <span class="page-location">
        <span v-if="!shelves">{{ t('guide.plate') }}</span>
        <input
          v-if="pages > 6"
          type="text"
          inputmode="numeric"
          :value="page"
          :aria-label="t('guide.goToPage')"
          @focus="($event.target as HTMLInputElement).select()"
          @change="jump"
          @keydown.enter.prevent="($event.target as HTMLInputElement).blur()"
        />
        <span v-else>{{ page }}</span>
        / {{ pages }}
      </span>
      <button
        type="button"
        :disabled="page >= pages"
        :aria-label="t('next')"
        @click="emit('go', page + 1)"
      >
        <span v-if="!shelves">{{ t('next') }}</span
        ><ArrowRight :size="18" aria-hidden="true" />
      </button>
    </template>
  </nav>
</template>
