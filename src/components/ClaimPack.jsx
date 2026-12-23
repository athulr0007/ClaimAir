import React, { useState, useRef } from 'react'
import { FileDown, Paperclip, Trash2 } from 'lucide-react'
import { prepareFile, saveAs, MAX_FILES, MAX_FILE_MB } from '../lib/prepareFile.js'
import { uploadDocument, downloadFile, deleteDocuments, DOCUMENTS, PHOTOS } from '../lib/supabase.js'
import { useToast } from '../App.jsx'

const KINDS = { ticket: 'Ticket or boarding pass', receipt: 'Receipt', photo: 'Photo', other: 'Other' }

const loadFonts = async () => {
  const [regular, bold] = await Promise.all([
    import('@expo-google-fonts/noto-sans/400Regular/NotoSans_400Regular.ttf?url'),
    import('@expo-google-fonts/noto-sans/700Bold/NotoSans_700Bold.ttf?url'),
  ])
  const get = async ({ default: url }) => {
    const res = await fetch(url)
    if (!res.ok) throw new Error('The font could not be loaded')
    return new Uint8Array(await res.arrayBuffer())
  }
  return { regular: await get(regular), bold: await get(bold) }
}

/* Joins the letter, costs and the passenger's files into one PDF.
   With an account the files are kept with the claim; otherwise they stay in this page only. */
