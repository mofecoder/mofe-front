<script setup lang="ts">
import { useUserStore } from '~/store/user'
import { postsApi } from '~/utils/apis'

const user = storeToRefs(useUserStore()).user
const isAdmin = computed(() => user.value?.role === 'admin')

const route = useRoute()
const postId = computed(() =>
  Array.isArray(route.params.postId) ? null : parseInt(route.params.postId)
)
const postsRepo = postsApi()
const { data: post } = await useAsyncData(
  () => `post:${postId.value}`,
  () => postsRepo.get(postId.value!)
)

definePageMeta({ layout: 'top' })

useHead(() => ({
  title: post.value ? post.value.title : 'Loading...'
}))
</script>

<template>
  <div>
    <NuxtLink
      class="d-inline-block mb-4"
      to="/posts"
    >記事一覧へ戻る</NuxtLink>
    <v-card
      v-if="!post"
      loading
    >
      読み込み中…
    </v-card>
    <PostsViewPostCard
      v-else
      :post="post"
      :show-edit="isAdmin"
    />
  </div>
</template>

<style scoped lang="scss"></style>
