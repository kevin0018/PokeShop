<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { paintGym } from './gymScenery'

const props = defineProps<{ type?: string }>()
const canvas = ref<HTMLCanvasElement>()
let observer: ResizeObserver | undefined

function paint() {
  const scene = canvas.value
  if (!scene?.clientHeight) return
  // Adjust the field of view, keeping pixels square and matching the throw coordinates.
  scene.width = Math.max(1, Math.round((scene.clientWidth / scene.clientHeight) * scene.height))
  const context = scene.getContext('2d')
  if (context) paintGym(context, scene.width, props.type ?? 'roca')
}

watch(() => props.type, paint)
onMounted(() => {
  observer = new ResizeObserver(paint)
  observer.observe(canvas.value!)
  paint()
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <canvas ref="canvas" class="gym-backdrop" height="144" aria-hidden="true" />
</template>
