// Chronify app/tray icon. Prefers a user-provided resources/icon.png (the real
// logo); otherwise generates a clean purple clock glyph as a PNG at runtime so
// the tray is always recognizable — no binary asset required to ship.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { app, nativeImage, type NativeImage } from 'electron'

const PURPLE: [number, number, number] = [124, 92, 255]

const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

function crc32(buf: Buffer): number {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crc])
}

function encodePng(size: number, rgba: Buffer): Buffer {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  const stride = size * 4
  const raw = Buffer.alloc((stride + 1) * size)
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0 // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride)
  }
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0))
  ])
}

function generateClockPng(size = 32): Buffer {
  const buf = Buffer.alloc(size * size * 4) // transparent
  const c = (size - 1) / 2
  const R = size * 0.46
  const set = (x: number, y: number, r: number, g: number, b: number, a = 255): void => {
    if (x < 0 || y < 0 || x >= size || y >= size) return
    const i = (y * size + x) * 4
    buf[i] = r
    buf[i + 1] = g
    buf[i + 2] = b
    buf[i + 3] = a
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - c, y - c)
      if (d <= R) {
        // disc with a subtle vertical gradient
        const t = y / size
        set(
          x,
          y,
          Math.round(PURPLE[0] * (1 - t * 0.35)),
          Math.round(PURPLE[1] * (1 - t * 0.35)),
          Math.round(PURPLE[2] * (1 - t * 0.2))
        )
      }
      // white clock face ring
      if (d <= R * 0.74 && d >= R * 0.6) set(x, y, 255, 255, 255)
    }
  }
  // hands (white): minute hand up, hour hand to the right
  for (let r = 0; r < R * 0.5; r++) set(Math.round(c), Math.round(c - r), 255, 255, 255)
  for (let r = 0; r < R * 0.34; r++) set(Math.round(c + r), Math.round(c), 255, 255, 255)
  set(Math.round(c), Math.round(c), 255, 255, 255)
  return encodePng(size, buf)
}

function resourcePath(): string | null {
  // Packaged: resources/icon.png next to the app; dev: project resources/.
  const candidates = [
    path.join(process.resourcesPath ?? '', 'icon.png'),
    path.join(app.getAppPath(), 'resources', 'icon.png'),
    path.join(app.getAppPath(), '..', 'resources', 'icon.png')
  ]
  return candidates.find((p) => p && fs.existsSync(p)) ?? null
}

let cached: NativeImage | null = null

export function appIcon(): NativeImage {
  if (cached) return cached
  const userPng = resourcePath()
  cached = userPng
    ? nativeImage.createFromPath(userPng)
    : nativeImage.createFromBuffer(generateClockPng(32))
  return cached
}
