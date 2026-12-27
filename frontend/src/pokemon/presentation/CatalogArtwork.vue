<script setup lang="ts">
import {
  Leaf,
  Flame,
  Droplets,
  Zap,
  Ghost,
  Bug,
  Skull,
  Circle,
  Moon,
  Snowflake,
  Mountain,
  MountainSnow,
  Gem,
  Flower2,
  Feather,
  Orbit,
  Swords,
  Sparkles,
  Crown,
} from 'lucide-vue-next'
import BattleSprite from '@/adventure/BattleSprite.vue'
import PokemonImage from '@/components/PokemonImage.vue'
import { pokemonName } from '@/shared/presentation/format'
import type { Pokemon } from '../domain/pokemon'

defineProps<{ pokemon: Pokemon; featured?: boolean; sprite?: boolean }>()
const symbols: Record<string, typeof Leaf> = {
  planta: Leaf,
  fuego: Flame,
  agua: Droplets,
  electrico: Zap,
  fantasma: Ghost,
  bicho: Bug,
  veneno: Skull,
  normal: Circle,
  siniestro: Moon,
  hielo: Snowflake,
  roca: Mountain,
  tierra: MountainSnow,
  acero: Gem,
  hada: Flower2,
  volador: Feather,
  psiquico: Orbit,
  lucha: Swords,
  dragon: Crown,
}
</script>

<template>
  <!-- Basic sprite references can be rendered from the existing local battle atlas. -->
  <BattleSprite
    v-if="sprite || (pokemon.id !== 5 && /\/sprites\/pokemon\/\d+\.png$/.test(pokemon.image_url))"
    :id="pokemon.id"
    :src="pokemon.image_url"
    :name="pokemonName(pokemon)"
  />
  <PokemonImage
    v-else
    :src="pokemon.id === 5 ? '/artwork/charmeleon.png' : pokemon.image_url"
    :name="pokemonName(pokemon)"
    :loading="featured ? 'eager' : 'lazy'"
  />
  <component
    :is="symbols[pokemon.types[0] ?? ''] ?? Sparkles"
    class="type-symbol"
    aria-hidden="true"
  />
</template>

<style scoped>
.fighter-figure,
img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.type-symbol {
  display: none;
}
:is(.image-fallback, .fighter-figure:has(.battle-image-fallback)) {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
:is(.image-fallback, .fighter-figure:has(.battle-image-fallback)) + .type-symbol {
  display: block;
  width: 100%;
  height: 100%;
  padding: 15%;
  stroke-width: 1.5;
}
</style>
