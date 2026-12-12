'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { KeyRound, LogOut, ShieldCheck, UserCheck } from 'lucide-react'

interface Profile {
  username: string
  full_name: string
  role: string
}

export default function Navbar() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    const fetchProfile = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (user) {
        const { data } = await supabase
          .from('profiles')
          .select('username, full_name, role')
          .eq('id', user.id)
          .single()
        setProfile(data)
      } else {
        setProfile(null)
      }
      setLoading(false)
    }

    fetchProfile()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      fetchProfile()
    })

    return () => subscription.unsubscribe()
  }, [supabase])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setProfile(null)
    router.refresh()
    router.push('/login')
  }

  const isManager = profile?.role === 'admin' || profile?.role === 'youth_secretary'

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-white/95 backdrop-blur">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 bg-blue-600 text-white rounded-lg flex items-center justify-center font-bold text-base shadow-sm">
            ĐTN
          </div>
          <div>
            <span className="font-bold text-slate-900 text-base sm:text-lg block leading-none">
              Văn học điện tử Đoàn Thanh niên
            </span>
            <span className="text-xs text-slate-500">Đoàn trường THPT Thái Phiên</span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <Link href="/" className="hover:text-blue-600 transition-colors">
            Bảng tin & Hỏa tốc
          </Link>
          <Link href="/documents" className="hover:text-blue-600 transition-colors">
            Kho tài liệu
          </Link>
        </nav>

        <div className="flex items-center gap-2 sm:gap-3">
          {loading ? (
            <div className="h-8 w-24 bg-slate-100 animate-pulse rounded-md" />
          ) : profile ? (
            <>
              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 text-sm font-medium text-slate-700">
                {isManager ? (
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                ) : (
                  <UserCheck className="w-4 h-4 text-emerald-600" />
                )}
                <span>{profile.full_name}</span>
              </div>

              {isManager && (
                <Link href="/admin">
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-blue-200 text-blue-700 hover:bg-blue-50"
                  >
                    Quản trị
                  </Button>
                </Link>
              )}

              <Link href="/change-password" title="Đổi mật khẩu">
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5 text-slate-700 hover:text-blue-700 hover:bg-slate-50"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Đổi mật khẩu</span>
                </Button>
              </Link>

              <Button
                size="sm"
                variant="ghost"
                onClick={handleLogout}
                className="text-slate-600 hover:text-red-600"
                title="Đăng xuất"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </>
          ) : (
            <Link href="/login">
              <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white">
                Đăng nhập
              </Button>
            </Link>
          )}
        </div>
      </div>
    </header>
  )
}