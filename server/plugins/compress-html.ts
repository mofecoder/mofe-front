import { promisify } from 'node:util'
import { brotliCompress, constants, gzip } from 'node:zlib'

const compressBrotli = promisify(brotliCompress)
const compressGzip = promisify(gzip)

function selectEncoding(acceptEncoding: string) {
  const qualities = new Map<string, number>()
  for (const entry of acceptEncoding.toLowerCase().split(',')) {
    const [encoding, ...parameters] = entry.trim().split(/\s*;\s*/)
    const quality = parameters.find((parameter) => /^q\s*=/.test(parameter))
    qualities.set(encoding, quality === undefined ? 1 : Number(quality.split('=')[1]))
  }

  const accepts = (encoding: string) => {
    const quality = qualities.get(encoding) ?? qualities.get('*') ?? 0
    return quality > 0 && quality <= 1
  }
  if (accepts('br')) return 'br'
  if (accepts('gzip')) return 'gzip'
}

function varyByEncoding(vary: string) {
  const fields = vary.toLowerCase().split(',').map((field) => field.trim())
  if (fields.includes('*') || fields.includes('accept-encoding')) return vary
  return vary ? `${vary}, Accept-Encoding` : 'Accept-Encoding'
}

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:response', async (response, { event }) => {
    if (typeof response.body !== 'string' || Buffer.byteLength(response.body) < 1024) return

    const headers = Object.fromEntries(
      Object.entries(response.headers ?? {}).map(([name, value]) => [name.toLowerCase(), value])
    )
    const contentType = headers['content-type'] ?? String(getResponseHeader(event, 'content-type') ?? '')
    if (contentType.split(';')[0].trim().toLowerCase() !== 'text/html') return
    if (headers['content-encoding'] !== undefined || getResponseHeader(event, 'content-encoding') !== undefined) return

    const vary = headers.vary ?? String(getResponseHeader(event, 'vary') ?? '')
    headers.vary = varyByEncoding(vary)
    response.headers = headers
    const encoding = selectEncoding(getRequestHeader(event, 'accept-encoding') ?? '')
    if (!encoding) return

    const body = encoding === 'br'
      ? await compressBrotli(response.body, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } })
      : await compressGzip(response.body)

    response.body = body
    headers['content-encoding'] = encoding
    headers['content-length'] = String(body.length)
  })

  // Nitro は圧縮版にだけ Vary を付ける。非圧縮版もキャッシュで区別する。
  nitroApp.hooks.hook('beforeResponse', (event) => {
    const status = getResponseStatus(event)
    if (!event.path.startsWith('/_nuxt/') || (status !== 200 && status !== 304)) return

    const vary = String(getResponseHeader(event, 'vary') ?? '')
    setResponseHeader(event, 'vary', varyByEncoding(vary))
  })
})
