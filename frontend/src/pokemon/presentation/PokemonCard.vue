<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { ArrowUpRight } from 'lucide-vue-next'
import type { Pokemon } from '../domain/pokemon'
import { pokemonName, number, typeName } from '@/shared/presentation/format'
import PokemonImage from '@/components/PokemonImage.vue'
import CatalogOffer from './CatalogOffer.vue'
import { useAdventureStore } from '@/adventure/store'
defineProps<{ pokemon: Pokemon }>()
const { t } = useI18n()
const game = useAdventureStore()
</script>
<template>
  <article class="pokemon-card illustrated-card pokemon-palette" :data-type="pokemon.types[0]">
    <RouterLink
      :to="`/pokemon/${pokemon.id}`"
      class="card-art"
      :aria-label="t('viewPokemon', { name: pokemonName(pokemon) })"
    >
      <span class="dex-number">{{ number(pokemon.species_id ?? pokemon.id) }}</span
      ><PokemonImage :src="pokemon.image_url" :name="pokemonName(pokemon)" />
      <ArrowUpRight class="card-open" :size="18" aria-hidden="true" />
      <span v-if="!game.trainer && !pokemon.stock" class="sold-out">{{ t('soldOut') }}</span>
    </RouterLink>
    <div class="type-list">
      <span v-for="type in pokemon.types" :key="type" class="type-tag" :data-type="type">{{
        typeName(type)
      }}</span>
    </div>
    <div class="card-body">
      <h3>
        <RouterLink :to="`/pokemon/${pokemon.id}`" :title="pokemonName(pokemon)">{{
          pokemonName(pokemon)
        }}</RouterLink>
      </h3>
      <div class="card-bottom"><CatalogOffer :pokemon="pokemon" /></div>
    </div>
  </article>
</template>

<style>
.illustrated-card.pokemon-card {
  display: grid;
  grid-template-rows: auto auto 1fr;
  min-width: 0;
  border-radius: var(--shop-radius);
  overflow: clip;
}

.illustrated-card .card-art {
  position: relative;
  isolation: isolate;
  height: auto;
  aspect-ratio: 1.48;
  background:
    radial-gradient(
      circle at center,
      transparent 35%,
      color-mix(in srgb, var(--surface) 65%, transparent) 35.5% 36%,
      transparent 36.5% 43%,
      color-mix(in srgb, var(--surface) 65%, transparent) 43.5% 44%,
      transparent 44.5%
    ),
    radial-gradient(color-mix(in srgb, var(--pokemon-tint) 48%, transparent) 1px, transparent 1px) 0
      0 / 8px 8px,
    color-mix(in srgb, var(--pokemon-tint) 47%, var(--surface));
}

.card-open {
  position: absolute;
  bottom: 9px;
  right: 9px;
  color: var(--ink);
  background: var(--surface);
  border-radius: 50%;
  padding: 4px;
  width: 25px;
  height: 25px;
}
.illustrated-card .card-art:focus-visible {
  outline-offset: -4px;
}

.illustrated-card .card-art img {
  width: 68%;
  height: 85%;
  object-fit: contain;
  filter: drop-shadow(0 8px 7px var(--shop-shadow));
}

.illustrated-card .dex-number,
.illustrated-card .sold-out {
  z-index: 1;
  border-radius: 4px;
  padding: 2px 5px;
  color: var(--ink);
  background: var(--surface);
}

.illustrated-card .card-art .dex-number {
  left: 8px;
  top: 8px;
}

.illustrated-card .sold-out {
  right: 8px;
  bottom: 8px;
}

.illustrated-card > .type-list {
  align-content: start;
  gap: 4px;
  padding: 12px var(--card-inset) 0;
}

.illustrated-card .card-body {
  display: flex;
  flex-direction: column;
  padding: 0 var(--card-inset) var(--card-inset);
}

.illustrated-card h3 {
  font: 900 clamp(1.4rem, 2.1vw, 1.9rem) / 1.12 var(--font-display);
  line-height: 1.16;
  margin: 8px 0 6px;
  overflow-wrap: anywhere;
}

.illustrated-card .card-bottom {
  margin-top: auto;
  border-top: 1px solid var(--line);
  padding-top: 8px;
}

.illustrated-card .card-bottom strong {
  font-size: clamp(0.95rem, 1.4vw, 1.16rem);
}

.illustrated-card .add-button {
  width: auto;
  min-width: 44px;
  min-height: 44px;
  padding: 5px 10px;
  background: var(--purple);
  color: var(--on-accent);
  border-color: transparent;
  border-radius: 8px;
}

.illustrated-card .add-button:hover:not(:disabled) {
  background: var(--button-hover);
}
.illustrated-card .catalog-purchase .add-label {
  overflow-wrap: anywhere;
}

@media (max-width: 700px) {
  .illustrated-card .card-bottom > .add-button .add-label,
  .illustrated-card .catalog-purchase .add-button:not(:disabled) .add-label {
    display: none;
  }

  .illustrated-card .catalog-purchase .add-button:disabled {
    padding-inline: 5px;
    font-size: 0.65rem;
  }

  .illustrated-card .card-bottom {
    gap: 4px;
  }
}
</style>
