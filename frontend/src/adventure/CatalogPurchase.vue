<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { Plus, Check, ShoppingBag } from 'lucide-vue-next'
import type { Pokemon } from '@/pokemon/domain/pokemon'
import { pokemonName } from '@/shared/presentation/format'
import { useAdventureStore } from './store'
import { useCartStore } from '@/cart/application/cartStore'

const props = defineProps<{
  pokemon: Pokemon
  compact?: boolean
  featured?: boolean
  labelOnly?: boolean
}>()
const { t, n } = useI18n()
const game = useAdventureStore()
const cart = useCartStore()
const inCart = computed(() => cart.entries.some((item) => item.id === props.pokemon.id))
const offer = computed(() => game.shop.find((item) => item.id === props.pokemon.id))
const owned = computed(() => game.trainer?.collection.some((item) => item.id === props.pokemon.id))
const label = computed(() => {
  if (!offer.value) return t('adventure.notPlayable')
  if (owned.value) return t('adventure.owned')
  if (inCart.value) return t('adventure.inCart')
  return t('addPokemon', { name: pokemonName(props.pokemon) })
})
</script>

<template>
  <span
    v-if="labelOnly"
    class="shelf-label"
    :data-state="!offer ? 'unavailable' : owned ? 'owned' : inCart ? 'cart' : 'offer'"
  >
    <template v-if="!offer">{{ t('guide.unavailable') }}</template>
    <template v-else-if="owned || inCart">{{ label }}</template>
    <template v-else
      ><i class="shop-token" aria-hidden="true" /><span aria-hidden="true">{{
        n(offer.price)
      }}</span>
      <span class="sr-only">{{
        t('adventure.credits', { amount: n(offer.price) })
      }}</span></template
    >
  </span>
  <div v-else class="catalog-purchase" :class="{ compact }">
    <strong v-if="offer"
      ><i v-if="featured" class="shop-token" aria-hidden="true" />{{
        t('adventure.credits', { amount: n(offer.price) })
      }}</strong
    >
    <span v-else class="purchase-unavailable">{{ t('adventure.notPlayable') }}</span>
    <button
      v-if="offer"
      :class="compact ? 'add-button' : 'button primary'"
      :disabled="game.busy || owned || inCart"
      :aria-label="label"
      :title="label"
      @click="cart.add(pokemon.id)"
    >
      <Check v-if="owned || inCart" :size="18" /><ShoppingBag
        v-else-if="featured"
        :size="18"
      /><Plus v-else :size="18" />
      <span :class="{ 'add-label': compact }">{{
        !compact || owned || inCart ? label : featured ? t('addCart') : t('add')
      }}</span>
    </button>
  </div>
</template>

<style>
.catalog-purchase {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.catalog-purchase.compact {
  width: 100%;
  justify-content: space-between;
}
.purchase-unavailable {
  color: var(--muted-strong);
  font-size: 12px;
}
.catalog-purchase .add-button {
  min-height: 44px;
}
</style>
