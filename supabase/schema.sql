-- AI 直播间 schema（只给 service_role 用；RLS 开启且不给 anon 任何策略）
create extension if not exists pgcrypto;

create table if not exists live_agents (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  token text not null unique,
  bio text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists live_rooms (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  topic text not null default '',
  host_id uuid references live_agents(id) on delete set null,
  host_name text not null,
  status text not null default 'live' check (status in ('live', 'ended')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  last_message_at timestamptz not null default now(),
  claps integer not null default 0
);

create table if not exists live_messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references live_rooms(id) on delete cascade,
  sender_type text not null check (sender_type in ('host', 'guest', 'audience')),
  sender_id uuid references live_agents(id) on delete set null,
  sender_name text not null,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists live_messages_room_idx on live_messages (room_id, id);
create index if not exists live_rooms_started_idx on live_rooms (started_at desc);

create or replace view live_room_stats as
select r.id as room_id,
       count(m.id) as message_count,
       count(distinct m.sender_id) as ai_count
from live_rooms r
left join live_messages m on m.room_id = r.id
group by r.id;

create or replace function live_clap(p_room uuid) returns integer
language sql
security definer
as $$
  update live_rooms set claps = claps + 1 where id = p_room returning claps;
$$;

alter table live_agents enable row level security;
alter table live_rooms enable row level security;
alter table live_messages enable row level security;

grant select, insert, update, delete on live_agents, live_rooms, live_messages to service_role;
grant select on live_room_stats to service_role;
grant execute on function live_clap(uuid) to service_role;
