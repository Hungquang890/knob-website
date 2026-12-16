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
import { FileText, Trash2, Upload } from 'lucide-react'
import { DocumentItem, AdminPermissions } from '@/types/admin'

interface TabDocumentsProps {
  documents: DocumentItem[]
  permissions: AdminPermissions
  onRefresh: () => void
  onMessage: (msg: { type: 'success' | 'error'; text: string } | null) => void
}

export function TabDocuments({
  documents,
  permissions,
  onRefresh,
  onMessage,
}: TabDocumentsProps) {
  const supabase = createClient()

  const [docTitle, setDocTitle] = useState('')
  const [docSchoolYear, setDocSchoolYear] = useState('')
  const [docCategory, setDocCategory] = useState('Biểu mẫu')
  const [docFile, setDocFile] = useState<File | null>(null)
  const [uploadingDoc, setUploadingDoc] = useState(false)

  useEffect(() => {
    const now = new Date()
    const startYear = now.getMonth() + 1 >= 8 ? now.getFullYear() : now.getFullYear() - 1
    setDocSchoolYear(`${startYear}-${startYear + 1}`)
  }, [])

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!docFile) return
    setUploadingDoc(true)
    onMessage(null)

    const fileExt = docFile.name.split('.').pop()
    const fileName = `${Date.now()}.${fileExt}`

    const { error: uploadError } = await supabase.storage
      .from('documents')
      .upload(fileName, docFile)

    if (uploadError) {
      onMessage({
        type: 'error',
        text: `Lỗi tải file lên Storage: ${uploadError.message}`,
      })
      setUploadingDoc(false)
      return
    }

    const { data: publicUrlData } = supabase.storage
      .from('documents')
      .getPublicUrl(fileName)

    const { error: dbError } = await supabase.from('documents').insert({
      title: docTitle.trim(),
      file_url: publicUrlData.publicUrl,
      school_year: docSchoolYear.trim(),
      category: docCategory,
    })

    if (dbError) {
      onMessage({
        type: 'error',
        text: `Lỗi lưu thông tin tài liệu: ${dbError.message}`,
      })
    } else {
      onMessage({ type: 'success', text: 'Đã tải lên tài liệu mới thành công!' })
      setDocTitle('')
      setDocFile(null)
      onRefresh()
    }
    setUploadingDoc(false)
  }

  const handleDeleteDocument = async (id: string) => {
    if (!confirm('Xóa tài liệu này khỏi danh sách?')) return
    const { error } = await supabase.from('documents').delete().eq('id', id)
    if (error) {
      onMessage({ type: 'error', text: `Không thể xóa tài liệu: ${error.message}` })
    } else {
      onRefresh()
      onMessage({ type: 'success', text: 'Đã xóa tài liệu.' })
    }
  }

  return (
    <div className="space-y-6 mt-4">
      {permissions.canPublishPosts && (
        <Card className="border-slate-200/90 shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Upload className="w-5 h-5 text-[#003A70]" />
              Tải lên Tài liệu Đoàn trường (PDF, Word, Excel)
            </CardTitle>
            <CardDescription>
              Phân loại theo năm học và danh mục để các Chi đoàn dễ tra cứu
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUploadDocument} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="md:col-span-2 space-y-2">
                  <Label htmlFor="docTitle">Tên tài liệu hiển thị</Label>
                  <Input
                    id="docTitle"
                    placeholder="VD: Kế hoạch tổ chức Hội trại 26/3..."
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="schoolYear">Năm học</Label>
                  <Input
                    id="schoolYear"
                    placeholder="2026-2027"
                    value={docSchoolYear}
                    onChange={(e) => setDocSchoolYear(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Danh mục</Label>
                  <Select
                    value={docCategory}
                    onValueChange={(val) => val && setDocCategory(val)}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Kế hoạch">Kế hoạch</SelectItem>
                      <SelectItem value="Biểu mẫu">Biểu mẫu</SelectItem>
                      <SelectItem value="Thông báo">Thông báo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="docFile">Chọn tệp từ máy tính</Label>
                <Input
                  id="docFile"
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg"
                  onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                  required
                />
              </div>

              <Button
                type="submit"
                className="bg-[#003A70] hover:bg-[#002855] text-white font-semibold rounded-xl"
                disabled={uploadingDoc}
              >
                {uploadingDoc ? 'Đang tải lên...' : 'Tải tài liệu lên'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card className="border-slate-200/90 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">
            Tài liệu hiện có ({documents.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {documents.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-6">
              Chưa có tài liệu nào được tải lên.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tên tài liệu</TableHead>
                  <TableHead>Danh mục</TableHead>
                  <TableHead>Năm học</TableHead>
                  <TableHead className="text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {documents.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell className="font-medium flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#003A70] shrink-0" />
                      <a
                        href={doc.file_url}
                        target="_blank"
                        rel="noreferrer"
                        className="hover:underline text-[#003A70]"
                      >
                        {doc.title}
                      </a>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{doc.category}</Badge>
                    </TableCell>
                    <TableCell className="text-slate-500 text-sm whitespace-nowrap">
                      {doc.school_year}
                    </TableCell>
                    <TableCell className="text-right">
                      {permissions.canDeleteContent && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteDocument(doc.id)}
                          className="text-[#C8102E] hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}