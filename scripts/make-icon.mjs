// Generates build/icon.png (256x256) — the Chronify clock glyph — for
// electron-builder. Standalone (no electron import) so it runs under plain node.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const SIZE = 256
const PURPLE = [124, 92, 255]

const CRC = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()
const crc32 = (buf) => {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const tb = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([tb, data])), 0)
  return Buffer.concat([len, tb, data, crc])
}

const rgba = Buffer.alloc(SIZE * SIZE * 4)
const c = (SIZE - 1) / 2
const R = SIZE * 0.46
const set = (x, y, r, g, b, a = 255) => {
  if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return
  const i = (Math.round(y) * SIZE + Math.round(x)) * 4
  rgba[i] = r
  rgba[i + 1] = g
  rgba[i + 2] = b
  rgba[i + 3] = a
}
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const d = Math.hypot(x - c, y - c)
    if (d <= R) {
      const t = y / SIZE
      set(x, y, Math.round(PURPLE[0] * (1 - t * 0.35)), Math.round(PURPLE[1] * (1 - t * 0.35)), Math.round(PURPLE[2] * (1 - t * 0.2)))
    }
    if (d <= R * 0.74 && d >= R * 0.6) set(x, y, 255, 255, 255)
  }
}
// hands (thicker for the bigger canvas)
for (let r = 0; r < R * 0.5; r++) for (let w = -2; w <= 2; w++) set(c + w, c - r, 255, 255, 255)
for (let r = 0; r < R * 0.34; r++) for (let w = -2; w <= 2; w++) set(c + r, c + w, 255, 255, 255)
for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (dx * dx + dy * dy <= 16) set(c + dx, c + dy, 255, 255, 255)

const stride = SIZE * 4
const raw = Buffer.alloc((stride + 1) * SIZE)
for (let y = 0; y < SIZE; y++) {
  raw[y * (stride + 1)] = 0
  rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride)
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(SIZE, 0)
ihdr.writeUInt32BE(SIZE, 4)
ihdr[8] = 8
ihdr[9] = 6
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0))
])

const out = path.join(process.cwd(), 'build')
fs.mkdirSync(out, { recursive: true })
fs.writeFileSync(path.join(out, 'icon.png'), png)
console.log('wrote build/icon.png', png.length, 'bytes')
