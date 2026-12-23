// Builds one PDF from the claim, its letter and the passenger's files. Loaded only when needed.
import 'regenerator-runtime/runtime.js' // fontkit needs it for Hindi and similar scripts
import { PDFDocument, rgb } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import { claimToLetterData, letterFacts, joinAsks } from './letterTemplates.js'
import { CLAIM_TYPE_LABELS } from './rightsEngine.js'

const [WIDTH, HEIGHT, MARGIN] = [595, 842, 56] // A4 in points
const INK = rgb(0.06, 0.09, 0.16)
const GREY = rgb(0.39, 0.45, 0.55)
const BLUE = rgb(0.15, 0.39, 0.92)
const GROUPS = [['ticket', 'Ticket or boarding pass'], ['receipt', 'Receipt'], ['photo', 'Photo'], ['other', 'Other document']]

/** Letters the font doesn't have would print as empty boxes, and text it can't lay out would stop the whole PDF. */
const drawable = (text, font, known) => {
  // eslint-disable-next-line no-control-regex
  const clean = String(text).replace(/\t/g, ' ').replace(/[\u0000-\u0009\u000b-\u001f\u200b-\u200f\ufeff]/g, '')
  const covered = [...clean].map(c => (c === '\n' || known.has(c.codePointAt(0)) ? c : '?')).join('')
  try { font.widthOfTextAtSize(covered, 10); return covered }
  catch { return covered.replace(/[^\n\u0020-\u024f\u2010-\u2026\u20a0-\u20bf]/g, '?') }
}

/** Splits drawable text into lines that fit, breaking words that are longer than a line. */
const wrap = (text, font, size, width) => {
  const fits = s => font.widthOfTextAtSize(s, size) <= width
  const lines = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (let word of paragraph.split(' ')) {
      if (fits(line ? `${line} ${word}` : word)) { line = line ? `${line} ${word}` : word; continue }
      if (line) lines.push(line)
      while (!fits(word) && word.length > 1) {
        let cut = word.length - 1
        while (cut > 1 && !fits(word.slice(0, cut))) cut--
        lines.push(word.slice(0, cut))
        word = word.slice(cut)
      }
      line = word
    }
    lines.push(line)
  }
  return lines
}

/**
 * @param files  [{ name, kind: 'ticket'|'receipt'|'photo'|'other', bytes: Uint8Array, isPdf }]; images must be JPEG or PNG
 * @param fonts  { regular, bold } font files as bytes, because the built-in PDF fonts have no rupee sign
 * @returns {{ bytes: Uint8Array, skipped: string[], unreadable: boolean }} skipped names the files that could not
 *   be read; unreadable means some letters had to be printed as "?"
 */
