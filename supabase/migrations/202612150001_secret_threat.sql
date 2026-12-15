begin;

create schema if not exists st;
revoke all on schema st from public;

create table if not exists st.rooms (
  code text primary key,
  host uuid not null,
  status text not null default 'lobby' check (status in ('lobby', 'in-progress', 'ended')),
  turn_phase text not null default 'nominating',
  stage int not null default 0,
  min_players int not null default 5,
  max_players int not null default 10,
  player_order text[] not null default '{}',
  election_tracker int not null default 0,
  guardian_policies int not null default 0,
  shadow_policies int not null default 0,
  current_president_uid text,
  current_chancellor_candidate_uid text,
  current_chancellor_uid text,
  previous_president_uid text,
  previous_chancellor_uid text,
  special_return_uid text,
  winner text,
  win_reason text,
  last_policy_enacted text,
  veto_power_unlocked boolean not null default false,
  policy_deck text[] not null default '{}',
  policy_discard text[] not null default '{}',
  hand text[] not null default '{}',
  votes jsonb not null default '{}'::jsonb,
  last_investigated_uid text,
  created_at timestamptz not null default now(),
  touched_at timestamptz not null default clock_timestamp(),
  last_active_at timestamptz not null default clock_timestamp(),
  empty_since timestamptz
);

create table if not exists st.players (
  room text not null references st.rooms(code) on delete cascade,
  uid text not null,
  display_name text not null,
  seat int generated always as identity,
  is_bot boolean not null default false,
  is_alive boolean not null default true,
  role text,
  team text,
  investigated_by text,
  last_seen timestamptz not null default clock_timestamp(),
  primary key (room, uid)
);
create unique index if not exists st_player_names on st.players(room, lower(display_name));

create table if not exists st.logs (
  id bigint generated always as identity primary key,
  room text not null references st.rooms(code) on delete cascade,
  message text not null,
  type text not null default 'info',
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists st_logs_room_id on st.logs(room, id desc);

create table if not exists public.st_signal (
  code text primary key references st.rooms(code) on delete cascade,
  rev bigint not null default 0
);
alter table public.st_signal enable row level security;
revoke all on public.st_signal from public, anon, authenticated;
grant select on public.st_signal to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'st_signal'
  ) then
    alter publication supabase_realtime add table public.st_signal;
  end if;
end;
$$;

