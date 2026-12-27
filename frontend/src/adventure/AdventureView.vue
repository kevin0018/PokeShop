<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, toRaw, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import {
  Award,
  Crown,
  Monitor,
  Save,
  ChevronsUp,
  Undo2,
  Check,
  UserRound,
  LockKeyhole,
  Plus,
  X,
  ArrowRight,
  Coins,
  History,
  ChevronLeft,
  ChevronRight,
} from 'lucide-vue-next'
import AdventureHelp from './AdventureHelp.vue'
import BattleArchive from './BattleArchive.vue'
import BattleGauge from './BattleGauge.vue'
import BattleOrders, { type BattleAction } from './BattleOrders.vue'
import { useBattleText } from './battleText'
import EvolutionDesk from './EvolutionDesk.vue'
import MoveEffect from './MoveEffect.vue'
import BattleSprite from './BattleSprite.vue'
import TrainerPortrait from './TrainerPortrait.vue'
import GymBackdrop from './GymBackdrop.vue'
import CenterReception from './CenterReception.vue'
import { type Battle, type BattleEvent, type Companion, useAdventureStore } from './store'

const { t, te, locale } = useI18n()
const game = useAdventureStore()
const openedGym = ref<number | null>(null)
// Coordinates correspond to city markers on the 192 × 144 Kanto map.
const cityMarkers: Record<number, [number, number]> = {
  1: [44, 52],
  2: [124, 44],
  3: [124, 92],
  4: [100, 68],
  5: [108, 116],
  6: [124, 68],
}
// Trace the existing eight-pixel road tiles. Show just the selected badge leg.
const badgeTrails: Record<number, string> = {
  1: '44,108 44,52',
  2: '44,52 68,52 76,44 124,44',
  3: '124,44 124,92',
  4: '124,92 124,68 100,68',
  5: '100,68 68,68 68,116 108,116',
  6: '108,116 124,116 156,92 156,68 124,68',
}
const moveEffect = ref<InstanceType<typeof MoveEffect>>()
const selectedGym = computed(
  () =>
    game.gyms.find((g) => g.id === openedGym.value) ??
    game.gyms[Math.min(game.trainer?.medals.length ?? 0, game.gyms.length - 1)],
)
const arrivalGym = ref<typeof selectedGym.value>()
const insideGym = ref(false)
const throwing = ref(false)
const entranceActor = ref<HTMLElement>()
async function finishEntranceShot() {
  await nextTick()
  const motion = entranceActor.value?.getAnimations() ?? []
  await Promise.allSettled(motion.map((animation) => animation.finished))
}
function canChallenge(id: number) {
  return (
    !!game.trainer?.team.length &&
    !dirty.value &&
    !game.active &&
    !blocked.value &&
    id <= game.trainer.medals.length + 1
  )
}
function visitGym(id: number) {
  openedGym.value = id
  if (canChallenge(id)) void challenge(id)
}
const saleDialog = ref<HTMLDialogElement>()
const pendingSale = ref<Companion | null>(null)
function cancelSale() {
  saleDialog.value?.close()
  pendingSale.value = null
}
let saleRequest = ''
async function askSale(member: Companion) {
  if (centerBusy.value || pendingSale.value || pendingDeposit.value) return
  pendingSale.value = member
  saleRequest = crypto.randomUUID()
  await nextTick()
  if (pendingSale.value) saleDialog.value?.showModal()
}
async function confirmSale() {
  if (!pendingSale.value || centerBusy.value) return
  const result = await game.mutate('/sales', 'POST', {
    pokemon_id: pendingSale.value.id,
    request_id: saleRequest,
  })
  if (result || !game.trainer?.collection.some((member) => member.id === pendingSale.value?.id)) {
    cancelSale()
    pcDialog.value?.querySelector<HTMLElement>('.pc-box-tabs [aria-pressed="true"]')?.focus()
  }
}
const mode = ref<'login' | 'register'>('login')
const username = ref(''),
  password = ref(''),
  invitation = ref('')
const receptionText = computed(() => {
  if (mode.value === 'register') return t('adventure.registerGreeting')
  return /^[a-zA-Z0-9_]{3,24}$/.test(username.value)
    ? t('adventure.passwordGreeting', { name: username.value })
    : t('adventure.loginGreeting')
})
const route = useRoute()
const router = useRouter()
// Existing team links from the account menu, cart and catalog open the same Center.
type Station = 'center' | 'gyms'
const tab = computed<Station>(() => (route.query.tab === 'gyms' ? 'gyms' : 'center'))
function visit(station: Station) {
  void router.push({ path: '/aventura', query: station === 'center' ? {} : { tab: station } })
}
watch(
  () => route.query.mode,
  (mode) => {
    if (mode === 'login' || mode === 'register') setMode(mode)
  },
  { immediate: true },
)
const draft = ref<number[]>([])
const saved = ref(false)
const saving = ref(false)
const arenaOpen = ref(false)
const entering = ref(false)
const revealing = ref(false)
const arenaHeading = ref<HTMLElement>()
const displayed = ref<Battle | null>(null)
watch(
  () => Boolean(arenaOpen.value && displayed.value),
  (focused) => {
    game.battleFocused = focused
  },
  { immediate: true },
)
const pcDialog = ref<HTMLDialogElement>()
const depositDialog = ref<HTMLDialogElement>()
const pendingDeposit = ref<Companion | null>(null)
const evolutions = ref<InstanceType<typeof EvolutionDesk>>()
const box = ref(0)
const boxCount = computed(() => Math.max(2, Math.ceil((game.trainer?.collection.length ?? 0) / 30)))
const boxSlots = computed(() =>
  Array.from({ length: 30 }, (_, i) => game.trainer?.collection[box.value * 30 + i] ?? null),
)
watch(boxCount, (count) => {
  box.value = Math.min(box.value, count - 1)
})
watch([() => route.fullPath, () => game.trainer?.username], () => {
  cancelDeposit()
  cancelSale()
  pcDialog.value?.close()
  box.value = 0
})
const battleReturn = ref<HTMLButtonElement>()
watch(battleReturn, (button) => {
  if (button && document.activeElement === document.body) button.focus({ preventScroll: true })
})
const historyDialog = ref<HTMLDialogElement>()
const history = computed(() => [...(displayed.value?.history ?? [])].reverse())
// A finished battle has no next command. Use the turn the server recorded in the log.
const visibleTurn = computed(() => {
  const battle = displayed.value
  return battle?.status === 'active' ? battle.turn : (history.value[0]?.turn ?? battle?.turn)
})
watch(
  () => game.battle?.id,
  () => historyDialog.value?.close(),
)
const { eventActor, eventText } = useBattleText(displayed)
const playing = ref(false)
const currentEvent = ref<BattleEvent>()
const latest = computed(() => {
  const events = displayed.value?.events ?? []
  return playing.value ? currentEvent.value : events[events.length - 1]
})
const motion = computed(() => {
  const event = latest.value
  if (!playing.value || !event?.side) return ''
  const { kind, side } = event
  if (kind === 'recoil' || kind === 'residual' || (kind === 'damage' && event.amount))
    return `${side}-hit`
  if (kind === 'attack' || kind === 'heal' || kind === 'immobile' || kind === 'condition')
    return `${side}-${kind}`
  return ''
})
type TransferPhase = 'ready' | 'opening' | 'recall' | 'send'
const transfer = ref<{ side: 'player' | 'opponent'; phase: TransferPhase }>()
const transferBall = ref<HTMLElement>()