export async function buildClaimPack({ claim, letterText, files = [], fonts, sample = false }) {
  const pdf = await PDFDocument.create()
  pdf.registerFontkit(fontkit)
  // The whole font goes in: trimming it to the letters used (subset: true) leaves most letters blank
  const options = { subset: false, features: { liga: false } }
  const regular = await pdf.embedFont(fonts.regular, options)
  const bold = await pdf.embedFont(fonts.bold, options)
  const known = new Set(regular.getCharacterSet())
  let unreadable = false
  const printable = (text, font) => {
    const result = drawable(text, font, known)
    if (result.split('?').length > String(text).split('?').length) unreadable = true
    return result
  }
  const title = `Claim pack: flight ${claim.flight_number}, ${claim.flight_date}`
  pdf.setTitle(title)
  pdf.setCreator('ClaimAir')

  let page
  let y
  const numbered = []
  const newPage = () => { page = pdf.addPage([WIDTH, HEIGHT]); y = HEIGHT - MARGIN; numbered.push(page) }
  const write = (text, { size = 11, font = regular, color = INK, gap = 0, x = MARGIN, lineHeight = 1.5 } = {}) => {
    for (const line of wrap(printable(text, font), font, size, WIDTH - MARGIN - x)) {
      if (y - size < MARGIN) newPage()
      y -= size * lineHeight
      if (line) page.drawText(line, { x, y, size, font, color })
    }
    y -= gap
  }
  const heading = text => write(text, { size: 18, font: bold, gap: 10 })

  newPage()
  const cover = page
  const contents = []
  const skipped = []
  const section = (name, add) => { const from = pdf.getPageCount() + 1; add(); contents.push([name, from]) }

  section('Claim letter', () => { newPage(); write(letterText) })

  const data = claimToLetterData(claim)
  const facts = letterFacts(data)
  if (facts.expenses.length) {
    section('Costs', () => {
      newPage()
      heading('Costs')
      for (const e of facts.expenses) write(`${e.description || e.category}: ₹${e.amount.toLocaleString('en-IN')}`, { gap: 2 })
      write(`Total: ₹${facts.expenses.reduce((sum, e) => sum + e.amount, 0).toLocaleString('en-IN')}`, { font: bold })
    })
  }

  for (const [kind, label] of GROUPS) {
    for (const file of files.filter(f => (GROUPS.some(([k]) => k === f.kind) ? f.kind : 'other') === kind)) {
      const from = pdf.getPageCount() + 1
      try {
        if (file.isPdf) {
          const source = await PDFDocument.load(file.bytes)
          for (const copied of await pdf.copyPages(source, source.getPageIndices())) pdf.addPage(copied)
        } else {
          const image = file.bytes[0] === 0x89 ? await pdf.embedPng(file.bytes) : await pdf.embedJpg(file.bytes)
          newPage()
          write(`${label}: ${file.name}`, { size: 11, font: bold, gap: 10 })
          const { width, height } = image.scaleToFit(WIDTH - 2 * MARGIN, y - MARGIN)
          page.drawImage(image, { x: (WIDTH - width) / 2, y: y - height, width: Math.min(width, WIDTH), height })
        }
        contents.push([`${label}: ${file.name}`, from])
      } catch { skipped.push(file.name) } // locked, damaged or not a supported format
    }
  }

  // The cover comes last because only now are the page numbers known
  page = cover
  y = HEIGHT - MARGIN
  write('CLAIM PACK', { size: 10, font: bold, color: BLUE })
  write(`${data.airlineName || 'Airline'} ${data.flightNumber}`, { size: 26, font: bold, lineHeight: 1.3, gap: 2 })
  if (sample) write('Sample data for demonstration. Not a real claim.', { size: 11, font: bold, color: GREY, gap: 4 })
  write(`Prepared on ${facts.today}`, { size: 10, color: GREY, gap: 14 })
  for (const [label, value] of [
    ['Passenger', data.passengerName], ['Booking reference', data.pnr], ['Date of flight', facts.flightDate],
    ['Route', `${data.origin} to ${data.destination}`], ['Problem', CLAIM_TYPE_LABELS[data.claimType]], ['Rule', facts.clause],
    ['Request', joinAsks(facts.asks)],
  ].filter(row => row[1])) {
    write(label, { size: 9, color: GREY })
    write(value, { size: 12, gap: 6 })
  }
  y -= 8
  write('Contents', { size: 14, font: bold, gap: 4 })
  for (const [name, number] of contents) {
    const text = String(number)
    const [line] = wrap(printable(name, regular), regular, 11, WIDTH - 2 * MARGIN - 40)
    write(line, { gap: 1 })
    page.drawText(text, { x: WIDTH - MARGIN - regular.widthOfTextAtSize(text, 11), y: y + 1, size: 11, font: regular, color: GREY })
  }

  const pages = pdf.getPages()
  for (const own of numbered) {
    own.drawText(`Page ${pages.indexOf(own) + 1} of ${pages.length}`, { x: MARGIN, y: 28, size: 8, font: regular, color: GREY })
  }
  return { bytes: await pdf.save(), skipped, unreadable }
}
