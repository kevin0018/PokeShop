<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ChevronRight, HeartPulse, ShoppingBag, UsersRound, Award, X } from 'lucide-vue-next'
import BattleSprite from './BattleSprite.vue'
import { useAdventureStore, type Recovery } from './store'

const props = defineProps<{ arriving: boolean; disabled: boolean; dirty: boolean }>()
const emit = defineEmits<{ openPc: []; arrived: []; visit: [station: 'team' | 'gyms'] }>()
const { t, locale } = useI18n()
const game = useAdventureStore()
const heading = ref<HTMLElement>()
const nurse = ref<HTMLDialogElement>()
const report = ref<Recovery[]>([])
const checking = ref(false)
const failed = ref(false)
const nextGym = computed(() => game.gyms[game.trainer?.medals.length ?? 0])
const companion = (id: number) =>
  game.shop.find((p) => p.id === id) ?? game.trainer?.collection.find((p) => p.id === id)
const name = (id: number) => {
  const p = companion(id)
  return p?.names[locale.value] || p?.name || '#' + id
}
const greeting = computed(() => {
  if (game.active) return t('adventure.careBusy')
  if (props.dirty) return t('adventure.careDirty')
  if (!game.trainer?.collection.length) return t('adventure.centerEmpty')
  if (!game.trainer.team.length) return t('adventure.centerPrepare')
  return t('adventure.careHelp')
})
async function checkTeam() {
  if (
    checking.value ||
    pending.value ||
    props.disabled ||
    props.dirty ||
    !game.trainer?.team.length
  )
    return
  checking.value = true
  failed.value = false
  report.value = []
  nurse.value?.showModal()
  try {
    report.value = (await game.recovery()).items
  } catch {
    failed.value = true
  } finally {
    checking.value = false
  }
}
const player = ref<HTMLElement>()
const position = ref<'counter' | 'walking' | 'pc'>('counter')
const pending = ref(false)

async function openPc() {
  const actor = player.value
  if (!actor || pending.value) return
  if (position.value === 'pc') {
    emit('openPc')
    return
  }
  pending.value = true
  try {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      actor.closest('.lobby-map')?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
      // Finish entering from the lobby door before turning towards the PC.
      await Promise.allSettled(actor.getAnimations().map((animation) => animation.finished))
      if (!actor.isConnected) return
      position.value = 'walking'
      await nextTick()
      await Promise.allSettled(actor.getAnimations().map((animation) => animation.finished))
    }
    if (!actor.isConnected) return
    if (props.arriving) emit('arrived')
    position.value = 'pc'
    emit('openPc')
  } finally {
    pending.value = false
  }
}
defineExpose({ focus: () => heading.value?.focus({ preventScroll: true }) })
</script>
<template>
  <section v-if="game.trainer" class="center-hub">
    <header class="center-sign">
      <div>
        <span>{{ t('adventure.viridianCity') }}</span>
        <h1 ref="heading" tabindex="-1">{{ t('adventure.pokemonCenter') }}</h1>
      </div>
      <div class="trainer-strip">
        <Award :size="18" aria-hidden="true" />
        {{ t('adventure.medals', { count: game.trainer.medals.length }) }}
      </div>
    </header>
    <div class="lobby">
      <div class="lobby-map">
        <img src="/studio/viridian-lobby.png" width="240" height="160" alt="" />
        <span
          ref="player"
          aria-hidden="true"
          class="lobby-player"
          :class="{ arriving: arriving && position === 'counter' }"
          :data-position="position"
          @animationend.self="arriving && emit('arrived')"
          ><i></i
        ></span>
        <button
          type="button"
          class="care-access"
          aria-haspopup="dialog"
          :disabled="disabled || dirty || checking || !game.trainer.team.length"
          :aria-disabled="pending"
          @click="checkTeam"
        >
          <span><HeartPulse :size="14" aria-hidden="true" />{{ t('adventure.care') }}</span>
        </button>
        <button
          type="button"
          class="pc-access"
          aria-haspopup="dialog"
          :aria-disabled="pending"
          :disabled="disabled"
          @click="openPc"
        >
          <span>{{ t('adventure.openPc') }}</span>
        </button>
      </div>
      <div class="center-desk">
        <div class="nurse-message">
          <span>{{ t('adventure.nurse') }}</span>
          <h2>{{ t('adventure.welcome', { name: game.trainer.username }) }}</h2>
          <p>{{ greeting }}</p>
        </div>
        <nav class="center-actions" :aria-label="t('adventure.nav')">
          <button :aria-label="t('adventure.teamTab')" @click="emit('visit', 'team')">
            <UsersRound aria-hidden="true" />
            <span
              >{{ t('adventure.teamTab') }}<small>{{ game.trainer.team.length }} / 6</small></span
            >
            <ChevronRight aria-hidden="true" />
          </button>
          <slot name="evolutions" />
          <button :aria-label="t('adventure.gymsTab')" @click="emit('visit', 'gyms')">
            <Award aria-hidden="true" />
            <span
              >{{ t('adventure.gymsTab') }}
              <small>{{
                nextGym
                  ? t('adventure.nextLeader', { leader: nextGym.leader })
                  : t('adventure.practiceAvailable')
              }}</small></span
            >
            <ChevronRight aria-hidden="true" />
          </button>
          <RouterLink to="/catalogo" :aria-label="t('catalog')">
            <ShoppingBag aria-hidden="true" />
            <span
              >{{ t('catalog')
              }}<small>{{ t('adventure.credits', { amount: game.trainer.credits }) }}</small></span
            >
            <ChevronRight aria-hidden="true" />
          </RouterLink>
        </nav>
      </div>
    </div>
    <dialog ref="nurse" class="sale-dialog history-dialog care-report" aria-labelledby="care-title">
      <div class="history-heading">
        <h2 id="care-title">{{ t('adventure.care') }}</h2>
        <button class="history-close" :aria-label="t('close')" @click="nurse?.close()">
          <X :size="18" />
        </button>
      </div>
      <div role="status">
        <p v-if="checking">{{ t('adventure.careCheck') }}</p>
        <p v-else-if="failed">{{ t('adventure.careFailure') }}</p>
        <p v-else-if="!report.length">{{ t('adventure.careEmpty') }}</p>
        <template v-else>
          <h3>{{ t('adventure.careDone') }}</h3>
          <p v-if="report.every((p) => p.hp === p.max_hp && p.pp === p.max_pp && !p.condition)">
            {{ t('adventure.noAilments') }}
          </p>
          <ul>
            <li v-for="member in report" :key="member.id">
              <BattleSprite
                :id="member.id"
                :name="name(member.id)"
                :src="companion(member.id)?.image_url || ''"
                aria-hidden="true"
              />
              <div>
                <strong>{{ name(member.id) }}</strong>
                <span v-if="member.condition">{{
                  t('adventure.effects.' + member.condition)
                }}</span>
                <p>
                  {{ member.hp }}/{{ member.max_hp }} {{ t('adventure.hp') }} ·
                  {{ t('adventure.pp', { current: member.pp, max: member.max_pp }) }}
                </p>
              </div>
              <HeartPulse :size="19" aria-hidden="true" />
            </li>
          </ul>
        </template>
      </div>
    </dialog>
  </section>
