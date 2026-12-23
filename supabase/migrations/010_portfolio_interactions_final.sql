-- 1. 统一作品互动的 RLS：登录用户可读全部互动，但只能增删自己的
do $$
declare r record;
begin
  for r in
    select policyname
    from pg_policies
    where schemaname = 'public'
      and tablename = 'portfolio_interactions'
  loop
    execute format('drop policy if exists %I on public.portfolio_interactions', r.policyname);
  end loop;
end $$;

alter table public.portfolio_interactions enable row level security;

create policy "portfolio_interactions_select_auth"
on public.portfolio_interactions for select to authenticated
using (true);

create policy "portfolio_interactions_insert_self"
on public.portfolio_interactions for insert to authenticated
with check (user_id::text = auth.uid()::text);

create policy "portfolio_interactions_update_self"
on public.portfolio_interactions for update to authenticated
using (user_id::text = auth.uid()::text)
with check (user_id::text = auth.uid()::text);

create policy "portfolio_interactions_delete_self"
on public.portfolio_interactions for delete to authenticated
using (user_id::text = auth.uid()::text);

-- 2. 重建触发器：计数 + 合并通知 + 取消点赞/收藏时撤回未读通知
drop trigger if exists on_portfolio_interaction_all on public.portfolio_interactions;

create or replace function public.handle_portfolio_interaction()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_portfolio_id bigint;
  v_portfolio_user_id uuid;
  v_interaction_type text;
  v_interaction_user uuid;
  v_delta int;
  v_sub_type text;
  v_link text;
  v_existing_id bigint;
  v_existing_count int;
  v_existing_actors uuid[];
  v_existing_actor_id uuid;
  v_new_actors uuid[];
  v_new_count int;
  v_is_insert boolean;
begin
  if tg_op = 'INSERT' then
    v_portfolio_id := new.portfolio_id;
    v_interaction_type := new.type;
    v_interaction_user := new.user_id;
    v_delta := 1;
    v_is_insert := true;
  else
    v_portfolio_id := old.portfolio_id;
    v_interaction_type := old.type;
    v_interaction_user := old.user_id;
    v_delta := -1;
    v_is_insert := false;
  end if;

  select user_id into v_portfolio_user_id
  from public.portfolios
  where id = v_portfolio_id;

  -- 维护计数
  if v_interaction_type = 'like' then
    update public.portfolios
    set likes_count = greatest(0, coalesce(likes_count, 0) + v_delta)
    where id = v_portfolio_id;
  elsif v_interaction_type = 'dislike' then
    update public.portfolios
    set dislikes_count = greatest(0, coalesce(dislikes_count, 0) + v_delta)
    where id = v_portfolio_id;
  elsif v_interaction_type = 'collect' then
    update public.portfolios
    set collects_count = greatest(0, coalesce(collects_count, 0) + v_delta)
    where id = v_portfolio_id;
  end if;

  -- 只有点赞/收藏才处理通知，且自己给自己不通知
  if v_interaction_type in ('like', 'collect')
     and v_portfolio_user_id is not null
     and v_interaction_user is not null
     and v_interaction_user <> v_portfolio_user_id
  then
    v_sub_type := case when v_interaction_type = 'like' then 'portfolio_like' else 'portfolio_collect' end;
    v_link := '/portfolio/' || v_portfolio_id::text;

    select id, actor_id, actor_count, actor_ids
    into v_existing_id, v_existing_actor_id, v_existing_count, v_existing_actors
    from public.notifications
    where user_id = v_portfolio_user_id
      and type = 'interaction'
      and sub_type = v_sub_type
      and link = v_link
      and is_read = false
    order by created_at desc
    limit 1;

    if v_is_insert then
      if v_existing_id is not null then
        v_new_actors := coalesce(v_existing_actors, '{}'::uuid[]);
        if not (v_interaction_user = any(v_new_actors)) then
          v_new_actors := array_append(v_new_actors, v_interaction_user);
          update public.notifications
          set actor_ids = v_new_actors,
              actor_count = array_length(v_new_actors, 1),
              actor_id = coalesce(v_existing_actor_id, v_interaction_user),
              created_at = now()
          where id = v_existing_id;
        end if;
      else
        insert into public.notifications(
          user_id, actor_id, type, sub_type, title, content, link, actor_count, actor_ids
        )
        values (
          v_portfolio_user_id,
          v_interaction_user,
          'interaction',
          v_sub_type,
          case when v_interaction_type = 'like' then '你的作品被点赞了' else '你的作品被收藏了' end,
          null,
          v_link,
          1,
          array[v_interaction_user]
        );
      end if;
    else
      -- 取消点赞/收藏：从对应的未读合并通知里撤回这个人
      if v_existing_id is not null then
        v_new_actors := array_remove(coalesce(v_existing_actors, '{}'::uuid[]), v_interaction_user);
        v_new_count := coalesce(array_length(v_new_actors, 1), 0);

        if v_new_count <= 0 then
          delete from public.notifications where id = v_existing_id;
        else
          update public.notifications
          set actor_ids = v_new_actors,
              actor_count = v_new_count,
              actor_id = case
                when v_existing_actor_id = v_interaction_user then v_new_actors[1]
                else v_existing_actor_id
              end,
              created_at = now()
          where id = v_existing_id;
        end if;
      end if;
    end if;
  end if;

  return null;
