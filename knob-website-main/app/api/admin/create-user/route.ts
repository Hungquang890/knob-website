import { NextResponse } from 'next/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase/server'

const ALLOWED_ROLES = [
  'admin',
  'teacher',            // Giáo viên / Tổ chuyên môn
  'youth_secretary',    // Bí thư Đoàn trường
  'standing_committee', // Ban Thường vụ
  'red_flag',           // Đội Cờ đỏ
  'class_account',      // Tài khoản Lớp / Chi đoàn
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

    // 2. Khởi tạo Admin Client bằng Service Role Key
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

    // 3. Hỗ trợ cả gọi tạo lẻ (object) và tạo hàng loạt (mảng users)
    const body = await request.json()
    const isBulk = Array.isArray(body.users)
    const usersList = isBulk ? body.users : [body]
    const results = []

    for (const item of usersList) {
      const username = String(item.username || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '')
      const fullName = String(item.fullName || item.full_name || '').trim()
      const password = String(item.password || 'ThaiPhien@2026').trim()
      const role = String(item.role || 'class_account').trim()
      const department = item.department ? String(item.department).trim() : null
      const className = item.className || item.class_name ? String(item.className || item.class_name).trim() : null

      if (username.length < 2) {
        const err = 'Tên đăng nhập phải có ít nhất 2 ký tự (chữ thường, số, không dấu).'
        if (!isBulk) return NextResponse.json({ error: err }, { status: 400 })
        results.push({ username: username || 'Trống', success: false, error: err })
        continue
      }

      if (password.length < 6) {
        const err = 'Mật khẩu khởi tạo phải có tối thiểu 6 ký tự.'
        if (!isBulk) return NextResponse.json({ error: err }, { status: 400 })
        results.push({ username, success: false, error: err })
        continue
      }

      if (!ALLOWED_ROLES.includes(role)) {
        const err = `Vai trò "${role}" không hợp lệ.`
        if (!isBulk) return NextResponse.json({ error: err }, { status: 400 })
        results.push({ username, success: false, error: err })
        continue
      }

      if (role === 'admin' && callerProfile.role !== 'admin') {
        const err = 'Chỉ Quản trị viên Hệ thống (Admin) mới được phép tạo tài khoản Admin.'
        if (!isBulk) return NextResponse.json({ error: err }, { status: 403 })
        results.push({ username, success: false, error: err })
        continue
      }

      // Kiểm tra trùng username trong profiles
      const { data: existingProfile } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('username', username)
        .maybeSingle()

      if (existingProfile) {
        const err = `Tên đăng nhập "${username}" đã tồn tại.`
        if (!isBulk) return NextResponse.json({ error: err }, { status: 400 })
        results.push({ username, success: false, error: err })
        continue
      }

      const internalEmail = `${username}@knob.local`
      const displayFullName = fullName || username.toUpperCase()

      // Tạo user trong Supabase Auth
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
        const isDuplicate = authError?.message?.toLowerCase().includes('already been registered')
        const err = isDuplicate
          ? `Tài khoản "${username}" đã được đăng ký trước đó.`
          : `Lỗi Supabase Auth: ${authError?.message || 'Không xác định'}`
        if (!isBulk) return NextResponse.json({ error: err }, { status: 400 })
        results.push({ username, success: false, error: err })
        continue
      }

      // Ghi thông tin vào public.profiles
      const { error: profileError } = await supabaseAdmin.from('profiles').upsert({
        id: authData.user.id,
        username,
        full_name: displayFullName,
        role,
        department,
        class_name: className,
        must_change_password: isBulk, // Tài khoản tạo hàng loạt bắt buộc đổi pass lần đầu
      })

      if (profileError) {
        await supabaseAdmin.auth.admin.deleteUser(authData.user.id)
        const err = `Lỗi lưu hồ sơ người dùng: ${profileError.message}`
        if (!isBulk) return NextResponse.json({ error: err }, { status: 500 })
        results.push({ username, success: false, error: err })
        continue
      }

      results.push({
        id: authData.user.id,
        username,
        full_name: displayFullName,
        role,
        success: true,
      })
    }

    // Trả về đúng format cũ nếu tạo lẻ, hoặc trả về danh sách kết quả nếu tạo hàng loạt
    if (!isBulk) {
      return NextResponse.json({
        success: true,
        user: results[0],
      })
    }

    return NextResponse.json({
      success: true,
      results,
    })
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Lỗi máy chủ không xác định.' },
      { status: 500 }
    )
  }
}