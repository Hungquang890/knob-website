'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { FileText, Download, Search, Calendar, FolderOpen } from 'lucide-react'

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

  useEffect(() => {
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

  const filteredDocs = documents.filter((doc) =>
    doc.title.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="container mx-auto max-w-5xl px-4 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Kho tài liệu & Biểu mẫu</h1>
          <p className="text-sm text-slate-500">
            Tải về các kế hoạch, thể lệ cuộc thi và biểu mẫu nộp bài dành cho các Chi đoàn
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
          <Input
            placeholder="Tìm kiếm tên tài liệu..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 bg-white"
          />
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : filteredDocs.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center space-y-2">
            <FolderOpen className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-slate-600 font-medium">Không tìm thấy tài liệu nào</p>
            <p className="text-sm text-slate-400">
              {searchQuery
                ? 'Thử tìm kiếm với từ khóa khác.'
                : 'Ban quản trị chưa tải lên biểu mẫu nào.'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filteredDocs.map((doc) => (
            <Card key={doc.id} className="hover:border-blue-300 transition-colors bg-white">
              <CardHeader className="p-4 flex flex-row items-center justify-between gap-4 space-y-0">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <CardTitle className="text-base font-semibold text-slate-900 truncate">
                        {doc.title}
                      </CardTitle>
                      <Badge variant="secondary" className="text-xs">
                        {doc.category}
                      </Badge>
                      <Badge variant="outline" className="text-xs">
                        {doc.school_year}
                      </Badge>
                    </div>
                    <CardDescription className="flex items-center gap-1.5 text-xs">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Cập nhật ngày {new Date(doc.created_at).toLocaleDateString('vi-VN')}</span>
                    </CardDescription>
                  </div>
                </div>

                <a href={doc.file_url} target="_blank" rel="noreferrer" className="shrink-0">
                  <Button size="sm" variant="outline" className="border-blue-200 text-blue-700 hover:bg-blue-50">
                    <Download className="w-4 h-4 mr-1.5" />
                    Tải về
                  </Button>
                </a>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}