// Erzeugt die PNG-Symbole aus public/icons/icon.svg (einmalig, Ergebnis wird eingecheckt).
import sharp from 'sharp'
import { readFileSync } from 'node:fs'

const svg = readFileSync('public/icons/icon.svg')
await sharp(svg).resize(192, 192).png().toFile('public/icons/icon-192.png')
await sharp(svg).resize(512, 512).png().toFile('public/icons/icon-512.png')
await sharp(svg).resize(180, 180).png().toFile('public/icons/apple-touch-icon.png')
// maskable: Motiv mit Rand, Hintergrund vollflächig
const inner = await sharp(svg).resize(400, 400).png().toBuffer()
await sharp({ create: { width: 512, height: 512, channels: 4, background: '#16233F' } })
  .composite([{ input: inner, top: 56, left: 56 }]).png().toFile('public/icons/icon-maskable-512.png')
console.log('Symbole erzeugt')