create or replace function st.member(room_code text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(
    select 1 from st.players
    where room = room_code and uid = auth.uid()::text and not is_bot
  );
$$;
revoke all on function st.member(text) from public;
grant execute on function st.member(text) to authenticated;

drop policy if exists st_signal_member on public.st_signal;
create policy st_signal_member on public.st_signal for select to authenticated
  using (st.member(code));

create or replace function st.log(room_code text, msg text, kind text default 'info') returns void
language sql set search_path = '' as $$
  insert into st.logs(room, message, type) values (room_code, msg, kind);
$$;

create or replace function st.touch(room_code text) returns void
language sql set search_path = '' as $$
  update st.rooms set touched_at = clock_timestamp(), last_active_at = clock_timestamp() where code = room_code;
  update public.st_signal set rev = rev + 1 where code = room_code;
$$;

create or replace function st.room_expired(r st.rooms) returns boolean
language sql stable set search_path = '' as $$
  select (r.empty_since is not null and r.empty_since < clock_timestamp() - interval '15 minutes')
    or (r.last_active_at < clock_timestamp() - interval '30 minutes');
$$;

create or replace function st.shuffle_text(arr text[]) returns text[]
language sql volatile set search_path = '' as $$
  select coalesce(array_agg(elem order by random()), '{}'::text[]) from unnest(arr) as elem;
$$;

create or replace function st.eligible_chancellors(r st.rooms) returns text[]
language plpgsql stable set search_path = '' as $$
declare
  alive_count int;
  res text[];
begin
  select count(*) into alive_count from st.players where room = r.code and is_alive;
  select coalesce(array_agg(uid order by seat), '{}'::text[]) into res
  from st.players
  where room = r.code
    and is_alive
    and uid <> r.current_president_uid
    and uid is distinct from r.previous_chancellor_uid
    and (alive_count <= 5 or uid is distinct from r.previous_president_uid);

  if coalesce(array_length(res, 1), 0) = 0 then
    select coalesce(array_agg(uid order by seat), '{}'::text[]) into res
    from st.players
    where room = r.code and is_alive and uid <> r.current_president_uid;
  end if;
  return res;
end;
$$;

create or replace function st.end_turn(room_code text, clear_terms boolean default false) returns void
language plpgsql set search_path = '' as $$
declare
  r st.rooms;
  ord text[];
  len int;
  base_uid text;
  idx int;
  next_idx int;
  next_uid text;
  attempts int := 0;
  p_alive boolean;
begin
  select * into r from st.rooms where code = room_code;
  ord := r.player_order;
  len := coalesce(array_length(ord, 1), 0);
  if len = 0 then return; end if;

  base_uid := coalesce(r.special_return_uid, r.current_president_uid);
  idx := array_position(ord, base_uid);
  if idx is null then idx := 1; end if;

  next_idx := (idx % len) + 1;
  loop
    next_uid := ord[next_idx];
    select is_alive into p_alive from st.players where room = room_code and uid = next_uid;
    exit when coalesce(p_alive, false) or attempts >= len;
    next_idx := (next_idx % len) + 1;
    attempts := attempts + 1;
  end loop;

  update st.rooms
    set previous_president_uid = case when clear_terms then null else current_president_uid end,
        previous_chancellor_uid = case when clear_terms then null else current_chancellor_uid end,
        current_president_uid = next_uid,
        special_return_uid = null,
        current_chancellor_candidate_uid = null,
        current_chancellor_uid = null,
        turn_phase = 'nominating',
        votes = '{}'::jsonb,
        hand = '{}'::text[],
        last_investigated_uid = null,
        stage = stage + 1
    where code = room_code;
end;
$$;

create or replace function st.enact_chaos(room_code text, reason_msg text) returns void
language plpgsql set search_path = '' as $$
declare
  r st.rooms;
  deck text[];
  discard_pile text[];
  enacted text;
  g_count int;
  s_count int;
begin
  select * into r from st.rooms where code = room_code;
  deck := r.policy_deck;
  discard_pile := r.policy_discard;
  if coalesce(array_length(deck, 1), 0) < 1 then
    deck := deck || st.shuffle_text(discard_pile);
    discard_pile := '{}'::text[];
  end if;
  enacted := deck[1];
  deck := coalesce(deck[2:], '{}'::text[]);
  g_count := r.guardian_policies + case when enacted = 'Guardian' then 1 else 0 end;
  s_count := r.shadow_policies + case when enacted = 'Shadow' then 1 else 0 end;

  if g_count >= 5 then
    update st.rooms
      set guardian_policies = g_count, shadow_policies = s_count, last_policy_enacted = enacted,
          policy_deck = deck, policy_discard = discard_pile, hand = '{}'::text[], election_tracker = 0,
          winner = 'Guardians', win_reason = '5 Guardian policies enacted',
          turn_phase = 'game_over', status = 'ended', stage = stage + 1
      where code = room_code;
    perform st.log(room_code, reason_msg || ' Guardian Policy enacted — Guardians Win!', 'success');
    return;
  elsif s_count >= 6 then
    update st.rooms
      set guardian_policies = g_count, shadow_policies = s_count, last_policy_enacted = enacted,
          policy_deck = deck, policy_discard = discard_pile, hand = '{}'::text[], election_tracker = 0,
          winner = 'Shadows', win_reason = '6 Shadow policies enacted',
          turn_phase = 'game_over', status = 'ended', stage = stage + 1
      where code = room_code;
    perform st.log(room_code, reason_msg || ' Shadow Policy enacted — Shadows Win!', 'danger');
    return;
  end if;

  update st.rooms
    set guardian_policies = g_count, shadow_policies = s_count, last_policy_enacted = enacted,
        policy_deck = deck, policy_discard = discard_pile, hand = '{}'::text[], election_tracker = 0,
        veto_power_unlocked = veto_power_unlocked or (s_count >= 5)
    where code = room_code;
  perform st.log(room_code, reason_msg || ' ' || enacted || ' Policy enacted by Chaos!', 'danger');
  perform st.end_turn(room_code, true);
end;
$$;

create or replace function st.resolve_voting_results(room_code text) returns void
language plpgsql set search_path = '' as $$
declare
  r st.rooms;
  yes_votes int;
  no_votes int;
  cand_role text;
  cand_name text;
  deck text[];
  discard_pile text[];
  drawn text[];
  tracker int;
begin
  select * into r from st.rooms where code = room_code;
  if r.turn_phase <> 'voting_results' then return; end if;

  select
    count(*) filter (where value = 'yes'),
    count(*) filter (where value = 'no')
    into yes_votes, no_votes
  from jsonb_each_text(r.votes);

  if yes_votes > no_votes then
    select role, display_name into cand_role, cand_name
    from st.players where room = room_code and uid = r.current_chancellor_candidate_uid;

    if r.shadow_policies >= 3 and cand_role = 'SecretThreat' then
      update st.rooms
        set current_chancellor_uid = r.current_chancellor_candidate_uid,
            winner = 'Shadows', win_reason = 'Secret Threat elected Chancellor after 3 Shadow policies',
            turn_phase = 'game_over', status = 'ended', stage = stage + 1
        where code = room_code;
      perform st.log(room_code, cand_name || ' (SECRET THREAT) elected Chancellor! Shadows Win!', 'danger');
      return;
    end if;

    deck := r.policy_deck;
    discard_pile := r.policy_discard;
    if coalesce(array_length(deck, 1), 0) < 3 then
      deck := deck || st.shuffle_text(discard_pile);
      discard_pile := '{}'::text[];
    end if;
    drawn := deck[1:3];
    deck := coalesce(deck[4:], '{}'::text[]);

    update st.rooms
      set current_chancellor_uid = r.current_chancellor_candidate_uid,
          turn_phase = 'legislating_president',
          policy_deck = deck,
          policy_discard = discard_pile,
          hand = drawn,
          election_tracker = 0,
          stage = stage + 1
      where code = room_code;
    perform st.log(room_code, 'Vote passed (' || yes_votes || '–' || no_votes || ')! ' || cand_name || ' elected Chancellor.', 'success');
  else
    tracker := r.election_tracker + 1;
    if tracker >= 3 then
      perform st.enact_chaos(room_code, '3 failed elections!');
    else
      update st.rooms set election_tracker = tracker where code = room_code;
      perform st.log(room_code, 'Vote failed (' || yes_votes || '–' || no_votes || '). Election tracker: ' || tracker || '/3.', 'warning');
      perform st.end_turn(room_code, false);
    end if;
  end if;
end;
$$;

create or replace function st.apply_discard(room_code text, discard_policy text) returns void
language plpgsql set search_path = '' as $$
declare
  r st.rooms;
  idx int;
  remaining text[];
  discard_pile text[];
  enacted text;
  g_count int;
  s_count int;
  total_players int;
  next_phase text;
  unlock_veto boolean;
begin
  select * into r from st.rooms where code = room_code;
  idx := array_position(r.hand, discard_policy);
  if idx is null then raise exception 'Selected policy is not in hand.'; end if;

  remaining := coalesce(r.hand[1:idx-1], '{}'::text[]) || coalesce(r.hand[idx+1:], '{}'::text[]);
  discard_pile := array_append(r.policy_discard, discard_policy);

  if r.turn_phase = 'legislating_president' then
    update st.rooms
      set hand = remaining, policy_discard = discard_pile,
          turn_phase = 'legislating_chancellor', stage = stage + 1
      where code = room_code;
    perform st.log(room_code, 'President discarded 1 policy and passed 2 to the Chancellor.', 'info');
    return;
  end if;

  enacted := remaining[1];
  g_count := r.guardian_policies + case when enacted = 'Guardian' then 1 else 0 end;
  s_count := r.shadow_policies + case when enacted = 'Shadow' then 1 else 0 end;
  unlock_veto := r.veto_power_unlocked or (s_count >= 5);

  if g_count >= 5 then
    update st.rooms
      set guardian_policies = g_count, shadow_policies = s_count, last_policy_enacted = enacted,
          hand = '{}'::text[], policy_discard = discard_pile, election_tracker = 0,
          veto_power_unlocked = unlock_veto,
          winner = 'Guardians', win_reason = '5 Guardian policies enacted',
          turn_phase = 'game_over', status = 'ended', stage = stage + 1
      where code = room_code;
    perform st.log(room_code, 'Guardian Policy enacted! Guardians Win!', 'success');
    return;
  elsif s_count >= 6 then
    update st.rooms
      set guardian_policies = g_count, shadow_policies = s_count, last_policy_enacted = enacted,
          hand = '{}'::text[], policy_discard = discard_pile, election_tracker = 0,
          veto_power_unlocked = unlock_veto,
          winner = 'Shadows', win_reason = '6 Shadow policies enacted',
          turn_phase = 'game_over', status = 'ended', stage = stage + 1
      where code = room_code;
    perform st.log(room_code, 'Shadow Policy enacted! Shadows Win!', 'danger');
    return;
  end if;

  if enacted = 'Guardian' then
    perform st.log(room_code, 'A Guardian Policy has been enacted! (' || g_count || '/5)', 'success');
  else
    perform st.log(room_code, 'A Shadow Policy has been enacted! (' || s_count || '/6)', 'danger');
  end if;

  total_players := coalesce(array_length(r.player_order, 1), 5);
  next_phase := 'nominating';
  if enacted = 'Shadow' then
    if s_count = 1 and total_players >= 9 and exists(
      select 1 from st.players where room = room_code and is_alive and uid <> r.current_president_uid and investigated_by is null
    ) then
      next_phase := 'pp_investigate';
    elsif s_count = 2 and exists(
      select 1 from st.players where room = room_code and is_alive and uid <> r.current_president_uid and investigated_by is null
    ) then
      next_phase := 'pp_investigate';
    elsif s_count = 3 then
      next_phase := case when total_players >= 7 then 'pp_special_election' else 'pp_peek' end;
    elsif s_count in (4, 5) then
      next_phase := 'pp_execution';
    end if;
  end if;

  update st.rooms
    set guardian_policies = g_count, shadow_policies = s_count, last_policy_enacted = enacted,
        hand = '{}'::text[], policy_discard = discard_pile, election_tracker = 0,
        veto_power_unlocked = unlock_veto
    where code = room_code;

  if next_phase = 'nominating' then
    perform st.end_turn(room_code, false);
  else
    update st.rooms set turn_phase = next_phase, stage = stage + 1 where code = room_code;
    perform st.log(room_code, 'Presidential Power unlocked: ' || upper(replace(next_phase, 'pp_', '')), 'warning');
  end if;
end;
$$;

create or replace function st.run_bots(room_code text) returns void
language plpgsql set search_path = '' as $$
declare
  step int;
  r st.rooms;
  pres st.players;
  chan st.players;
  bot_rec record;
  elig text[];
  pick_uid text;
  pick_name text;
  pick_role text;
  pick_team text;
  vote_val text;
  new_votes jsonb;
  required_votes int;
  vote_count int;
  discard_choice text;
begin
  for step in 1..20 loop
    select * into r from st.rooms where code = room_code;
    if r.status <> 'in-progress' or r.turn_phase = 'game_over' then exit; end if;

    select * into pres from st.players where room = room_code and uid = r.current_president_uid;
    select * into chan from st.players where room = room_code and uid = r.current_chancellor_uid;

    if r.turn_phase = 'nominating' and coalesce(pres.is_bot, false) then
      elig := st.eligible_chancellors(r);
      if coalesce(array_length(elig, 1), 0) = 0 then exit; end if;
      pick_uid := elig[1 + floor(random() * array_length(elig, 1))::int];
      select display_name into pick_name from st.players where room = room_code and uid = pick_uid;
      update st.rooms
        set current_chancellor_candidate_uid = pick_uid, turn_phase = 'voting', votes = '{}'::jsonb, stage = stage + 1
        where code = room_code;
      perform st.log(room_code, pres.display_name || ' nominated ' || pick_name || ' as Chancellor.', 'info');

    elsif r.turn_phase = 'voting' then
      new_votes := r.votes;
      for bot_rec in
        select uid, team from st.players
        where room = room_code and is_alive and is_bot and uid <> r.current_president_uid
      loop
        if (new_votes->>bot_rec.uid) is null then
          vote_val := case when random() < 0.65 then 'yes' else 'no' end;
          new_votes := new_votes || jsonb_build_object(bot_rec.uid, vote_val);
        end if;
      end loop;

      if new_votes = r.votes then exit; end if;

      select count(*) - 1 into required_votes from st.players where room = room_code and is_alive;
      select count(*) into vote_count from jsonb_object_keys(new_votes);

      if vote_count >= greatest(1, required_votes) then
        update st.rooms set votes = new_votes, turn_phase = 'voting_results', stage = stage + 1 where code = room_code;
        perform st.log(room_code, 'All votes cast. Revealing results...', 'info');
      else
        update st.rooms set votes = new_votes where code = room_code;
      end if;
      exit;

    elsif r.turn_phase = 'legislating_president' and coalesce(pres.is_bot, false) then
      if pres.team = 'Guardians' then
        discard_choice := case when 'Shadow' = any(r.hand) then 'Shadow' else r.hand[1] end;
      else
        discard_choice := case when 'Guardian' = any(r.hand) then 'Guardian' else r.hand[1] end;
      end if;
      perform st.apply_discard(room_code, discard_choice);

    elsif r.turn_phase = 'legislating_chancellor' and coalesce(chan.is_bot, false) then
      if chan.team = 'Guardians' then
        discard_choice := case when 'Shadow' = any(r.hand) then 'Shadow' else r.hand[1] end;
      else
        discard_choice := case when 'Guardian' = any(r.hand) then 'Guardian' else r.hand[1] end;
      end if;
      perform st.apply_discard(room_code, discard_choice);

    elsif r.turn_phase = 'veto_requested' and coalesce(pres.is_bot, false) then
      if (pres.team = 'Guardians' and not ('Guardian' = any(r.hand)))
        or (pres.team = 'Shadows' and not ('Shadow' = any(r.hand))) then
        update st.rooms set policy_discard = policy_discard || hand, hand = '{}'::text[] where code = room_code;
        if r.election_tracker + 1 >= 3 then
          perform st.enact_chaos(room_code, 'Veto approved (3rd failed govt)!');
        else
          update st.rooms set election_tracker = election_tracker + 1 where code = room_code;
          perform st.log(room_code, pres.display_name || ' approved the Veto.', 'warning');
          perform st.end_turn(room_code, false);
        end if;
      else
        update st.rooms set turn_phase = 'legislating_chancellor', stage = stage + 1 where code = room_code;
        perform st.log(room_code, pres.display_name || ' rejected the Veto.', 'info');
      end if;

    elsif r.turn_phase = 'pp_peek' and coalesce(pres.is_bot, false) then
      perform st.log(room_code, pres.display_name || ' peeked at the top 3 policies.', 'info');
      perform st.end_turn(room_code, false);

    elsif r.turn_phase = 'pp_investigate' and coalesce(pres.is_bot, false) then
      select uid, display_name into pick_uid, pick_name
      from st.players
      where room = room_code and is_alive and uid <> pres.uid and investigated_by is null
      order by random() limit 1;
      if pick_uid is not null then
        update st.players set investigated_by = pres.uid where room = room_code and uid = pick_uid;
        perform st.log(room_code, pres.display_name || ' investigated ' || pick_name || '.', 'info');
      end if;
      perform st.end_turn(room_code, false);

    elsif r.turn_phase = 'pp_special_election' and coalesce(pres.is_bot, false) then
      select uid, display_name into pick_uid, pick_name
      from st.players
      where room = room_code and is_alive and uid <> pres.uid
      order by random() limit 1;
      update st.rooms
        set special_return_uid = coalesce(special_return_uid, current_president_uid),
            current_president_uid = pick_uid,
            current_chancellor_candidate_uid = null,
            current_chancellor_uid = null,
            turn_phase = 'nominating',
            votes = '{}'::jsonb,
            stage = stage + 1
        where code = room_code;
      perform st.log(room_code, pres.display_name || ' called a Special Election for ' || pick_name || '.', 'warning');

    elsif r.turn_phase = 'pp_execution' and coalesce(pres.is_bot, false) then
      select uid, display_name, role, team into pick_uid, pick_name, pick_role, pick_team
      from st.players
      where room = room_code and is_alive and uid <> pres.uid
        and (pres.team <> 'Shadows' or role <> 'SecretThreat')
      order by random() limit 1;
      if pick_uid is null then exit; end if;
      update st.players set is_alive = false where room = room_code and uid = pick_uid;
      if pick_role = 'SecretThreat' then
        update st.rooms
          set winner = 'Guardians', win_reason = 'Secret Threat executed',
              turn_phase = 'game_over', status = 'ended', stage = stage + 1
          where code = room_code;
        perform st.log(room_code, pres.display_name || ' executed ' || pick_name || ' (SECRET THREAT)! Guardians Win!', 'success');
        exit;
      else
        perform st.log(room_code, pres.display_name || ' executed ' || pick_name || '.', 'danger');
        perform st.end_turn(room_code, false);
      end if;

    else
      exit;
    end if;
  end loop;
end;
$$;

create or replace function st.snapshot(room_code text, actor uuid) returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  r st.rooms;
  me st.players;
  actor_txt text := actor::text;
  total_players int;
  reveal_all boolean;
  can_see_hand boolean;
  can_see_peek boolean;
  elig text[];
begin
  select * into r from st.rooms where code = room_code;
  select * into me from st.players where room = room_code and uid = actor_txt;
  select count(*) into total_players from st.players where room = room_code;

  reveal_all := (r.turn_phase = 'game_over') or (me.uid is not null and not me.is_alive);
  can_see_hand := (r.turn_phase = 'legislating_president' and r.current_president_uid = actor_txt)
    or (r.turn_phase in ('legislating_chancellor', 'veto_requested') and r.current_chancellor_uid = actor_txt);
  can_see_peek := (r.turn_phase = 'pp_peek' and r.current_president_uid = actor_txt);
  elig := case when r.status = 'in-progress' and r.turn_phase = 'nominating' then st.eligible_chancellors(r) else '{}'::text[] end;

  return jsonb_build_object(
    'room', jsonb_build_object(
      'roomId', r.code,
      'hostUid', r.host::text,
      'status', r.status,
      'turnPhase', r.turn_phase,
      'stage', r.stage,
      'minPlayers', r.min_players,
      'maxPlayers', r.max_players,
      'playerOrder', to_jsonb(r.player_order),
      'electionTracker', r.election_tracker,
      'guardianPolicies', r.guardian_policies,
      'shadowPolicies', r.shadow_policies,
      'currentPresidentUid', r.current_president_uid,
      'currentChancellorCandidateUid', r.current_chancellor_candidate_uid,
      'currentChancellorUid', r.current_chancellor_uid,
      'previousPresidentUid', r.previous_president_uid,
      'previousChancellorUid', r.previous_chancellor_uid,
      'winner', r.winner,
      'winReason', r.win_reason,
      'lastPolicyEnacted', r.last_policy_enacted,
      'vetoPowerUnlocked', r.veto_power_unlocked,
      'deckCount', coalesce(array_length(r.policy_deck, 1), 0),
      'discardCount', coalesce(array_length(r.policy_discard, 1), 0),
      'eligibleChancellors', to_jsonb(elig),
      'hand', case when can_see_hand then to_jsonb(r.hand) else '[]'::jsonb end,
      'peekCards', case when can_see_peek then to_jsonb(r.policy_deck[1:3]) else '[]'::jsonb end,
      'votedUids', (select coalesce(jsonb_agg(k), '[]'::jsonb) from jsonb_object_keys(r.votes) k),
      'votes', case when r.turn_phase = 'voting_results' then r.votes else '{}'::jsonb end,
      'myVote', r.votes->>actor_txt,
      'lastInvestigated', case
        when r.turn_phase = 'pp_investigate_result' and r.current_president_uid = actor_txt and r.last_investigated_uid is not null then
          (select jsonb_build_object('uid', uid, 'displayName', display_name, 'team', team)
           from st.players where room = room_code and uid = r.last_investigated_uid)
        else null end,
      'investigations', (
        select coalesce(jsonb_object_agg(uid, team), '{}'::jsonb)
        from st.players where room = room_code and investigated_by = actor_txt
      ),
      'now', clock_timestamp()
    ),
    'me', jsonb_build_object(
      'uid', me.uid,
      'displayName', me.display_name,
      'isHost', (r.host::text = actor_txt),
      'isAlive', me.is_alive,
      'role', me.role,
      'team', me.team
    ),
    'players', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'uid', uid,
        'displayName', display_name,
        'isHost', (r.host::text = uid),
        'isAlive', is_alive,
        'isBot', is_bot,
        'online', (is_bot or last_seen > clock_timestamp() - interval '75 seconds'),
        'investigated', (investigated_by is not null),
        'role', case
          when r.status = 'lobby' then null
          when reveal_all or uid = actor_txt then role
          when me.role = 'Shadow' and role in ('Shadow', 'SecretThreat') then role
          when me.role = 'SecretThreat' and total_players <= 6 and role = 'Shadow' then role
          else null
        end,
        'team', case
          when r.status = 'lobby' then null
          when reveal_all or uid = actor_txt then team
          when me.role = 'Shadow' and role in ('Shadow', 'SecretThreat') then team
          when me.role = 'SecretThreat' and total_players <= 6 and role = 'Shadow' then team
          when investigated_by = actor_txt then team
          else null
        end
      ) order by coalesce(array_position(r.player_order, uid), seat + 1000)), '[]'::jsonb)
      from st.players where room = room_code
    ),
    'logs', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id::text,
        'message', message,
        'type', type,
        'createdAt', created_at
      ) order by id asc), '[]'::jsonb)
      from (
        select id, message, type, created_at from st.logs
        where room = room_code order by id desc limit 60
      ) latest_logs
    )
  );
