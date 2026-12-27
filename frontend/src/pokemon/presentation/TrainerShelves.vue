<script setup lang="ts">
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { ArrowUpRight } from 'lucide-vue-next'
import { number, pokemonName, typeName } from '@/shared/presentation/format'
import type { Pokemon } from '../domain/pokemon'
import CatalogArtwork from './CatalogArtwork.vue'
import CatalogOffer from './CatalogOffer.vue'

defineProps<{ items: Pokemon[]; selected: Pokemon }>()
const emit = defineEmits<{ select: [id: number] }>()
const { t } = useI18n()
const group = useId()
</script>

<template>
  <div class="trainer-shelves">
    <div class="cabinet">
      <div class="shelves" role="radiogroup" :aria-label="t('catalog')">
        <label
          v-for="p in items"
          :key="p.id"
          class="shelf-item"
          :class="{ chosen: p.id === selected.id }"
        >
          <input
            type="radio"
            :name="group"
            :value="p.id"
            :checked="p.id === selected.id"
            :aria-label="pokemonName(p)"
            :aria-describedby="group + '-' + p.id"
            @change="emit('select', p.id)"
          />
          <span class="display-space" aria-hidden="true">
            <span class="display-sprite"><CatalogArtwork :pokemon="p" sprite /></span>
            <span v-if="p.id === selected.id" class="pointer"></span>
          </span>
          <span class="price-tag">
            <b>{{ pokemonName(p) }}</b>
            <span :id="group + '-' + p.id">
              <span class="sr-only">{{ p.types.map(typeName).join(' / ') }}. </span>
              <CatalogOffer :pokemon="p" label-only />
            </span>
          </span>
        </label>
      </div>
      <slot name="pagination" />
    </div>

    <section class="shop-counter" :aria-label="t('selection')">
      <div class="shopkeeper" aria-hidden="true"></div>
      <div class="counter-dialogue">
        <div class="selection-name">
          <p>
            {{ number(selected.species_id ?? selected.id) }} ·
            {{ selected.types.map(typeName).join(' / ') }}
          </p>
          <h2>{{ pokemonName(selected) }}</h2>
        </div>
        <RouterLink :to="'/pokemon/' + selected.id">
          {{ t('studio.details') }}<ArrowUpRight :size="15" aria-hidden="true" />
        </RouterLink>
        <CatalogOffer :pokemon="selected" featured />
      </div>
    </section>
  </div>
</template>

