-- 允许管理员读取和更新所有用户资料
drop policy if exists "profiles_admin_select" on public.profiles;
create policy "profiles_admin_select" on public.profiles
for select to authenticated
using (public.is_admin());

drop policy if exists "profiles_admin_update" on public.profiles;
create policy "profiles_admin_update" on public.profiles
for update to authenticated
using (public.is_admin())
with check (public.is_admin());

-- 确保进阶课解锁表管理员权限存在
drop policy if exists "advanced_unlocks_admin_all" on public.advanced_unlocks;
create policy "advanced_unlocks_admin_all" on public.advanced_unlocks
for all to authenticated
using (public.is_admin())
with check (public.is_admin());