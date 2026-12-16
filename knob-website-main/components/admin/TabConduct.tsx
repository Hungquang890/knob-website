'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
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
  Flag,
  Trash2,
  PlusCircle,
  MinusCircle,
  Award,
  Search,
  Calendar,
} from 'lucide-react'
import {
  ConductLog,
  UserProfile,
  AdminPermissions,
} from '@/types/admin'

// Bộ mẫu lỗi vi phạm & điểm cộng phổ biến để Sao Đỏ bấm chọn 1 chạm
const PRESET_RULES: {
  type: 'minus' | 'plus'
  category: string
  points: number
  sampleNote: string
}[] = [
  { type: 'minus', category: 'Đi học muộn / Vắng không phép', points: -2, sampleNote: 'Học sinh đi muộn giờ truy bài' },
  { type: 'minus', category: 'Vi phạm đồng phục / Phù hiệu', points: -2, sampleNote: 'Thiếu phù hiệu / sai quy định đồng phục' },
  { type: 'minus', category: 'Vệ sinh lớp học / Trực nhật', points: -3, sampleNote: 'Lớp chưa quét sạch / đổ rác muộn' },
  { type: 'minus', category: 'Mất trật tự giờ truy bài / Chào cờ', points: -3, sampleNote: 'Ồn ào giờ truy bài / xếp hàng chậm' },
  { type: 'minus', category: 'Vi phạm nội quy / Sử dụng ĐT', points: -5, sampleNote: 'Sử dụng điện thoại trong giờ học' },
  { type: 'plus', category: '100% đi học đúng giờ & đồng phục tốt', points: 3, sampleNote: 'Chấp hành nề nếp xuất sắc' },
  { type: 'plus', category: 'Nhặt được của rơi / Việc tốt', points: 5, sampleNote: 'Biểu dương gương người tốt việc tốt' },
]

interface TabConductProps {
  conductLogs: ConductLog[]
  classAccounts: UserProfile[]
  allProfiles: UserProfile[]
  currentUserId: string
  permissions: AdminPermissions
  onRefresh: () => void
  onMessage: (msg: { type: 'success' | 'error'; text: string } | null) => void
}