<style scoped>
.trainer-shelves {
  --frame: #203852;
  --sign: #fffbef;
  --sign-text: #203852;
  --sign-accent: #a63b24;
  --shadow: #82abc3;
  --track: #4f88b5;
  --panel-tint: #dff4fd;
  --panel-edge: #cbe5f1;
  --ledge: #e9fcff;
  --rail: #78acd4;
  --glow: linear-gradient(#fffbd7, #fce58e88);
}
:root[data-theme='dark'] .trainer-shelves {
  --frame: #101f36;
  --sign: #1c3049;
  --sign-text: #f7fbff;
  --sign-accent: #ffd18f;
  --shadow: #14283e;
  --track: #255279;
  --panel-tint: #3d5975;
  --panel-edge: #334e6b;
  --ledge: #6083a2;
  --rail: #32608a;
  --glow: linear-gradient(#ffde90b5, #ffa32659);
}
.cabinet {
  overflow: clip;
  border: 3px solid var(--frame);
  border-radius: 8px;
  background: #345e86;
  color: white;
  box-shadow:
    0 5px var(--shadow),
    0 10px #345e8624;
}
.shelves {
  --columns: 6;
  --inset: 16px;
  --cell: clamp(79px, 9.5vw, 112px);
  --height: calc(var(--cell) + 11px);
  display: grid;
  grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
  padding-inline: var(--inset);
  isolation: isolate;
}
.shelf-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 6px 5px 8px;
  cursor: pointer;
  min-width: 0;
}
/* Each row has a single continuous ledge, including partially filled rows. */
.shelf-item:nth-child(6n + 1)::before {
  content: '';
}
.shelf-item::before {
  position: absolute;
  inset-block: 0;
  left: calc(-1 * var(--inset));
  width: calc(100% * var(--columns) + 2 * var(--inset));
  z-index: -1;
  pointer-events: none;
  border-bottom: 5px solid #295780;
  background:
    linear-gradient(
        var(--track) 0 3px,
        var(--panel-edge) 3px 8px,
        var(--ledge) 8px 26px,
        var(--track) 26px 29px,
        var(--rail) 29px
      )
      bottom / 100% calc(100% - var(--height) + 16px) no-repeat,
    linear-gradient(var(--track) 0 6px, var(--panel-edge) 6px 12px, transparent 12px),
    linear-gradient(
      to right,
      var(--panel-edge) 10px,
      var(--ledge) 10px 14px,
      transparent 14px calc(100% - 14px),
      var(--ledge) calc(100% - 14px) calc(100% - 10px),
      var(--panel-edge) calc(100% - 10px)
    ),
    repeating-linear-gradient(
      to right,
      var(--panel-tint) 0 45px,
      var(--panel-edge) 45px 48px,
      var(--ledge) 48px 50px
    );
}
.shelf-item input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  opacity: 0;
  z-index: 1;
  cursor: pointer;
}
.shelf-item:has(input:focus-visible) {
  outline: 3px solid var(--purple);
  outline-offset: -4px;
}
.display-space {
  position: relative;
  display: grid;
  place-items: end center;
  width: 100%;
  height: var(--height);
  isolation: isolate;
}
.display-space::after {
  content: '';
  position: absolute;
  bottom: 0;
  z-index: -1;
  width: 62%;
  height: 12%;
  background: #304b6860;
  clip-path: polygon(
    12% 0,
    88% 0,
    88% 16%,
    96% 16%,
    96% 30%,
    100% 30%,
    100% 70%,
    96% 70%,
    96% 84%,
    88% 84%,
    88% 100%,
    12% 100%,
    12% 84%,
    4% 84%,
    4% 70%,
    0 70%,
    0 30%,
    4% 30%,
    4% 16%,
    12% 16%
  );
}
.display-sprite {
  position: relative;
  width: var(--cell);
  aspect-ratio: 1;
  bottom: 2px;
  display: grid;
  place-items: center;
  pointer-events: none;
  color: var(--sign-text);
}
.display-sprite :deep(.fighter-pixels) {
  transform: scale(min(1.4, calc(0.9 / var(--sprite-scale))));
}
.chosen .display-sprite :deep(.fighter-pixels) {
  transform: scale(min(1.33, calc(0.83 / var(--sprite-scale))));
}
.chosen .display-space::before {
  content: '';
  position: absolute;
  inset: 4px -2px -5px;
  z-index: -2;
  background: var(--glow);
  clip-path: polygon(24% 0, 76% 0, 100% 100%, 0 100%);
}
.pointer {
  position: absolute;
  top: 6px;
  width: 25px;
  height: 17px;
  background: #64391b;
  clip-path: polygon(
    0 0,
    100% 0,
    100% 33%,
    83% 33%,
    83% 57%,
    66% 57%,
    66% 80%,
    55% 80%,
    55% 100%,
    45% 100%,
    45% 80%,
    34% 80%,
    34% 57%,
    17% 57%,
    17% 33%,
    0 33%
  );
}
.pointer::before {
  content: '';
  position: absolute;
  inset: 3px;
  background: #ffbc31;
  clip-path: inherit;
}
.price-tag {
  position: relative;
  display: grid;
  flex: 1;
  justify-items: center;
  align-content: center;
  width: min(144px, 96%);
  padding: 4px 3px 5px;
  gap: 4px;
  background: var(--sign);
  color: var(--sign-text);
  border: 2px solid #547da3;
  border-radius: 5px;
  box-shadow: 0 3px #29496755;
  margin-top: 3px;
  text-align: center;
  line-height: 1.08;
  overflow-wrap: anywhere;
}
.price-tag b {
  font-size: clamp(0.81rem, 1.35vw, 1rem);
  letter-spacing: -0.03em;
}
.price-tag :deep(.shelf-label) {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  font: 800 0.94rem/1.1 var(--font-mono);
}
.price-tag :deep(.shelf-label:not([data-state='offer'])) {
  font: 700 0.73rem/1.2 var(--font-body);
}
.chosen .price-tag {
  background: #ffdf75;
  color: #203852;
  border-color: #573a28;
  box-shadow: 0 3px #a95b25;
}
@media (hover: hover) {
  .shelf-item:not(.chosen):hover .price-tag b {
    text-decoration: underline;
    text-underline-offset: 2px;
  }
}