export default function ClaimPack({ claim, letterText, userId, sample, disabled, onSaveDocuments }) {
  const toast = useToast()
  const input = useRef(null)
  const [held, setHeld] = useState([]) // files of visitors without an account
  const [kind, setKind] = useState('ticket')
  const [busy, setBusy] = useState('') // '' | 'adding' | 'building'

  const documents = userId ? claim.incident?.documents || [] : held
  const photoPaths = (userId && claim.baggage_claims?.[0]?.photo_urls) || []

  const add = async (e) => {
    const picked = [...e.target.files]
    e.target.value = ''
    if (!picked.length) return
    setBusy('adding')
    const problems = []
    const added = []
    for (const file of picked) {
      if (documents.length + added.length >= MAX_FILES) { problems.push(`You can add up to ${MAX_FILES} files.`); break }
      try {
        const ready = await prepareFile(file).catch(() => { throw new Error(`${file.name} is not a PDF or a photo this browser can open.`) })
        if (ready.size > MAX_FILE_MB * 1024 * 1024) throw new Error(`${file.name} is larger than ${MAX_FILE_MB} MB.`)
        const entry = { id: crypto.randomUUID(), name: ready.name.slice(-80), kind }
        if (userId) {
          const { path, error } = await uploadDocument(userId, claim.id, ready)
          if (error) throw new Error(`${file.name} could not be uploaded. Please try again.`)
          added.push({ ...entry, path })
        } else added.push({ ...entry, file: ready })
      } catch (problem) { problems.push(problem.message) }
    }
    if (added.length) {
      if (!userId) setHeld(list => [...list, ...added])
      else if (!await onSaveDocuments(saved => [...saved, ...added])) {
        await deleteDocuments(added.map(d => d.path)) // don't leave files that no claim points to
        problems.push('Your files could not be saved. Please try again.')
      }
    }
    setBusy('')
    if (problems.length) toast(problems.join(' '), 'error', 7000)
  }

  const remove = async (doc) => {
    if (!userId) { setHeld(list => list.filter(d => d.id !== doc.id)); return }
    setBusy('adding')
    if (await onSaveDocuments(saved => saved.filter(d => d.id !== doc.id))) await deleteDocuments([doc.path])
    else toast('The file could not be removed. Please try again.', 'error')
    setBusy('')
  }

  const download = async () => {
    setBusy('building')
    try {
      const [{ buildClaimPack }, fonts] = await Promise.all([import('../lib/claimPack.js'), loadFonts()])
      const missing = []
      const sources = [
        ...documents.map(d => ({ name: d.name, kind: d.kind, get: () => d.file || downloadFile(DOCUMENTS, d.path) })),
        ...photoPaths.map((path, i) => ({ name: `Baggage photo ${i + 1}`, kind: 'photo', convert: true, get: () => downloadFile(PHOTOS, path) })),
      ]
      const files = (await Promise.all(sources.map(async ({ name, kind: type, convert, get }) => {
        try {
          const blob = await get()
          const ready = convert ? await prepareFile(new File([blob], name)) : blob
          const bytes = new Uint8Array(await ready.arrayBuffer())
          return { name, kind: type, bytes, isPdf: ready.type === 'application/pdf' }
        } catch { missing.push(name); return null }
      }))).filter(Boolean)

      const { bytes, skipped, unreadable } = await buildClaimPack({ claim, letterText, files, fonts, sample })
      saveAs(bytes, `claim-pack-${claim.flight_number}-${claim.flight_date}.pdf`, 'application/pdf')
      const left = [...missing, ...skipped]
      if (left.length) toast(`Not in the pack because they could not be opened: ${left.join(', ')}. A PDF with a password can't be added.`, 'error', 9000)
      else if (unreadable) toast('Claim pack downloaded. Some letters could not be printed and show as "?". Use English letters for names and details.', 'info', 9000)
      else toast('Claim pack downloaded', 'success')
    } catch (error) {
      console.error('Building the claim pack failed', error)
      toast('The claim pack could not be made. Check your connection and try again.', 'error')
    }
    setBusy('')
  }

  return (
    <section className="form-card" style={{ marginTop: 16 }} aria-labelledby="pack-title">
      <h2 id="pack-title" style={{ fontSize: 16, marginBottom: 6 }}>Claim pack</h2>
      <p style={{ fontSize: 14, color: 'var(--muted)', marginBottom: 14 }}>
        One PDF with your letter, costs{photoPaths.length ? ', baggage photos' : ''} and the files you add here. Attach it to your email to the airline.
      </p>

      {documents.length > 0 && (
        <ul style={{ listStyle: 'none', marginBottom: 14, border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
          {documents.map((d, i) => (
            <li key={d.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderTop: i ? '1px solid var(--border)' : 'none', fontSize: 13 }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.name}</span>
                <span style={{ color: 'var(--muted)', fontSize: 12 }}>{KINDS[d.kind] || KINDS.other}</span>
              </span>
              <button type="button" onClick={() => remove(d)} disabled={!!busy} aria-label={`Remove ${d.name}`} className="btn btn-danger btn-sm" style={{ padding: 8 }}><Trash2 size={14} /></button>
            </li>
          ))}
        </ul>
      )}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        <select aria-label="Type of file to add" className="form-select" style={{ flex: '1 1 190px', width: 'auto', height: 42, fontSize: 13 }} value={kind} onChange={e => setKind(e.target.value)}>
          {Object.entries(KINDS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
        <input ref={input} type="file" multiple hidden accept="application/pdf,image/*" onChange={add} data-testid="pack-files" />
        <button type="button" onClick={() => input.current.click()} disabled={!!busy || documents.length >= MAX_FILES} className="btn btn-secondary btn-sm" style={{ height: 42 }}>
          <Paperclip size={14} /> {busy === 'adding' ? 'Working...' : 'Add files'}
        </button>
      </div>
      <button type="button" onClick={download} disabled={disabled || !!busy} className="btn btn-primary" style={{ width: '100%', height: 46 }}>
        {busy === 'building' ? <><div className="spinner" /> Making your PDF...</> : <><FileDown size={16} /> Download claim pack</>}
      </button>
      <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 10 }}>
        PDFs or photos, up to {MAX_FILE_MB} MB each. {userId ? 'Files are stored privately with this claim.' : 'Files stay on your device and are gone when you leave this page.'}
      </p>
    </section>
  )
}
