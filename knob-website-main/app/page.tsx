'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Bell,
  BellRing,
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
  ShieldCheck,
  Flame,
  LayoutDashboard,
  Clock,
  Trophy,
  FileText,
  ClipboardCheck,
  UserCircle2,
  ChevronDown,
  ChevronUp,
  Stamp,
  Radio,
  ArrowUpRight,
  Camera,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  GraduationCap,
  Hourglass,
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

interface ClassRankItem {
  id: string
  username: string
  score: number
}

interface PendingTaskSummary {
  id: string
  title: string
  deadline: string
  category?: 'activity' | 'academic'
}

interface RecentDocSummary {
  id: string
  title: string
  category: string
  file_url: string
  visibility?: 'all' | 'teachers_only'
  created_at: string
}

interface CampusPhoto {
  src: string
  title: string
  tag: string
  caption: string
}

const CAMPUS_PHOTOS: CampusPhoto[] = [
  {
    src: '/school/hero-campus.jpg',
    title: 'Toàn cảnh Sân trường & Cờ Tổ quốc',
    tag: 'Dấu ấn 1960',
    caption:
      'Kiến trúc dãy nhà vàng cổ kính đặc trưng cùng lá cờ Tổ quốc tung bay giữa sân trường THPT Thái Phiên.',
  },
  {
    src: '/school/mosaic-wall.jpg',
    title: 'Bức tường Khảm gốm Truyền thống',
    tag: 'Biểu tượng Đất Cảng',
    caption:
      'Tác phẩm khảm gốm nghệ thuật với phù hiệu ngọn lửa TP, cánh chim hải âu Hải Phòng, trống đồng và các thế hệ thầy trò.',
  },
  {
    src: '/school/statue-garden.jpg',
    title: 'Vườn tượng Danh nhân Thái Phiên',
    tag: 'Không gian Xanh',
    caption:
      'Con đường lát gạch đỏ rợp bóng hàng cau vua thẳng tắp dẫn vào tượng đài nhà yêu nước Thái Phiên.',
  },
  {
    src: '/school/youth-parade.jpg',
    title: 'Đội Nghi lễ Đoàn Thanh niên',
    tag: 'Sức trẻ Đoàn trường',
    caption:
      'Đội hình áo trắng trang nghiêm rước Quốc kỳ và chân dung Chủ tịch Hồ Chí Minh qua dãy nhà B.',
  },
  {
    src: '/school/red-leaves.jpg',
    title: 'Mùa lá bàng đỏ sân trường',
    tag: 'Ký ức Học trò',
    caption:
      'Sắc đỏ rực rỡ của tán bàng thay lá phủ xuống khoảng sân vàng nắng — khoảnh khắc không thể quên của tuổi học trò Thái Phiên.',
  },
  {
    src: '/school/school-gate.jpg',
    title: 'Cổng trường THPT Thái Phiên',
    tag: 'Niềm tự hào',
    caption:
      'Mái ngói đỏ thân thương cùng khẩu hiệu "Trường Thái Phiên – Niềm tự hào của chúng em" chào đón các thế hệ học sinh.',
  },
]

const urlBase64ToUint8Array = (base64String: string) => {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

// Tạo sẵn dữ liệu âm thanh WAV 3 nhịp chuông hỏa tốc
const createUrgentAlertWavUrl = (): string => {
  const sampleRate = 22050
  const duration = 1.05
  const numSamples = Math.floor(sampleRate * duration)
  const dataSize = numSamples * 2
  const buffer = new ArrayBuffer(44 + dataSize)
  const view = new DataView(buffer)

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i))
    }
  }

  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, dataSize, true)

  const beeps = [
    { start: 0.0, end: 0.22 },
    { start: 0.34, end: 0.56 },
    { start: 0.68, end: 0.96 },
  ]

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate
    let sample = 0
    for (const b of beeps) {
      if (t >= b.start && t <= b.end) {
        const localT = t - b.start
        const freq = 920 + localT * 1100
        const env =
          Math.min(1, localT * 40) *
          Math.max(0, 1 - (t - b.start) / (b.end - b.start))
        sample = Math.sin(2 * Math.PI * freq * t) * 0.85 * env
        break
      }
    }
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sample)) * 32767, true)
  }

  const blob = new Blob([buffer], { type: 'audio/wav' })
  return URL.createObjectURL(blob)
}

