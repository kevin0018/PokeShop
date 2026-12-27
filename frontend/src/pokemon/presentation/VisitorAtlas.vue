<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowUpRight, BookOpen, Feather, Flame, MapPin } from 'lucide-vue-next'
import type { Pokemon } from '../domain/pokemon'
import { decimal, number, pokemonName, typeName } from '@/shared/presentation/format'
import CatalogArtwork from './CatalogArtwork.vue'
import CatalogOffer from './CatalogOffer.vue'

const props = defineProps<{ items: Pokemon[]; total: number }>()
const { t, locale } = useI18n()
const featured = computed(() => props.items[props.items.length - 1]!)
const region = computed(
  () =>
    featured.value.region_names?.[locale.value] ||
    featured.value.region?.replace(/^./, (c) => c.toUpperCase()),
)
const facts = computed(() => {
  const p = featured.value
  const rows: [string, string][] = []
  if (region.value) rows.push([t('region'), region.value])
  if (p.generation) rows.push([t('generationLabel'), String(p.generation)])
  if (p.height_m != null) rows.push([t('height'), decimal(p.height_m) + ' m'])
  if (p.weight_kg != null) rows.push([t('weight'), decimal(p.weight_kg) + ' kg'])
  return rows
})
const stats = computed(() => {
  const rows: [string, number][] = []
  for (const key of ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed']) {
    const value = featured.value.stats?.[key]
    if (value != null) rows.push([t(key), value])
  }
  return rows
})
const singleLeaf = computed(
  () => props.items.length === 1 && !facts.value.length && !stats.value.length,
)
</script>

