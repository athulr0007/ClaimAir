import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PDFDocument } from 'pdf-lib'
import { buildClaimPack } from '../src/lib/claimPack.js'
import { demoClaims } from '../src/lib/demoClaims.js'

const font = weight => readFile(new URL(`../node_modules/@expo-google-fonts/noto-sans/${weight}/NotoSans_${weight}.ttf`, import.meta.url))
const fonts = { regular: await font('400Regular'), bold: await font('700Bold') }
const claim = demoClaims.get('demo-1')
const letterText = claim.generated_letters[0].letter_text
const png = new Uint8Array(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'))

const pdfWith = async (pages) => {
  const pdf = await PDFDocument.create()
  for (let i = 0; i < pages; i++) pdf.addPage()
  return pdf.save()
}

test('the pack joins the cover, letter, costs, tickets, receipts and photos', async () => {
  const { bytes, skipped } = await buildClaimPack({
    claim, letterText, fonts,
    files: [
      { name: 'receipt.png', kind: 'receipt', bytes: png, isPdf: false },
      { name: 'ticket.pdf', kind: 'ticket', bytes: await pdfWith(2), isPdf: true },
      { name: 'bag.png', kind: 'photo', bytes: png, isPdf: false },
    ],
  })
  assert.deepEqual(skipped, [])
  assert.equal((await PDFDocument.load(bytes)).getPageCount(), 3 + 1 + 2 + 1)
  // Trimmed fonts come out with most letters blank, so both whole fonts must be inside (about 600 KB)
  assert.ok(bytes.length > 500_000, `only ${bytes.length} bytes`)
})

test('an unreadable file is reported and the rest still works', async () => {
  const broken = new Uint8Array([1, 2, 3, 4])
  const { bytes, skipped } = await buildClaimPack({ claim, letterText, fonts, files: [{ name: 'bad.pdf', kind: 'ticket', bytes: broken, isPdf: true }, { name: 'bad.jpg', kind: 'receipt', bytes: broken, isPdf: false }] })
  assert.deepEqual(skipped, ['bad.pdf', 'bad.jpg'])
  assert.equal((await PDFDocument.load(bytes)).getPageCount(), 3)
})

test('long letters continue on a new page and odd text does not stop it', async () => {
  const { bytes } = await buildClaimPack({ claim, letterText: `${'A long line of text. '.repeat(400)}\n${'x'.repeat(400)}\n✈ हिन्दी \u0007`, fonts, files: [] })
  assert.ok((await PDFDocument.load(bytes)).getPageCount() > 3)
})

test('letters the font lacks are reported instead of printed as empty boxes', async () => {
  const pack = text => buildClaimPack({ claim, letterText: text, fonts, files: [] })
  assert.equal((await pack('Total ₹650. Is that right?')).unreadable, false)
  assert.equal((await pack('അതുൽ')).unreadable, true)
})
