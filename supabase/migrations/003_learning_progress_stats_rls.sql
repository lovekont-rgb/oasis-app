drop policy if exists "learning_progress_author_select" on public.learning_progress;

create policy "learning_progress_author_select"
on public.learning_progress for select to authenticated
using (
  user_id::text = auth.uid()::text
  or exists (
    select 1 from public.courses c
    where c.id = learning_progress.course_id
      and c.author_id::text = auth.uid()::text
  )
  or exists (
    select 1 from public.profiles p
    where p.id::text = auth.uid()::text
      and p.role = 'admin'
  )
);