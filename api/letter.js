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
- State the date as today's date
- Reference the exact law clause
- Demand response within 14 days of the letter date
- End by mentioning consequences: DGCA AirSewa portal complaint, National Consumer Disputes Redressal Commission, and legal proceedings
- Sign off with the passenger's name
- Keep the letter between 250 and 400 words
- Write plain paragraphs, no bullet points`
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
    console.log(`[ClaimAir] Generating claim letter using Groq AI (llama-3.1-8b-instant) for flight ${claimData.flightNumber || ''}...`)

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${groqKey}`,
        'Content-Type':  'application/json',
      },
      body: JSON.stringify({
        model:       'llama-3.1-8b-instant',
        max_tokens:  1200,
        temperature: 0.4,
        messages: [
          {
            role:    'system',
            content: 'You are a consumer rights legal expert specialising in aviation law. Write formal, firm compensation demand letters that cite specific law clauses. Never use markdown. Plain text only.',
          },
          {
            role:    'user',
            content: prompt,
          },
        ],
      }),
    })

    if (!response.ok) {
      const errText = await response.text()
      throw new Error(`Groq API error ${response.status}: ${errText}`)
    }

    const json = await response.json()
    const letter = json.choices?.[0]?.message?.content?.trim()

    if (!letter) throw new Error('Empty response from Groq')

    return res.status(200).json({ letter, _source: 'groq' })
  } catch (e) {
    console.error('Letter API error:', e.message)
    return res.status(500).json({ error: e.message, letter: null })
  }
}
