'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  ClipboardCheck,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Send,
  ExternalLink,
  Award,
  Flame,
  Trophy,
  LogIn,
  Hourglass,
  Stamp,
  FileCheck2,
  LayoutDashboard,
  Medal,
  Crown,
  BookOpen,
  Users,
} from 'lucide-react'

interface TaskItem {
  id: string
  title: string
  description: string
  deadline: string
  max_points: number
  late_penalty: number
  missing_penalty: number
  target_type: 'class' | 'specific_users'
  category?: 'activity' | 'academic'
  priority?: 'low' | 'normal' | 'urgent'
  attachment_url?: string | null
  department_filter?: string | null
  created_at: string
}

interface SubmissionItem {
  id: string
  task_id: string
  user_id: string
  note: string | null
  proof_url: string | null
  submitted_at: string
  status: 'on_time' | 'late'
  awarded_points: number
}

interface ClassRankItem {
  id: string
  username: string
  score: number
  onTimeCount: number
}

export default function TasksPage() {
  const supabase = createClient()
  const [tasks, setTasks] = useState<TaskItem[]>([])
  const [submissionsMap, setSubmissionsMap] = useState<Record<string, SubmissionItem>>({})
  const [leaderboard, setLeaderboard] = useState<ClassRankItem[]>([])

  // Không gian làm việc: 'activity' (Đoàn & Chi đoàn) | 'academic' (Chuyên môn Giáo viên)
  const [activeWorkspace, setActiveWorkspace] = useState<'activity' | 'academic'>('activity')
  const [gradeFilter, setGradeFilter] = useState<'all' | '10' | '11' | '12'>('all')
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'pending' | 'completed' | 'overdue'
  >('all')

  const [userId, setUserId] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<string | null>(null)
  const [userName, setUserName] = useState<string | null>(null)
  const [userDepartment, setUserDepartment] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [nowTimestamp, setNowTimestamp] = useState<number>(0)
  const [schoolYearLabel, setSchoolYearLabel] = useState<string>('')

  // Form nộp minh chứng / hồ sơ chuyên môn cho từng task
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [proofUrl, setProofUrl] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    const now = new Date()
    setNowTimestamp(now.getTime())
    const startYear = now.getMonth() + 1 >= 8 ? now.getFullYear() : now.getFullYear() - 1
    setSchoolYearLabel(`${startYear} – ${startYear + 1}`)
  }, [])

  const fetchTasksData = useCallback(async () => {
    setLoading(true)
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      setLoading(false)
      return
    }

    setUserId(user.id)

    const { data: profile } = await supabase
      .from('profiles')
      .select('role, full_name, class_name, department, username')
      .eq('id', user.id)
      .single()

    const currentRole = profile?.role || 'class_account'
    setUserRole(currentRole)
    setUserDepartment(profile?.department || null)
    setUserName(
      profile?.full_name ||
        profile?.class_name ||
        profile?.username ||
        user.email?.split('@')[0] ||
        'Thành viên'
    )

    // Nếu là Giáo viên mới đăng nhập, tự động mở sẵn không gian Chuyên môn (hoặc có thể chuyển sang Đoàn)
    if (currentRole === 'teacher') {
      setActiveWorkspace('academic')
    }

    const { data: tasksData } = await supabase
      .from('tasks')
      .select('*')
      .order('deadline', { ascending: false })

    const loadedTasks = (tasksData || []) as TaskItem[]
    setTasks(loadedTasks)

    const { data: subsData } = await supabase
      .from('task_submissions')
      .select('*')
      .eq('user_id', user.id)

    if (subsData) {
      const map: Record<string, SubmissionItem> = {}
      subsData.forEach((s) => {
        map[s.task_id] = s as SubmissionItem
      })
      setSubmissionsMap(map)
    }

    // Tải Bảng xếp hạng thi đua 45 Chi đoàn (chỉ tính các nhiệm vụ thuộc luồng 'activity')
    try {
      const [{ data: classesData }, { data: allSubsData }] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, username')
          .eq('role', 'class_account'),
        supabase
          .from('task_submissions')
          .select('task_id, user_id, awarded_points, status'),
      ])

      if (classesData && classesData.length > 0) {
        const currentMs = Date.now()
        const activityTasks = loadedTasks.filter((t) => (t.category || 'activity') === 'activity')

        const ranked = classesData
          .map((cls: any) => {
            let score = 0
            let onTimeCount = 0
            activityTasks.forEach((task) => {
              const sub = allSubsData?.find(
                (s: any) => s.task_id === task.id && s.user_id === cls.id
              )
              const overdue = new Date(task.deadline).getTime() < currentMs
              if (sub) {
                score += Number(sub.awarded_points || 0)
                if (sub.status === 'on_time') onTimeCount += 1
              } else if (overdue) {
                score -= Number(task.missing_penalty || 0)
              }
            })
            return {
              id: cls.id,
              username: cls.username,
              score,
              onTimeCount,
            }
          })
          .sort((a, b) => b.score - a.score)

        setLeaderboard(ranked)
      }
    } catch {
      // Bỏ qua nếu RLS giới hạn
    }

    setLoading(false)
  }, [supabase])

  useEffect(() => {
    fetchTasksData()
  }, [fetchTasksData])

  const handleOpenSubmit = (task: TaskItem) => {
    const existing = submissionsMap[task.id]
    setActiveTaskId(task.id)
    setNote(existing?.note || '')
    setProofUrl(existing?.proof_url || '')
  }

  const handleSubmitTask = async (e: React.FormEvent, taskId: string) => {
    e.preventDefault()
    if (!userId) return
    setSubmitting(true)

    const { error } = await supabase.from('task_submissions').upsert(
      {
        task_id: taskId,
        user_id: userId,
        note: note.trim(),
        proof_url: proofUrl.trim() || null,
        submitted_at: new Date().toISOString(),
      },
      { onConflict: 'task_id,user_id' }
    )

    if (error) {
      alert(`Không thể nộp báo cáo: ${error.message}`)
    } else {
      setActiveTaskId(null)
      setNote('')
      setProofUrl('')
      await fetchTasksData()
    }
    setSubmitting(false)
  }

  // Phân quyền vai trò
  const canAccessAcademic = userRole === 'admin' || userRole === 'teacher'
  const isYouthManager =
    userRole === 'admin' ||
    userRole === 'youth_secretary' ||
    userRole === 'standing_committee' ||
    userRole === 'red_flag'

  // Người dùng được phép nộp báo cáo:
  // - Ở không gian Đoàn ('activity'): Tài khoản Chi đoàn ('class_account') được nộp
  // - Ở không gian Chuyên môn ('academic'): Giáo viên ('teacher') được nộp
  const canSubmitInCurrentWorkspace =
    (activeWorkspace === 'activity' && userRole === 'class_account') ||
    (activeWorkspace === 'academic' && userRole === 'teacher')

  // Lọc danh sách nhiệm vụ theo Không gian đang chọn
  const workspaceTasks = tasks.filter(
    (t) => (t.category || 'activity') === activeWorkspace
  )

  const activityCount = tasks.filter((t) => (t.category || 'activity') === 'activity').length
  const academicCount = tasks.filter((t) => t.category === 'academic').length

  // Tính tổng điểm / tiến độ trong không gian đang chọn
  const summaryStats = workspaceTasks.reduce(
    (acc, task) => {
      const sub = submissionsMap[task.id]
      const isOverdue =
        nowTimestamp > 0 && new Date(task.deadline).getTime() < nowTimestamp

      if (sub) {
        acc.totalScore += Number(sub.awarded_points || 0)
        if (sub.status === 'on_time') acc.onTime += 1
        else acc.late += 1
      } else if (isOverdue) {
        acc.totalScore -= Number(task.missing_penalty || 0)
        acc.missing += 1
      } else {
        acc.pending += 1
      }
      return acc
    },
    { totalScore: 0, onTime: 0, late: 0, missing: 0, pending: 0 }
  )

  const getCountdownText = (deadlineStr: string) => {
    if (nowTimestamp <= 0) return null
    const diffMs = new Date(deadlineStr).getTime() - nowTimestamp
    if (diffMs <= 0) return null
    const totalHours = Math.floor(diffMs / (1000 * 60 * 60))
    const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
    if (totalHours < 24) {
      return `Còn ${totalHours} giờ ${mins} phút`
    }
    const days = Math.floor(totalHours / 24)
    return `Còn ${days} ngày ${totalHours % 24} giờ`
  }

  const filteredTasks = workspaceTasks.filter((task) => {
    const sub = submissionsMap[task.id]
    const isOverdue =
      nowTimestamp > 0 && new Date(task.deadline).getTime() < nowTimestamp

    if (statusFilter === 'pending') return !sub && !isOverdue
    if (statusFilter === 'completed') return Boolean(sub)
    if (statusFilter === 'overdue') return !sub && isOverdue
    return true
  })

  const filteredLeaderboard = leaderboard.filter((cls) => {
    if (gradeFilter === 'all') return true
    return cls.username?.toLowerCase().startsWith(gradeFilter)
  })

  return (
    <div
      className="min-h-screen pb-24 sm:pb-14 text-slate-900"
      style={{
        backgroundColor: '#F6F8FB',
        backgroundImage:
          'radial-gradient(#CBD5E1 0.75px, transparent 0.75px)',
        backgroundSize: '20px 20px',
      }}
    >
      <div className="container mx-auto max-w-6xl px-3.5 sm:px-6 pt-4 sm:pt-6 space-y-5">
        {/* 1. BÌA TRẠM ĐIỀU HÀNH NHIỆM VỤ & THI ĐUA */}
        <section className="relative overflow-hidden rounded-3xl bg-[#002855] text-white shadow-xl border border-amber-400/30">
          <img
            src="/school/youth-parade.jpg"
            alt="Trường THPT Thái Phiên"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-70"
          />

          <div className="absolute inset-0 bg-gradient-to-br from-[#001836]/82 via-[#002E63]/68 to-[#004A8F]/62" />
          <div className="absolute inset-y-0 left-0 w-1.5 sm:w-2 bg-gradient-to-b from-[#C8102E] via-[#F59E0B] to-[#0054A6]" />

          <div className="relative p-5 sm:p-7 pl-6 sm:pl-9 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C8102E] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white border border-red-400/40 shadow-xs">
                    <Flame className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                    <span>
                      {activeWorkspace === 'academic'
                        ? 'CHUYÊN MÔN & HỒ SƠ • THPT THÁI PHIÊN'
                        : 'THI ĐUA ĐOÀN • THPT THÁI PHIÊN 1960'}
                    </span>
                  </span>
                  {schoolYearLabel && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#001836]/55 backdrop-blur-xs px-3 py-1 text-[11px] font-semibold text-amber-200 border border-white/25">
                      <Clock className="w-3 h-3" />
                      <span>Năm học {schoolYearLabel}</span>
                    </span>
                  )}
                </div>

                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white drop-shadow-sm">
                  {activeWorkspace === 'academic' ? (
                    <>
                      Công việc Chuyên môn &{' '}
                      <span className="text-amber-300">Nộp Hồ sơ Giáo án</span>
                    </>
                  ) : (
                    <>
                      Nhiệm vụ Thi đua &{' '}
                      <span className="text-amber-300">Báo cáo Minh chứng</span>
                    </>
                  )}
                </h1>
                <p className="text-xs sm:text-sm text-white/95 max-w-2xl leading-relaxed drop-shadow-xs">
                  {userId
                    ? `Đơn vị đang truy cập: ${userName}${userDepartment ? ` (${userDepartment})` : ''} • Theo dõi hạn chót, nộp báo cáo trực tuyến và đối soát tiến độ tự động.`
                    : 'Cổng tiếp nhận nhiệm vụ phong trào, chuyên môn và chấm điểm thi đua tự động trường THPT Thái Phiên.'}
                </p>
              </div>

              {(isYouthManager || canAccessAcademic) && (
                <Link href="/admin" className="shrink-0">
                  <Button
                    size="sm"
                    className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs gap-1.5 shadow-md rounded-xl"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5" />
                    <span>Giao nhiệm vụ & Quản lý</span>
                  </Button>
                </Link>
              )}
            </div>

            {/* THANH CHUYỂN KHÔNG GIAN GIỮA ĐOÀN THỂ & CHUYÊN MÔN GIÁO VIÊN */}
            {userId && canAccessAcademic && (
              <div className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-[#001836]/75 backdrop-blur-md border border-white/20">
                <button
                  type="button"
                  onClick={() => {
                    setActiveWorkspace('activity')
                    setStatusFilter('all')
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all ${
                    activeWorkspace === 'activity'
                      ? 'bg-amber-400 text-slate-950 shadow-sm'
                      : 'text-white/85 hover:bg-white/10'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Thi đua Đoàn & Chi đoàn</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                      activeWorkspace === 'activity'
                        ? 'bg-slate-950/15 text-slate-950'
                        : 'bg-white/15 text-white'
                    }`}
                  >
                    {activityCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveWorkspace('academic')
                    setStatusFilter('all')
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all ${
                    activeWorkspace === 'academic'
                      ? 'bg-amber-400 text-slate-950 shadow-sm'
                      : 'text-white/85 hover:bg-white/10'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Chuyên môn Giáo viên</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                      activeWorkspace === 'academic'
                        ? 'bg-slate-950/15 text-slate-950'
                        : 'bg-white/15 text-white'
                    }`}
                  >
                    {academicCount}
                  </span>
                </button>
              </div>
            )}

            {/* 4 Thẻ chỉ số của người nộp bài (Chi đoàn ở luồng Đoàn, hoặc Giáo viên ở luồng Chuyên môn) */}
            {userId && canSubmitInCurrentWorkspace && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 pt-1">
                <div className="rounded-2xl bg-[#001836]/75 backdrop-blur-md border border-amber-300/45 p-3.5 shadow-sm">
                  <p className="text-[11px] uppercase tracking-wider text-amber-200 font-bold">
                    {activeWorkspace === 'academic' ? 'Đang chờ nộp' : 'Tổng điểm nhiệm vụ'}
                  </p>
                  <p
                    className={`text-2xl sm:text-3xl font-black mt-1 ${
                      activeWorkspace === 'activity' && summaryStats.totalScore < 0
                        ? 'text-red-300'
                        : 'text-white'
                    }`}
                  >
                    {activeWorkspace === 'academic' ? (
                      <>
                        {summaryStats.pending}{' '}
                        <span className="text-sm font-bold text-sky-200">việc</span>
                      </>
                    ) : (
                      <>
                        {summaryStats.totalScore > 0
                          ? `+${summaryStats.totalScore}`
                          : summaryStats.totalScore}{' '}
                        <span className="text-sm font-bold text-sky-200">điểm</span>
                      </>
                    )}
                  </p>
                </div>

                <div className="rounded-2xl bg-emerald-900/65 backdrop-blur-md border border-emerald-300/45 p-3.5 shadow-sm">
                  <p className="text-[11px] uppercase tracking-wider text-emerald-200 font-bold">
                    Đúng hạn
                  </p>
                  <p className="text-2xl sm:text-3xl font-black text-white mt-1">
                    {summaryStats.onTime}
                  </p>
                </div>

                <div className="rounded-2xl bg-amber-900/65 backdrop-blur-md border border-amber-300/45 p-3.5 shadow-sm">
                  <p className="text-[11px] uppercase tracking-wider text-amber-200 font-bold">
                    Nộp muộn
                  </p>
                  <p className="text-2xl sm:text-3xl font-black text-white mt-1">
                    {summaryStats.late}
                  </p>
                </div>

                <div className="rounded-2xl bg-[#9B0D24]/80 backdrop-blur-md border border-red-300/45 p-3.5 shadow-sm">
                  <p className="text-[11px] uppercase tracking-wider text-red-100 font-bold">
                    Quá hạn chưa nộp
                  </p>
                  <p className="text-2xl sm:text-3xl font-black text-white mt-1">
                    {summaryStats.missing}
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>

        {!userId ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white py-16 px-4 text-center space-y-3 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center mx-auto text-[#003A70]">
              <ClipboardCheck className="w-6 h-6" />
            </div>
            <p className="text-slate-900 font-extrabold text-base">
              Vui lòng đăng nhập tài khoản Giáo viên, Chi đoàn hoặc Cán bộ Đoàn
            </p>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
              Sử dụng tài khoản được nhà trường cấp để nhận nhiệm vụ, nộp hồ sơ minh chứng và theo dõi tiến độ trực tuyến.
            </p>
            <div className="pt-2">
              <Link href="/login">
                <Button className="bg-[#003A70] hover:bg-[#002855] text-white font-bold gap-1.5 rounded-xl">
                  <LogIn className="w-4 h-4" />
                  <span>Đăng nhập ngay</span>
                </Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* CỘT TRÁI (8 CỘT): DANH SÁCH PHIẾU GIAO NHIỆM VỤ */}
            <div className="lg:col-span-8 space-y-4">
              {/* Thanh lọc trạng thái 1 hàng vuốt ngang */}
              <div className="bg-white/95 backdrop-blur-md p-2 rounded-2xl border border-slate-200/90 shadow-xs flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {[
                  { id: 'all', label: 'Tất cả nhiệm vụ', count: workspaceTasks.length },
                  { id: 'pending', label: 'Đang mở nộp bài', count: summaryStats.pending },
                  {
                    id: 'completed',
                    label: 'Đã nộp bài',
                    count: summaryStats.onTime + summaryStats.late,
                  },
                  { id: 'overdue', label: 'Quá hạn', count: summaryStats.missing },
                ].map((tab) => {
                  const active = statusFilter === tab.id
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setStatusFilter(tab.id as any)}
                      className={`shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                        active
                          ? 'bg-[#003A70] text-white shadow-xs'
                          : 'text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200/60'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                          active
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {tab.count}
                      </span>
                    </button>
                  )
                })}
              </div>

              {loading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-44 rounded-2xl bg-white border border-slate-200 animate-pulse"
                    />
                  ))}
                </div>
              ) : filteredTasks.length === 0 ? (
                <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white py-14 px-4 text-center space-y-2">
                  <ClipboardCheck className="w-9 h-9 text-[#0054A6]/50 mx-auto" />
                  <p className="text-slate-800 font-bold text-sm">
                    Không có nhiệm vụ nào trong mục đang lọc
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredTasks.map((task) => {
                    const sub = submissionsMap[task.id]
                    const isOverdue =
                      nowTimestamp > 0 && new Date(task.deadline).getTime() < nowTimestamp
                    const countdownText = !sub ? getCountdownText(task.deadline) : null
                    const isUrgentDeadline =
                      !sub &&
                      !isOverdue &&
                      nowTimestamp > 0 &&
                      new Date(task.deadline).getTime() - nowTimestamp < 24 * 60 * 60 * 1000

                    let topStripColor = 'from-[#003A70] to-[#0284C7]'
                    let cardBorder = 'border-slate-200/90 bg-white'
                    let statusBadge = (
                      <Badge className="bg-[#003A70]/10 text-[#003A70] border border-[#003A70]/20 hover:bg-[#003A70]/15 gap-1 font-bold text-[11px]">
                        <Clock className="w-3 h-3" /> Đang mở nộp bài
                      </Badge>
                    )

                    if (sub?.status === 'on_time') {
                      topStripColor = 'from-emerald-600 to-teal-500'
                      cardBorder = 'border-emerald-200 bg-emerald-50/20'
                      statusBadge = (
                        <Badge className="bg-emerald-600 text-white hover:bg-emerald-600 gap-1 font-bold text-[11px]">
                          <CheckCircle2 className="w-3 h-3" /> Hoàn thành đúng hạn
                          {activeWorkspace === 'activity' ? ` (+${sub.awarded_points}đ)` : ''}
                        </Badge>
                      )
                    } else if (sub?.status === 'late') {
                      topStripColor = 'from-amber-500 to-orange-400'
                      cardBorder = 'border-amber-300 bg-amber-50/30'
                      statusBadge = (
                        <Badge className="bg-amber-500 text-white hover:bg-amber-500 gap-1 font-bold text-[11px]">
                          <AlertTriangle className="w-3 h-3" /> Nộp muộn
                          {activeWorkspace === 'activity' ? ` (+${sub.awarded_points}đ)` : ''}
                        </Badge>
                      )
                    } else if (isOverdue) {
                      topStripColor = 'from-[#C8102E] to-red-500'
                      cardBorder = 'border-red-300 bg-red-50/40'
                      statusBadge = (
                        <Badge className="bg-[#C8102E] text-white hover:bg-[#C8102E] gap-1 font-bold text-[11px]">
                          <XCircle className="w-3 h-3" /> Quá hạn chưa nộp
                          {activeWorkspace === 'activity' ? ` (-${task.missing_penalty}đ)` : ''}
                        </Badge>
                      )
                    }

                    return (
                      <article
                        key={task.id}
                        className={`rounded-2xl border shadow-xs hover:shadow-md transition-all overflow-hidden ${cardBorder}`}
                      >
                        <div className={`h-1 w-full bg-gradient-to-r ${topStripColor}`} />

                        <div className="p-4 sm:p-6 space-y-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {statusBadge}
                              {task.priority === 'urgent' && (
                                <Badge className="bg-red-100 text-red-700 border border-red-200 text-[11px] font-bold">
                                  Khẩn cấp
                                </Badge>
                              )}
                              {task.department_filter && (
                                <Badge variant="outline" className="text-[11px] font-semibold">
                                  {task.department_filter}
                                </Badge>
                              )}
                              {countdownText && (
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                    isUrgentDeadline
                                      ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                      : 'bg-sky-50 text-[#0054A6] border border-sky-200'
                                  }`}
                                >
                                  <Hourglass className="w-3 h-3" />
                                  {countdownText}
                                </span>
                              )}
                            </div>

                            <span className="text-xs font-semibold text-slate-500">
                              Hạn chót:{' '}
                              <span
                                className={
                                  isOverdue && !sub
                                    ? 'text-[#C8102E] font-extrabold'
                                    : 'text-slate-800 font-bold'
                                }
                              >
                                {new Date(task.deadline).toLocaleString('vi-VN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  day: '2-digit',
                                  month: '2-digit',
                                  year: 'numeric',
                                })}
                              </span>
                            </span>
                          </div>

                          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                            {task.title}
                          </h2>

                          <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                            {task.description}
                          </p>

                          {/* Biểu mẫu / Tài liệu hướng dẫn đính kèm từ người giao việc */}
                          {task.attachment_url && (
                            <div>
                              <a
                                href={task.attachment_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0054A6] bg-sky-50 hover:bg-sky-100 border border-sky-200 px-3 py-1.5 rounded-xl transition-colors"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                <span>Xem biểu mẫu / Tài liệu hướng dẫn đính kèm</span>
                              </a>
                            </div>
                          )}

                          {/* Thang điểm quy định (hiển thị ở luồng Thi đua Đoàn) */}
                          {activeWorkspace === 'activity' && (
                            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs p-3 rounded-xl bg-slate-100/80 border border-slate-200/70">
                              <span className="inline-flex items-center gap-1 font-extrabold text-emerald-700">
                                <Award className="w-3.5 h-3.5" /> Đúng hạn: +
                                {task.max_points}đ
                              </span>
                              <span className="text-slate-300">•</span>
                              <span className="font-semibold text-amber-700">
                                Nộp muộn: -{task.late_penalty}đ (còn{' '}
                                {Math.max(0, task.max_points - task.late_penalty)}đ)
                              </span>
                              <span className="text-slate-300">•</span>
                              <span className="font-semibold text-[#C8102E]">
                                Không nộp: -{task.missing_penalty}đ
                              </span>
                            </div>
                          )}

                          {/* Phiếu xác nhận báo cáo đã nộp */}
                          {sub && (
                            <div className="p-3.5 rounded-xl bg-white border border-emerald-200/90 text-xs space-y-1.5 shadow-2xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 font-extrabold text-[#003A70]">
                                  <FileCheck2 className="w-4 h-4 text-emerald-600" />
                                  Báo cáo đã tiếp nhận lúc{' '}
                                  {new Date(sub.submitted_at).toLocaleString('vi-VN')}
                                </span>
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-300 text-emerald-800 font-black text-[10px]">
                                  <Stamp className="w-3 h-3" /> ĐÃ NỘP
                                </span>
                              </div>
                              {sub.note && (
                                <p className="text-slate-700 leading-relaxed">{sub.note}</p>
                              )}
                              {sub.proof_url && (
                                <a
                                  href={sub.proof_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[#0054A6] hover:underline font-bold pt-0.5"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" /> Mở liên kết minh chứng đính kèm
                                </a>
                              )}
                            </div>
                          )}

                          {/* Biểu mẫu nộp minh chứng / hồ sơ chuyên môn */}
                          {activeTaskId === task.id && (
                            <form
                              onSubmit={(e) => handleSubmitTask(e, task.id)}
                              className="p-4 rounded-xl bg-sky-50/70 border border-[#0054A6]/30 space-y-3"
                            >
                              <div className="space-y-1.5">
                                <Label className="text-xs font-bold text-[#003A70]">
                                  {activeWorkspace === 'academic'
                                    ? 'Ghi chú nội dung hồ sơ / giáo án đã hoàn thành *'
                                    : 'Nội dung báo cáo kết quả thực hiện của Chi đoàn *'}
                                </Label>
                                <Textarea
                                  rows={3}
                                  className="bg-white"
                                  placeholder={
                                    activeWorkspace === 'academic'
                                      ? 'VD: Đã hoàn thiện kế hoạch bài dạy và ma trận đề kiểm tra giữa kỳ...'
                                      : 'VD: Chi đoàn 11A1 đã hoàn thành nộp danh sách đoàn viên ưu tú và ảnh hoạt động...'
                                  }
                                  value={note}
                                  onChange={(e) => setNote(e.target.value)}
                                  required
                                />
                              </div>

                              <div className="space-y-1.5">
                                <Label className="text-xs font-bold text-[#003A70]">
                                  Link đính kèm (Google Drive / Tài liệu / Ảnh - tùy chọn)
                                </Label>
                                <Input
                                  type="url"
                                  className="bg-white"
                                  placeholder="https://drive.google.com/..."
                                  value={proofUrl}
                                  onChange={(e) => setProofUrl(e.target.value)}
                                />
                              </div>

                              <div className="flex items-center justify-end gap-2 pt-1">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => setActiveTaskId(null)}
                                >
                                  Hủy
                                </Button>
                                <Button
                                  type="submit"
                                  size="sm"
                                  disabled={submitting}
                                  className="bg-[#003A70] hover:bg-[#002855] text-white font-bold gap-1.5 rounded-xl"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                  {submitting ? 'Đang gửi...' : 'Gửi báo cáo xác nhận'}
                                </Button>
                              </div>
                            </form>
                          )}
                        </div>

                        {canSubmitInCurrentWorkspace && activeTaskId !== task.id && (
                          <div className="px-4 sm:px-6 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-500">
                              {sub
                                ? 'Có thể cập nhật lại nội dung trước khi khóa sổ'
                                : isOverdue
                                  ? 'Đã quá hạn chuẩn — vẫn có thể nộp bù'
                                  : 'Nộp đúng hạn để ghi nhận hoàn thành'}
                            </span>
                            <Button
                              size="sm"
                              onClick={() => handleOpenSubmit(task)}
                              className={
                                isOverdue && !sub
                                  ? 'bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl'
                                  : 'bg-[#003A70] hover:bg-[#0054A6] text-white font-bold rounded-xl'
                              }
                            >
                              {sub
                                ? 'Cập nhật báo cáo'
                                : isOverdue
                                  ? 'Nộp bù báo cáo'
                                  : activeWorkspace === 'academic'
                                    ? 'Nộp hồ sơ / Xác nhận'
                                    : 'Nộp báo cáo minh chứng'}
                            </Button>
                          </div>
                        )}
                      </article>
                    )
                  })}
                </div>
              )}
            </div>

            {/* CỘT PHẢI (4 CỘT): XẾP HẠNG CHI ĐOÀN (LUỒNG ĐOÀN) HOẶC THỐNG KÊ CHUYÊN MÔN (LUỒNG GV) */}
            <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-16">
              {activeWorkspace === 'activity' ? (
                <div className="rounded-2xl bg-white border border-amber-200/80 shadow-sm overflow-hidden">
                  <div className="bg-gradient-to-r from-[#002855] to-[#004488] px-4 py-3.5 text-white space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-amber-400/20 border border-amber-300/40 flex items-center justify-center">
                          <Trophy className="w-4 h-4 text-amber-300" />
                        </div>
                        <div>
                          <h3 className="text-sm font-extrabold tracking-tight">
                            Xếp hạng Thi đua Chi đoàn
                          </h3>
                          <p className="text-[10px] text-sky-200">
                            Đối soát điểm nhiệm vụ toàn trường
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-1 bg-white/10 p-1 rounded-xl">
                      {[
                        { id: 'all', label: 'Toàn trường' },
                        { id: '12', label: 'Khối 12' },
                        { id: '11', label: 'Khối 11' },
                        { id: '10', label: 'Khối 10' },
                      ].map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setGradeFilter(g.id as any)}
                          className={`py-1 rounded-lg text-[10px] font-bold transition-colors ${
                            gradeFilter === g.id
                              ? 'bg-amber-400 text-slate-950 shadow-2xs'
                              : 'text-sky-100 hover:bg-white/10'
                          }`}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 max-h-[460px] overflow-y-auto space-y-2">
                    {filteredLeaderboard.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-6">
                        Chưa có dữ liệu xếp hạng cho khối lớp này.
                      </p>
                    ) : (
                      filteredLeaderboard.map((cls, idx) => {
                        const isCurrentUser = cls.id === userId
                        return (
                          <div
                            key={cls.id}
                            className={`flex items-center justify-between px-3 py-2.5 rounded-xl border transition-colors ${
                              isCurrentUser
                                ? 'bg-sky-50 border-[#0054A6] shadow-2xs'
                                : idx === 0
                                  ? 'bg-amber-50/70 border-amber-300/80'
                                  : 'bg-slate-50/80 border-slate-200/70'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${
                                  idx === 0
                                    ? 'bg-amber-400 text-slate-950'
                                    : idx === 1
                                      ? 'bg-slate-300 text-slate-900'
                                      : idx === 2
                                        ? 'bg-amber-700 text-white'
                                        : 'bg-white border border-slate-200 text-slate-700'
                                }`}
                              >
                                {idx === 0 ? (
                                  <Crown className="w-3.5 h-3.5" />
                                ) : idx === 1 || idx === 2 ? (
                                  <Medal className="w-3.5 h-3.5" />
                                ) : (
                                  idx + 1
                                )}
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs font-extrabold uppercase text-slate-900 truncate">
                                  Chi đoàn {cls.username}
                                  {isCurrentUser && (
                                    <span className="ml-1.5 text-[10px] font-bold text-[#0054A6] normal-case">
                                      (Lớp bạn)
                                    </span>
                                  )}
                                </p>
                                <p className="text-[10px] text-slate-500">
                                  Đúng hạn: {cls.onTimeCount}/{activityCount} nhiệm vụ
                                </p>
                              </div>
                            </div>

                            <span
                              className={`text-xs font-black shrink-0 ${
                                cls.score < 0 ? 'text-[#C8102E]' : 'text-emerald-700'
                              }`}
                            >
                              {cls.score > 0 ? `+${cls.score}` : cls.score} đ
                            </span>
                          </div>
                        )
                      })
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden">
                  <div className="bg-gradient-to-r from-[#002855] to-[#004488] px-4 py-3.5 text-white">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-amber-400/20 border border-amber-300/40 flex items-center justify-center">
                        <BookOpen className="w-4 h-4 text-amber-300" />
                      </div>
                      <div>
                        <h3 className="text-sm font-extrabold tracking-tight">
                          Không gian Chuyên môn GV
                        </h3>
                        <p className="text-[10px] text-sky-200">
                          Lưu hành nội bộ Hội đồng Sư phạm
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 space-y-3 text-xs text-slate-600 leading-relaxed">
                    <p>
                      Khu vực này chỉ hiển thị đối với <strong>Ban Giám hiệu</strong> và{' '}
                      <strong>Giáo viên</strong> nhà trường.
                    </p>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                      <p className="font-bold text-slate-800">Lưu ý nộp hồ sơ:</p>
                      <ul className="list-disc pl-4 space-y-1 text-[11px]">
                        <li>Đính kèm link Google Drive đã mở quyền xem cho Tổ trưởng/BGH.</li>
                        <li>Hệ thống tự động ghi nhận dấu thời gian nộp bài chính xác.</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}