end;
$$;

create trigger on_portfolio_interaction_all
after insert or delete on public.portfolio_interactions
for each row execute function public.handle_portfolio_interaction();

-- 3. 统一互动 RPC：切换点赞/踩/收藏，保证互斥、只操作自己
create or replace function public.toggle_portfolio_interaction(
  p_portfolio_id bigint,
  p_type text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_exists boolean;
  v_active boolean;
  v_likes int;
  v_dislikes int;
  v_collects int;
begin
  if v_uid is null then
    raise exception 'not authenticated';
  end if;

  if p_type not in ('like', 'dislike', 'collect') then
    raise exception 'invalid interaction type';
  end if;

  if not exists (select 1 from public.portfolios where id = p_portfolio_id) then
    raise exception 'portfolio not found';
  end if;

  -- 点赞和踩互斥
  if p_type in ('like', 'dislike') then
    delete from public.portfolio_interactions
    where portfolio_id = p_portfolio_id
      and user_id = v_uid
      and type = case when p_type = 'like' then 'dislike' else 'like' end;
  end if;

  select exists(
    select 1 from public.portfolio_interactions
    where portfolio_id = p_portfolio_id
      and user_id = v_uid
      and type = p_type
  ) into v_exists;

  if v_exists then
    delete from public.portfolio_interactions
    where portfolio_id = p_portfolio_id
      and user_id = v_uid
      and type = p_type;
    v_active := false;
  else
    insert into public.portfolio_interactions (portfolio_id, user_id, type)
    values (p_portfolio_id, v_uid, p_type)
    on conflict (portfolio_id, user_id, type) do nothing;
    v_active := true;
  end if;

  select likes_count, dislikes_count, collects_count
  into v_likes, v_dislikes, v_collects
  from public.portfolios
  where id = p_portfolio_id;

  return jsonb_build_object(
    'success', true,
    'active', v_active,
    'likes_count', coalesce(v_likes, 0),
    'dislikes_count', coalesce(v_dislikes, 0),
    'collects_count', coalesce(v_collects, 0)
  );
end;
$$;

grant execute on function public.toggle_portfolio_interaction(bigint, text) to authenticated;

-- 4. 清理之前测试遗留的“已取消但未读通知还在”的幽灵通知
delete from public.notifications n
where n.type = 'interaction'
  and n.sub_type in ('portfolio_like', 'portfolio_collect')
  and n.is_read = false
  and n.link ~ '^/portfolio/[0-9]+$'
  and not exists (
    select 1
    from public.portfolio_interactions pi
    where pi.portfolio_id = split_part(n.link, '/', 3)::bigint
      and pi.user_id = n.actor_id
      and pi.type = case when n.sub_type = 'portfolio_like' then 'like' else 'collect' end
  );