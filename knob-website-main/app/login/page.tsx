'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Lock,
  User,
  AlertCircle,
  Flame,
  Eye,
  EyeOff,
  ShieldCheck,
  BellRing,
  Trophy,
  ArrowLeft,
  LogIn,
} from 'lucide-react'

const LOGIN_SCENES = [
  {
    src: '/school/mosaic-wall.jpg',
    label: 'Khảm gốm 1960',
    caption: 'Bức tường Khảm gốm Nghệ thuật Thái Phiên',
  },
  {
    src: '/school/school-gate.jpg',
    label: 'Cổng trường',
    caption: 'Cổng trường THPT Thái Phiên – Niềm tự hào của chúng em',
  },
  {
    src: '/school/statue-garden.jpg',
    label: 'Vườn tượng',
    caption: 'Vườn tượng Danh nhân Thái Phiên & Hàng cau vua',
  },
]

export default function LoginPage() {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [logoError, setLogoError] = useState(false)
  const [sceneIndex, setSceneIndex] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  const activeScene = LOGIN_SCENES[sceneIndex]

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (loading) return

    setLoading(true)
    setError(null)

    try {
      const formattedEmail = username.includes('@')
        ? username.trim().toLowerCase()
        : `${username.trim().toLowerCase()}@knob.local`

      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email: formattedEmail,
        password,
      })

      if (authError) {
        setError('Sai tên đăng nhập hoặc mật khẩu. Vui lòng kiểm tra lại!')
        setLoading(false)
        return
      }

      if (data.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', data.user.id)
          .single()

        const managerRoles = [
          'admin',
          'youth_secretary',
          'standing_committee',
          'red_flag',
        ]

        const targetPath = managerRoles.includes(profile?.role || '')
          ? '/admin'
          : '/'

        window.location.replace(targetPath)
        return
      }
    } catch {
      setError('Không thể kết nối tới máy chủ xác thực. Vui lòng thử lại!')
    }

    setLoading(false)
  }

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-3.5 sm:px-6 py-8 sm:py-12">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden shadow-2xl border border-slate-200/90 bg-white">
        {/* CỘT TRÁI (5 CỘT): BÌA ẢNH THỰC TẾ & BẢN SẮC THPT THÁI PHIÊN 1960 */}
        <div className="lg:col-span-5 relative overflow-hidden bg-[#002855] text-white p-6 sm:p-8 flex flex-col justify-between">
          {/* Ảnh không gian thực tế của trường (hiển thị rõ nét chi tiết ảnh gốc) */}
          <img
            src={activeScene.src}
            alt={activeScene.caption}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-70 transition-all duration-700"
          />

          {/* Lớp phủ chuyển sắc Xanh Hải Cảng dịu nhẹ giúp ảnh nổi khối mà chữ vẫn sắc nét */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#001A3A]/78 via-[#002E63]/65 to-[#001836]/84" />

          {/* Dải lụa Đỏ Phượng Vĩ - Vàng Sao chạy dọc cạnh trái */}
          <div className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-[#C8102E] via-[#F59E0B] to-[#0054A6]" />

          {/* Huy hiệu truyền thống 1960 đặt gọn vùng giữa phải, không chạm cụm nút chân bìa */}
          <div className="pointer-events-none absolute -right-14 top-1/2 -translate-y-1/2 w-52 h-52 rounded-full border-[6px] border-amber-300/12 flex items-center justify-center">
            <div className="w-36 h-36 rounded-full border border-dashed border-white/15 flex flex-col items-center justify-center rotate-[-12deg]">
              <span className="text-[8px] tracking-[0.25em] uppercase text-amber-200/35 font-bold">
                TRUYỀN THỐNG
              </span>
              <span className="text-2xl font-black tracking-widest text-white/15">
                1960
              </span>
            </div>
          </div>

          <div className="relative space-y-5">
            {/* Logo Trường THPT Thái Phiên + Huy hiệu Đoàn */}
            <div className="flex items-center gap-3.5">
              <div className="relative flex items-center shrink-0">
                <div className="w-14 h-14 rounded-full bg-white ring-2 ring-amber-400/85 shadow-lg flex items-center justify-center overflow-hidden p-0.5">
                  {!logoError ? (
                    <img
                      src="/logo-thai-phien.png"
                      alt="Logo Trường THPT Thái Phiên"
                      onError={() => setLogoError(true)}
                      className="w-full h-full object-contain rounded-full"
                    />
                  ) : (
                    <div className="w-full h-full rounded-full bg-[#002855] flex flex-col items-center justify-center text-white leading-none">
                      <span className="text-[9px] font-bold text-amber-300">1960</span>
                      <span className="text-sm font-black">TP</span>
                    </div>
                  )}
                </div>
                <div className="-ml-3 mt-7 w-6 h-6 rounded-full bg-[#C8102E] border-2 border-[#002855] flex items-center justify-center shadow-xs">
                  <Flame className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                </div>
              </div>

              <div>
                <span className="inline-block px-2 py-0.5 rounded bg-amber-400/25 backdrop-blur-xs border border-amber-300/45 text-amber-300 text-[10px] font-black uppercase tracking-widest">
                  EST. 1960
                </span>
                <p className="text-xs font-extrabold uppercase tracking-wider text-white mt-1 drop-shadow-xs">
                  Đoàn trường THPT Thái Phiên
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-xl sm:text-2xl font-black leading-snug text-white drop-shadow-sm">
                Cổng Điều hành Số &{' '}
                <span className="text-amber-300">Văn học Điện tử</span>
              </h2>
              <p className="text-xs text-sky-50/95 leading-relaxed drop-shadow-xs">
                “Tiên phong – Gương mẫu – Đoàn kết – Sáng tạo” — Hệ thống kết nối 45 Chi đoàn trực thuộc trường THPT Thái Phiên.
              </p>
            </div>

            <ul className="space-y-2.5 pt-1 text-xs text-white/95">
              <li className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-lg bg-[#001A3A]/55 backdrop-blur-xs border border-white/15 flex items-center justify-center shrink-0">
                  <BellRing className="w-3.5 h-3.5 text-amber-300" />
                </div>
                <span className="drop-shadow-xs">
                  Tiếp nhận & xác nhận công điện hỏa tốc tức thì
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-lg bg-[#001A3A]/55 backdrop-blur-xs border border-white/15 flex items-center justify-center shrink-0">
                  <Trophy className="w-3.5 h-3.5 text-amber-300" />
                </div>
                <span className="drop-shadow-xs">
                  Nộp minh chứng nhiệm vụ & đối soát điểm thi đua
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-lg bg-[#001A3A]/55 backdrop-blur-xs border border-white/15 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                </div>
                <span className="drop-shadow-xs">
                  Tài khoản định danh riêng cho từng Chi đoàn
                </span>
              </li>
            </ul>
          </div>

          {/* Chân bìa: Bộ chuyển góc ảnh trường + Nút quay lại trang chủ */}
          <div className="relative pt-4 mt-6 border-t border-white/20 space-y-3">
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-sky-100 truncate drop-shadow-xs">
                {activeScene.caption}
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {LOGIN_SCENES.map((scene, idx) => (
                  <button
                    key={scene.src}
                    type="button"
                    onClick={() => setSceneIndex(idx)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                      sceneIndex === idx
                        ? 'bg-amber-400 text-slate-950 shadow-sm'
                        : 'bg-[#001A3A]/60 backdrop-blur-xs border border-white/15 text-sky-100 hover:bg-[#001A3A]/80'
                    }`}
                  >
                    {scene.label}
                  </button>
                ))}
              </div>
            </div>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 hover:text-amber-200 transition-colors drop-shadow-xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại Bảng tin trang chủ</span>
            </Link>
          </div>
        </div>

        {/* CỘT PHẢI (7 CỘT): BIỂU MẪU ĐĂNG NHẬP HỆ THỐNG */}
        <div className="lg:col-span-7 flex flex-col">
          {/* Dải lụa nhấn 3 màu trên đỉnh khung đăng nhập */}
          <div className="h-[3px] w-full bg-gradient-to-r from-[#C8102E] via-[#F59E0B] to-[#003A70]" />

          <div className="p-6 sm:p-9 my-auto space-y-6">
            <div className="space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#C8102E]">
                Xác thực đơn vị trực thuộc
              </p>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                Đăng nhập Hệ thống Đoàn
              </h1>
              <p className="text-xs sm:text-sm text-slate-500">
                Sử dụng tài khoản Chi đoàn (45 lớp), Ban Thường vụ, Ban Thi đua hoặc Quản trị viên để truy cập.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              {error && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[#C8102E]">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="username" className="text-xs font-bold text-slate-700">
                  Tên đăng nhập (Mã Chi đoàn / Cán bộ Đoàn)
                </Label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <Input
                    id="username"
                    type="text"
                    autoCapitalize="none"
                    autoCorrect="off"
                    placeholder="Ví dụ: 10a1, 11a2, 12a3 hoặc admin"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="pl-10 h-10 rounded-xl border-slate-300 focus-visible:ring-[#003A70]"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-xs font-bold text-slate-700">
                  Mật khẩu truy cập
                </Label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Nhập mật khẩu của đơn vị..."
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-10 pr-10 h-10 rounded-xl border-slate-300 focus-visible:ring-[#003A70]"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                className="w-full h-11 bg-gradient-to-r from-[#003A70] to-[#0054A6] hover:from-[#002855] hover:to-[#003A70] text-white font-extrabold text-sm rounded-xl shadow-md gap-2"
                disabled={loading}
              >
                <LogIn className="w-4 h-4" />
                <span>{loading ? 'Đang xác thực tài khoản...' : 'Đăng nhập vào hệ thống'}</span>
              </Button>
            </form>

            <div className="p-3.5 rounded-xl bg-sky-50/80 border border-sky-200/80 text-xs text-slate-600 leading-relaxed">
              <span className="font-bold text-[#003A70]">Lưu ý cho Bí thư Chi đoàn:</span>{' '}
              Nếu quên mật khẩu tài khoản lớp, vui lòng liên hệ trực tiếp{' '}
              <span className="font-semibold text-slate-800">
                Bí thư Đoàn trường hoặc Quản trị viên
              </span>{' '}
              để được cấp lại mật khẩu mới.
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}