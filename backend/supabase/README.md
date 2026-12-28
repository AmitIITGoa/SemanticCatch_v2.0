# Supabase (chat history)

Chat threads live in Supabase Postgres (`chats`, `chat_messages`). The semantic cache lives in Redis (3h TTL) and is not stored here.

Runtime code: `src/lib/supabase/` (`client.ts`, `chatRepository.ts`). Migrations: `supabase/migrations/`.

## Setup

1. `brew install supabase/tap/supabase`
2. From `backend/`: `supabase login`, then `npm run db:link -- --project-ref <ref>` (asks for the DB password)
3. In `backend/.env` set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (Dashboard -> Settings -> API Keys)
4. `npm run db:push`

## Commands

| Command | Purpose |
|---------|---------|
| `npm run db:migration:new -- <name>` | New migration file |
| `npm run db:push` | Apply pending migrations to the linked project |
| `npm run db:status` | Local vs remote migration state |

Do not commit `.temp/` or secrets.
