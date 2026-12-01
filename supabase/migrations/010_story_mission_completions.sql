-- Story missions replace the old daily quiz interaction with narrative choices.
-- The application writes completions server-side using the service role only.
create table if not exists public.user_story_mission_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  day_number smallint not null check (day_number between 1 and 24),
  choice_id text not null,
  completed_at timestamptz not null default now(),
  constraint user_story_mission_completions_user_day_key unique (user_id, day_number)
);

alter table public.user_story_mission_completions enable row level security;

drop policy if exists "Users can read own story mission completions"
  on public.user_story_mission_completions;
create policy "Users can read own story mission completions"
  on public.user_story_mission_completions
  for select to authenticated
  using (auth.uid() = user_id);

-- No client INSERT/UPDATE/DELETE policies: completion is validated by a Server Action.
grant select on public.user_story_mission_completions to authenticated;
