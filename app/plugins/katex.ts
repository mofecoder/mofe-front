import renderMathInElement, {
  type RenderMathInElementOptions
} from 'katex/contrib/auto-render'
import defu from 'defu'

export default defineNuxtPlugin(async () => {
  return {
    provide: {
      render: (elem: HTMLElement, opt?: RenderMathInElementOptions) =>
        renderMathInElement(elem, defu(opt, RenderMathOptions))
    }
  }
})

export const RenderMathOptions: RenderMathInElementOptions = {
  delimiters: [
    { left: '$$', right: '$$', display: true },
    { left: '$', right: '$', display: false },
    { left: '\\(', right: '\\)', display: false },
    { left: '\\[', right: '\\]', display: true }
  ],
  ignoredClasses: ['katex', 'katex-error'],
  ignoredTags: ['script', 'noscript', 'style', 'textarea', 'option'],
  throwOnError: false
}
