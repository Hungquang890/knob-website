'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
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
  ClipboardCheck,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Send,
  ExternalLink,
  Award,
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

export default function TasksPage() {
  const supabase = createClient()
  const [tasks, setTasks] = useState<TaskItem[]>([])
  const [submissionsMap, setSubmissionsMap] = useState<Record<string, SubmissionItem>>({})
  const [userId, setUserId] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [nowTimestamp, setNowTimestamp] = useState<number>(0)

  // Form nộp minh chứng cho từng task
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [proofUrl, setProofUrl] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    setNowTimestamp(Date.now())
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
      .select('role')
      .eq('id', user.id)
      .single()

    setUserRole(profile?.role || 'class_account')

    const { data: tasksData } = await supabase
      .from('tasks')
      .select('*')
      .order('deadline', { ascending: false })

    if (tasksData) {
      setTasks(tasksData as TaskItem[])
    }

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

  // Tính tổng điểm thi đua hiện tại của Chi đoàn
  const summaryStats = tasks.reduce(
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

  const isManager = userRole === 'admin' || userRole === 'youth_secretary'

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Nhiệm vụ Thi đua & Báo cáo Minh chứng
        </h1>
        <p className="text-sm text-slate-500">
          Theo dõi hạn chót nhiệm vụ Đoàn trường giao, nộp báo cáo minh chứng và đối soát điểm thi đua tự động
        </p>
      </div>

      {!userId ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center space-y-2">
            <ClipboardCheck className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-slate-700 font-medium">
              Vui lòng đăng nhập tài khoản Chi đoàn hoặc cá nhân để xem nhiệm vụ
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Thẻ thống kê điểm thi đua cá nhân / Chi đoàn */}
          {!isManager && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Card className="bg-blue-50/70 border-blue-200">
                <CardContent className="p-4">
                  <p className="text-xs text-blue-700 font-medium">Tổng điểm nhiệm vụ</p>
                  <p
                    className={`text-2xl font-extrabold mt-1 ${
                      summaryStats.totalScore < 0 ? 'text-red-600' : 'text-blue-900'
                    }`}
                  >
                    {summaryStats.totalScore > 0
                      ? `+${summaryStats.totalScore}`
                      : summaryStats.totalScore}{' '}
                    đ
                  </p>
                </CardContent>
              </Card>

              <Card className="bg-emerald-50/70 border-emerald-200">
                <CardContent className="p-4">
                  <p className="text-xs text-emerald-700 font-medium">Hoàn thành đúng hạn</p>
                  <p className="text-2xl font-extrabold text-emerald-900 mt-1">
                    {summaryStats.onTime}
                  </p>
                </CardContent>
              </Card>

              <Card className="bg-amber-50/70 border-amber-200">
                <CardContent className="p-4">
                  <p className="text-xs text-amber-700 font-medium">Nộp muộn (bị trừ điểm)</p>
                  <p className="text-2xl font-extrabold text-amber-900 mt-1">
                    {summaryStats.late}
                  </p>
                </CardContent>
              </Card>

              <Card className="bg-red-50/70 border-red-200">
                <CardContent className="p-4">
                  <p className="text-xs text-red-700 font-medium">Quá hạn chưa nộp</p>
                  <p className="text-2xl font-extrabold text-red-700 mt-1">
                    {summaryStats.missing}
                  </p>
                </CardContent>
              </Card>
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-40 rounded-xl bg-white border border-slate-200 animate-pulse"
                />
              ))}
            </div>
          ) : tasks.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 text-center space-y-2">
                <ClipboardCheck className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-slate-600 font-medium">Hiện chưa có nhiệm vụ nào được giao</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {tasks.map((task) => {
                const sub = submissionsMap[task.id]
                const isOverdue =
                  nowTimestamp > 0 && new Date(task.deadline).getTime() < nowTimestamp

                let statusBadge = (
                  <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100 gap-1">
                    <Clock className="w-3.5 h-3.5" /> Đang mở nộp bài
                  </Badge>
                )
                let cardStyle = 'bg-white border-slate-200'

                if (sub?.status === 'on_time') {
                  statusBadge = (
                    <Badge className="bg-emerald-600 text-white hover:bg-emerald-600 gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Đã nộp đúng hạn (+{sub.awarded_points}đ)
                    </Badge>
                  )
                  cardStyle = 'bg-emerald-50/30 border-emerald-200'
                } else if (sub?.status === 'late') {
                  statusBadge = (
                    <Badge className="bg-amber-500 text-white hover:bg-amber-500 gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" /> Nộp muộn (+{sub.awarded_points}đ)
                    </Badge>
                  )
                  cardStyle = 'bg-amber-50/40 border-amber-300'
                } else if (isOverdue) {
                  statusBadge = (
                    <Badge className="bg-red-600 text-white hover:bg-red-600 gap-1">
                      <XCircle className="w-3.5 h-3.5" /> Quá hạn chưa nộp (-{task.missing_penalty}đ)
                    </Badge>
                  )
                  cardStyle = 'bg-red-50/60 border-red-300'
                }

                return (
                  <Card key={task.id} className={cardStyle}>
                    <CardHeader className="pb-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {statusBadge}
                        <CardDescription className="text-xs font-medium text-slate-600">
                          Hạn chót:{' '}
                          <span className={isOverdue && !sub ? 'text-red-600 font-bold' : ''}>
                            {new Date(task.deadline).toLocaleString('vi-VN', {
                              hour: '2-digit',
                              minute: '2-digit',
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                            })}
                          </span>
                        </CardDescription>
                      </div>

                      <CardTitle className="text-lg font-bold text-slate-900">
                        {task.title}
                      </CardTitle>
                    </CardHeader>

                    <CardContent className="space-y-3">
                      <p className="text-sm text-slate-700 whitespace-pre-line">
                        {task.description}
                      </p>

                      {/* Quy định điểm thưởng / trừ điểm */}
                      <div className="flex flex-wrap gap-3 text-xs p-2.5 rounded-lg bg-slate-100/80 text-slate-700">
                        <span className="flex items-center gap-1 font-semibold text-emerald-700">
                          <Award className="w-3.5 h-3.5" /> Đúng hạn: +{task.max_points}đ
                        </span>
                        <span className="text-amber-700 font-medium">
                          Nộp muộn: -{task.late_penalty}đ (còn{' '}
                          {Math.max(0, task.max_points - task.late_penalty)}đ)
                        </span>
                        <span className="text-red-600 font-medium">
                          Không nộp: -{task.missing_penalty}đ
                        </span>
                      </div>

                      {/* Thông tin đã nộp nếu có */}
                      {sub && (
                        <div className="p-3 rounded-lg bg-white border border-slate-200 text-xs space-y-1">
                          <p className="font-semibold text-slate-800">
                            Báo cáo đã gửi lúc{' '}
                            {new Date(sub.submitted_at).toLocaleString('vi-VN')}:
                          </p>
                          {sub.note && <p className="text-slate-600">{sub.note}</p>}
                          {sub.proof_url && (
                            <a
                              href={sub.proof_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"
                            >
                              <ExternalLink className="w-3.5 h-3.5" /> Xem minh chứng đính kèm
                            </a>
                          )}
                        </div>
                      )}

                      {/* Form nộp minh chứng */}
                      {activeTaskId === task.id && (
                        <form
                          onSubmit={(e) => handleSubmitTask(e, task.id)}
                          className="p-3.5 rounded-lg bg-slate-50 border border-blue-200 space-y-3"
                        >
                          <div className="space-y-1.5">
                            <Label className="text-xs">Nội dung báo cáo kết quả thực hiện</Label>
                            <Textarea
                              rows={3}
                              placeholder="VD: Chi đoàn 11A1 đã hoàn thành nộp danh sách đoàn viên ưu tú..."
                              value={note}
                              onChange={(e) => setNote(e.target.value)}
                              required
                            />
                          </div>

                          <div className="space-y-1.5">
                            <Label className="text-xs">
                              Link minh chứng (Google Drive / Ảnh / Biểu mẫu - tùy chọn)
                            </Label>
                            <Input
                              type="url"
                              placeholder="https://drive.google.com/..."
                              value={proofUrl}
                              onChange={(e) => setProofUrl(e.target.value)}
                            />
                          </div>

                          <div className="flex items-center justify-end gap-2">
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
                              className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5"
                            >
                              <Send className="w-3.5 h-3.5" />
                              {submitting ? 'Đang nộp...' : 'Gửi báo cáo'}
                            </Button>
                          </div>
                        </form>
                      )}
                    </CardContent>

                    {!isManager && activeTaskId !== task.id && (
                      <CardFooter className="pt-3 border-t bg-slate-50/50 flex justify-end">
                        <Button
                          size="sm"
                          onClick={() => handleOpenSubmit(task)}
                          className={
                            isOverdue && !sub
                              ? 'bg-amber-600 hover:bg-amber-700 text-white'
                              : 'bg-blue-600 hover:bg-blue-700 text-white'
                          }
                        >
                          {sub
                            ? 'Cập nhật báo cáo'
                            : isOverdue
                              ? 'Nộp bù (Tính nộp muộn)'
                              : 'Nộp báo cáo minh chứng'}
                        </Button>
                      </CardFooter>
                    )}
                  </Card>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}