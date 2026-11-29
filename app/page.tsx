'use client'

import { useEffect, useState } from 'react'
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
} from 'lucide-react'

interface Post {
  id: string
  title: string
  category: string
  content: string
  image_url?: string | null
  is_internal: boolean
  require_ack: boolean
  created_at: string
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

  useEffect(() => {
    const fetchData = async () => {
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

      const { data: postsData } = await supabase
        .from('posts')
        .select('*')
        .order('created_at', { ascending: false })

      if (postsData) {
        const visiblePosts = user
          ? postsData
          : postsData.filter((post) => !post.is_internal)
        setPosts(visiblePosts)
      }

      setLoading(false)
    }

    fetchData()
  }, [supabase])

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
            <Sparkles className="w-3 h-3" /> Sự kiện CLB KNOB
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

  const filteredPosts =
    activeTab === 'all'
      ? posts
      : posts.filter((post) => post.category === activeTab)

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Bảng tin & Thông báo hoạt động
          </h1>
          <p className="text-sm text-slate-500">
            Cập nhật thông báo chính thức từ Đoàn trường và CLB KNOB THPT Thái Phiên
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-slate-100 p-1 rounded-lg">
          {[
            { id: 'all', label: 'Tất cả' },
            { id: 'announcement', label: 'Thông báo' },
            { id: 'event', label: 'Sự kiện' },
            { id: 'news', label: 'Tin tức' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                activeTab === tab.id
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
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
            <Bell className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-slate-600 font-medium">Chưa có thông báo nào</p>
            <p className="text-sm text-slate-400">
              {userId
                ? 'Hiện chưa có bài viết mới trong chuyên mục này.'
                : 'Vui lòng đăng nhập tài khoản Chi đoàn để xem các thông báo nội bộ.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post) => {
            const isAcked = ackedPostIds.includes(post.id)

            return (
              <Card
                key={post.id}
                className="bg-white border-slate-200 hover:border-blue-200 transition-colors overflow-hidden"
              >
                <CardHeader className="pb-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {getCategoryBadge(post.category)}
                      {post.is_internal && (
                        <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 gap-1">
                          <Lock className="w-3 h-3" /> Nội bộ Chi đoàn
                        </Badge>
                      )}
                    </div>
                    <CardDescription className="flex items-center gap-1.5 text-xs">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>
                        {new Date(post.created_at).toLocaleDateString('vi-VN')}
                      </span>
                    </CardDescription>
                  </div>
                  <CardTitle className="text-lg font-bold text-slate-900">
                    {post.title}
                  </CardTitle>
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                    {post.content}
                  </div>

                  {post.image_url && (
                    <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                      <img
                        src={post.image_url}
                        alt={post.title}
                        className="w-full max-h-[500px] object-contain mx-auto"
                        loading="lazy"
                      />
                    </div>
                  )}
                </CardContent>

                {post.require_ack && userId && userRole !== 'admin' && (
                  <CardFooter className="pt-3 border-t bg-slate-50/60 flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                      Yêu cầu Chi đoàn xác nhận đã tiếp nhận thông tin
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
                        className="bg-blue-600 hover:bg-blue-700 text-white"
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