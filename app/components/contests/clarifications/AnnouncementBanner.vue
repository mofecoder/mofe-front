<script setup lang="ts">
const props = defineProps<{
  contestName: string
  // 指定すると、その問題のお知らせだけを出す。指定しなければ、問題に紐づかないお知らせを出す
  taskSlug?: string
}>()

const { unread, dismiss } = useAnnouncements(() => props.contestName)

const banners = computed(() =>
  unread.value.filter((c) => (c.task?.slug ?? undefined) === props.taskSlug)
)
</script>

<template>
  <div>
    <v-alert
      v-for="announcement in banners"
      :key="announcement.id"
      class="mb-4 text-pre-wrap"
      type="info"
      variant="tonal"
      icon="mdi-bullhorn"
      closable
      close-label="お知らせを閉じる"
      @click:close="dismiss(announcement.id)"
    >
      {{ announcement.question }}
    </v-alert>
  </div>
</template>
