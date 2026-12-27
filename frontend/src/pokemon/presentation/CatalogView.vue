<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  Search,
  MapPin,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ShoppingBag,
  UsersRound,
  Flame,
  Leaf,
  Droplets,
  Zap,
} from 'lucide-vue-next'
import CatalogFilters from './CatalogFilters.vue'
import TrainerShelves from './TrainerShelves.vue'
import VisitorAtlas from './VisitorAtlas.vue'
import CatalogPager from './CatalogPager.vue'
import { request } from '../infrastructure/httpPokemonRepository'
import { useCatalogStore } from '../application/catalogStore'
import { useAdventureStore } from '@/adventure/store'
import { useCartStore } from '@/cart/application/cartStore'
import { typeName } from '@/shared/presentation/format'
import type { Pokemon } from '../domain/pokemon'
import './catalog.css'

const featuredTypes = [
  { type: 'planta', icon: Leaf },
  { type: 'fuego', icon: Flame },
  { type: 'agua', icon: Droplets },
  { type: 'electrico', icon: Zap },
]
const { t, locale } = useI18n()
const game = useAdventureStore()
const cart = useCartStore()
const route = useRoute()
const router = useRouter()
const catalog = useCatalogStore()
const items = ref<Pokemon[]>([])
const total = ref(0)
const loading = ref(true)
const error = ref(false)
const metadata = ref<{
  types: string[]
  generations: number[]
  regions?: { id: string; names: Record<string, string> }[]
}>({ types: [], generations: [] })
const narrowScreen = window.matchMedia?.('(max-width: 700px)')
const narrow = ref(narrowScreen?.matches ?? false)
const pageSize = computed(() => (game.trainer ? (narrow.value ? 6 : 12) : 3))
const page = computed(() => {
  const n = Number(route.query.page)
  return Number.isSafeInteger(n) && n > 0 && n <= 1_000_000 ? n : 1
})
const pages = computed(() => Math.max(1, Math.ceil(total.value / pageSize.value)))
const selected = computed(
  () => items.value.find((p) => p.id === catalog.previewId) ?? items.value[0],
)
const pager = computed(() => ({
  page: page.value,
  pages: pages.value,
  pageSize: pageSize.value,
  total: total.value,
  shelves: !!game.trainer,
}))
function go(destination: number, replace = false) {
  const query = { ...route.query, page: destination === 1 ? undefined : String(destination) }
  return replace ? router.replace({ query }) : router.push({ query })
}
// Preserve the selected shelf position when folding two rows from six to three columns.
function resize(event: MediaQueryListEvent) {
  const index = selected.value ? items.value.indexOf(selected.value) : 0
  const ordinal = (page.value - 1) * pageSize.value + index
  narrow.value = event.matches
  if (game.trainer && !loading.value && items.value.length) {
    const next = Math.floor(ordinal / pageSize.value) + 1
    if (next !== page.value) void go(next, true)
  }
}
narrowScreen?.addEventListener('change', resize)
onUnmounted(() => narrowScreen?.removeEventListener('change', resize))
const value = (key: string) => String(route.query[key] || '')
const region = computed(
  () => metadata.value.regions?.find((r) => r.id === value('region'))?.names[locale.value],
)
const playable = computed(() => game.trainer && value('playable') !== 'false')
const budget = computed(() =>
  playable.value && value('affordable') === 'true' ? game.trainer?.credits : undefined,
)
const priceOrder = computed(() => {
  if (value('sort') === 'price_asc')
    return { icon: ArrowUp, next: 'price_desc', label: t('sortHigh') }
  if (value('sort') === 'price_desc')
    return { icon: ArrowDown, next: '', label: t('guide.priceReset') }
  return { icon: ArrowUpDown, next: 'price_asc', label: t('guide.priceOrder') }
})
function change(key: string, val: string) {
  const query = { ...route.query, [key]: val || undefined, page: undefined }
  if (key === 'playable') query.affordable = undefined
  void router.replace({ query })
}

type CatalogPage = { items: Pokemon[]; total: number }
async function fetchPage(params: URLSearchParams, signal: AbortSignal) {
  const limit = pageSize.value
  const offset = (page.value - 1) * limit
  const credits = budget.value
  if (credits == null) {
    params.set('limit', String(limit))
    params.set('offset', String(offset))
    return request<CatalogPage>(`?${params}`, signal)
  }

  // The shop supplies credit prices. Intersect the complete, server-filtered
  // playable selection with those offers before computing totals and pages.
  const allowed = new Set(
    game.shop.filter((offer) => offer.price <= credits).map((offer) => offer.id),
  )
  const matches: Pokemon[] = []
  params.set('limit', '100')
  for (let start = 0; ; start += 100) {
    params.set('offset', String(start))
    const result = await request<CatalogPage>(`?${params}`, signal)
    matches.push(...result.items.filter((p) => allowed.has(p.id)))
    if (start + 100 >= result.total || !result.items.length || signal.aborted) break
  }
  return { items: matches.slice(offset, offset + limit), total: matches.length }
}

