// Without a verified domain, Resend only allows onboarding@resend.dev as the
// sender, and only to your own Resend account's email. Set EMAIL_FROM once a
// domain is verified in Resend.
const APP_URL    = process.env.APP_URL    || 'https://claimair-virid.vercel.app'
const EMAIL_FROM = process.env.EMAIL_FROM || 'ClaimAir <onboarding@resend.dev>'

const TEMPLATES = {
  claim_submitted: (claimId, message) => ({
    subject: '✈ Your ClaimAir claim has been submitted',
    html: `
      <div style="font-family:DM Sans,Arial,sans-serif;background:#0a0f1e;color:#f8fafc;padding:40px;max-width:560px;margin:0 auto;border-radius:16px;">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:32px;">
          <div style="width:32px;height:32px;background:#2563eb;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:16px;">✈</div>
          <span style="font-size:20px;font-weight:700;">ClaimAir</span>
        </div>
        <h2 style="font-size:22px;font-weight:700;margin-bottom:12px;">Claim submitted ✓</h2>
        <p style="color:#94a3b8;font-size:15px;line-height:1.6;margin-bottom:24px;">
          ${message || 'Your compensation claim has been submitted successfully. We\'ve generated your legal claim letter — you can now send it directly to the airline.'}
        </p>
        <a href="${APP_URL}/my-claims" style="display:inline-block;background:#2563eb;color:white;padding:12px 24px;border-radius:10px;font-weight:600;font-size:14px;text-decoration:none;">
          View my claims →
        </a>
        <p style="color:#64748b;font-size:12px;margin-top:32px;">ClaimAir · Your flight. Your rights. Your money.</p>
      </div>
    `,
  }),
  status_update: (claimId, message) => ({
    subject: '✈ ClaimAir — Your claim status has changed',
    html: `
      <div style="font-family:DM Sans,Arial,sans-serif;background:#0a0f1e;color:#f8fafc;padding:40px;max-width:560px;margin:0 auto;border-radius:16px;">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:32px;">
          <div style="width:32px;height:32px;background:#2563eb;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:16px;">✈</div>
          <span style="font-size:20px;font-weight:700;">ClaimAir</span>
        </div>
        <h2 style="font-size:22px;font-weight:700;margin-bottom:12px;">Status update</h2>
        <p style="color:#94a3b8;font-size:15px;line-height:1.6;margin-bottom:24px;">
          ${message || 'Your claim status has been updated. Log in to see the latest information.'}
        </p>
        <a href="${APP_URL}/my-claims" style="display:inline-block;background:#2563eb;color:white;padding:12px 24px;border-radius:10px;font-weight:600;font-size:14px;text-decoration:none;">
          View my claims →
        </a>
        <p style="color:#64748b;font-size:12px;margin-top:32px;">ClaimAir · Your flight. Your rights. Your money.</p>
      </div>
    `,
  }),
  letter_ready: (claimId, message) => ({
    subject: '✈ ClaimAir — Your claim letter is ready',
    html: `
      <div style="font-family:DM Sans,Arial,sans-serif;background:#0a0f1e;color:#f8fafc;padding:40px;max-width:560px;margin:0 auto;border-radius:16px;">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:32px;">
          <div style="width:32px;height:32px;background:#2563eb;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:16px;">✈</div>
          <span style="font-size:20px;font-weight:700;">ClaimAir</span>
        </div>
        <h2 style="font-size:22px;font-weight:700;margin-bottom:12px;">Your letter is ready 📄</h2>
        <p style="color:#94a3b8;font-size:15px;line-height:1.6;margin-bottom:24px;">
          ${message || 'Your legal compensation claim letter has been generated. Download it, copy it, and send it directly to the airline.'}
        </p>
        <a href="${APP_URL}/my-claims" style="display:inline-block;background:#2563eb;color:white;padding:12px 24px;border-radius:10px;font-weight:600;font-size:14px;text-decoration:none;">
          View letter →
        </a>
        <p style="color:#64748b;font-size:12px;margin-top:32px;">ClaimAir · Your flight. Your rights. Your money.</p>
      </div>
    `,
  }),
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

  const resendKey = process.env.RESEND_API_KEY
  if (!resendKey) {
    return res.status(200).json({ success: false, _reason: 'no_resend_key' })
  }

  const { to, claimId, type = 'claim_submitted', message } = req.body || {}

  if (!to) {
    return res.status(400).json({ error: 'to (email) is required' })
  }

  const template = TEMPLATES[type]
  if (!template) {
    return res.status(400).json({ error: `Unknown email type: ${type}` })
  }

  const { subject, html } = template(claimId, message)

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendKey}`,
        'Content-Type':  'application/json',
      },
      body: JSON.stringify({
        from:    EMAIL_FROM,
        to:      [to],
        subject,
        html,
      }),
    })

    if (!response.ok) {
      const errText = await response.text()
      throw new Error(`Resend error ${response.status}: ${errText}`)
    }

    const data = await response.json()
    return res.status(200).json({ success: true, id: data.id })
  } catch (e) {
    console.error('Notify error:', e.message)
    return res.status(500).json({ success: false, error: e.message })
  }
}