.shop-counter {
  margin-top: 22px;
  display: grid;
  grid-template-columns: clamp(110px, 13vw, 165px) minmax(0, 1fr);
  gap: 12px;
}
.shopkeeper,
.counter-dialogue {
  background: var(--sign);
  border: 3px solid var(--frame);
  border-radius: 8px;
  box-shadow: 0 4px var(--shadow);
}
.shopkeeper {
  background: url('/studio/viridian-mart.png') calc(50% + 146px) calc(50% + 60px) / 528px 432px
    no-repeat;
  image-rendering: pixelated;
}
.counter-dialogue {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto auto;
  grid-template-areas: 'name price details buy';
  min-height: 119px;
  align-items: center;
  padding: 20px clamp(16px, 2vw, 24px);
  gap: clamp(14px, 2vw, 26px);
  color: var(--sign-text);
  box-shadow:
    inset 0 0 0 3px #f4c278,
    0 4px var(--shadow);
}
.counter-dialogue::before {
  content: '';
  position: absolute;
  top: 50%;
  left: -10px;
  width: 16px;
  height: 16px;
  border: solid var(--frame);
  border-width: 0 0 3px 3px;
  background: var(--sign);
  transform: translateY(-50%) rotate(45deg);
}
.selection-name {
  grid-area: name;
  min-width: 0;
  overflow-wrap: anywhere;
}
.selection-name p {
  font: 800 0.75rem/1.2 var(--font-mono);
  color: var(--sign-accent);
  letter-spacing: 0.065em;
  margin-bottom: 6px;
  text-transform: uppercase;
}
.selection-name h2 {
  font: 900 clamp(1.8rem, 3vw, 2.5rem) / 0.98 var(--font-display);
  letter-spacing: -0.02em;
  text-transform: uppercase;
}
.counter-dialogue :deep(.catalog-purchase) {
  display: contents;
}
.counter-dialogue :deep(strong),
.counter-dialogue a,
.counter-dialogue :deep(button) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
}
.counter-dialogue :deep(strong) {
  grid-area: price;
  font-size: 1.18rem;
  gap: 9px;
  white-space: nowrap;
}
.counter-dialogue a {
  grid-area: details;
  justify-self: start;
  gap: 4px;
  font-size: 0.875rem;
  font-weight: 700;
}
.counter-dialogue a:hover {
  text-decoration: underline;
  color: inherit;
}
.counter-dialogue :deep(button) {
  grid-area: buy;
  width: auto;
  min-width: 0;
  font-size: 1.06rem;
  font-weight: 750;
  background: #b3322f;
  box-shadow:
    inset 0 3px #f07760,
    0 3px #642e29;
  border: 2px solid #792626;
  color: white;
  padding: 14px 22px;
  gap: 10px;
  border-radius: 6px;
}
.counter-dialogue :deep(button:hover:not(:disabled)) {
  background: #902323;
}
.counter-dialogue :deep(button:disabled) {
  background: #345e86;
  border-color: #244467;
  box-shadow:
    inset 0 3px #5f96b7,
    0 3px #203852;
  opacity: 1;
}
.counter-dialogue :deep(.purchase-unavailable) {
  grid-area: price;
  color: inherit;
  font-size: 0.85rem;
  max-width: 24ch;
}

/* Keep the selected offer and purchase action in view on short laptops. */
@media (min-width: 951px) and (max-height: 820px) {
  .shelves {
    --cell: clamp(78px, 50dvh - 282px, 112px);
  }
  .shop-counter {
    margin-top: 16px;
  }
  .counter-dialogue {
    padding-block: 12px;
    min-height: 96px;
  }
}
@media (max-width: 950px) {
  .shop-counter {
    grid-template-columns: 90px minmax(0, 1fr);
  }
  .shopkeeper {
    background-position: calc(50% + 120px) calc(50% + 44px);
    background-size: 440px 360px;
  }
  .counter-dialogue {
    grid-template-columns: auto minmax(0, 1fr) auto;
    grid-template-areas: 'name name price' 'details buy buy';
    gap: 9px 5px;
    padding: 14px;
  }
  .counter-dialogue :deep(strong) {
    justify-self: end;
    font-size: 1rem;
  }
  .counter-dialogue :deep(button) {
    justify-self: end;
    padding: 10px 16px;
    font-size: 0.9rem;
  }
  .counter-dialogue :deep(.purchase-unavailable) {
    grid-area: buy;
    text-align: right;
    justify-self: end;
  }
}
@media (max-width: 700px) {
  .shelves {
    --columns: 3;
    --inset: 4px;
    --cell: clamp(72px, 21vw, 100px);
    --height: calc(var(--cell) + 14px);
  }
  .shelf-item:nth-child(3n + 1)::before {
    content: '';
  }
  .shelf-item {
    padding: 6px 2px 6px;
  }
  .pointer {
    top: 4px;
    width: 19px;
    height: 13px;
  }
  .price-tag {
    padding: 4px 2px 3px;
    gap: 3px;
    margin-top: 2px;
    width: 100%;
  }
  .price-tag b,
  .price-tag :deep(.shelf-label) {
    font-size: 0.81rem;
  }
  .price-tag :deep(.shelf-label:not([data-state='offer'])) {
    font-size: 0.68rem;
    gap: 2px;
  }
  .price-tag :deep(.shop-token) {
    width: 12px;
    height: 12px;
  }
  .counter-dialogue :deep(strong .shop-token) {
    display: none;
  }
  .shop-counter {
    margin-top: 17px;
    gap: 10px;
    grid-template-columns: 72px minmax(0, 1fr);
  }
  .counter-dialogue {
    gap: 9px 3px;
    padding: 12px 10px;
  }
  .selection-name p {
    font-size: 0.625rem;
    margin-bottom: 4px;
  }
  .selection-name h2 {
    font-size: 1.44rem;
  }
  .counter-dialogue :deep(strong),
  .counter-dialogue a,
  .counter-dialogue :deep(button) {
    font-size: 0.75rem;
  }
  .counter-dialogue :deep(button) {
    padding: 8px;
    gap: 4px;
  }
  .counter-dialogue :deep(button svg),
  .counter-dialogue a svg {
    width: 15px;
  }
  .counter-dialogue :deep(.purchase-unavailable) {
    font-size: 0.75rem;
  }
}
@media (max-width: 360px) {
  .shop-counter {
    grid-template-columns: 60px minmax(0, 1fr);
  }
  .counter-dialogue :deep(button svg),
  .counter-dialogue a svg {
    display: none;
  }
}
</style>
