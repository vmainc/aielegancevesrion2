<template>
  <div class="max-w-5xl">
    <p class="text-sm text-gray-500 mb-6">
      Shared production drive — upload masters, plates, and reference media for your whole team.
      Files stay with this project (cloud object storage when R2 is enabled).
    </p>

    <div
      v-if="!activeProject"
      class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      Open a project from the workflow to use the production drive.
    </div>

    <template v-else-if="!canLoadCloud">
      <div class="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-700">
        Sign in and open a cloud project to use team storage.
      </div>
    </template>

    <ProjectProductionDrive v-else :project-id="projectId" />
  </div>
</template>

<script setup lang="ts">
const PB_ID = /^[a-z0-9]{15}$/

const { activeProject, activeProjectId } = useCreativeProject()
const { isAuthenticated } = useAuth()

const projectId = computed(() => activeProjectId.value || '')
const canLoadCloud = computed(() =>
  Boolean(projectId.value && PB_ID.test(projectId.value) && isAuthenticated.value)
)
</script>