async function animateTransfer(
  side: 'player' | 'opponent',
  phase: Exclude<TransferPhase, 'ready'>,
) {
  transfer.value = { side, phase }
  await nextTick()
  await Promise.allSettled(
    (transferBall.value?.getAnimations() ?? []).map((animation) => animation.finished),
  )
}
let mounted = true
const name = (pokemon: { name: string; names: Record<string, string> }) =>
  pokemon.names[locale.value] || pokemon.name
const gym = computed(() => game.gyms.find((g) => g.id === displayed.value?.gym_id))
const player = computed(() => displayed.value?.player[displayed.value.player_active])
const opponent = computed(() => displayed.value?.opponent[displayed.value.opponent_active])
const trainingSummary = computed(() => {
  const battle = displayed.value
  return battle?.level_ups
    ?.map((up) => {
      const member = battle.player.find((p) => p.id === up.id)
      return member && name(member) + ' · ' + t('adventure.level', { level: up.level })
    })
    .join(', ')
})
const dirty = computed(
  () => JSON.stringify(draft.value) !== JSON.stringify(game.trainer?.team ?? []),
)
const blocked = computed(() => game.busy || playing.value || entering.value || !!transfer.value)
const errorText = computed(() =>
  te(`adventure.errors.${game.error}`)
    ? t(`adventure.errors.${game.error}`)
    : t('adventure.errors.connectionError'),
)
const slots = computed(() =>
  Array.from({ length: 6 }, (_, i) => {
    const member = game.trainer?.collection.find((p) => p.id === draft.value[i])
    if (!member) return
    const recovery = reception.value?.report?.find((item) => item.id === member.id)
    return { ...member, recovery }
  }),
)
const nextGym = computed(() => game.gyms[game.trainer?.medals.length ?? 0])

watch(
  () => game.trainer,
  (trainer, previous) => {
    saved.value = false
    if (pendingDeposit.value) cancelDeposit()
    // A failed save also refreshes the session. Keep edits if the server still
    // has the same roster, accounting for a sale made with unsaved edits.
    if (
      trainer &&
      previous &&
      trainer.username === previous.username &&
      trainer.battle_id === previous.battle_id &&
      JSON.stringify(draft.value) !== JSON.stringify(previous.team)
    ) {
      const owned = new Set(trainer.collection.map((member) => member.id))
      const remaining = previous.team.filter((id) => owned.has(id))
      if (JSON.stringify(remaining) === JSON.stringify(trainer.team)) {
        draft.value = draft.value.filter((id) => owned.has(id))
        return
      }
    }
    draft.value = [...(trainer?.team ?? [])]
  },
  { immediate: true },
)
watch(
  () => game.battle,
  (battle) => {
    if (!playing.value) {
      displayed.value = battle ? structuredClone(toRaw(battle)) : null
    }
  },
)
onMounted(async () => {
  await game.load()
  displayed.value = game.battle ? structuredClone(toRaw(game.battle)) : null
  arenaOpen.value = game.active
})
onUnmounted(() => {
  mounted = false
  game.battleFocused = false
})

const accessPhase = ref<'idle' | 'checking' | 'crossing'>('idle')
const exterior = ref<HTMLElement>()
const reception = ref<InstanceType<typeof CenterReception>>()
const justEntered = ref(false)
const centerBusy = computed(() => game.active || blocked.value || !!reception.value?.walking)

async function authenticate() {
  if (accessPhase.value !== 'idle' || game.busy) return
  accessPhase.value = 'checking'
  try {
    const result = await game.mutate(`/${mode.value}`, 'POST', {
      username: username.value,
      password: password.value,
      ...(mode.value === 'register' ? { invitation: invitation.value.trim() } : {}),
    })
    if (!mounted || !result || !game.trainer) return
    password.value = ''
    invitation.value = ''
    const scene = exterior.value
    if (scene && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      scene.scrollIntoView({ block: 'nearest', behavior: 'instant' })
      // A fast login can complete before the walk up to the door has finished.
      await Promise.allSettled(
        (scene.querySelector('.arrival-player')?.getAnimations() ?? []).map(
          (animation) => animation.finished,
        ),
      )
      if (!mounted) return
      accessPhase.value = 'crossing'
      await nextTick()
      await Promise.allSettled(scene.getAnimations().map((animation) => animation.finished))
    }
    if (!mounted) return
    await router.replace('/aventura')
    justEntered.value = true
    arenaOpen.value = game.active
  } finally {
    accessPhase.value = 'idle'
  }
  await nextTick()
  reception.value?.focus()
}

async function toggle(id: number) {
  if (centerBusy.value || pendingDeposit.value || pendingSale.value) return
  if (draft.value.includes(id)) {
    const member = game.trainer?.collection.find((item) => item.id === id)
    if (!member) return
    pendingDeposit.value = member
    await nextTick()
    if (pendingDeposit.value) depositDialog.value?.showModal()
  } else if (draft.value.length < 6) {
    draft.value.push(id)
    saved.value = false
  }
}
function cancelDeposit() {
  depositDialog.value?.close()
  pendingDeposit.value = null
}
async function confirmDeposit() {
  const member = pendingDeposit.value
  cancelDeposit()
  if (!member || centerBusy.value) return
  const index = draft.value.indexOf(member.id)
  if (index < 0) return
  draft.value.splice(index, 1)
  saved.value = false
  await nextTick()
  if (pcDialog.value?.open) {
    const pc = pcDialog.value
    const cell = pc.querySelector<HTMLElement>(`[data-box-member="${member.id}"]`)
    const target = cell ?? pc.querySelector<HTMLElement>('.pc-save')
    target?.focus()
  } else {
    focusSlot(index)
  }
}

