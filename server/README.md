# Ehsebly webhook server — سيرفر استقبال رسائل احسبلي

Companion server for the Ehsebly app: receives WhatsApp Business Platform
(Cloud API) webhooks from Meta, verifies signatures, stores incoming
messages and delivery statuses, and serves them to the app.

Zero dependencies — plain `node:http`. Node 18+.

## Endpoints

| Route | Auth | Purpose |
|---|---|---|
| `GET /` | — | Health check |
| `GET /webhook` | verify token | Meta webhook verification handshake |
| `POST /webhook` | `X-Hub-Signature-256` HMAC | Meta message/status events (deduped by id) |
| `GET /api/messages?since=<ms>` | `x-api-key` | Messages + statuses for the app |
| `POST /api/messages/read` | `x-api-key` | Mark messages read: `{"ids":["wamid..."]}` |

## Run locally

```bash
cp .env.example .env   # fill in real values
WHATSAPP_VERIFY_TOKEN=... WHATSAPP_APP_SECRET=... API_KEY=... npm start
```

## Deploy (any HTTPS host)

Meta requires a public **HTTPS** callback URL. Any of these work:

- **Railway / Render / Fly.io**: create a service from this `server/` folder,
  start command `npm start`, set the three env vars, attach a persistent
  volume if you want `data.json` to survive restarts (or set `DATA_FILE`).
- **VPS**: `node server.js` behind Nginx/Caddy with Let's Encrypt.

Then in your Meta app → WhatsApp → Configuration → Webhook:
- Callback URL: `https://your-server.example.com/webhook`
- Verify token: the same value as `WHATSAPP_VERIFY_TOKEN`
- Subscribe to the **messages** field.

In the Ehsebly app (Settings → WhatsApp linking → Cloud API), enter:
- Webhook server URL: `https://your-server.example.com`
- Server API key: the same value as `API_KEY`

## Security notes

- `WHATSAPP_APP_SECRET` verifies every webhook signature — never skip it,
  never commit real secrets (`.env` is gitignored).
- `API_KEY` protects the message API; use a long random value.
- Messages are stored in `data.json` (bounded to the last 5,000). Back it up
  or mount a persistent volume in production.
- This server only *receives*. Sending is done by the app directly against
  Meta's Graph API with the shop's own access token, which never leaves the
  shop owner's phone.
