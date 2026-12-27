<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowUpRight, Radio, TvMinimalPlay } from 'lucide-vue-next'
import { useI18n } from 'vue-i18n'
import CatalogArtwork from './CatalogArtwork.vue'
import { decimal, number, pokemonName, typeName } from '@/shared/presentation/format'
import type { Pokemon } from '../domain/pokemon'
import CatalogOffer from './CatalogOffer.vue'

const props = defineProps<{ items: Pokemon[] }>()
const { t, locale } = useI18n()
const selectedId = ref<number>()
const current = computed(
  () => props.items.find((p) => p.id === selectedId.value) ?? props.items[0]!,
)
const region = computed(() => current.value.region_names?.[locale.value] || current.value.region)
</script>

<template>
  <div class="catalog-broadcast">
    <section
      class="catalog-stage pokemon-palette"
      :data-type="current.types[0]"
      :aria-label="t('studio.onScreen')"
    >
      <div class="stage-art">
        <span class="stage-number" aria-hidden="true">{{
          number(current.species_id ?? current.id).slice(1)
        }}</span>
        <span class="stage-live"
          ><Radio :size="16" aria-hidden="true" />{{ t('studio.onScreen') }}</span
        >
        <CatalogArtwork :key="current.id" :pokemon="current" featured />
      </div>
      <div class="stage-caption">
        <p>
          {{ number(current.species_id ?? current.id) }}
          <span v-if="region">{{ region }}</span>
          <span v-if="current.generation">{{
            t('generationNumber', { n: current.generation })
          }}</span>
        </p>
        <h2 aria-live="polite" aria-atomic="true">{{ pokemonName(current) }}</h2>
        <div class="stage-facts">
          <span>{{ current.types.map(typeName).join(' / ') }}</span>
          <span v-if="current.height_m != null">{{ decimal(current.height_m) }} m</span>
          <span v-if="current.weight_kg != null">{{ decimal(current.weight_kg) }} kg</span>
        </div>
      </div>
      <div class="stage-buy">
        <CatalogOffer :pokemon="current" featured />
        <RouterLink :to="'/pokemon/' + current.id"
          >{{ t('studio.details') }}<ArrowUpRight :size="16" aria-hidden="true"
        /></RouterLink>
      </div>
    </section>
    <div class="catalog-grid" role="group" :aria-label="t('catalog')">
      <article
        v-for="pokemon in items"
        :key="pokemon.id"
        class="pokemon-card channel-row pokemon-palette"
        :data-type="pokemon.types[0]"
        :data-selected="pokemon.id === current.id"
      >
        <label class="channel-thumb" :title="t('guide.preview', { name: pokemonName(pokemon) })">
          <input
            type="radio"
            name="catalog-preview"
            :value="pokemon.id"
            :aria-label="t('guide.preview', { name: pokemonName(pokemon) })"
            :checked="pokemon.id === current.id"
            @change="selectedId = pokemon.id"
          />
          <CatalogArtwork :pokemon="pokemon" />
          <TvMinimalPlay class="channel-tv" :size="16" aria-hidden="true" />
        </label>
        <RouterLink
          class="card-art"
          :to="'/pokemon/' + pokemon.id"
          :aria-label="pokemonName(pokemon)"
        >
          <span class="dex-number">{{ number(pokemon.species_id ?? pokemon.id) }}</span>
          <h3>{{ pokemonName(pokemon) }}</h3>
          <div class="type-list">
            <span
              v-for="type in pokemon.types"
              :key="type"
              class="pokemon-palette"
              :data-type="type"
              >{{ typeName(type) }}</span
            >
          </div>
        </RouterLink>
        <div class="channel-buy"><CatalogOffer :pokemon="pokemon" /></div>
      </article>
    </div>
  </div>
</template>
