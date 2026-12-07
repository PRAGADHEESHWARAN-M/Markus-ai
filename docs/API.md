# Markus AI — API reference

Base path `/api`. JSON in/out. Authenticated routes need `Authorization: Bearer <token>`.
Errors: `{ "error": "message", "details"?: [{path,message}], "code"?: "..." }`.
Every resource is scoped to the signed-in user; other users' ids return `404`.

## Public
| Method | Path | Notes |
|---|---|---|
| GET | `/health` | `{status, db, time}` |
| POST | `/auth/register` | `{name,email,password(8+)}` → `{token,user}` |
| POST | `/auth/login` | `{email,password}` → `{token,user}` (rate limited) |

## Auth / profile
| Method | Path | Notes |
|---|---|---|
| GET | `/auth/me` | current user |
| PATCH | `/auth/me` | `{name?, profile:{preferredName,bio,timezone}?, preferences:{workStyle}?}` |
| POST | `/auth/logout` | stateless acknowledgement |
| POST | `/auth/logout-all` | invalidates every issued token |

## Chat
| Method | Path | Notes |
|---|---|---|
| POST | `/chat/stream` | SSE. Body `{conversationId?, message?, regenerate?, webSearch?, timezone?}` |
| GET | `/conversations?q=&limit=` | list / search (title and message text) |
| GET/PATCH/DELETE | `/conversations/:id` | PATCH `{title}` |
| DELETE | `/conversations` | clear all |
| PATCH | `/conversations/:id/messages/:mid` | `{proposalStatus: saved\|dismissed}` |

SSE events: `meta {conversationId,title}` · `token {text}` · `sources {sources}` · `proposal {action}` · `notice {message}` · `error {message,code}` · `done {messageId?}`.
`proposal` is a suggestion only; nothing is saved or run until the client calls the matching endpoint.

## Data
`GET/POST /tasks`, `/reminders`, `/memories`, `/notes` and `PATCH/DELETE /<resource>/:id`.
- Tasks: `{title, description?, priority: low|medium|high, dueDate?, status?: pending|completed}`; filter `?status=`.
- Reminders: `{title, scheduledAt, status?: pending|dismissed}`; filter `?status=` (server sets `fired` when due).
- Memories: `{category: name|preference|instruction|project|reminder|other, content}`.
- Notes: `{title?, content}`.

## AI helpers
| Method | Path | Notes |
|---|---|---|
| POST | `/parse` | `{kind: task\|reminder, text, timezone}` → `{draft}` (nothing saved) |
| POST | `/search` | `{query, summarize?}` → `{results:[{title,url,snippet}], summary, note}` |

## Settings / stats
| Method | Path | Notes |
|---|---|---|
| GET | `/settings` | `{settings, providers[{name,configured}], searchConfigured, companionOnline}` (no keys) |
| PUT | `/settings` | partial update: voice, speechSpeed, notificationPreferences, aiProvider, microphoneEnabled, autoSpeak, approvedSites, workflows |
| GET | `/stats` | counts for the dashboard |

## Automation (permission based)
| Method | Path | Notes |
|---|---|---|
| GET | `/automation` | recent history |
| POST | `/automation/propose` | `{action,params,summary}` → status `proposed`. Runs nothing |
| POST | `/automation/:id/confirm` | runs it once; returns `{item, clientActions[]}` |
| POST | `/automation/:id/cancel` | cancel a proposal |
| POST | `/automation/companion-token` | 30-day token for the desktop companion |

Actions: `open_url {url}` (host must be in approved sites) · `copy_text {text}` · `create_note {title,content}` ·
`open_app {name}` and `organize_files {folder}` (desktop companion, its own allow-list) · `run_workflow {name}`.
No arbitrary shell commands exist.

## Calling Center (Vapi)
Authenticated endpoints use the configured Vapi assistant and outbound phone number. Phone numbers require explicit consent and spoken-code verification before test or manual calls.

| Method | Path | Notes |
|---|---|---|
| GET | `/calling` | settings, Vapi configuration status, recent calls |
| POST | `/calling/register-number` | `{phoneNumber, consent:true}`; initiates ownership verification |
| POST | `/calling/verify-number` | `{code}` |
| PUT | `/calling/settings` | language, quiet hours and daily call limit |
| POST | `/calling/test-call` | real test call |
| POST | `/calling/call-now` | `{message}`; real user-requested call |
| POST | `/calling/pause` | disables automatic calls |
| POST | `/calling/opt-out` | revokes phone-call consent |

Vapi calls the per-call secret callback at `/calling/webhooks/vapi/:token`. Vapi private keys remain server-side.

## Socket.IO
Connect with `auth: {token}`. Server emits `reminder:due {id,title,scheduledAt}` and `companion:status {online}`.
