<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Fighter } from './store'

const props = defineProps<{ member: Fighter; roster: Fighter[]; trainer: string }>()
const { t, locale } = useI18n()
const name = computed(() => props.member.names[locale.value] || props.member.name)
const available = computed(() => props.roster.filter((fighter) => fighter.hp > 0).length)
const health = computed(() => props.member.hp / props.member.max_hp)
</script>

<template>
  <div class="fighter-hud" :data-health="health <= 0.2 ? 'low' : health <= 0.5 ? 'mid' : 'high'">
    <div class="fighter-owner">
      {{ trainer }}
      <span
        role="img"
        :aria-label="t('adventure.remaining', { current: available, total: roster.length })"
      >
        <i
          v-for="fighter in roster"
          :key="fighter.id"
          :class="{ fainted: !fighter.hp, current: fighter.id === member.id }"
        ></i>
      </span>
    </div>
    <div class="fighter-name">
      <strong>{{ name }}</strong>
      <span>{{ t('adventure.levelShort', { level: member.level }) }}</span>
    </div>
    <div class="fighter-types">
      {{ member.types.map((type) => t('types.' + type)).join(' / ') }}
    </div>
    <progress
      :value="member.hp"
      :max="member.max_hp"
      :aria-label="t('adventure.health', { name, hp: member.hp, max: member.max_hp })"
    />
    <div class="fighter-points">
      <b v-if="!member.hp" class="battle-condition">{{ t('adventure.fainted') }}</b>
      <b v-else-if="member.condition" class="battle-condition" :data-condition="member.condition">
        {{ t('adventure.effects.' + member.condition) }}
      </b>
      <span>{{ member.hp }}/{{ member.max_hp }} {{ t('adventure.hp') }}</span>
    </div>
  </div>
</template>
