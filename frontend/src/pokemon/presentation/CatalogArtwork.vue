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

defineProps<{ pokemon: Pokemon; featured?: boolean }>()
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
    v-if="/\/sprites\/pokemon\/\d+\.png$/.test(pokemon.image_url)"
    :id="pokemon.id"
    :src="pokemon.image_url"
    :name="pokemonName(pokemon)"
  />
  <PokemonImage
    v-else
    :src="pokemon.image_url"
    :name="pokemonName(pokemon)"
    :loading="featured ? 'eager' : 'lazy'"
  />
  <component
    :is="symbols[pokemon.types[0] ?? ''] ?? Sparkles"
    class="type-symbol"
    aria-hidden="true"
  />
</template>
