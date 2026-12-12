'use client'

import { useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  FileText,
  PlusCircle,
  Trash2,
  Upload,
  Lock,
  CheckSquare,
  CheckCircle2,
  AlertCircle,
  ImagePlus,
  X,
  Users,
  Eye,
  RotateCcw,
  Search,
} from 'lucide-react'

interface Post {
  id: string
  title: string
  category: string
  image_url?: string | null
  is_internal: boolean
  require_ack: boolean
  created_at: string
  ack_count?: number
}

interface DocumentItem {
  id: string
  title: string
  file_url: string
  school_year: string
  category: string
  created_at: string
}

interface ClassProfile {
  id: string
  username: string
  full_name: string
  role: string
}

interface AckRecord {
  user_id: string
  acknowledged_at: string
}

const compressImage = (file: File, maxWidth = 1280, quality = 0.8): Promise<File> => {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const objectUrl = URL.createObjectURL(file)
    img.src = objectUrl

    img.onload = () => {
      URL.revokeObjectURL(objectUrl)
      let { width, height } = img

      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width)
        width = maxWidth
      }

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height

      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(file)
        return
      }

      ctx.drawImage(img, 0, 0, width, height)

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file)
            return
          }
          const baseName = file.name.replace(/\.[^/.]+$/, '')
          const compressedFile = new File([blob], `${baseName}.webp`, {
            type: 'image/webp',
            lastModified: Date.now(),
          })
          resolve(compressedFile)
        },
        'image/webp',
        quality
      )
    }

    img.onerror = (err) => {
      URL.revokeObjectURL(objectUrl)
      reject(err)
    }
  })
}

