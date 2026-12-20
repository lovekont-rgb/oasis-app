insert into public.site_settings (key, content)
values ('owner_email', 'sj2282@sina.com')
on conflict (key) do update set content = excluded.content;

create or replace function public.is_admin() returns boolean
language sql stable security definer as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
  or (auth.jwt() ->> 'email') = coalesce(
    (select content from public.site_settings where key = 'owner_email' limit 1),
    'sj2282@sina.com'
  );
$$;

create or replace function public.notify_admins(p_type text, p_content text default null)
returns void language plpgsql security definer set search_path = public as $$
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

  for v_admin in select id from public.profiles
    where (role = 'admin' or email = v_owner) and id <> v_uid
  loop
    insert into public.notifications(user_id, actor_id, type, sub_type, title, content, link)
    values (v_admin.id, v_uid, 'review', v_sub, v_title, left(coalesce(p_content,''),200), '/admin/review');
  end loop;
end; $$;