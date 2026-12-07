# Milestone map

| # | Milestone | Where |
|---|---|---|
| 1 | Setup, design system, dashboard | `frontend/tailwind.config.js`, `src/pages/Dashboard.jsx`, `components/Orb.jsx` |
| 2 | Auth, APIs, MongoDB | `backend/routes/auth.js`, `models/*`, `middleware/*`, `frontend/src/context/AuthContext.jsx`, `pages/AuthPages.jsx` |
| 3 | AI chat and history | `backend/routes/chat.js`, `services/ai.js`, `frontend/src/pages/Chat.jsx` |
| 4 | Voice | `frontend/src/hooks/useSpeech.js`, voice mode in `Chat.jsx`, voice settings |
| 5 | Memory and context | `backend/models/Memory.js`, `services/prompt.js`, `utils/context.js`, `pages/Memory.jsx` |
| 6 | Tasks and reminders | `routes/index.js` (CRUD), `services/scheduler.js`, `routes/parse.js`, Socket.IO in `AppContext.jsx` |
| 7 | Web search | `backend/services/search.js`, `routes/search.js`, `pages/WebSearch.jsx` |
| 8 | Automation | `backend/services/automation.js`, `routes/automation.js`, `components/ProposalCard.jsx`, `companion/` |
| 9 | Testing, security, deploy | `backend/test/`, `middleware/security.js`, `render.yaml`, `vercel.json`, `.github/workflows/ci.yml`, README |
