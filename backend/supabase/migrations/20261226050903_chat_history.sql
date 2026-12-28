-- Chat history (user-facing threads). Semantic vector cache stays in backend memory.

create extension if not exists "pgcrypto";

create table if not exists public.chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'New chat',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key,
  chat_id uuid not null references public.chats (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  request_id text,
  metadata jsonb not null default '{}'::jsonb,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_chat_id_sort
  on public.chat_messages (chat_id, sort_order);

create or replace function public.set_chats_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists chats_updated_at on public.chats;
create trigger chats_updated_at
  before update on public.chats
  for each row
  execute function public.set_chats_updated_at();

alter table public.chats enable row level security;
alter table public.chat_messages enable row level security;

grant all on public.chats to service_role;
grant all on public.chat_messages to service_role;