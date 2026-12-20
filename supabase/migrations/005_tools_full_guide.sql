alter table public.tools add column if not exists use_cases text[] default '{}';
alter table public.tools add column if not exists usage_steps jsonb default '[]'::jsonb;
alter table public.tools add column if not exists tips text[] default '{}';
alter table public.tools add column if not exists platforms text[] default '{}';
alter table public.tools add column if not exists difficulty text default '入门';

comment on column public.tools.use_cases is '适合场景/能交付什么';
comment on column public.tools.usage_steps is '新手上手步骤 [{title, desc}]';
comment on column public.tools.tips is '避坑提醒/使用技巧';
comment on column public.tools.platforms is '支持平台';
comment on column public.tools.difficulty is '使用难度：入门/进阶';