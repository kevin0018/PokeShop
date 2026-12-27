<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  Search,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Coins,
  ShoppingBag,
  UsersRound,
  Flame,
  Leaf,
  Droplets,
  Zap,
} from 'lucide-vue-next'
import CatalogFilters from './CatalogFilters.vue'
import CatalogBroadcast from './CatalogBroadcast.vue'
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
const { t } = useI18n()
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
const pageSize = 24
const page = computed(() => Math.max(1, Number(route.query.page) || 1))
const pages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)))
const value = (key: string) => String(route.query[key] || '')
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
  const offset = (page.value - 1) * pageSize
  const credits = budget.value
  if (credits == null) {
    params.set('limit', String(pageSize))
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
  return { items: matches.slice(offset, offset + pageSize), total: matches.length }
}

let controller: AbortController | undefined
async function load() {
  if (route.path === '/catalogo') catalog.catalogLocation = route.fullPath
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
    if (page.value > pages.value)
      await router.replace({ query: { ...route.query, page: String(pages.value) } })
  } catch {
    if (!current.signal.aborted) error.value = true
  } finally {
    if (!current.signal.aborted) loading.value = false
  }
}
watch([() => route.query, () => game.loading, () => Boolean(game.trainer), budget], load, {
  immediate: true,
})
onUnmounted(() => controller?.abort())
request<typeof metadata.value>('/metadata')
  .then((result) => (metadata.value = result))
  .catch(() => {})
</script>

<template>
  <section class="catalog-section shop-scene">
    <header class="shop-front">
      <h1>{{ t('catalog') }}</h1>
      <div v-if="game.trainer" class="catalog-trainer">
        <Coins :size="18" aria-hidden="true" />
        <strong>{{ t('adventure.credits', { amount: game.trainer.credits }) }}</strong>
      </div>
      <span v-else class="catalog-demo">{{ t('guide.demo') }}</span>
      <div class="shop-links">
        <RouterLink v-if="game.trainer" to="/aventura?tab=team"
          ><UsersRound :size="17" aria-hidden="true" />{{ t('adventure.teamTab') }}</RouterLink
        >
        <RouterLink to="/carrito"
          ><ShoppingBag :size="18" aria-hidden="true" />{{
            t('viewCart', { count: cart.count })
          }}</RouterLink
        >
      </div>
    </header>
    <div v-if="game.trainer && game.error" class="state-box" role="alert">
      {{ t(`adventure.errors.${game.error}`) }}
    </div>
    <div class="catalog-tools">
      <label class="search-field">
        <Search :size="18" aria-hidden="true" /><span class="sr-only">{{ t('search') }}</span>
        <input
          :value="value('q')"
          type="search"
          :placeholder="t('searchPlaceholder')"
          maxlength="100"
          @input="change('q', ($event.target as HTMLInputElement).value)"
        />
      </label>
      <CatalogFilters :metadata="metadata" />
      <div class="channel-types" role="group" :aria-label="t('guide.types')">
        <button
          v-for="{ type, icon } in featuredTypes"
          :key="type"
          type="button"
          class="pokemon-palette"
          :data-type="type"
          :aria-pressed="value('type') === type"
          @click="change('type', value('type') === type ? '' : type)"
        >
          <component :is="icon" :size="16" aria-hidden="true" />{{ typeName(type) }}
        </button>
      </div>
    </div>
    <div v-if="game.trainer" class="shop-playable">
      <label>
        <input
          type="checkbox"
          :aria-label="t('adventure.onlyPlayable')"
          :checked="!!playable"
          @change="change('playable', ($event.target as HTMLInputElement).checked ? '' : 'false')"
        />
        <span>{{ t('adventure.onlyPlayable') }}</span>
        <span>{{ t('guide.playable') }}</span>
      </label>
      <label v-if="playable">
        <input
          type="checkbox"
          :checked="budget != null"
          @change="change('affordable', ($event.target as HTMLInputElement).checked ? 'true' : '')"
        />
        {{ t('guide.affordable') }}
      </label>
    </div>
    <p v-if="loading" role="status" class="state-box">{{ t('loadingCatalog') }}</p>
    <div v-else-if="error" role="alert" class="state-box">
      <p>{{ t('catalogError') }}</p>
      <button class="button primary" @click="load">{{ t('retry') }}</button>
    </div>
    <template v-else>
      <div class="results-bar">
        <p role="status">{{ t('found', total) }}</p>
        <button
          v-if="Object.keys(route.query).some((key) => key !== 'page')"
          class="text-button"
          @click="router.replace({ query: {} })"
        >
          {{ t('clearFilters') }}
        </button>
        <button
          class="price-order"
          :title="priceOrder.label"
          :aria-label="priceOrder.label"
          @click="change('sort', priceOrder.next)"
        >
          {{ t('studio.price') }}<component :is="priceOrder.icon" :size="15" aria-hidden="true" />
        </button>
      </div>
      <CatalogBroadcast v-if="items.length" :items="items" />
      <div v-else class="state-box">
        <h2>{{ t('noMatches') }}</h2>
        <p>{{ t('trySearch') }}</p>
      </div>
      <nav v-if="pages > 1" class="pagination" :aria-label="t('pagination')">
        <button
          class="button secondary"
          :disabled="page <= 1"
          @click="router.push({ query: { ...route.query, page: String(page - 1) } })"
        >
          <ArrowLeft :size="16" />{{ t('previous') }}
        </button>
        <span>{{ t('pageOf', { page, pages }) }}</span>
        <button
          class="button secondary"
          :disabled="page >= pages"
          @click="router.push({ query: { ...route.query, page: String(page + 1) } })"
        >
          {{ t('next') }}<ArrowRight :size="16" />
        </button>
      </nav>
    </template>
  </section>
</template>
