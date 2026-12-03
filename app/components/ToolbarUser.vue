<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { useUserStore } from '~/store/user'

defineProps<{
  role?: string
}>()

const userStore = useUserStore()
const { user } = storeToRefs(userStore)
const manageLinks = useManageLinks()

const route = useRoute()
// メニューの activator は 1 つだけ描く。CSS で隠したボタンにも props を渡すと、
// 隠れた (位置が 0 の) ボタンからメニューが開くアニメーションになるため
const { mdAndUp } = useDisplay()

const createLink = (path: string) => ({
  path,
  query: {
    ...route.query,
    redirect: route.path.startsWith('/auth') ? undefined : route.path
  }
})

const { mode, setMode } = useThemeMode()
const router = useRouter()

const signOut = async () => {
  await userStore.signOut()
  await router.replace({ path: '/', query: { 'signed-out': null } })
}
</script>

<template>
  <ClientOnly>
    <!-- ユーザー名の下にロールを出す (狭い画面ではアイコンだけなので、縦並びでも変わらない) -->
    <div
      v-if="user"
      class="d-flex flex-column align-center"
    >
      <v-menu>
        <template #activator="{ props }">
          <v-btn
            v-if="mdAndUp"
            class="text-none"
            variant="text"
            prepend-icon="mdi-account"
            v-bind="props"
          >
            {{ user.name }}
          </v-btn>
          <v-btn
            v-else
            variant="text"
            icon="mdi-account"
            aria-label="ユーザーメニュー"
            v-bind="props"
          />
        </template>
        <v-sheet rounded>
          <v-list
            density="compact"
            slim
            nav
          >
            <v-list-item
              class="d-md-none"
              :title="user.name"
              :subtitle="role"
              prepend-icon="mdi-account"
              disabled
            />
            <v-list-item
              prepend-icon="mdi-account-edit"
              title="アカウント設定"
              to="/user"
            />
            <template v-if="userStore.isAdmin">
              <v-list-item
                prepend-icon="mdi-security"
                title="管理ページ"
                to="/admin"
              />
              <v-list-item
                prepend-icon="mdi-application-cog"
                title="コンテスト管理"
                to="/manage/contests"
              />
              <v-list-item
                prepend-icon="mdi-text-box-multiple-outline"
                title="問題管理"
                to="/manage/problems"
              />
            </template>
            <template v-else>
              <v-list-item
                v-for="item in manageLinks"
                :key="item.to"
                :title="item.title"
                :prepend-icon="item.icon"
                :to="item.to"
              />
            </template>
            <v-divider />
            <v-list-subheader>テーマ</v-list-subheader>
            <v-list-item
              v-for="m in THEME_MODES"
              :key="m.value"
              :prepend-icon="m.icon"
              :title="m.title"
              :active="mode === m.value"
              @click="setMode(m.value)"
            />
            <v-divider />
            <v-list-item
              prepend-icon="mdi-logout"
              title="ログアウト"
              @click="signOut"
            />
          </v-list>
        </v-sheet>
      </v-menu>
      <p
        v-if="role"
        class="text-body-small ma-0 d-none d-md-block"
      >
        ({{ role }})
      </p>
    </div>
    <div
      v-else
      class="d-flex align-center"
    >
      <v-btn
        class="d-none d-md-inline-flex"
        :to="createLink('/auth/signup')"
        prepend-icon="mdi-account-plus"
        variant="text"
      >
        新規登録
      </v-btn>
      <v-btn
        class="d-none d-md-inline-flex"
        :to="createLink('/auth/signin')"
        variant="text"
        prepend-icon="mdi-login-variant"
      >
        ログイン
      </v-btn>
      <v-btn
        class="d-md-none"
        variant="text"
        icon="mdi-account-plus"
        aria-label="新規登録"
        :to="createLink('/auth/signup')"
      />
      <v-btn
        class="d-md-none"
        variant="text"
        icon="mdi-login-variant"
        aria-label="ログイン"
        :to="createLink('/auth/signin')"
      />
      <ThemeMenuButton />
    </div>
  </ClientOnly>
</template>

<style scoped lang="scss"></style>