<template>
  <div class="visitor-atlas catalog-grid" :class="{ 'single-leaf': singleLeaf }">
    <section v-if="!singleLeaf" class="index-leaf">
      <div class="atlas-index">
        <span><BookOpen :size="18" aria-hidden="true" />{{ t('catalog') }}</span>
        <span role="status">{{ t('found', total) }}</span>
      </div>
      <article
        v-for="(pokemon, index) in items.slice(0, -1)"
        :key="pokemon.id"
        class="pokemon-card specimen pokemon-palette"
        :class="{ mirrored: index === 1, companion: items.length === 2 }"
        :data-type="pokemon.types[0]"
      >
        <div class="portrait" aria-hidden="true">
          <div class="artwork"><CatalogArtwork :pokemon="pokemon" /></div>
        </div>
        <div class="notes">
          <span class="entry-number">{{ number(pokemon.species_id ?? pokemon.id) }}</span>
          <h2>
            <RouterLink class="card-art" :to="'/pokemon/' + pokemon.id">{{
              pokemonName(pokemon)
            }}</RouterLink>
          </h2>
          <div class="species-types">
            <span
              v-for="type in pokemon.types"
              :key="type"
              class="pokemon-palette"
              :data-type="type"
            >
              <Flame v-if="type === 'fuego'" :size="17" aria-hidden="true" />
              <Feather v-else-if="type === 'volador'" :size="17" aria-hidden="true" />
              {{ typeName(type) }}
            </span>
          </div>
          <div class="purchase"><CatalogOffer :pokemon="pokemon" /></div>
        </div>
      </article>
      <div v-if="items.length === 1" class="observations">
        <h2>{{ pokemonName(featured) }}</h2>
        <dl v-if="facts.length">
          <div v-for="[label, value] in facts" :key="label">
            <dt>{{ label }}</dt>
            <dd>{{ value }}</dd>
          </div>
        </dl>
        <h3 v-if="stats.length">{{ t('baseStats') }}</h3>
        <dl v-if="stats.length">
          <div v-for="[label, value] in stats" :key="label">
            <dt>{{ label }}</dt>
            <dd>{{ value }}</dd>
          </div>
        </dl>
      </div>
    </section>
    <span v-else class="sr-only" role="status">{{ t('found', total) }}</span>
    <article
      :key="featured.id"
      class="pokemon-card plate pokemon-palette"
      :data-type="featured.types[0]"
    >
      <div class="landscape">
        <svg
          class="mountains"
          viewBox="0 0 760 422"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <circle cx="414" cy="170" r="141" fill="#ffefb9" />
          <path
            fill="#fff1bc"
            opacity=".82"
            d="M-20 98H111L159 90L243 89L286 95L208 99L327 101L358 103L241 107H32Z M540 47L588 42L634 42L663 33L686 33L724 46L790 50H576L490 53Z M397 146L580 142L633 134L668 133L692 122L734 132L774 131V149Z M0 164L44 160L87 148L121 147L148 158L272 160L323 165Z"
          />
          <path
            fill="var(--ridge)"
            d="M0 201L48 168L87 190L143 152L197 187L268 144L283 157L348 202L399 177L481 204L529 187L561 192L618 140L653 161L690 152L761 177V444H0Z"
          />
          <path
            fill="var(--peaks)"
            d="M0 153L68 108L108 103L166 159L217 179L237 211L377 258L508 206L581 148L614 156L710 75L777 27V422H0Z"
          />
          <path
            fill="var(--sunlight)"
            d="M48 143L68 108L108 103L166 159L108 121L96 123L91 115L67 138L73 118Z M687 112L717 75L772 32L724 103L729 82Z M108 121L151 164L193 194L182 189L145 174L121 150L91 144Z"
          />
          <path
            fill="var(--slope)"
            d="M0 196L36 182L87 176L128 195L150 207L180 221L233 249L307 269L417 250L484 266L570 245L634 228L663 198L720 163L759 168V422H0Z"
          />
          <path
            fill="var(--foothills)"
            d="M0 222L57 198L61 223L73 226L90 246L145 249L195 294L359 318L553 295L615 267L655 269L661 244L692 232L719 213L762 208V425H0Z"
          />
          <path
            fill="#4a3841"
            d="M0 276L90 293L167 336L374 350L570 338L653 311L711 306L761 266V422H0Z"
          />
          <g fill="#39333e">
            <path
              v-for="i in 8"
              :key="i"
              :transform="'translate(' + (i - 1) * 100 + ' ' + (361 - (i - 4.5) ** 2 * 6) + ')'"
              d="M-6 10L0 -16L5 -6L11 -31L20 0L28 -26L32 -15L36 -37L45 -3L50 -21L56 1L66 -35L75 -4L78 -18L84 -9L92 -45L104 2V170H-6Z"
            />
          </g>
          <path
            fill="var(--sheet)"
            d="M0 392L12 399L41 397L49 401L73 399L109 402L140 401L168 395L189 398L209 398L254 388L276 390L342 392L415 387L457 379L471 384L529 384L625 371L655 371L673 363L726 359L760 348V450H0Z"
          />
        </svg>
        <span class="region"
          ><MapPin :size="15" aria-hidden="true" /><span :title="region">{{
            region || t('catalog')
          }}</span></span
        >
        <div class="artwork" aria-hidden="true">
          <CatalogArtwork :pokemon="featured" featured />
        </div>
      </div>
      <div class="caption">
        <div class="metadata">
          <span class="entry-number">{{ number(featured.species_id ?? featured.id) }}</span>
          <div class="species-types">
            <span
              v-for="type in featured.types"
              :key="type"
              class="pokemon-palette"
              :data-type="type"
            >
              <Flame v-if="type === 'fuego'" :size="17" aria-hidden="true" />
              <Feather v-else-if="type === 'volador'" :size="17" aria-hidden="true" />
              {{ typeName(type) }}
            </span>
          </div>
        </div>
        <h2>
          <RouterLink class="card-art" :to="'/pokemon/' + featured.id">
            {{ pokemonName(featured) }}
            <span aria-hidden="true">{{ t('studio.details') }} <ArrowUpRight :size="17" /></span>
          </RouterLink>
        </h2>
        <div class="purchase"><CatalogOffer :pokemon="featured" featured /></div>
      </div>
    </article>
    <div v-if="!singleLeaf" class="binding" aria-hidden="true">
      <i v-for="n in 11" :key="n"></i>
    </div>
  </div>
</template>

