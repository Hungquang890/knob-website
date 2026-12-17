'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import {
  Flame,
  LayoutDashboard,
  Newspaper,
  CheckSquare,
  FileText,
  LogIn,
  LogOut,
  ShieldCheck,
  KeyRound,
  Menu,
  X,
  Trophy,
} from 'lucide-react'

const ROLE_LABELS: Record<string, string> = {
  admin: 'Quản trị viên',
  youth_secretary: 'Bí thư Đoàn trường',
  standing_committee: 'Ban Thường vụ Đoàn',
  red_flag: 'Ban Thi đua / Cờ đỏ',
  class_account: 'Chi đoàn trực thuộc',
}

export default function Navbar() {
  const pathname = usePathname()
  const supabase = createClient()

  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [userName, setUserName] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<string | null>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [logoError, setLogoError] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)

  useEffect(() => {
    let isMounted = true

    const loadUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!isMounted) return

      if (user) {
        setUserEmail(user.email || null)
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single()

        if (!isMounted) return
        setUserRole(profile?.role || 'class_account')
        setUserName(profile?.full_name || user.email?.split('@')[0] || 'Đoàn viên')
      } else {
        setUserEmail(null)
        setUserName(null)
        setUserRole(null)
      }
    }

    loadUser()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setUserEmail(null)
        setUserName(null)
        setUserRole(null)
        return
      }
      loadUser()
    })

    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [supabase])

  const handleLogout = async () => {
    if (loggingOut) return
    setLoggingOut(true)
    setMobileMenuOpen(false)

    try {
      await supabase.auth.signOut({ scope: 'local' })
    } catch {
      // Bỏ qua nếu phiên đã hết hạn trước đó
    }

    setUserEmail(null)
    setUserName(null)
    setUserRole(null)
    window.location.replace('/login')
  }

  const canAccessAdmin = [
    'admin',
    'youth_secretary',
    'standing_committee',
    'red_flag',
  ].includes(userRole || '')

  const isClassAccount = Boolean(userEmail) && userRole === 'class_account'

  const navItems = [
    {
      href: '/',
      label: 'Bảng tin',
      icon: Newspaper,
      active: pathname === '/',
    },
    {
      href: '/tasks',
      label: 'Nhiệm vụ',
      icon: CheckSquare,
      active: pathname?.startsWith('/tasks'),
    },
    {
      href: '/documents',
      label: 'Tài liệu',
      icon: FileText,
      active: pathname?.startsWith('/documents'),
    },
    ...(isClassAccount
      ? [
          {
            href: '/chi-doan',
            label: 'Thi đua lớp',
            icon: Trophy,
            active: pathname?.startsWith('/chi-doan'),
          },
        ]
      : []),
    ...(canAccessAdmin
      ? [
          {
            href: '/admin',
            label: 'Quản trị',
            icon: LayoutDashboard,
            active: pathname?.startsWith('/admin'),
          },
        ]
      : []),
  ]

  return (
    <>
      {/* TOÀN BỘ HEADER (GỒM DẢI TRUYỀN THỐNG 1960 + THANH ĐIỀU HƯỚNG) CỐ ĐỊNH TRÊN ĐỈNH */}
      <header className="sticky top-0 z-40 shadow-sm">
        {/* DẢI TRUYỀN THỐNG THPT THÁI PHIÊN 1960 */}
        <div className="bg-gradient-to-r from-[#001F42] via-[#002855] to-[#003A70] text-sky-100 text-[11px] py-1.5 px-4 border-b border-amber-400/25">
          <div className="container mx-auto max-w-6xl flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 truncate">
              <span className="inline-flex items-center px-1.5 py-0.2 rounded bg-amber-400/20 border border-amber-300/40 text-amber-300 font-black text-[10px] tracking-wider shrink-0">
                1960
              </span>
              <span className="truncate font-semibold tracking-wide text-white/95">
                ĐOÀN TNCS HỒ CHÍ MINH • TRƯỜNG THPT THÁI PHIÊN
              </span>
            </div>
            <span className="hidden md:inline text-amber-300 font-bold shrink-0">
              “Tiên phong – Gương mẫu – Đoàn kết – Sáng tạo”
            </span>
          </div>
        </div>

        {/* THANH ĐIỀU HƯỚNG CHÍNH */}
        <div className="bg-white/95 backdrop-blur-md">
          <div className="container mx-auto max-w-6xl px-4 h-16 flex items-center justify-between gap-3">
            {/* Cụm Logo & Tên Ấn phẩm */}
            <Link href="/" className="flex items-center gap-3 group shrink-0">
              <div className="relative flex items-center shrink-0">
                <div className="w-11 h-11 rounded-full bg-white ring-2 ring-amber-400/60 border border-[#003A70]/25 shadow-sm flex items-center justify-center overflow-hidden p-0.5 group-hover:scale-105 transition-transform">
                  {!logoError ? (
                    <img
                      src="/logo-thai-phien.png"
                      alt="Logo Trường THPT Thái Phiên"
                      onError={() => setLogoError(true)}
                      className="w-full h-full object-contain rounded-full"
                    />
                  ) : (
                    <div className="w-full h-full rounded-full bg-gradient-to-br from-[#002855] to-[#0054A6] flex flex-col items-center justify-center text-white leading-none">
                      <span className="text-[8px] font-bold text-amber-300">1960</span>
                      <span className="text-xs font-black tracking-tighter">TP</span>
                    </div>
                  )}
                </div>

                <div
                  title="Đoàn TNCS Hồ Chí Minh"
                  className="-ml-2.5 mt-5 w-5 h-5 rounded-full bg-[#C8102E] border-2 border-white flex items-center justify-center shadow-xs"
                >
                  <Flame className="w-3 h-3 text-amber-300 fill-amber-300" />
                </div>
              </div>

              <div>
                <div className="flex items-center gap-1.5">
                  <p className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider text-[#003A70]">
                    Đoàn trường THPT Thái Phiên
                  </p>
                </div>
                <p className="text-[13px] sm:text-[15px] font-black text-slate-900 group-hover:text-[#0054A6] transition-colors whitespace-nowrap">
                  Văn học Điện tử Đoàn Thanh niên
                </p>
              </div>
            </Link>

            {/* Menu Desktop */}
            <nav className="hidden lg:flex items-center gap-1.5 bg-slate-100/80 p-1 rounded-xl border border-slate-200/70">
              {navItems.map((item) => {
                const Icon = item.icon
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all whitespace-nowrap ${
                      item.active
                        ? 'bg-[#003A70] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-white hover:text-[#003A70]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                )
              })}
            </nav>

            {/* Cụm Tài khoản Desktop */}
            <div className="hidden lg:flex items-center gap-2 shrink-0">
              {userEmail ? (
                <>
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gradient-to-r from-sky-50 to-amber-50/40 border border-sky-200/80">
                    <ShieldCheck className="w-4 h-4 text-[#003A70] shrink-0" />
                    <div className="leading-tight max-w-[145px]">
                      <p className="text-xs font-extrabold text-slate-900 truncate">
                        {userName}
                      </p>
                      <p className="text-[10px] font-semibold text-[#0054A6] truncate">
                        {ROLE_LABELS[userRole || ''] || 'Chi đoàn / Đoàn viên'}
                      </p>
                    </div>
                  </div>

                  <Link href="/change-password" title="Đổi mật khẩu tài khoản">
                    <Button
                      size="sm"
                      variant="outline"
                      className="px-2.5 text-xs font-semibold gap-1 text-slate-600 hover:text-[#003A70] hover:bg-sky-50 rounded-xl whitespace-nowrap"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>Đổi MK</span>
                    </Button>
                  </Link>

                  <Button
                    size="sm"
                    variant="outline"
                    disabled={loggingOut}
                    onClick={handleLogout}
                    className="text-xs font-semibold gap-1.5 text-slate-600 hover:text-[#C8102E] hover:border-red-200 hover:bg-red-50/50 rounded-xl whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{loggingOut ? 'Đang thoát...' : 'Thoát'}</span>
                  </Button>
                </>
              ) : (
                <Link href="/login">
                  <Button
                    size="sm"
                    className="bg-gradient-to-r from-[#003A70] to-[#0054A6] hover:from-[#002855] hover:to-[#003A70] text-white text-xs font-bold gap-1.5 shadow-sm rounded-xl whitespace-nowrap"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Đăng nhập Chi đoàn</span>
                  </Button>
                </Link>
              )}
            </div>

            {/* Nút mở Menu Mobile */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden p-2 rounded-xl text-[#003A70] bg-sky-50/80 hover:bg-sky-100 border border-sky-200/60"
              aria-label="Mở menu điều hướng"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>

          {/* Đường viền nhấn 3 màu bản sắc Đỏ Phượng Vĩ - Vàng Sao - Xanh Hải Cảng */}
          <div className="h-[3px] w-full bg-gradient-to-r from-[#C8102E] via-[#F59E0B] to-[#003A70]" />

          {/* Drawer Menu trên Mobile */}
          {mobileMenuOpen && (
            <div className="lg:hidden border-b border-slate-200 bg-white px-4 py-3.5 space-y-2 shadow-lg">
              {navItems.map((item) => {
                const Icon = item.icon
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-bold ${
                      item.active
                        ? 'bg-[#003A70] text-white shadow-xs'
                        : 'text-slate-700 hover:bg-sky-50'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                )
              })}

              <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
                {userEmail ? (
                  <div className="flex items-center justify-between bg-sky-50/80 p-2.5 rounded-xl border border-sky-200/70">
                    <div className="text-xs">
                      <p className="font-extrabold text-slate-900">{userName}</p>
                      <p className="text-[#0054A6] font-semibold">
                        {ROLE_LABELS[userRole || ''] || userEmail}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Link
                        href="/change-password"
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-xs gap-1 text-[#003A70] border-sky-200 bg-white"
                        >
                          <KeyRound className="w-3.5 h-3.5" /> Đổi MK
                        </Button>
                      </Link>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={loggingOut}
                        onClick={handleLogout}
                        className="text-xs gap-1 text-[#C8102E] border-red-200 bg-white"
                      >
                        <LogOut className="w-3.5 h-3.5" />{' '}
                        {loggingOut ? 'Đang thoát...' : 'Thoát'}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block w-full"
                  >
                    <Button className="w-full bg-[#003A70] hover:bg-[#002855] text-white text-xs font-bold gap-1.5 rounded-xl">
                      <LogIn className="w-3.5 h-3.5" /> Đăng nhập hệ thống
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </header>

      {/* THANH ĐIỀU HƯỚNG NHANH CỐ ĐỊNH DƯỚI ĐÁY MÀN HÌNH DI ĐỘNG */}
      <nav
        aria-label="Điều hướng nhanh di động"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-4px_16px_rgba(0,40,85,0.08)]"
      >
        <div className="grid grid-cols-4 h-14 max-w-lg mx-auto px-1">
          {navItems.map((item) => {
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors ${
                  item.active
                    ? 'text-[#003A70]'
                    : 'text-slate-500 hover:text-[#003A70]'
                }`}
              >
                <span
                  className={`p-1 rounded-lg transition-colors ${
                    item.active ? 'bg-sky-100 text-[#003A70]' : ''
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className="truncate">{item.label}</span>
              </Link>
            )
          })}

          {!canAccessAdmin && !isClassAccount && (
            <Link
              href={userEmail ? '/change-password' : '/login'}
              onClick={() => setMobileMenuOpen(false)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors ${
                pathname === '/login' || pathname === '/change-password'
                  ? 'text-[#003A70]'
                  : 'text-slate-500 hover:text-[#003A70]'
              }`}
            >
              <span
                className={`p-1 rounded-lg transition-colors ${
                  pathname === '/login' || pathname === '/change-password'
                    ? 'bg-sky-100 text-[#003A70]'
                    : ''
                }`}
              >
                {userEmail ? (
                  <KeyRound className="w-4 h-4" />
                ) : (
                  <LogIn className="w-4 h-4" />
                )}
              </span>
              <span className="truncate">
                {userEmail ? 'Tài khoản' : 'Đăng nhập'}
              </span>
            </Link>
          )}
        </div>
      </nav>
    </>
  )
}