const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
require('dotenv').config();
const axios = require('axios');

const { usersDb, findUserByVoterId } = require('./usersDb');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// In-memory OTP store: { [voter_id]: { otp, expiresAt } }
const otpStore = new Map();

// Optional Twilio setup via env vars
const twilioSid = process.env.TWILIO_ACCOUNT_SID;
const twilioToken = process.env.TWILIO_AUTH_TOKEN;
const twilioFrom = process.env.TWILIO_FROM_NUMBER; // E.164, e.g. +14155552671
const twilioWhatsappFrom = process.env.TWILIO_WHATSAPP_FROM; // whatsapp:+14155238886 (sandbox or approved number)
let twilioClient = null;
if (twilioSid && twilioToken) {
  try {
    // Lazy import to avoid error if package missing
    // eslint-disable-next-line global-require
    const Twilio = require('twilio');
    twilioClient = new Twilio(twilioSid, twilioToken);
  } catch (e) {
    twilioClient = null;
  }
}

app.get('/health', (req, res) => {
  res.json({ ok: true, users: usersDb.length });
});

app.post('/otp/request', async (req, res) => {
  try {
    const { voter_id } = req.body || {};
    if (!voter_id) return res.status(400).json({ error: 'voter_id is required' });
    const user = findUserByVoterId(voter_id);
    if (!user) return res.status(404).json({ error: 'Voter not found' });

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = Date.now() + 5 * 60 * 1000;
    otpStore.set(user.voter_id.toLowerCase(), { otp, expiresAt });

    const message = `Your Bharat Election System OTP is ${otp}. It expires in 5 minutes.`;

    // Easiest path (India): 2Factor.in OTP API
    if (process.env.TWOFACTOR_API_KEY) {
      try {
        const mobile = `+91${user.mobile}`;
        const apiKey = process.env.TWOFACTOR_API_KEY;
        await axios.get(`https://2factor.in/API/V1/${apiKey}/SMS/${mobile}/${otp}`);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.log('2Factor send failed, falling back to console:', err.response?.data || err.message);
        // eslint-disable-next-line no-console
        console.log('Demo OTP for', voter_id, 'is', otp, 'sent to', user.mobile);
      }
    } else if (process.env.MSG91_API_KEY) {
      try {
        // Send via MSG91 OTP API (v5). Ensure your account has an approved DLT template.
        const mobile = `91${user.mobile}`; // MSG91 expects country code without +
        await axios.post(
          'https://control.msg91.com/api/v5/otp',
          {
            mobile,
            otp,
            template_id: process.env.MSG91_TEMPLATE_ID || undefined,
            sender: process.env.MSG91_SENDER_ID || undefined,
          },
          {
            headers: {
              authkey: process.env.MSG91_API_KEY,
              'Content-Type': 'application/json',
            },
            timeout: 10000,
          }
        );
      } catch (err) {
        // eslint-disable-next-line no-console
        console.log('MSG91 send failed, falling back to console:', err.response?.data || err.message);
        // eslint-disable-next-line no-console
        console.log('Demo OTP for', voter_id, 'is', otp, 'sent to', user.mobile);
      }
    } else if (twilioClient && (twilioFrom || twilioWhatsappFrom)) {
      try {
        const from = isWhatsapp ? twilioWhatsappFrom : twilioFrom;
        const to = isWhatsapp ? `whatsapp:+91${user.mobile}` : `+91${user.mobile}`;
        await twilioClient.messages.create({ from, to, body: message });
      } catch (err) {
        // Fallback to console log if SMS fails
        // eslint-disable-next-line no-console
        console.log('Twilio send failed, falling back to console:', err.message);
        // eslint-disable-next-line no-console
        console.log('Demo OTP for', voter_id, 'is', otp, 'sent to', user.mobile);
      }
    } else {
      // Demo fallback
      // eslint-disable-next-line no-console
      console.log('Demo OTP for', voter_id, 'is', otp, 'sent to', user.mobile);
    }

    res.json({ ok: true, mobile: user.mobile });
  } catch (error) {
    res.status(500).json({ error: 'Failed to request OTP' });
  }
});

app.post('/otp/verify', (req, res) => {
  try {
    const { voter_id, otp } = req.body || {};
    if (!voter_id || !otp) return res.status(400).json({ error: 'voter_id and otp are required' });

    const user = findUserByVoterId(voter_id);
    if (!user) return res.status(404).json({ error: 'Voter not found' });

    const record = otpStore.get(user.voter_id.toLowerCase());
    if (!record) return res.status(400).json({ error: 'No OTP requested' });
    if (Date.now() > record.expiresAt) return res.status(400).json({ error: 'OTP expired' });
    if (String(otp) !== String(record.otp)) return res.status(400).json({ error: 'Invalid OTP' });

    otpStore.delete(user.voter_id.toLowerCase());
    const authUser = {
      id: Date.now(),
      role: 'voter',
      email: `${user.voter_id}@example.com`,
      ...user,
    };
    res.json({ ok: true, user: authUser });
  } catch (error) {
    res.status(500).json({ error: 'Failed to verify OTP' });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`OTP server listening on http://localhost:${PORT}`);
});


