'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import {
  Newspaper,
  ClipboardCheck,
  FileText,
  ShieldCheck,
  KeyRound,
  LogOut,
  LogIn,
  Menu,
  X,
} from 'lucide-react'

interface ProfileInfo {
  username: string
  full_name: string | null
  role: string
}

export default function Navbar() {
  const supabase = createClient()
  const pathname = usePathname()
  const router = useRouter()

  const [profile, setProfile] = useState<ProfileInfo | null>(null)
  const [loadingUser, setLoadingUser] = useState(true)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    const fetchUser = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (user) {
        const { data } = await supabase
          .from('profiles')
          .select('username, full_name, role')
          .eq('id', user.id)
          .single()

        if (data) {
          setProfile(data)
        }
      } else {
        setProfile(null)
      }
      setLoadingUser(false)
    }

    fetchUser()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      fetchUser()
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [supabase])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setProfile(null)
    setMobileMenuOpen(false)
    router.push('/login')
    router.refresh()
  }

  const isManager = profile?.role === 'admin' || profile?.role === 'youth_secretary'

  const navItems = [
    { href: '/', label: 'Bảng tin', icon: Newspaper },
    { href: '/tasks', label: 'Nhiệm vụ', icon: ClipboardCheck },
    { href: '/documents', label: 'Kho tài liệu', icon: FileText },
  ]

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur border-b border-slate-200 shadow-xs">
      <div className="container mx-auto max-w-5xl px-4 h-16 flex items-center justify-between gap-4">
        {/* Logo & Tên hệ thống */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center font-extrabold text-sm shadow-xs">
            ĐTN
          </div>
          <div className="leading-tight">
            <span className="font-bold text-slate-900 text-sm sm:text-base block">
              Văn học điện tử Đoàn TN
            </span>
            <span className="text-[11px] text-slate-500 hidden sm:block">
              THPT Thái Phiên
            </span>
          </div>
        </Link>

        {/* Menu điều hướng Desktop */}
        <nav className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href)

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            )
          })}

          {isManager && (
            <Link
              href="/admin"
              className={`px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-1.5 transition-colors ${
                pathname.startsWith('/admin')
                  ? 'bg-red-50 text-red-700 font-semibold'
                  : 'text-slate-700 hover:text-red-700 hover:bg-red-50/70'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-red-600" />
              <span>Quản trị</span>
            </Link>
          )}
        </nav>

        {/* Khu vực tài khoản Desktop */}
        <div className="hidden md:flex items-center gap-2">
          {loadingUser ? (
            <div className="h-8 w-24 rounded-md bg-slate-100 animate-pulse" />
          ) : profile ? (
            <>
              <span className="text-xs font-bold uppercase px-2.5 py-1 rounded-md bg-slate-100 text-slate-800">
                {profile.username}
              </span>
              <Link href="/change-password" title="Đổi mật khẩu">
                <Button size="sm" variant="ghost" className="px-2 text-slate-600">
                  <KeyRound className="w-4 h-4" />
                </Button>
              </Link>
              <Button
                size="sm"
                variant="outline"
                onClick={handleLogout}
                className="text-xs gap-1.5 text-slate-700"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Đăng xuất</span>
              </Button>
            </>
          ) : (
            <Link href="/login">
              <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5">
                <LogIn className="w-4 h-4" />
                <span>Đăng nhập</span>
              </Button>
            </Link>
          )}
        </div>

        {/* Nút mở Menu Mobile */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          aria-label="Mở menu"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Menu Mobile xổ xuống */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-2">
          <div className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname.startsWith(item.href)

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium ${
                    active
                      ? 'bg-blue-50 text-blue-700 font-semibold'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              )
            })}

            {isManager && (
              <Link
                href="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium ${
                  pathname.startsWith('/admin')
                    ? 'bg-red-50 text-red-700 font-semibold'
                    : 'text-slate-700 hover:bg-red-50/70'
                }`}
              >
                <ShieldCheck className="w-4 h-4 text-red-600" />
                <span>Quản trị Đoàn trường</span>
              </Link>
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
            {profile ? (
              <>
                <div className="text-xs">
                  <span className="font-bold uppercase text-blue-700 block">
                    {profile.username}
                  </span>
                  <span className="text-slate-500">
                    {profile.full_name || 'Tài khoản hệ thống'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Link
                    href="/change-password"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Button size="sm" variant="outline" className="text-xs gap-1">
                      <KeyRound className="w-3.5 h-3.5" />
                      Đổi MK
                    </Button>
                  </Link>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={handleLogout}
                    className="text-xs gap-1"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Thoát
                  </Button>
                </div>
              </>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full"
              >
                <Button size="sm" className="w-full bg-blue-600 text-white gap-1.5">
                  <LogIn className="w-4 h-4" />
                  Đăng nhập tài khoản
                </Button>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  )
}