const pcDrag = ref<{ id: number; fromParty: boolean } | null>(null)
function startPcDrag(event: DragEvent, id: number, fromParty: boolean) {
  if (game.active || blocked.value || !event.dataTransfer) {
    event.preventDefault()
    return
  }
  pcDrag.value = { id, fromParty }
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('text/plain', String(id))
}
function dropInParty(index: number) {
  const item = pcDrag.value
  pcDrag.value = null
  if (!item || game.active || blocked.value) return
  const current = draft.value.indexOf(item.id)
  if (current >= 0) {
    void moveSlot(current, index)
  } else if (draft.value.length < 6 && game.trainer?.collection.some((p) => p.id === item.id)) {
    draft.value.splice(Math.min(index, draft.value.length), 0, item.id)
    saved.value = false
  }
}
function dropInBox() {
  const item = pcDrag.value
  pcDrag.value = null
  if (item?.fromParty && !game.active && !blocked.value && draft.value.includes(item.id))
    toggle(item.id)
}
function setMode(value: 'login' | 'register') {
  mode.value = value
  game.error = ''
}

function backToGyms() {
  arenaOpen.value = false
  visit('gyms')
}

const draggedSlot = ref<number | null>(null)
const dropTarget = ref<number | null>(null)
const teamSlots = ref<HTMLElement>()
const focusedSlot = ref(0)

function focusSlot(index: number) {
  const slot = teamSlots.value?.querySelectorAll<HTMLElement>('.team-slot')[index]
  const target = slot?.querySelector<HTMLElement>('.empty-slot-access') ?? slot
  target?.focus()
}

// The add button and the edit actions can disappear while they have focus.
async function restoreTeamFocus() {
  await nextTick()
  const pc = pcDialog.value
  const active = document.activeElement
  if (!pc?.open && (active === document.body || pc?.contains(active))) focusSlot(focusedSlot.value)
}

function onPcClose() {
  pcDrag.value = null
  void restoreTeamFocus()
}

async function moveSlot(from: number, to: number, focus = false) {
  if (game.active || blocked.value || from < 0 || from >= draft.value.length) return
  to = Math.max(0, Math.min(to, draft.value.length - 1))
  if (from === to) return
  const reordered = [...draft.value]
  const member = reordered.splice(from, 1)[0]!
  reordered.splice(to, 0, member)
  draft.value = reordered
  saved.value = false
  if (focus) {
    await nextTick()
    focusSlot(to)
  }
}
function startDrag(event: DragEvent, index: number) {
  if (game.active || blocked.value || !slots.value[index]) {
    event.preventDefault()
    return
  }
  draggedSlot.value = index
  event.dataTransfer?.setData('text/plain', String(index))
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    const artwork = (event.currentTarget as HTMLElement).querySelector<HTMLElement>('.slot-artwork')
    if (artwork)
      event.dataTransfer.setDragImage(artwork, artwork.offsetWidth / 2, artwork.offsetHeight / 2)
  }
}
function endDrag() {
  draggedSlot.value = null
  dropTarget.value = null
}
function dropSlot(index: number) {
  if (draggedSlot.value !== null) void moveSlot(draggedSlot.value, index)
  endDrag()
}

function discardOrder(event: MouseEvent) {
  draft.value = [...(game.trainer?.team ?? [])]
  saved.value = false
  if (event.detail === 0) void restoreTeamFocus()
}

async function saveTeam(event: MouseEvent) {
  if (!dirty.value || !game.trainer || game.active || blocked.value || saving.value) return
  saving.value = true
  saved.value = false
  try {
    const result = await game.mutate('/team', 'PUT', { ids: [...draft.value] })
    saved.value = !!result && !dirty.value
  } finally {
    saving.value = false
    if (event.detail === 0) await restoreTeamFocus()
  }
}

async function challenge(gymId: number) {
  if (!canChallenge(gymId)) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  throwing.value = false
  insideGym.value = false
  entering.value = !reduced
  revealing.value = false
  arrivalGym.value = game.gyms.find((g) => g.id === gymId)
  const resultPromise = game.mutate<Battle>('/battles', 'POST', { gym_id: gymId })
  const [result] = await Promise.all([resultPromise, finishEntranceShot()])
  if (!mounted) return
  if (result) {
    displayed.value = structuredClone(toRaw(game.battle ?? result))
    if (!reduced) {
      insideGym.value = true
      await finishEntranceShot()
      if (!mounted) return
      throwing.value = true
      await finishEntranceShot()
      if (!mounted) return
    }
    if (!reduced) transfer.value = { side: 'player', phase: 'ready' }
    arenaOpen.value = true
    await nextTick()
    window.scrollTo({ top: 0 })
    arenaHeading.value?.focus()
  }
  revealing.value = true
  if (!reduced) await new Promise((resolve) => window.setTimeout(resolve, 450))
  entering.value = false
  arrivalGym.value = undefined
  if (result && !reduced && mounted) await animateTransfer('player', 'opening')
  transfer.value = undefined
}

