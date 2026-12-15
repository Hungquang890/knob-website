import { NextResponse } from 'next/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'

export async function POST(request: Request) {
  try {
    // 1. Xác thực người gọi API có phải Admin hoặc Bí thư Đoàn trường không
    const supabaseServer = await createServerClient()
    const {
      data: { user: caller },
    } = await supabaseServer.auth.getUser()

    if (!caller) {
      return NextResponse.json(
        { error: 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.' },
        { status: 401 }
      )
    }

    const { data: callerProfile } = await supabaseServer
      .from('profiles')
      .select('role')
      .eq('id', caller.id)
      .single()

    if (!callerProfile || !['admin', 'youth_secretary'].includes(callerProfile.role)) {
      return NextResponse.json(
        { error: 'Bạn không có quyền đặt lại mật khẩu của người dùng khác.' },
        { status: 403 }
      )
    }

    // 2. Đọc dữ liệu gửi lên
    const body = await request.json()
    const targetUserId = String(body.userId || '').trim()
    const newPassword = String(body.newPassword || '').trim()

    if (!targetUserId) {
      return NextResponse.json(
        { error: 'Thiếu ID tài khoản cần đặt lại mật khẩu.' },
        { status: 400 }
      )
    }

    if (targetUserId === caller.id) {
      return NextResponse.json(
        { error: 'Để đổi mật khẩu của chính bạn, vui lòng sử dụng trang Đổi mật khẩu (/change-password).' },
        { status: 400 }
      )
    }

    if (!newPassword || newPassword.length < 6) {
      return NextResponse.json(
        { error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' },
        { status: 400 }
      )
    }

    // 3. Khởi tạo Supabase Admin Client
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'Server chưa cấu hình biến môi trường SUPABASE_SERVICE_ROLE_KEY.' },
        { status: 500 }
      )
    }

    const supabaseAdmin = createAdminClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })

    // 4. Kiểm tra quyền đối với tài khoản mục tiêu (chỉ Admin mới được reset mật khẩu Admin khác)
    const { data: targetProfile } = await supabaseAdmin
      .from('profiles')
      .select('role, username')
      .eq('id', targetUserId)
      .single()

    if (targetProfile?.role === 'admin' && callerProfile.role !== 'admin') {
      return NextResponse.json(
        { error: 'Chỉ Quản trị viên Hệ thống (Admin) mới có thể đặt lại mật khẩu cho tài khoản Admin.' },
        { status: 403 }
      )
    }

    // 5. Cập nhật mật khẩu mới trực tiếp qua Supabase Auth Admin
    const { error: updateError } =
      await supabaseAdmin.auth.admin.updateUserById(targetUserId, {
        password: newPassword,
      })

    if (updateError) {
      return NextResponse.json(
        { error: `Lỗi đặt lại mật khẩu: ${updateError.message}` },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      username: targetProfile?.username || targetUserId,
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Lỗi máy chủ khi đặt lại mật khẩu.' },
      { status: 500 }
    )
  }
}