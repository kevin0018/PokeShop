<script setup lang="ts">
import { computed } from 'vue'
import { Plus } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'
import CatalogPurchase from '@/adventure/CatalogPurchase.vue'
import { useAdventureStore } from '@/adventure/store'
import { useCartStore } from '@/cart/application/cartStore'
import { money, pokemonName } from '@/shared/presentation/format'
import type { Pokemon } from '../domain/pokemon'

const props = defineProps<{ pokemon: Pokemon; featured?: boolean }>()
const game = useAdventureStore()
const cart = useCartStore()
const { t } = useI18n()
const quantity = computed(
  () => cart.lines.find((line) => line.pokemon.id === props.pokemon.id)?.quantity ?? 0,
)
</script>

<template>
  <CatalogPurchase v-if="game.trainer" :pokemon="pokemon" compact :featured="featured" />
  <template v-else>
    <strong>{{ money(pokemon.price_cents) }}</strong>
    <button
      class="add-button"
      :disabled="!pokemon.stock || quantity >= pokemon.stock"
      :aria-label="featured ? t('addCart') : t('addPokemon', { name: pokemonName(pokemon) })"
      @click="cart.add(pokemon.id)"
    >
      <Plus v-if="pokemon.stock" :size="18" aria-hidden="true" />
      <span class="add-label">{{ !pokemon.stock ? t('soldOut') : t('add') }}</span>
    </button>
  </template>
</template>
