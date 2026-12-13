<template>
  <div>
    <div
      v-if="user.teamMember"
      class="team"
    >
      <v-tooltip
        :text="user.teamMember.join(', ')"
        location="bottom"
      >
        <template #activator="{ props }">
          <v-icon-btn
            color="secondary"
            v-bind="props"
            icon="mdi-account-group"
            aria-label="チームのメンバー"
            size="small"
            variant="text"
          />
        </template>
      </v-tooltip>
      <span>{{ user.name }}</span>
      <div
        v-if="showTeamMembers"
        class="team-member"
        v-text="user.teamMember.join(', ')"
      />
    </div>
    <RatingColored
      v-else
      :atcoder-id="user.atcoderId"
      :rating="user.atcoderRating"
      :text="user.name"
    />
    <v-btn
      v-if="submissions && !user.teamMember"
      class="ms-1"
      icon="mdi-text-box-search"
      aria-label="このユーザの提出を見る"
      size="x-small"
      variant="text"
      density="compact"
      color="default"
      :to="{ path: submissions, query: { user: user.name } }"
    />
    <v-btn
      v-if="canBan"
      class="ms-1"
      icon="mdi-account-cancel"
      :aria-label="`${user.name} を順位表から BAN`"
      title="順位表から BAN"
      size="x-small"
      variant="text"
      density="compact"
      color="error"
      @click="$emit('ban')"
    />
  </div>
</template>

<script setup lang="ts">
import type { Standing } from '~/types/standings'

defineEmits<{ ban: [] }>()
defineProps<{
  canBan?: boolean
  user: Standing['user']
  showTeamMembers?: boolean
  submissions?: string | null
}>()
</script>

<style lang="scss" scoped>
.team {
  span {
    font-weight: bold;
    margin-left: 0.3em;
  }
}
.team-member {
  color: var(--mofe-muted);
  font-size: 0.7em;
  font-style: normal;
  font-weight: normal;
}
</style>
