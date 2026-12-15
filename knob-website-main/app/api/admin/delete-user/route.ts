import { NextResponse } from 'next/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'

export async function POST(request: Request) {
  try {
    // 1. Xác thực người gọi API có phải Admin hoặc Bí thư Đoàn trường hay không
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
        { error: 'Bạn không có quyền xóa tài khoản người dùng.' },
        { status: 403 }
      )
    }

    // 2. Lấy ID tài khoản cần xóa
    const body = await request.json()
    const targetUserId = String(body.userId || '').trim()

    if (!targetUserId) {
      return NextResponse.json(
        { error: 'Thiếu ID tài khoản cần xóa.' },
        { status: 400 }
      )
    }

    if (targetUserId === caller.id) {
      return NextResponse.json(
        { error: 'Bạn không thể tự xóa tài khoản của chính mình.' },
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

    // Kiểm tra vai trò của tài khoản bị xóa
    const { data: targetProfile } = await supabaseAdmin
      .from('profiles')
      .select('role, username')
      .eq('id', targetUserId)
      .single()

    if (targetProfile?.role === 'admin' && callerProfile.role !== 'admin') {
      return NextResponse.json(
        { error: 'Chỉ Quản trị viên Hệ thống (Admin) mới có thể xóa tài khoản Admin.' },
        { status: 403 }
      )
    }

    // 4. Dọn dẹp các bản ghi phụ thuộc để tránh lỗi khóa ngoại
    await supabaseAdmin.from('post_acknowledgments').delete().eq('user_id', targetUserId)
    await supabaseAdmin.from('task_submissions').delete().eq('user_id', targetUserId)
    await supabaseAdmin.from('profiles').delete().eq('id', targetUserId)

    // 5. Xóa vĩnh viễn tài khoản khỏi Supabase Auth
    const { error: deleteAuthError } =
      await supabaseAdmin.auth.admin.deleteUser(targetUserId)

    if (deleteAuthError) {
      return NextResponse.json(
        { error: `Lỗi xóa tài khoản khỏi hệ thống xác thực: ${deleteAuthError.message}` },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      deletedUsername: targetProfile?.username || targetUserId,
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Lỗi máy chủ khi xóa tài khoản.' },
      { status: 500 }
    )
  }
}