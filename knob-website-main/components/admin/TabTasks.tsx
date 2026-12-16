'use client'

import { useState } from 'react'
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
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Trash2,
  X,
  Eye,
  ClipboardCheck,
  Award,
  ExternalLink,
} from 'lucide-react'
import {
  TaskItem,
  TaskSubmission,
  UserProfile,
  AdminPermissions,
} from '@/types/admin'

interface TabTasksProps {
  tasks: TaskItem[]
  allSubmissions: TaskSubmission[]
  classAccounts: UserProfile[]
  permissions: AdminPermissions
  nowTimestamp: number
  onRefresh: () => void
  onMessage: (msg: { type: 'success' | 'error'; text: string } | null) => void
}

export function TabTasks({
  tasks,
  allSubmissions,
  classAccounts,
  permissions,
  nowTimestamp,
  onRefresh,
  onMessage,
}: TabTasksProps) {
  const supabase = createClient()

  const [taskTitle, setTaskTitle] = useState('')
  const [taskDesc, setTaskDesc] = useState('')
  const [taskDeadline, setTaskDeadline] = useState('')
  const [taskMaxPoints, setTaskMaxPoints] = useState<number>(10)
  const [taskLatePenalty, setTaskLatePenalty] = useState<number>(3)
  const [taskMissingPenalty, setTaskMissingPenalty] = useState<number>(5)
  const [submittingTask, setSubmittingTask] = useState(false)
  const [inspectTask, setInspectTask] = useState<TaskItem | null>(null)

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!taskDeadline) return
    setSubmittingTask(true)
    onMessage(null)

    const { error } = await supabase.from('tasks').insert({
      title: taskTitle.trim(),
      description: taskDesc.trim(),
      deadline: new Date(taskDeadline).toISOString(),
      max_points: Number(taskMaxPoints),
      late_penalty: Number(taskLatePenalty),
      missing_penalty: Number(taskMissingPenalty),
      target_type: 'class',
    })

    if (error) {
      onMessage({ type: 'error', text: `Lỗi tạo nhiệm vụ: ${error.message}` })
    } else {
      onMessage({
        type: 'success',
        text: 'Đã giao nhiệm vụ mới cho các Chi đoàn thành công!',
      })
      setTaskTitle('')
      setTaskDesc('')
      setTaskDeadline('')
      onRefresh()
    }
    setSubmittingTask(false)
  }

  const handleDeleteTask = async (id: string) => {
    if (!confirm('Xóa nhiệm vụ này và toàn bộ bài nộp liên quan?')) return
    const { error } = await supabase.from('tasks').delete().eq('id', id)
    if (error) {
      onMessage({ type: 'error', text: `Lỗi xóa nhiệm vụ: ${error.message}` })
    } else {
      onRefresh()
      onMessage({ type: 'success', text: 'Đã xóa nhiệm vụ.' })
    }
  }

  const classScoreboard = classAccounts.map((cls) => {
    let score = 0
    let onTimeCount = 0
    let lateCount = 0
    let missingCount = 0

    tasks.forEach((task) => {
      const sub = allSubmissions.find(
        (s) => s.task_id === task.id && s.user_id === cls.id
      )
      const isOverdue =
        nowTimestamp > 0 && new Date(task.deadline).getTime() < nowTimestamp

      if (sub) {
        score += Number(sub.awarded_points || 0)
        if (sub.status === 'on_time') onTimeCount += 1
        else lateCount += 1
      } else if (isOverdue) {
        score -= Number(task.missing_penalty || 0)
        missingCount += 1
      }
    })

    return {
      ...cls,
      score,
      onTimeCount,
      lateCount,
      missingCount,
    }
  })

  return (
    <div className="space-y-6 mt-4">
      {permissions.canCreateTasks && (
        <Card className="border-slate-200/90 shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-[#003A70]" />
              Giao nhiệm vụ thi đua mới (Tự động chấm điểm & trừ điểm quá hạn)
            </CardTitle>
            <CardDescription>
              Hệ thống tự động chấm điểm tối đa khi nộp đúng hạn, trừ điểm nếu nộp muộn và trừ điểm phạt nếu quá hạn chưa nộp
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateTask} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="taskTitle">Tên nhiệm vụ</Label>
                  <Input
                    id="taskTitle"
                    placeholder="VD: Nộp danh sách cảm tình Đoàn đợt 26/3"
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="taskDeadline">Hạn chót nộp bài (Deadline)</Label>
                  <Input
                    id="taskDeadline"
                    type="datetime-local"
                    value={taskDeadline}
                    onChange={(e) => setTaskDeadline(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-3.5 rounded-xl bg-sky-50/60 border border-sky-200/70">
                <div className="space-y-1.5">
                  <Label className="text-xs text-emerald-700 font-semibold">
                    Điểm đúng hạn (+điểm)
                  </Label>
                  <Input
                    type="number"
                    step="0.5"
                    min="0"
                    value={taskMaxPoints}
                    onChange={(e) => setTaskMaxPoints(Number(e.target.value))}
                    className="bg-white"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-amber-700 font-semibold">
                    Mức trừ nộp muộn (-điểm)
                  </Label>
                  <Input
                    type="number"
                    step="0.5"
                    min="0"
                    value={taskLatePenalty}
                    onChange={(e) => setTaskLatePenalty(Number(e.target.value))}
                    className="bg-white"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-[#C8102E] font-semibold">
                    Mức phạt không nộp (-điểm)
                  </Label>
                  <Input
                    type="number"
                    step="0.5"
                    min="0"
                    value={taskMissingPenalty}
                    onChange={(e) => setTaskMissingPenalty(Number(e.target.value))}
                    className="bg-white"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="taskDesc">
                  Yêu cầu cụ thể & Hướng dẫn nộp minh chứng
                </Label>
                <Textarea
                  id="taskDesc"
                  rows={3}
                  placeholder="Ghi rõ nội dung cần báo cáo, định dạng link Google Drive / hình ảnh minh chứng..."
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  required
                />
              </div>

              <Button
                type="submit"
                disabled={submittingTask}
                className="bg-[#003A70] hover:bg-[#002855] text-white font-semibold rounded-xl"
              >
                {submittingTask ? 'Đang giao...' : 'Giao nhiệm vụ cho các Chi đoàn'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="border-slate-200/90 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">
            Danh sách nhiệm vụ đã giao ({tasks.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {tasks.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-6">
              Chưa có nhiệm vụ nào.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nhiệm vụ</TableHead>
                  <TableHead>Hạn chót</TableHead>
                  <TableHead>Cơ chế điểm</TableHead>
                  <TableHead>Tiến độ nộp</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.map((task) => {
                  const taskSubs = allSubmissions.filter(
                    (s) => s.task_id === task.id
                  )
                  const isOverdue =
                    nowTimestamp > 0 &&
                    new Date(task.deadline).getTime() < nowTimestamp

                  return (
                    <TableRow key={task.id}>
                      <TableCell className="font-medium max-w-xs">
                        {task.title}
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap">
                        <span
                          className={
                            isOverdue ? 'text-[#C8102E] font-semibold' : ''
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
                      </TableCell>
                      <TableCell className="text-xs space-x-1 whitespace-nowrap">
                        <Badge className="bg-emerald-100 text-emerald-800">
                          +{task.max_points}đ
                        </Badge>
                        <Badge className="bg-amber-100 text-amber-800">
                          -{task.late_penalty}đ
                        </Badge>
                        <Badge className="bg-red-100 text-red-800">
                          -{task.missing_penalty}đ
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setInspectTask(task)}
                          className="h-7 px-2 text-xs gap-1 text-[#003A70] border-sky-200"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          {taskSubs.length} / {classAccounts.length || 45} lớp
                        </Button>
                      </TableCell>
                      <TableCell className="text-right">
                        {permissions.canDeleteContent ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteTask(task.id)}
                            className="text-[#C8102E] hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        ) : (
                          <span className="text-xs text-slate-400">Đối soát</span>
                        )}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="border-slate-200/90 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-600" />
            Bảng tổng hợp điểm thi đua tự động ({classAccounts.length || 45} Chi đoàn)
          </CardTitle>
          <CardDescription>
            Tự động tổng hợp điểm đúng hạn, trừ điểm nộp muộn và trừ điểm quá hạn chưa nộp trên toàn bộ nhiệm vụ
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Chi đoàn</TableHead>
                <TableHead className="text-center">Đúng hạn</TableHead>
                <TableHead className="text-center">Nộp muộn</TableHead>
                <TableHead className="text-center">Quá hạn chưa nộp</TableHead>
                <TableHead className="text-right">Tổng điểm nhiệm vụ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {classScoreboard.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-bold uppercase text-[#003A70]">
                    {row.username}
                  </TableCell>
                  <TableCell className="text-center text-emerald-700 font-semibold">
                    {row.onTimeCount}
                  </TableCell>
                  <TableCell className="text-center text-amber-600 font-semibold">
                    {row.lateCount}
                  </TableCell>
                  <TableCell className="text-center text-[#C8102E] font-semibold">
                    {row.missingCount}
                  </TableCell>
                  <TableCell className="text-right font-extrabold whitespace-nowrap">
                    <span
                      className={
                        row.score < 0 ? 'text-[#C8102E]' : 'text-slate-900'
                      }
                    >
                      {row.score > 0 ? `+${row.score}` : row.score} đ
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* MODAL CHI TIẾT MINH CHỨNG & TRỪ ĐIỂM TỪNG CHI ĐOÀN CHO NHIỆM VỤ */}
      {inspectTask && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-xl border">
            <div className="p-4 border-b flex items-start justify-between gap-4">
              <div>
                <h3 className="font-bold text-slate-900">
                  Chi tiết nộp bài & điểm thi đua nhiệm vụ
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{inspectTask.title}</p>
              </div>
              <button
                onClick={() => setInspectTask(null)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Chi đoàn</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Báo cáo & Minh chứng</TableHead>
                    <TableHead className="text-right">Điểm</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {classAccounts.map((cls) => {
                    const sub = allSubmissions.find(
                      (s) => s.task_id === inspectTask.id && s.user_id === cls.id
                    )
                    const isOverdue =
                      nowTimestamp > 0 &&
                      new Date(inspectTask.deadline).getTime() < nowTimestamp

                    return (
                      <TableRow key={cls.id}>
                        <TableCell className="font-bold uppercase text-[#003A70]">
                          {cls.username}
                        </TableCell>
                        <TableCell className="text-xs">
                          {sub?.status === 'on_time' ? (
                            <Badge className="bg-emerald-100 text-emerald-800">
                              Đúng hạn
                            </Badge>
                          ) : sub?.status === 'late' ? (
                            <Badge className="bg-amber-100 text-amber-800">
                              Nộp muộn
                            </Badge>
                          ) : isOverdue ? (
                            <Badge className="bg-red-100 text-red-700">
                              Quá hạn chưa nộp
                            </Badge>
                          ) : (
                            <Badge variant="outline">Chưa nộp</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs max-w-xs space-y-1">
                          {sub ? (
                            <>
                              <p className="text-slate-700">{sub.note}</p>
                              {sub.proof_url && (
                                <a
                                  href={sub.proof_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-[#003A70] hover:underline font-medium"
                                >
                                  <ExternalLink className="w-3 h-3" /> Link minh chứng
                                </a>
                              )}
                            </>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-bold text-xs">
                          {sub ? (
                            <span className="text-emerald-700">
                              +{sub.awarded_points}đ
                            </span>
                          ) : isOverdue ? (
                            <span className="text-[#C8102E]">
                              -{inspectTask.missing_penalty}đ
                            </span>
                          ) : (
                            <span className="text-slate-400">0đ</span>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>

            <div className="p-3 border-t bg-slate-50 flex justify-end">
              <Button size="sm" onClick={() => setInspectTask(null)}>
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}