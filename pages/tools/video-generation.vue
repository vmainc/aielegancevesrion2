<template>
  <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
    <header class="mb-10">
      <h1 class="font-display text-3xl sm:text-4xl text-ivory tracking-wide tracking-tight">
        Video generation
      </h1>
      <p class="mt-2 text-gray-600 text-sm sm:text-base max-w-2xl">
        Set up model and format, then write the shot — prompt options adapt to what your model supports.
      </p>
      <p
        v-if="loadingPanelPrefill"
        class="mt-4 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-gray-800 animate-pulse"
      >
        Loading storyboard panel — prompt and starting frame…
      </p>
      <p
        v-else-if="prefillBanner"
        class="mt-4 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-gray-800"
      >
        {{ prefillBanner }}
      </p>
    </header>

    <div v-if="pending || loadingPanelPrefill" class="text-sm text-gray-600 mb-6 animate-pulse">
      {{ loadingPanelPrefill ? 'Loading panel from project…' : 'Loading models…' }}
    </div>

    <div
      v-else-if="error"
      class="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mb-8"
    >
      {{ error }}
    </div>

    <template v-else>
      <p
        v-if="data?.notice && uiPhase === 'form'"
        class="mb-6 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700"
      >
        {{ data.notice }}
      </p>

      <div
        class="mb-6 flex flex-wrap items-center gap-2"
        role="status"
      >
        <span
          class="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold tracking-wide bg-gray-200 text-gray-900"
        >{{ resolution }}</span>
        <p class="text-sm text-gray-600">
          {{ qualityStatusLine }}
        </p>
      </div>

      <!-- Generating: hide all options -->
      <div
        v-if="uiPhase === 'generating'"
        class="rounded-xl border border-primary/25 bg-primary/5 px-6 py-14 mb-10"
      >
        <FilmReelLoader
          size="lg"
          :label="`Generating ${resolution} video`"
          :sub-label="generatingSubLabel"
        />
        <p class="mt-6 text-center text-sm text-gray-600 max-w-md mx-auto">
          Models are rendering in parallel. This can take a few minutes — please keep this tab open.
        </p>
      </div>

      <!-- Complete: preview + keep or discard -->
      <div
        v-else-if="uiPhase === 'complete'"
        class="space-y-8 mb-10"
      >
        <section class="rounded-xl border border-gray-200 bg-studio-slate p-5 sm:p-6 space-y-5">
          <div>
            <h2 class="text-lg font-semibold text-gray-900">
              {{ successfulResults.length === 1 ? `Your ${resolution} clip is ready` : `Pick a ${resolution} clip to keep` }}
            </h2>
            <p class="text-sm text-gray-600 mt-1">
              <template v-if="isEditingExistingClip">
                Keep both saves the new clip beside the original. Replace removes the original and keeps this one. Download saves a file without changing the library.
              </template>
              <template v-else-if="panelPrefill?.sceneId && panelPrefill?.shotId">
                Keep saves this clip to your project. Discard removes it so you can adjust settings and try again.
              </template>
              <template v-else>
                Keep saves to your project library. Discard removes generated clips from this run.
              </template>
            </p>
          </div>

          <p v-if="!successfulResults.length" class="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            All models failed. Adjust your prompt or try a different model.
          </p>

          <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <label
              v-for="r in successfulResults"
              :key="r.modelId"
              class="rounded-xl overflow-hidden border cursor-pointer transition-colors"
              :class="selectedKeepModelId === r.modelId
                ? 'border-primary ring-2 ring-primary/30'
                : 'border-gray-200 hover:border-primary/40'"
            >
              <div class="px-3 py-2 border-b border-gray-200 bg-gray-50 flex items-center gap-2">
                <input
                  v-if="successfulResults.length > 1"
                  v-model="selectedKeepModelId"
                  type="radio"
                  :value="r.modelId"
                  class="text-primary focus:ring-primary"
                >
                <span class="text-sm font-semibold text-gray-900">{{ r.modelName }}</span>
                <span class="ml-auto text-[10px] font-semibold uppercase tracking-wide text-gray-500">{{ resolution }}</span>
              </div>
              <div class="aspect-video bg-black">
                <video
                  v-if="r.playbackUrl"
                  :src="playbackSrc(r.playbackUrl)"
                  class="w-full h-full object-contain"
                  controls
                  playsinline
                  preload="metadata"
                />
              </div>
            </label>
          </div>

          <div
            v-for="r in failedResults"
            :key="`err-${r.modelId}`"
            class="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
          >
            <span class="font-semibold">{{ r.modelName }}:</span> {{ r.error }}
          </div>

          <button
            v-if="successfulResults.length"
            type="button"
            class="w-full flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-primary hover:bg-primary/90 text-gray-950 font-bold text-base sm:text-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            :disabled="!selectedPlaybackUrl || downloadingClip || keepingClip || replacingClip || discardingRun"
            @click="downloadSelectedClip"
          >
            <svg class="w-6 h-6 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V4" />
            </svg>
            {{ downloadingClip ? 'Downloading…' : 'Download to your device' }}
          </button>

          <div class="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              class="px-5 py-2.5 bg-primary hover:bg-primary/90 text-gray-950 font-semibold rounded-lg text-sm transition-colors disabled:opacity-50"
              :disabled="!successfulResults.length || keepingClip || replacingClip || discardingRun"
              @click="keepClipAndContinue"
            >
              {{ keepingClip ? 'Saving…' : keepButtonLabel }}
            </button>
            <button
              v-if="isEditingExistingClip"
              type="button"
              class="px-5 py-2.5 border border-primary/40 bg-primary/10 hover:bg-primary/15 text-gray-900 font-semibold rounded-lg text-sm transition-colors disabled:opacity-50"
              :disabled="!successfulResults.length || keepingClip || replacingClip || discardingRun"
              @click="replaceOriginalClip"
            >
              {{ replacingClip ? 'Replacing…' : 'Replace original' }}
            </button>
            <button
              type="button"
              class="px-5 py-2.5 border border-gray-300 bg-studio-slate hover:bg-gray-50 text-gray-800 font-medium rounded-lg text-sm transition-colors disabled:opacity-50"
              :disabled="keepingClip || replacingClip || discardingRun"
              @click="discardRunAndRetry"
            >
              {{ discardingRun ? 'Removing…' : 'Discard & try again' }}
            </button>
          </div>
        </section>
      </div>

      <form v-else class="space-y-8 mb-10" @submit.prevent="onFormSubmit">
        <nav
          class="flex items-center gap-2 sm:gap-3"
          aria-label="Video generation steps"
        >
          <button
            type="button"
            class="inline-flex items-center gap-2 min-w-0 rounded-lg px-2.5 py-1.5 text-sm transition-colors"
            :class="formStep === 'setup'
              ? 'bg-primary/15 text-gray-900 font-semibold'
              : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'"
            :aria-current="formStep === 'setup' ? 'step' : undefined"
            @click="goToSetupStep"
          >
            <span
              class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold"
              :class="formStep === 'setup'
                ? 'bg-primary text-gray-950'
                : 'bg-gray-200 text-gray-700'"
            >1</span>
            <span class="truncate">Setup</span>
          </button>
          <span class="text-gray-300" aria-hidden="true">→</span>
          <button
            type="button"
            class="inline-flex items-center gap-2 min-w-0 rounded-lg px-2.5 py-1.5 text-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
            :class="formStep === 'prompt'
              ? 'bg-primary/15 text-gray-900 font-semibold'
              : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'"
            :aria-current="formStep === 'prompt' ? 'step' : undefined"
            :disabled="!canContinueToPrompt"
            @click="goToPromptStep"
          >
            <span
              class="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold"
              :class="formStep === 'prompt'
                ? 'bg-primary text-gray-950'
                : 'bg-gray-200 text-gray-700'"
            >2</span>
            <span class="truncate">Prompt</span>
          </button>
        </nav>

        <!-- Step 1: Model, format & project -->
        <section
          v-if="formStep === 'setup'"
          class="rounded-xl border border-gray-200 bg-studio-slate p-5 sm:p-6 space-y-5"
        >
          <div>
            <h2 class="text-sm font-semibold text-gray-900 uppercase tracking-wide">
              Model, format & project
            </h2>
            <p class="text-xs text-gray-500 mt-1">
              Pick model and clip format first — then you’ll write the shot on the next step.
            </p>
          </div>

          <div>
            <label for="vg-model" class="block text-sm font-medium text-gray-700 mb-1.5">Video model</label>
            <select
              id="vg-model"
              v-model="primaryModelId"
              required
              class="w-full px-3 py-2.5 rounded-lg border border-gray-300 bg-studio-slate text-gray-900 text-sm focus:outline-none focus:border-primary"
            >
              <option value="" disabled>Select a model</option>
              <option v-for="m in models" :key="m.id" :value="m.id">
                {{ m.name }}
              </option>
            </select>
            <div
              v-if="primaryModel"
              class="mt-2 flex flex-wrap gap-1.5"
            >
              <span
                v-if="modelSupportsLastFrame(primaryModel)"
                class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-emerald-50 text-emerald-800 border border-emerald-200"
              >Start + end frame</span>
              <span
                v-if="primaryModel.generateAudio"
                class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-primary/15 text-primary border border-primary/25"
              >Audio</span>
              <span
                v-if="primaryModel.supportsNegativePrompt"
                class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-violet-100 text-violet-800 border border-violet-200"
              >Negative prompts</span>
              <span
                v-if="!primaryModel.generateAudio && !primaryModel.supportsNegativePrompt && !modelSupportsLastFrame(primaryModel)"
                class="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium text-gray-600 bg-gray-100 border border-gray-200"
              >Silent · prompt + start frame</span>
            </div>
            <p v-if="primaryModel?.description" class="mt-2 text-xs text-gray-500 line-clamp-2">
              {{ primaryModel.description }}
            </p>
          </div>

          <details
            v-if="showModelCompare && primaryModelId && compareModelOptions.length"
            class="rounded-lg border border-gray-200 bg-gray-50/80 px-3 py-2"
          >
            <summary class="text-sm font-medium text-gray-800 cursor-pointer select-none py-1">
              Compare with another model (optional)
            </summary>
            <p class="text-xs text-gray-500 mt-1 mb-2">
              Runs a second generation in parallel so you can pick the better clip.
            </p>
            <div class="flex flex-wrap gap-2 pb-1">
              <label
                v-for="m in compareModelOptions"
                :key="m.id"
                class="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-studio-slate cursor-pointer hover:border-primary/40 has-[:checked]:border-primary has-[:checked]:bg-primary/5 text-sm"
              >
                <input
                  v-model="compareModelIds"
                  type="checkbox"
                  :value="m.id"
                  class="rounded border-gray-300 text-primary focus:ring-primary"
                >
                <span class="text-gray-800">{{ m.name }}</span>
              </label>
            </div>
          </details>

          <div class="grid sm:grid-cols-3 gap-4">
            <div>
              <label for="vg-aspect" class="block text-sm font-medium text-gray-700 mb-1.5">Aspect ratio</label>
              <select
                id="vg-aspect"
                v-model="aspectRatio"
                class="w-full px-3 py-2 rounded-lg border border-gray-300 bg-studio-slate text-gray-900 text-sm focus:outline-none focus:border-primary"
              >
                <option value="16:9">16:9 (landscape)</option>
                <option value="9:16">9:16 (vertical)</option>
                <option value="1:1">1:1 (square)</option>
              </select>
            </div>
            <div>
              <label for="vg-resolution" class="block text-sm font-medium text-gray-700 mb-1.5">Quality</label>
              <select
                id="vg-resolution"
                v-model="resolution"
                class="w-full px-3 py-2 rounded-lg border border-gray-300 bg-studio-slate text-gray-900 text-sm focus:outline-none focus:border-primary"
              >
                <option
                  v-for="q in resolutionOptions"
                  :key="q"
                  :value="q"
                >
                  {{ q === '1080p' ? '1080p (high)' : '720p (standard)' }}
                </option>
              </select>
              <p
                v-if="resolutionHint"
                class="mt-1.5 text-xs text-gray-500"
              >
                {{ resolutionHint }}
              </p>
            </div>
            <div>
              <label for="vg-duration" class="block text-sm font-medium text-gray-700 mb-1.5">Clip length</label>
              <input
                v-if="exactDurationRange"
                id="vg-duration"
                v-model.number="durationSeconds"
                type="number"
                :min="exactDurationRange.min"
                :max="exactDurationRange.max"
                step="1"
                class="w-full px-3 py-2 rounded-lg border border-gray-300 bg-studio-slate text-gray-900 text-sm focus:outline-none focus:border-primary"
              >
              <select
                v-else
                id="vg-duration"
                v-model.number="durationSeconds"
                class="w-full px-3 py-2 rounded-lg border border-gray-300 bg-studio-slate text-gray-900 text-sm focus:outline-none focus:border-primary"
              >
                <option
                  v-for="sec in durationOptions"
                  :key="sec"
                  :value="sec"
                >
                  {{ sec }} seconds
                </option>
              </select>
              <p
                v-if="durationHint"
                class="mt-1.5 text-xs text-gray-500"
              >
                {{ durationHint }}
              </p>
            </div>
          </div>

          <template v-if="isAuthenticated">
            <div>
              <label for="vg-project" class="block text-sm font-medium text-gray-700 mb-1.5">Save to project</label>
              <div class="flex flex-wrap items-end gap-2">
                <select
                  id="vg-project"
                  v-model="selectedProjectId"
                  class="flex-1 min-w-[12rem] px-3 py-2 rounded-lg border border-gray-300 bg-studio-slate text-gray-900 text-sm focus:outline-none focus:border-primary"
                >
                  <option value="" disabled>Select project</option>
                  <option v-for="p in pbProjects" :key="p.id" :value="p.id">
                    {{ p.name }}{{ p.accessRole === 'member' ? ' (shared)' : '' }}
                  </option>
                </select>
                <button
                  type="button"
                  class="shrink-0 px-3 py-2 text-sm font-medium rounded-lg border border-gray-300 bg-studio-slate hover:bg-gray-50 text-gray-800"
                  @click="openCreateProjectModal"
                >
                  + New project
                </button>
              </div>
              <p v-if="!pbProjects.length" class="mt-2 text-xs text-gray-600">
                No projects yet — use <span class="font-medium text-gray-800">+ New project</span>.
              </p>
            </div>
            <label class="inline-flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input
                v-model="saveToProject"
                type="checkbox"
                class="rounded border-gray-300 text-primary focus:ring-primary"
                :disabled="isEditingExistingClip"
              >
              Save clip to project library (Assets → Video)
            </label>

            <div
              v-if="showSceneShotPicker"
              class="rounded-lg border border-gray-200 bg-gray-50/80 px-3 py-3 space-y-3"
            >
              <div>
                <p class="text-sm font-medium text-gray-800">Storyboard panel</p>
                <p class="text-xs text-gray-500 mt-0.5">
                  Pick a scene and shot to load prompt, start/end frames, cast, and duration from the board.
                </p>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label for="vg-scene" class="block text-xs font-medium text-gray-600 mb-1">Scene</label>
                  <select
                    id="vg-scene"
                    v-model="pickerSceneId"
                    class="w-full px-3 py-2 rounded-lg border border-gray-300 bg-studio-slate text-gray-900 text-sm focus:outline-none focus:border-primary disabled:opacity-50"
                    :disabled="loadingPickerScenes || !pickerScenes.length"
                    @change="onPickerSceneChange"
                  >
                    <option value="">
                      {{ loadingPickerScenes ? 'Loading scenes…' : (pickerScenes.length ? 'Select scene…' : 'No scenes yet') }}
                    </option>
                    <option
                      v-for="s in pickerScenes"
                      :key="s.id"
                      :value="s.id"
                    >
                      {{ s.heading || 'Untitled scene' }}{{ typeof s.shotCount === 'number' ? ` (${s.shotCount})` : '' }}
                    </option>
                  </select>
                </div>
                <div>
                  <label for="vg-shot" class="block text-xs font-medium text-gray-600 mb-1">Shot</label>
                  <select
                    id="vg-shot"
                    v-model="pickerShotId"
                    class="w-full px-3 py-2 rounded-lg border border-gray-300 bg-studio-slate text-gray-900 text-sm focus:outline-none focus:border-primary disabled:opacity-50"
                    :disabled="!pickerSceneId || loadingPickerShots || !pickerShots.length"
                    @change="onPickerShotChange"
                  >
                    <option value="">
                      {{ !pickerSceneId
                        ? 'Select a scene first'
                        : loadingPickerShots
                          ? 'Loading shots…'
                          : (pickerShots.length ? 'Select shot…' : 'No shots in this scene') }}
                    </option>
                    <option
                      v-for="sh in pickerShots"
                      :key="sh.id"
                      :value="sh.id"
                    >
                      {{ sh.title || 'Untitled shot' }}
                    </option>
                  </select>
                </div>
              </div>
              <p v-if="loadingPanelPrefill" class="text-xs text-primary animate-pulse">
                Loading panel prompt and frames…
              </p>
              <p v-else-if="pickerError" class="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2">
                {{ pickerError }}
              </p>
              <p
                v-else-if="panelPrefill?.sceneId && panelPrefill?.shotId && panelPrefill?.startFrameUrl"
                class="text-xs text-gray-600"
              >
                Panel loaded{{ panelPrefill.shotTitle ? ` — “${panelPrefill.shotTitle}”` : '' }}.
                Adjust prompt or frames below, then generate.
              </p>
            </div>

            <div
              v-else-if="isEditingExistingClip && (panelPrefill?.sceneId || panelPrefill?.shotTitle)"
              class="rounded-lg border border-gray-200 bg-gray-50/80 px-3 py-2.5 text-xs text-gray-600"
            >
              Editing saved clip
              <span v-if="panelPrefill?.shotTitle"> — “{{ panelPrefill.shotTitle }}”</span>
              <span v-if="panelSceneLabel"> · {{ panelSceneLabel }}</span>
              . Scene/shot picker is locked so the restored prompt is not overwritten.
            </div>
          </template>
          <p v-else class="text-sm text-amber-800">
            <NuxtLink to="/login" class="text-primary font-medium underline">Sign in</NuxtLink>
            to attach clips to a project.
          </p>

          <div
            v-if="setupStepError"
            class="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
          >
            {{ setupStepError }}
          </div>

          <div class="pt-1">
            <button
              type="submit"
              class="px-6 py-3 bg-primary hover:bg-primary/90 text-gray-950 font-semibold rounded-lg text-sm sm:text-base transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              :disabled="!canContinueToPrompt"
            >
              Continue to prompt
            </button>
          </div>
        </section>

        <!-- Step 2: Prompt & generation settings -->
        <section
          v-else-if="formStep === 'prompt' && hasModelSelected"
          class="rounded-xl border border-gray-200 bg-gray-50/80 p-5 sm:p-6 space-y-4"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <h2 class="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                Shot description
              </h2>
              <p class="text-xs text-gray-500 mt-1">
                Describe the shot, frames, and audio. Setup is locked in until you edit it.
              </p>
            </div>
            <button
              type="button"
              class="shrink-0 text-sm font-medium text-gray-700 hover:text-primary underline-offset-2 hover:underline"
              @click="goToSetupStep"
            >
              Edit setup
            </button>
          </div>

          <div class="rounded-lg border border-gray-200 bg-studio-slate px-3.5 py-2.5 text-xs text-gray-600">
            <span class="font-medium text-gray-800">Setup:</span>
            {{ setupAccordionSummary }}
          </div>

          <div
            v-if="showCharacterPicker"
            class="rounded-lg border border-gray-200 bg-studio-slate px-4 py-3 space-y-2"
          >
            <div>
              <label for="vg-characters" class="block text-sm font-medium text-gray-700">
                Characters in this shot
              </label>
              <p class="text-xs text-gray-500 mt-0.5">
                <template v-if="panelPrefill?.sceneId && panelSceneLabel">
                  Scene: {{ panelSceneLabel }}. Type a name to add cast — only selected plates lock frames and prompts.
                </template>
                <template v-else>
                  Type a name to add cast for frame generation and clip metadata. Big casts stay out of the way until you search.
                </template>
              </p>
            </div>
            <p v-if="projectCharactersLoading" class="text-xs text-gray-500">Loading cast…</p>
            <p v-else-if="projectCharactersError" class="text-xs text-red-600">{{ projectCharactersError }}</p>
            <p v-else-if="!projectCharacterOptions.length" class="text-xs text-gray-500">
              No characters on this project yet — add them on the Characters step.
            </p>
            <ProjectCharacterTypeahead
              v-else
              v-model="selectedCharacterIds"
              input-id="vg-characters"
              :options="characterTypeaheadOptions"
              :hint="characterTypeaheadHint"
              placeholder="Type a character name…"
            />
            <p v-if="refreshingPromptForCast" class="text-xs text-primary animate-pulse">
              Updating prompt for selected cast…
            </p>
            <p
              v-if="castSeedFrameLockHint"
              class="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2"
            >
              {{ castSeedFrameLockHint }}
            </p>
          </div>

          <div
            v-if="showCharacterPicker"
            class="rounded-lg border border-gray-200 bg-studio-slate px-4 py-3 space-y-2"
          >
            <div>
              <label for="vg-location" class="block text-sm font-medium text-gray-700">
                Location
              </label>
              <p class="text-xs text-gray-500 mt-0.5">
                Type a place name as listed in the bible (e.g. Trailer, Carl's House). Set plates lock the environment for seed frames.
              </p>
            </div>
            <p v-if="locationRefsLoading" class="text-xs text-gray-500">Loading locations…</p>
            <p v-else-if="locationRefsError" class="text-xs text-red-600">{{ locationRefsError }}</p>
            <p v-else-if="!projectLocationRefs.length" class="text-xs text-gray-500">
              No locations yet — add them on the Locations step or Production Bible.
            </p>
            <ProjectCharacterTypeahead
              v-else
              v-model="selectedLocationIds"
              input-id="vg-location"
              entity-noun="location"
              :max-selected="1"
              :options="locationTypeaheadOptions"
              :hint="locationTypeaheadHint"
              placeholder="Type a location name…"
            />
          </div>

          <div>
            <div class="flex justify-between items-center gap-2 mb-1.5">
              <label for="vg-prompt" class="text-sm font-medium text-gray-700">Prompt</label>
              <PromptEnhanceButton v-model="prompt" context="video" />
            </div>
            <VideoCharacterAwarePromptInput
              v-model="prompt"
              input-id="vg-prompt"
              :characters="promptMentionCharacters"
              :rows="4"
              placeholder="Motion, camera, lighting, mood — no background music"
            />
            <p
              v-if="projectCharacterRefs.length"
              class="mt-1.5 text-[11px] text-gray-500"
            >
              Hover a cast name in the prompt to preview their reference plate.
            </p>
            <div
              v-if="showProjectLookControl"
              class="mt-2 rounded-lg border px-3 py-2.5 text-xs space-y-1.5"
              :class="applyProjectLook
                ? 'border-emerald-600 bg-emerald-950 text-white shadow-sm'
                : 'border-gray-300 bg-gray-100 text-gray-800'"
            >
              <label
                class="inline-flex items-start gap-2 cursor-pointer font-semibold"
                :class="applyProjectLook ? 'text-white' : 'text-gray-900'"
              >
                <input
                  v-model="applyProjectLook"
                  type="checkbox"
                  class="mt-0.5 rounded border-emerald-400 bg-emerald-950 text-emerald-400 focus:ring-emerald-400 shrink-0"
                >
                Apply project look (Director + cast continuity)
              </label>
              <p
                v-if="projectLookHint.detail"
                class="font-normal leading-snug text-[11px]"
                :class="applyProjectLook ? 'text-emerald-50' : 'text-gray-700'"
              >
                <span class="font-semibold" :class="applyProjectLook ? 'text-white' : 'text-gray-900'">{{ projectLookHint.title }}</span>
                <span :class="applyProjectLook ? 'text-emerald-50' : ''"> — {{ projectLookHint.detail }}</span>
              </p>
              <p
                v-if="productionBibleDebugLine && applyProjectLook"
                class="text-[11px] text-emerald-200"
              >
                {{ productionBibleDebugLine }}
              </p>
            </div>
          </div>
          <div v-if="anySelectedSupportsNegative">
            <label for="vg-negative" class="block text-sm font-medium text-gray-700 mb-1.5">
              Negative prompt
              <span class="font-normal text-gray-500">(what to avoid)</span>
            </label>
            <textarea
              id="vg-negative"
              v-model="negativePrompt"
              rows="3"
              maxlength="4000"
              class="w-full px-3 py-2 rounded-lg border border-gray-300 bg-studio-slate text-gray-900 text-sm focus:outline-none focus:border-primary resize-y"
              placeholder="e.g. wrong hair color, extra fingers, text overlays, watermark, cartoon style"
            />
            <p
              v-if="negativePrompt.trim() && negativeDeliveryHint"
              class="mt-1.5 text-xs text-gray-500"
            >
              {{ negativeDeliveryHint }}
            </p>
          </div>
          <VideoKeyframeTimeline
            v-model:keyframes="timelineKeyframes"
            :duration-seconds="durationSeconds"
            :prompt="prompt"
            :aspect-ratio="aspectRatio"
            :bible-project-id="startFrameBibleProjectId"
            :bible-scene-id="panelPrefill?.sceneId"
            :bible-shot-id="panelPrefill?.shotId"
            :bible-character-ids="effectiveCharacterIds"
            :reference-image-urls="castPlateReferenceUrls"
            :set-reference-image-urls="locationPlateReferenceUrls"
            :cast-continuity-block="seedFrameCastContinuityBlock"
            :apply-project-look="applyProjectLook"
            :supports-end-frame="anySelectedSupportsEndFrame"
            :end-frame-compatibility-warn="endFrameCompatibilityWarn"
            :end-frame-compatibility-hint="endFrameCompatibilityHint"
          />

          <div v-if="anySelectedSupportsAudio" class="rounded-lg border border-gray-200 bg-studio-slate px-4 py-3 space-y-3">
            <label class="inline-flex items-start gap-2 text-sm text-gray-800 cursor-pointer">
              <input
                v-model="includeSpokenDialogue"
                type="checkbox"
                class="mt-0.5 rounded border-gray-300 text-primary focus:ring-primary shrink-0"
              >
              <span>
                <span class="font-medium text-gray-900">Include spoken dialogue</span>
                <span class="block text-xs text-gray-500 mt-0.5">
                  The model synthesizes speech in the video file (no background music).
                </span>
              </span>
            </label>
            <div v-if="includeSpokenDialogue" class="space-y-3">
              <p class="text-xs text-gray-500">
                Add lines in order — one character speaks, then another can reply. They play sequentially in the clip.
              </p>
              <div
                v-for="(turn, turnIndex) in dialogueTurns"
                :key="turn.id"
                class="rounded-lg border border-gray-200 bg-gray-50/80 px-3 py-3 space-y-3"
              >
                <div class="flex items-center justify-between gap-2">
                  <p class="text-xs font-semibold uppercase tracking-wide text-gray-600">
                    Line {{ turnIndex + 1 }}
                    <span v-if="turnIndex > 0" class="font-normal normal-case text-gray-500"> · reply / next</span>
                  </p>
                  <button
                    v-if="dialogueTurns.length > 1"
                    type="button"
                    class="text-[11px] font-medium text-red-700 hover:underline disabled:opacity-40"
                    @click="removeDialogueTurn(turn.id)"
                  >
                    Remove
                  </button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      :for="`vg-dialogue-speaker-${turn.id}`"
                      class="block text-sm font-medium text-gray-700 mb-1.5"
                    >
                      Who speaks
                    </label>
                    <select
                      :id="`vg-dialogue-speaker-${turn.id}`"
                      v-model="turn.speakerId"
                      class="w-full px-3 py-2 rounded-lg border border-gray-300 bg-studio-slate text-gray-900 text-sm focus:outline-none focus:border-primary"
                      :disabled="!dialogueSpeakerOptions.length"
                    >
                      <option value="" disabled>
                        {{ dialogueSpeakerOptions.length ? 'Select character…' : 'No characters in shot' }}
                      </option>
                      <option
                        v-for="c in dialogueSpeakerOptions"
                        :key="c.id"
                        :value="c.id"
                      >
                        {{ c.name }}
                      </option>
                    </select>
                    <p
                      v-if="turn.speakerId && voiceNoteFor(turn.speakerId)"
                      class="mt-1 text-xs text-gray-500"
                    >
                      Voice lock: {{ voiceNoteFor(turn.speakerId) }}
                    </p>
                    <p v-else-if="turn.speakerId" class="mt-1 text-xs text-amber-800">
                      No voice notes on this character. Add them on the character page or this take will invent a voice.
                    </p>
                  </div>
                  <div>
                    <label
                      :for="`vg-dialogue-tone-${turn.id}`"
                      class="block text-sm font-medium text-gray-700 mb-1.5"
                    >
                      Tone
                    </label>
                    <select
                      :id="`vg-dialogue-tone-${turn.id}`"
                      v-model="turn.tone"
                      class="w-full px-3 py-2 rounded-lg border border-gray-300 bg-studio-slate text-gray-900 text-sm focus:outline-none focus:border-primary"
                    >
                      <optgroup
                        v-for="group in dialogueToneGroups"
                        :key="group.label"
                        :label="group.label"
                      >
                        <option
                          v-for="t in group.tones"
                          :key="t.value"
                          :value="t.value"
                        >
                          {{ t.label }}
                        </option>
                      </optgroup>
                    </select>
                  </div>
                </div>
                <div>
                  <label
                    :for="`vg-dialogue-${turn.id}`"
                    class="block text-sm font-medium text-gray-700 mb-1.5"
                  >
                    What {{ dialogueSpeakerNameFor(turn.speakerId) || 'they' }} say
                  </label>
                  <textarea
                    :id="`vg-dialogue-${turn.id}`"
                    v-model="turn.line"
                    rows="2"
                    class="w-full px-3 py-2 rounded-lg border border-gray-300 bg-studio-slate text-gray-900 text-sm focus:outline-none focus:border-primary resize-y"
                    :placeholder="turnIndex === 0
                      ? 'e.g. We have to leave — now.'
                      : 'e.g. I know. Follow me.'"
                  />
                </div>
              </div>
              <p v-if="!dialogueSpeakerOptions.length" class="text-xs text-amber-800">
                Select characters in this shot above so we can name who speaks.
              </p>
              <button
                type="button"
                class="text-sm font-medium text-primary hover:underline disabled:opacity-40"
                :disabled="dialogueTurns.length >= 6"
                @click="addDialogueTurn"
              >
                + Add next line
              </button>
            </div>

            <label class="inline-flex items-start gap-2 text-sm text-gray-800 cursor-pointer pt-1 border-t border-gray-100">
              <input
                v-model="includeAmbientSound"
                type="checkbox"
                class="mt-0.5 rounded border-gray-300 text-primary focus:ring-primary shrink-0"
              >
              <span>
                <span class="font-medium text-gray-900">Include ambient / background sound</span>
                <span class="block text-xs text-gray-500 mt-0.5">
                  Diegetic in-scene sound — rain, wind, hallway echo. Still no musical score.
                </span>
              </span>
            </label>
            <div v-if="includeAmbientSound">
              <div class="flex justify-between items-center gap-2 mb-1.5">
                <label for="vg-ambient" class="text-sm font-medium text-gray-700">Soundscape</label>
                <button
                  type="button"
                  class="inline-flex items-center gap-1.5 shrink-0 px-2.5 py-1 rounded-md text-xs font-medium text-gray-700 hover:text-primary hover:bg-primary/5 border border-gray-200 hover:border-primary/30 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  :disabled="generatingSoundscape || !prompt.trim()"
                  :aria-busy="generatingSoundscape"
                  :title="!prompt.trim() ? 'Add a video prompt first' : 'Generate a diegetic soundscape from the prompt'"
                  @click="generateSoundscape"
                >
                  <svg
                    v-if="generatingSoundscape"
                    class="w-3.5 h-3.5 animate-spin text-primary"
                    fill="none"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
                    <path
                      class="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  {{ generatingSoundscape ? 'Generating…' : 'Generate soundscape' }}
                </button>
              </div>
              <textarea
                id="vg-ambient"
                v-model="ambientSoundPrompt"
                rows="2"
                class="w-full px-3 py-2 rounded-lg border border-gray-300 bg-studio-slate text-gray-900 text-sm focus:outline-none focus:border-primary resize-y"
                placeholder="e.g. Soft rain on leaves, distant thunder, quiet forest birdsong"
              />
              <div class="flex flex-wrap gap-1.5 mt-2">
                <button
                  v-for="preset in ambientSoundPresets"
                  :key="preset.label"
                  type="button"
                  class="px-2 py-1 text-[11px] rounded-md border border-gray-200 bg-gray-50 text-gray-700 hover:border-primary/40 hover:bg-primary/5"
                  @click="applyAmbientPreset(preset)"
                >
                  {{ preset.label }}
                </button>
              </div>
            </div>

            <p
              v-if="generatedAudioModelWarning"
              class="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-2"
            >
              {{ generatedAudioModelWarning }}
            </p>
          </div>

          <p class="text-xs text-gray-500">
            Clips are silent by default unless you enable audio above.
            <a
              href="https://openrouter.ai/models?fmt=cards&output_modalities=video"
              target="_blank"
              rel="noopener noreferrer"
              class="text-primary hover:underline"
            >Browse models on OpenRouter</a>.
          </p>

          <div v-if="formError" class="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {{ formError }}
          </div>

          <div class="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              class="px-6 py-3 bg-primary hover:bg-primary/90 text-gray-950 font-semibold rounded-lg text-sm sm:text-base transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              :disabled="!canSubmit"
            >
              {{ generating
                ? `Generating ${resolution}… ${doneCount}/${selectedModelIdsList.length}`
                : `Generate ${resolution} video` }}
            </button>
            <button
              type="button"
              class="px-4 py-2.5 text-sm font-medium text-gray-700 hover:text-gray-900"
              @click="goToSetupStep"
            >
              ← Back to setup
            </button>
          </div>
        </section>
      </form>

      <section v-if="uiPhase === 'form' && formStep === 'prompt' && hasAnySlot" class="space-y-4">
        <h2 class="text-lg font-semibold text-gray-900">Results</h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <article
            v-for="m in models"
            v-show="selectedModelIdsList.includes(m.id) && slotByModel[m.id]"
            :key="m.id"
            class="rounded-xl overflow-hidden border border-gray-200 bg-studio-slate flex flex-col shadow-sm"
          >
            <div class="px-3 py-2.5 border-b border-gray-200 bg-gray-50 flex items-center gap-2">
              <span class="text-sm font-semibold text-gray-900">{{ m.name }}</span>
              <span class="ml-auto text-[10px] font-semibold uppercase tracking-wide text-gray-500">{{ resolution }}</span>
            </div>
            <div class="aspect-video bg-black flex items-center justify-center">
              <template v-if="slotByModel[m.id]?.status === 'loading'">
                <div class="flex flex-col items-center gap-2 py-10 text-gray-400">
                  <svg class="w-8 h-8 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span class="text-xs">Rendering…</span>
                </div>
              </template>
              <video
                v-else-if="slotByModel[m.id]?.status === 'done' && slotByModel[m.id]?.playbackUrl"
                :src="playbackSrc(slotByModel[m.id]!.playbackUrl!)"
                class="w-full h-full object-contain"
                controls
                playsinline
                preload="metadata"
              />
              <p v-else-if="slotByModel[m.id]?.status === 'error'" class="text-xs text-red-400 px-4 text-center">
                {{ slotByModel[m.id]?.error }}
              </p>
            </div>
            <div
              v-if="slotByModel[m.id]?.status === 'done'"
              class="px-3 py-3 border-t border-gray-200 flex flex-wrap gap-2"
            >
              <NuxtLink
                to="/assets/video"
                class="text-xs font-medium text-gray-600 hover:text-gray-900"
              >
                Assets → Video
              </NuxtLink>
            </div>
          </article>
        </div>
      </section>

      <section v-else-if="uiPhase === 'form' && formStep === 'prompt'" class="space-y-4">
        <h2 class="text-lg font-semibold text-gray-900">Results</h2>
        <div
          class="rounded-xl border border-dashed border-gray-300 bg-gray-50/80 px-6 py-12 text-center text-sm text-gray-500"
        >
          Generated clips will appear here after you run Generate Video.
        </div>
      </section>
    </template>

    <Teleport to="body">
      <div
        v-if="showCreateProject"
        class="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vg-create-project-title"
        @click.self="closeCreateProjectModal"
      >
        <div
          class="w-full max-w-md rounded-xl border border-gray-200 bg-studio-slate shadow-xl p-6"
          @click.stop
        >
          <h2 id="vg-create-project-title" class="text-lg font-semibold text-gray-900 mb-1">
            New project
          </h2>
          <p class="text-sm text-gray-500 mb-4">
            Create a cloud project and select it for saving clips — you stay on this page.
          </p>
          <form class="space-y-4" @submit.prevent="submitCreateProject">
            <div>
              <label for="vg-new-project-name" class="block text-sm font-medium text-gray-700 mb-1">Name</label>
              <input
                id="vg-new-project-name"
                v-model="createProjectForm.name"
                type="text"
                maxlength="500"
                class="w-full px-3 py-2 rounded-lg border border-gray-300 text-gray-900 text-sm focus:outline-none focus:border-primary"
                placeholder="New project"
                autocomplete="off"
              >
            </div>
            <div>
              <label for="vg-new-project-aspect" class="block text-sm font-medium text-gray-700 mb-1">Aspect ratio</label>
              <select
                id="vg-new-project-aspect"
                v-model="createProjectForm.aspectRatio"
                class="w-full px-3 py-2 rounded-lg border border-gray-300 text-gray-900 text-sm focus:outline-none focus:border-primary"
              >
                <option value="16:9">16:9 (landscape)</option>
                <option value="9:16">9:16 (vertical)</option>
                <option value="1:1">1:1 (square)</option>
              </select>
            </div>
            <p v-if="createProjectError" class="text-sm text-red-600">{{ createProjectError }}</p>
            <div class="flex gap-2 justify-end pt-1">
              <button
                type="button"
                class="px-4 py-2 text-sm text-gray-600 hover:text-gray-800"
                :disabled="creatingProject"
                @click="closeCreateProjectModal"
              >
                Cancel
              </button>
              <button
                type="submit"
                class="px-4 py-2 text-sm bg-primary hover:bg-primary/90 text-gray-950 font-semibold rounded-lg disabled:opacity-50"
                :disabled="creatingProject"
              >
                {{ creatingProject ? 'Creating…' : 'Create & select' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  /** Panel prefill uses useState + API — client-only avoids SSR clearing query. */
  ssr: false,
  key: route =>
    `video-generation:${route.query.projectId || ''}:${route.query.sceneId || ''}:${route.query.shotId || ''}:${route.query.editAssetId || ''}`
})

import { formatApiFetchError } from '~/lib/format-api-fetch-error'
import { downloadMediaFile, sanitizeDownloadFilename } from '~/lib/download-media-file'
import { appendPlaybackAccessToken, projectAssetMediaPath } from '~/lib/project-asset-playback-url'
import { productionBibleGenerationDebugLabel } from '~/lib/production-bible-generation-context'
import {
  buildGenerationObservability,
  GENERATION_PATH,
  mergeGenerationObservabilityIntoMetadata
} from '~/lib/generation-observability'
import {
  clearVideoGenerationPanelPrefill,
  readVideoGenerationPrefill,
  type VideoGenerationPrefill
} from '~/lib/video-generation-prefill'
import {
  buildVideoRegenerationMetadata,
  isDurableVideoFrameUrl,
  isVideoEditPrefill,
  stripPlaybackAccessToken,
  videoAssetNotesFromPrompt
} from '~/lib/video-asset-regeneration'
import {
  generateOpenRouterVideo,
  playbackUrlForProjectVideoAsset,
  saveVideoToProjectLibrary
} from '~/composables/useOpenRouterVideoGen'
import { resolveVideoGenerationUserPrompt } from '~/lib/video-generation-audio-policy'
import {
  appendKeyframeTimelineGuidance,
  deriveStartEndFromTimeline,
  middleTimelineKeyframeUrls,
  rescaleTimelineKeyframes,
  seedTimelineFromStartEnd,
  sortTimelineKeyframes,
  updateTimelineKeyframe,
  type VideoTimelineKeyframe
} from '~/lib/video-keyframe-timeline'
import { dialogueToneGroups } from '~/lib/dialogue-tone-options'
import { writeSessionWorkflow } from '~/lib/project-workflow-mode'
import {
  defaultApplyProjectLookFromPrefs,
  defaultAspectRatioFromPrefs,
  defaultDurationFromPrefs,
  defaultResolutionFromPrefs,
  parseVideoGenerationAspectRatio,
  parseVideoGenerationDurationSeconds,
  parseVideoGenerationResolution,
  readVideoGenerationPrefs,
  videoToolDurationOptions,
  videoToolResolutionOptions,
  contiguousClipDurationRange,
  writeVideoGenerationPrefs,
  type VideoToolClipSeconds,
  type VideoToolResolution
} from '~/lib/video-generation-prefs'
import {
  buildVideoProjectLookHint,
  stripProjectLookBlocksFromVideoPrompt
} from '~/lib/video-project-look'
import { normalizeVideoModelToOpenRouter } from '~/lib/atlas-cloud-video'
import {
  buildContinuityPromptBlock,
  collectCharacterPortraitUrls,
  findCharactersInShot,
  type ProjectCharacterRef
} from '~/lib/shot-character-continuity'
import {
  castMemberToVisualInput,
  formatCastLineForProductionPrompt
} from '~/lib/character-visual-description'
import { matchLocationEntity } from '~/lib/set-lock'
import type { CreativeProject, ProjectAspectRatio } from '~/types/creative-project'
import type { CreativeShot } from '~/types/creative-shot'
import type { CreativeSceneListItem } from '~/types/creative-scene'
import type { BibleEntity } from '~/types/bible-entity'
import { useProjectCharacterRefs } from '~/composables/useProjectCharacterRefs'
import {
  useProjectLocationRefs,
  type ProjectLocationRef
} from '~/composables/useProjectLocationRefs'
import type { CharacterTypeaheadOption } from '~/components/project/CharacterTypeahead.vue'

const PB_ID = /^[a-z0-9]{15}$/

type VideoModel = {
  id: string
  name: string
  description?: string
  supportedDurations?: number[]
  supportedResolutions?: string[]
  generateAudio?: boolean
  supportsNegativePrompt?: boolean
  supportedFrameImages?: Array<'first_frame' | 'last_frame'>
}

type ApiPayload = {
  source?: string
  models?: VideoModel[]
  notice?: string
  atlasCloudConfigured?: boolean
  waveSpeedConfigured?: boolean
}

type Slot = {
  status: 'loading' | 'done' | 'error'
  playbackUrl?: string
  assetId?: string
  error?: string
}

type UiPhase = 'form' | 'generating' | 'complete'
type FormStep = 'setup' | 'prompt'

const route = useRoute()
const router = useRouter()
const toast = useToast()
const { isAuthenticated, getAuthToken, initAuth } = useAuth()
const authTokenState = useState<string | null>('auth_token')
const { projects, loadServerProjects, clientReady, registerImportedProject } = useCreativeProject()

function stashedPanelPrefill (): VideoGenerationPrefill | null {
  return readVideoGenerationPrefill()
}

const boot = import.meta.client ? stashedPanelPrefill() : null

const panelProjectId = computed(() => {
  const v = typeof route.query.projectId === 'string' ? route.query.projectId.trim() : ''
  return PB_ID.test(v) ? v : ''
})
const panelSceneId = computed(() => {
  const v = typeof route.query.sceneId === 'string' ? route.query.sceneId.trim() : ''
  return v || ''
})
const panelShotId = computed(() => {
  const v = typeof route.query.shotId === 'string' ? route.query.shotId.trim() : ''
  return v || ''
})
const hasPanelDeepLink = computed(() =>
  Boolean(panelProjectId.value && panelSceneId.value && panelShotId.value)
)

const { data, pending, error: fetchError } = await useFetch<ApiPayload>('/api/openrouter/video-models')

const error = computed(() => {
  if (fetchError.value) return 'Could not load models. Try again later.'
  return null
})

const models = computed(() => data.value?.models ?? [])

const prompt = ref(boot?.prompt?.trim() ?? '')
const negativePrompt = ref(boot?.negativePrompt?.trim() ?? '')
const timelineKeyframes = ref<VideoTimelineKeyframe[]>(
  seedTimelineFromStartEnd({
    durationSeconds: boot?.durationSeconds
      ? (parseVideoGenerationDurationSeconds(boot.durationSeconds) || defaultDurationFromPrefs())
      : defaultDurationFromPrefs(),
    startFrameUrl: boot?.startFrameUrl
      ? appendPlaybackAccessToken(boot.startFrameUrl.trim(), getAuthToken())
      : null,
    endFrameUrl: boot?.endFrameUrl
      ? appendPlaybackAccessToken(boot.endFrameUrl.trim(), getAuthToken())
      : null
  })
)

const startFrameUrl = computed(() => deriveStartEndFromTimeline(timelineKeyframes.value).startFrameUrl)
const endFrameUrl = computed(() => deriveStartEndFromTimeline(timelineKeyframes.value).endFrameUrl)
const guideFrameUrls = computed(() => middleTimelineKeyframeUrls(timelineKeyframes.value))

function setTimelineAnchorFrame (anchor: 'start' | 'end', url: string | null) {
  const dur = Number(durationSeconds.value) || 1
  const frames = sortTimelineKeyframes(timelineKeyframes.value)
  const target = anchor === 'start'
    ? frames.find(f => f.atSeconds <= 0.05)
    : frames.find(f => Math.abs(f.atSeconds - dur) < 0.05)
  if (!target) return
  timelineKeyframes.value = updateTimelineKeyframe(timelineKeyframes.value, target.id, { imageUrl: url }, dur)
}
const aspectRatio = ref<'16:9' | '9:16' | '1:1'>(
  defaultAspectRatioFromPrefs(boot?.aspectRatio)
)
const durationSeconds = ref<number>(
  defaultDurationFromPrefs(boot?.durationSeconds)
)
const resolution = ref<VideoToolResolution>(defaultResolutionFromPrefs())
const includeSpokenDialogue = ref(false)
type DialogueTurnDraft = {
  id: string
  speakerId: string
  line: string
  tone: string
}
function newDialogueTurn (partial?: Partial<DialogueTurnDraft>): DialogueTurnDraft {
  return {
    id: `dlg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    speakerId: partial?.speakerId || '',
    line: partial?.line || '',
    tone: partial?.tone || 'neutral'
  }
}
const dialogueTurns = ref<DialogueTurnDraft[]>([newDialogueTurn()])
const includeAmbientSound = ref(false)
const ambientSoundPrompt = ref('')
const generatingSoundscape = ref(false)



const ambientSoundPresets = [
  { label: 'Rain & thunder', text: 'Soft rain on surfaces, occasional distant thunder, no music.' },
  { label: 'Forest', text: 'Birdsong, rustling leaves, light wind through trees, no music.' },
  { label: 'Hallway', text: 'School or office hallway echo, muffled footsteps and distant voices, no music.' },
  { label: 'City street', text: 'Distant traffic hum, occasional horn, urban ambience, no music.' },
  { label: 'Room tone', text: 'Quiet room HVAC hum, subtle fabric and movement sounds, no music.' }
] as const

function applyAmbientPreset (preset: (typeof ambientSoundPresets)[number]) {
  ambientSoundPrompt.value = preset.text
  includeAmbientSound.value = true
}

async function generateSoundscape () {
  const scene = prompt.value.trim()
  if (!scene || generatingSoundscape.value) return
  generatingSoundscape.value = true
  try {
    const res = await $fetch<{ enhanced: string }>('/api/prompt/enhance', {
      method: 'POST',
      body: {
        prompt: scene,
        context: 'soundscape',
        fieldHint: 'Ambient / SFX soundscape',
        projectId:
          selectedProjectId.value && PB_ID.test(selectedProjectId.value)
            ? selectedProjectId.value
            : undefined
      }
    })
    const next = (res.enhanced || '').trim()
    if (!next) throw new Error('Empty soundscape')
    ambientSoundPrompt.value = next
    includeAmbientSound.value = true
    toast.showToast('Soundscape generated.', 'success')
  } catch (e: unknown) {
    toast.showToast(formatApiFetchError(e, 'Could not generate soundscape'), 'error')
  } finally {
    generatingSoundscape.value = false
  }
}
const primaryModelId = ref('')
const compareModelIds = ref<string[]>([])
/** Hidden for now — keep wiring so we can turn compare back on later. */
const showModelCompare = false
const prefsHydrated = ref(false)
const modelsPrefsHydrated = ref(false)
const formError = ref('')
const generating = ref(false)
const doneCount = ref(0)
const saveToProject = ref(boot?.saveToProject ?? true)
const selectedProjectId = ref(
  panelProjectId.value ||
    (boot?.projectId && PB_ID.test(boot.projectId) ? boot.projectId : '')
)
const pinnedProjectId = ref(
  panelProjectId.value ||
    (boot?.projectId && PB_ID.test(boot.projectId) ? boot.projectId : '')
)
const slotByModel = reactive<Record<string, Slot>>({})
const uiPhase = ref<UiPhase>('form')
const formStep = ref<FormStep>('setup')
const setupStepError = ref('')
const selectedKeepModelId = ref('')
const keepingClip = ref(false)
const replacingClip = ref(false)
const discardingRun = ref(false)
const downloadingClip = ref(false)
const panelPrefill = ref<VideoGenerationPrefill | null>(boot)

const prefillBanner = ref('')
/** False until applyVideoGenerationPrefill runs (stash or panel API) so dialogue/location/edit flags hydrate. */
const prefillApplied = ref(false)
const loadingPanelPrefill = ref(false)

const pickerSceneId = ref(
  (typeof route.query.sceneId === 'string' ? route.query.sceneId.trim() : '') ||
    (boot?.sceneId || '')
)
const pickerShotId = ref(
  (typeof route.query.shotId === 'string' ? route.query.shotId.trim() : '') ||
    (boot?.shotId || '')
)
const pickerScenes = ref<CreativeSceneListItem[]>([])
const pickerShots = ref<CreativeShot[]>([])
const loadingPickerScenes = ref(false)
const loadingPickerShots = ref(false)
const pickerError = ref('')

const applyProjectLook = ref(defaultApplyProjectLookFromPrefs())

const productionBibleDebugLine = computed(() => {
  const ctx = panelPrefill.value?.productionBibleContext
  if (!ctx) return ''
  return productionBibleGenerationDebugLabel(ctx)
})

const activeProjectDirector = computed(() => {
  const pid = startFrameBibleProjectId.value
  if (!pid) return undefined
  return pbProjects.value.find((p) => p.id === pid)?.director
})

const hasStoryboardStartFrame = computed(() => {
  const fromTimeline = timelineKeyframes.value.some(
    (k) => k.atSeconds <= 0.05 && Boolean((k.imageUrl || '').trim())
  )
  const fromPrefill = Boolean(panelPrefill.value?.startFrameUrl?.trim())
  return fromTimeline || fromPrefill
})

const showProjectLookControl = computed(() => Boolean(startFrameBibleProjectId.value))

const projectLookHint = computed(() =>
  buildVideoProjectLookHint({
    applyProjectLook: applyProjectLook.value,
    director: activeProjectDirector.value,
    hasProductionBibleContext: Boolean(panelPrefill.value?.productionBibleContext),
    hasStoryboardStartFrame: hasStoryboardStartFrame.value
  })
)
const startFrameBibleProjectId = computed(() => {
  const fromPanel = panelPrefill.value?.projectId?.trim() || ''
  if (fromPanel && PB_ID.test(fromPanel)) return fromPanel
  const selected = selectedProjectId.value.trim()
  return PB_ID.test(selected) ? selected : ''
})

const characterProjectId = computed(() => startFrameBibleProjectId.value)
const {
  refs: projectCharacterRefs,
  loading: projectCharactersLoading,
  loadError: projectCharactersError
} = useProjectCharacterRefs(characterProjectId)
const {
  refs: projectLocationRefs,
  loading: locationRefsLoading,
  loadError: locationRefsError
} = useProjectLocationRefs(characterProjectId)

const selectedCharacterIds = ref<string[]>(
  boot?.characterIds?.filter(id => PB_ID.test(id)) ?? []
)
const selectedLocationIds = ref<string[]>(
  boot?.locationId && PB_ID.test(boot.locationId) ? [boot.locationId] : []
)
const suppressCastPromptRefresh = ref(false)
const refreshingPromptForCast = ref(false)
const initialSceneSelectionApplied = ref(false)
const panelScene = ref<Pick<CreativeSceneListItem, 'heading' | 'summary'> | null>(null)
const panelShot = ref<CreativeShot | null>(null)

const showCharacterPicker = computed(() =>
  Boolean(isAuthenticated.value && startFrameBibleProjectId.value && primaryModelId.value)
)

const sceneCharacterIds = computed(() => {
  if (!panelShot.value || !projectCharacterRefs.value.length) return new Set<string>()
  const inShot = findCharactersInShot(
    panelShot.value,
    projectCharacterRefs.value
  )
  return new Set(inShot.map(c => c.id))
})

type CharacterOption = ProjectCharacterRef & { inScene: boolean }

/** Characters named in the current prompt — light suggestions when not from a storyboard panel. */
const promptMentionedCharacterIds = computed(() => {
  const text = prompt.value.trim()
  if (!text || !projectCharacterRefs.value.length) return new Set<string>()
  const hits = findCharactersInShot(
    { title: '', description: text, imagePrompt: '', videoPrompt: text, shotType: '' },
    projectCharacterRefs.value
  )
  return new Set(hits.map(c => c.id))
})

const projectCharacterOptions = computed<CharacterOption[]>(() => {
  const inScene = sceneCharacterIds.value
  const hasSceneContext = Boolean(panelPrefill.value?.sceneId && panelShot.value)
  const promptHits = promptMentionedCharacterIds.value
  return projectCharacterRefs.value
    .map(c => ({
      ...c,
      inScene: hasSceneContext ? inScene.has(c.id) : promptHits.has(c.id)
    }))
    .sort((a, b) => {
      if (a.inScene !== b.inScene) return a.inScene ? -1 : 1
      return a.name.localeCompare(b.name)
    })
})

const characterTypeaheadOptions = computed<CharacterTypeaheadOption[]>(() =>
  projectCharacterOptions.value.map(c => ({
    id: c.id,
    name: c.name,
    imageUrl: (c.portraitUrl || c.plateUrls?.[0] || '').trim() || null,
    suggested: c.inScene,
    badge: c.inScene
      ? (panelPrefill.value?.sceneId ? 'In scene' : 'In prompt')
      : undefined
  }))
)

/** Cast plates for prompt-name hover previews. */
const promptMentionCharacters = computed(() =>
  projectCharacterRefs.value.map(c => ({
    id: c.id,
    name: c.name,
    portraitUrl: c.portraitUrl,
    plateUrls: c.plateUrls || []
  }))
)

const characterTypeaheadHint = computed(() => {
  if (selectedCharacterIds.value.length) {
    return `${selectedCharacterSummary.value}. Type to add more — full cast stays hidden until you search.`
  }
  if (panelPrefill.value?.sceneId) {
    return 'Focus the field to see scene cast, or type any name from the project.'
  }
  return 'Type a name to add cast. Nothing is pre-selected from large casts.'
})

/** Locations named in the current prompt or matched from the scene heading. */
const suggestedLocationIds = computed(() => {
  const ids = new Set<string>()
  const locs = projectLocationRefs.value
  if (!locs.length) return ids

  const heading = (panelScene.value?.heading || '').trim()
  if (heading) {
    const hit = matchLocationEntity(
      heading,
      locs.map((l) => ({
        id: l.id,
        type: 'location' as const,
        name: l.name,
        summary: l.summary,
        description: l.architecture,
        status: l.status as BibleEntity['status'],
        aliases: [] as string[]
      }))
    )
    if (hit) ids.add(hit.id)
  }

  const text = [
    prompt.value,
    panelShot.value?.description || '',
    panelShot.value?.videoPrompt || '',
    panelScene.value?.summary || ''
  ].join('\n')
  if (text.trim()) {
    const lower = text.toLowerCase()
    const sorted = [...locs].sort((a, b) => b.name.length - a.name.length)
    for (const loc of sorted) {
      const name = loc.name.trim()
      if (name.length < 2) continue
      if (lower.includes(name.toLowerCase())) ids.add(loc.id)
    }
  }
  return ids
})

const locationTypeaheadOptions = computed<CharacterTypeaheadOption[]>(() => {
  const suggested = suggestedLocationIds.value
  return projectLocationRefs.value
    .map((l: ProjectLocationRef) => ({
      id: l.id,
      name: l.name,
      suggested: suggested.has(l.id),
      badge: suggested.has(l.id)
        ? (panelScene.value?.heading ? 'In scene' : 'In prompt')
        : l.plateUrls.length
          ? `${l.plateUrls.length} plate${l.plateUrls.length === 1 ? '' : 's'}`
          : undefined
    }))
    .sort((a, b) => {
      if (a.suggested !== b.suggested) return a.suggested ? -1 : 1
      return a.name.localeCompare(b.name)
    })
})

const locationTypeaheadHint = computed(() => {
  if (selectedLocationIds.value.length) {
    return 'Set plates attach for seed frames. Clear to pick a different place.'
  }
  if (suggestedLocationIds.value.size) {
    return 'Focus to see suggested places, or type any bible location name.'
  }
  return 'Type a location name as listed in the bible — full list stays hidden until you search.'
})

const effectiveCharacterIds = computed(() =>
  selectedCharacterIds.value.filter(id => projectCharacterRefs.value.some(c => c.id === id))
)

const effectiveLocationId = computed(() => {
  const id = selectedLocationIds.value[0]
  if (!id) return ''
  return projectLocationRefs.value.some((l) => l.id === id) ? id : ''
})

/** Cast plates only — face lock for seed-frame generation (headshot first). */
const castPlateReferenceUrls = computed(() => {
  const ids = new Set(effectiveCharacterIds.value)
  if (!ids.size) return []
  const plateBudget = Math.max(1, 4 - (effectiveLocationId.value ? 1 : 0))
  return collectCharacterPortraitUrls(
    projectCharacterRefs.value.filter(c => ids.has(c.id)),
    plateBudget
  )
})

/** One labeled headshot per selected person, with their cast-bible description. */
const castVideoReferences = computed(() => {
  const ids = new Set(effectiveCharacterIds.value)
  return projectCharacterRefs.value
    .filter((c) => ids.has(c.id))
    .map((c) => {
      const imageUrl = (c.portraitUrl || c.plateUrls?.[0] || '').trim()
      return {
        name: c.name,
        description: formatCastLineForProductionPrompt(castMemberToVisualInput(c)),
        imageUrl
      }
    })
    .filter((c) => c.imageUrl)
})

const locationPlateReferenceUrls = computed(() => {
  const locId = effectiveLocationId.value
  if (!locId) return []
  const loc = projectLocationRefs.value.find((l) => l.id === locId)
  return (loc?.plateUrls || []).slice(0, 1)
})

const seedFrameCastContinuityBlock = computed(() => {
  if (!applyProjectLook.value) return ''
  const ids = new Set(effectiveCharacterIds.value)
  if (!ids.size) return ''
  return buildContinuityPromptBlock(
    projectCharacterRefs.value.filter((c) => ids.has(c.id))
  )
})

const castSeedFrameLockHint = computed(() => {
  if (!effectiveCharacterIds.value.length) return ''
  if (!castPlateReferenceUrls.value.length) {
    return 'Selected cast has no lookbook headshots — the clip will follow the start and end frames only. Add a Headshot on Characters / Production Bible for face lock.'
  }
  return 'Selected lookbook headshots are sent with this clip as character references, along with the start and end frames. Seedance matches those faces instead of inventing new ones.'
})

const selectedCharacterSummary = computed(() => {
  const names = projectCharacterRefs.value
    .filter(c => selectedCharacterIds.value.includes(c.id))
    .map(c => c.name)
  if (!names.length) return 'No characters selected'
  if (names.length <= 3) return names.join(', ')
  return `${names.slice(0, 3).join(', ')} +${names.length - 3} more`
})

const panelSceneLabel = computed(() => {
  const heading = (panelScene.value?.heading || '').trim()
  if (heading) return heading
  return (panelPrefill.value?.shotTitle || '').trim()
})

const dialogueSpeakerOptions = computed(() => {
  const selected = new Set(effectiveCharacterIds.value)
  if (selected.size) {
    return projectCharacterRefs.value.filter(c => selected.has(c.id))
  }
  return projectCharacterOptions.value.filter(c => c.inScene)
})

function dialogueSpeakerNameFor (speakerId: string): string {
  const id = (speakerId || '').trim()
  if (!id) return ''
  return dialogueSpeakerOptions.value.find(c => c.id === id)?.name
    || projectCharacterRefs.value.find(c => c.id === id)?.name
    || ''
}

function resolvedDialogueTurns () {
  return dialogueTurns.value
    .map((t) => ({
      speakerId: t.speakerId.trim(),
      speakerName: dialogueSpeakerNameFor(t.speakerId),
      line: t.line.trim(),
      tone: t.tone.trim()
    }))
    .filter((t) => t.line)
}

function addDialogueTurn () {
  if (dialogueTurns.value.length >= 6) return
  const options = dialogueSpeakerOptions.value
  const used = new Set(dialogueTurns.value.map((t) => t.speakerId).filter(Boolean))
  const nextSpeaker =
    options.find((c) => !used.has(c.id))?.id
    || options[0]?.id
    || ''
  dialogueTurns.value.push(newDialogueTurn({ speakerId: nextSpeaker }))
}

function removeDialogueTurn (id: string) {
  if (dialogueTurns.value.length <= 1) return
  dialogueTurns.value = dialogueTurns.value.filter((t) => t.id !== id)
}

function voiceNoteFor (speakerId: string): string {
  const id = (speakerId || '').trim()
  if (!id) return ''
  return (projectCharacterRefs.value.find(c => c.id === id)?.voiceDescription || '').trim()
}

function voiceLocksForShot () {
  const ids = new Set(effectiveCharacterIds.value)
  const pool = ids.size
    ? projectCharacterRefs.value.filter(c => ids.has(c.id))
    : dialogueSpeakerOptions.value
  return pool
    .filter(c => (c.voiceDescription || '').trim())
    .map(c => ({ name: c.name, voiceDescription: c.voiceDescription || '' }))
}

function syncDialogueSpeakerSelection () {
  const options = dialogueSpeakerOptions.value
  if (!options.length) {
    for (const turn of dialogueTurns.value) turn.speakerId = ''
    return
  }
  for (const turn of dialogueTurns.value) {
    if (options.some((c) => c.id === turn.speakerId)) continue
    turn.speakerId = options[0]?.id || ''
  }
}

function ensureDialogueTurns () {
  if (!dialogueTurns.value.length) {
    dialogueTurns.value = [newDialogueTurn()]
  }
  syncDialogueSpeakerSelection()
}

watch(dialogueSpeakerOptions, () => {
  syncDialogueSpeakerSelection()
}, { deep: true })

watch(includeSpokenDialogue, (on) => {
  if (on) ensureDialogueTurns()
})

let refreshPromptTimer: ReturnType<typeof setTimeout> | null = null

async function loadPanelSceneContext () {
  const pre = panelPrefill.value
  const pid = startFrameBibleProjectId.value
  if (!pre?.sceneId || !pre?.shotId || !PB_ID.test(pid)) {
    panelScene.value = null
    panelShot.value = null
    return
  }
  const headers = authHeaders()
  if (!headers) return
  try {
    const [sceneRes, shotsRes] = await Promise.all([
      $fetch<{ scene: CreativeSceneListItem }>(`/api/projects/${pid}/scenes/${pre.sceneId}`, { headers }),
      $fetch<{ shots: CreativeShot[] }>(`/api/projects/${pid}/scenes/${pre.sceneId}/shots`, { headers })
    ])
    panelScene.value = {
      heading: sceneRes.scene.heading,
      summary: sceneRes.scene.summary
    }
    panelShot.value = shotsRes.shots.find(s => s.id === pre.shotId) || null
    applySceneDefaultCharacterSelection()
  } catch {
    panelScene.value = null
    panelShot.value = null
  }
}

function applySceneDefaultCharacterSelection () {
  if (isVideoEditPrefill(panelPrefill.value)) return
  if (initialSceneSelectionApplied.value || !panelShot.value || !projectCharacterRefs.value.length) return
  const inShot = findCharactersInShot(
    panelShot.value,
    projectCharacterRefs.value
  )
  suppressCastPromptRefresh.value = true
  selectedCharacterIds.value = inShot.map(c => c.id)
  suppressCastPromptRefresh.value = false
  initialSceneSelectionApplied.value = true
}

function panelPrefillFetchQuery (pre: VideoGenerationPrefill): Record<string, string> {
  const q: Record<string, string> = {
    sceneId: pre.sceneId || '',
    shotId: pre.shotId || '',
    applyProjectLook: applyProjectLook.value ? '1' : '0'
  }
  if (selectedCharacterIds.value.length) {
    q.characterIds = selectedCharacterIds.value.join(',')
  }
  return q
}

async function refreshPromptForSelectedCharacters () {
  const pre = panelPrefill.value
  const pid = startFrameBibleProjectId.value
  if (!pre?.sceneId || !pre?.shotId || !PB_ID.test(pid)) return
  const headers = authHeaders()
  if (!headers) return
  refreshingPromptForCast.value = true
  try {
    const res = await $fetch<VideoGenerationPrefill>(
      `/api/projects/${pid}/video-panel-prefill`,
      {
        query: panelPrefillFetchQuery(pre),
        headers
      }
    )
    suppressCastPromptRefresh.value = true
    prompt.value = res.prompt
    negativePrompt.value = (res.negativePrompt || '').trim()
    panelPrefill.value = {
      ...pre,
      characterIds: [...selectedCharacterIds.value],
      productionBibleContext: res.productionBibleContext ?? pre.productionBibleContext
    }
  } catch {
    // User may have cleared all cast — keep their selection.
  } finally {
    suppressCastPromptRefresh.value = false
    refreshingPromptForCast.value = false
  }
}

watch(selectedCharacterIds, () => {
  if (suppressCastPromptRefresh.value) return
  // Editing a saved clip — keep the restored prompt; don't rebuild from storyboard.
  if (isVideoEditPrefill(panelPrefill.value)) return
  const pre = panelPrefill.value
  if (!pre?.sceneId || !pre?.shotId) return
  if (refreshPromptTimer) clearTimeout(refreshPromptTimer)
  refreshPromptTimer = setTimeout(() => void refreshPromptForSelectedCharacters(), 400)
}, { deep: true })

watch(applyProjectLook, (on) => {
  if (suppressCastPromptRefresh.value) return
  if (isVideoEditPrefill(panelPrefill.value)) return
  const pre = panelPrefill.value
  if (pre?.sceneId && pre?.shotId && PB_ID.test(startFrameBibleProjectId.value)) {
    void refreshPromptForSelectedCharacters()
    return
  }
  if (!on) {
    suppressCastPromptRefresh.value = true
    prompt.value = stripProjectLookBlocksFromVideoPrompt(prompt.value)
    suppressCastPromptRefresh.value = false
  }
})

watch(projectCharacterRefs, () => {
  applySceneDefaultCharacterSelection()
})

watch(startFrameBibleProjectId, (pid, prev) => {
  if (pid === prev) return
  selectedLocationIds.value = []
  if (!pid) {
    selectedCharacterIds.value = []
    panelScene.value = null
    panelShot.value = null
    initialSceneSelectionApplied.value = false
    return
  }
  if (!panelPrefill.value?.sceneId) {
    panelScene.value = null
    panelShot.value = null
    initialSceneSelectionApplied.value = false
    if (!panelPrefill.value?.characterIds?.length) {
      selectedCharacterIds.value = []
    }
  }
})
const showCreateProject = ref(false)
const creatingProject = ref(false)
const createProjectError = ref('')
const createProjectForm = reactive({
  name: '',
  aspectRatio: '16:9' as ProjectAspectRatio
})

const pbProjects = computed(() =>
  projects.value.filter((p: CreativeProject) => PB_ID.test(p.id))
)

const selectedModelIdsList = computed(() => {
  const ids = showModelCompare
    ? [primaryModelId.value, ...compareModelIds.value]
    : [primaryModelId.value]
  return [...new Set(ids.filter(Boolean))]
})

const durationOptions = computed(() => {
  const selected = models.value.filter(m => selectedModelIdsList.value.includes(m.id))
  return videoToolDurationOptions(selected.length ? selected : models.value)
})

const exactDurationRange = computed(() => {
  const selected = models.value.filter(m => selectedModelIdsList.value.includes(m.id))
  const primary = selected.find(m => m.id === primaryModelId.value) || selected[0]
  return contiguousClipDurationRange(primary?.supportedDurations)
})

const durationHint = computed(() => {
  const range = exactDurationRange.value
  if (range) {
    return `Any whole second from ${range.min} to ${range.max}. Clips shorter than ${range.min}s are not available on this model.`
  }
  if (!durationOptions.value.includes(15) && !durationOptions.value.includes(30)) {
    return '15s and 30s need Seedance 2.0 / 2.5 (or another model that lists those lengths).'
  }
  if (durationSeconds.value === 30) {
    return '30s may not be available on all Seedance listings — other selected models snap to their closest length.'
  }
  if (durationSeconds.value === 15) {
    return '15s is supported by Seedance 2.0 / 2.5. Other selected models snap to their closest length.'
  }
  return ''
})

const resolutionOptions = computed(() => {
  const selected = models.value.filter(m => selectedModelIdsList.value.includes(m.id))
  return videoToolResolutionOptions(selected.length ? selected : models.value)
})

const resolutionHint = computed(() => {
  if (!resolutionOptions.value.includes('1080p')) {
    return '1080p is not listed for the selected model(s).'
  }
  if (resolution.value === '1080p') {
    const selected = models.value.filter(m => selectedModelIdsList.value.includes(m.id))
    const snaps = selected.filter((m) => {
      const list = m.supportedResolutions
      return Array.isArray(list) && list.length > 0 && !list.includes('1080p')
    })
    if (snaps.length) {
      return `${snaps.map(m => m.name).join(', ')} will generate at 720p.`
    }
    const seedance25 = selected.some(m =>
      m.id === 'bytedance/seedance-2.5' || m.id.toLowerCase().includes('seedance-2.5')
    )
    if (seedance25 && (data.value?.waveSpeedConfigured || data.value?.atlasCloudConfigured)) {
      const via = data.value?.waveSpeedConfigured ? 'WaveSpeed Turbo' : 'Atlas Cloud'
      return `1080p for Seedance 2.5 runs via ${via} (OpenRouter stays at 720p).`
    }
    return '1080p takes longer and costs more than 720p.'
  }
  return ''
})

watch(
  [durationOptions, exactDurationRange],
  () => {
    const range = exactDurationRange.value
    if (range) {
      const n = Math.floor(Number(durationSeconds.value))
      if (!Number.isFinite(n) || n < range.min) durationSeconds.value = range.min
      else if (n > range.max) durationSeconds.value = range.max
      else durationSeconds.value = n
      return
    }
    if (!durationOptions.value.includes(durationSeconds.value as VideoToolClipSeconds)) {
      const next = durationOptions.value.includes(10) ? 10 : durationOptions.value[0] || 5
      durationSeconds.value = next
    }
  },
  { immediate: true }
)

watch(
  resolutionOptions,
  (opts) => {
    if (!opts.includes(resolution.value)) {
      resolution.value = opts.includes('720p') ? '720p' : opts[0] || '720p'
    }
  },
  { immediate: true }
)

const primaryModel = computed(() =>
  models.value.find(m => m.id === primaryModelId.value)
)

const compareModelOptions = computed(() =>
  models.value.filter(m => m.id !== primaryModelId.value)
)

const hasModelSelected = computed(() => Boolean(primaryModelId.value))

const canContinueToPrompt = computed(() => {
  if (!hasModelSelected.value) return false
  if (isAuthenticated.value && saveToProject.value) {
    const pid = selectedProjectId.value.trim()
    if (!pid || !pbProjects.value.some(p => p.id === pid)) return false
  }
  return true
})

function goToSetupStep () {
  setupStepError.value = ''
  formStep.value = 'setup'
}

function goToPromptStep () {
  setupStepError.value = ''
  if (!hasModelSelected.value) {
    setupStepError.value = 'Select a video model to continue.'
    formStep.value = 'setup'
    return
  }
  if (isAuthenticated.value && saveToProject.value) {
    const pid = selectedProjectId.value.trim()
    if (!pid || !pbProjects.value.some(p => p.id === pid)) {
      setupStepError.value = 'Choose a project to save into, or uncheck save to project.'
      formStep.value = 'setup'
      return
    }
  }
  formStep.value = 'prompt'
}

function onFormSubmit () {
  if (formStep.value === 'setup') {
    goToPromptStep()
    return
  }
  return onSubmit()
}

watch(primaryModelId, (id) => {
  if (!id && formStep.value === 'prompt') {
    formStep.value = 'setup'
  }
})

const setupAccordionSummary = computed(() => {
  const parts: string[] = []
  parts.push(primaryModel.value?.name || 'No model selected')
  parts.push(aspectRatio.value)
  parts.push(resolution.value)
  parts.push(`${durationSeconds.value}s`)
  if (isAuthenticated.value && selectedProjectId.value) {
    const project = pbProjects.value.find(p => p.id === selectedProjectId.value)
    parts.push(project?.name || 'Project')
  } else if (!isAuthenticated.value) {
    parts.push('Not signed in')
  }
  if (compareModelIds.value.length) {
    parts.push(`+${compareModelIds.value.length} compare`)
  }
  return parts.join(' · ')
})

function syncSelectedProjectFromPin () {
  const pin = pinnedProjectId.value.trim()
  if (!pin || !PB_ID.test(pin)) return
  if (pbProjects.value.some(p => p.id === pin)) {
    selectedProjectId.value = pin
    return
  }
  pinnedProjectId.value = ''
}

function dropStaleSelectedProject () {
  const id = selectedProjectId.value.trim()
  if (!id || !PB_ID.test(id)) return
  if (pbProjects.value.length && !pbProjects.value.some(p => p.id === id)) {
    selectedProjectId.value = pbProjects.value[0]?.id || ''
    if (pinnedProjectId.value === id) pinnedProjectId.value = ''
  }
}

watch([pbProjects, clientReady], () => {
  dropStaleSelectedProject()
  if (pinnedProjectId.value) {
    syncSelectedProjectFromPin()
    return
  }
  hydrateVideoGenerationPrefs()
  if (!selectedProjectId.value && pbProjects.value.length && prefsHydrated.value) {
    selectedProjectId.value = pbProjects.value[0].id
  }
}, { immediate: true })

function hydrateVideoGenerationPrefs () {
  if (!import.meta.client) return
  const prefs = readVideoGenerationPrefs()

  if (!pinnedProjectId.value && prefs.projectId && PB_ID.test(prefs.projectId)) {
    if (!pbProjects.value.length || pbProjects.value.some(p => p.id === prefs.projectId)) {
      selectedProjectId.value = prefs.projectId
      saveToProject.value = true
    }
  }

  if (!modelsPrefsHydrated.value && models.value.length) {
    const seedanceDefault =
      models.value.find(m => m.id === 'bytedance/seedance-2.5')?.id ||
      models.value.find(m => m.id.startsWith('bytedance/seedance'))?.id ||
      ''
    const prefPrimary = prefs.primaryModelId
      ? normalizeVideoModelToOpenRouter(prefs.primaryModelId)
      : ''
    const validPrimary =
      prefPrimary && models.value.some(m => m.id === prefPrimary)
        ? prefPrimary
        : seedanceDefault || models.value[0]?.id || ''
    if (validPrimary) {
      primaryModelId.value = validPrimary
    }
    if (showModelCompare && prefs.compareModelIds?.length) {
      compareModelIds.value = prefs.compareModelIds
        .map(id => normalizeVideoModelToOpenRouter(id))
        .filter(id => id !== primaryModelId.value && models.value.some(m => m.id === id))
    } else {
      compareModelIds.value = []
    }
    modelsPrefsHydrated.value = true
  }

  if (!prefillApplied.value && !boot?.aspectRatio) {
    const ar = parseVideoGenerationAspectRatio(prefs.aspectRatio)
    if (ar) aspectRatio.value = ar
  }
  if (!prefillApplied.value && !boot?.durationSeconds) {
    const dur = parseVideoGenerationDurationSeconds(prefs.durationSeconds)
    if (dur) durationSeconds.value = dur
  }
  if (!prefillApplied.value) {
    const res = parseVideoGenerationResolution(prefs.resolution)
    if (res) resolution.value = res
  }
  if (prefs.applyProjectLook === false) applyProjectLook.value = false
  else if (prefs.applyProjectLook === true) applyProjectLook.value = true

  if (modelsPrefsHydrated.value && (primaryModelId.value || !models.value.length)) {
    prefsHydrated.value = true
  }
}

watch(models, () => {
  hydrateVideoGenerationPrefs()
}, { immediate: true })

function persistVideoGenerationPrefs () {
  if (!import.meta.client) return
  writeVideoGenerationPrefs({
    primaryModelId: primaryModelId.value || undefined,
    compareModelIds: compareModelIds.value.length ? [...compareModelIds.value] : undefined,
    projectId:
      selectedProjectId.value && PB_ID.test(selectedProjectId.value)
        ? selectedProjectId.value
        : undefined,
    aspectRatio: aspectRatio.value,
    durationSeconds: durationSeconds.value,
    resolution: resolution.value,
    applyProjectLook: applyProjectLook.value
  })
}

watch(
  [
    primaryModelId,
    compareModelIds,
    selectedProjectId,
    aspectRatio,
    durationSeconds,
    resolution,
    applyProjectLook
  ],
  persistVideoGenerationPrefs,
  { deep: true }
)

watch(primaryModelId, (id) => {
  compareModelIds.value = compareModelIds.value.filter(mid => mid !== id)
  const m = models.value.find(x => x.id === id)
  if (!m?.generateAudio) {
    includeSpokenDialogue.value = false
    includeAmbientSound.value = false
  }
})

watch(durationSeconds, (next, prev) => {
  if (prev == null || Number(next) === Number(prev)) return
  timelineKeyframes.value = rescaleTimelineKeyframes(
    timelineKeyframes.value,
    Number(prev),
    Number(next)
  )
})

function openCreateProjectModal () {
  createProjectForm.name = ''
  createProjectForm.aspectRatio = aspectRatio.value
  createProjectError.value = ''
  showCreateProject.value = true
}

function closeCreateProjectModal () {
  if (creatingProject.value) return
  showCreateProject.value = false
}

async function submitCreateProject () {
  createProjectError.value = ''
  const token = getAuthToken()
  if (!token) {
    createProjectError.value = 'Sign in to create a cloud project.'
    return
  }
  const displayName = createProjectForm.name.trim() || 'New project'
  const projectAspect = createProjectForm.aspectRatio
  const goal = projectAspect === '9:16' ? 'social' : 'film'
  creatingProject.value = true
  try {
    const res = await $fetch<{ project: CreativeProject }>('/api/projects/create', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: {
        name: displayName,
        aspectRatio: projectAspect,
        goal,
        workflowMode: 'idea'
      }
    })
    writeSessionWorkflow(res.project.id, res.project.workflowMode || 'idea')
    registerImportedProject(res.project)
    selectedProjectId.value = res.project.id
    saveToProject.value = true
    aspectRatio.value = projectAspect
    showCreateProject.value = false
    toast.showToast(`“${res.project.name}” created and selected.`, 'success')
  } catch (e: unknown) {
    createProjectError.value = formatApiFetchError(e, 'Could not create project.')
  } finally {
    creatingProject.value = false
  }
}

function applyVideoGenerationPrefill (p: VideoGenerationPrefill) {
  panelPrefill.value = p
  prompt.value = p.prompt.trim()
  negativePrompt.value = (p.negativePrompt || '').trim()
  const editingClip = isVideoEditPrefill(p)
  timelineKeyframes.value = seedTimelineFromStartEnd({
    durationSeconds: durationSeconds.value,
    startFrameUrl: p.startFrameUrl
      ? appendPlaybackAccessToken(p.startFrameUrl.trim(), getAuthToken())
      : editingClip ? null : startFrameUrl.value,
    endFrameUrl: p.endFrameUrl
      ? appendPlaybackAccessToken(p.endFrameUrl.trim(), getAuthToken())
      : null
  })
  if (p.aspectRatio) aspectRatio.value = p.aspectRatio
  if (typeof p.durationSeconds === 'number') {
    const dur = parseVideoGenerationDurationSeconds(p.durationSeconds)
    if (dur) durationSeconds.value = dur
  }
  if (p.resolution) {
    const res = parseVideoGenerationResolution(p.resolution)
    if (res) resolution.value = res
  }
  if (p.modelId?.trim()) {
    primaryModelId.value = p.modelId.trim()
  }
  if (p.saveToProject !== undefined) saveToProject.value = p.saveToProject
  if (p.projectId && PB_ID.test(p.projectId)) {
    pinnedProjectId.value = p.projectId
    selectedProjectId.value = p.projectId
    saveToProject.value = true
    syncSelectedProjectFromPin()
  }
  suppressCastPromptRefresh.value = true
  selectedCharacterIds.value = (p.characterIds || []).filter(id => PB_ID.test(id))
  suppressCastPromptRefresh.value = false
  selectedLocationIds.value = p.locationId && PB_ID.test(p.locationId) ? [p.locationId] : []
  includeSpokenDialogue.value = p.includeSpokenDialogue === true
  includeAmbientSound.value = p.includeAmbientSound === true
  ambientSoundPrompt.value = (p.ambientSoundPrompt || '').trim()
  if (p.dialogueTurns?.length) {
    dialogueTurns.value = p.dialogueTurns.map((t) =>
      newDialogueTurn({
        speakerId: (t.speakerId || '').trim(),
        line: (t.line || '').trim(),
        tone: (t.tone || 'neutral').trim() || 'neutral'
      })
    )
    if (!dialogueTurns.value.length) dialogueTurns.value = [newDialogueTurn()]
    if (dialogueTurns.value.some((t) => t.line.trim())) {
      includeSpokenDialogue.value = true
    }
  } else if (isVideoEditPrefill(p)) {
    dialogueTurns.value = [newDialogueTurn()]
  }
  if (isVideoEditPrefill(p)) {
    initialSceneSelectionApplied.value = true
  } else if (p.sceneId && p.shotId) {
    // Re-resolve from the shot beat so a full-cast prefill does not stick.
    initialSceneSelectionApplied.value = false
  }
  if (p.sceneId && p.shotId) {
    void loadPanelSceneContext()
  }
  const label = (p.shotTitle || '').trim()
  if (isVideoEditPrefill(p)) {
    prefillBanner.value = p.promptMayBeTruncated
      ? `Editing a project clip — older saves only kept a short title. Expand the prompt, fix frames/cast, then generate. You’ll choose Keep both or Replace.`
      : `Editing a project clip — prompt and settings restored. Confirm setup, adjust anything you need, then generate. You’ll choose Keep both or Replace.`
  } else {
    prefillBanner.value = label
      ? `Opened from project storyboard — “${label}”. Prompt and frames are prefilled; confirm setup, then continue to the prompt.`
      : 'Opened from a project panel — prompt and frames are prefilled; confirm setup, then continue to the prompt.'
  }
  formStep.value = 'setup'
}

function stripPanelQueryFromRoute () {
  if (!import.meta.client) return
  // Keep projectId / editAssetId / sceneId / shotId — they are part of the page key.
  // Stripping them remounts the page and wipes the restored Edit form.
}

async function loadPickerScenes () {
  pickerScenes.value = []
  pickerShots.value = []
  pickerError.value = ''
  const pid = selectedProjectId.value.trim()
  if (!PB_ID.test(pid) || !isAuthenticated.value) return
  const token = getAuthToken()
  if (!token) return
  loadingPickerScenes.value = true
  try {
    const res = await $fetch<{ scenes: CreativeSceneListItem[] }>(
      `/api/projects/${pid}/scenes`,
      { headers: { Authorization: `Bearer ${token}` } }
    )
    pickerScenes.value = res.scenes || []
    if (pickerSceneId.value && !pickerScenes.value.some((s) => s.id === pickerSceneId.value)) {
      pickerSceneId.value = ''
      pickerShotId.value = ''
    }
    if (pickerSceneId.value) {
      await loadPickerShots()
    }
  } catch (e: unknown) {
    pickerError.value = formatApiFetchError(e, 'Could not load scenes')
  } finally {
    loadingPickerScenes.value = false
  }
}

async function loadPickerShots () {
  pickerShots.value = []
  pickerError.value = ''
  const pid = selectedProjectId.value.trim()
  const sid = pickerSceneId.value.trim()
  if (!PB_ID.test(pid) || !sid) return
  const token = getAuthToken()
  if (!token) return
  loadingPickerShots.value = true
  try {
    const res = await $fetch<{ shots: CreativeShot[] }>(
      `/api/projects/${pid}/scenes/${sid}/shots`,
      { headers: { Authorization: `Bearer ${token}` } }
    )
    pickerShots.value = res.shots || []
    if (pickerShotId.value && !pickerShots.value.some((s) => s.id === pickerShotId.value)) {
      pickerShotId.value = ''
    }
  } catch (e: unknown) {
    pickerError.value = formatApiFetchError(e, 'Could not load shots')
  } finally {
    loadingPickerShots.value = false
  }
}

async function onPickerSceneChange () {
  pickerShotId.value = ''
  pickerError.value = ''
  await loadPickerShots()
}

async function onPickerShotChange () {
  pickerError.value = ''
  const pid = selectedProjectId.value.trim()
  const sid = pickerSceneId.value.trim()
  const shid = pickerShotId.value.trim()
  if (!PB_ID.test(pid) || !sid || !shid) return

  // Remount via page key so deep-link + prefill path matches Storyboard → Video.
  await navigateTo({
    path: '/tools/video-generation',
    query: {
      projectId: pid,
      sceneId: sid,
      shotId: shid
    }
  })
}

async function fetchPanelPrefillFromApi (): Promise<boolean> {
  if (!hasPanelDeepLink.value || prefillApplied.value || !import.meta.client) return false

  await initAuth()
  const token = getAuthToken()
  if (!token) return false

  loadingPanelPrefill.value = true
  pickerError.value = ''
  try {
    const res = await $fetch<VideoGenerationPrefill>(
      `/api/projects/${panelProjectId.value}/video-panel-prefill`,
      {
        query: {
          sceneId: panelSceneId.value,
          shotId: panelShotId.value,
          applyProjectLook: applyProjectLook.value ? '1' : '0'
        },
        headers: { Authorization: `Bearer ${token}` }
      }
    )
    applyVideoGenerationPrefill(res)
    prefillApplied.value = true
    pickerSceneId.value = panelSceneId.value
    pickerShotId.value = panelShotId.value
    clearVideoGenerationPanelPrefill()
    stripPanelQueryFromRoute()
    return true
  } catch (e: unknown) {
    const msg = formatApiFetchError(
      e,
      'Could not load panel — generate start and end frames on Storyboard first.'
    )
    pickerError.value = msg
    if (!prefillApplied.value) {
      toast.showToast(msg, 'error')
    }
    return false
  } finally {
    loadingPanelPrefill.value = false
  }
}

function tryApplyStashedPrefill (): boolean {
  if (prefillApplied.value || !import.meta.client) return false
  const payload = stashedPanelPrefill() || boot
  if (!payload) return false
  if (
    !payload.prompt?.trim() &&
    !payload.startFrameUrl?.trim() &&
    !payload.endFrameUrl?.trim() &&
    !payload.replaceAssetId?.trim()
  ) {
    return false
  }
  applyVideoGenerationPrefill(payload)
  prefillApplied.value = true
  clearVideoGenerationPanelPrefill()
  stripPanelQueryFromRoute()
  return true
}

onMounted(async () => {
  await initAuth()
  if (prefillApplied.value && panelPrefill.value) {
    const pre = panelPrefill.value
    timelineKeyframes.value = seedTimelineFromStartEnd({
      durationSeconds: durationSeconds.value,
      startFrameUrl: pre.startFrameUrl?.trim()
        ? appendPlaybackAccessToken(pre.startFrameUrl.trim(), getAuthToken())
        : null,
      endFrameUrl: pre.endFrameUrl?.trim()
        ? appendPlaybackAccessToken(pre.endFrameUrl.trim(), getAuthToken())
        : null
    })
  }
  if (!tryApplyStashedPrefill() && hasPanelDeepLink.value) {
    await fetchPanelPrefillFromApi()
  }
  if (panelPrefill.value?.sceneId && panelPrefill.value?.shotId) {
    void loadPanelSceneContext()
  }
  if (isAuthenticated.value && clientReady.value) {
    void loadServerProjects().then(() => {
      syncSelectedProjectFromPin()
    })
  }
})

watch(
  hasPanelDeepLink,
  (ready) => {
    if (!ready || prefillApplied.value || !import.meta.client) return
    if (tryApplyStashedPrefill()) return
    void fetchPanelPrefillFromApi()
  },
  { immediate: true }
)

watch(isAuthenticated, (v) => {
  if (v && hasPanelDeepLink.value && !prefillApplied.value) {
    if (tryApplyStashedPrefill()) return
    void fetchPanelPrefillFromApi()
  }
  if (v) {
    void loadServerProjects().then(() => {
      syncSelectedProjectFromPin()
    })
  }
})

const hasAnySlot = computed(() => Object.keys(slotByModel).length > 0)

const successfulResults = computed(() =>
  selectedModelIdsList.value
    .filter(id => slotByModel[id]?.status === 'done' && slotByModel[id]?.playbackUrl)
    .map(id => ({
      modelId: id,
      modelName: models.value.find(m => m.id === id)?.name || id,
      playbackUrl: slotByModel[id]!.playbackUrl!,
      assetId: slotByModel[id]?.assetId
    }))
)

const failedResults = computed(() =>
  selectedModelIdsList.value
    .filter(id => slotByModel[id]?.status === 'error')
    .map(id => ({
      modelId: id,
      modelName: models.value.find(m => m.id === id)?.name || id,
      error: slotByModel[id]?.error || 'Generation failed'
    }))
)

const generatingSubLabel = computed(() => {
  const total = selectedModelIdsList.value.length
  if (!total) return `${resolution.value} · starting…`
  return `${resolution.value} · finished ${doneCount.value} of ${total} model${total === 1 ? '' : 's'}…`
})

const qualityStatusLine = computed(() => {
  const format = `${resolution.value} · ${aspectRatio.value} · ${durationSeconds.value}s`
  if (uiPhase.value === 'generating') return `Generating at ${format}`
  if (uiPhase.value === 'complete') return `Generated at ${format}`
  return `This run will generate at ${format}`
})

const isEditingExistingClip = computed(() => isVideoEditPrefill(panelPrefill.value))

const showSceneShotPicker = computed(() =>
  Boolean(
    isAuthenticated.value &&
    saveToProject.value &&
    selectedProjectId.value &&
    PB_ID.test(selectedProjectId.value) &&
    !isEditingExistingClip.value
  )
)

watch(showSceneShotPicker, (show) => {
  if (show) void loadPickerScenes()
}, { immediate: true })

watch(selectedProjectId, (pid, prev) => {
  if (!showSceneShotPicker.value) return
  if (prev && pid !== prev) {
    const routePid =
      typeof route.query.projectId === 'string' ? route.query.projectId.trim() : ''
    if (pid.trim() !== routePid) {
      pickerSceneId.value = ''
      pickerShotId.value = ''
      pickerError.value = ''
    }
  }
  void loadPickerScenes()
})

const keepButtonLabel = computed(() => {
  if (isEditingExistingClip.value) {
    return 'Keep both & open videos'
  }
  if (selectedProjectId.value && (saveToProject.value || panelPrefill.value?.projectId)) {
    return 'Keep clip & open dashboard'
  }
  return 'Keep clip'
})

const selectedPlaybackUrl = computed(() => {
  const pick = selectedKeepModelId.value || successfulResults.value[0]?.modelId
  return successfulResults.value.find(r => r.modelId === pick)?.playbackUrl || ''
})

function modelSupportsLastFrame (m: VideoModel | undefined): boolean {
  if (!m) return false
  const frames = m.supportedFrameImages
  if (Array.isArray(frames) && frames.length) {
    return frames.includes('last_frame')
  }
  // Unknown catalog entry — allow end frame for known families that support it.
  const id = m.id.toLowerCase()
  return (
    id.startsWith('google/veo') ||
    id.startsWith('kwaivgi/kling') ||
    id.startsWith('bytedance/seedance') ||
    id === 'alibaba/wan-2.7'
  )
}

const anySelectedSupportsNegative = computed(() =>
  selectedModelIdsList.value.some(
    id => models.value.find(m => m.id === id)?.supportsNegativePrompt === true
  )
)

const anySelectedSupportsAudio = computed(() =>
  selectedModelIdsList.value.some(
    id => models.value.find(m => m.id === id)?.generateAudio === true
  )
)

const anySelectedSupportsEndFrame = computed(() =>
  selectedModelIdsList.value.some(id => modelSupportsLastFrame(models.value.find(m => m.id === id)))
)

const selectedLastFrameModels = computed(() =>
  selectedModelIdsList.value
    .map(id => models.value.find(m => m.id === id))
    .filter((m): m is VideoModel => Boolean(m) && modelSupportsLastFrame(m))
)

const selectedNonLastFrameModels = computed(() =>
  selectedModelIdsList.value
    .map(id => models.value.find(m => m.id === id))
    .filter((m): m is VideoModel => Boolean(m) && !modelSupportsLastFrame(m))
)

const endFrameCompatibilityWarn = computed(() =>
  Boolean(endFrameUrl.value && selectedModelIdsList.value.length && !selectedLastFrameModels.value.length)
)

const endFrameCompatibilityHint = computed(() => {
  if (!anySelectedSupportsEndFrame.value) return ''
  if (!endFrameUrl.value) {
    return 'Tip: fill the end beat for models that support Start + end frame locking.'
  }
  if (!selectedModelIdsList.value.length) {
    return 'End beat is set — choose a model that supports last-frame lock.'
  }
  if (!selectedLastFrameModels.value.length) {
    const names = selectedNonLastFrameModels.value.map(m => m.name).join(', ')
    return `End beat won’t lock as a last frame — ${names || 'the selected model(s)'} only support a starting frame. It still guides the prompt.`
  }
  if (selectedNonLastFrameModels.value.length) {
    const ok = selectedLastFrameModels.value.map(m => m.name).join(', ')
    const skip = selectedNonLastFrameModels.value.map(m => m.name).join(', ')
    return `End beat locks last frame for ${ok}. Prompt-only for ${skip}.`
  }
  return 'End beat will lock the last frame on the selected model(s).'
})

const generatedAudioModelWarning = computed(() => {
  const wantsAudio = includeSpokenDialogue.value || includeAmbientSound.value
  if (!wantsAudio || !selectedModelIdsList.value.length) return ''
  const picked = selectedModelIdsList.value
    .map(id => models.value.find(m => m.id === id))
    .filter(Boolean) as VideoModel[]
  const withoutAudio = picked.filter(m => m.generateAudio !== true)
  if (!withoutAudio.length) return ''
  const kind = includeSpokenDialogue.value && includeAmbientSound.value
    ? 'dialogue and ambient sound'
    : includeSpokenDialogue.value
      ? 'spoken dialogue'
      : 'ambient sound'
  if (withoutAudio.length === picked.length) {
    return `None of your selected models are marked for native audio — try Wan 2.7, Seedance 1.5 Pro, or Veo 3.1, or turn off ${kind} for silent clips.`
  }
  return `${withoutAudio.map(m => m.name).join(', ')} may not synthesize ${kind} — prefer models with the Audio badge.`
})

const wantsGeneratedAudio = computed(
  () => includeSpokenDialogue.value || includeAmbientSound.value
)

const negativeDeliveryHint = computed(() => {
  const neg = negativePrompt.value.trim()
  if (!neg || !selectedModelIdsList.value.length) return ''
  const picked = selectedModelIdsList.value
    .map(id => models.value.find(m => m.id === id))
    .filter(Boolean) as VideoModel[]
  const native = picked.filter(m => m.supportsNegativePrompt === true)
  const fallback = picked.filter(m => m.supportsNegativePrompt !== true)
  if (native.length && !fallback.length) {
    return 'Selected models receive this as a native negative prompt (not mixed into the main prompt).'
  }
  if (!native.length && fallback.length) {
    return 'Selected models do not support native negatives — your avoid list is saved but not sent to these models (embedding exclusions in the prompt causes inverted results). Prefer Veo or Wan models with the Negatives badge.'
  }
  if (native.length && fallback.length) {
    return `${native.map(m => m.name).join(', ')} use native negatives; ${fallback.map(m => m.name).join(', ')} ignore the avoid list (no native support).`
  }
  return ''
})

function resolvedGenerationPrompt (): string {
  const withAudio = resolveVideoGenerationUserPrompt({
    prompt: prompt.value,
    includeSpokenDialogue: includeSpokenDialogue.value,
    dialogueTurns: resolvedDialogueTurns(),
    voiceLocks: voiceLocksForShot(),
    ambientSoundPrompt: ambientSoundPrompt.value,
    includeAmbientSound: includeAmbientSound.value
  })
  return appendKeyframeTimelineGuidance(
    withAudio,
    timelineKeyframes.value,
    durationSeconds.value
  )
}

const dialogueTurnsReady = computed(() => {
  const turns = resolvedDialogueTurns()
  if (!turns.length) return false
  if (!dialogueSpeakerOptions.value.length) return true
  return turns.every((t) => Boolean(t.speakerId))
})

const canSubmit = computed(() =>
  uiPhase.value === 'form' &&
  formStep.value === 'prompt' &&
  !generating.value &&
  !loadingPanelPrefill.value &&
  hasModelSelected.value &&
  prompt.value.trim().length > 0 &&
  !pending.value &&
  (!includeSpokenDialogue.value || dialogueTurnsReady.value) &&
  (!saveToProject.value || (selectedProjectId.value && pbProjects.value.some(p => p.id === selectedProjectId.value)))
)

function playbackSrc (url: string): string {
  void authTokenState.value
  return appendPlaybackAccessToken(url, getAuthToken())
}

function authHeaders (): Record<string, string> | null {
  const token = getAuthToken()
  if (!token) return null
  return { Authorization: `Bearer ${token}` }
}

function clipTitle (): string {
  const fromPanel = (panelPrefill.value?.shotTitle || '').trim()
  if (fromPanel) return `${fromPanel} — video`.slice(0, 500)
  const base = prompt.value.trim().slice(0, 80) || 'Generated clip'
  return `${base} — video`.slice(0, 500)
}

function downloadFilenameForResult (result?: { modelName?: string }): string {
  const base = sanitizeDownloadFilename(clipTitle())
  const model = result?.modelName ? sanitizeDownloadFilename(result.modelName) : 'clip'
  return `${base}-${model}`
}

async function downloadClip (playbackUrl: string, result?: { modelName?: string }) {
  if (!playbackUrl || downloadingClip.value) return
  downloadingClip.value = true
  try {
    const src = playbackSrc(playbackUrl)
    const token = getAuthToken()
    const headers = token ? { Authorization: `Bearer ${token}` } : undefined
    await downloadMediaFile({
      url: src,
      filename: downloadFilenameForResult(result),
      headers
    })
    toast.showToast('Download started.', 'success')
  } catch (e: unknown) {
    toast.showToast(formatApiFetchError(e, 'Could not download clip.'), 'error')
  } finally {
    downloadingClip.value = false
  }
}

async function downloadSelectedClip () {
  const pick = selectedKeepModelId.value || successfulResults.value[0]?.modelId
  const kept = successfulResults.value.find(r => r.modelId === pick)
  if (!kept?.playbackUrl) return
  await downloadClip(kept.playbackUrl, kept)
}

/** Save seed frames into the project library so Edit can restore them later. */
async function persistSeedFrameForRegen (opts: {
  projectId: string
  frameUrl: string | null | undefined
  role: 'start' | 'end'
  headers: Record<string, string>
}): Promise<string | null> {
  const raw = (opts.frameUrl || '').trim()
  if (!raw) return null
  const cleaned = stripPlaybackAccessToken(raw)
  if (isDurableVideoFrameUrl(cleaned)) return cleaned

  try {
    const res = await $fetch<{ asset?: { id?: string } }>(
      `/api/projects/${opts.projectId}/assets/ingest-from-url`,
      {
        method: 'POST',
        headers: { ...opts.headers, 'Content-Type': 'application/json' },
        body: {
          url: cleaned.startsWith('/') ? cleaned : raw,
          kind: 'other',
          title: `${clipTitle().slice(0, 80)} — ${opts.role} frame`.slice(0, 500),
          notes: `Seed ${opts.role} frame saved for video re-edit.`,
          metadata: {
            source: 'video_seed_frame',
            seed_role: opts.role
          }
        }
      }
    )
    const id = res.asset?.id
    if (!id) return null
    return projectAssetMediaPath(opts.projectId, id)
  } catch {
    return isDurableVideoFrameUrl(cleaned) ? cleaned : null
  }
}

async function runOneModel (modelId: string) {
  const model = models.value.find(m => m.id === modelId)
  slotByModel[modelId] = { status: 'loading' }
  try {
    const { videoUrl } = await generateOpenRouterVideo({
      prompt: resolvedGenerationPrompt(),
      model: modelId,
      aspectRatio: aspectRatio.value,
      resolution: resolution.value,
      durationSeconds: durationSeconds.value,
      frameImageUrl: startFrameUrl.value || undefined,
      lastFrameImageUrl:
        modelSupportsLastFrame(model) && endFrameUrl.value
          ? endFrameUrl.value
          : undefined,
      guideFrameUrls: guideFrameUrls.value.length ? guideFrameUrls.value : undefined,
      referenceImageUrls: castVideoReferences.value.map((c) => c.imageUrl),
      characterReferences: castVideoReferences.value,
      supportedDurations: model?.supportedDurations,
      supportedResolutions: model?.supportedResolutions,
      generateAudio: wantsGeneratedAudio.value,
      includeSpokenDialogue: includeSpokenDialogue.value,
      includeAmbientSound: includeAmbientSound.value,
      negativePrompt: negativePrompt.value.trim() || undefined
    })

    let playbackUrl = videoUrl
    const headers = authHeaders()

    if (saveToProject.value && selectedProjectId.value && headers) {
      const pre = panelPrefill.value
      const [persistedStart, persistedEnd] = await Promise.all([
        persistSeedFrameForRegen({
          projectId: selectedProjectId.value,
          frameUrl: startFrameUrl.value,
          role: 'start',
          headers
        }),
        persistSeedFrameForRegen({
          projectId: selectedProjectId.value,
          frameUrl: endFrameUrl.value,
          role: 'end',
          headers
        })
      ])
      // Prefer durable project media paths for future Edit restores.
      if (persistedStart) {
        setTimelineAnchorFrame('start', appendPlaybackAccessToken(persistedStart, getAuthToken()))
      }
      if (persistedEnd) {
        setTimelineAnchorFrame('end', appendPlaybackAccessToken(persistedEnd, getAuthToken()))
      }
      const regen = buildVideoRegenerationMetadata({
        userPrompt: prompt.value,
        characterIds: effectiveCharacterIds.value.length
          ? effectiveCharacterIds.value
          : pre?.characterIds,
        startFrameUrl: persistedStart || startFrameUrl.value,
        endFrameUrl: persistedEnd || endFrameUrl.value,
        locationId: effectiveLocationId.value || undefined,
        locationName: (
          projectLocationRefs.value.find((l) => l.id === effectiveLocationId.value)?.name || ''
        ),
        negativePrompt: negativePrompt.value,
        dialogueTurns: includeSpokenDialogue.value
          ? resolvedDialogueTurns().map((t) => ({
              speaker_id: t.speakerId || undefined,
              speaker_name: (t.speakerName || '').slice(0, 200) || undefined,
              line: t.line.slice(0, 500),
              tone: (t.tone || '').slice(0, 80) || undefined
            }))
          : undefined,
        ambientSoundPrompt: ambientSoundPrompt.value,
        includeSpokenDialogue: includeSpokenDialogue.value,
        includeAmbientSound: includeAmbientSound.value,
        aspectRatio: aspectRatio.value,
        durationSeconds: durationSeconds.value,
        resolution: resolution.value,
        modelId
      })
      const baseMetadata: Record<string, unknown> = {
        ...regen,
        model_id: modelId,
        source: pre?.source || 'standalone_video_tool',
        aspect_ratio: aspectRatio.value,
        resolution: resolution.value,
        duration_seconds: durationSeconds.value,
        generate_audio: wantsGeneratedAudio.value,
        include_spoken_dialogue: includeSpokenDialogue.value,
        include_ambient_sound: includeAmbientSound.value,
        ...(includeSpokenDialogue.value && resolvedDialogueTurns().length
          ? {
              dialogue_turns: resolvedDialogueTurns().map((t) => ({
                speaker_id: t.speakerId || undefined,
                speaker_name: (t.speakerName || '').slice(0, 200) || undefined,
                line: t.line.slice(0, 500),
                tone: (t.tone || '').slice(0, 80) || undefined
              })),
              // Keep first-line fields for older readers / filters.
              dialogue_line: resolvedDialogueTurns().map((t) => {
                const who = t.speakerName || 'Speaker'
                return `${who}: ${t.line}`
              }).join(' / ').slice(0, 2000),
              ...(resolvedDialogueTurns()[0]?.speakerId
                ? { dialogue_speaker_id: resolvedDialogueTurns()[0]!.speakerId }
                : {}),
              ...(resolvedDialogueTurns()[0]?.speakerName
                ? { dialogue_speaker_name: resolvedDialogueTurns()[0]!.speakerName.slice(0, 200) }
                : {})
            }
          : {}),
        ...(includeAmbientSound.value && ambientSoundPrompt.value.trim()
          ? { ambient_sound_prompt: ambientSoundPrompt.value.trim() }
          : {}),
        ...(negativePrompt.value.trim()
          ? { negative_prompt: negativePrompt.value.trim().slice(0, 4000) }
          : {}),
        ...(pre?.sceneId ? { scene_id: pre.sceneId } : {}),
        ...(pre?.shotId ? { shot_id: pre.shotId } : {}),
        ...(pre?.replaceAssetId ? { replaced_from_asset_id: pre.replaceAssetId } : {}),
        ...(effectiveLocationId.value
          ? {
              location_id: effectiveLocationId.value,
              location_name: (
                projectLocationRefs.value.find((l) => l.id === effectiveLocationId.value)?.name || ''
              ).slice(0, 200)
            }
          : {})
      }
      const metadata = mergeGenerationObservabilityIntoMetadata(
        baseMetadata,
        buildGenerationObservability({
          generationPath: pre?.source === 'project_video_panel'
            ? GENERATION_PATH.PROJECT_VIDEO_PANEL
            : pre?.source === 'project_generated_videos_edit'
              ? GENERATION_PATH.VIDEO_GENERATION
              : GENERATION_PATH.VIDEO_GENERATION,
          projectId: selectedProjectId.value,
          sceneId: pre?.sceneId,
          shotId: pre?.shotId,
          characterIds: effectiveCharacterIds.value.length
            ? effectiveCharacterIds.value
            : pre?.characterIds,
          model: modelId,
          provider: 'openrouter',
          promptForHash: resolvedGenerationPrompt(),
          bibleContext: pre?.productionBibleContext ?? null
        })
      )
      const asset = await saveVideoToProjectLibrary({
        projectId: selectedProjectId.value,
        remoteUrl: videoUrl,
        title: clipTitle(),
        notes: videoAssetNotesFromPrompt(prompt.value) || (
          pre?.source === 'project_video_panel'
            ? 'Generated from project Storyboard via Video tools.'
            : 'Generated from Video tools (standalone).'
        ),
        metadata,
        headers
      })
      if (asset?.id) {
        playbackUrl = playbackUrlForProjectVideoAsset(selectedProjectId.value, asset.id)
        slotByModel[modelId] = {
          status: 'done',
          playbackUrl,
          assetId: asset.id
        }
      } else {
        toast.showToast(
          'Video rendered but saving to your library failed — clip may not play in-browser without saving.',
          'warning'
        )
        slotByModel[modelId] = { status: 'done', playbackUrl }
      }
    } else {
      slotByModel[modelId] = { status: 'done', playbackUrl }
    }

    doneCount.value += 1
  } catch (e: unknown) {
    slotByModel[modelId] = {
      status: 'error',
      error: formatApiFetchError(e, 'Generation failed')
    }
    doneCount.value += 1
  }
}

async function deleteRunAssets (assetIds: string[]) {
  const pid = selectedProjectId.value.trim()
  const headers = authHeaders()
  if (!pid || !headers || !assetIds.length) return
  await Promise.all(
    assetIds.map(id =>
      $fetch(`/api/projects/${pid}/assets/${id}`, { method: 'DELETE', headers }).catch(() => {})
    )
  )
}

function resetGenerationRun () {
  for (const id of selectedModelIdsList.value) {
    delete slotByModel[id]
  }
  doneCount.value = 0
  selectedKeepModelId.value = ''
  uiPhase.value = 'form'
}

async function discardRunAndRetry () {
  discardingRun.value = true
  try {
    const ids = successfulResults.value.map(r => r.assetId).filter(Boolean) as string[]
    await deleteRunAssets(ids)
    resetGenerationRun()
    formStep.value = 'prompt'
    toast.showToast('Clips discarded. Adjust your prompt and generate again.', 'info')
  } finally {
    discardingRun.value = false
  }
}

async function finishEditAndOpenVideos (message: string) {
  const pid = selectedProjectId.value.trim() || panelPrefill.value?.projectId || ''
  toast.showToast(message, 'success')
  if (pid && PB_ID.test(pid)) {
    await navigateTo(`/projects/${pid}/video`)
    return
  }
  resetGenerationRun()
}

async function keepClipAndContinue () {
  const pick = selectedKeepModelId.value || successfulResults.value[0]?.modelId
  const kept = successfulResults.value.find(r => r.modelId === pick)
  if (!kept?.playbackUrl) return

  keepingClip.value = true
  try {
    const discardIds = successfulResults.value
      .filter(r => r.modelId !== pick && r.assetId)
      .map(r => r.assetId!)
    await deleteRunAssets(discardIds)

    if (isEditingExistingClip.value) {
      await finishEditAndOpenVideos('New clip kept beside the original.')
      return
    }

    const pid = selectedProjectId.value.trim()
    if (pid && (saveToProject.value || panelPrefill.value?.projectId)) {
      toast.showToast('Clip saved to your project.', 'success')
      await navigateTo(`/projects/${pid}/home`)
      return
    }
    toast.showToast('Clip kept.', 'success')
    resetGenerationRun()
  } finally {
    keepingClip.value = false
  }
}

async function replaceOriginalClip () {
  const pick = selectedKeepModelId.value || successfulResults.value[0]?.modelId
  const kept = successfulResults.value.find(r => r.modelId === pick)
  if (!kept?.playbackUrl) return
  const originalId = (panelPrefill.value?.replaceAssetId || '').trim()
  if (!originalId) {
    toast.showToast('No original clip to replace.', 'error')
    return
  }

  replacingClip.value = true
  try {
    const discardIds = successfulResults.value
      .filter(r => r.modelId !== pick && r.assetId)
      .map(r => r.assetId!)
    await deleteRunAssets(discardIds)
    // Delete the edited original after the new clip is already saved.
    if (kept.assetId !== originalId) {
      await deleteRunAssets([originalId])
    }
    await finishEditAndOpenVideos('Original replaced with the new clip.')
  } finally {
    replacingClip.value = false
  }
}

async function onSubmit () {
  formError.value = ''
  if (!primaryModelId.value) {
    formError.value = 'Select a model.'
    return
  }
  if (!prompt.value.trim()) {
    formError.value = 'Enter a prompt.'
    return
  }
  if (includeSpokenDialogue.value) {
    const turns = resolvedDialogueTurns()
    if (!turns.length) {
      formError.value = 'Enter at least one spoken dialogue line.'
      return
    }
    if (dialogueSpeakerOptions.value.length && turns.some((t) => !t.speakerId)) {
      formError.value = 'Choose which character speaks each line.'
      return
    }
  }
  if (saveToProject.value) {
    if (!isAuthenticated.value) {
      formError.value = 'Sign in to save clips to a project.'
      return
    }
    await initAuth()
    if (!selectedProjectId.value) {
      formError.value = 'Choose a project to save into.'
      return
    }
  }

  persistVideoGenerationPrefs()

  generating.value = true
  uiPhase.value = 'generating'
  doneCount.value = 0
  for (const id of selectedModelIdsList.value) {
    delete slotByModel[id]
  }
  for (const id of selectedModelIdsList.value) {
    slotByModel[id] = { status: 'loading' }
  }

  await Promise.all(selectedModelIdsList.value.map(id => runOneModel(id)))

  generating.value = false
  uiPhase.value = 'complete'
  const firstOk = successfulResults.value[0]?.modelId
  if (firstOk) selectedKeepModelId.value = firstOk

  const anyOk = successfulResults.value.length > 0
  if (!anyOk) {
    toast.showToast('All models failed — adjust prompt or try another model.', 'error')
  }
}

useHead({
  title: 'Video generation — AI Film Studio',
  meta: [{ name: 'description', content: 'Select video models and describe your shot on AI Film Studio.' }]
})
</script>
