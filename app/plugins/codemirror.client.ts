import { InstallCodeMirror } from 'codemirror-editor-vue3'
import 'codemirror/addon/edit/matchbrackets'
import 'codemirror/addon/edit/closebrackets'
import 'codemirror/mode/clike/clike'
import 'codemirror/mode/python/python'
import 'codemirror/mode/go/go'
import 'codemirror/mode/rust/rust'
import 'codemirror/mode/ruby/ruby'
import 'codemirror/mode/fortran/fortran'
import 'codemirror/mode/crystal/crystal'
import 'codemirror/mode/perl/perl'
import 'codemirror/mode/shell/shell'
// php は htmlmixed、xml、javascript、css、clike を読み込む（application/x-httpd-php）
import 'codemirror/mode/php/php'
// javascript は text/javascript と text/typescript の両方
import 'codemirror/mode/javascript/javascript'
import 'codemirror/mode/swift/swift'
// Zig のモードは無いので text/x-zig はプレーンテキストになる

export default defineNuxtPlugin(async (nuxtApp) => {
  nuxtApp.vueApp.use(InstallCodeMirror)
})
