<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { HeartPulse } from 'lucide-vue-next'
import { useAdventureStore, type Recovery } from './store'

const props = defineProps<{ arriving: boolean; disabled: boolean; dirty: boolean }>()
const emit = defineEmits<{ openPc: []; arrived: [] }>()
const { t } = useI18n()
const game = useAdventureStore()
const heading = ref<HTMLElement>()
const report = ref<Recovery[]>()
const checking = ref(false)
const failed = ref(false)
const ready = computed(
  () =>
    !!report.value?.length &&
    report.value.every((p) => p.hp === p.max_hp && p.pp === p.max_pp && !p.condition),
)
const message = computed(() => {
  if (game.active) return t('adventure.careBusy')
  if (props.dirty) return t('adventure.careDirty')
  if (!game.trainer?.collection.length) return t('adventure.centerEmpty')
  if (!game.trainer.team.length) return t('adventure.centerPrepare')
  if (checking.value) return t('adventure.careCheck')
  if (failed.value) return t('adventure.careFailure')
  if (ready.value) return t('adventure.careDone') + ' ' + t('adventure.noAilments')
  if (report.value) return t('adventure.careDetails')
  return t('adventure.welcome', { name: game.trainer.username })
})

// A check belongs to one saved lineup, including the walk to the counter.
let revision = 0
onBeforeUnmount(() => revision++)
watch([() => game.trainer, () => props.dirty, () => game.active], () => {
  revision++
  report.value = undefined
  failed.value = false
  checking.value = false
})

type Destination = 'counter' | 'pc'
const player = ref<HTMLElement>()
const position = ref<'lobby' | Destination>('lobby')
const walking = ref(false)
const walkingTo = ref<Destination>()

async function walkTo(destination: Destination) {
  const actor = player.value
  if (!actor || walking.value || checking.value || props.disabled) return false
  if (position.value === destination) return true
  walking.value = true
  try {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      actor.closest('.lobby-map')?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
      // Wait for the entrance first. The child sprite's stride loops independently.
      if (props.arriving) {
        await Promise.allSettled(actor.getAnimations().map((animation) => animation.finished))
        if (!actor.isConnected || props.disabled) return false
      }
      walkingTo.value = destination
      await nextTick()
      await Promise.allSettled(actor.getAnimations().map((animation) => animation.finished))
    }
    if (!actor.isConnected || player.value !== actor || props.disabled) return false
    if (props.arriving) emit('arrived')
    position.value = destination
    return true
  } finally {
    walkingTo.value = undefined
    walking.value = false
  }
}

async function checkTeam(event: MouseEvent) {
  const team = game.trainer?.team
  if (
    event.detail > 1 ||
    walking.value ||
    checking.value ||
    props.disabled ||
    props.dirty ||
    !team?.length
  )
    return
  const current = revision
  failed.value = false
  report.value = undefined
  if (
    !(await walkTo('counter')) ||
    revision !== current ||
    props.disabled ||
    props.dirty ||
    checking.value
  )
    return
  checking.value = true
  try {
    const { items } = await game.recovery()
    if (revision !== current) return
    if (items.length === team.length && team.every((id) => items.some((item) => item.id === id)))
      report.value = items
    else failed.value = true
  } catch {
    if (revision === current) failed.value = true
  } finally {
    if (revision === current) checking.value = false
  }
}

async function openPc() {
  if (await walkTo('pc')) emit('openPc')
}
defineExpose({ report, walking, focus: () => heading.value?.focus({ preventScroll: true }) })
</script>
<template>
  <div v-if="game.trainer" class="center-hub">
    <div class="lobby" :class="{ checking, ready }">
      <header class="center-sign">
        <span>{{ t('adventure.viridianCity') }}</span>
        <h1 ref="heading" tabindex="-1">{{ t('adventure.pokemonCenter') }}</h1>
      </header>
      <div class="lobby-map">
        <img src="/studio/viridian-lobby.png" width="240" height="160" alt="" />
        <span
          ref="player"
          aria-hidden="true"
          class="lobby-player"
          :class="{ arriving: arriving && position === 'lobby' && !walkingTo }"
          :data-position="position"
          :data-walking-to="walkingTo"
          @animationend.self="arriving && emit('arrived')"
          ><i></i
        ></span>
        <button
          type="button"
          class="care-access"
          aria-describedby="nurse-status"
          :disabled="disabled || dirty || !game.trainer.team.length"
          :aria-disabled="walking || checking || undefined"
          @click="checkTeam"
        >
          <span><HeartPulse :size="14" aria-hidden="true" />{{ t('adventure.care') }}</span>
        </button>
        <button
          type="button"
          class="pc-access"
          aria-haspopup="dialog"
          :aria-disabled="walking || checking || undefined"
          :disabled="disabled"
          @click="openPc"
        >
          <span>{{ t('adventure.openPc') }}</span>
        </button>
      </div>
      <div class="nurse-message">
        <div class="nurse-station">
          <strong><HeartPulse :size="18" aria-hidden="true" />{{ t('adventure.nurse') }}</strong>
          <span class="station-lights" aria-hidden="true">
            <i
              v-for="i in 6"
              :key="i"
              :class="{ filled: i <= game.trainer.team.length }"
              :style="{ animationDelay: (i - 1) * 80 + 'ms' }"
            ></i>
          </span>
        </div>
        <p id="nurse-status" role="status" aria-atomic="true">{{ message }}</p>
      </div>
    </div>
  </div>
