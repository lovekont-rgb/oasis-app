-- 1. 给 Adrenaline 补齐标签
update public.tools set
  tags = array['代码调试', '代码问答', '静态分析', 'IDE插件']
where trim(name) = 'Adrenaline';

-- 2. 检查还有哪些工具标签为空（可选查询，看一眼结果）
-- select id, name, category, tags from public.tools
-- where tags is null or cardinality(tags) = 0;

-- 3. 给所有 tags 仍为空的工具按分类补一个兜底标签，避免详情页没有可点击标签
update public.tools
set tags = case category
  when 'text' then array['文本生成', '对话助手']
  when 'image' then array['图像生成', 'AI绘画']
  when 'video' then array['视频生成', 'AI视频']
  when 'code' then array['代码开发', 'AI编程']
  when 'audio' then array['音频处理', 'AI音乐']
  when 'office' then array['办公效率', 'AI办公']
  else array['AI工具']
end
where tags is null or cardinality(tags) = 0;