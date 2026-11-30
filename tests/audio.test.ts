import { isSilent } from '../src/lib/asr/audio'

test('short recordings are silent', () => expect(isSilent(new Float32Array(16000 * 0.4).fill(0.3))).toBe(true))
test('quiet recordings are silent', () => expect(isSilent(new Float32Array(16000 * 3).fill(0.004))).toBe(true))
test('speech-level recordings are not silent', () => {
  const x = new Float32Array(16000 * 3)
  for (let i = 0; i < x.length; i++) x[i] = 0.2 * Math.sin(i / 7)
  expect(isSilent(x)).toBe(false)
})
