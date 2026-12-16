'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  KeyRound,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Flame,
  Eye,
  EyeOff,
  ShieldCheck,
  Lock,
} from 'lucide-react'

export default function ChangePasswordPage() {
  const supabase = createClient()
  const router = useRouter()

  const [username, setUsername] = useState<string>('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  )

  useEffect(() => {
    const checkUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('username')
        .eq('id', user.id)
        .single()

      if (profile?.username) {
        setUsername(profile.username.toUpperCase())
      }
    }

    checkUser()
  }, [supabase, router])

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setMessage(null)

    if (newPassword.length < 6) {
      setMessage({ type: 'error', text: 'Mật khẩu mới phải có ít nhất 6 ký tự.' })
      return
    }

    if (newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: 'Mật khẩu nhập lại không khớp.' })
      return
    }

    setLoading(true)

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    })

    if (error) {
      setMessage({ type: 'error', text: `Không thể đổi mật khẩu: ${error.message}` })
    } else {
      setMessage({
        type: 'success',
        text: 'Đổi mật khẩu thành công! Vui lòng ghi nhớ mật khẩu mới cho các lần đăng nhập sau.',
      })
      setNewPassword('')
      setConfirmPassword('')
    }

    setLoading(false)
  }

  // Đánh giá nhanh độ dài an toàn của mật khẩu mới
  const getStrengthInfo = () => {
    if (!newPassword) return null
    if (newPassword.length < 6) {
      return {
        label: 'Chưa đủ 6 ký tự tối thiểu',
        color: 'text-[#C8102E] bg-red-50 border-red-200',
      }
    }
    if (newPassword.length < 10) {
      return {
        label: 'Đạt chuẩn tối thiểu (Nên dùng từ 8–10 ký tự trở lên)',
        color: 'text-amber-800 bg-amber-50 border-amber-200',
      }
    }
    return {
      label: 'Độ bảo mật tốt',
      color: 'text-emerald-800 bg-emerald-50 border-emerald-200',
    }
  }

  const strength = getStrengthInfo()

  return (
    <div
      className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-3.5 sm:px-6 py-8 sm:py-12 pb-24 sm:pb-12 text-slate-900"
      style={{
        backgroundColor: '#F6F8FB',
        backgroundImage:
          'radial-gradient(#CBD5E1 0.75px, transparent 0.75px)',
        backgroundSize: '20px 20px',
      }}
    >
      <div className="w-full max-w-md rounded-3xl overflow-hidden shadow-xl border border-slate-200/90 bg-white">
        {/* BÌA ĐẦU THẺ BẢN SẮC THPT THÁI PHIÊN 1960 (ẢNH CỔNG TRƯỜNG THỰC TẾ) */}
        <div className="relative overflow-hidden bg-[#001E42] text-white px-6 pt-6 pb-8 flex flex-col justify-between min-h-[188px]">
          <img
            src="/school/school-gate.jpg"
            alt="Cổng trường THPT Thái Phiên"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-85 scale-[1.02]"
          />
          {/* Lớp phủ chuyển sắc: trên cùng hơi tối nhẹ để nổi badge, giữa trong hơn để thấy rõ ảnh, dưới đậm dần để chữ dễ đọc */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#001938]/75 via-[#002D5E]/45 to-[#001938]/90" />

          {/* Hàng trên: Căn đều 2 bên trên cùng một trục ngang */}
          <div className="relative z-10 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C8102E] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white border border-red-400/50 shadow-sm">
              <Flame className="w-3 h-3 text-amber-300 fill-amber-300 shrink-0" />
              <span>BẢO MẬT • THPT THÁI PHIÊN 1960</span>
            </span>

            {username && (
              <span className="inline-flex items-center justify-center text-xs font-black px-3 py-1 rounded-full bg-amber-400 text-slate-950 shadow-sm tracking-wide shrink-0">
                {username}
              </span>
            )}
          </div>

          {/* Hàng dưới: Tiêu đề và mô tả có đổ bóng nhẹ để nổi bật trên nền ảnh rõ */}
          <div className="relative z-10 mt-6 space-y-1.5">
            <h1 className="text-xl sm:text-[22px] font-black tracking-tight flex items-center gap-2.5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]">
              <KeyRound className="w-5 h-5 text-amber-300 shrink-0" />
              <span>Đổi mật khẩu tài khoản</span>
            </h1>
            <p className="text-xs text-slate-100 leading-relaxed drop-shadow-[0_1px_3px_rgba(0,0,0,0.75)]">
              Thay đổi mật khẩu mặc định để bảo vệ tài khoản Chi đoàn và thông tin thi đua của đơn vị.
            </p>
          </div>
        </div>

        {/* Dải lụa nhấn 3 màu bản sắc Đỏ Phượng Vĩ - Vàng Sao - Xanh Hải Cảng */}
        <div className="h-[3px] w-full bg-gradient-to-r from-[#C8102E] via-[#F59E0B] to-[#003A70]" />

        <div className="p-6 space-y-5">
          {message && (
            <div
              className={`p-3.5 rounded-xl border flex items-start gap-2.5 text-xs sm:text-sm font-medium ${
                message.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-[#C8102E]'
              }`}
            >
              {message.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{message.text}</span>
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="newPassword" className="text-xs font-bold text-slate-700">
                Mật khẩu mới (tối thiểu 6 ký tự)
              </Label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                <Input
                  id="newPassword"
                  type={showNew ? 'text' : 'password'}
                  placeholder="Nhập mật khẩu mới..."
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="pl-10 pr-10 h-10 rounded-xl border-slate-300 focus-visible:ring-[#003A70]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowNew((prev) => !prev)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                  aria-label={showNew ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {strength && (
                <div
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${strength.color}`}
                >
                  {strength.label}
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="confirmPassword" className="text-xs font-bold text-slate-700">
                Xác nhận lại mật khẩu mới
              </Label>
              <div className="relative">
                <ShieldCheck className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                <Input
                  id="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  placeholder="Nhập lại mật khẩu mới..."
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="pl-10 pr-10 h-10 rounded-xl border-slate-300 focus-visible:ring-[#003A70]"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((prev) => !prev)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                  aria-label={showConfirm ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showConfirm ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full h-11 bg-gradient-to-r from-[#003A70] to-[#0054A6] hover:from-[#002855] hover:to-[#003A70] text-white font-extrabold text-sm rounded-xl shadow-md"
              disabled={loading}
            >
              {loading ? 'Đang cập nhật mật khẩu...' : 'Lưu mật khẩu mới'}
            </Button>

            <div className="pt-2 text-center border-t border-slate-100">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#003A70] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Quay lại Bảng tin trang chủ</span>
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}