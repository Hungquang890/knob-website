'use client'

import { useEffect, useState, useMemo, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  FileText,
  Download,
  Search,
  Calendar,
  FolderOpen,
  Flame,
  Clock,
  FileSpreadsheet,
  FileType2,
  ExternalLink,
  BookOpenCheck,
  X,
  Plus,
  Lock,
  GraduationCap,
  Flag,
} from 'lucide-react'

interface DocumentItem {
  id: string
  title: string
  file_url: string
  school_year: string
  category: string
  visibility?: 'all' | 'teachers_only'
  grade_level?: string
  subject?: string | null
  created_at: string
}

type SpaceTab = 'all' | 'club' | 'study' | 'admin'

export default function DocumentsPage() {
  const supabase = createClient()
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [loading, setLoading] = useState(true)

  // Thông tin phân quyền người dùng
  const [userId, setUserId] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<string | null>(null)

  // Bộ lọc
  const [activeSpace, setActiveSpace] = useState<SpaceTab>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('all')
  const [selectedYear, setSelectedYear] = useState<string>('all')
  const [selectedGrade, setSelectedGrade] = useState<string>('all')
  const [currentSchoolYear, setCurrentSchoolYear] = useState<string>('')

  // State cho hộp thoại Đăng tài liệu mới
  const [openUpload, setOpenUpload] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newUrl, setNewUrl] = useState('')
  const [newSpace, setNewSpace] = useState<'club' | 'study' | 'admin'>('club')
  const [newSubCategory, setNewSubCategory] = useState('Kế hoạch phong trào')
  const [newGrade, setNewGrade] = useState('all')
  const [newSubject, setNewSubject] = useState('')
  const [newSchoolYear, setNewSchoolYear] = useState('')
  const [saving, setSaving] = useState(false)

  const fetchDocuments = useCallback(async () => {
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
    }

    const { data } = await supabase
      .from('documents')
      .select('*')
      .order('created_at', { ascending: false })

    if (data) setDocuments(data as DocumentItem[])
    setLoading(false)
  }, [supabase])

  useEffect(() => {
    const now = new Date()
    const startYear = now.getMonth() + 1 >= 8 ? now.getFullYear() : now.getFullYear() - 1
    const yrLabel = `${startYear} – ${startYear + 1}`
    setCurrentSchoolYear(yrLabel)
    setNewSchoolYear(yrLabel)

    fetchDocuments()
  }, [fetchDocuments])

  // Quyền hạn
  const isTeacherOrAdmin = userRole === 'admin' || userRole === 'teacher'
  const canUploadDoc =
    isTeacherOrAdmin ||
    userRole === 'youth_secretary' ||
    userRole === 'standing_committee'

  // Chuẩn hóa phân khu cho từng tài liệu (tương thích ngược với dữ liệu cũ)
  const getDocSpace = (doc: DocumentItem): 'club' | 'study' | 'admin' => {
    if (doc.visibility === 'teachers_only' || doc.category === 'admin') return 'admin'
    if (doc.category === 'study') return 'study'
    return 'club'
  }

  // Lọc tài liệu theo quyền truy cập trước (Học sinh không thấy tài liệu teachers_only)
  const accessibleDocs = useMemo(() => {
    return documents.filter((doc) => {
      if (doc.visibility === 'teachers_only' && !isTeacherOrAdmin) return false
      return true
    })
  }, [documents, isTeacherOrAdmin])

  // Đếm số lượng từng phân khu
  const spaceCounts = useMemo(() => {
    return accessibleDocs.reduce(
      (acc, doc) => {
        const sp = getDocSpace(doc)
        acc[sp] += 1
        acc.all += 1
        return acc
      },
      { all: 0, club: 0, study: 0, admin: 0 }
    )
  }, [accessibleDocs])

  // Trích xuất chuyên mục con & năm học từ dữ liệu thật
  const subCategories = useMemo(() => {
    const set = new Set<string>()
    accessibleDocs.forEach((d) => {
      if (
        d.category?.trim() &&
        !['club', 'study', 'admin'].includes(d.category.trim())
      ) {
        set.add(d.category.trim())
      }
    })
    return Array.from(set)
  }, [accessibleDocs])

  const schoolYears = useMemo(() => {
    const set = new Set<string>()
    accessibleDocs.forEach((d) => {
      if (d.school_year?.trim()) set.add(d.school_year.trim())
    })
    return Array.from(set).sort((a, b) => b.localeCompare(a))
  }, [accessibleDocs])

  // Lọc danh sách hiển thị cuối cùng
  const filteredDocs = accessibleDocs.filter((doc) => {
    const sp = getDocSpace(doc)
    const matchesSpace = activeSpace === 'all' || sp === activeSpace

    const matchesSearch =
      doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (doc.category || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (doc.subject || '').toLowerCase().includes(searchQuery.toLowerCase())

    const matchesSubCat =
      selectedSubCategory === 'all' || doc.category === selectedSubCategory

    const matchesYear =
      selectedYear === 'all' || doc.school_year === selectedYear

    const matchesGrade =
      selectedGrade === 'all' ||
      !doc.grade_level ||
      doc.grade_level === 'all' ||
      doc.grade_level === selectedGrade

    return (
      matchesSpace &&
      matchesSearch &&
      matchesSubCat &&
      matchesYear &&
      matchesGrade
    )
  })

  // Xử lý đăng tải tài liệu mới
  const handleCreateDocument = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim() || !newUrl.trim()) return
    setSaving(true)

    const payload = {
      title: newTitle.trim(),
      file_url: newUrl.trim(),
      school_year: newSchoolYear.trim() || currentSchoolYear,
      category:
        newSpace === 'study'
          ? 'study'
          : newSpace === 'admin'
            ? 'admin'
            : newSubCategory.trim() || 'Văn bản Đoàn',
      visibility: newSpace === 'admin' ? 'teachers_only' : 'all',
      grade_level: newSpace === 'study' ? newGrade : 'all',
      subject: newSpace === 'study' && newSubject.trim() ? newSubject.trim() : null,
    }

    const { error } = await supabase.from('documents').insert(payload)

    if (error) {
      alert(`Không thể lưu tài liệu: ${error.message}`)
    } else {
      setNewTitle('')
      setNewUrl('')
      setNewSubject('')
      setOpenUpload(false)
      await fetchDocuments()
    }
    setSaving(false)
  }

  // Nhận diện định dạng tệp từ URL
  const getFileTypeInfo = (url: string) => {
    const clean = url.split('?')[0].toLowerCase()
    if (clean.endsWith('.pdf')) {
      return {
        ext: 'PDF',
        bg: 'bg-red-50 text-[#C8102E] border-red-200',
        icon: FileText,
      }
    }
    if (clean.endsWith('.doc') || clean.endsWith('.docx')) {
      return {
        ext: 'DOCX',
        bg: 'bg-sky-50 text-[#003A70] border-sky-200',
        icon: FileType2,
      }
    }
    if (clean.endsWith('.xls') || clean.endsWith('.xlsx') || clean.endsWith('.csv')) {
      return {
        ext: 'XLSX',
        bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        icon: FileSpreadsheet,
      }
    }
    return {
      ext: 'TÀI LIỆU',
      bg: 'bg-amber-50 text-amber-800 border-amber-200',
      icon: BookOpenCheck,
    }
  }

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
        {/* 1. BÌA THƯ VIỆN TÀI LIỆU & BIỂU MẪU */}
        <section className="relative overflow-hidden rounded-3xl bg-[#002855] text-white shadow-xl border border-amber-400/30">
          <img
            src="/school/statue-garden.jpg"
            alt="Vườn tượng Danh nhân Thái Phiên và Hàng cau vua"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-70"
          />

          <div className="absolute inset-0 bg-gradient-to-br from-[#001836]/82 via-[#002E63]/68 to-[#004A8F]/62" />
          <div className="absolute inset-y-0 left-0 w-1.5 sm:w-2 bg-gradient-to-b from-[#C8102E] via-[#F59E0B] to-[#0054A6]" />

          <div className="relative p-5 sm:p-7 pl-6 sm:pl-9 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C8102E] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white border border-red-400/40 shadow-xs">
                  <Flame className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                  <span>THƯ VIỆN SỐ • THPT THÁI PHIÊN 1960</span>
                </span>
                {currentSchoolYear && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#001836]/55 backdrop-blur-xs px-3 py-1 text-[11px] font-semibold text-amber-200 border border-white/25">
                    <Clock className="w-3 h-3" />
                    <span>Năm học {currentSchoolYear}</span>
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white drop-shadow-sm">
                Thư viện Số &{' '}
                <span className="text-amber-300">Kho Học liệu Học đường</span>
              </h1>
              <p className="text-xs sm:text-sm text-white/95 leading-relaxed drop-shadow-xs">
                Hệ thống lưu trữ tập trung văn bản Đoàn trường, đề cương ôn tập theo khối lớp và hồ sơ chuyên môn nội bộ dành cho Giáo viên và Học sinh THPT Thái Phiên.
              </p>

              {/* Nút đăng tài liệu nhanh cho Giáo viên / Cán bộ Đoàn */}
              {userId && canUploadDoc && (
                <div className="pt-1">
                  <Dialog open={openUpload} onOpenChange={setOpenUpload}>
                    <DialogTrigger
                      className={buttonVariants({
                        size: 'sm',
                        className:
                          'bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs gap-1.5 shadow-md rounded-xl cursor-pointer',
                      })}
                    >
                      <Plus className="w-4 h-4" />
                      <span>Đăng tài liệu / Học liệu mới</span>
                    </DialogTrigger>

                    <DialogContent className="max-w-lg">
                      <DialogHeader>
                        <DialogTitle>Đăng tải Tài liệu lên Thư viện Số</DialogTitle>
                        <DialogDescription>
                          Chọn đúng phân khu lưu trữ để phân luồng hiển thị cho Giáo viên hoặc Học sinh.
                        </DialogDescription>
                      </DialogHeader>

                      <form onSubmit={handleCreateDocument} className="space-y-4 pt-2">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-bold">Phân khu lưu trữ *</Label>
                          <select
                            value={newSpace}
                            onChange={(e) => setNewSpace(e.target.value as any)}
                            className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm font-medium"
                          >
                            <option value="club">🚩 Văn bản & Biểu mẫu Đoàn - CLB (Toàn trường)</option>
                            <option value="study">📚 Góc Học tập & Đề cương Ôn thi (Toàn trường)</option>
                            {isTeacherOrAdmin && (
                              <option value="admin">🔒 Hành chính & Chuyên môn (Chỉ Giáo viên)</option>
                            )}
                          </select>
                        </div>

                        <div className="space-y-1.5">
                          <Label className="text-xs font-bold">Tên tài liệu / Đề cương *</Label>
                          <Input
                            placeholder="VD: Đề cương ôn tập Giữa kỳ I môn Toán 12..."
                            value={newTitle}
                            onChange={(e) => setNewTitle(e.target.value)}
                            required
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label className="text-xs font-bold">Đường dẫn tệp (Google Drive / PDF / Word) *</Label>
                          <Input
                            type="url"
                            placeholder="https://drive.google.com/..."
                            value={newUrl}
                            onChange={(e) => setNewUrl(e.target.value)}
                            required
                          />
                        </div>

                        {newSpace === 'study' ? (
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <Label className="text-xs font-bold">Khối lớp</Label>
                              <select
                                value={newGrade}
                                onChange={(e) => setNewGrade(e.target.value)}
                                className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                              >
                                <option value="all">Tất cả các khối</option>
                                <option value="12">Khối 12</option>
                                <option value="11">Khối 11</option>
                                <option value="10">Khối 10</option>
                              </select>
                            </div>
                            <div className="space-y-1.5">
                              <Label className="text-xs font-bold">Môn học</Label>
                              <Input
                                placeholder="VD: Toán, Ngữ Văn, Anh..."
                                value={newSubject}
                                onChange={(e) => setNewSubject(e.target.value)}
                              />
                            </div>
                          </div>
                        ) : newSpace === 'club' ? (
                          <div className="space-y-1.5">
                            <Label className="text-xs font-bold">Nhóm văn bản Đoàn</Label>
                            <Input
                              placeholder="VD: Kế hoạch phong trào, Biểu mẫu Chi đoàn..."
                              value={newSubCategory}
                              onChange={(e) => setNewSubCategory(e.target.value)}
                            />
                          </div>
                        ) : null}

                        <div className="space-y-1.5">
                          <Label className="text-xs font-bold">Năm học</Label>
                          <Input
                            value={newSchoolYear}
                            onChange={(e) => setNewSchoolYear(e.target.value)}
                          />
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                          <Button
                            type="button"
                            variant="ghost"
                            onClick={() => setOpenUpload(false)}
                          >
                            Hủy
                          </Button>
                          <Button
                            type="submit"
                            disabled={saving}
                            className="bg-[#003A70] hover:bg-[#002855] text-white font-bold"
                          >
                            {saving ? 'Đang lưu...' : 'Đăng tài liệu'}
                          </Button>
                        </div>
                      </form>
                    </DialogContent>
                  </Dialog>
                </div>
              )}
            </div>

            {/* Ô tìm kiếm & Chỉ số tài liệu */}
            <div className="w-full lg:w-80 space-y-2.5 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                <Input
                  placeholder="Tìm tên tài liệu, môn học, biểu mẫu..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 pr-8 h-10 bg-white text-slate-900 border-0 rounded-xl shadow-md text-xs sm:text-sm"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
                    aria-label="Xóa từ khóa"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#001836]/75 backdrop-blur-md border border-white/25 text-xs shadow-sm">
                <span className="text-sky-200 font-medium">Hồ sơ được phép xem:</span>
                <span className="font-black text-amber-300">
                  {accessibleDocs.length} tài liệu
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 2. THANH CHUYỂN 3 PHÂN KHU THƯ VIỆN & BỘ LỌC */}
        <div className="bg-white/95 backdrop-blur-md p-3 rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
          {/* Tầng 1: 3 Phân khu chính */}
          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-1 border-b border-slate-100">
            <button
              type="button"
              onClick={() => {
                setActiveSpace('all')
                setSelectedGrade('all')
              }}
              className={`shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                activeSpace === 'all'
                  ? 'bg-[#003A70] text-white shadow-xs'
                  : 'text-slate-600 bg-slate-50 hover:bg-slate-100'
              }`}
            >
              <span>Tất cả ({spaceCounts.all})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveSpace('club')
                setSelectedGrade('all')
              }}
              className={`shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                activeSpace === 'club'
                  ? 'bg-[#003A70] text-white shadow-xs'
                  : 'text-slate-600 bg-slate-50 hover:bg-slate-100'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Văn bản Đoàn & CLB ({spaceCounts.club})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSpace('study')}
              className={`shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                activeSpace === 'study'
                  ? 'bg-[#003A70] text-white shadow-xs'
                  : 'text-slate-600 bg-slate-50 hover:bg-slate-100'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Góc Học tập & Đề thi ({spaceCounts.study})</span>
            </button>

            {isTeacherOrAdmin && (
              <button
                type="button"
                onClick={() => {
                  setActiveSpace('admin')
                  setSelectedGrade('all')
                }}
                className={`shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                  activeSpace === 'admin'
                    ? 'bg-[#C8102E] text-white shadow-xs'
                    : 'text-[#C8102E] bg-red-50/70 hover:bg-red-100/70 border border-red-200/70'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Nội bộ Giáo viên ({spaceCounts.admin})</span>
              </button>
            )}
          </div>

          {/* Tầng 2: Bộ lọc chi tiết theo Khối lớp (nếu đang ở Góc học tập) hoặc Chuyên mục con & Năm học */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {activeSpace === 'study' ? (
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-500 mr-1">Khối lớp:</span>
                {[
                  { id: 'all', label: 'Tất cả khối' },
                  { id: '12', label: 'Khối 12' },
                  { id: '11', label: 'Khối 11' },
                  { id: '10', label: 'Khối 10' },
                ].map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGrade(g.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                      selectedGrade === g.id
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <button
                  type="button"
                  onClick={() => setSelectedSubCategory('all')}
                  className={`shrink-0 whitespace-nowrap px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    selectedSubCategory === 'all'
                      ? 'bg-sky-100 text-[#003A70] border border-sky-300'
                      : 'text-slate-600 bg-slate-50 hover:bg-slate-100'
                  }`}
                >
                  Mọi nhóm văn bản
                </button>
                {subCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedSubCategory(cat)}
                    className={`shrink-0 whitespace-nowrap px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                      selectedSubCategory === cat
                        ? 'bg-sky-100 text-[#003A70] border border-sky-300'
                        : 'text-slate-600 bg-slate-50 hover:bg-slate-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}

            {schoolYears.length > 0 && (
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[11px] font-semibold text-slate-500">Năm học:</span>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="text-xs font-bold text-[#003A70] bg-sky-50 border border-sky-200 rounded-xl px-2.5 py-1.5 focus:outline-none"
                >
                  <option value="all">Tất cả</option>
                  {schoolYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* 3. DANH SÁCH TÀI LIỆU & BIỂU MẪU */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse"
              />
            ))}
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white py-16 px-4 text-center space-y-2.5">
            <FolderOpen className="w-10 h-10 text-[#0054A6]/50 mx-auto" />
            <p className="text-slate-800 font-extrabold text-base">
              Không tìm thấy tài liệu hoặc học liệu phù hợp
            </p>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
              Hãy thử chuyển sang phân khu khác hoặc xóa bộ lọc tìm kiếm để xem toàn bộ danh sách.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredDocs.map((doc) => {
              const fileInfo = getFileTypeInfo(doc.file_url)
              const FileIcon = fileInfo.icon
              const docSpace = getDocSpace(doc)

              return (
                <article
                  key={doc.id}
                  className="group rounded-2xl bg-white border border-slate-200/90 hover:border-[#0054A6]/50 shadow-xs hover:shadow-md transition-all p-4 sm:p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`w-12 h-12 rounded-2xl border flex flex-col items-center justify-center shrink-0 ${fileInfo.bg}`}
                    >
                      <FileIcon className="w-5 h-5" />
                      <span className="text-[9px] font-black tracking-tighter mt-0.5">
                        {fileInfo.ext}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {docSpace === 'admin' ? (
                          <Badge className="bg-red-100 text-[#C8102E] border border-red-200 text-[11px] font-bold gap-1">
                            <Lock className="w-3 h-3" /> Nội bộ Giáo viên
                          </Badge>
                        ) : docSpace === 'study' ? (
                          <Badge className="bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                            Học tập {doc.subject ? `• ${doc.subject}` : ''}
                          </Badge>
                        ) : (
                          <Badge className="bg-[#003A70]/10 text-[#003A70] border border-[#003A70]/20 text-[11px] font-bold">
                            {doc.category}
                          </Badge>
                        )}

                        {doc.grade_level && doc.grade_level !== 'all' && (
                          <Badge variant="secondary" className="text-[11px] font-bold">
                            Khối {doc.grade_level}
                          </Badge>
                        )}

                        {doc.school_year && (
                          <Badge
                            variant="outline"
                            className="text-[11px] font-semibold text-amber-800 border-amber-300 bg-amber-50/70"
                          >
                            {doc.school_year}
                          </Badge>
                        )}
                      </div>

                      <h2 className="text-sm sm:text-base font-extrabold text-slate-900 group-hover:text-[#003A70] transition-colors leading-snug">
                        {doc.title}
                      </h2>

                      <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>
                          Ban hành ngày{' '}
                          {new Date(doc.created_at).toLocaleDateString('vi-VN')}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-400">
                      {docSpace === 'admin'
                        ? 'Hội đồng Sư phạm THPT Thái Phiên'
                        : docSpace === 'study'
                          ? 'Kho Học liệu THPT Thái Phiên'
                          : 'Đoàn trường THPT Thái Phiên'}
                    </span>

                    <a
                      href={doc.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0"
                    >
                      <Button
                        size="sm"
                        className="bg-[#003A70] hover:bg-[#0054A6] text-white font-bold text-xs gap-1.5 rounded-xl shadow-2xs"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Mở & Tải về</span>
                        <ExternalLink className="w-3 h-3 opacity-80" />
                      </Button>
                    </a>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}