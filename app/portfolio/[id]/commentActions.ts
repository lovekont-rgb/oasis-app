'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { isOwnerEmail } from '@/lib/auth/constants';

const MAX_COMMENT_LENGTH = 200;
const RATE_LIMIT_SECONDS = 15;

const SENSITIVE_WORDS = [
  // 原有词
  '赌博', '博彩', '色情', '裸聊', '约炮', '代孕', '办证', '发票',
  '加微信', '加V', '加v', 'vx', 'VX', 'QQ群', '代刷', '刷单',
  '兼职日结', '日赚', '躺赚', '****************', '草泥马', '妈的',
  'fuck', 'shit', 'http://', 'https://', 'www.',

  // 色情低俗
  '黄色视频', '成人视频', '裸照', '私密照', '一夜情', '找小姐',
  '上门服务', '特殊服务', '援交', '低俗', '露骨', '性暗示',
  '色情网站', '黄网', '资源群', '福利视频', '无码', '有码',

  // 赌博、诈骗、黑灰产
  '六合彩', '时时彩', '彩票平台', '彩票计划', '下注', '押注',
  '稳赚不赔', '内部消息', '包赢', '回血', '套现', '洗钱',
  '跑分', '资金盘', '杀猪盘', '刷单返利', '点赞返利',
  '刷单兼职', '代开发票', '假发票', '伪造证件', '假证',
  '银行卡出售', '电话卡出售', '实名账号', '账号交易',
  '代实名', '代解封', '破解软件', '外挂', '辅助工具',

  // 联系方式与站外导流
  '微信号', '威信', '微心', '薇信', '加微', '加我微',
  'V我', 'v我', '扣我', '私我', '私信联系', '主页有联系方式',
  'QQ', 'qq', 'Q群', 'q群', '企鹅群', '电报群', '飞机群',
  'Telegram', 'WhatsApp', 'Line', 'Discord',
  '手机号', '电话号码', '联系电话', '扫码加', '二维码',
  '点击链接', '复制链接', '短链接', '跳转链接', '外链',

  // 虚假宣传、营销诱导
  '免费领取', '限时免费', '最后一天', '名额有限', '错过再等一年',
  '包过', '保过', '百分百通过', '根治', '治愈', '特效神药',
  '快速减肥', '七天瘦', '月瘦', '暴富', '一夜暴富',
  '高薪日结', '在家赚钱', '轻松赚钱', '零门槛赚钱',
  '拉人头', '传销', '资金盘', '加盟骗局', '代理招商',

  // 辱骂、人身攻击
  '废物', '垃圾人', '脑残', '智障', '狗东西', '去死',
  '滚蛋', '贱人', '臭不要脸', '蠢货', '白痴', '神经病',
  'nmsl', 'cnm', 'tmd', 'md', 'sb', 'SB', 'wtf',
  'bitch', 'asshole', 'dick', 'porn', 'sex',

  // 暴力、违法、危险内容
  '杀人', '砍人', '自杀方法', '自残方法', '制毒', '炸药',
  '枪支', '弹药', '管制刀具', '毒品', '冰毒', '大麻',
  '走私', '偷税', '逃税', '黑客攻击', '盗号', '撞库',

  // 医疗、金融、教育等风险词
  '代考', '作弊', '答案出售', '考试答案', '论文代写',
  '代写作业', '代写论文', '医疗诊断', '偏方治病',
  '贷款代办', '黑户贷款', '无抵押贷', '信用卡套现',
  '虚拟货币交易', '炒币', '数字货币投资', '保本理财',
];

function containsSensitiveWord(text: string) {
  const lower = text.toLowerCase();
  return SENSITIVE_WORDS.some((w) => lower.includes(w.toLowerCase()));
}

export async function createPortfolioComment(portfolioId: number, rawContent: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { success: false as const, error: '请先登录再评论' };
  }

  const content = String(rawContent || '').trim();

  if (!content) {
    return { success: false as const, error: '评论内容不能为空' };
  }

  if (content.length > MAX_COMMENT_LENGTH) {
    return { success: false as const, error: `评论不能超过 ${MAX_COMMENT_LENGTH} 字` };
  }

  if (containsSensitiveWord(content)) {
    return { success: false as const, error: '评论包含敏感词或外链，请修改后再发' };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('is_muted, is_banned, username')
    .eq('id', user.id)
    .single();

  if (profile?.is_muted || profile?.is_banned) {
    return { success: false as const, error: '您的账号已被禁言或封禁，暂时不能评论' };
  }

  const { data: lastComment } = await supabase
    .from('portfolio_comments')
    .select('created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (lastComment?.created_at) {
    const diffMs = Date.now() - new Date(lastComment.created_at).getTime();
    if (diffMs < RATE_LIMIT_SECONDS * 1000) {
      const wait = Math.ceil((RATE_LIMIT_SECONDS * 1000 - diffMs) / 1000);
      return { success: false as const, error: `评论太频繁，请 ${wait} 秒后再试` };
    }
  }

  const { data, error } = await supabase
    .from('portfolio_comments')
    .insert({
      portfolio_id: portfolioId,
      user_id: user.id,
      user_name: profile?.username || user.email?.split('@')[0] || '用户',
      content,
    })
    .select()
    .single();

  if (error) {
    return { success: false as const, error: error.message || '评论失败' };
  }

  revalidatePath(`/portfolio/${portfolioId}`);
  return { success: true as const, comment: data };
}

export async function deletePortfolioComment(commentId: number) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return { success: false as const, error: '请先登录' };
  }

  const { data: comment } = await supabase
    .from('portfolio_comments')
    .select('id, user_id, portfolio_id')
    .eq('id', commentId)
    .maybeSingle();

  if (!comment) {
    return { success: false as const, error: '评论不存在或已删除' };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single();

  const isAdmin = isOwnerEmail(user.email) || profile?.role === 'admin';
  const isOwner = comment.user_id === user.id;

  if (!isAdmin && !isOwner) {
    return { success: false as const, error: '无权删除这条评论' };
  }

  const { error } = await supabase
    .from('portfolio_comments')
    .delete()
    .eq('id', commentId);

  if (error) {
    return { success: false as const, error: error.message || '删除失败' };
  }

  revalidatePath(`/portfolio/${comment.portfolio_id}`);
  return { success: true as const };
}