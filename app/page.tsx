'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Bell,
  Calendar,
  CheckCircle2,
  Lock,
  Megaphone,
  Sparkles,
  Newspaper,
  AlertCircle,
  Volume2,
  VolumeX,
  Archive,
  UserCheck,
} from 'lucide-react'

interface Post {
  id: string
  title: string
  category: string
  content: string
  image_url?: string | null
  visibility: 'public' | 'youth_secretary' | 'class' | 'specific_users'
  is_urgent: boolean
  is_archived: boolean
  expires_at?: string | null
  require_ack: boolean
  created_at: string
}

// Hàm phát âm thanh cảnh báo hỏa tốc bằng Web Audio API (không cần file mp3 rời)
const playUrgentBeep = () => {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const now = ctx.currentTime

    ;[0, 0.22].forEach((offset) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(880, now + offset)
      osc.frequency.exponentialRampToValueAtTime(1120, now + offset + 0.14)

      gain.gain.setValueAtTime(0.18, now + offset)
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + offset)
      osc.stop(now + offset + 0.17)
    })
  } catch {
    // Bỏ qua nếu trình duyệt chặn autoplay audio trước khi người dùng tương tác
  }
}

export default function HomePage() {
  const supabase = createClient()
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<string>('all')
  const [userId, setUserId] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<string | null>(null)
  const [ackedPostIds, setAckedPostIds] = useState<string[]>([])
  const [submittingAck, setSubmittingAck] = useState<string | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(true)

  const fetchData = useCallback(async () => {
    setLoading(true)

    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (user) {
      setUserId(user.id)
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

      setUserRole(profile?.role || 'class_account')

      const { data: acks } = await supabase
        .from('post_acknowledgments')
        .select('post_id')
        .eq('user_id', user.id)

      if (acks) {
        setAckedPostIds(acks.map((item) => item.post_id))
      }
    }

    // RLS trên Supabase tự động chỉ trả về các bài viết user được phép xem
    const { data: postsData } = await supabase
      .from('posts')
      .select('*')
      .order('is_urgent', { ascending: false })
      .order('created_at', { ascending: false })

    if (postsData) {
      setPosts(postsData as Post[])
    }

    setLoading(false)
  }, [supabase])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // Lắng nghe Realtime khi có Thông báo hỏa tốc mới được đăng
  useEffect(() => {
    const channel = supabase
      .channel('urgent-posts-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'posts' },
        (payload) => {
          const newPost = payload.new as Post
          if (newPost?.is_urgent && soundEnabled) {
            playUrgentBeep()
          }
          fetchData()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [supabase, soundEnabled, fetchData])

  const handleAcknowledge = async (postId: string) => {
    if (!userId || ackedPostIds.includes(postId)) return
    setSubmittingAck(postId)

    const { error } = await supabase.from('post_acknowledgments').insert({
      post_id: postId,
      user_id: userId,
    })

    if (!error) {
      setAckedPostIds((prev) => [...prev, postId])
    } else {
      alert(`Không thể xác nhận: ${error.message}`)
    }
    setSubmittingAck(null)
  }

  const getCategoryBadge = (category: string) => {
    switch (category) {
      case 'announcement':
        return (
          <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100 gap-1">
            <Megaphone className="w-3 h-3" /> Thông báo Đoàn trường
          </Badge>
        )
      case 'event':
        return (
          <Badge className="bg-purple-100 text-purple-700 hover:bg-purple-100 gap-1">
            <Sparkles className="w-3 h-3" /> Sự kiện & Hoạt động
          </Badge>
        )
      case 'news':
        return (
          <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100 gap-1">
            <Newspaper className="w-3 h-3" /> Tin tức & Thi đua
          </Badge>
        )
      default:
        return <Badge variant="secondary">{category}</Badge>
    }
  }

  const getVisibilityBadge = (visibility: Post['visibility']) => {
    switch (visibility) {
      case 'youth_secretary':
        return (
          <Badge className="bg-indigo-100 text-indigo-800 hover:bg-indigo-100 gap-1">
            <Lock className="w-3 h-3" /> Bí thư Đoàn trường
          </Badge>
        )
      case 'class':
        return (
          <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 gap-1">
            <Lock className="w-3 h-3" /> Nội bộ Chi đoàn
          </Badge>
        )
      case 'specific_users':
        return (
          <Badge className="bg-teal-100 text-teal-800 hover:bg-teal-100 gap-1">
            <UserCheck className="w-3 h-3" /> Chỉ định cá nhân
          </Badge>
        )
      default:
        return null
    }
  }

  const now = new Date()
  const isPostArchived = (post: Post) =>
    post.is_archived || (post.expires_at ? new Date(post.expires_at) < now : false)

  const filteredPosts = posts.filter((post) => {
    const archived = isPostArchived(post)
    if (activeTab === 'archived') return archived
    if (archived) return false
    if (activeTab === 'urgent') return post.is_urgent
    if (activeTab === 'all') return true
    return post.category === activeTab
  })

  const isManager = userRole === 'admin' || userRole === 'youth_secretary'

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Văn học điện tử Đoàn Thanh niên
          </h1>
          <p className="text-sm text-slate-500">
            Cổng thông tin chỉ đạo, thông báo hỏa tốc và hoạt động Đoàn trường THPT Thái Phiên
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              const next = !soundEnabled
              setSoundEnabled(next)
              if (next) playUrgentBeep()
            }}
            className="text-xs gap-1.5"
            title="Bật/tắt âm thanh cảnh báo thông báo hỏa tốc"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="w-3.5 h-3.5 text-red-600" />
                <span>Chuông hỏa tốc: Bật</span>
              </>
            ) : (
              <>
                <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                <span>Chuông hỏa tốc: Tắt</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Thanh lọc chuyên mục + Hỏa tốc + Lưu trữ */}
      <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1.5 rounded-lg">
        {[
          { id: 'all', label: 'Tất cả tin mới' },
          { id: 'urgent', label: '(!) Hỏa tốc' },
          { id: 'announcement', label: 'Thông báo' },
          { id: 'event', label: 'Sự kiện' },
          { id: 'news', label: 'Tin tức' },
          { id: 'archived', label: 'Lưu trữ (3-6 tháng)' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              activeTab === tab.id
                ? tab.id === 'urgent'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'bg-white text-blue-700 shadow-sm'
                : tab.id === 'urgent'
                  ? 'text-red-600 hover:bg-red-50'
                  : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-36 rounded-xl bg-white border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : filteredPosts.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-14 text-center space-y-2">
            {activeTab === 'archived' ? (
              <Archive className="w-8 h-8 text-slate-400 mx-auto" />
            ) : (
              <Bell className="w-8 h-8 text-slate-400 mx-auto" />
            )}
            <p className="text-slate-600 font-medium">Chưa có nội dung trong mục này</p>
            <p className="text-sm text-slate-400">
              {userId
                ? 'Hiện chưa có bài viết phù hợp với bộ lọc đang chọn.'
                : 'Vui lòng đăng nhập tài khoản Chi đoàn hoặc cá nhân để xem các thông báo nội bộ.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post) => {
            const isAcked = ackedPostIds.includes(post.id)
            const urgent = post.is_urgent

            return (
              <Card
                key={post.id}
                className={
                  urgent
                    ? 'bg-red-50/90 border-2 border-red-400 shadow-sm transition-colors overflow-hidden'
                    : 'bg-white border-slate-200 hover:border-blue-200 transition-colors overflow-hidden'
                }
              >
                <CardHeader className="pb-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {urgent && (
                        <Badge className="bg-red-600 text-white hover:bg-red-600 gap-1 font-bold">
                          <AlertCircle className="w-3.5 h-3.5" /> HỎA TỐC
                        </Badge>
                      )}
                      {getCategoryBadge(post.category)}
                      {getVisibilityBadge(post.visibility)}
                    </div>
                    <CardDescription
                      className={`flex items-center gap-1.5 text-xs ${
                        urgent ? 'text-red-700 font-medium' : ''
                      }`}
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>
                        {new Date(post.created_at).toLocaleDateString('vi-VN')}
                      </span>
                    </CardDescription>
                  </div>

                  <CardTitle
                    className={`text-lg font-bold flex items-start gap-2 ${
                      urgent ? 'text-red-900' : 'text-slate-900'
                    }`}
                  >
                    {urgent && (
                      <span
                        title="Thông báo hỏa tốc"
                        className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-red-600 text-white font-extrabold text-sm shrink-0 mt-0.5"
                      >
                        !
                      </span>
                    )}
                    <span>{post.title}</span>
                  </CardTitle>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div
                    className={`text-sm whitespace-pre-line leading-relaxed ${
                      urgent ? 'text-red-950 font-medium' : 'text-slate-700'
                    }`}
                  >
                    {post.content}
                  </div>

                  {post.image_url && (
                    <div className="rounded-lg overflow-hidden border border-slate-200 bg-white">
                      <img
                        src={post.image_url}
                        alt={post.title}
                        className="w-full max-h-[500px] object-contain mx-auto"
                        loading="lazy"
                      />
                    </div>
                  )}
                </CardContent>

                {post.require_ack && userId && !isManager && (
                  <CardFooter
                    className={`pt-3 border-t flex items-center justify-between ${
                      urgent ? 'bg-red-100/70 border-red-200' : 'bg-slate-50/60'
                    }`}
                  >
                    <span
                      className={`text-xs ${
                        urgent ? 'text-red-800 font-medium' : 'text-slate-500'
                      }`}
                    >
                      {urgent
                        ? 'Thông báo hỏa tốc — Yêu cầu xác nhận tiếp nhận ngay'
                        : 'Yêu cầu xác nhận đã tiếp nhận thông tin'}
                    </span>
                    {isAcked ? (
                      <Button
                        size="sm"
                        disabled
                        className="bg-emerald-600 text-white opacity-100 gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Đã xác nhận
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => handleAcknowledge(post.id)}
                        disabled={submittingAck === post.id}
                        className={
                          urgent
                            ? 'bg-red-600 hover:bg-red-700 text-white'
                            : 'bg-blue-600 hover:bg-blue-700 text-white'
                        }
                      >
                        {submittingAck === post.id
                          ? 'Đang lưu...'
                          : 'Xác nhận đã đọc'}
                      </Button>
                    )}
                  </CardFooter>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}