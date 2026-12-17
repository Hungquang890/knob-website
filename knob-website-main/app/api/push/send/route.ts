import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import * as webpush from 'web-push'

// Khởi tạo Supabase Admin bằng service_role key để đọc toàn bộ push_subscriptions
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// Cấu hình cặp khóa VAPID
if (
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY &&
  process.env.VAPID_PRIVATE_KEY
) {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:admin@thptthaiphien.edu.vn',
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY
  )
}

export async function POST(req: Request) {
  try {
    if (
      !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
      !process.env.VAPID_PRIVATE_KEY
    ) {
      return NextResponse.json(
        { error: 'Chưa cấu hình VAPID keys trên server.' },
        { status: 500 }
      )
    }

    const { title, content, visibility, targetUserIds } = await req.json()

    // 1. Lấy danh sách thiết bị đã đăng ký nhận thông báo
    let query = supabaseAdmin.from('push_subscriptions').select('*')

    // Nếu gửi chỉ định cho một số Chi đoàn / cá nhân
    if (
      visibility === 'specific_users' &&
      Array.isArray(targetUserIds) &&
      targetUserIds.length > 0
    ) {
      query = query.in('user_id', targetUserIds)
    }

    const { data: subscriptions, error } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    if (!subscriptions || subscriptions.length === 0) {
      return NextResponse.json({ sent: 0, message: 'Chưa có thiết bị nào đăng ký.' })
    }

    // 2. Tạo nội dung thông báo khớp với sw.js
    const payload = JSON.stringify({
      title: `(!) HỎA TỐC: ${title}`,
      body: content
        ? content.length > 120
          ? content.slice(0, 117) + '...'
          : content
        : 'Bạn có thông báo hỏa tốc mới từ Đoàn trường THPT Thái Phiên.',
      url: '/',
    })

    // 3. Gửi thông báo song song tới tất cả thiết bị
    let sent = 0
    const expiredIds: string[] = []

    await Promise.all(
      subscriptions.map(async (sub: any) => {
        const pushSubscription = sub.subscription || {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        }

        try {
          await webpush.sendNotification(pushSubscription, payload)
          sent++
        } catch (err: any) {
          // Nếu thiết bị đã hủy quyền hoặc hết hạn (404 / 410) thì đánh dấu xóa
          if (err.statusCode === 404 || err.statusCode === 410) {
            if (sub.id) expiredIds.push(sub.id)
          }
        }
      })
    )

    // 4. Dọn dẹp các subscription hết hạn
    if (expiredIds.length > 0) {
      await supabaseAdmin
        .from('push_subscriptions')
        .delete()
        .in('id', expiredIds)
    }

    return NextResponse.json({ sent, total: subscriptions.length })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Lỗi server khi gửi thông báo đẩy.' },
      { status: 500 }
    )
  }
}