async function play(action: BattleAction) {
  if (!displayed.value || blocked.value) return
  playing.value = true
  currentEvent.value = undefined
  const result = await game.mutate<Battle>(`/battles/${displayed.value.id}/turns`, 'POST', {
    revision: displayed.value.revision,
    ...action,
  })
  if (result && mounted) {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    for (const [index, event] of result.events.entries()) {
      if (!mounted) break
      if (event.kind === 'switch' && event.side && !reduced) {
        currentEvent.value = undefined
        await animateTransfer(event.side, 'recall')
        if (!mounted) break
      }
      currentEvent.value = event
      if (event.side && displayed.value) {
        const member = displayed.value[event.side].find((p) => p.id === event.pokemon)
        if (member && event.condition) member.condition = event.condition
        if (member && event.hp !== undefined) member.hp = event.hp
        if (event.kind === 'switch') {
          displayed.value[`${event.side}_active`] = displayed.value[event.side].findIndex(
            (p) => p.id === event.pokemon,
          )
          if (!reduced) {
            await animateTransfer(event.side, 'send')
            transfer.value = undefined
          }
          continue
        }
      }
      if (!reduced && event.kind === 'attack' && event.move) {
        await moveEffect.value?.play(
          event.move,
          event.side === 'opponent',
          result.events[index + 1]?.kind !== 'miss',
        )
      } else if (!reduced) await new Promise((resolve) => window.setTimeout(resolve, 300))
    }
  }
  if (mounted) {
    displayed.value = game.battle ? structuredClone(toRaw(game.battle)) : null
    playing.value = false
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="arenaOpen && displayed"
      class="gym-world pokemon-palette"
      :data-type="gym?.type"
      aria-hidden="true"
    ></div>
    <div v-if="entering" class="battle-entry" :class="{ revealing }" role="status">
      <div v-if="arrivalGym" class="gym-door-shot">
        <div v-if="throwing" class="leader-pitch" :data-leader="arrivalGym.id">
          <img :src="`/studio/gyms/leader-${arrivalGym.id}.png`" alt="" width="64" height="64" />
          <i class="release-ring" aria-hidden="true"></i>
          <BattleSprite
            v-if="opponent"
            class="released-fighter"
            :id="opponent.id"
            :name="name(opponent)"
            :src="opponent.front"
          />
          <i ref="entranceActor" class="pitched-ball" aria-hidden="true"></i>
        </div>
        <div
          v-else
          :key="insideGym ? 'inside' : 'outside'"
          class="gym-door-map"
          :class="{ interior: insideGym }"
          :style="{ backgroundImage: `url(/studio/gyms/${arrivalGym.id}.png)` }"
        >
          <span v-if="!insideGym" class="gym-threshold"></span>
          <span ref="entranceActor" class="gym-visitor"><i></i></span>
        </div>
        <strong>{{ insideGym ? arrivalGym.leader : arrivalGym.names[locale] }}</strong>
        <p v-if="insideGym" class="leader-line">
          {{ t(`adventure.leaderLines.g${arrivalGym.id}`) }}
        </p>
      </div>
    </div>
  </Teleport>
  <section
    class="adventure pokemon-palette"
    :data-type="arenaOpen && displayed ? gym?.type : undefined"
    :class="{ 'is-battling': arenaOpen && displayed }"
  >
    <header
      v-if="game.trainer && accessPhase === 'idle' && tab === 'gyms' && (!arenaOpen || !displayed)"
      class="adventure-heading"
    >
      <h1>{{ t('adventure.gymsTitle') }}</h1>
    </header>

    <div v-if="game.error" class="adventure-error" role="alert">
      <p>{{ errorText }}</p>
      <button class="text-button" :disabled="blocked" @click="game.load()">
        {{ t('adventure.retry') }}
      </button>
    </div>
    <p v-if="game.loading" class="state-box" role="status">{{ t('adventure.loading') }}</p>

    <div
      v-else-if="!game.trainer || accessPhase !== 'idle'"
      class="trainer-access"
      :data-phase="accessPhase"
    >
      <div class="trainer-pass">
        <div ref="exterior" class="arrival-scene" aria-hidden="true">
          <img
            src="/studio/viridian-night.png"
            class="arrival-map"
            alt=""
            width="272"
            height="160"
          />
          <span class="arrival-door"></span>
          <span class="arrival-player"><i></i></span>
          <span class="night-motes"></span>
        </div>
        <p class="arrival-location"><span>Kanto</span>{{ t('adventure.viridianCity') }}</p>
        <div class="reception-dialogue">
          <strong>{{ t('adventure.reception') }}</strong>
          <p :key="mode">
            {{ accessPhase === 'crossing' ? t('adventure.enterCenter') : receptionText }}
          </p>
        </div>
        <ol class="pass-badges" aria-label="Kanto">
          <li
            v-for="g in game.gyms"
            :key="g.id"
            :title="g.leader"
            class="pokemon-palette"
            :data-type="g.type"
          >
            <img
              :src="`/studio/badges/${g.id}.png`"
              :alt="g.leader"
              width="44"
              height="44"
            /><span>{{ g.id.toString().padStart(2, '0') }}</span>
          </li>
        </ol>
      </div>
      <form :inert="accessPhase !== 'idle'" class="trainer-form" @submit.prevent="authenticate">
        <h1>{{ t('adventure.privateAccess') }}</h1>
        <div class="adventure-tabs">
          <button type="button" :aria-pressed="mode === 'login'" @click="setMode('login')">
            {{ t('adventure.login') }}
          </button>
          <button type="button" :aria-pressed="mode === 'register'" @click="setMode('register')">
            {{ t('adventure.register') }}
          </button>
        </div>
        <label for="trainer-name">{{ t('adventure.username') }}</label>
        <input
          id="trainer-name"
          v-model="username"
          name="username"
          autocomplete="username"
          required
          minlength="3"
          maxlength="24"
          pattern="[a-zA-Z0-9_]+"
          autocapitalize="none"
          :spellcheck="false"
          aria-describedby="trainer-name-help"
        />
        <small id="trainer-name-help">{{ t('adventure.usernameHelp') }}</small>
        <label for="trainer-password">{{ t('adventure.password') }}</label>
        <input
          id="trainer-password"
          v-model="password"
          name="password"
          type="password"
          :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
          required
          minlength="10"
          maxlength="128"
          aria-describedby="trainer-password-help"
        />
        <small id="trainer-password-help">{{ t('adventure.passwordHelp') }}</small>
        <template v-if="mode === 'register'">
          <p class="invitation-help">{{ t('adventure.accessText') }}</p>
          <label for="trainer-invitation">{{ t('adventure.invitation') }}</label>
          <input
            id="trainer-invitation"
            v-model="invitation"
            name="invitation"
            autocomplete="off"
            required
            minlength="20"
            maxlength="128"
            autocapitalize="none"
            :spellcheck="false"
          />
        </template>
        <button class="button primary" :disabled="game.busy">
          {{ t(`adventure.${mode}`) }}<ArrowRight :size="18" />
        </button>
      </form>
    </div>

    <template v-else>
      <template v-if="arenaOpen && displayed && player && opponent">
        <div class="battle-screen">
          <div
            class="battle-arena pokemon-palette"
            :class="motion"
            :data-transfer="transfer?.phase"
            :data-side="transfer?.side"
            :data-type="gym?.type"
            :aria-busy="blocked"
          >
            <GymBackdrop :type="gym?.type" />
            <MoveEffect ref="moveEffect" />
            <i v-if="transfer?.phase === 'opening'" class="throwing-player" aria-hidden="true"></i>
            <i
              v-if="transfer && transfer.phase !== 'ready'"
              :key="transfer.phase"
              ref="transferBall"
              class="party-ball"
              aria-hidden="true"
            ></i>
            <BattleGauge class="enemy-hud" :member="opponent" :roster="displayed.opponent">
              <h1 ref="arenaHeading" tabindex="-1">
                <TrainerPortrait
                  v-if="gym"
                  :gym-id="gym.id"
                  :leader="gym.leader"
                  aria-hidden="true"
                />
                <span
                  >{{ gym?.leader }} <small>{{ gym?.names[locale] }}</small></span
                >
              </h1>
            </BattleGauge>
            <BattleSprite
              class="battle-sprite enemy-sprite"
              :class="{ fainted: !opponent.hp }"
              :id="opponent.id"
              :src="opponent.front"
              :name="name(opponent)"
            />
            <BattleSprite
              class="battle-sprite player-sprite"
              :class="{ fainted: !player.hp }"
              :id="player.id"
              back
              :src="player.back"
              :name="name(player)"
              :fallback="player.front"
            />
            <BattleGauge class="player-hud" :member="player" :roster="displayed.player">
              <span>{{ t('adventure.you') }}</span>
            </BattleGauge>
          </div>
          <div class="battle-console">
            <header class="gym-intro">
              <div
                class="battle-log"
                role="log"
                aria-live="polite"
                aria-atomic="true"
                :aria-label="t('adventure.battleLog')"
              >
                <p v-if="transfer?.phase === 'opening'">
                  {{ t('adventure.sendFirst', { name: name(player) }) }}
                </p>
                <p v-else-if="transfer?.phase === 'recall'">
                  {{
                    t('adventure.recall', {
                      name: name(transfer.side === 'player' ? player : opponent),
                    })
                  }}
                </p>
                <p v-else-if="latest">{{ eventText(latest) }}</p>
                <p v-else-if="blocked">{{ t('adventure.processing') }}</p>
                <p v-else>{{ t('adventure.commandPrompt', { name: name(player) }) }}</p>
              </div>
              <button
                class="turn-history-button"
                :disabled="blocked"
                :aria-label="t('adventure.viewHistory', { turn: visibleTurn })"
                aria-haspopup="dialog"
                @click="historyDialog?.showModal()"
              >
                <strong>{{ t('adventure.turn', { turn: visibleTurn }) }}</strong>
                <span
                  ><History :size="16" aria-hidden="true" /><span class="history-label">{{
                    t('adventure.history')
                  }}</span></span
                >
              </button>
            </header>
            <BattleOrders
              v-if="displayed.status === 'active'"
              :blocked="blocked"
              :player="player"
              :roster="displayed.player"
              @play="play"
            />
            <div v-else class="battle-result" role="status">
              <img
                v-if="displayed.status === 'won'"
                :src="`/studio/badges/${displayed.gym_id}.png`"
                alt=""
                width="52"
                height="52"
              />
              <div>
                <h2>
                  {{
                    displayed.status === 'won' && displayed.reward
                      ? t('adventure.won')
                      : t(`adventure.results.${displayed.status}`)
                  }}
                </h2>
                <p v-if="displayed.status === 'won'">
                  {{
                    displayed.reward
                      ? t('adventure.reward', { amount: displayed.reward })
                      : t('adventure.noReward')
                  }}
                </p>
                <p v-if="displayed.level_ups?.length">
                  {{ t('adventure.levelUp') }}
                  {{ trainingSummary }}
                </p>
              </div>
              <button
                ref="battleReturn"
                class="battle-return"
                :disabled="blocked"
                @click="backToGyms"
              >
                {{ t('adventure.backToGyms') }}
              </button>
            </div>
          </div>
        </div>
      </template>

      <template v-else>
        <button v-if="game.active" class="button primary resume-battle" @click="arenaOpen = true">
          {{ t('adventure.resume') }}
        </button>
        <div class="trainer-navigation">
          <nav class="adventure-tabs" :aria-label="t('adventure.nav')">
            <button
              v-for="item in ['center', 'gyms'] as const"
              :key="item"
              :aria-pressed="tab === item"
              @click="visit(item)"
            >
              {{ t(`adventure.${item}Tab`) }}
            </button>
            <RouterLink to="/catalogo">{{ t('catalog') }}</RouterLink>
            <AdventureHelp :show-shortcut="tab === 'center'" />
          </nav>
          <div class="trainer-strip">
            <UserRound :size="16" aria-hidden="true" />
            <strong>{{ game.trainer.username }}</strong>
            <span
              ><Award :size="17" aria-hidden="true" />{{
                t('adventure.medals', { count: game.trainer.medals.length })
              }}</span
            >
          </div>
        </div>

        <section v-if="tab === 'center'" class="pokemon-center">
          <div class="center-station">
            <CenterReception
              ref="reception"
              :arriving="justEntered"
              :dirty="dirty"
              :disabled="game.active || blocked"
              @arrived="justEntered = false"
              @open-pc="pcDialog?.showModal()"
            />
            <div class="center-body">
              <header class="team-heading">
                <h2>
                  {{ t('adventure.teamTab') }} <small>{{ draft.length }} / 6</small>
                </h2>
                <div class="team-toolbar">
                  <EvolutionDesk
                    ref="evolutions"
                    :disabled="dirty || centerBusy"
                    :error-text="errorText"
                    @evolved="saved = false"
                  />
                  <button
                    class="button primary"
                    :disabled="centerBusy"
                    aria-haspopup="dialog"
                    @click="pcDialog?.showModal()"
                  >
                    <Monitor :size="18" />{{ t('adventure.collectionLink') }}
                  </button>
                </div>
              </header>

              <div
                ref="teamSlots"
                class="team-slots"
                @dragleave="
                  !teamSlots?.contains($event.relatedTarget as Node | null) && (dropTarget = null)
                "
              >
                <div
                  v-for="(member, i) in slots"
                  :key="i"
                  class="team-slot pokemon-palette"
                  :data-type="member?.types[0]"
                  :class="{
                    occupied: member,
                    dragging: draggedSlot === i,
                    'drop-target': draggedSlot !== null && dropTarget === i && draggedSlot !== i,
                  }"
                  role="group"
                  :draggable="Boolean(member) && !game.active && !blocked"
                  :tabindex="member ? 0 : undefined"
                  :aria-keyshortcuts="member ? 'Alt+ArrowLeft Alt+ArrowRight' : undefined"
                  :aria-label="
                    member
                      ? name(member) + ' · ' + t('adventure.slot', { number: i + 1 })
                      : undefined
                  "
                  @focusin="focusedSlot = i"
                  @dragstart="startDrag($event, i)"
                  @dragend="endDrag"
                  @dragover.prevent="dropTarget = Math.min(i, draft.length - 1)"
                  @drop.prevent="dropSlot(i)"
                  @keydown.alt.left.prevent="moveSlot(i, i - 1, true)"
                  @keydown.alt.right.prevent="moveSlot(i, i + 1, true)"
                >
                  <template v-if="member">
                    <div class="slot-artwork" aria-hidden="true">
                      <BattleSprite :id="member.id" :name="name(member)" :src="member.image_url" />
                    </div>
                    <span v-if="i === 0" class="slot-captain"
                      ><Crown :size="15" />{{ t('adventure.lead') }}</span
                    >
                    <button
                      v-else
                      class="slot-promote"
                      :aria-label="t('adventure.makeLead', { name: name(member) })"
                      :title="t('adventure.makeLead', { name: name(member) })"
                      :disabled="game.active || blocked"
                      @click="moveSlot(i, 0, true)"
                    >
                      <span
                        ><Crown :size="15" aria-hidden="true" />{{
                          String(i + 1).padStart(2, '0')
                        }}</span
                      >
                    </button>
                    <button
                      class="slot-remove"
                      aria-haspopup="dialog"
                      :disabled="centerBusy"
                      :title="t('adventure.removeFromTeam', { name: name(member) })"
                      :aria-label="t('adventure.removeFromTeam', { name: name(member) })"
                      @click="toggle(member.id)"
                    >
                      <X :size="17" />
                    </button>
                    <strong>{{ name(member) }}</strong>
                    <span class="slot-level">
                      <span aria-hidden="true">{{
                        t('adventure.levelShort', { level: member.level })
                      }}</span>
                      <span class="sr-only">{{
                        t('adventure.level', { level: member.level })
                      }}</span>
                    </span>
                    <span class="slot-types">
                      <span
                        v-for="type in member.types"
                        :key="type"
                        class="pokemon-palette"
                        :data-type="type"
                        >{{ t('types.' + type) }}</span
                      >
                    </span>
                    <div v-if="member.recovery" class="slot-recovery">
                      <span
                        >{{ member.recovery.hp }}/{{ member.recovery.max_hp }}
                        {{ t('adventure.hp') }}</span
                      >
                      <span>{{
                        t('adventure.pp', {
                          current: member.recovery.pp,
                          max: member.recovery.max_pp,
                        })
                      }}</span>
                      <span v-if="member.recovery.condition">{{
                        t('adventure.effects.' + member.recovery.condition)
                      }}</span>
                    </div>
                    <div class="slot-order-controls">
                      <button
                        :disabled="i === 0 || game.active || blocked"
                        :aria-label="t('adventure.moveEarlier', { name: name(member) })"
                        :title="t('adventure.moveEarlier', { name: name(member) })"
                        @click="moveSlot(i, i - 1, $event.detail === 0)"
                      >
                        <ChevronLeft :size="19" />
                      </button>
                      <button
                        v-if="member.evolutions.some((e) => e.ready)"
                        class="slot-evolve"
                        :disabled="dirty || centerBusy"
                        aria-haspopup="dialog"
                        :aria-label="t('adventure.viewOptions', { name: name(member) })"
                        @click="evolutions?.openDesk(member.id)"
                      >
                        <ChevronsUp :size="17" /><span>{{ t('adventure.evolveNow') }}</span
                        ><abbr :title="t('adventure.evolveNow')">{{
                          t('adventure.evolveShort')
                        }}</abbr>
                      </button>
                      <span v-else>{{ t('adventure.slot', { number: i + 1 }) }}</span>
                      <button
                        :disabled="i === draft.length - 1 || game.active || blocked"
                        :aria-label="t('adventure.moveLater', { name: name(member) })"
                        :title="t('adventure.moveLater', { name: name(member) })"
                        @click="moveSlot(i, i + 1, $event.detail === 0)"
                      >
                        <ChevronRight :size="19" />
                      </button>
                    </div>
                  </template>
                  <button
                    v-else
                    class="empty-slot-access"
                    :aria-label="
                      t('adventure.addSlot') +
                      ' · ' +
                      t('adventure.slot', { number: i + 1 }) +
                      ' · ' +
                      t('adventure.openPc')
                    "
                    :disabled="centerBusy"
                    aria-haspopup="dialog"
                    @click="pcDialog?.showModal()"
                  >
                    <small>{{ String(i + 1).padStart(2, '0') }}</small>
                    <Plus :size="30" aria-hidden="true" />
                    {{ t('adventure.addSlot') }}
                  </button>
                </div>
              </div>
              <div class="team-save" :class="{ dirty }">
                <span v-if="saved" role="status"
                  ><Check :size="16" />{{ t('adventure.teamSaved') }}</span
                >
                <template v-if="dirty">
                  <button
                    class="button secondary"
                    :disabled="game.active || blocked"
                    @click="discardOrder"
                  >
                    <Undo2 :size="17" />{{ t('adventure.discard') }}
                  </button>
                  <button
                    class="button primary"
                    :disabled="game.active || blocked"
                    @click="saveTeam"
                  >
                    <Check :size="17" />{{ t('adventure.saveTeam') }}
                  </button>
                </template>
              </div>
            </div>
            <aside class="badge-case">
              <header>
                <h2>{{ t('adventure.badges') }}</h2>
                <span>{{
                  nextGym
                    ? t('adventure.nextLeader', { leader: nextGym.leader })
                    : t('adventure.practiceAvailable')
                }}</span>
              </header>
              <ol>
                <li
                  v-for="g in game.gyms"
                  :key="g.id"
                  :class="{ earned: game.trainer.medals.includes(g.id) }"
                >
                  <img
                    :src="`/studio/badges/${g.id}.png`"
                    :alt="
                      t(
                        game.trainer.medals.includes(g.id)
                          ? 'adventure.badgeEarned'
                          : 'adventure.badgePending',
                        { leader: g.leader },
                      )
                    "
                    :title="g.leader"
                    width="38"
                    height="38"
                  />
                </li>
              </ol>
            </aside>
          </div>
        </section>

        <section v-if="tab === 'gyms'" class="adventure-panel">
          <BattleArchive v-if="game.trainer.battle_id" :key="game.trainer.username" />
          <p v-if="!game.trainer.team.length" class="team-note">{{ t('adventure.needsTeam') }}</p>
          <p v-else-if="dirty" class="team-note">{{ t('adventure.unsavedTeam') }}</p>
          <div class="kanto-guide">
            <div class="kanto-chart">
              <header>
                KANTO
                <span>{{ t('adventure.medals', { count: game.trainer.medals.length }) }}</span>
              </header>
              <div class="kanto-terrain">
                <img src="/studio/kanto-atlas.png" width="192" height="144" alt="" />
                <svg
                  v-if="selectedGym"
                  class="badge-trail"
                  viewBox="0 0 192 144"
                  aria-hidden="true"
                >
                  <polyline :points="badgeTrails[selectedGym.id]" />
                </svg>
                <button
                  v-for="g in game.gyms"
                  :key="g.id"
                  class="city-marker"
                  :title="`#${g.id} · ${g.names[locale]} · ${g.leader}`"
                  :style="{
                    left: (cityMarkers[g.id]![0] / 192) * 100 + '%',
                    top: (cityMarkers[g.id]![1] / 144) * 100 + '%',
                  }"
                  :aria-label="
                    canChallenge(g.id)
                      ? t('adventure.challenge', { name: g.leader })
                      : t('adventure.gymDetails', { name: g.leader })
                  "
                  :data-locked="g.id > game.trainer.medals.length + 1"
                  :data-selected="selectedGym?.id === g.id"
                  @focus="openedGym = g.id"
                  @mouseenter="openedGym = g.id"
                  @click="visitGym(g.id)"
                >
                  <span>{{ g.id }}</span>
                </button>
              </div>
              <div v-if="selectedGym" class="map-itinerary">
                <span>{{
                  selectedGym.id > 1
                    ? `${selectedGym.id - 1} · ${game.gyms[selectedGym.id - 2]?.names[locale]}`
                    : t('adventure.palletTown')
                }}</span>
                <span aria-hidden="true">→</span>
                <strong>{{ selectedGym.id }} · {{ selectedGym.names[locale] }}</strong>
              </div>
            </div>
            <section
              v-if="selectedGym"
              class="gym-dossier pokemon-palette"
              :data-type="selectedGym.type"
            >
              <div class="gym-leader-art">
                <TrainerPortrait :gym-id="selectedGym.id" :leader="selectedGym.leader" /><img
                  class="leader-insignia"
                  :src="`/studio/badges/${selectedGym.id}.png`"
                  alt=""
                  width="50"
                  height="50"
                />
              </div>
              <small
                >#{{ selectedGym.id }} · {{ selectedGym.names[locale] }} ·
                {{ t('types.' + selectedGym.type) }}</small
              >
              <h3>{{ selectedGym.leader }}</h3>
              <p>
                {{ t('adventure.level', { level: selectedGym.level }) }} ·
                {{ t('adventure.firstReward', { amount: selectedGym.reward }) }}
              </p>
              <span v-if="game.trainer.medals.includes(selectedGym.id)">{{
                t('adventure.earned')
              }}</span>
              <button
                class="button primary"
                :disabled="!canChallenge(selectedGym.id)"
                @click="challenge(selectedGym.id)"
              >
                <LockKeyhole v-if="selectedGym.id > game.trainer.medals.length + 1" :size="16" />{{
                  selectedGym.id > game.trainer.medals.length + 1
                    ? t('adventure.locked')
                    : t(
                        game.trainer.medals.includes(selectedGym.id)
                          ? 'adventure.practice'
                          : 'adventure.challenge',
                        { name: selectedGym.leader },
                      )
                }}
              </button>
            </section>
          </div>
        </section>
      </template>
    </template>
  </section>
  <dialog
    ref="historyDialog"
    class="turn-sheet"
    :data-type="gym?.type"
    aria-labelledby="history-title"
  >
    <div class="history-heading">
      <h2 id="history-title">{{ t('adventure.historyTitle') }}</h2>
      <button
        class="history-close"
        :aria-label="t('adventure.closeHistory')"
        @click="historyDialog?.close()"
      >
        <X :size="20" aria-hidden="true" />
      </button>
    </div>
    <p v-if="!history.length">{{ t('adventure.emptyHistory') }}</p>
    <p v-else-if="history[history.length - 1]!.turn > 1">{{ t('adventure.partialHistory') }}</p>
    <ol class="battle-history">
      <li v-for="turn in history" :key="turn.turn" class="history-turn">
        <h3>{{ t('adventure.turn', { turn: turn.turn }) }}</h3>
        <ol>
          <li v-for="(event, i) in turn.events" :key="i">
            <strong>{{ eventActor(event) }}</strong
            ><span>{{ eventText(event) }}</span>
          </li>
        </ol>
      </li>
    </ol>
  </dialog>
  <dialog
    ref="pcDialog"
    @close="onPcClose"
    class="sale-dialog pc-dialog"
    aria-labelledby="pc-title"
  >
    <template v-if="game.trainer">
      <div class="pc-screen">
        <header class="pc-screen-header">
          <h2 id="pc-title">{{ t('adventure.collectionTitle') }}</h2>
          <span>{{
            t('adventure.collectionCount', { count: game.trainer.collection.length })
          }}</span>
          <button
            class="history-close"
            :aria-label="t('adventure.closePc')"
            @click="pcDialog?.close()"
          >
            <X :size="20" aria-hidden="true" />
          </button>
        </header>
        <div class="pc-box-tabs" :aria-label="t('adventure.boxes')" role="group">
          <button v-for="i in boxCount" :key="i" :aria-pressed="box === i - 1" @click="box = i - 1">
            {{ t('adventure.box', { number: i }) }}
          </button>
        </div>
        <p v-if="!game.trainer.collection.length" class="team-note">
          {{ t('adventure.emptyCollection') }}
          <RouterLink to="/catalogo">{{ t('catalog') }}</RouterLink>
        </p>
        <div class="storage-workspace">
          <section class="storage-party" :aria-label="t('adventure.teamTab')">
            <h3>
              {{ t('adventure.teamTab') }} <span>{{ draft.length }}/6</span>
            </h3>
            <div class="storage-party-slots">
              <div
                v-for="(member, index) in slots"
                :key="index"
                class="storage-party-slot"
                @dragover.prevent
                @drop.prevent="dropInParty(index)"
              >
                <small>{{ index + 1 }}</small>
                <button
                  v-if="member"
                  :aria-label="t('adventure.removeFromTeam', { name: name(member) })"
                  aria-haspopup="dialog"
                  :title="t('adventure.removeFromTeam', { name: name(member) })"
                  :disabled="game.active || blocked"
                  draggable="true"
                  @dragstart="startPcDrag($event, member.id, true)"
                  @dragend="pcDrag = null"
                  @click="toggle(member.id)"
                >
                  <BattleSprite
                    :id="member.id"
                    :name="name(member)"
                    :src="member.image_url"
                    aria-hidden="true"
                  /><span class="pc-member-name">{{ name(member) }}</span>
                </button>
                <span v-else aria-hidden="true">—</span>
              </div>
            </div>
          </section>
          <div
            class="storage-box"
            :class="{ 'city-box': box % 2 }"
            @dragover.prevent
            @drop.prevent="dropInBox"
          >
            <h3>{{ t('adventure.box', { number: box + 1 }) }}</h3>
            <div class="collection-picker pc-box-grid">
              <div
                v-for="(member, i) in boxSlots"
                :key="member?.id ?? `empty-${i}`"
                :class="member ? 'collection-member' : 'pc-empty-slot'"
              >
                <template v-if="member">
                  <button
                    :aria-pressed="draft.includes(member.id)"
                    :data-box-member="member.id"
                    :aria-haspopup="draft.includes(member.id) ? 'dialog' : undefined"
                    :aria-description="
                      draft.includes(member.id) ? t('adventure.deposit') : undefined
                    "
                    :title="
                      t(
                        draft.includes(member.id) ? 'adventure.removeFromTeam' : 'adventure.select',
                        { name: name(member) },
                      )
                    "
                    draggable="true"
                    @dragstart="startPcDrag($event, member.id, false)"
                    @dragend="pcDrag = null"
                    :aria-label="t('adventure.select', { name: name(member) })"
                    :disabled="
                      game.active || blocked || (!draft.includes(member.id) && draft.length === 6)
                    "
                    @click="toggle(member.id)"
                  >
                    <BattleSprite
                      :id="member.id"
                      :name="name(member)"
                      :src="member.image_url"
                      aria-hidden="true"
                    />
                  </button>
                  <button
                    class="collection-sell"
                    aria-haspopup="dialog"
                    :title="t('adventure.sell', { name: name(member) })"
                    :aria-label="t('adventure.sell', { name: name(member) })"
                    :disabled="game.active || blocked"
                    @click="askSale(member)"
                  >
                    <Coins :size="14" aria-hidden="true" />
                  </button>
                </template>
                <span v-else aria-hidden="true">·</span>
              </div>
            </div>
          </div>
        </div>
        <footer class="pc-footer">
          <p v-if="game.error" role="alert">{{ errorText }}</p>
          <span class="pc-status" role="status" :class="{ saved }">
            <template v-if="saving">{{ t('adventure.teamSaving') }}</template>
            <template v-else-if="saved"
              ><Check :size="17" aria-hidden="true" />{{ t('adventure.teamSaved') }}</template
            >
            <template v-else-if="dirty">{{ t('adventure.teamChanged') }}</template>
            <template v-else-if="draft.length === 6">{{ t('adventure.teamFull') }}</template>
          </span>
          <button
            class="pc-save"
            :aria-disabled="!dirty || game.active || blocked || saving"
            @click="saveTeam"
          >
            <Save :size="17" aria-hidden="true" />
            {{ t('adventure.saveTeam') }}
          </button>
          <button @click="pcDialog?.close()">
            {{ t('adventure.backToTeam') }}
          </button>
        </footer>
      </div>
    </template>
  </dialog>
  <dialog
    ref="depositDialog"
    class="sale-dialog pc-confirm"
    aria-labelledby="deposit-title"
    aria-describedby="deposit-note"
    @cancel="pendingDeposit = null"
  >
    <template v-if="pendingDeposit">
      <h2 id="deposit-title">{{ t('adventure.depositTitle', { name: name(pendingDeposit) }) }}</h2>
      <p id="deposit-note">{{ t('adventure.depositNote') }}</p>
      <div class="pc-confirm-actions">
        <button autofocus @click="cancelDeposit">{{ t('adventure.cancelSale') }}</button>
        <button class="pc-save" :disabled="centerBusy" @click="confirmDeposit">
          {{ t('adventure.deposit') }}
        </button>
      </div>
    </template>
  </dialog>
  <dialog
    ref="saleDialog"
    class="sale-dialog pc-confirm"
    aria-labelledby="sale-title"
    aria-describedby="sale-note sale-policy"
    @cancel="blocked ? $event.preventDefault() : cancelSale()"
  >
    <template v-if="pendingSale">
      <h2 id="sale-title">{{ t('adventure.saleTitle') }}</h2>
      <p id="sale-note">
        {{
          t('adventure.saleHelp', { name: name(pendingSale), amount: pendingSale.sale_price ?? 0 })
        }}
      </p>
      <p id="sale-policy">{{ t('adventure.salePolicy') }}</p>
      <p v-if="game.error" role="alert">{{ errorText }}</p>
      <div class="pc-confirm-actions">
        <button autofocus :disabled="blocked" @click="cancelSale">
          {{ t('adventure.cancelSale') }}
        </button>
        <button class="pc-sell" :disabled="blocked" @click="confirmSale">
          {{ t('adventure.confirmSale') }}
        </button>
      </div>
    </template>
  </dialog>
</template>

<style src="./adventure.css"></style>
<style src="./team.css"></style>
<style src="./battle.css"></style>
