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

create policy "portfolio_interactions_self_select"
on public.portfolio_interactions for select to authenticated
using (user_id::text = auth.uid()::text or public.is_admin());

create policy "portfolio_interactions_self_insert"
on public.portfolio_interactions for insert to authenticated
with check (user_id::text = auth.uid()::text);

create policy "portfolio_interactions_self_update"
on public.portfolio_interactions for update to authenticated
using (user_id::text = auth.uid()::text)
with check (user_id::text = auth.uid()::text);

create policy "portfolio_interactions_self_delete"
on public.portfolio_interactions for delete to authenticated
using (user_id::text = auth.uid()::text);