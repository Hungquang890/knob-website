import { NextResponse } from 'next/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'

const ALLOWED_ROLES = [
  'admin',
  'youth_secretary',
  'standing_committee',
  'red_flag',
  'class_account',
]

export async function POST(request: Request) {
  try {
    // 1. Kiểm tra phiên đăng nhập & quyền của người thực hiện
    const supabaseServer = await createServerClient()
    const {
      data: { user: caller },
    } = await supabaseServer.auth.getUser()

    if (!caller) {
      return NextResponse.json(
        { error: 'Phiên đăng nhập đã hết hạn. Vui lòng tải lại trang và đăng nhập lại.' },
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
        { error: 'Tài khoản của bạn không có quyền cấp phát người dùng mới.' },
        { status: 403 }
      )
    }

    // 2. Chuẩn hóa dữ liệu đầu vào
    const body = await request.json()
    const username = String(body.username || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '')
    const fullName = String(body.fullName || '').trim()
    const password = String(body.password || '').trim()
    const role = String(body.role || 'class_account').trim()

    if (username.length < 2) {
      return NextResponse.json(
        { error: 'Tên đăng nhập phải có ít nhất 2 ký tự (chữ thường, số, không dấu).' },
        { status: 400 }
      )
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Mật khẩu khởi tạo phải có tối thiểu 6 ký tự.' },
        { status: 400 }
      )
    }

    if (!ALLOWED_ROLES.includes(role)) {
      return NextResponse.json({ error: 'Vai trò phân quyền không hợp lệ.' }, { status: 400 })
    }

    if (role === 'admin' && callerProfile.role !== 'admin') {
      return NextResponse.json(
        { error: 'Chỉ Quản trị viên Hệ thống (Admin) mới được phép tạo tài khoản Admin.' },
        { status: 403 }
      )
    }

    // 3. Khởi tạo Admin Client bằng Service Role Key
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'Thiếu cấu hình SUPABASE_SERVICE_ROLE_KEY trên server.' },
        { status: 500 }
      )
    }

    const supabaseAdmin = createAdminClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    })

    // Kiểm tra trùng username trong profiles trước khi gọi Auth
    const { data: existingProfile } = await supabaseAdmin
      .from('profiles')
      .select('id')
      .eq('username', username)
      .maybeSingle()

    if (existingProfile) {
      return NextResponse.json(
        { error: `Tên đăng nhập "${username}" đã tồn tại. Vui lòng chọn tên khác.` },
        { status: 400 }
      )
    }

    const internalEmail = `${username}@knob.local`
    const displayFullName = fullName || username.toUpperCase()

    // 4. Tạo user trong Supabase Auth
    const { data: authData, error: authError } =
      await supabaseAdmin.auth.admin.createUser({
        email: internalEmail,
        password,
        email_confirm: true,
        user_metadata: {
          username,
          full_name: displayFullName,
          role,
        },
      })

    if (authError || !authData.user) {
      const isDuplicate = authError?.message
        ?.toLowerCase()
        .includes('already been registered')
      return NextResponse.json(
        {
          error: isDuplicate
            ? `Email nội bộ "${internalEmail}" đã được đăng ký trước đó.`
            : `Lỗi Supabase Auth: ${authError?.message || 'Không xác định'}`,
        },
        { status: 400 }
      )
    }

    // 5. Ghi đè thông tin chuẩn vào bảng public.profiles
    const { error: profileError } = await supabaseAdmin.from('profiles').upsert({
      id: authData.user.id,
      username,
      full_name: displayFullName,
      role,
    })

    if (profileError) {
      // Rollback: xóa user bên Auth nếu lưu profile thất bại để tránh dữ liệu mồ côi
      await supabaseAdmin.auth.admin.deleteUser(authData.user.id)
      return NextResponse.json(
        { error: `Lỗi lưu hồ sơ người dùng: ${profileError.message}` },
        { status: 500 }
      )
    }

    return NextResponse.json({
      success: true,
      user: {
        id: authData.user.id,
        username,
        full_name: displayFullName,
        role,
      },
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Lỗi máy chủ không xác định.' },
      { status: 500 }
    )
  }
}