export function TabConduct({
  conductLogs,
  classAccounts,
  allProfiles,
  currentUserId,
  permissions,
  onRefresh,
  onMessage,
}: TabConductProps) {
  const supabase = createClient()

  const [selectedClassId, setSelectedClassId] = useState<string>('')
  const [logDate, setLogDate] = useState<string>('')
  const [session, setSession] = useState<'Sáng' | 'Chiều' | 'Truy bài'>('Sáng')
  const [logType, setLogType] = useState<'minus' | 'plus'>('minus')
  const [category, setCategory] = useState<string>('Đi học muộn / Vắng không phép')
  const [pointsAbs, setPointsAbs] = useState<number>(2)
  const [description, setDescription] = useState<string>('')
  const [submitting, setSubmitting] = useState<boolean>(false)

  // Bộ lọc nhật ký
  const [filterDate, setFilterDate] = useState<string>('')
  const [filterClassSearch, setFilterClassSearch] = useState<string>('')

  useEffect(() => {
    const today = new Date().toISOString().split('T')[0]
    setLogDate(today)
    setFilterDate(today)
  }, [])

  const applyPreset = (preset: (typeof PRESET_RULES)[number]) => {
    setLogType(preset.type)
    setCategory(preset.category)
    setPointsAbs(Math.abs(preset.points))
    setDescription(preset.sampleNote)
  }

  const handleSubmitConduct = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedClassId) {
      onMessage({ type: 'error', text: 'Vui lòng chọn Chi đoàn cần chấm điểm!' })
      return
    }

    setSubmitting(true)
    onMessage(null)

    const signedPoints =
      logType === 'minus' ? -Math.abs(Number(pointsAbs)) : Math.abs(Number(pointsAbs))

    const { error } = await supabase.from('conduct_logs').insert({
      class_id: selectedClassId,
      log_date: logDate,
      session,
      log_type: logType,
      category: category.trim(),
      description: description.trim() || null,
      points: signedPoints,
      recorded_by: currentUserId,
    })

    if (error) {
      onMessage({ type: 'error', text: `Lỗi ghi nhận nề nếp: ${error.message}` })
    } else {
      const targetClass = classAccounts.find((c) => c.id === selectedClassId)
      onMessage({
        type: 'success',
        text: `Đã ghi nhận ${signedPoints > 0 ? `+${signedPoints}` : signedPoints} điểm (${category}) cho Chi đoàn ${targetClass?.username.toUpperCase() || ''}!`,
      })
      setDescription('')
      onRefresh()
    }

    setSubmitting(false)
  }

  const handleDeleteLog = async (id: string) => {
    if (!confirm('Xóa phiếu ghi nhận nề nếp này?')) return
    const { error } = await supabase.from('conduct_logs').delete().eq('id', id)
    if (error) {
      onMessage({ type: 'error', text: `Không thể xóa phiếu: ${error.message}` })
    } else {
      onRefresh()
      onMessage({ type: 'success', text: 'Đã xóa phiếu ghi nhận.' })
    }
  }

  const profileMap = new Map(allProfiles.map((p) => [p.id, p]))

  // Lọc nhật ký hiển thị
  const filteredLogs = conductLogs.filter((log) => {
    const cls = profileMap.get(log.class_id)
    const matchDate = filterDate ? log.log_date === filterDate : true
    const matchClass = filterClassSearch
      ? (cls?.username || '').toLowerCase().includes(filterClassSearch.toLowerCase().trim())
      : true
    return matchDate && matchClass
  })

  // Tổng hợp điểm nề nếp theo từng Chi đoàn
  const conductSummary = classAccounts.map((cls) => {
    const logs = conductLogs.filter((l) => l.class_id === cls.id)
    const totalPoints = logs.reduce((sum, item) => sum + Number(item.points || 0), 0)
    const minusCount = logs.filter((l) => l.log_type === 'minus').length
    const plusCount = logs.filter((l) => l.log_type === 'plus').length

    return {
      ...cls,
      totalPoints,
      minusCount,
      plusCount,
    }
  })

  const selectedClassObj = classAccounts.find((c) => c.id === selectedClassId)

  return (
    <div className="space-y-6 mt-4">
      {/* FORM CHẤM ĐIỂM NHANH CHO SAO ĐỎ / CỜ ĐỎ */}
      {permissions.canRecordConduct && (
        <Card className="border-slate-200/90 shadow-sm bg-white">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="text-lg flex items-center gap-2 text-slate-900">
              <Flag className="w-5 h-5 text-[#C8102E]" />
              Phiếu trực Sao Đỏ / Chấm điểm Nề nếp trực tuyến
            </CardTitle>
            <CardDescription>
              Bước 1: Chọn Chi đoàn và thời gian trực — Bước 2: Chạm nhanh vào tiêu chí vi phạm hoặc điểm cộng bên dưới
            </CardDescription>
          </CardHeader>

          <CardContent className="pt-5">
            <form onSubmit={handleSubmitConduct} className="space-y-5">
              {/* BƯỚC 1: THÔNG TIN LỚP & THỜI GIAN TRỰC */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/80">
                <div className="sm:col-span-4 space-y-1.5">
                  <Label className="text-xs font-bold text-[#003A70]">
                    1. Chi đoàn được chấm *
                  </Label>
                  <Select
                    value={selectedClassId}
                    onValueChange={(val) => val && setSelectedClassId(val)}
                  >
                    <SelectTrigger className="w-full bg-white font-bold text-[#003A70]">
                      <SelectValue placeholder="Chọn lớp (VD: 10A1)...">
                        {selectedClassObj
                          ? `${selectedClassObj.username.toUpperCase()} — ${selectedClassObj.full_name}`
                          : 'Chọn lớp (VD: 10A1)...'}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="max-h-64">
                      {classAccounts.map((cls) => (
                        <SelectItem key={cls.id} value={cls.id}>
                          {cls.username.toUpperCase()} — {cls.full_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="sm:col-span-3 space-y-1.5">
                  <Label htmlFor="conductDate" className="text-xs font-semibold text-slate-700">
                    Ngày trực
                  </Label>
                  <Input
                    id="conductDate"
                    type="date"
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                    className="bg-white"
                    required
                  />
                </div>

                <div className="sm:col-span-2 space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">
                    Buổi trực
                  </Label>
                  <Select
                    value={session}
                    onValueChange={(val) =>
                      val && setSession(val as 'Sáng' | 'Chiều' | 'Truy bài')
                    }
                  >
                    <SelectTrigger className="w-full bg-white">
                      <SelectValue>{session}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Sáng">Sáng</SelectItem>
                      <SelectItem value="Truy bài">Truy bài</SelectItem>
                      <SelectItem value="Chiều">Chiều</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="sm:col-span-3 space-y-1.5">
                  <Label className="text-xs font-semibold text-slate-700">
                    Loại & Số điểm
                  </Label>
                  <div className="flex items-center gap-1.5">
                    <Select
                      value={logType}
                      onValueChange={(val) =>
                        val && setLogType(val as 'minus' | 'plus')
                      }
                    >
                      <SelectTrigger
                        className={`w-28 font-bold ${
                          logType === 'minus'
                            ? 'text-[#C8102E] bg-red-50/70 border-red-200'
                            : 'text-emerald-700 bg-emerald-50/70 border-emerald-200'
                        }`}
                      >
                        <SelectValue>
                          {logType === 'minus' ? 'Trừ (-)' : 'Cộng (+)'}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="minus">Trừ (-)</SelectItem>
                        <SelectItem value="plus">Cộng (+)</SelectItem>
                      </SelectContent>
                    </Select>

                    <Input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="50"
                      value={pointsAbs}
                      onChange={(e) => setPointsAbs(Number(e.target.value))}
                      className="font-bold bg-white text-center"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* BƯỚC 2: CHỌN NHANH TIÊU CHÍ (CHIA 2 CỘT CÂN ĐỐI, THẲNG HÀNG) */}
              <div className="space-y-3">
                <Label className="text-xs font-bold text-[#003A70] block">
                  2. Chạm chọn nhanh tiêu chí thường gặp:
                </Label>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                  {/* Cột trái (7 phần): Nhóm lỗi vi phạm (Trừ điểm) */}
                  <div className="lg:col-span-7 p-3 rounded-2xl bg-red-50/35 border border-red-100 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#C8102E] px-1">
                      Lỗi vi phạm nề nếp (Trừ điểm)
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {PRESET_RULES.filter((r) => r.type === 'minus').map((rule, idx) => {
                        const isSelected =
                          category === rule.category && logType === 'minus'
                        return (
                          <button
                            key={`minus-${idx}`}
                            type="button"
                            onClick={() => applyPreset(rule)}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all text-left ${
                              isSelected
                                ? 'bg-[#C8102E] text-white border-[#C8102E] shadow-xs'
                                : 'bg-white border-red-200/80 text-slate-800 hover:border-red-400 hover:bg-red-50/70'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <MinusCircle
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  isSelected ? 'text-white' : 'text-[#C8102E]'
                                }`}
                              />
                              <span className="truncate">{rule.category}</span>
                            </span>
                            <span
                              className={`shrink-0 font-extrabold px-1.5 py-0.5 rounded-md text-[11px] ${
                                isSelected
                                  ? 'bg-white/20 text-white'
                                  : 'bg-red-100 text-[#C8102E]'
                              }`}
                            >
                              {rule.points}đ
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  {/* Cột phải (5 phần): Nhóm tuyên dương (Cộng điểm) */}
                  <div className="lg:col-span-5 p-3 rounded-2xl bg-emerald-50/35 border border-emerald-100 space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 px-1">
                      Tuyên dương / Điểm cộng
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      {PRESET_RULES.filter((r) => r.type === 'plus').map((rule, idx) => {
                        const isSelected =
                          category === rule.category && logType === 'plus'
                        return (
                          <button
                            key={`plus-${idx}`}
                            type="button"
                            onClick={() => applyPreset(rule)}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all text-left ${
                              isSelected
                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                : 'bg-white border-emerald-200/80 text-slate-800 hover:border-emerald-400 hover:bg-emerald-50/70'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <PlusCircle
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  isSelected ? 'text-white' : 'text-emerald-600'
                                }`}
                              />
                              <span className="truncate">{rule.category}</span>
                            </span>
                            <span
                              className={`shrink-0 font-extrabold px-1.5 py-0.5 rounded-md text-[11px] ${
                                isSelected
                                  ? 'bg-white/20 text-white'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              +{rule.points}đ
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* BƯỚC 3: NỘI DUNG CHI TIẾT & LƯU */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1.5">
                  <Label htmlFor="conductCategory" className="text-xs font-semibold">
                    3. Nội dung tiêu chí / Lỗi vi phạm
                  </Label>
                  <Input
                    id="conductCategory"
                    placeholder="VD: Đi học muộn, Trực nhật sạch sẽ..."
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="conductDesc" className="text-xs font-semibold">
                    Ghi chú chi tiết (Tên học sinh vi phạm, số lượng...)
                  </Label>
                  <Input
                    id="conductDesc"
                    placeholder="VD: Nguyễn Văn A (10A1) đi muộn 10 phút..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <p className="text-xs text-slate-500">
                  {selectedClassObj ? (
                    <>
                      Đang chấm cho:{' '}
                      <strong className="uppercase text-[#003A70]">
                        {selectedClassObj.username}
                      </strong>
                    </>
                  ) : (
                    'Vui lòng chọn Chi đoàn ở Bước 1 trước khi lưu'
                  )}
                </p>

                <Button
                  type="submit"
                  disabled={submitting}
                  className={
                    logType === 'minus'
                      ? 'bg-[#C8102E] hover:bg-red-700 text-white font-bold rounded-xl gap-1.5'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl gap-1.5'
                  }
                >
                  <Flag className="w-4 h-4" />
                  {submitting
                    ? 'Đang lưu phiếu...'
                    : logType === 'minus'
                      ? `Ghi nhận trừ -${pointsAbs} điểm`
                      : `Ghi nhận cộng +${pointsAbs} điểm`}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* NHẬT KÝ TRỰC NỀ NẾP TRONG NGÀY / THEO BỘ LỌC */}
      <Card className="border-slate-200/90 shadow-sm">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <CardTitle className="text-lg">
              Nhật ký trực Sao Đỏ ({filteredLogs.length} phiếu)
            </CardTitle>
            <CardDescription>
              Lọc theo ngày trực hoặc mã lớp để đối soát nhanh cuối buổi
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="pl-9 h-9 text-xs w-40"
              />
            </div>
            {filterDate && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setFilterDate('')}
                className="h-9 text-xs text-slate-500"
              >
                Tất cả ngày
              </Button>
            )}
            <div className="relative w-40">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                placeholder="Lọc lớp..."
                value={filterClassSearch}
                onChange={(e) => setFilterClassSearch(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {filteredLogs.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-6">
              Không có phiếu ghi nhận nề nếp nào trong khoảng lọc này.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Chi đoàn</TableHead>
                  <TableHead>Thời gian</TableHead>
                  <TableHead>Nội dung & Chi tiết</TableHead>
                  <TableHead>Người trực</TableHead>
                  <TableHead className="text-right">Điểm</TableHead>
                  <TableHead className="text-right">Xóa</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLogs.map((log) => {
                  const cls = profileMap.get(log.class_id)
                  const recorder = log.recorded_by
                    ? profileMap.get(log.recorded_by)
                    : null
                  const canDelete =
                    permissions.canDeleteContent || log.recorded_by === currentUserId

                  return (
                    <TableRow key={log.id}>
                      <TableCell className="font-bold uppercase text-[#003A70]">
                        {cls?.username || '—'}
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap text-slate-600">
                        <div>
                          {new Date(log.log_date).toLocaleDateString('vi-VN')}
                        </div>
                        <Badge variant="outline" className="text-[10px] mt-0.5">
                          {log.session}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs max-w-xs">
                        <p className="font-semibold text-slate-900">{log.category}</p>
                        {log.description && (
                          <p className="text-slate-500 mt-0.5">{log.description}</p>
                        )}
                      </TableCell>
                      <TableCell className="text-xs uppercase text-slate-500 whitespace-nowrap">
                        {recorder?.username || 'Hệ thống'}
                      </TableCell>
                      <TableCell className="text-right font-extrabold whitespace-nowrap">
                        <Badge
                          className={
                            log.points < 0
                              ? 'bg-red-100 text-[#C8102E]'
                              : 'bg-emerald-100 text-emerald-800'
                          }
                        >
                          {log.points > 0 ? `+${log.points}đ` : `${log.points}đ`}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {canDelete ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteLog(log.id)}
                            className="text-[#C8102E] hover:bg-red-50 h-8 px-2"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        ) : (
                          <span className="text-xs text-slate-300">—</span>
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

      {/* BẢNG TỔNG HỢP ĐIỂM NỀ NẾP TOÀN TRƯỜNG */}
      <Card className="border-slate-200/90 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-600" />
            Tổng hợp điểm Nề nếp / Sao Đỏ ({classAccounts.length || 45} Chi đoàn)
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Chi đoàn</TableHead>
                <TableHead className="text-center">Số lượt cộng</TableHead>
                <TableHead className="text-center">Số lượt vi phạm</TableHead>
                <TableHead className="text-right">Tổng điểm nề nếp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {conductSummary.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-bold uppercase text-[#003A70]">
                    {row.username}
                  </TableCell>
                  <TableCell className="text-center text-emerald-700 font-semibold">
                    {row.plusCount}
                  </TableCell>
                  <TableCell className="text-center text-[#C8102E] font-semibold">
                    {row.minusCount}
                  </TableCell>
                  <TableCell className="text-right font-extrabold">
                    <span
                      className={
                        row.totalPoints < 0
                          ? 'text-[#C8102E]'
                          : row.totalPoints > 0
                            ? 'text-emerald-700'
                            : 'text-slate-600'
                      }
                    >
                      {row.totalPoints > 0 ? `+${row.totalPoints}` : row.totalPoints} đ
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}