export default function AdminPage() {
  const supabase = createClient()
  const router = useRouter()

  const [loadingAuth, setLoadingAuth] = useState(true)

  // State quản lý Bài viết / Thông báo
  const [posts, setPosts] = useState<Post[]>([])
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('announcement')
  const [content, setContent] = useState('')
  const [postImage, setPostImage] = useState<File | null>(null)
  const [postImagePreview, setPostImagePreview] = useState<string | null>(null)
  const [imageSizeInfo, setImageSizeInfo] = useState<string | null>(null)
  const postImageInputRef = useRef<HTMLInputElement | null>(null)
  const [isInternal, setIsInternal] = useState(false)
  const [requireAck, setRequireAck] = useState(false)
  const [submittingPost, setSubmittingPost] = useState(false)

  // State Modal chi tiết đã đọc / chưa đọc
  const [inspectPost, setInspectPost] = useState<Post | null>(null)
  const [ackDetails, setAckDetails] = useState<AckRecord[]>([])
  const [loadingAckDetails, setLoadingAckDetails] = useState(false)

  // State quản lý 45 Chi đoàn
  const [classAccounts, setClassAccounts] = useState<ClassProfile[]>([])
  const [classSearch, setClassSearch] = useState('')
  const [resettingUserId, setResettingUserId] = useState<string | null>(null)

  // State quản lý Tài liệu
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [docTitle, setDocTitle] = useState('')
  const [docSchoolYear, setDocSchoolYear] = useState('2026-2027')
  const [docCategory, setDocCategory] = useState('Biểu mẫu')
  const [docFile, setDocFile] = useState<File | null>(null)
  const [uploadingDoc, setUploadingDoc] = useState(false)

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    const initAdmin = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        router.push('/login')
        return
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

      if (profile?.role !== 'admin') {
        router.push('/')
        return
      }

      setLoadingAuth(false)
      fetchPosts()
      fetchDocuments()
      fetchClassAccounts()
    }

    initAdmin()
  }, [supabase, router])

  const fetchPosts = async () => {
    const { data } = await supabase
      .from('posts')
      .select('id, title, category, image_url, is_internal, require_ack, created_at, post_acknowledgments(count)')
      .order('created_at', { ascending: false })

    if (data) {
      const formatted = data.map((p: any) => ({
        ...p,
        ack_count: p.post_acknowledgments?.[0]?.count || 0,
      }))
      setPosts(formatted)
    }
  }

  const fetchDocuments = async () => {
    const { data } = await supabase
      .from('documents')
      .select('id, title, file_url, school_year, category, created_at')
      .order('created_at', { ascending: false })
    if (data) setDocuments(data)
  }

  const fetchClassAccounts = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('id, username, full_name, role')
      .eq('role', 'class_account')
      .order('username', { ascending: true })

    if (data) {
      // Sắp xếp tự nhiên: 10a1 -> 10a15 -> 11a1 -> 12a15
      const sorted = [...data].sort((a, b) =>
        a.username.localeCompare(b.username, undefined, { numeric: true })
      )
      setClassAccounts(sorted)
    }
  }

  // Mở bảng đối soát chi tiết lớp đã đọc / chưa đọc
  const handleInspectPostAck = async (post: Post) => {
    setInspectPost(post)
    setLoadingAckDetails(true)
    setAckDetails([])

    const { data, error } = await supabase
      .from('post_acknowledgments')
      .select('user_id, acknowledged_at')
      .eq('post_id', post.id)

    if (error) {
      setMessage({
        type: 'error',
        text: `Lỗi tải danh sách đối soát: ${error.message}`,
      })
    } else if (data) {
      setAckDetails(data)
    }
    setLoadingAckDetails(false)
  }

  // Reset mật khẩu 1 Chi đoàn về ThaiPhien@2026
  const handleResetClassPassword = async (cls: ClassProfile) => {
    if (
      !confirm(
        `Đặt lại mật khẩu của Chi đoàn ${cls.username.toUpperCase()} về mặc định (ThaiPhien@2026)?`
      )
    ) {
      return
    }

    setResettingUserId(cls.id)
    setMessage(null)

    const { error } = await supabase.rpc('admin_reset_class_password', {
      target_user_id: cls.id,
    })

    if (error) {
      setMessage({
        type: 'error',
        text: `Không thể đặt lại mật khẩu lớp ${cls.username.toUpperCase()}: ${error.message}`,
      })
    } else {
      setMessage({
        type: 'success',
        text: `Đã đặt lại mật khẩu Chi đoàn ${cls.username.toUpperCase()} về ThaiPhien@2026 thành công!`,
      })
    }
    setResettingUserId(null)
  }

  const handleSelectPostImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0] || null
    if (!rawFile) {
      handleClearPostImage()
      return
    }

    try {
      const compressed = await compressImage(rawFile)
      setPostImage(compressed)
      setPostImagePreview(URL.createObjectURL(compressed))

      const rawKB = Math.round(rawFile.size / 1024)
      const compKB = Math.round(compressed.size / 1024)
      setImageSizeInfo(`Đã tối ưu dung lượng: ${rawKB} KB → ${compKB} KB`)
    } catch {
      setPostImage(rawFile)
      setPostImagePreview(URL.createObjectURL(rawFile))
      setImageSizeInfo(null)
    }
  }

  const handleClearPostImage = () => {
    setPostImage(null)
    setPostImagePreview(null)
    setImageSizeInfo(null)
    if (postImageInputRef.current) {
      postImageInputRef.current.value = ''
    }
  }

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmittingPost(true)
    setMessage(null)

    let uploadedImageUrl: string | null = null

    if (postImage) {
      const fileExt = postImage.name.split('.').pop() || 'webp'
      const fileName = `post-${Date.now()}.${fileExt}`

      const { error: uploadImgError } = await supabase.storage
        .from('post-images')
        .upload(fileName, postImage, {
          contentType: postImage.type || 'image/webp',
        })

      if (uploadImgError) {
        setMessage({
          type: 'error',
          text: `Lỗi tải ảnh lên Storage: ${uploadImgError.message}`,
        })
        setSubmittingPost(false)
        return
      }

      const { data: publicImgData } = supabase.storage
        .from('post-images')
        .getPublicUrl(fileName)

      uploadedImageUrl = publicImgData.publicUrl
    }

    const autoSlug = `${title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')}-${Date.now()}`

    const { error } = await supabase.from('posts').insert({
      title: title.trim(),
      slug: autoSlug,
      category,
      content: content.trim(),
      image_url: uploadedImageUrl,
      is_internal: isInternal,
      require_ack: requireAck,
    })

    if (error) {
      setMessage({ type: 'error', text: `Lỗi đăng bài: ${error.message}` })
    } else {
      setMessage({ type: 'success', text: 'Đã đăng bài viết / thông báo thành công!' })
      setTitle('')
      setContent('')
      handleClearPostImage()
      setIsInternal(false)
      setRequireAck(false)
      fetchPosts()
    }
    setSubmittingPost(false)
  }

  const handleDeletePost = async (id: string) => {
    if (!confirm('Bạn có chắc chắn muốn xóa bài viết này?')) return
    const { error } = await supabase.from('posts').delete().eq('id', id)
    if (error) {
      setMessage({ type: 'error', text: `Không thể xóa bài viết: ${error.message}` })
    } else {
      fetchPosts()
      setMessage({ type: 'success', text: 'Đã xóa bài viết.' })
    }
  }

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!docFile) return
    setUploadingDoc(true)
    setMessage(null)

    const fileExt = docFile.name.split('.').pop()
    const fileName = `${Date.now()}.${fileExt}`

    const { error: uploadError } = await supabase.storage
      .from('documents')
      .upload(fileName, docFile)

    if (uploadError) {
      setMessage({ type: 'error', text: `Lỗi tải file lên Storage: ${uploadError.message}` })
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
      setMessage({ type: 'error', text: `Lỗi lưu thông tin tài liệu: ${dbError.message}` })
    } else {
      setMessage({ type: 'success', text: 'Đã tải lên tài liệu mới thành công!' })
      setDocTitle('')
      setDocFile(null)
      fetchDocuments()
    }
    setUploadingDoc(false)
  }

  const handleDeleteDocument = async (id: string) => {
    if (!confirm('Xóa tài liệu này khỏi danh sách?')) return
    const { error } = await supabase.from('documents').delete().eq('id', id)
    if (error) {
      setMessage({ type: 'error', text: `Không thể xóa tài liệu: ${error.message}` })
    } else {
      fetchDocuments()
      setMessage({ type: 'success', text: 'Đã xóa tài liệu.' })
    }
  }

  if (loadingAuth) {
    return (
      <div className="container mx-auto px-4 py-12 text-center text-slate-500">
        Đang kiểm tra quyền quản trị...
      </div>
    )
  }

  // Tính danh sách lớp đã đọc / chưa đọc cho Modal đối soát
  const ackMap = new Map(ackDetails.map((item) => [item.user_id, item.acknowledged_at]))
  const ackedClasses = classAccounts.filter((c) => ackMap.has(c.id))
  const unackedClasses = classAccounts.filter((c) => !ackMap.has(c.id))

  const filteredClasses = classAccounts.filter(
    (c) =>
      c.username.toLowerCase().includes(classSearch.toLowerCase().trim()) ||
      (c.full_name || '').toLowerCase().includes(classSearch.toLowerCase().trim())
  )

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Bảng điều khiển Quản trị CLB KNOB</h1>
        <p className="text-sm text-slate-500">
          Quản lý thông báo, đối soát 45 Chi đoàn và kho tài liệu Đoàn trường THPT Thái Phiên
        </p>
      </div>

      {message && (
        <div
          className={`p-3.5 rounded-lg border flex items-center gap-2 text-sm ${
            message.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-red-50 border-red-200 text-red-600'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{message.text}</span>
        </div>
      )}

      <Tabs defaultValue="posts" className="w-full">
        <TabsList className="grid w-full max-w-xl grid-cols-3">
          <TabsTrigger value="posts">Bài viết & Thông báo</TabsTrigger>
          <TabsTrigger value="classes">45 Chi đoàn ({classAccounts.length})</TabsTrigger>
          <TabsTrigger value="documents">Kho tài liệu</TabsTrigger>
        </TabsList>

        {/* TAB 1: QUẢN LÝ BÀI VIẾT */}
        <TabsContent value="posts" className="space-y-6 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <PlusCircle className="w-5 h-5 text-blue-600" />
                Đăng thông báo / Sự kiện / Tin tức mới
              </CardTitle>
              <CardDescription>
                Ảnh tải lên được tự động tối ưu dung lượng để tiết kiệm lưu trữ và tải nhanh trên điện thoại
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreatePost} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2 space-y-2">
                    <Label htmlFor="title">Tiêu đề bài viết</Label>
                    <Input
                      id="title"
                      placeholder="VD: Thông báo họp Bí thư các Chi đoàn triển khai tháng Thanh niên..."
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Chuyên mục</Label>
                    <Select value={category} onValueChange={(val) => val && setCategory(val)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Chọn chuyên mục" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="announcement">Thông báo Đoàn trường</SelectItem>
                        <SelectItem value="event">Sự kiện CLB KNOB</SelectItem>
                        <SelectItem value="news">Tin tức & Điểm thi đua</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="content">Nội dung chi tiết</Label>
                  <Textarea
                    id="content"
                    rows={6}
                    placeholder="Nhập nội dung thông báo, thời gian, địa điểm, yêu cầu đối với các Chi đoàn..."
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="postImage" className="flex items-center gap-1.5">
                    <ImagePlus className="w-4 h-4 text-blue-600" />
                    <span>Hình ảnh đính kèm (tùy chọn)</span>
                  </Label>
                  <Input
                    ref={postImageInputRef}
                    id="postImage"
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    onChange={handleSelectPostImage}
                    className="cursor-pointer"
                  />

                  {imageSizeInfo && (
                    <p className="text-xs text-emerald-700 font-medium">{imageSizeInfo}</p>
                  )}

                  {postImagePreview && (
                    <div className="relative mt-2 inline-block rounded-lg border border-slate-200 bg-slate-50 p-2">
                      <img
                        src={postImagePreview}
                        alt="Xem trước ảnh đính kèm"
                        className="max-h-56 rounded-md object-contain"
                      />
                      <button
                        type="button"
                        onClick={handleClearPostImage}
                        title="Xóa ảnh đã chọn"
                        className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center shadow hover:bg-red-700"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t">
                  <div className="flex flex-wrap items-center gap-5">
                    <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isInternal}
                        onChange={(e) => setIsInternal(e.target.checked)}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <Lock className="w-4 h-4 text-amber-600" />
                      <span>Thông báo nội bộ (Chỉ Chi đoàn đăng nhập mới thấy)</span>
                    </label>

                    <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={requireAck}
                        onChange={(e) => setRequireAck(e.target.checked)}
                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <CheckSquare className="w-4 h-4 text-emerald-600" />
                      <span>Yêu cầu Chi đoàn bấm &quot;Đã đọc&quot;</span>
                    </label>
                  </div>

                  <Button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-700 text-white shrink-0"
                    disabled={submittingPost}
                  >
                    {submittingPost ? 'Đang đăng...' : 'Đăng bài ngay'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Danh sách bài đã đăng ({posts.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {posts.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  Chưa có bài viết nào. Hãy đăng thông báo đầu tiên ở biểu mẫu phía trên!
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tiêu đề</TableHead>
                      <TableHead>Chế độ</TableHead>
                      <TableHead>Xác nhận đã đọc</TableHead>
                      <TableHead>Ngày đăng</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {posts.map((post) => (
                      <TableRow key={post.id}>
                        <TableCell className="font-medium max-w-xs truncate">
                          <div className="flex items-center gap-2">
                            {post.image_url && (
                              <img
                                src={post.image_url}
                                alt=""
                                className="w-8 h-8 rounded object-cover shrink-0 border"
                              />
                            )}
                            <span className="truncate">{post.title}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {post.is_internal ? (
                            <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">
                              Nội bộ Chi đoàn
                            </Badge>
                          ) : (
                            <Badge variant="outline">Công khai</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">
                          {post.require_ack ? (
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-emerald-700">
                                {post.ack_count || 0} / {classAccounts.length || 45} lớp
                              </span>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleInspectPostAck(post)}
                                className="h-7 px-2 text-xs gap-1 text-blue-700 border-blue-200 hover:bg-blue-50"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Chi tiết
                              </Button>
                            </div>
                          ) : (
                            <span className="text-slate-400">Không yêu cầu</span>
                          )}
                        </TableCell>
                        <TableCell className="text-slate-500 text-sm">
                          {new Date(post.created_at).toLocaleDateString('vi-VN')}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeletePost(post.id)}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: QUẢN LÝ 45 CHI ĐOÀN */}
        <TabsContent value="classes" className="space-y-6 mt-4">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Users className="w-5 h-5 text-blue-600" />
                  Quản lý tài khoản 45 Chi đoàn
                </CardTitle>
                <CardDescription>
                  Cấp lại mật khẩu mặc định (ThaiPhien@2026) nếu Bí thư lớp quên mật khẩu
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  placeholder="Tìm lớp (VD: 10a1, 11a5)..."
                  value={classSearch}
                  onChange={(e) => setClassSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Mã Chi đoàn</TableHead>
                    <TableHead>Tên hiển thị</TableHead>
                    <TableHead>Email nội bộ</TableHead>
                    <TableHead className="text-right">Thao tác</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredClasses.map((cls) => (
                    <TableRow key={cls.id}>
                      <TableCell className="font-bold uppercase text-blue-700">
                        {cls.username}
                      </TableCell>
                      <TableCell>{cls.full_name || `Chi đoàn ${cls.username.toUpperCase()}`}</TableCell>
                      <TableCell className="text-xs text-slate-500">
                        {cls.username}@knob.local
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={resettingUserId === cls.id}
                          onClick={() => handleResetClassPassword(cls)}
                          className="gap-1.5 text-amber-700 border-amber-200 hover:bg-amber-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          {resettingUserId === cls.id ? 'Đang đặt lại...' : 'Reset mật khẩu'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: QUẢN LÝ TÀI LIỆU */}
        <TabsContent value="documents" className="space-y-6 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Upload className="w-5 h-5 text-blue-600" />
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
                    <Select value={docCategory} onValueChange={(val) => val && setDocCategory(val)}>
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
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                  disabled={uploadingDoc}
                >
                  {uploadingDoc ? 'Đang tải lên...' : 'Tải tài liệu lên'}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Tài liệu hiện có ({documents.length})</CardTitle>
            </CardHeader>
            <CardContent>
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
                          <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                          <a
                            href={doc.file_url}
                            target="_blank"
                            rel="noreferrer"
                            className="hover:underline text-blue-700"
                          >
                            {doc.title}
                          </a>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{doc.category}</Badge>
                        </TableCell>
                        <TableCell className="text-slate-500 text-sm">{doc.school_year}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteDocument(doc.id)}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* MODAL CHI TIẾT LỚP ĐÃ ĐỌC / CHƯA ĐỌC */}
      {inspectPost && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-xl border">
            <div className="p-4 border-b flex items-start justify-between gap-4">
              <div>
                <h3 className="font-bold text-slate-900">
                  Thống kê xác nhận tiếp nhận thông báo
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                  {inspectPost.title}
                </p>
              </div>
              <button
                onClick={() => setInspectPost(null)}
                className="text-slate-400 hover:text-slate-700 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-5 flex-1">
              {loadingAckDetails ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  Đang tải danh sách đối soát...
                </p>
              ) : (
                <>
                  {/* Danh sách chưa đọc */}
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold text-red-600 flex items-center justify-between">
                      <span>Chi đoàn CHƯA xác nhận ({unackedClasses.length} lớp)</span>
                    </h4>
                    {unackedClasses.length === 0 ? (
                      <p className="text-xs text-emerald-700 bg-emerald-50 p-2.5 rounded-lg">
                        Tuyệt vời! Toàn bộ 45/45 Chi đoàn đã xác nhận thông báo này.
                      </p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 bg-red-50/60 p-3 rounded-lg border border-red-100">
                        {unackedClasses.map((cls) => (
                          <Badge
                            key={cls.id}
                            variant="outline"
                            className="bg-white text-red-700 border-red-200 uppercase font-semibold"
                          >
                            {cls.username}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Danh sách đã đọc */}
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold text-emerald-700">
                      Chi đoàn ĐÃ xác nhận ({ackedClasses.length} lớp)
                    </h4>
                    {ackedClasses.length === 0 ? (
                      <p className="text-xs text-slate-500">Chưa có Chi đoàn nào xác nhận.</p>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {ackedClasses.map((cls) => {
                          const timeStr = ackMap.get(cls.id)
                          return (
                            <div
                              key={cls.id}
                              className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-200 flex items-center justify-between text-xs"
                            >
                              <span className="font-bold text-emerald-900 uppercase">
                                {cls.username}
                              </span>
                              <span className="text-emerald-700 text-[11px]">
                                {timeStr
                                  ? new Date(timeStr).toLocaleString('vi-VN', {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                      day: '2-digit',
                                      month: '2-digit',
                                    })
                                  : 'Đã đọc'}
                              </span>
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="p-3 border-t bg-slate-50 flex justify-end">
              <Button size="sm" onClick={() => setInspectPost(null)}>
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}