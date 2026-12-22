-- 1. 通知表补充合并字段
alter table public.notifications add column if not exists actor_count int not null default 1;
alter table public.notifications add column if not exists actor_ids uuid[] not null default '{}';

-- 2. 重建作品互动触发器（维护计数 + 合并互动通知）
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
  v_portfolio_title text;
  v_interaction_type text;
  v_interaction_user uuid;
  v_delta int;
  v_sub_type text;
  v_link text;
  v_existing_id bigint;
  v_existing_count int;
  v_existing_actors uuid[];
begin
  if tg_op = 'INSERT' then
    v_portfolio_id := new.portfolio_id;
    v_interaction_type := new.type;
    v_interaction_user := new.user_id;
    v_delta := 1;
  else
    v_portfolio_id := old.portfolio_id;
    v_interaction_type := old.type;
    v_interaction_user := old.user_id;
    v_delta := -1;
  end if;

  select user_id, title into v_portfolio_user_id, v_portfolio_title
  from public.portfolios
  where id = v_portfolio_id;

  -- 维护计数
  if v_interaction_type = 'like' then
    update public.portfolios
    set likes_count = greatest(0, likes_count + v_delta)
    where id = v_portfolio_id;
  elsif v_interaction_type = 'dislike' then
    update public.portfolios
    set dislikes_count = greatest(0, dislikes_count + v_delta)
    where id = v_portfolio_id;
  elsif v_interaction_type = 'collect' then
    update public.portfolios
    set collects_count = greatest(0, collects_count + v_delta)
    where id = v_portfolio_id;
  end if;

  -- 只有新增的点赞/收藏且不是自己给自己，才发/合并通知
  if tg_op = 'INSERT'
     and v_interaction_type in ('like','collect')
     and v_portfolio_user_id is not null
     and v_interaction_user is not null
     and v_interaction_user <> v_portfolio_user_id
  then
    v_sub_type := case when v_interaction_type = 'like' then 'portfolio_like' else 'portfolio_collect' end;
    v_link := '/portfolio/' || v_portfolio_id::text;

    -- 查找当前接收者是否有同类型未读通知
    select id, actor_count, actor_ids
    into v_existing_id, v_existing_count, v_existing_actors
    from public.notifications
    where user_id = v_portfolio_user_id
      and type = 'interaction'
      and sub_type = v_sub_type
      and link = v_link
      and is_read = false
    order by created_at desc
    limit 1;

    if v_existing_id is not null then
      -- 同一个人取消再点，不重复计数
      if not (v_interaction_user = any(coalesce(v_existing_actors, '{}'::uuid[]))) then
        update public.notifications
        set actor_count = coalesce(v_existing_count, 1) + 1,
            actor_ids = array_append(coalesce(v_existing_actors, '{}'::uuid[]), v_interaction_user),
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
  end if;

  return null;
end;
$$;

create trigger on_portfolio_interaction_all
after insert or delete on public.portfolio_interactions
for each row execute function public.handle_portfolio_interaction();

-- 3. 清理很久已读的通知（默认 90 天）
create or replace function public.cleanup_old_notifications()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted int;
begin
  delete from public.notifications
  where is_read = true
    and created_at < now() - interval '90 days';
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

grant execute on function public.cleanup_old_notifications() to anon, authenticated, service_role;