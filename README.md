# MARKUS AI — Your Personal AI Intelligence

A full-stack personal AI assistant: streaming chat, voice, user-approved memory, tasks, reminders,
sourced web search and permission-based automation. Design system: **OBSIDIAN BLACK × GRAND VIOLET**.

```
markus-ai/
  frontend/    React + Vite + Tailwind + Framer Motion
  backend/     Express + Mongoose + Socket.IO
  companion/   optional desktop companion (open apps, organise files)
  docs/API.md  API reference
```

## What needs an external key or service
| Feature | Requires |
|---|---|
| Accounts, data | MongoDB Atlas connection string (`MONGODB_URI`) |
| AI chat, natural-language tasks/reminders, search summaries | Your own Anthropic or OpenAI-compatible API key + model id |
| Web search | Tavily or Brave Search API key |
| Open desktop apps, organise files | Desktop companion running on your computer |
| Voice | A browser with the Web Speech API (Chrome/Edge/Safari). Chrome and Edge send microphone audio to their speech service |
| Phone calls | Vapi private API key, configured assistant and phone number IDs |

Without a key, that feature shows as "not configured" in the UI. Nothing is simulated.

## Run locally
Requires Node 18.18+ (20 recommended).

```bash
cp .env.example backend/.env      # then fill in the backend section
cd backend && npm install && npm run dev

# new terminal
cd frontend && npm install && npm run dev      # http://localhost:5173
```
Generate a JWT secret: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
Tests: `cd backend && npm test`. Production build check: `cd frontend && npm run build`.

## Desktop companion (optional)

To install the Windows desktop companion, open a terminal in `companion/` and run:

```powershell
npm install
npm run dist:win
```

Run the generated `companion/dist/Markus-AI-Companion-Setup-1.0.0.exe` installer. The app stays in the system tray; its window lets you connect to Markus, open the app allow-list, and inspect recent local actions. It connects to the deployed Markus backend by default. Generate a companion token in Markus → Settings and enter it in the desktop app. The token is encrypted using Windows secure storage and is never shown again after saving.

The first launch copies `companion.config.example.json` to the app's per-user data folder. Edit the approved app commands and `organizeRoots` from the companion window. Only allow-listed apps can be started, no shell is used, and file organization is limited to the configured roots. Closing the window hides the app in the tray; use the tray menu to disconnect, forget the saved token, or quit.

The older command-line connector is still available:

```bash
cd companion && npm install --omit=dev
cp companion.config.example.json companion.config.json   # edit the approved apps / folders
MARKUS_COMPANION_TOKEN=<token from Settings> npm start
```

## Phone companion (Vapi)
The Calling Center can initiate real outbound calls to a phone number only after explicit consent and a successful spoken-code ownership verification. Calls use the configured Vapi assistant and phone number; Vapi handles the live voice conversation, speech recognition and synthesis. Phone calls run from the backend and do not depend on the desktop companion.

Set these backend environment variables (never add the private key to frontend settings):

- `VAPI_PRIVATE_KEY`: Vapi private API key
- `VAPI_ASSISTANT_ID`: assistant configured in Vapi for voice conversation
- `VAPI_PHONE_NUMBER_ID`: outbound-capable phone number configured in Vapi
- `WEBHOOK_BASE_URL`: public HTTPS origin of this backend, used for per-call status webhooks

The assistant should support the preferred language and may use `{{preferredLanguage}}` in its prompt. Use Vapi's dashboard to configure its transcriber, voice, interruption behavior, and language support. The server sends a per-call, random-token status webhook URL to Vapi; `WEBHOOK_BASE_URL` must be a publicly reachable HTTPS backend origin. Markus stores call status and duration, not call transcripts; Vapi may retain call artifacts according to your Vapi account settings. Test calls require confirmation and provider charges may apply. Consent, ownership verification, quiet hours and a rolling daily call cap are enforced by the backend. Automatic project/reminder-triggered calls are not enabled yet.

## Deploy
1. **MongoDB Atlas**: create a cluster and a database user; allow Render's outbound IPs (or `0.0.0.0/0` with a strong password); copy the connection string.
2. **GitHub**: push this folder.
3. **Render** (backend): New Web Service from the repo (or use `render.yaml`), root `backend`, build `npm install`, start `npm start`. Set env vars from `.env.example`. Set `CLIENT_ORIGIN` to your Vercel URL (comma-separate multiple).
4. **Vercel** (frontend): import the repo, root `frontend`, framework Vite. Set `VITE_API_URL` to the Render URL. `vercel.json` handles SPA routing.
5. Open the Vercel URL, register, and check the System panel: Backend, Database and AI provider should read Connected.

Render's free tier sleeps when idle, so reminders only fire while the server is awake and are marked "Due now" the next time it runs.

## Security notes
- API keys exist only in backend environment variables; the frontend never receives them.
- Passwords hashed with bcrypt (cost 12). JWT bearer sessions; "log out of all devices" revokes every token.
- Every request is validated with zod, sanitised against NoSQL operator injection, and rate limited (stricter on auth and AI routes). Helmet and a strict CORS allow-list are enabled.
- Every query is scoped by `userId`, so users cannot read or change each other's data.
- Markdown is rendered without raw HTML. External links open with `noopener`.
- Automation is propose → approve → run. Only fixed actions exist; websites must be on your approved list; desktop actions go through the companion's local allow-list. Microphone use can be switched off in Settings.
- The token is stored in `localStorage` so the frontend (Vercel) and backend (Render) can be on different domains. That is simple but readable by any script on the page; the strict markdown rendering is part of the mitigation. Consider httpOnly cookies on a shared parent domain for a hardened setup.

## Known limitations
- Reminders are checked every 15 seconds by the API process while it is running.
- Voice quality, languages and speech recognition accuracy depend on your browser and OS.
- The Web Speech API does not provide audio levels, so the orb waveform is an animation cue, not a live meter.
- Real phone calls require a valid Vapi private key, an outbound-capable phone number, a configured assistant, and a public HTTPS webhook URL; calls were not made during local validation.