<style scoped>
.visitor-atlas {
  --sheet: #f8f2de;
  --forest: #153937;
  --rust: #ad3620;
  --serif: 'Liberation Serif', Georgia, serif;
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  min-height: clamp(530px, calc(100dvh - 261px), 660px);
  color: #1d302d;
  border-radius: 14px;
  background: var(--sheet);
  box-shadow:
    0 12px 5px #0f19192f,
    0 17px 30px #04161466;
}
.visitor-atlas::after,
.visitor-atlas::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 4px -3px -6px;
  border-radius: 14px;
  background: #dece9e;
  border-bottom: 1px solid #695642;
  box-shadow:
    0 2px 0 #fefae8,
    0 3px 0 #aa9670,
    0 5px 0 #eee1bc;
}
.visitor-atlas::before {
  inset: 4px -8px -15px;
  background: #70452f;
  box-shadow: 0 3px 0 #442a20;
}
.single-leaf {
  grid-template-columns: minmax(0, 1fr);
  max-width: 620px;
  margin-inline: auto;
}
.visitor-atlas .pokemon-card {
  position: relative;
  border: 0;
  border-radius: 0;
  overflow: visible;
  background: transparent;
  box-shadow: none;
}
.index-leaf,
.visitor-atlas .plate {
  position: relative;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: var(--sheet);
  border-radius: 1px 11px 10px 5px;
  overflow: clip;
}
.index-leaf {
  padding: 22px 40px 20px 34px;
  border-radius: 11px 1px 5px 10px;
  background: radial-gradient(ellipse at 20% 27%, #fffdf1, var(--sheet));
}
.single-leaf .plate {
  border-radius: 11px;
}
.index-leaf::after,
.visitor-atlas:not(.single-leaf) .plate::after {
  content: '';
  position: absolute;
  pointer-events: none;
  inset: 0;
  background: linear-gradient(to left, #30240c36, transparent 5%);
}
.visitor-atlas:not(.single-leaf) .plate::after {
  background: linear-gradient(to right, #372c1e48, transparent 6%);
}
.binding {
  position: absolute;
  inset: 1.8% auto 1.8% 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  justify-content: space-around;
  pointer-events: none;
}
.binding i {
  position: relative;
  width: 44px;
  height: 7px;
  border-radius: 9px;
  box-shadow: 0 3px 3px #20140373;
  background: linear-gradient(#625a49, #f9f1d8 22%, #dac7a6 42%, #655e4c 83%, #473e30);
}
.binding i::before,
.binding i::after {
  content: '';
  position: absolute;
  background: #43392c;
  border-radius: 100%;
  width: 13px;
  height: 14px;
  box-shadow: 0 2px 1px #fffada85;
  z-index: -1;
  top: -3px;
  left: -3px;
}
.binding i::after {
  left: auto;
  right: -3px;
}

.atlas-index,
.atlas-index span:first-child,
.purchase,
.metadata,
.species-types,
.species-types span,
.region,
.plate .card-art,
.plate .card-art span {
  display: flex;
  align-items: center;
  gap: 8px;
}
.atlas-index {
  gap: 14px;
  min-height: 35px;
  font-size: 13px;
  font-weight: 600;
  color: #586758;
}
.atlas-index::before {
  content: '';
  height: 1px;
  flex: auto;
  background: #b8b59e;
}
.atlas-index span:first-child,
.entry-number,
.region {
  font: 700 13px/1.3 var(--font-mono);
  text-transform: uppercase;
  letter-spacing: 1px;
}
.atlas-index span:first-child {
  order: -1;
  color: #38544b;
}
.entry-number {
  color: #9e4228;
}
.specimen {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: center;
  flex: 1;
  padding-block: 14px;
}
.visitor-atlas .mirrored {
  background: repeating-linear-gradient(90deg, #abac96 0 4px, transparent 4px 8px) left top/100% 1px
    no-repeat;
}
.mirrored .portrait {
  order: 1;
}
.portrait {
  position: relative;
  isolation: isolate;
  align-self: stretch;
  display: grid;
  place-items: center;
  min-height: 170px;
}
.portrait::before,
.portrait::after {
  content: '';
  position: absolute;
  border-radius: 50%;
}
.portrait::before {
  width: min(73%, 180px);
  aspect-ratio: 1;
  background:
    repeating-linear-gradient(-40deg, #c3763522 0 1px, transparent 1px 6px),
    color-mix(in srgb, var(--pokemon-tint) 21%, transparent);
  outline: 1px solid #c38d5052;
  outline-offset: 7px;
}
.portrait::after {
  height: 6%;
  width: 61%;
  background: #c59f6b44;
  bottom: 5%;
  z-index: -1;
}
.artwork {
  position: absolute;
  inset: 1% 3%;
  container-type: size;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center;
  filter: drop-shadow(0 5px 2px #5535181c);
}
.artwork :deep(.fighter-figure) {
  width: min(100cqw, 100cqh);
  height: min(100cqw, 100cqh);
  translate: 0 calc(-50% * (1 - var(--sprite-scale)));
}
.mirrored .artwork {
  inset: 6%;
}
.notes {
  padding: 4px 0 0 10%;
}
.mirrored .notes {
  padding: 4px 6% 0 2%;
}
.companion {
  grid-template-columns: 1fr;
  grid-template-rows: minmax(210px, 1fr) auto;
}
.companion .notes {
  padding: 12px 0 0;
}
.companion .portrait::before {
  width: min(65%, 255px);
}
.companion .purchase {
  justify-content: space-between;
}
.visitor-atlas h2 {
  font: 700 clamp(1.7rem, 2.7vw, 2.45rem) / 1.07 var(--serif);
  letter-spacing: -0.04em;
  margin: 4px 0 10px;
  overflow-wrap: anywhere;
}
.visitor-atlas .card-art {
  position: static;
  display: block;
  height: auto;
  background: none;
}
.card-art::after {
  content: '';
  position: absolute;
  inset: 0;
}
.visitor-atlas .card-art:focus-visible {
  outline-color: #65349a;
  border-radius: 4px;
}
.visitor-atlas .card-art:hover {
  color: var(--rust);
}
.species-types {
  gap: 3px 12px;
  flex-wrap: wrap;
}
.species-types span {
  gap: 5px;
  font-size: 14px;
  font-weight: 650;
}
.species-types span:not(:has(svg))::before {
  content: '';
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--pokemon-tint);
  border: 1px solid #152e3026;
}
.species-types [data-type='fuego'] {
  color: #a6361f;
  fill: #df693a;
}
.species-types [data-type='fuego'] svg {
  fill: inherit;
}
.species-types [data-type='volador'] {
  color: #435f84;
}
.purchase {
  gap: 8px 19px;
  margin-top: 17px;
  flex-wrap: wrap;
}
.purchase :deep(strong) {
  font: 900 1.75rem/1 var(--font-display);
  overflow-wrap: anywhere;
}
.purchase :deep(.add-button) {
  position: relative;
  z-index: 1;
  width: auto;
  min-width: 44px;
  min-height: 44px;
  padding-inline: 10px;
  font-weight: 700;
  border: 0;
  color: white;
  background: var(--forest);
  border-radius: 24px;
}
.purchase :deep(.add-button:focus-visible) {
  outline-color: #65349a;
}
.purchase :deep(.add-button:disabled) {
  opacity: 1;
  background: #625f53;
}
.purchase :deep(.add-button:enabled:hover) {
  background: #285e55;
}
.specimen .purchase :deep(.add-button:has(svg) .add-label) {
  display: none;
}
.observations {
  margin: auto 0;
  padding: 16px 0;
}
.observations h3 {
  margin-top: 24px;
}
.observations dl div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 0;
  border-bottom: 1px dashed #bcb89f;
}
.observations dd {
  font-weight: 700;
  overflow-wrap: anywhere;
}

/* Keep the same illustrated mountain panorama and tint the ridges to match the type. */
.landscape {
  --ridge: var(--pokemon-tint);
  --sunlight: color-mix(in srgb, var(--ridge), #ffeebb);
  --peaks: color-mix(in srgb, var(--ridge) 78%, #243640);
  --slope: color-mix(in srgb, var(--ridge) 58%, #253140);
  --foothills: color-mix(in srgb, var(--ridge) 35%, #342234);
  position: relative;
  isolation: isolate;
  flex: 1;
  min-height: 294px;
  background: linear-gradient(var(--ridge), var(--sunlight) 55%, #fae2ad);
}
.plate[data-type='fuego'] .landscape {
  --ridge: #f3a35b;
  --sunlight: #ffce7e;
  --peaks: #d8774b;
  --slope: #ad5144;
  --foothills: #7f4143;
}
.mountains,
.landscape::before {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: -2;
}
.landscape::before {
  content: '';
  background: radial-gradient(#69361117 1px, transparent 1px) 0 0/4px 4px;
  z-index: -1;
}
.landscape::after {
  content: '';
  position: absolute;
  top: -2px;
  right: 6%;
  background: #ae3926;
  width: 35px;
  height: 58px;
  clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 74%, 0 100%);
}
.region {
  position: absolute;
  left: 6%;
  top: 6%;
  z-index: 1;
  max-width: 42%;
  color: #663622;
  background: #fff0bd;
  border: 1px solid #74331f6f;
  padding: 5px 9px;
  border-radius: 4px;
  transform: rotate(-4deg);
  font-size: 12px;
  gap: 4px;
}
.region span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.region svg {
  flex: none;
}
.landscape .artwork {
  inset: 2% 4% 1%;
  filter: drop-shadow(0 10px 6px #492c242f);
}
.plate[data-type='fuego'] .artwork {
  inset: -1% 3% -7% 4%;
}
.caption {
  padding: 10px 34px 26px 40px;
}
.metadata,
.plate .card-art,
.plate .purchase {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
}
.plate h2 {
  margin: 6px 0 14px;
  font-size: clamp(3rem, 4.7vw, 4rem);
}
.plate .card-art span {
  min-height: 36px;
  font: 650 15px/1 var(--font-body);
  letter-spacing: normal;
  gap: 3px;
  text-decoration: underline;
  text-underline-offset: 4px;
  margin-left: auto;
  align-self: flex-end;
}
.plate .purchase {
  padding-top: 15px;
  border-top: 1px solid #bcb89f;
  margin: 0;
}
.plate .purchase :deep(strong) {
  font-size: 2.4rem;
}
.plate .purchase :deep(.add-button) {
  padding-inline: 22px;
  min-height: 50px;
  border-radius: 7px;
  font-size: 1rem;
  gap: 9px;
}
.plate .purchase :deep(.add-button:enabled) {
  background: var(--rust);
}
.plate .purchase :deep(.add-button:enabled:hover) {
  background: #832717;
}
@media (max-width: 1130px) {
  .index-leaf {
    padding-inline: 20px 36px;
  }
  .caption {
    padding-inline: 36px 20px;
  }
  .notes {
    padding-left: 12px;
  }
  .plate .purchase {
    gap: 8px;
  }
}
@media (max-width: 915px) {
  .visitor-atlas {
    max-width: 620px;
    margin-inline: auto;
    min-height: 0;
    grid-template-columns: minmax(0, 1fr);
    reading-flow: grid-rows;
    box-shadow:
      0 0 0 4px #65412e,
      0 6px 0 #d9c99c,
      0 9px 0 #6b4a2d;
  }
  .visitor-atlas::before,
  .visitor-atlas::after,
  .binding,
  .index-leaf::after,
  .visitor-atlas .plate::after {
    display: none;
  }
  .visitor-atlas .plate {
    grid-row: 1;
    border-radius: 10px 10px 0 0;
  }
  .single-leaf .plate {
    border-radius: 10px;
  }
  .landscape {
    height: 315px;
    flex: none;
  }
  .caption {
    padding-inline: 25px;
  }
  .landscape::after {
    width: 26px;
    height: 44px;
  }
  .index-leaf {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 13px;
    padding: 13px 16px 17px;
    border-radius: 0 0 10px 10px;
    border-top: 1px dashed #bbac8f;
  }
  .atlas-index,
  .observations,
  .companion {
    grid-column: 1/-1;
  }
  .specimen:not(.companion) {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    padding: 0;
  }
  .companion {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: auto;
    padding: 0;
  }
  .portrait {
    min-height: 120px;
    order: 0;
  }
  .mirrored .portrait {
    order: 0;
  }
  .visitor-atlas .mirrored {
    background: none;
  }
  .portrait::before,
  .companion .portrait::before {
    width: min(63%, 82px);
    outline-offset: 3px;
  }
  .notes,
  .mirrored .notes {
    padding: 0 4px;
    display: flex;
    flex-direction: column;
    flex: 1;
  }
  .specimen .entry-number,
  .specimen .species-types {
    display: none;
  }
  .specimen h2 {
    font-size: 1.5rem;
    margin: 0 0 4px;
  }
  .specimen .purchase {
    justify-content: space-between;
    gap: 4px;
    margin-top: auto;
  }
  .specimen .purchase :deep(strong) {
    font-size: 1.45rem;
  }
}
@media (max-width: 670px) {
  .landscape {
    min-height: 0;
    height: clamp(190px, 59vw, 300px);
  }
  .caption {
    padding: 9px 16px 17px;
  }
  .entry-number,
  .species-types span,
  .atlas-index span:first-child,
  .atlas-index {
    font-size: 12px;
  }
  .atlas-index {
    gap: 9px;
  }
  .species-types {
    gap: 4px 10px;
  }
  .species-types span {
    gap: 3px;
  }
  .plate h2 {
    margin: 4px 0 10px;
    font-size: clamp(2rem, 11vw, 3rem);
  }
  .plate .card-art span {
    font-size: 13px;
    min-height: 27px;
  }
  .plate .purchase {
    padding-top: 11px;
  }
  .plate .purchase :deep(strong) {
    font-size: 1.875rem;
  }
  .plate .purchase :deep(.add-button) {
    font-size: 14px;
    min-height: 44px;
    padding-inline: 12px;
    gap: 7px;
  }
  .specimen h2 {
    font-size: clamp(1.15rem, 6.1vw, 1.5rem);
  }
  .portrait {
    min-height: 110px;
  }
}
</style>
