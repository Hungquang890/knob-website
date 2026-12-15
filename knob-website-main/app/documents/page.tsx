'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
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
} from 'lucide-react'

interface DocumentItem {
  id: string
  title: string
  file_url: string
  school_year: string
  category: string
  created_at: string
}

export default function DocumentsPage() {
  const supabase = createClient()
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [selectedYear, setSelectedYear] = useState<string>('all')
  const [currentSchoolYear, setCurrentSchoolYear] = useState<string>('')

  useEffect(() => {
    const now = new Date()
    const startYear = now.getMonth() + 1 >= 8 ? now.getFullYear() : now.getFullYear() - 1
    setCurrentSchoolYear(`${startYear} – ${startYear + 1}`)

    const fetchDocuments = async () => {
      const { data } = await supabase
        .from('documents')
        .select('*')
        .order('created_at', { ascending: false })

      if (data) setDocuments(data)
      setLoading(false)
    }

    fetchDocuments()
  }, [supabase])

  // Tự động trích xuất danh sách chuyên mục và năm học từ dữ liệu thật
  const categories = useMemo(() => {
    const set = new Set<string>()
    documents.forEach((d) => {
      if (d.category?.trim()) set.add(d.category.trim())
    })
    return Array.from(set)
  }, [documents])

  const schoolYears = useMemo(() => {
    const set = new Set<string>()
    documents.forEach((d) => {
      if (d.school_year?.trim()) set.add(d.school_year.trim())
    })
    return Array.from(set).sort((a, b) => b.localeCompare(a))
  }, [documents])

  const filteredDocs = documents.filter((doc) => {
    const matchesSearch =
      doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (doc.category || '').toLowerCase().includes(searchQuery.toLowerCase())
    const matchesCategory =
      selectedCategory === 'all' || doc.category === selectedCategory
    const matchesYear =
      selectedYear === 'all' || doc.school_year === selectedYear
    return matchesSearch && matchesCategory && matchesYear
  })

  // Nhận diện định dạng tệp từ URL để hiển thị tem màu sắc trực quan
  const getFileTypeInfo = (url: string) => {
    const clean = url.split('?')[0].toLowerCase()
    if (clean.endsWith('.pdf')) {
      return {
        ext: 'PDF',
        bg: 'bg-red-50 text-[#C8102E] border-red-200',
        badge: 'bg-[#C8102E] text-white',
        icon: FileText,
      }
    }
    if (clean.endsWith('.doc') || clean.endsWith('.docx')) {
      return {
        ext: 'DOCX',
        bg: 'bg-sky-50 text-[#003A70] border-sky-200',
        badge: 'bg-[#003A70] text-white',
        icon: FileType2,
      }
    }
    if (clean.endsWith('.xls') || clean.endsWith('.xlsx') || clean.endsWith('.csv')) {
      return {
        ext: 'XLSX',
        bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        badge: 'bg-emerald-600 text-white',
        icon: FileSpreadsheet,
      }
    }
    return {
      ext: 'VĂN BẢN',
      bg: 'bg-amber-50 text-amber-800 border-amber-200',
      badge: 'bg-amber-600 text-white',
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
        {/* 1. BÌA THƯ VIỆN TÀI LIỆU & BIỂU MẪU (ẢNH VƯỜN TƯỢNG DANH NHÂN THÁI PHIÊN SÁNG RÕ) */}
        <section className="relative overflow-hidden rounded-3xl bg-[#002855] text-white shadow-xl border border-amber-400/30">
          {/* Ảnh Vườn tượng Danh nhân Thái Phiên & Hàng cau vua hiện rõ nét */}
          <img
            src="/school/statue-garden.jpg"
            alt="Vườn tượng Danh nhân Thái Phiên và Hàng cau vua"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-70"
          />

          {/* Lớp phủ chuyển sắc Xanh Hải Cảng dịu nhẹ giúp ảnh nổi khối mà chữ vẫn sắc nét */}
          <div className="absolute inset-0 bg-gradient-to-br from-[#001836]/82 via-[#002E63]/68 to-[#004A8F]/62" />

          {/* Dải lụa Đỏ Phượng Vĩ - Vàng Sao chạy dọc cạnh trái */}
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
                Kho Văn bản &{' '}
                <span className="text-amber-300">Biểu mẫu Công tác Đoàn</span>
              </h1>
              <p className="text-xs sm:text-sm text-white/95 leading-relaxed drop-shadow-xs">
                Lưu trữ tập trung kế hoạch phong trào, thể lệ hội thi, hướng dẫn nghiệp vụ Sổ Đoàn và biểu mẫu báo cáo dành cho 45 Chi đoàn trực thuộc.
              </p>
            </div>

            {/* Ô tìm kiếm & Chỉ số tài liệu */}
            <div className="w-full lg:w-80 space-y-2.5 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                <Input
                  placeholder="Tìm tên kế hoạch, biểu mẫu..."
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
                <span className="text-sky-200 font-medium">Tổng hồ sơ lưu trữ:</span>
                <span className="font-black text-amber-300">
                  {documents.length} văn bản
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 2. THANH LỌC CHUYÊN MỤC & NĂM HỌC 1 HÀNG VUỐT NGANG */}
        <div className="bg-white/95 backdrop-blur-md p-2.5 rounded-2xl border border-slate-200/90 shadow-xs space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {/* Lọc theo chuyên mục */}
            <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  selectedCategory === 'all'
                    ? 'bg-[#003A70] text-white shadow-xs'
                    : 'text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200/60'
                }`}
              >
                Tất cả chuyên mục ({documents.length})
              </button>

              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    selectedCategory === cat
                      ? 'bg-[#003A70] text-white shadow-xs'
                      : 'text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200/60'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Lọc theo năm học */}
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
              Không tìm thấy tài liệu hoặc biểu mẫu phù hợp
            </p>
            <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
              {searchQuery || selectedCategory !== 'all' || selectedYear !== 'all'
                ? 'Hãy thử xóa bộ lọc hoặc tìm kiếm với từ khóa ngắn gọn hơn.'
                : 'Ban Chấp hành Đoàn trường chưa tải lên văn bản nào trong kho lưu trữ.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredDocs.map((doc) => {
              const fileInfo = getFileTypeInfo(doc.file_url)
              const FileIcon = fileInfo.icon

              return (
                <article
                  key={doc.id}
                  className="group rounded-2xl bg-white border border-slate-200/90 hover:border-[#0054A6]/50 shadow-xs hover:shadow-md transition-all p-4 sm:p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    {/* Biểu tượng loại tệp */}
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
                        <Badge className="bg-[#003A70]/10 text-[#003A70] border border-[#003A70]/20 hover:bg-[#003A70]/15 text-[11px] font-bold">
                          {doc.category}
                        </Badge>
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
                      Đoàn trường THPT Thái Phiên
                    </span>

                    <div className="flex items-center gap-2">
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