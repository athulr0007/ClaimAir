const clauseMap = {
  DGCA:     'DGCA Civil Aviation Requirements (CAR), Section 3, Series M Part IV',
  EU261:    'EU Regulation (EC) No 261/2004, Article 7',
  Montreal: 'Montreal Convention 1999, Articles 17–22',
  DOT:      '14 CFR Part 250 (US DOT)',
}

function buildPrompt(claimData, letterType) {
  const {
    passengerName = 'The Passenger',
    flightNumber  = '',
    flightDate    = '',
    origin        = '',
    destination   = '',
    claimType     = 'delay',
    delayMinutes  = 0,
    pnr           = '',
    applicableLaw = 'DGCA',
    compensationAmount = 0,
    currency      = 'INR',
    expenses      = [],
    airlineName   = 'Airline',
    isEscalation  = false,
  } = claimData

  const clause      = clauseMap[applicableLaw] || clauseMap.DGCA
  const currSymbol  = currency === 'INR' ? '₹' : currency === 'EUR' ? '€' : '$'
  const amountStr   = `${currSymbol}${Number(compensationAmount).toLocaleString()}`
  const expTotal    = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0)
  const expLine     = expTotal > 0 ? `Additional out-of-pocket expenses: ₹${expTotal.toLocaleString()}` : ''
  const delayStr    = delayMinutes ? `${Math.floor(delayMinutes / 60)}h ${delayMinutes % 60}m` : ''
  const escalLine   = isEscalation
    ? 'IMPORTANT: This is a second demand — the airline has not responded within 14 days. Write in a firmer, more assertive tone and explicitly mention legal escalation to DGCA/consumer forum/court.'
    : ''

  return `You are a consumer rights legal expert specialising in aviation law. Write a formal, firm compensation demand letter that cites specific law clauses. Be assertive but professional. Write plain text only — no markdown, no bullet points, no headers with ##.

Write a formal compensation demand letter for:
Passenger: ${passengerName}
Flight: ${flightNumber} on ${flightDate}
Route: ${origin} to ${destination}
Claim type: ${claimType.replace('_', ' ')}
${delayStr ? `Delay: ${delayStr}` : ''}
PNR / Booking reference: ${pnr || 'available on request'}
Applicable law: ${clause}
Compensation claimed: ${amountStr}
${expLine}
Airline: ${airlineName}
${escalLine}

Requirements:
- Address the letter "To, Customer Relations Department, ${airlineName}"
- Date the letter ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' })}
- Reference the exact law clause
- Demand response within 14 days of the letter date
- End by mentioning consequences: DGCA AirSewa portal complaint, National Consumer Disputes Redressal Commission, and legal proceedings
- Sign off with the passenger's name
- Keep the letter between 250 and 400 words
- Write plain paragraphs, no bullet points`
}

const LETTER_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b']

async function askGroq(key, model, prompt) {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      max_completion_tokens: 3000, // includes the model's reasoning
      reasoning_effort: 'low',
      temperature: 0.4,
      messages: [
        {
          role:    'system',
          content: 'You are a consumer rights legal expert specialising in aviation law. Write formal, firm compensation demand letters that cite specific law clauses. Use only the facts you are given and never leave placeholders in brackets. Never use markdown. Plain text only.',
        },
        { role: 'user', content: prompt },
      ],
    }),
  })
  if (!response.ok) throw new Error(`Groq API error ${response.status}: ${await response.text()}`)

  const choice = (await response.json()).choices?.[0]
  const letter = choice?.message?.content?.trim()
  if (!letter || choice.finish_reason === 'length') throw new Error('Incomplete response from Groq')
  return letter
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    return res.status(200).end()
  }

  res.setHeader('Access-Control-Allow-Origin', '*')

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { claimData, letterType = 'initial' } = req.body || {}

  if (!claimData) {
    return res.status(400).json({ error: 'claimData is required' })
  }

  const groqKey = process.env.GROQ_API_KEY
  if (!groqKey) {
    return res.status(200).json({ letter: null, _source: 'no_key' })
  }

  try {
    const prompt = buildPrompt(claimData, letterType)
    let letter = null
    let lastError = null
    // Groq retires models from time to time, so keep a second one to fall back on
    for (const model of LETTER_MODELS) {
      try {
        letter = await askGroq(groqKey, model, prompt)
        break
      } catch (e) {
        lastError = e
        console.error(`[ClaimAir] ${model} failed:`, e.message)
      }
    }
    if (!letter) throw lastError

    return res.status(200).json({ letter, _source: 'groq' })
  } catch (e) {
    console.error('Letter API error:', e.message)
    return res.status(500).json({ error: e.message, letter: null })
  }
}
