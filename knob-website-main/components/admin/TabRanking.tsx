'use client'

import { useState, useMemo } from 'react'
import * as XLSX from 'xlsx'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Trophy,
  FileSpreadsheet,
  Search,
  Medal,
  Filter,
  TrendingUp,
  AlertTriangle,
} from 'lucide-react'
import {
  TaskItem,
  TaskSubmission,
  ConductLog,
  UserProfile,
} from '@/types/admin'

type TimePreset = 'all' | 'this_week' | 'this_month' | 'custom'
type GradeFilter = 'all' | '10' | '11' | '12'

interface TabRankingProps {
  classAccounts: UserProfile[]
  tasks: TaskItem[]
  allSubmissions: TaskSubmission[]
  conductLogs: ConductLog[]
  allProfiles: UserProfile[]
  nowTimestamp: number
  canExportExcel?: boolean
}

// Hàm lấy ngày thứ Hai đầu tuần hiện tại (YYYY-MM-DD)
function getStartOfWeekISO(): string {
  const now = new Date()
  const day = now.getDay()
  const diff = now.getDate() - day + (day === 0 ? -6 : 1)
  const monday = new Date(now.setDate(diff))
  return monday.toISOString().split('T')[0]
}

// Hàm lấy ngày đầu tháng hiện tại (YYYY-MM-DD)
function getStartOfMonthISO(): string {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), 1)
    .toISOString()
    .split('T')[0]
}