let controller: AbortController | undefined
async function load() {
  if (route.path !== '/catalogo') return
  catalog.catalogLocation = route.fullPath
  controller?.abort()
  controller = new AbortController()
  const current = controller
  loading.value = true
  error.value = false
  // A restored trainer session can arrive before its price list. Do not clamp
  // a bookmarked page until the server has supplied both.
  if (game.loading) return
  const params = new URLSearchParams()
  for (const key of ['q', 'habitat', 'type', 'region', 'generation', 'forms', 'sort'])
    if (value(key)) params.set(key, value(key))
  if (game.trainer) params.set('currency', 'credits')
  if (playable.value) params.set('playable', 'true')
  try {
    const result = await fetchPage(params, current.signal)
    if (current.signal.aborted) return
    items.value = result.items
    total.value = result.total
    catalog.remember(result.items)
    if (page.value > pages.value) await go(pages.value, true)
    else catalog.previewId = game.trainer ? selected.value?.id : undefined
  } catch {
    if (!current.signal.aborted) error.value = true
  } finally {
    if (!current.signal.aborted) loading.value = false
  }
}
// A new search starts at the first result. Resizing can change only the page number.
watch(
  () => JSON.stringify({ ...route.query, page: undefined }),
  () => {
    if (route.path === '/catalogo') catalog.previewId = undefined
  },
)
watch(
  [() => route.query, () => game.loading, () => game.trainer?.username, pageSize, budget],
  load,
  {
    immediate: true,
  },
)
onUnmounted(() => controller?.abort())
request<typeof metadata.value>('/metadata')
  .then((result) => (metadata.value = result))
  .catch(() => {})
</script>

<template>
  <p v-if="game.loading" role="status" class="state-box">{{ t('loadingCatalog') }}</p>
  <section v-else class="shop-scene" :class="game.trainer ? 'mart-theme' : 'atlas-theme'">
    <div v-if="game.trainer" class="mart-awning" aria-hidden="true"></div>
    <div class="catalog-content">
      <header class="catalog-cover">
        <div class="catalog-masthead">
          <h1>
            {{
              game.trainer
                ? t('shopLabel')
                : region
                  ? t('guide.atlasRegion', { region })
                  : t('guide.atlas')
            }}
          </h1>
          <span v-if="game.trainer"
            ><MapPin :size="15" aria-hidden="true" />{{ t('adventure.viridianCity') }}</span
          >
        </div>
        <label class="catalog-search">
          <Search :size="18" aria-hidden="true" /><span class="sr-only">{{ t('search') }}</span>
          <input
            type="search"
            :value="value('q')"
            :placeholder="t('searchPlaceholder')"
            maxlength="100"
            @input="change('q', ($event.target as HTMLInputElement).value)"
          />
        </label>
        <CatalogFilters :metadata="metadata" />
        <div v-if="!game.trainer" class="atlas-types" role="group" :aria-label="t('guide.types')">
          <button
            v-for="{ type, icon } in featuredTypes"
            :key="type"
            type="button"
            :title="typeName(type)"
            :aria-label="typeName(type)"
            :data-type="type"
            :aria-pressed="value('type') === type"
            @click="change('type', value('type') === type ? '' : type)"
          >
            <component :is="icon" :size="17" aria-hidden="true" />
          </button>
        </div>
        <button
          class="price-order"
          type="button"
          :title="priceOrder.label"
          :aria-label="priceOrder.label"
          @click="change('sort', priceOrder.next)"
        >
          {{ t('studio.price') }}<component :is="priceOrder.icon" :size="15" aria-hidden="true" />
        </button>
        <div v-if="game.trainer" class="catalog-trainer">
          <i class="shop-token" aria-hidden="true" />{{
            t('adventure.credits', { amount: game.trainer.credits })
          }}
        </div>
        <span v-else class="catalog-demo">{{ t('guide.demo') }}</span>
        <div v-if="game.trainer" class="mart-controls">
          <label>
            <input
              type="checkbox"
              :aria-label="t('adventure.onlyPlayable')"
              :checked="!!playable"
              @change="
                change('playable', ($event.target as HTMLInputElement).checked ? '' : 'false')
              "
            />
            {{ t('guide.playable') }}
          </label>
          <label v-if="playable">
            <input
              type="checkbox"
              :checked="budget != null"
              @change="
                change('affordable', ($event.target as HTMLInputElement).checked ? 'true' : '')
              "
            />
            {{ t('guide.affordable') }}
          </label>
        </div>
        <button
          v-if="Object.keys(route.query).some((key) => key !== 'page')"
          class="reset-catalog"
          @click="router.replace({ query: {} })"
        >
          {{ t('clearFilters') }}
        </button>
      </header>
      <div v-if="game.trainer && game.error" class="state-box" role="alert">
        {{ t('adventure.errors.' + game.error) }}
      </div>
      <p v-if="loading" role="status" class="state-box">{{ t('loadingCatalog') }}</p>
      <div v-else-if="error" role="alert" class="state-box">
        <p>{{ t('catalogError') }}</p>
        <button class="button primary" @click="load">{{ t('retry') }}</button>
      </div>
      <div v-else-if="!items.length" class="state-box" role="status">
        <h2>{{ t('noMatches') }}</h2>
        <p>{{ t('trySearch') }}</p>
      </div>
      <TrainerShelves
        v-else-if="game.trainer && selected"
        :items="items"
        :selected="selected"
        @select="catalog.previewId = $event"
      >
        <template #pagination><CatalogPager v-bind="pager" @go="go" /></template>
      </TrainerShelves>
      <template v-else>
        <VisitorAtlas :items="items" :total="total" />
        <CatalogPager v-bind="pager" @go="go" />
      </template>
      <div class="shop-links">
        <RouterLink v-if="game.trainer" to="/aventura?tab=team"
          ><UsersRound :size="17" aria-hidden="true" />{{ t('adventure.teamTab') }}</RouterLink
        >
        <RouterLink to="/carrito"
          ><ShoppingBag :size="17" aria-hidden="true" />{{
            t('viewCart', { count: cart.count })
          }}</RouterLink
        >
      </div>
    </div>
  </section>
</template>