export default function HomePage() {
  const [supabase] = useState(() => createClient())
  const [posts, setPosts] = useState<Post[]>([])
  const [topClasses, setTopClasses] = useState<ClassRankItem[]>([])
  const [pendingTasks, setPendingTasks] = useState<PendingTaskSummary[]>([])
  const [recentDocs, setRecentDocs] = useState<RecentDocSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<string>('all')
  const [expandedPostIds, setExpandedPostIds] = useState<Record<string, boolean>>({})
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null)

  const [userId, setUserId] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<string | null>(null)
  const [userName, setUserName] = useState<string | null>(null)
  const [ackedPostIds, setAckedPostIds] = useState<string[]>([])
  const [submittingAck, setSubmittingAck] = useState<string | null>(null)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [nowTimestamp, setNowTimestamp] = useState<number>(0)
  const [schoolYearLabel, setSchoolYearLabel] = useState<string>('')

  const urgentAudioRef = useRef<HTMLAudioElement | null>(null)
  const audioUnlockedRef = useRef<boolean>(false)
  const soundEnabledRef = useRef<boolean>(true)

  // Trạng thái Web Push Notification trên thiết bị
  const [pushSupported, setPushSupported] = useState(false)
  const [pushSubscribed, setPushSubscribed] = useState(false)
  const [subscribingPush, setSubscribingPush] = useState(false)

  useEffect(() => {
    soundEnabledRef.current = soundEnabled
  }, [soundEnabled])

  // Điều khiển Lightbox bằng bàn phím (Escape, mũi tên trái/phải)
  useEffect(() => {
    if (lightboxIndex === null) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null)
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + CAMPUS_PHOTOS.length) % CAMPUS_PHOTOS.length
        )
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % CAMPUS_PHOTOS.length
        )
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [lightboxIndex])

  // Mở khóa âm thanh hỏa tốc ngay lần chạm đầu tiên
  useEffect(() => {
    if (typeof window === 'undefined') return
    const wavUrl = createUrgentAlertWavUrl()
    const audio = new Audio(wavUrl)
    audio.preload = 'auto'
    urgentAudioRef.current = audio

    const unlockAudio = () => {
      if (audioUnlockedRef.current || !urgentAudioRef.current) return
      const el = urgentAudioRef.current
      el.muted = true
      el.play()
        .then(() => {
          el.pause()
          el.currentTime = 0
          el.muted = false
          audioUnlockedRef.current = true
        })
        .catch(() => {
          el.muted = false
        })
    }

    window.addEventListener('pointerdown', unlockAudio)
    window.addEventListener('touchstart', unlockAudio, { passive: true })
    window.addEventListener('keydown', unlockAudio)
    return () => {
      window.removeEventListener('pointerdown', unlockAudio)
      window.removeEventListener('touchstart', unlockAudio)
      window.removeEventListener('keydown', unlockAudio)
      URL.revokeObjectURL(wavUrl)
    }
  }, [])

  const playUrgentBeep = useCallback(() => {
    const el = urgentAudioRef.current
    if (!el) return
    try {
      el.muted = false
      el.volume = 1.0
      el.currentTime = 0
      el.play().catch(() => {})
    } catch {
      // Bỏ qua nếu thiết bị chặn phát tự động
    }
  }, [])

  useEffect(() => {
    const now = new Date()
    setNowTimestamp(now.getTime())
    const startYear = now.getMonth() + 1 >= 8 ? now.getFullYear() : now.getFullYear() - 1
    setSchoolYearLabel(`${startYear} – ${startYear + 1}`)

    if (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window
    ) {
      setPushSupported(true)
      navigator.serviceWorker
        .register('/sw.js')
        .then(async (reg) => {
          const existingSub = await reg.pushManager.getSubscription()
          if (existingSub) setPushSubscribed(true)
        })
        .catch(() => {})
    }
  }, [])

  const fetchData = useCallback(async () => {
    setLoading(true)

    const {
      data: { user },
    } = await supabase.auth.getUser()

    let currentRole = 'class_account'

    if (user) {
      setUserId(user.id)
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, full_name, department')
        .eq('id', user.id)
        .single()

      currentRole = profile?.role || 'class_account'
      setUserRole(currentRole)
      setUserName(
        profile?.full_name ||
          user.email?.split('@')[0] ||
          'Thành viên'
      )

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
      .order('is_urgent', { ascending: false })
      .order('created_at', { ascending: false })

    if (postsData) {
      setPosts(postsData as Post[])
    }

    // Tải 3 Tài liệu mới nhất (tự động lọc theo quyền Giáo viên / Học sinh)
    try {
      const { data: docsData } = await supabase
        .from('documents')
        .select('id, title, category, file_url, visibility, created_at')
        .order('created_at', { ascending: false })
        .limit(6)

      if (docsData) {
        const isTeacherOrAdmin = currentRole === 'admin' || currentRole === 'teacher'
        const allowedDocs = (docsData as RecentDocSummary[])
          .filter((d) => d.visibility !== 'teachers_only' || isTeacherOrAdmin)
          .slice(0, 3)
        setRecentDocs(allowedDocs)
      }
    } catch {
      // Bỏ qua nếu RLS giới hạn
    }

    // Lấy dữ liệu Bảng vàng Top 5 Chi đoàn & Nhiệm vụ sắp đến hạn của người dùng
    try {
      const [{ data: classesData }, { data: tasksData }, { data: subsData }] =
        await Promise.all([
          supabase
            .from('profiles')
            .select('id, username')
            .eq('role', 'class_account'),
          supabase
            .from('tasks')
            .select('id, title, deadline, missing_penalty, category')
            .order('deadline', { ascending: true }),
          supabase.from('task_submissions').select('task_id, user_id, awarded_points'),
        ])

      const currentMs = Date.now()

      if (user && tasksData) {
        // Lọc các công việc chưa nộp và chưa quá hạn phù hợp với vai trò người đăng nhập
        const targetCategory = currentRole === 'teacher' ? 'academic' : 'activity'
        const mySubmittedIds = new Set(
          (subsData || [])
            .filter((s: any) => s.user_id === user.id)
            .map((s: any) => s.task_id)
        )

        const upcoming = (tasksData as PendingTaskSummary[])
          .filter(
            (t) =>
              (t.category || 'activity') === targetCategory &&
              !mySubmittedIds.has(t.id) &&
              new Date(t.deadline).getTime() >= currentMs
          )
          .slice(0, 3)

        setPendingTasks(upcoming)
      }

      if (classesData && classesData.length > 0 && tasksData) {
        const activityTasks = tasksData.filter(
          (t: any) => (t.category || 'activity') === 'activity'
        )
        const ranked = classesData
          .map((cls: any) => {
            let score = 0
            activityTasks.forEach((task: any) => {
              const sub = subsData?.find(
                (s: any) => s.task_id === task.id && s.user_id === cls.id
              )
              const overdue = new Date(task.deadline).getTime() < currentMs
              if (sub) {
                score += Number(sub.awarded_points || 0)
              } else if (overdue) {
                score -= Number(task.missing_penalty || 0)
              }
            })
            return {
              id: cls.id,
              username: cls.username,
              score,
            }
          })
          .sort((a, b) => b.score - a.score)
          .slice(0, 5)

        setTopClasses(ranked)
      }
    } catch {
      // Bỏ qua nếu khách chưa đăng nhập bị giới hạn RLS
    }

    setLoading(false)
  }, [supabase])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  useEffect(() => {
    const channel = supabase
      .channel('urgent-posts-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'posts' },
        (payload) => {
          const newPost = payload.new as Post
          if (Boolean(newPost?.is_urgent) && soundEnabledRef.current) {
            playUrgentBeep()
          }
          fetchData()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [supabase, playUrgentBeep, fetchData])

  const handleEnableDevicePush = async () => {
    if (!userId) {
      alert(
        'Vui lòng đăng nhập tài khoản trước khi bật thông báo thiết bị!'
      )
      return
    }
    const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
    if (!vapidPublicKey) {
      alert('Hệ thống chưa cấu hình NEXT_PUBLIC_VAPID_PUBLIC_KEY.')
      return
    }

    setSubscribingPush(true)
    try {
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        alert(
          'Bạn đã từ chối quyền thông báo trên trình duyệt. Hãy bật lại trong cài đặt trang web.'
        )
        setSubscribingPush(false)
        return
      }

      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      })

      const subJson = subscription.toJSON()
      if (!subJson.endpoint || !subJson.keys?.p256dh || !subJson.keys?.auth) {
        throw new Error('Không lấy được khóa bảo mật từ thiết bị.')
      }

      const { error } = await supabase.from('push_subscriptions').upsert(
        {
          user_id: userId,
          endpoint: subJson.endpoint,
          p256dh: subJson.keys.p256dh,
          auth: subJson.keys.auth,
          user_agent: navigator.userAgent,
        },
        { onConflict: 'endpoint' }
      )

      if (error) throw error

      setPushSubscribed(true)
      alert('Đã bật thông báo hỏa tốc trên thiết bị này thành công!')
    } catch (err: any) {
      alert(
        `Không thể bật thông báo thiết bị: ${err?.message || 'Lỗi không xác định'}`
      )
    } finally {
      setSubscribingPush(false)
    }
  }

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

  const formatRelativeTime = (dateStr: string) => {
    const date = new Date(dateStr)
    if (nowTimestamp > 0) {
      const diffMins = Math.floor((nowTimestamp - date.getTime()) / 60000)
      if (diffMins < 1) return 'Vừa ban hành'
      if (diffMins < 60) return `${diffMins} phút trước`
      const diffHours = Math.floor(diffMins / 60)
      if (diffHours < 24) return `${diffHours} giờ trước`
    }
    return date.toLocaleDateString('vi-VN')
  }

  const getDateParts = (dateStr: string) => {
    const d = new Date(dateStr)
    const day = String(d.getDate()).padStart(2, '0')
    const month = `TH.${String(d.getMonth() + 1).padStart(2, '0')}`
    return { day, month }
  }

  const getRoleShortLabel = (role: string | null) => {
    switch (role) {
      case 'admin':
        return 'Quản trị viên'
      case 'teacher':
        return 'Giáo viên'
      case 'youth_secretary':
        return 'Bí thư Đoàn'
      case 'standing_committee':
        return 'Thường vụ Đoàn'
      case 'red_flag':
        return 'Ban Thi đua'
      case 'class_account':
        return 'Chi đoàn'
      default:
        return 'Thành viên'
    }
  }

  const isPostArchived = (post: Post) =>
    post.is_archived ||
    (post.expires_at && nowTimestamp > 0
      ? new Date(post.expires_at).getTime() < nowTimestamp
      : false)

  const activePosts = posts.filter((p) => !isPostArchived(p))
  const urgentPosts = activePosts.filter((p) => p.is_urgent)
  const urgentCount = urgentPosts.length
  const tickerPost = urgentPosts[0] || activePosts[0]

  const filteredPosts = posts.filter((post) => {
    const archived = isPostArchived(post)
    if (activeTab === 'archived') return archived
    if (archived) return false
    if (activeTab === 'urgent') return post.is_urgent
    if (activeTab === 'all') return true
    return post.category === activeTab
  })

  const isManager =
    userRole === 'admin' ||
    userRole === 'teacher' ||
    userRole === 'youth_secretary' ||
    userRole === 'standing_committee' ||
    userRole === 'red_flag'

  const isTeacher = userRole === 'teacher' || userRole === 'admin'

  const toggleExpand = (id: string) => {
    setExpandedPostIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <div className="min-h-screen pb-24 sm:pb-14 text-slate-900 bg-slate-50/70">
      <div className="container mx-auto max-w-6xl px-3.5 sm:px-6 pt-4 sm:pt-6 space-y-5">
        {/* 1. BÌA ẤN PHẨM ĐẶC TRƯNG THPT THÁI PHIÊN */}
        <section className="relative overflow-hidden rounded-3xl bg-[#002855] text-white shadow-xl border border-amber-400/30">
          <img
            src="/school/hero-campus.jpg"
            alt="Toàn cảnh sân trường THPT Thái Phiên"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-75"
          />

          <div className="absolute inset-0 bg-gradient-to-r from-[#001229]/92 via-[#00234A]/75 to-[#002855]/35" />
          <div className="absolute inset-y-0 left-0 w-1.5 sm:w-2 bg-gradient-to-b from-[#E63946] via-[#F59E0B] to-[#0054A6]" />

          <div className="pointer-events-none absolute -right-10 -bottom-12 w-56 h-56 sm:w-72 sm:h-72 rounded-full border-[10px] border-amber-300/15 flex items-center justify-center">
            <div className="w-40 h-40 sm:w-52 sm:h-52 rounded-full border-2 border-dashed border-white/20 flex flex-col items-center justify-center text-center rotate-[-12deg]">
              <span className="text-[10px] tracking-[0.25em] uppercase text-amber-200/45 font-bold">
                TRUYỀN THỐNG
              </span>
              <span className="text-3xl sm:text-4xl font-black tracking-widest text-white/20">
                1960
              </span>
              <span className="text-[10px] tracking-[0.2em] uppercase text-sky-200/45 font-semibold">
                THÁI PHIÊN
              </span>
            </div>
          </div>

          <div className="relative p-5 sm:p-6 md:p-7 pl-6 sm:pl-9">
            <div className="flex flex-col lg:flex-row lg:items-stretch justify-between gap-5">
              {/* Cột trái */}
              <div className="flex flex-col justify-between space-y-4 max-w-2xl">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C8102E] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow-sm border border-red-400/40">
                      <Flame className="w-3.5 h-3.5 text-amber-300 fill-amber-300 shrink-0" />
                      <span>THPT THÁI PHIÊN • TỪ 1960</span>
                    </span>
                    {schoolYearLabel && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#00152E]/75 backdrop-blur-xs px-3 py-1 text-[11px] font-semibold text-amber-200 border border-white/25">
                        <Clock className="w-3 h-3" />
                        <span>Năm học {schoolYearLabel}</span>
                      </span>
                    )}
                  </div>

                  <div>
                    <h1 className="text-2xl sm:text-3xl md:text-[33px] font-black tracking-tight leading-[1.18] text-white drop-shadow-sm">
                      Cổng Thông tin Nội bộ &{' '}
                      <span className="text-amber-300">Điều hành Học đường</span>
                    </h1>
                    <p className="mt-2 text-xs sm:text-sm text-white/95 leading-relaxed max-w-xl drop-shadow-xs">
                      “Tiên phong – Gương mẫu – Đoàn kết – Sáng tạo” — Không gian số kết nối Hội đồng Sư phạm, Ban Chấp hành Đoàn trường và 45 Chi đoàn trường THPT Thái Phiên.
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {isManager && (
                      <Link href="/admin">
                        <Button
                          size="sm"
                          className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs gap-1.5 shadow-md rounded-xl"
                        >
                          <LayoutDashboard className="w-3.5 h-3.5" />
                          <span>Trạm Quản trị & Điều hành</span>
                        </Button>
                      </Link>
                    )}

                    {pushSupported && userId && (
                      <Button
                        size="sm"
                        disabled={subscribingPush || pushSubscribed}
                        onClick={handleEnableDevicePush}
                        className={
                          pushSubscribed
                            ? 'text-xs gap-1.5 bg-emerald-600/85 hover:bg-emerald-600 text-white border border-emerald-300/50 backdrop-blur-xs rounded-xl'
                            : 'text-xs gap-1.5 bg-[#C8102E] hover:bg-red-600 text-white font-bold shadow-md rounded-xl'
                        }
                      >
                        <BellRing className="w-3.5 h-3.5" />
                        <span>
                          {subscribingPush
                            ? 'Đang bật...'
                            : pushSubscribed
                              ? 'Đã nhận tin trên máy'
                              : 'Bật báo hỏa tốc'}
                        </span>
                      </Button>
                    )}

                    <button
                      type="button"
                      title={
                        soundEnabled
                          ? 'Đang bật chuông cảnh báo khi có công điện hỏa tốc mới (Bấm để tắt)'
                          : 'Đang tắt chuông cảnh báo hỏa tốc (Bấm để bật)'
                      }
                      onClick={() => {
                        const next = !soundEnabled
                        setSoundEnabled(next)
                        if (next) playUrgentBeep()
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#00152E]/75 hover:bg-[#00152E]/95 text-sky-100 border border-white/20 backdrop-blur-xs transition-colors"
                    >
                      {soundEnabled ? (
                        <>
                          <Volume2 className="w-3.5 h-3.5 text-amber-300" />
                          <span>Chuông: Bật</span>
                        </>
                      ) : (
                        <>
                          <VolumeX className="w-3.5 h-3.5 text-slate-300" />
                          <span>Chuông: Tắt</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="inline-flex items-center gap-2 text-[11px] text-sky-100/90 bg-[#00152E]/60 border border-white/15 rounded-lg px-2.5 py-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                    <span>
                      Kết nối Giáo viên & 45 Chi đoàn • Tự động phát chuông khi có công điện khẩn
                    </span>
                  </div>
                </div>
              </div>

              {/* Cột phải: Thẻ định danh & Chỉ số tức thời */}
              <div className="grid grid-cols-3 lg:grid-cols-1 gap-2 shrink-0 lg:w-64">
                <div className="rounded-2xl bg-[#00152E]/88 backdrop-blur-md border border-white/25 px-3 py-2 flex items-center justify-between shadow-md">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-sky-200 font-semibold">
                      Bản tin
                    </p>
                    <p className="text-lg sm:text-xl font-black text-white leading-tight mt-0.5">
                      {activePosts.length}
                    </p>
                  </div>
                  <div className="h-8 w-8 rounded-xl bg-white/15 flex items-center justify-center">
                    <Newspaper className="w-4 h-4 text-sky-100" />
                  </div>
                </div>

                <div
                  className={`rounded-2xl backdrop-blur-md px-3 py-2 flex items-center justify-between shadow-md border ${
                    urgentCount > 0
                      ? 'bg-[#8A0B20]/92 border-red-300/50'
                      : 'bg-[#00152E]/85 border-white/20'
                  }`}
                >
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-red-100 font-semibold">
                      Hỏa tốc
                    </p>
                    <p className="text-lg sm:text-xl font-black text-white leading-tight mt-0.5">
                      {urgentCount}
                    </p>
                  </div>
                  <div
                    className={`h-8 w-8 rounded-xl flex items-center justify-center ${
                      urgentCount > 0 ? 'bg-[#C8102E]' : 'bg-white/10'
                    }`}
                  >
                    <AlertCircle className="w-4 h-4 text-white" />
                  </div>
                </div>

                <div className="rounded-2xl bg-[#00152E]/88 backdrop-blur-md border border-amber-300/45 px-3 py-2 flex items-center justify-between shadow-md">
                  <div className="min-w-0 pr-1">
                    <p className="text-[10px] uppercase tracking-wider text-amber-200 font-semibold">
                      Đơn vị
                    </p>
                    <p className="text-xs font-extrabold text-white truncate mt-0.5">
                      {userId ? getRoleShortLabel(userRole) : 'Khách'}
                    </p>
                    {userName && (
                      <p className="text-[10px] text-sky-200 truncate">{userName}</p>
                    )}
                  </div>
                  <div className="h-8 w-8 rounded-xl bg-amber-400/25 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4 text-amber-300" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* DẢI TIN MỚI NHẤT */}
        {tickerPost && (
          <div className="rounded-2xl bg-[#001836] text-white border border-amber-400/25 px-4 py-2.5 flex items-center gap-2.5 text-xs shadow-sm">
            <span className="inline-flex items-center gap-1 font-bold uppercase text-[10px] tracking-wider px-2 py-0.5 rounded bg-amber-400 text-slate-950 shrink-0">
              <Radio className="w-3 h-3 animate-pulse" />
              Mới nhất
            </span>
            <p className="truncate text-sky-100 font-medium">{tickerPost.title}</p>
          </div>
        )}

        {/* 2. THANH CHUYÊN MỤC 1 HÀNG VUỐT NGANG */}
        <div className="sticky top-2 z-20 bg-white/95 backdrop-blur-md p-2 rounded-2xl border border-slate-200/90 shadow-sm">
          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[
              { id: 'all', label: 'Tất cả bản tin', count: activePosts.length },
              { id: 'urgent', label: '(!) Hỏa tốc', count: urgentCount },
              { id: 'announcement', label: 'Thông báo chung' },
              { id: 'event', label: 'Kế hoạch & Sự kiện' },
              { id: 'news', label: 'Tin tức Thái Phiên' },
              { id: 'archived', label: 'Lưu trữ (3-6T)' },
            ].map((tab) => {
              const isActive = activeTab === tab.id
              const isUrgentTab = tab.id === 'urgent'
              const hasUrgentItems = isUrgentTab && urgentCount > 0
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 whitespace-nowrap px-3.5 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 ${
                    isActive
                      ? isUrgentTab
                        ? 'bg-[#C8102E] text-white shadow-sm'
                        : 'bg-[#003A70] text-white shadow-sm'
                      : hasUrgentItems
                        ? 'text-[#C8102E] bg-red-50 hover:bg-red-100 border border-red-200/70'
                        : 'text-slate-600 bg-slate-50/90 hover:bg-slate-100 hover:text-slate-900 border border-slate-200/60'
                  }`}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === 'number' && tab.count > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : isUrgentTab
                            ? 'bg-[#C8102E] text-white'
                            : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* 3. BỐ CỤC CHÍNH 2 CỘT */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* CỘT TRÁI (8 CỘT): DÒNG CHẢY VĂN BẢN */}
          <div className="lg:col-span-8 space-y-4">
            {loading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-44 rounded-2xl bg-white border border-slate-200 animate-pulse"
                  />
                ))}
              </div>
            ) : filteredPosts.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white/95 py-16 px-4 text-center space-y-2.5 shadow-xs">
                {activeTab === 'archived' ? (
                  <Archive className="w-10 h-10 text-[#0054A6]/50 mx-auto" />
                ) : (
                  <Bell className="w-10 h-10 text-[#0054A6]/50 mx-auto" />
                )}
                <p className="text-slate-800 font-bold text-base">
                  Chưa có văn bản hoặc bản tin trong mục này
                </p>
                <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                  {userId
                    ? 'Hiện chưa có nội dung phù hợp với bộ lọc đang chọn. Chuyển sang "Tất cả bản tin" để xem toàn bộ.'
                    : 'Đăng nhập tài khoản Giáo viên, Chi đoàn hoặc Cán bộ Đoàn để xem đầy đủ các thông báo nội bộ.'}
                </p>
              </div>
            ) : (
              filteredPosts.map((post) => {
                const isAcked = ackedPostIds.includes(post.id)
                const urgent = post.is_urgent
                const isEvent = post.category === 'event'
                const dateBadge = getDateParts(post.created_at)
                const isLongText = post.content.length > 340
                const isExpanded = !!expandedPostIds[post.id]

                // KIỂU 1: CÔNG ĐIỆN HỎA TỐC
                if (urgent) {
                  return (
                    <article
                      key={post.id}
                      className="relative rounded-2xl bg-gradient-to-br from-[#FFF5F5] via-white to-red-50/40 border-2 border-[#C8102E] shadow-md overflow-hidden"
                    >
                      <div className="bg-[#C8102E] text-white px-4 sm:px-5 py-2 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-extrabold text-xs tracking-wider uppercase">
                          <AlertCircle className="w-4 h-4 text-amber-300 shrink-0" />
                          <span>CÔNG ĐIỆN HỎA TỐC • THPT THÁI PHIÊN</span>
                        </div>
                        <span className="text-[11px] font-semibold text-red-100 whitespace-nowrap">
                          {formatRelativeTime(post.created_at)}
                        </span>
                      </div>

                      <div className="p-4 sm:p-6 space-y-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {post.visibility !== 'public' && (
                            <Badge className="bg-red-100 text-[#C8102E] border border-red-200 text-[11px]">
                              <Lock className="w-3 h-3 mr-1" />
                              {post.visibility === 'class'
                                ? '45 Chi đoàn'
                                : post.visibility === 'youth_secretary'
                                  ? 'BCH Đoàn'
                                  : 'Chỉ định'}
                            </Badge>
                          )}
                          <span className="text-[11px] text-slate-500">
                            Ban hành: {new Date(post.created_at).toLocaleDateString('vi-VN')}
                          </span>
                        </div>

                        <h2 className="text-lg sm:text-xl font-black text-[#8B0000] leading-snug">
                          {post.title}
                        </h2>

                        <div className="text-sm text-slate-800 whitespace-pre-line leading-relaxed font-medium">
                          {isLongText && !isExpanded
                            ? `${post.content.slice(0, 340)}...`
                            : post.content}
                        </div>

                        {isLongText && (
                          <button
                            type="button"
                            onClick={() => toggleExpand(post.id)}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#C8102E] hover:underline"
                          >
                            {isExpanded ? (
                              <>
                                <span>Thu gọn nội dung</span>
                                <ChevronUp className="w-3.5 h-3.5" />
                              </>
                            ) : (
                              <>
                                <span>Đọc toàn bộ công điện</span>
                                <ChevronDown className="w-3.5 h-3.5" />
                              </>
                            )}
                          </button>
                        )}

                        {post.image_url && (
                          <div className="rounded-xl overflow-hidden border border-red-200/80 bg-white">
                            <img
                              src={post.image_url}
                              alt={post.title}
                              loading="lazy"
                              className="w-full max-h-[440px] object-contain mx-auto"
                            />
                          </div>
                        )}

                        {post.require_ack && (
                          <div className="pt-3 border-t border-red-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <span className="text-xs font-semibold text-slate-600">
                              Yêu cầu 100% đơn vị nhận tin xác nhận tiếp nhận:
                            </span>
                            {userId ? (
                              isAcked ? (
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                  Đơn vị đã xác nhận tiếp nhận
                                </span>
                              ) : (
                                <Button
                                  size="sm"
                                  disabled={submittingAck === post.id}
                                  onClick={() => handleAcknowledge(post.id)}
                                  className="bg-[#C8102E] hover:bg-red-700 text-white font-bold text-xs gap-1.5 rounded-xl shadow-xs"
                                >
                                  <UserCheck className="w-4 h-4" />
                                  {submittingAck === post.id
                                    ? 'Đang ghi nhận...'
                                    : 'Xác nhận đã đọc Công điện'}
                                </Button>
                              )
                            ) : (
                              <Link
                                href="/login"
                                className="text-xs font-bold text-[#C8102E] hover:underline"
                              >
                                Đăng nhập để xác nhận →
                              </Link>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  )
                }

                // KIỂU 2: KẾ HOẠCH & SỰ KIỆN PHONG TRÀO
                if (isEvent) {
                  return (
                    <article
                      key={post.id}
                      className="rounded-2xl bg-white/95 backdrop-blur-xs border border-slate-200/90 shadow-sm hover:shadow-md transition-shadow p-4 sm:p-6 flex gap-4"
                    >
                      <div className="w-14 sm:w-16 shrink-0 rounded-2xl overflow-hidden border border-sky-200 bg-sky-50/80 text-center self-start shadow-2xs">
                        <div className="bg-[#003A70] text-white text-[10px] font-extrabold uppercase tracking-wider py-1">
                          {dateBadge.month}
                        </div>
                        <div className="py-2 text-xl sm:text-2xl font-black text-[#003A70]">
                          {dateBadge.day}
                        </div>
                      </div>

                      <div className="min-w-0 flex-1 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge className="bg-amber-100 text-amber-900 border border-amber-200 hover:bg-amber-100 text-[11px] font-bold">
                              <Sparkles className="w-3 h-3 mr-1 text-amber-600" />
                              Kế hoạch & Sự kiện
                            </Badge>
                            {post.visibility !== 'public' && (
                              <Badge variant="outline" className="text-[11px]">
                                <Lock className="w-3 h-3 mr-1" />
                                Nội bộ
                              </Badge>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-400">
                            {formatRelativeTime(post.created_at)}
                          </span>
                        </div>

                        <h2 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                          {post.title}
                        </h2>

                        <div className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                          {isLongText && !isExpanded
                            ? `${post.content.slice(0, 340)}...`
                            : post.content}
                        </div>

                        {isLongText && (
                          <button
                            type="button"
                            onClick={() => toggleExpand(post.id)}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#0054A6] hover:underline"
                          >
                            {isExpanded ? 'Thu gọn' : 'Xem chi tiết kế hoạch'}
                          </button>
                        )}

                        {post.image_url && (
                          <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                            <img
                              src={post.image_url}
                              alt={post.title}
                              loading="lazy"
                              className="w-full max-h-[420px] object-contain mx-auto"
                            />
                          </div>
                        )}

                        {post.require_ack && (
                          <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[11px] text-slate-500">
                              Xác nhận triển khai tại đơn vị:
                            </span>
                            {userId ? (
                              isAcked ? (
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Đã xác nhận
                                </span>
                              ) : (
                                <Button
                                  size="sm"
                                  disabled={submittingAck === post.id}
                                  onClick={() => handleAcknowledge(post.id)}
                                  className="bg-[#003A70] hover:bg-[#0054A6] text-white text-xs font-bold rounded-xl"
                                >
                                  Xác nhận đã đọc
                                </Button>
                              )
                            ) : (
                              <Link
                                href="/login"
                                className="text-xs font-semibold text-[#0054A6] hover:underline"
                              >
                                Đăng nhập để xác nhận
                              </Link>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  )
                }

                // KIỂU 3: THÔNG BÁO & TIN TỨC THÁI PHIÊN
                return (
                  <article
                    key={post.id}
                    className="rounded-2xl bg-white/95 backdrop-blur-xs border border-slate-200/90 shadow-sm hover:shadow-md transition-shadow p-4 sm:p-6 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {post.category === 'announcement' ? (
                          <Badge className="bg-sky-50 text-[#003A70] border border-sky-200 hover:bg-sky-50 text-[11px] font-bold">
                            <Megaphone className="w-3 h-3 mr-1 text-[#0054A6]" />
                            Thông báo Nhà trường & Đoàn
                          </Badge>
                        ) : (
                          <Badge className="bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-50 text-[11px] font-bold">
                            <Newspaper className="w-3 h-3 mr-1 text-emerald-600" />
                            Tin tức Thái Phiên
                          </Badge>
                        )}

                        {post.visibility !== 'public' && (
                          <Badge variant="outline" className="text-[11px] text-slate-600">
                            <Lock className="w-3 h-3 mr-1" />
                            {post.visibility === 'class'
                              ? '45 Chi đoàn'
                              : post.visibility === 'youth_secretary'
                                ? 'BCH Đoàn'
                                : 'Chỉ định'}
                          </Badge>
                        )}
                      </div>

                      <span className="text-[11px] text-slate-400">
                        {formatRelativeTime(post.created_at)}
                      </span>
                    </div>

                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                      {post.title}
                    </h2>

                    <div className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                      {isLongText && !isExpanded
                        ? `${post.content.slice(0, 340)}...`
                        : post.content}
                    </div>

                    {isLongText && (
                      <button
                        type="button"
                        onClick={() => toggleExpand(post.id)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0054A6] hover:underline"
                      >
                        {isExpanded ? (
                          <>
                            <span>Thu gọn</span>
                            <ChevronUp className="w-3.5 h-3.5" />
                          </>
                        ) : (
                          <>
                            <span>Đọc tiếp bài viết</span>
                            <ChevronDown className="w-3.5 h-3.5" />
                          </>
                        )}
                      </button>
                    )}

                    {post.image_url && (
                      <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                        <img
                          src={post.image_url}
                          alt={post.title}
                          loading="lazy"
                          className="w-full max-h-[420px] object-contain mx-auto"
                        />
                      </div>
                    )}

                    {post.require_ack && (
                      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] text-slate-500">
                          Xác nhận tiếp nhận thông báo:
                        </span>
                        {userId ? (
                          isAcked ? (
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Đã xác nhận
                            </span>
                          ) : (
                            <Button
                              size="sm"
                              disabled={submittingAck === post.id}
                              onClick={() => handleAcknowledge(post.id)}
                              className="bg-[#003A70] hover:bg-[#0054A6] text-white text-xs font-bold rounded-xl"
                            >
                              Xác nhận đã đọc
                            </Button>
                          )
                        ) : (
                          <Link
                            href="/login"
                            className="text-xs font-semibold text-[#0054A6] hover:underline"
                          >
                            Đăng nhập để xác nhận
                          </Link>
                        )}
                      </div>
                    )}
                  </article>
                )
              })
            )}
          </div>

          {/* CỘT PHẢI (4 CỘT): BẢNG ĐIỀU KHIỂN CÁ NHÂN HÓA, TÀI LIỆU MỚI & BẢNG VÀNG THI ĐUA */}
          <aside className="lg:col-span-4 space-y-4">
            {/* Widget 0 (MỚI): Nhiệm vụ sắp đến hạn của cá nhân / Chi đoàn (Chỉ hiện khi đã đăng nhập & có việc) */}
            {userId && pendingTasks.length > 0 && (
              <div className="rounded-2xl bg-gradient-to-br from-amber-50 via-white to-sky-50/60 border border-amber-300/80 shadow-sm p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Hourglass className="w-4 h-4 text-[#C8102E]" />
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-900">
                      {isTeacher ? 'Hồ sơ Chuyên môn cần nộp' : 'Nhiệm vụ sắp hết hạn'}
                    </h3>
                  </div>
                  <Link
                    href="/tasks"
                    className="text-[11px] font-bold text-[#0054A6] hover:underline"
                  >
                    Nộp ngay →
                  </Link>
                </div>

                <div className="space-y-2">
                  {pendingTasks.map((t) => (
                    <Link
                      key={t.id}
                      href="/tasks"
                      className="block p-2.5 rounded-xl bg-white border border-slate-200/90 hover:border-amber-400 transition-colors shadow-2xs"
                    >
                      <p className="text-xs font-extrabold text-slate-900 line-clamp-1">
                        {t.title}
                      </p>
                      <p className="text-[11px] text-[#C8102E] font-semibold mt-0.5">
                        Hạn: {new Date(t.deadline).toLocaleDateString('vi-VN')}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Widget 1: Lối tắt điều hành nhanh (Phân luồng theo Giáo viên / Học sinh) */}
            <div className="rounded-2xl bg-white/95 backdrop-blur-xs border border-slate-200/90 shadow-sm p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#003A70]">
                  Cổng tác nghiệp nhanh
                </h3>
                <Stamp className="w-4 h-4 text-amber-500" />
              </div>

              <div className="grid grid-cols-1 gap-2">
                <Link
                  href="/tasks"
                  className="group flex items-center justify-between p-3 rounded-xl bg-sky-50/80 hover:bg-sky-100/90 border border-sky-200/70 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#003A70] text-white flex items-center justify-center shrink-0">
                      {isTeacher ? (
                        <BookOpen className="w-4 h-4" />
                      ) : (
                        <ClipboardCheck className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">
                        {isTeacher
                          ? 'Chuyên môn GV & Thi đua Đoàn'
                          : 'Nhiệm vụ & Nộp minh chứng'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {isTeacher
                          ? 'Nộp giáo án, hồ sơ & theo dõi hoạt động'
                          : 'Theo dõi hạn chót & điểm thi đua'}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#0054A6] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </Link>

                <Link
                  href="/documents"
                  className="group flex items-center justify-between p-3 rounded-xl bg-amber-50/70 hover:bg-amber-100/80 border border-amber-200/70 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0">
                      {isTeacher ? (
                        <FileText className="w-4 h-4" />
                      ) : (
                        <GraduationCap className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-extrabold text-slate-900">
                        {isTeacher
                          ? 'Thư viện Số & Kho Học liệu'
                          : 'Góc Học tập & Văn bản Đoàn'}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {isTeacher
                          ? 'Hồ sơ nội bộ, đề cương & biểu mẫu'
                          : 'Đề cương ôn thi & mẫu báo cáo'}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-amber-700 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </Link>

                {!userId && (
                  <Link
                    href="/login"
                    className="group flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/80 transition-colors"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-slate-800 text-white flex items-center justify-center shrink-0">
                        <UserCircle2 className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">
                          Đăng nhập Giáo viên & Chi đoàn
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Truy cập không gian làm việc nội bộ
                        </p>
                      </div>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-slate-600" />
                  </Link>
                )}
              </div>
            </div>

            {/* Widget 1.5 (MỚI): Tài liệu & Học liệu mới ban hành */}
            {recentDocs.length > 0 && (
              <div className="rounded-2xl bg-white/95 backdrop-blur-xs border border-slate-200/90 shadow-sm p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#003A70]">
                    Tài liệu & Học liệu mới
                  </h3>
                  <Link
                    href="/documents"
                    className="text-[11px] font-bold text-[#0054A6] hover:underline"
                  >
                    Thư viện →
                  </Link>
                </div>

                <div className="space-y-2">
                  {recentDocs.map((doc) => (
                    <a
                      key={doc.id}
                      href={doc.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50/90 hover:bg-sky-50/70 border border-slate-200/70 transition-colors"
                    >
                      <FileText className="w-4 h-4 text-[#003A70] shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-slate-900 line-clamp-1">
                          {doc.title}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {doc.visibility === 'teachers_only'
                            ? '🔒 Nội bộ Giáo viên'
                            : doc.category === 'study'
                              ? '📚 Góc Học tập'
                              : `🚩 ${doc.category}`}
                        </p>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Widget 2: Bảng vàng Top 5 Chi đoàn dẫn đầu thi đua */}
            <div className="rounded-2xl bg-white/95 backdrop-blur-xs border border-slate-200/90 shadow-sm overflow-hidden">
              <div className="bg-gradient-to-r from-[#002855] to-[#0054A6] px-4 py-3 flex items-center justify-between text-white">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-300" />
                  <h3 className="text-xs font-extrabold uppercase tracking-wider">
                    Bảng vàng Thi đua Chi đoàn
                  </h3>
                </div>
                <Link
                  href="/tasks"
                  className="text-[11px] font-semibold text-amber-300 hover:underline"
                >
                  Chi tiết →
                </Link>
              </div>

              <div className="p-4">
                {topClasses.length > 0 ? (
                  <div className="space-y-2">
                    {topClasses.map((cls, idx) => (
                      <div
                        key={cls.id}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50/90 border border-slate-200/60"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center ${
                              idx === 0
                                ? 'bg-amber-400 text-slate-950'
                                : idx === 1
                                  ? 'bg-slate-300 text-slate-900'
                                  : idx === 2
                                    ? 'bg-amber-700/80 text-white'
                                    : 'bg-sky-100 text-[#003A70]'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <span className="text-xs font-extrabold uppercase text-slate-900">
                            Chi đoàn {cls.username}
                          </span>
                        </div>
                        <span
                          className={`text-xs font-black ${
                            cls.score < 0 ? 'text-[#C8102E]' : 'text-emerald-700'
                          }`}
                        >
                          {cls.score > 0 ? `+${cls.score}` : cls.score} đ
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-4 space-y-2">
                    <p className="text-xs text-slate-500">
                      Đăng nhập tài khoản để xem xếp hạng thi đua trực tiếp của 45 Chi đoàn.
                    </p>
                    <Link href="/tasks">
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs border-sky-200 text-[#003A70] hover:bg-sky-50"
                      >
                        Mở bảng nhiệm vụ
                      </Button>
                    </Link>
                  </div>
                )}
              </div>
            </div>

            {/* Widget 3: Dấu ấn & Bản sắc THPT Thái Phiên */}
            <div className="rounded-2xl bg-gradient-to-br from-[#002855] via-[#003A70] to-[#004E98] text-white p-5 shadow-md border border-amber-400/25 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-300/30">
                  Truyền thống 1960
                </span>
                <Flame className="w-4 h-4 text-amber-300 fill-amber-300" />
              </div>

              <h3 className="text-sm font-black leading-snug">
                Trường THPT Thái Phiên – Hải Phòng
              </h3>
              <p className="text-xs text-sky-100/90 leading-relaxed">
                Phát huy truyền thống hiếu học, nghĩa tình và năng động của ngôi trường mang tên nhà yêu nước Thái Phiên; tiên phong chuyển đổi số trong giảng dạy và công tác Đoàn.
              </p>

              <div className="pt-2 border-t border-white/15 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-white/10 py-2 px-1">
                  <p className="text-sm font-black text-amber-300">1960</p>
                  <p className="text-[10px] text-sky-200">Thành lập</p>
                </div>
                <div className="rounded-xl bg-white/10 py-2 px-1">
                  <p className="text-sm font-black text-white">45</p>
                  <p className="text-[10px] text-sky-200">Chi đoàn</p>
                </div>
                <div className="rounded-xl bg-white/10 py-2 px-1">
                  <p className="text-sm font-black text-emerald-300">24/7</p>
                  <p className="text-[10px] text-sky-200">Hỏa tốc</p>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* 4. TRIỂN LÃM ẢNH TƯ LIỆU NỀN XANH HẢI CẢNG SANG TRỌNG */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#001836] via-[#002855] to-[#003A70] text-white border border-amber-400/25 shadow-xl p-5 sm:p-7 space-y-4">
          <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#C8102E] via-[#F59E0B] to-[#38BDF8]" />

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                <Camera className="w-3.5 h-3.5" />
                <span>GÓC TƯ LIỆU & KÝ ỨC • THPT THÁI PHIÊN 1960</span>
              </div>
              <h2 className="text-lg sm:text-xl font-black text-white">
                Không gian Truyền thống & Sức trẻ Đoàn trường
              </h2>
            </div>
            <p className="text-xs text-sky-200/85">
              Bấm vào từng bức ảnh để xem kích thước lớn
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {CAMPUS_PHOTOS.map((photo, idx) => (
              <button
                key={photo.src}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="group relative h-52 sm:h-56 rounded-2xl overflow-hidden border border-white/15 text-left shadow-md hover:shadow-xl hover:border-amber-300/50 transition-all focus:outline-none focus:ring-2 focus:ring-amber-300"
              >
                <img
                  src={photo.src}
                  alt={photo.title}
                  loading="lazy"
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#001229]/92 via-[#001836]/25 to-transparent" />

                <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400/95 text-slate-950 text-[10px] font-black uppercase tracking-wider shadow-xs">
                    {photo.tag}
                  </span>
                  <span className="w-7 h-7 rounded-full bg-black/45 text-white flex items-center justify-center opacity-85 group-hover:opacity-100">
                    <Maximize2 className="w-3.5 h-3.5" />
                  </span>
                </div>

                <div className="absolute bottom-3 left-3.5 right-3.5 space-y-0.5">
                  <p className="text-sm font-extrabold text-white leading-snug drop-shadow-xs">
                    {photo.title}
                  </p>
                  <p className="text-[11px] text-sky-100/90 line-clamp-1">
                    {photo.caption}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* LIGHTBOX XEM ẢNH KÍCH THƯỚC LỚN */}
      {lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative max-w-4xl w-full rounded-3xl overflow-hidden bg-[#001836] border border-white/20 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Đóng ảnh"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() =>
                setLightboxIndex(
                  (lightboxIndex - 1 + CAMPUS_PHOTOS.length) % CAMPUS_PHOTOS.length
                )
              }
              aria-label="Ảnh trước"
              className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() =>
                setLightboxIndex((lightboxIndex + 1) % CAMPUS_PHOTOS.length)
              }
              aria-label="Ảnh tiếp theo"
              className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <div className="bg-black flex items-center justify-center max-h-[72vh]">
              <img
                src={CAMPUS_PHOTOS[lightboxIndex].src}
                alt={CAMPUS_PHOTOS[lightboxIndex].title}
                className="max-h-[72vh] w-auto object-contain"
              />
            </div>

            <div className="p-4 sm:p-5 bg-[#001D3D] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                    {CAMPUS_PHOTOS[lightboxIndex].tag}
                  </span>
                  <h3 className="text-sm sm:text-base font-extrabold">
                    {CAMPUS_PHOTOS[lightboxIndex].title}
                  </h3>
                </div>
                <p className="text-xs text-sky-100/90">
                  {CAMPUS_PHOTOS[lightboxIndex].caption}
                </p>
              </div>
              <span className="text-xs font-bold text-amber-300 shrink-0">
                {lightboxIndex + 1} / {CAMPUS_PHOTOS.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}