</template>
<style scoped>
.center-hub {
  max-width: 1140px;
  margin: 0 auto;
}
.center-sign {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 12px;
  margin: 6px 0 22px;
}
.center-sign span,
.nurse-message span {
  font: 700 12px/1.5 var(--font-mono);
  text-transform: uppercase;
  letter-spacing: 0.09em;
  color: var(--purple);
}
.center-sign h1 {
  font: 900 clamp(2.4rem, 4.7vw, 3.8rem) / 1 var(--font-display);
  margin: 2px 0 0;
  text-transform: uppercase;
  letter-spacing: -0.02em;
}
.center-sign .trainer-strip {
  padding: 0 0 5px;
  color: var(--muted-strong);
  font-weight: 600;
  gap: 6px;
  white-space: nowrap;
}
.lobby {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(330px, 1fr);
  background: #201e2e;
  border: 4px solid #292638;
  border-radius: 16px;
  overflow: hidden;
  align-items: center;
  box-shadow: 0 5px #29263830;
}
.center-desk {
  color: #fff7e2;
  align-self: stretch;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: clamp(14px, 1.8vw, 26px);
  padding: clamp(18px, 2.4vw, 36px);
}
.nurse-message span {
  color: #ffc585;
}
.nurse-message h2 {
  font: 900 clamp(1.7rem, 2.3vw, 2.45rem) / 1.08 var(--font-display);
  margin: 5px 0 10px;
  overflow-wrap: anywhere;
}
.nurse-message p {
  color: #ebe6f4;
  font-size: 15px;
  line-height: 1.55;
}
.lobby .center-actions {
  display: grid;
  gap: 0;
}
.center-actions > :is(button, a),
.center-actions :deep(.evolution-trigger) {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 14px;
  min-height: 56px;
  padding: 8px 0;
  text-align: left;
  background: none;
  border: 0;
  border-top: 1px solid #ffffff36;
  border-radius: 0;
  color: #fff4dc;
  font-size: 17px;
  font-weight: 650;
  cursor: pointer;
}
.center-actions > :is(button, a):hover,
.center-actions :deep(.evolution-trigger:enabled:hover) {
  color: #ffcb54;
}
.center-actions > :is(button, a) > svg:first-child,
.center-actions :deep(.evolution-trigger svg) {
  color: #ffcb54;
  width: 22px;
  height: 22px;
}
.center-actions > :is(button, a) > svg:last-child,
.center-actions :deep(.evolution-trigger b) {
  margin-left: auto;
}
.center-actions :deep(.evolution-trigger b) {
  background: #ffcb54;
  color: #201e2e;
}
.center-actions small {
  color: #d8cfe6;
  font-size: 13px;
  font-weight: 450;
  margin-left: 10px;
  display: inline-block;
}
.care-report h3 {
  margin-top: 16px;
}
.care-report ul {
  margin-top: 14px;
}
.care-report li {
  display: flex;
  align-items: center;
  gap: 14px;
  border-top: 1px solid var(--line);
  padding: 6px 0;
}
.care-report .fighter-figure {
  width: 50px;
  aspect-ratio: 1;
}
.care-report li p {
  font: 600 13px/1.6 var(--font-mono);
}
.care-report li svg {
  margin-left: auto;
  color: var(--purple);
}
@media (max-width: 900px) {
  .center-hub {
    max-width: 680px;
  }
  .lobby {
    grid-template-columns: 1fr;
  }
  .center-desk {
    padding: 20px;
  }
  .center-sign {
    margin-bottom: 14px;
  }
  .center-sign .trainer-strip {
    width: auto;
  }
  .nurse-message h2 {
    font-size: 1.65rem;
    margin: 3px 0 6px;
  }
  .nurse-message p {
    font-size: 14px;
  }
  .center-actions > :is(button, a),
  .center-actions :deep(.evolution-trigger) {
    min-height: 52px;
    font-size: 16px;
  }
}
@media (max-width: 540px) {
  .center-sign {
    position: relative;
  }
  .center-sign .trainer-strip {
    position: absolute;
    top: 0;
    right: 0;
    font-size: 12px;
  }
  .center-sign h1 {
    font-size: clamp(2rem, 9vw, 2.5rem);
  }
  .center-sign span {
    font-size: 11px;
  }
  .center-desk {
    padding: 16px;
  }
  .center-actions small {
    font-size: 12px;
  }
}
.lobby-map {
  position: relative;
  isolation: isolate;
  background: #201e2e;
}
.lobby-map img {
  width: 100%;
  height: auto;
  display: block;
  image-rendering: pixelated;
}
.lobby-player {
  position: absolute;
  left: 50%;
  top: 57%;
  width: 6.667%;
  aspect-ratio: 1/2;
  transform: translate(-50%, -92%);
}
.lobby-player i {
  display: block;
  width: 100%;
  height: 100%;
  background: url('/studio/trainer-walk.png') 50% 0/300% 100%;
  image-rendering: pixelated;
}
.lobby-player[data-position='pc'],
.lobby-player[data-position='walking'] {
  left: 76.67%;
  top: 32%;
}
.lobby .care-access,
.lobby .pc-access {
  position: absolute;
  cursor: pointer;
  /* The terminal is the tile immediately to the right of the reception desk. */
  left: 76.67%;
  top: 18%;
  right: auto;
  bottom: auto;
  transform: translate(-50%, -50%);
  width: 9%;
  height: 21%;
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  border: 2px solid #fff2a9;
  border-radius: 4px;
  background: transparent;
  box-shadow: 0 0 0 1px #503c45;
  touch-action: manipulation;
}
.lobby .care-access {
  left: 40%;
  top: 20%;
  width: 14%;
}
.lobby .care-access:disabled {
  cursor: default;
  border-color: transparent;
  box-shadow: none;
}
.lobby .care-access:disabled span {
  display: none;
}
.lobby .care-access span,
.lobby .pc-access span {
  display: flex;
  align-items: center;
  gap: 4px;
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  padding: 3px 7px;
  white-space: nowrap;
  background: #302d40;
  color: #ffefc3;
  font: 700 0.7rem/1.4 var(--font-mono);
  border-radius: 3px;
}
.lobby .care-access:enabled:is(:hover, :focus-visible),
.lobby .pc-access:hover,
.lobby .pc-access:focus-visible {
  background: #fff2a929;
}
@media (max-width: 430px) {
  .lobby .care-access,
  .lobby .pc-access {
    top: max(47px, 20%);
  }
}
@media (prefers-reduced-motion: no-preference) {
  .lobby-player[data-position='walking'] {
    animation: walk-to-pc 1.24s linear both;
  }
  .lobby-player[data-position='walking'] i {
    background-image: url('/studio/trainer-pc-walk.png');
    background-size: 300% 200%;
    animation:
      pc-stride 0.32s steps(3) infinite,
      pc-turn 1.24s step-end both;
  }
  @keyframes walk-to-pc {
    0% {
      left: 50%;
      top: 57%;
    }
    62% {
      left: 76.67%;
      top: 57%;
    }
    100% {
      left: 76.67%;
      top: 32%;
    }
  }
  @keyframes pc-stride {
    from {
      background-position-x: 0%;
    }
    to {
      background-position-x: 150%;
    }
  }
  @keyframes pc-turn {
    0% {
      background-position-y: 0%;
    }
    62%,
    100% {
      background-position-y: 100%;
    }
  }
  .lobby-player.arriving {
    animation: lobby-arrive 1s linear both;
  }
  .arriving i {
    animation: arrival-steps 0.34s steps(3) 3;
  }
  @keyframes lobby-arrive {
    0% {
      top: 93%;
      opacity: 0;
    }
    15% {
      opacity: 1;
    }
    100% {
      top: 57%;
    }
  }
}
</style>
