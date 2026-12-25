<script setup lang="ts">
import { computed } from 'vue'
import { DEFAULT_INPUTS, estimateDuration, formatDuration } from './engine'

// Temporary shell (Step 4 replaces this with the full UI).
const result = computed(() => estimateDuration(DEFAULT_INPUTS))
</script>

<template>
  <main class="min-h-screen bg-slate-950 p-6 text-slate-100">
    <h1 class="text-2xl font-bold">SSBU Runtime Estimator</h1>
    <p class="mt-2 text-slate-400">
      Default 32-player bracket: {{ formatDuration(result.totalMin) }} ({{ result.bottleneck }})
    </p>
  </main>
</template>
