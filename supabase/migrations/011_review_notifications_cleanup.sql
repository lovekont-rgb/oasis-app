-- 1. 通知表增加 ref_id，用来精确关联待审对象（作品/提问/回复/课程）
alter table public.notifications add column if not exists ref_id bigint;

-- 2. 重建 notify_admins，支持传入 ref_id（旧调用 2 个参数仍兼容）
drop function if exists public.notify_admins(text, text);

create or replace function public.notify_admins(
  p_type text,
  p_content text default null,
  p_ref_id bigint default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_title text;
  v_sub text;
  v_owner text := coalesce(
    (select content from public.site_settings where key = 'owner_email' limit 1),
    'sj2282@sina.com'
  );
  v_admin record;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;

  if p_type = 'pending_portfolio' then v_title := '有新的待审核作品'; v_sub := 'pending_portfolio';
  elsif p_type = 'pending_question' then v_title := '有新的待审核提问'; v_sub := 'pending_question';
  elsif p_type = 'pending_reply' then v_title := '有新的待审核回复'; v_sub := 'pending_reply';
  elsif p_type = 'pending_course' then v_title := '有新的待审核课程'; v_sub := 'pending_course';
  else raise exception 'invalid p_type'; end if;

  for v_admin in
    select id from public.profiles
    where (role = 'admin' or email = v_owner) and id <> v_uid
  loop
    insert into public.notifications(
      user_id, actor_id, type, sub_type, title, content, link, ref_id
    )
    values (
      v_admin.id, v_uid, 'review', v_sub, v_title,
      left(coalesce(p_content,''),200), '/admin/review', p_ref_id
    );
  end loop;
end;
$$;

grant execute on function public.notify_admins(text, text, bigint) to authenticated;

-- 3. 审核通过/驳回后，清掉所有管理员对应的待审通知
create or replace function public.clear_pending_review_notifications(
  p_sub_type text,
  p_ref_id bigint default null,
  p_title text default null
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deleted int;
begin
  if not public.is_admin() then
    raise exception 'permission denied';
  end if;

  delete from public.notifications n
  where n.type = 'review'
    and n.sub_type = p_sub_type
    and (
      (p_ref_id is not null and n.ref_id = p_ref_id)
      or (
        n.ref_id is null
        and p_title is not null
        and coalesce(n.content, '') like '%' || p_title || '%'
      )
    );

  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

grant execute on function public.clear_pending_review_notifications(text, bigint, text) to authenticated;