end;
$$;

create or replace function public.st_play(
  action text, room_code text default '', value text default '', expected_stage int default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  actor_txt text := auth.uid()::text;
  chosen_code text := upper(btrim(room_code));
  input text := btrim(value);
  r st.rooms;
  me st.players;
  target_p st.players;
  inserted text;
  n int;
  human_count int;
  g_roles int;
  s_roles int;
  role_list text[];
  shuffled_uids text[];
  shuffled_roles text[];
  deck text[];
  i int;
  bot_uid text;
  bot_name text;
  elig text[];
  new_votes jsonb;
  required_votes int;
  vote_count int;
  pres_is_bot boolean;
begin
  if actor is null then raise exception 'Authentication required.'; end if;

  if action = 'create' then
    if input is null or char_length(input) not between 2 and 16 or input ~ '[[:cntrl:]]' then
      raise exception 'Codename must be 2–16 characters.';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(actor_txt, 29));
    if (select count(*) from st.rooms where host = actor and created_at > now() - interval '1 hour') >= 6 then
      raise exception 'You can create at most 6 operations per hour.';
    end if;

    -- Sweep expired rooms (empty > 15 min or inactive > 30 min)
    delete from st.rooms
      where code in (
        select expired.code from st.rooms expired
        where (expired.empty_since is not null and expired.empty_since < clock_timestamp() - interval '15 minutes')
          or expired.last_active_at < clock_timestamp() - interval '30 minutes'
        limit 50 for update skip locked
      );

    loop
      select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
        into chosen_code from generate_series(1, 6);
      insert into st.rooms(code, host, player_order) values (chosen_code, actor, array[actor_txt])
        on conflict do nothing returning code into inserted;
      exit when inserted is not null;
    end loop;

    insert into st.players(room, uid, display_name) values (chosen_code, actor_txt, input);
    insert into public.st_signal(code) values (chosen_code);
    return st.snapshot(chosen_code, actor);
  end if;

  if chosen_code is null or chosen_code !~ '^[A-HJ-NP-Z2-9]{4,6}$' then
    raise exception 'Enter a valid operation code.';
  end if;

  select * into r from st.rooms where code = chosen_code for update;
  if not found then raise exception 'Operation not found.'; end if;
  if st.room_expired(r) then
    delete from st.rooms where code = chosen_code;
    raise exception 'This operation closed due to inactivity.';
  end if;

  select * into me from st.players where room = chosen_code and uid = actor_txt;
  if not found then
    if action <> 'join' then raise exception 'You are not part of this operation.'; end if;
    if r.status <> 'lobby' then raise exception 'Operation already in progress.'; end if;
    if input is null or char_length(input) not between 2 and 16 or input ~ '[[:cntrl:]]' then
      raise exception 'Codename must be 2–16 characters.';
    end if;
    select count(*) into n from st.players where room = chosen_code;
    if n >= r.max_players then raise exception 'Operation is full.'; end if;
    if exists(select 1 from st.players where room = chosen_code and lower(display_name) = lower(input)) then
      raise exception 'That codename is already taken in this room.';
    end if;

    if n = 0 then
      update st.rooms
        set host = actor, empty_since = null, status = 'lobby', turn_phase = 'nominating',
            player_order = array[actor_txt], winner = null, win_reason = null
        where code = chosen_code;
      insert into st.players(room, uid, display_name) values (chosen_code, actor_txt, input);
    else
      insert into st.players(room, uid, display_name) values (chosen_code, actor_txt, input);
      update st.rooms set player_order = array_append(player_order, actor_txt) where code = chosen_code;
    end if;
    perform st.touch(chosen_code);
    return st.snapshot(chosen_code, actor);
  end if;

  if me.last_seen < clock_timestamp() - interval '15 seconds' or action <> 'sync' then
    update st.players set last_seen = clock_timestamp() where room = chosen_code and uid = actor_txt;
  end if;
  if r.last_active_at < clock_timestamp() - interval '45 seconds' then
    update st.rooms set last_active_at = clock_timestamp() where code = chosen_code;
  end if;

  if action in ('join', 'sync') then return st.snapshot(chosen_code, actor); end if;

  if expected_stage is not null and expected_stage is distinct from r.stage then
    return st.snapshot(chosen_code, actor) || jsonb_build_object('notice', 'State updated. Please review.');
  end if;

  case action
    when 'add_bot' then
      if r.status <> 'lobby' or r.host <> actor then raise exception 'Only the host can add AI agents.'; end if;
      select count(*) into n from st.players where room = chosen_code;
      if n >= r.max_players then raise exception 'Operation is full.'; end if;
      bot_uid := 'bot-' || substr(md5(random()::text || clock_timestamp()::text), 1, 8);
      bot_name := 'Agent-' || lpad((10 + floor(random() * 89)::int)::text, 2, '0');
      while exists(select 1 from st.players where room = chosen_code and lower(display_name) = lower(bot_name)) loop
        bot_name := 'Agent-' || lpad((100 + floor(random() * 899)::int)::text, 3, '0');
      end loop;
      insert into st.players(room, uid, display_name, is_bot) values (chosen_code, bot_uid, bot_name, true);
      update st.rooms set player_order = array_append(player_order, bot_uid), stage = stage + 1 where code = chosen_code;

    when 'kick' then
      if r.status <> 'lobby' or r.host <> actor then raise exception 'Only the host can remove agents.'; end if;
      if coalesce(input, '') = '' or input = actor_txt then raise exception 'Cannot remove yourself.'; end if;
      delete from st.players where room = chosen_code and uid = input;
      update st.rooms set player_order = array_remove(player_order, input), stage = stage + 1 where code = chosen_code;

    when 'leave' then
      if r.status not in ('lobby', 'ended') then return '{}'::jsonb; end if;
      delete from st.players where room = chosen_code and uid = actor_txt;
      update st.rooms set player_order = array_remove(player_order, actor_txt) where code = chosen_code;
      select count(*) into human_count from st.players where room = chosen_code and not is_bot;
      if human_count = 0 then
        -- Keep empty room open for 15 minutes so disconnected players can reclaim it
        delete from st.players where room = chosen_code;
        delete from st.logs where room = chosen_code;
        update st.rooms
          set empty_since = clock_timestamp(), status = 'lobby', turn_phase = 'nominating',
              player_order = '{}'::text[], winner = null, win_reason = null,
              stage = stage + 1, last_active_at = clock_timestamp()
          where code = chosen_code;
      else
        if r.host = actor then
          update st.rooms
            set host = (select uid::uuid from st.players where room = chosen_code and not is_bot order by seat limit 1)
            where code = chosen_code;
        end if;
        perform st.touch(chosen_code);
      end if;
      return '{}'::jsonb;

    when 'start' then
      if r.status <> 'lobby' or r.host <> actor then raise exception 'Only the host can start the operation.'; end if;
      select count(*) into n from st.players where room = chosen_code;
      if n < r.min_players or n > r.max_players then
        raise exception 'Need between 5 and 10 agents to start.';
      end if;

      g_roles := case n when 5 then 3 when 6 then 4 when 7 then 4 when 8 then 5 when 9 then 5 else 6 end;
      s_roles := case n when 5 then 1 when 6 then 1 when 7 then 2 when 8 then 2 when 9 then 3 else 3 end;
      role_list := array_fill('Guardian'::text, array[g_roles])
        || array_fill('Shadow'::text, array[s_roles])
        || array['SecretThreat'::text];
      shuffled_roles := st.shuffle_text(role_list);
      select array_agg(uid order by random()) into shuffled_uids from st.players where room = chosen_code;

      for i in 1..n loop
        update st.players
          set role = shuffled_roles[i],
              team = case when shuffled_roles[i] = 'Guardian' then 'Guardians' else 'Shadows' end,
              is_alive = true,
              investigated_by = null
          where room = chosen_code and uid = shuffled_uids[i];
      end loop;

      deck := st.shuffle_text(
        array_fill('Guardian'::text, array[6]) || array_fill('Shadow'::text, array[11])
      );
      delete from st.logs where room = chosen_code;
      update st.rooms
        set status = 'in-progress', turn_phase = 'nominating', stage = stage + 1,
            player_order = shuffled_uids,
            current_president_uid = shuffled_uids[1],
            current_chancellor_candidate_uid = null,
            current_chancellor_uid = null,
            previous_president_uid = null,
            previous_chancellor_uid = null,
            special_return_uid = null,
            election_tracker = 0,
            guardian_policies = 0,
            shadow_policies = 0,
            winner = null, win_reason = null, last_policy_enacted = null,
            veto_power_unlocked = false,
            policy_deck = deck, policy_discard = '{}'::text[], hand = '{}'::text[],
            votes = '{}'::jsonb, last_investigated_uid = null
        where code = chosen_code;
      perform st.log(chosen_code, 'Operation initialized! Roles assigned secretly.', 'success');
      perform st.run_bots(chosen_code);

    when 'reset' then
      if r.status <> 'ended' or r.host <> actor then raise exception 'Only the host can start a new operation.'; end if;
      delete from st.logs where room = chosen_code;
      update st.players
        set is_alive = true, role = null, team = null, investigated_by = null
        where room = chosen_code;
      update st.rooms
        set status = 'lobby', turn_phase = 'nominating', stage = stage + 1,
            current_president_uid = null, current_chancellor_candidate_uid = null, current_chancellor_uid = null,
            previous_president_uid = null, previous_chancellor_uid = null, special_return_uid = null,
            election_tracker = 0, guardian_policies = 0, shadow_policies = 0,
            winner = null, win_reason = null, last_policy_enacted = null, veto_power_unlocked = false,
            policy_deck = '{}'::text[], policy_discard = '{}'::text[], hand = '{}'::text[],
            votes = '{}'::jsonb, last_investigated_uid = null
        where code = chosen_code;

    when 'nominate' then
      if r.status <> 'in-progress' or r.turn_phase <> 'nominating' or r.current_president_uid <> actor_txt then
        raise exception 'Only the current President can nominate a Chancellor.';
      end if;
      elig := st.eligible_chancellors(r);
      if not (input = any(elig)) then
        raise exception 'That agent is not eligible for Chancellor (term-limited or eliminated).';
      end if;
      select * into target_p from st.players where room = chosen_code and uid = input;
      update st.rooms
        set current_chancellor_candidate_uid = target_p.uid, turn_phase = 'voting', votes = '{}'::jsonb, stage = stage + 1
        where code = chosen_code;
      perform st.log(chosen_code, me.display_name || ' nominated ' || target_p.display_name || ' as Chancellor.', 'info');
      perform st.run_bots(chosen_code);

    when 'vote' then
      if r.status <> 'in-progress' or r.turn_phase <> 'voting' then raise exception 'Voting is not open.'; end if;
      if not me.is_alive or actor_txt = r.current_president_uid then
        raise exception 'You cannot vote in this election.';
      end if;
      if input not in ('yes', 'no') then raise exception 'Invalid vote.'; end if;
      if (r.votes->>actor_txt) is not null then raise exception 'You already voted.'; end if;

      new_votes := r.votes || jsonb_build_object(actor_txt, input);
      select count(*) - 1 into required_votes from st.players where room = chosen_code and is_alive;
      select count(*) into vote_count from jsonb_object_keys(new_votes);

      if vote_count >= greatest(1, required_votes) then
        update st.rooms set votes = new_votes, turn_phase = 'voting_results', stage = stage + 1 where code = chosen_code;
        perform st.log(chosen_code, 'All votes cast. Revealing results...', 'info');
      else
        update st.rooms set votes = new_votes where code = chosen_code;
      end if;
      perform st.run_bots(chosen_code);

    when 'force_end_voting' then
      if r.status <> 'in-progress' or r.turn_phase <> 'voting' or r.host <> actor then
        raise exception 'Only the host can force end voting.';
      end if;
      new_votes := r.votes;
      for target_p in
        select * from st.players where room = chosen_code and is_alive and uid <> r.current_president_uid
      loop
        if (new_votes->>target_p.uid) is null then
          new_votes := new_votes || jsonb_build_object(target_p.uid, 'no');
        end if;
      end loop;
      update st.rooms set votes = new_votes, turn_phase = 'voting_results', stage = stage + 1 where code = chosen_code;
      perform st.log(chosen_code, 'Voting forced closed by Host. Missing votes counted as NEIN.', 'warning');

    when 'proceed_vote' then
      if r.status <> 'in-progress' or r.turn_phase <> 'voting_results' then
        raise exception 'Not in voting results phase.';
      end if;
      select is_bot into pres_is_bot from st.players where room = chosen_code and uid = r.current_president_uid;
      if r.current_president_uid <> actor_txt and not (coalesce(pres_is_bot, false) and r.host = actor) then
        raise exception 'Waiting for the President to proceed.';
      end if;
      perform st.resolve_voting_results(chosen_code);
      perform st.run_bots(chosen_code);

    when 'discard' then
      if r.status <> 'in-progress' then raise exception 'Game is not active.'; end if;
      if r.turn_phase = 'legislating_president' and r.current_president_uid <> actor_txt then
        raise exception 'Only the President can discard right now.';
      elsif r.turn_phase = 'legislating_chancellor' and r.current_chancellor_uid <> actor_txt then
        raise exception 'Only the Chancellor can discard right now.';
      elsif r.turn_phase not in ('legislating_president', 'legislating_chancellor') then
        raise exception 'Not in legislating phase.';
      end if;
      if input not in ('Guardian', 'Shadow') then raise exception 'Invalid policy.'; end if;
      perform st.apply_discard(chosen_code, input);
      perform st.run_bots(chosen_code);

    when 'request_veto' then
      if r.status <> 'in-progress' or r.turn_phase <> 'legislating_chancellor'
        or r.current_chancellor_uid <> actor_txt or not r.veto_power_unlocked then
        raise exception 'Veto is not available right now.';
      end if;
      update st.rooms set turn_phase = 'veto_requested', stage = stage + 1 where code = chosen_code;
      perform st.log(chosen_code, me.display_name || ' requested a Veto!', 'warning');
      perform st.run_bots(chosen_code);

    when 'respond_veto' then
      if r.status <> 'in-progress' or r.turn_phase <> 'veto_requested' or r.current_president_uid <> actor_txt then
        raise exception 'Only the President can respond to a Veto.';
      end if;
      if input = 'approve' then
        update st.rooms set policy_discard = policy_discard || hand, hand = '{}'::text[] where code = chosen_code;
        if r.election_tracker + 1 >= 3 then
          perform st.enact_chaos(room_code => chosen_code, reason_msg => 'Veto approved (3rd failed govt)!');
        else
          update st.rooms set election_tracker = election_tracker + 1 where code = chosen_code;
          perform st.log(chosen_code, 'President approved the Veto. Policies discarded.', 'warning');
          perform st.end_turn(chosen_code, false);
        end if;
      elsif input = 'reject' then
        update st.rooms set turn_phase = 'legislating_chancellor', stage = stage + 1 where code = chosen_code;
        perform st.log(chosen_code, 'President rejected the Veto. Chancellor must enact a policy.', 'info');
      else
        raise exception 'Invalid veto response.';
      end if;
      perform st.run_bots(chosen_code);

    when 'investigate' then
      if r.status <> 'in-progress' or r.turn_phase <> 'pp_investigate' or r.current_president_uid <> actor_txt then
        raise exception 'Cannot investigate right now.';
      end if;
      select * into target_p from st.players
      where room = chosen_code and uid = input and is_alive and uid <> actor_txt and investigated_by is null;
      if not found then raise exception 'Select an eligible, uninvestigated agent.'; end if;
      update st.players set investigated_by = actor_txt where room = chosen_code and uid = target_p.uid;
      update st.rooms set last_investigated_uid = target_p.uid, turn_phase = 'pp_investigate_result', stage = stage + 1
        where code = chosen_code;
      perform st.log(chosen_code, me.display_name || ' investigated ' || target_p.display_name || '.', 'info');

    when 'end_investigate' then
      if r.status <> 'in-progress' or r.turn_phase <> 'pp_investigate_result' or r.current_president_uid <> actor_txt then
        raise exception 'Cannot end investigation right now.';
      end if;
      perform st.end_turn(chosen_code, false);
      perform st.run_bots(chosen_code);

    when 'execute' then
      if r.status <> 'in-progress' or r.turn_phase <> 'pp_execution' or r.current_president_uid <> actor_txt then
        raise exception 'Cannot execute right now.';
      end if;
      select * into target_p from st.players
      where room = chosen_code and uid = input and is_alive and uid <> actor_txt;
      if not found then raise exception 'Select a living agent to execute.'; end if;
      update st.players set is_alive = false where room = chosen_code and uid = target_p.uid;
      if target_p.role = 'SecretThreat' then
        update st.rooms
          set winner = 'Guardians', win_reason = 'Secret Threat executed',
              turn_phase = 'game_over', status = 'ended', stage = stage + 1
          where code = chosen_code;
        perform st.log(chosen_code, me.display_name || ' executed ' || target_p.display_name || ' (SECRET THREAT)! Guardians Win!', 'success');
      else
        perform st.log(chosen_code, me.display_name || ' executed ' || target_p.display_name || '.', 'danger');
        perform st.end_turn(chosen_code, false);
        perform st.run_bots(chosen_code);
      end if;

    when 'special_election' then
      if r.status <> 'in-progress' or r.turn_phase <> 'pp_special_election' or r.current_president_uid <> actor_txt then
        raise exception 'Cannot call Special Election right now.';
      end if;
      select * into target_p from st.players
      where room = chosen_code and uid = input and is_alive and uid <> actor_txt;
      if not found then raise exception 'Select a living agent.'; end if;
      update st.rooms
        set special_return_uid = coalesce(special_return_uid, current_president_uid),
            current_president_uid = target_p.uid,
            current_chancellor_candidate_uid = null,
            current_chancellor_uid = null,
            turn_phase = 'nominating',
            votes = '{}'::jsonb,
            stage = stage + 1
        where code = chosen_code;
      perform st.log(chosen_code, me.display_name || ' called a Special Election for ' || target_p.display_name || '.', 'warning');
      perform st.run_bots(chosen_code);

    when 'end_peek' then
      if r.status <> 'in-progress' or r.turn_phase <> 'pp_peek' or r.current_president_uid <> actor_txt then
        raise exception 'Cannot end policy peek right now.';
      end if;
      perform st.log(chosen_code, me.display_name || ' finished peeking at the top 3 policies.', 'info');
      perform st.end_turn(chosen_code, false);
      perform st.run_bots(chosen_code);

    else
      raise exception 'Unknown operation command.';
  end case;

  perform st.touch(chosen_code);
  return st.snapshot(chosen_code, actor);
end;
$$;

revoke all on function public.st_play(text, text, text, int) from public, anon;
grant execute on function public.st_play(text, text, text, int) to authenticated;

commit;