export function TabRanking({
  classAccounts,
  tasks,
  allSubmissions,
  conductLogs,
  allProfiles,
  nowTimestamp,
  canExportExcel = false,
}: TabRankingProps) {
  const [baseScore, setBaseScore] = useState<number>(100)
  const [timePreset, setTimePreset] = useState<TimePreset>('all')
  const [startDate, setStartDate] = useState<string>('')
  const [endDate, setEndDate] = useState<string>('')
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all')
  const [searchQuery, setSearchQuery] = useState<string>('')

  const handlePresetChange = (val: TimePreset) => {
    setTimePreset(val)
    const today = new Date().toISOString().split('T')[0]
    if (val === 'all') {
      setStartDate('')
      setEndDate('')
    } else if (val === 'this_week') {
      setStartDate(getStartOfWeekISO())
      setEndDate(today)
    } else if (val === 'this_month') {
      setStartDate(getStartOfMonthISO())
      setEndDate(today)
    }
  }

  // Lọc dữ liệu theo khoảng ngày đã chọn
  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      const d = t.deadline.split('T')[0]
      if (startDate && d < startDate) return false
      if (endDate && d > endDate) return false
      return true
    })
  }, [tasks, startDate, endDate])

  const filteredConductLogs = useMemo(() => {
    return conductLogs.filter((l) => {
      if (startDate && l.log_date < startDate) return false
      if (endDate && l.log_date > endDate) return false
      return true
    })
  }, [conductLogs, startDate, endDate])

  // Tính toán điểm tổng hợp & xếp hạng cho tất cả Chi đoàn
  const rankedClasses = useMemo(() => {
    const rawList = classAccounts.map((cls) => {
      // 1. Tính điểm Nhiệm vụ & Phong trào
      let taskPoints = 0
      let completedTasks = 0
      let overdueMissingTasks = 0

      filteredTasks.forEach((task) => {
        const isAssigned =
          task.target_type === 'class' ||
          (task.target_type === 'specific_users' &&
            task.target_user_ids?.includes(cls.id))

        if (!isAssigned) return

        const sub = allSubmissions.find(
          (s) => s.task_id === task.id && s.user_id === cls.id
        )

        if (sub) {
          taskPoints += Number(sub.awarded_points || 0)
          completedTasks += 1
        } else {
          // Chỉ trừ điểm không nộp nếu nhiệm vụ đã quá hạn
          const isOverdue =
            nowTimestamp > 0 && new Date(task.deadline).getTime() < nowTimestamp
          if (isOverdue) {
            taskPoints -= Math.abs(Number(task.missing_penalty || 0))
            overdueMissingTasks += 1
          }
        }
      })

      // 2. Tính điểm Nề nếp / Sao Đỏ
      const classConducts = filteredConductLogs.filter(
        (l) => l.class_id === cls.id
      )
      const conductPoints = classConducts.reduce(
        (sum, item) => sum + Number(item.points || 0),
        0
      )
      const plusCount = classConducts.filter((l) => l.log_type === 'plus').length
      const minusCount = classConducts.filter(
        (l) => l.log_type === 'minus'
      ).length

      // 3. Tổng điểm thi đua = Điểm gốc + Điểm Nhiệm vụ + Điểm Nề nếp
      const totalScore = Number(baseScore || 0) + taskPoints + conductPoints

      // Xếp loại thi đua tham khảo
      let classification = 'Khá'
      if (totalScore >= Number(baseScore || 0) + 10) classification = 'Xuất sắc'
      else if (totalScore >= Number(baseScore || 0)) classification = 'Tốt'
      else if (totalScore < Number(baseScore || 0) - 15) classification = 'Cần cố gắng'

      return {
        ...cls,
        taskPoints,
        completedTasks,
        overdueMissingTasks,
        conductPoints,
        plusCount,
        minusCount,
        totalScore,
        classification,
        rank: 0,
      }
    })

    // Sắp xếp giảm dần theo Tổng điểm -> ưu tiên điểm Nề nếp -> tên lớp
    rawList.sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore
      if (b.conductPoints !== a.conductPoints)
        return b.conductPoints - a.conductPoints
      return (a.username || '').localeCompare(b.username || '', undefined, {
        numeric: true,
      })
    })

    // Gán thứ hạng chuẩn (đồng hạng nếu bằng tổng điểm)
    let currentRank = 1
    rawList.forEach((item, idx) => {
      if (idx > 0 && item.totalScore < rawList[idx - 1].totalScore) {
        currentRank = idx + 1
      }
      item.rank = currentRank
    })

    return rawList
  }, [
    classAccounts,
    filteredTasks,
    allSubmissions,
    filteredConductLogs,
    baseScore,
    nowTimestamp,
  ])

  // Áp dụng bộ lọc Khối & Tìm kiếm tên lớp lên danh sách đã xếp hạng
  const displayedClasses = useMemo(() => {
    return rankedClasses.filter((cls) => {
      const uname = (cls.username || '').toLowerCase()
      const matchGrade =
        gradeFilter === 'all' ? true : uname.startsWith(gradeFilter)
      const matchSearch = searchQuery
        ? uname.includes(searchQuery.toLowerCase().trim()) ||
          (cls.full_name || '')
            .toLowerCase()
            .includes(searchQuery.toLowerCase().trim())
        : true
      return matchGrade && matchSearch
    })
  }, [rankedClasses, gradeFilter, searchQuery])

  // Thống kê nhanh đầu trang
  const top1Class = rankedClasses[0]
  const avgScore =
    rankedClasses.length > 0
      ? (
          rankedClasses.reduce((sum, c) => sum + c.totalScore, 0) /
          rankedClasses.length
        ).toFixed(1)
      : '0'
  const warningClassesCount = rankedClasses.filter(
    (c) => c.totalScore < Number(baseScore || 0) - 10
  ).length

  // Xuất báo cáo Excel (.xlsx) gồm 2 sheet
  const handleExportExcel = () => {
    const profileMap = new Map(allProfiles.map((p) => [p.id, p]))

    // Sheet 1: Bảng tổng sắp thi đua
    const rankingRows = displayedClasses.map((row) => ({
      'Hạng': row.rank,
      'Chi đoàn': row.username.toUpperCase(),
      'Tên lớp': row.full_name,
      'Điểm gốc': Number(baseScore || 0),
      'Điểm Nhiệm vụ': row.taskPoints,
      'Số NV hoàn thành': row.completedTasks,
      'Số NV quá hạn chưa nộp': row.overdueMissingTasks,
      'Điểm Nề nếp (Sao Đỏ)': row.conductPoints,
      'Lượt cộng nề nếp': row.plusCount,
      'Lượt trừ nề nếp': row.minusCount,
      'TỔNG ĐIỂM THI ĐUA': row.totalScore,
      'Xếp loại': row.classification,
    }))

    const wsRanking = XLSX.utils.json_to_sheet(rankingRows)
    wsRanking['!cols'] = [
      { wch: 8 },
      { wch: 12 },
      { wch: 24 },
      { wch: 12 },
      { wch: 16 },
      { wch: 18 },
      { wch: 22 },
      { wch: 22 },
      { wch: 18 },
      { wch: 18 },
      { wch: 20 },
      { wch: 15 },
    ]

    // Sheet 2: Nhật ký chi tiết Sao Đỏ trong kỳ lọc
    const conductRows = filteredConductLogs.map((log) => {
      const cls = profileMap.get(log.class_id)
      const recorder = log.recorded_by ? profileMap.get(log.recorded_by) : null
      return {
        'Ngày trực': new Date(log.log_date).toLocaleDateString('vi-VN'),
        'Buổi': log.session,
        'Chi đoàn': cls?.username.toUpperCase() || '—',
        'Phân loại': log.log_type === 'plus' ? 'Cộng điểm' : 'Vi phạm (Trừ)',
        'Tiêu chí': log.category,
        'Ghi chú chi tiết': log.description || '',
        'Số điểm': log.points,
        'Người ghi nhận': recorder?.username.toUpperCase() || 'Hệ thống',
      }
    })

    const wsConduct = XLSX.utils.json_to_sheet(
      conductRows.length > 0
        ? conductRows
        : [{ 'Thông báo': 'Không có dữ liệu Sao Đỏ trong khoảng thời gian này' }]
    )
    wsConduct['!cols'] = [
      { wch: 14 },
      { wch: 12 },
      { wch: 12 },
      { wch: 16 },
      { wch: 34 },
      { wch: 38 },
      { wch: 12 },
      { wch: 18 },
    ]

    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, wsRanking, 'Bang_Tong_Sap_Thi_Dua')
    XLSX.utils.book_append_sheet(wb, wsConduct, 'Chi_Tiet_Sao_Do')

    const dateTag =
      startDate || endDate
        ? `${startDate || 'dau'}_den_${endDate || 'nay'}`
        : new Date().toISOString().split('T')[0]

    XLSX.writeFile(wb, `Bao_Cao_Thi_Dua_THPT_Thai_Phien_${dateTag}.xlsx`)
  }

  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300 font-black text-xs">
          <Trophy className="w-3.5 h-3.5 text-amber-600 fill-amber-500" />
          Hạng 1
        </span>
      )
    }
    if (rank === 2) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-200/80 text-slate-800 border border-slate-300 font-extrabold text-xs">
          <Medal className="w-3.5 h-3.5 text-slate-600" />
          Hạng 2
        </span>
      )
    }
    if (rank === 3) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-100 text-orange-800 border border-orange-300 font-extrabold text-xs">
          <Medal className="w-3.5 h-3.5 text-orange-600" />
          Hạng 3
        </span>
      )
    }
    return (
      <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-100 text-slate-700 font-bold text-xs">
        {rank}
      </span>
    )
  }

  return (
    <div className="space-y-6 mt-4">
      {/* THẺ TỔNG QUAN NHANH */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-amber-200/90 bg-gradient-to-br from-amber-50/90 to-white shadow-xs">
          <CardContent className="p-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-100 border border-amber-200 flex items-center justify-center shrink-0">
              <Trophy className="w-6 h-6 text-amber-600" />
            </div>
            <div>
              <p className="text-xs font-semibold text-amber-800">
                Dẫn đầu toàn trường
              </p>
              <p className="text-xl font-black text-[#003A70] uppercase">
                {top1Class ? top1Class.username : '—'}{' '}
                {top1Class && (
                  <span className="text-sm font-extrabold text-emerald-700">
                    ({top1Class.totalScore}đ)
                  </span>
                )}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-sky-200/90 bg-gradient-to-br from-sky-50/80 to-white shadow-xs">
          <CardContent className="p-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-sky-100 border border-sky-200 flex items-center justify-center shrink-0">
              <TrendingUp className="w-6 h-6 text-[#003A70]" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-600">
                Điểm trung bình 45 Chi đoàn
              </p>
              <p className="text-xl font-black text-slate-900">{avgScore} điểm</p>
            </div>
          </CardContent>
        </Card>

        <Card className="border-red-200/90 bg-gradient-to-br from-red-50/80 to-white shadow-xs">
          <CardContent className="p-4 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-red-100 border border-red-200 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-6 h-6 text-[#C8102E]" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#C8102E]">
                Chi đoàn bị trừ sâu (&lt; {Number(baseScore || 0) - 10}đ)
              </p>
              <p className="text-xl font-black text-slate-900">
                {warningClassesCount} Chi đoàn
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* BỘ LỌC KỲ THI ĐUA & NÚT XUẤT EXCEL */}
      <Card className="border-slate-200/90 shadow-sm bg-white">
        <CardHeader className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <CardTitle className="text-lg flex items-center gap-2 text-slate-900">
              <Filter className="w-5 h-5 text-[#003A70]" />
              Bảng xếp hạng Thi đua tổng hợp Chi đoàn
            </CardTitle>
            <CardDescription>
              Công thức: Tổng điểm = Điểm gốc + Điểm Nhiệm vụ & Phong trào + Điểm Nề nếp Sao Đỏ
            </CardDescription>
          </div>

          {canExportExcel && (
            <Button
              type="button"
              onClick={handleExportExcel}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl gap-2 shadow-xs shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Xuất báo cáo Excel (.xlsx)
            </Button>
          )}
        </CardHeader>

        <CardContent className="pt-5 space-y-5">
          {/* Thanh điều khiển lọc */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/80">
            <div className="sm:col-span-3 space-y-1.5">
              <Label className="text-xs font-bold text-[#003A70]">
                Kỳ thống kê
              </Label>
              <Select
                value={timePreset}
                onValueChange={(val) => val && handlePresetChange(val as TimePreset)}
              >
                <SelectTrigger className="w-full bg-white font-semibold">
                  <SelectValue>
                    {timePreset === 'all'
                      ? 'Toàn bộ học kỳ'
                      : timePreset === 'this_week'
                        ? 'Tuần này'
                        : timePreset === 'this_month'
                          ? 'Tháng này'
                          : 'Tùy chọn ngày'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toàn bộ học kỳ</SelectItem>
                  <SelectItem value="this_week">Tuần này (Từ Thứ 2)</SelectItem>
                  <SelectItem value="this_month">Tháng này</SelectItem>
                  <SelectItem value="custom">Tùy chọn khoảng ngày</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Từ ngày</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setTimePreset('custom')
                  setStartDate(e.target.value)
                }}
                className="bg-white text-xs"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">Đến ngày</Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setTimePreset('custom')
                  setEndDate(e.target.value)
                }}
                className="bg-white text-xs"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">
                Điểm gốc chuẩn
              </Label>
              <Input
                type="number"
                value={baseScore}
                onChange={(e) => setBaseScore(Number(e.target.value))}
                className="bg-white font-bold text-center"
              />
            </div>

            <div className="sm:col-span-3 space-y-1.5">
              <Label className="text-xs font-semibold text-slate-700">
                Khối & Tìm Chi đoàn
              </Label>
              <div className="flex items-center gap-1.5">
                <Select
                  value={gradeFilter}
                  onValueChange={(val) => val && setGradeFilter(val as GradeFilter)}
                >
                  <SelectTrigger className="w-24 bg-white text-xs font-semibold">
                    <SelectValue>
                      {gradeFilter === 'all' ? 'Tất cả' : `Khối ${gradeFilter}`}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả</SelectItem>
                    <SelectItem value="10">Khối 10</SelectItem>
                    <SelectItem value="11">Khối 11</SelectItem>
                    <SelectItem value="12">Khối 12</SelectItem>
                  </SelectContent>
                </Select>

                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <Input
                    placeholder="Tìm lớp..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 bg-white text-xs"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Bảng tổng sắp */}
          <div className="overflow-x-auto rounded-xl border border-slate-200/80">
            <Table>
              <TableHeader className="bg-slate-50/90">
                <TableRow>
                  <TableHead className="w-24">Thứ hạng</TableHead>
                  <TableHead>Chi đoàn</TableHead>
                  <TableHead className="text-center">Điểm gốc</TableHead>
                  <TableHead className="text-center">Điểm Nhiệm vụ</TableHead>
                  <TableHead className="text-center">Điểm Nề nếp</TableHead>
                  <TableHead className="text-right">Tổng điểm</TableHead>
                  <TableHead className="text-right">Xếp loại</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayedClasses.map((row) => (
                  <TableRow
                    key={row.id}
                    className={
                      row.rank === 1
                        ? 'bg-amber-50/40 hover:bg-amber-50/70'
                        : undefined
                    }
                  >
                    <TableCell>{getRankBadge(row.rank)}</TableCell>
                    <TableCell>
                      <div className="font-bold uppercase text-[#003A70]">
                        {row.username}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {row.full_name}
                      </div>
                    </TableCell>
                    <TableCell className="text-center text-slate-600 font-medium">
                      {baseScore}
                    </TableCell>
                    <TableCell className="text-center">
                      <span
                        className={`font-bold ${
                          row.taskPoints > 0
                            ? 'text-emerald-700'
                            : row.taskPoints < 0
                              ? 'text-[#C8102E]'
                              : 'text-slate-500'
                        }`}
                      >
                        {row.taskPoints > 0
                          ? `+${row.taskPoints}`
                          : row.taskPoints}
                      </span>
                      <div className="text-[10px] text-slate-400">
                        ({row.completedTasks} xong / {row.overdueMissingTasks} thiếu)
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <span
                        className={`font-bold ${
                          row.conductPoints > 0
                            ? 'text-emerald-700'
                            : row.conductPoints < 0
                              ? 'text-[#C8102E]'
                              : 'text-slate-500'
                        }`}
                      >
                        {row.conductPoints > 0
                          ? `+${row.conductPoints}`
                          : row.conductPoints}
                      </span>
                      <div className="text-[10px] text-slate-400">
                        (+{row.plusCount} / -{row.minusCount} lượt)
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-black text-base text-slate-900">
                      {row.totalScore} đ
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge
                        className={
                          row.classification === 'Xuất sắc'
                            ? 'bg-amber-100 text-amber-800 border-amber-200'
                            : row.classification === 'Tốt'
                              ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                              : row.classification === 'Khá'
                                ? 'bg-sky-100 text-sky-800 border-sky-200'
                                : 'bg-red-100 text-[#C8102E] border-red-200'
                        }
                      >
                        {row.classification}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}