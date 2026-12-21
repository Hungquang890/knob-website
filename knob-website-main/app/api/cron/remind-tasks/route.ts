import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET(req: Request) {
  // 1. Bảo mật: Chỉ cho phép Vercel Cron gọi bằng CRON_SECRET
  const authHeader = req.headers.get('authorization')
  if (
    process.env.CRON_SECRET &&
    authHeader !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const now = new Date()
    const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000)

    // 2. Lấy các nhiệm vụ sắp đến hạn trong vòng 24 giờ tới
    const { data: tasks, error: taskError } = await supabaseAdmin
      .from('tasks')
      .select('id, title, deadline, target_type, target_user_ids')
      .gt('deadline', now.toISOString())
      .lte('deadline', in24Hours.toISOString())

    if (taskError) throw taskError
    if (!tasks || tasks.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'Không có nhiệm vụ nào sắp đến hạn trong 24 giờ tới.',
      })
    }

    // 3. Lấy toàn bộ tài khoản Chi đoàn đang hoạt động
    const { data: classAccounts } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('role', 'class_account')
      .eq('is_active', true)

    const allClassIds = (classAccounts || []).map((c) => c.id)
    const baseUrl =
      process.env.NEXT_PUBLIC_SITE_URL || `https://${process.env.VERCEL_URL}`

    let totalUsersReminded = 0
    const summary: { task: string; reminded: number }[] = []

    // 4. Kiểm tra từng nhiệm vụ
    for (const task of tasks) {
      // Xác định đúng danh sách người được giao
      const targetIds: string[] =
        task.target_type === 'specific_users' &&
        Array.isArray(task.target_user_ids) &&
        task.target_user_ids.length > 0
          ? task.target_user_ids
          : allClassIds

      if (targetIds.length === 0) continue

      // Lấy những người đã nộp bài
      const { data: submissions } = await supabaseAdmin
        .from('task_submissions')
        .select('user_id')
        .eq('task_id', task.id)

      const submittedSet = new Set((submissions || []).map((s) => s.user_id))
      const unsubmittedIds = targetIds.filter((id) => !submittedSet.has(id))

      if (unsubmittedIds.length === 0) continue

      const deadlineStr = new Date(task.deadline).toLocaleString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
      })

      const notifTitle = `⏰ Nhắc hạn nộp: ${task.title}`
      const notifContent = `Nhiệm vụ sẽ hết hạn lúc ${deadlineStr}. Vui lòng hoàn thành và nộp bài đúng hạn!`

      // 4a. Lưu vào bảng notifications trong web
      const notifRows = unsubmittedIds.map((userId) => ({
        user_id: userId,
        title: notifTitle,
        message: notifContent,
        link: '/tasks',
        is_read: false,
      }))
      await supabaseAdmin.from('notifications').insert(notifRows)

      // 4b. Gửi thông báo đẩy (Web Push) qua API sẵn có
      await fetch(`${baseUrl}/api/push/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: notifTitle,
          content: notifContent,
          visibility: 'specific_users',
          targetUserIds: unsubmittedIds,
        }),
      })

      totalUsersReminded += unsubmittedIds.length
      summary.push({ task: task.title, reminded: unsubmittedIds.length })
    }

    return NextResponse.json({
      success: true,
      tasksChecked: tasks.length,
      totalUsersReminded,
      summary,
    })
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}