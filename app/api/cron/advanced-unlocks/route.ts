import { NextResponse } from 'next/server'
import { connection } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'

export async function GET(request: Request) {
  await connection()

  const secret = process.env.CRON_SECRET
  if (secret) {
    const auth = request.headers.get('authorization')
    if (auth !== `Bearer ${secret}`) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
    }
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: 'missing supabase env' }, { status: 500 })
  }

  const supabase = createSupabaseClient(supabaseUrl, supabaseKey)

  const { data: processed, error } = await supabase.rpc('sync_all_advanced_unlocks')
  if (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }

  let deletedNotifications = 0
  try {
    const { data: cleaned } = await supabase.rpc('cleanup_old_notifications')
    deletedNotifications = (cleaned as number) || 0
  } catch {}

  return NextResponse.json({
    success: true,
    processed,
    deletedNotifications,
  })
}