</template>
<style scoped>
.center-hub {
  min-width: 0;
  container-type: inline-size;
}
.lobby {
  background: #2b293c;
  color: #fff0ce;
  border: 3px solid #292638;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 4px #29263830;
}
.center-sign {
  padding: 10px 16px 13px;
  border-bottom: 3px solid #cd775f;
}
.center-sign span,
.nurse-station strong {
  color: #ffc48b;
  font: 700 0.75rem/1.4 var(--font-mono);
  text-transform: uppercase;
  letter-spacing: 0.09em;
}
.center-sign h1 {
  margin: 3px 0 0;
  font: 750 clamp(1.35rem, 6cqi, 2rem) / 1.1 var(--font-mono);
  letter-spacing: -0.035em;
}
.nurse-message {
  padding: 14px 16px;
  border-top: 3px solid #cd775f;
}
.nurse-station,
.nurse-station strong,
.station-lights {
  display: flex;
  align-items: center;
  gap: 7px;
}
.nurse-station {
  justify-content: space-between;
}
.nurse-message p {
  margin-top: 6px;
  font-size: 0.9375rem;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.station-lights i {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 1px solid #ffffff66;
}
.station-lights .filled {
  background: #ffc48b;
}
.ready .station-lights .filled {
  background: #83ead2;
  box-shadow: 0 0 7px #83ead288;
}
.ready .nurse-station strong {
  color: #83ead2;
}
@container (max-width: 420px) {
  .center-sign {
    padding: 6px 12px 9px;
  }
  .nurse-message {
    padding: 10px 12px;
  }
  .nurse-message p {
    font-size: 0.875rem;
  }
}
@media (min-width: 640px) and (max-width: 959px) {
  .lobby {
    display: grid;
    grid-template-columns: 55% 1fr;
  }
  .lobby-map {
    grid-area: 1/1/3/2;
    align-self: center;
  }
  .center-sign {
    align-self: end;
    border-bottom: none;
    padding-bottom: 8px;
  }
  .center-sign h1 {
    font-size: 1.45rem;
  }
  .nurse-message p {
    font-size: 0.875rem;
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
.lobby-player[data-position='counter'] {
  top: 47%;
}
.lobby-player[data-position='pc'] {
  left: 76.67%;
  top: 32%;
}
.lobby .care-access,
.lobby .pc-access {
  position: absolute;
  cursor: pointer;
  /* The terminal is the tile immediately to the right of the reception desk. */
  left: 76.67%;
  /* Keep the label above the hit area, inside even the smallest map. */
  top: max(48px, 10.5% + 25px, 20%);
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
  width: 14%;
}
.lobby button:disabled {
  opacity: 1;
  cursor: default;
  border-color: #ffffff66;
}
.lobby button:disabled span {
  color: #e0dbea;
}
.lobby button:focus-visible {
  outline: 3px solid #292638;
  box-shadow: 0 0 0 5px white;
}
.lobby.ready .care-access {
  border-color: #83ead2;
  box-shadow:
    0 0 0 2px #292638,
    0 0 15px 3px #83ead2;
}
.lobby.ready .care-access span {
  background: #83ead2;
  color: #292638;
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
@media (prefers-reduced-motion: no-preference) {
  .checking .station-lights .filled {
    animation: check-light 0.8s ease-in-out 4;
  }
  .ready .station-lights .filled {
    animation: check-light 0.35s ease-out;
  }
  @keyframes check-light {
    50% {
      transform: scale(1.4);
      background: white;
    }
  }
  .lobby-player[data-position='lobby'][data-walking-to='counter'] {
    animation: approach-counter 0.34s linear both;
  }
  .lobby-player[data-position='lobby'][data-walking-to='counter'] i {
    animation: arrival-steps 0.34s steps(3);
  }
  @keyframes approach-counter {
    to {
      top: 47%;
    }
  }
  /* The PC sits beside the desk. Use the same clear aisle in both directions. */
  .lobby-player:is([data-walking-to='pc'], [data-position='pc'][data-walking-to]) {
    --aisle: 47%;
    --vertical-time: 0.29s;
    --across-delay: 0s;
    --vertical-delay: 0.76s;
    animation:
      cross-aisle 0.76s linear var(--across-delay) both,
      approach-pc var(--vertical-time) linear var(--vertical-delay) both;
  }
  .lobby-player[data-position='lobby'][data-walking-to='pc'] {
    --aisle: 57%;
    --vertical-time: 0.48s;
  }
  .lobby-player[data-position='pc'][data-walking-to] {
    --across-delay: var(--vertical-time);
    --vertical-delay: 0s;
    animation-direction: reverse;
  }
  .lobby-player:is([data-walking-to='pc'], [data-position='pc'][data-walking-to]) i {
    background-image: url('/studio/trainer-pc-walk.png');
    background-size: 300% 200%;
    background-position-y: 100%;
    animation:
      pc-stride 0.32s steps(3) infinite,
      face-sideways 0.76s linear var(--across-delay);
  }
  .lobby-player[data-position='pc'][data-walking-to] i {
    transform: scaleX(-1);
  }
  @keyframes cross-aisle {
    from {
      left: 50%;
    }
    to {
      left: 76.67%;
    }
  }
  @keyframes approach-pc {
    from {
      top: var(--aisle);
    }
    to {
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
  @keyframes face-sideways {
    from,
    to {
      background-position-y: 0%;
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
