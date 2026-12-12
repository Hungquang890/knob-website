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
  CheckSquare,
  CheckCircle2,
  AlertCircle,
  ImagePlus,
  X,
  Users,
  Eye,
  RotateCcw,
  Search,
  Archive,
  ClipboardCheck,
  Award,
  ExternalLink,
} from 'lucide-react'

interface Post {
  id: string
  title: string
  category: string
  image_url?: string | null
  visibility: 'public' | 'youth_secretary' | 'class' | 'specific_users'
  target_user_ids?: string[]
  is_urgent: boolean
  retention_months: number
  expires_at?: string | null
  is_archived: boolean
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

interface UserProfile {
  id: string
  username: string
  full_name: string
  role: string
}

interface AckRecord {
  user_id: string
  acknowledged_at: string
}

interface TaskItem {
  id: string
  title: string
  description: string
  deadline: string
  max_points: number
  late_penalty: number
  missing_penalty: number
  target_type: 'class' | 'specific_users'
  target_user_ids?: string[]
  created_at: string
}

interface TaskSubmission {
  id: string
  task_id: string
  user_id: string
  note: string | null
  proof_url: string | null
  submitted_at: string
  status: 'on_time' | 'late'
  awarded_points: number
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
  const [nowTimestamp, setNowTimestamp] = useState<number>(0)

  // State quản lý Bài viết / Thông báo / Hỏa tốc
  const [posts, setPosts] = useState<Post[]>([])
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('announcement')
  const [content, setContent] = useState('')
  const [postImage, setPostImage] = useState<File | null>(null)
  const [postImagePreview, setPostImagePreview] = useState<string | null>(null)
  const [imageSizeInfo, setImageSizeInfo] = useState<string | null>(null)
  const postImageInputRef = useRef<HTMLInputElement | null>(null)

  const [visibility, setVisibility] = useState<'public' | 'youth_secretary' | 'class' | 'specific_users'>('public')
  const [selectedTargetIds, setSelectedTargetIds] = useState<string[]>([])
  const [targetSearch, setTargetSearch] = useState('')
  const [isUrgent, setIsUrgent] = useState(false)
  const [retentionMonths, setRetentionMonths] = useState<number>(6)
  const [requireAck, setRequireAck] = useState(false)
  const [submittingPost, setSubmittingPost] = useState(false)

  // State Modal chi tiết đã đọc / chưa đọc
  const [inspectPost, setInspectPost] = useState<Post | null>(null)
  const [ackDetails, setAckDetails] = useState<AckRecord[]>([])
  const [loadingAckDetails, setLoadingAckDetails] = useState(false)

  // State quản lý Nhiệm vụ & Điểm thi đua (Giai đoạn 3)
  const [tasks, setTasks] = useState<TaskItem[]>([])
  const [allSubmissions, setAllSubmissions] = useState<TaskSubmission[]>([])
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDesc, setTaskDesc] = useState('')
  const [taskDeadline, setTaskDeadline] = useState('')
  const [taskMaxPoints, setTaskMaxPoints] = useState<number>(10)
  const [taskLatePenalty, setTaskLatePenalty] = useState<number>(3)
  const [taskMissingPenalty, setTaskMissingPenalty] = useState<number>(5)
  const [submittingTask, setSubmittingTask] = useState(false)
  const [inspectTask, setInspectTask] = useState<TaskItem | null>(null)

  // State quản lý tài khoản (45 Chi đoàn + Bí thư + Cá nhân)
  const [allProfiles, setAllProfiles] = useState<UserProfile[]>([])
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
    setNowTimestamp(Date.now())
  }, [])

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

      if (profile?.role !== 'admin' && profile?.role !== 'youth_secretary') {
        router.push('/')
        return
      }

      setLoadingAuth(false)
      fetchPosts()
      fetchDocuments()
      fetchProfiles()
      fetchTasksAndSubmissions()
    }

    initAdmin()
  }, [supabase, router])

  const fetchPosts = async () => {
    const { data } = await supabase
      .from('posts')
      .select(
        'id, title, category, image_url, visibility, target_user_ids, is_urgent, retention_months, expires_at, is_archived, require_ack, created_at, post_acknowledgments(count)'
      )
      .order('is_urgent', { ascending: false })
      .order('created_at', { ascending: false })

    if (data) {
      const formatted = data.map((p: any) => ({
        ...p,
        ack_count: p.post_acknowledgments?.[0]?.count || 0,
      }))
      setPosts(formatted)
    }
  }

  const fetchTasksAndSubmissions = async () => {
    const { data: tasksData } = await supabase
      .from('tasks')
      .select('*')
      .order('deadline', { ascending: false })
    if (tasksData) setTasks(tasksData as TaskItem[])

    const { data: subsData } = await supabase.from('task_submissions').select('*')
    if (subsData) setAllSubmissions(subsData as TaskSubmission[])
  }

  const fetchDocuments = async () => {
    const { data } = await supabase
      .from('documents')
      .select('id, title, file_url, school_year, category, created_at')
      .order('created_at', { ascending: false })
    if (data) setDocuments(data)
  }

  const fetchProfiles = async () => {
    const { data } = await supabase
      .from('profiles')
      .select('id, username, full_name, role')
      .order('username', { ascending: true })

    if (data) {
      const sorted = [...data].sort((a, b) =>
        a.username.localeCompare(b.username, undefined, { numeric: true })
      )
      setAllProfiles(sorted)
    }
  }

  const classAccounts = allProfiles.filter((p) => p.role === 'class_account')

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!taskDeadline) return
    setSubmittingTask(true)
    setMessage(null)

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
      setMessage({ type: 'error', text: `Lỗi tạo nhiệm vụ: ${error.message}` })
    } else {
      setMessage({
        type: 'success',
        text: 'Đã giao nhiệm vụ mới cho 45 Chi đoàn thành công!',
      })
      setTaskTitle('')
      setTaskDesc('')
      setTaskDeadline('')
      fetchTasksAndSubmissions()
    }
    setSubmittingTask(false)
  }

  const handleDeleteTask = async (id: string) => {
    if (!confirm('Xóa nhiệm vụ này và toàn bộ bài nộp liên quan?')) return
    const { error } = await supabase.from('tasks').delete().eq('id', id)
    if (error) {
      setMessage({ type: 'error', text: `Lỗi xóa nhiệm vụ: ${error.message}` })
    } else {
      fetchTasksAndSubmissions()
      setMessage({ type: 'success', text: 'Đã xóa nhiệm vụ.' })
    }
  }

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

  const handleResetClassPassword = async (cls: UserProfile) => {
    if (
      !confirm(
        `Đặt lại mật khẩu của ${cls.username.toUpperCase()} về mặc định (ThaiPhien@2026)?`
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
        text: `Không thể đặt lại mật khẩu ${cls.username.toUpperCase()}: ${error.message}`,
      })
    } else {
      setMessage({
        type: 'success',
        text: `Đã đặt lại mật khẩu ${cls.username.toUpperCase()} về ThaiPhien@2026 thành công!`,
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

  const toggleTargetUser = (id: string) => {
    setSelectedTargetIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault()
    if (visibility === 'specific_users' && selectedTargetIds.length === 0) {
      setMessage({
        type: 'error',
        text: 'Vui lòng chọn ít nhất 1 Chi đoàn hoặc cá nhân nhận tin!',
      })
      return
    }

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
      visibility,
      target_user_ids: visibility === 'specific_users' ? selectedTargetIds : [],
      is_urgent: isUrgent,
      retention_months: retentionMonths,
      is_internal: visibility !== 'public',
      require_ack: requireAck,
    })

    if (error) {
      setMessage({ type: 'error', text: `Lỗi đăng bài: ${error.message}` })
    } else {
      let pushInfo = ''
      if (isUrgent) {
        try {
          const pushRes = await fetch('/api/push/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: title.trim(),
              content: content.trim(),
              visibility,
              targetUserIds: visibility === 'specific_users' ? selectedTargetIds : [],
            }),
          })
          const pushData = await pushRes.json()
          if (pushRes.ok) {
            pushInfo = ` (Đã gửi thông báo đẩy tới ${pushData.sent || 0} thiết bị)`
          }
        } catch {
          // Bỏ qua nếu lỗi mạng push
        }
      }

      setMessage({
        type: 'success',
        text: isUrgent
          ? `Đã phát THÔNG BÁO HỎA TỐC thành công!${pushInfo}`
          : 'Đã đăng bài viết / thông báo thành công!',
      })
      setTitle('')
      setContent('')
      handleClearPostImage()
      setVisibility('public')
      setSelectedTargetIds([])
      setIsUrgent(false)
      setRetentionMonths(6)
      setRequireAck(false)
      fetchPosts()
    }
    setSubmittingPost(false)
  }

  const handleToggleArchive = async (post: Post) => {
    const nextArchived = !post.is_archived
    const { error } = await supabase
      .from('posts')
      .update({ is_archived: nextArchived })
      .eq('id', post.id)

    if (error) {
      setMessage({ type: 'error', text: `Lỗi cập nhật lưu trữ: ${error.message}` })
    } else {
      fetchPosts()
      setMessage({
        type: 'success',
        text: nextArchived
          ? 'Đã chuyển bài viết vào Kho lưu trữ.'
          : 'Đã khôi phục bài viết lên Bảng tin chính.',
      })
    }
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

  const isPostArchived = (post: Post) =>
    post.is_archived ||
    (post.expires_at && nowTimestamp > 0
      ? new Date(post.expires_at).getTime() < nowTimestamp
      : false)

  const getVisibilityLabel = (post: Post) => {
    switch (post.visibility) {
      case 'youth_secretary':
        return <Badge className="bg-indigo-100 text-indigo-800">Bí thư Đoàn trường</Badge>
      case 'class':
        return <Badge className="bg-amber-100 text-amber-800">45 Chi đoàn</Badge>
      case 'specific_users':
        return (
          <Badge className="bg-teal-100 text-teal-800">
            Chỉ định ({post.target_user_ids?.length || 0})
          </Badge>
        )
      default:
        return <Badge variant="outline">Công khai</Badge>
    }
  }

  const targetPoolForInspect =
    inspectPost?.visibility === 'specific_users' && inspectPost.target_user_ids?.length
      ? allProfiles.filter((u) => inspectPost.target_user_ids?.includes(u.id))
      : classAccounts

  const ackMap = new Map(ackDetails.map((item) => [item.user_id, item.acknowledged_at]))
  const ackedClasses = targetPoolForInspect.filter((c) => ackMap.has(c.id))
  const unackedClasses = targetPoolForInspect.filter((c) => !ackMap.has(c.id))

  // Tính bảng tổng hợp điểm thi đua tự động cho 45 Chi đoàn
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

  const filteredClasses = classAccounts.filter(
    (c) =>
      c.username.toLowerCase().includes(classSearch.toLowerCase().trim()) ||
      (c.full_name || '').toLowerCase().includes(classSearch.toLowerCase().trim())
  )

  const selectableTargets = allProfiles.filter(
    (u) =>
      u.role !== 'admin' &&
      (u.username.toLowerCase().includes(targetSearch.toLowerCase().trim()) ||
        (u.full_name || '').toLowerCase().includes(targetSearch.toLowerCase().trim()))
  )

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Quản trị Văn học điện tử Đoàn Thanh niên
        </h1>
        <p className="text-sm text-slate-500">
          Phát thông báo hỏa tốc, giao nhiệm vụ chấm điểm tự động và quản lý 45 Chi đoàn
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
        <TabsList className="grid w-full max-w-2xl grid-cols-4">
          <TabsTrigger value="posts">Thông báo & Hỏa tốc</TabsTrigger>
          <TabsTrigger value="tasks">Nhiệm vụ & Thi đua</TabsTrigger>
          <TabsTrigger value="classes">45 Chi đoàn</TabsTrigger>
          <TabsTrigger value="documents">Kho tài liệu</TabsTrigger>
        </TabsList>

        {/* TAB 1: QUẢN LÝ BÀI VIẾT & THÔNG BÁO HỎA TỐC */}
        <TabsContent value="posts" className="space-y-6 mt-4">
          <Card className={isUrgent ? 'border-red-400 bg-red-50/30' : ''}>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <PlusCircle className={`w-5 h-5 ${isUrgent ? 'text-red-600' : 'text-blue-600'}`} />
                Soạn thông báo / Tin tức mới
              </CardTitle>
              <CardDescription>
                Chọn đúng đối tượng được phép xem, thời hạn lưu trữ (3–6 tháng) hoặc bật chế độ Hỏa tốc
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreatePost} className="space-y-4">
                <div className="p-3.5 rounded-lg border border-red-200 bg-red-50/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <label className="flex items-start sm:items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isUrgent}
                      onChange={(e) => {
                        setIsUrgent(e.target.checked)
                        if (e.target.checked) setRequireAck(true)
                      }}
                      className="mt-1 sm:mt-0 rounded border-red-400 text-red-600 focus:ring-red-500"
                    />
                    <div>
                      <span className="font-bold text-red-700 text-sm flex items-center gap-1.5">
                        <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-red-600 text-white text-xs font-extrabold">
                          !
                        </span>
                        GỬI THÔNG BÁO HỎA TỐC
                      </span>
                      <p className="text-xs text-red-600 mt-0.5">
                        Ghim lên đầu trang với nền đỏ cảnh báo, phát chuông báo hiệu, đẩy thông báo về điện thoại và tự động yêu cầu xác nhận đọc
                      </p>
                    </div>
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="md:col-span-2 space-y-2">
                    <Label htmlFor="title">Tiêu đề ngắn gọn, rõ ràng</Label>
                    <Input
                      id="title"
                      placeholder="VD: [HỎA TỐC] Triệu tập Bí thư 45 Chi đoàn họp gấp..."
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
                        <SelectItem value="event">Sự kiện & Hoạt động</SelectItem>
                        <SelectItem value="news">Tin tức & Điểm thi đua</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Lưu trữ ngắn hạn</Label>
                    <Select
                      value={String(retentionMonths)}
                      onValueChange={(val) => val && setRetentionMonths(Number(val))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="3">3 tháng (Tự lưu trữ)</SelectItem>
                        <SelectItem value="6">6 tháng (Tự lưu trữ)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                    <div className="space-y-1.5">
                      <Label>Đối tượng được phép xem (Phân quyền bảo mật)</Label>
                      <Select
                        value={visibility}
                        onValueChange={(val) =>
                          val &&
                          setVisibility(
                            val as 'public' | 'youth_secretary' | 'class' | 'specific_users'
                          )
                        }
                      >
                        <SelectTrigger className="bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="public">1. Công khai (Tất cả mọi người)</SelectItem>
                          <SelectItem value="youth_secretary">2. Chỉ Bí thư Đoàn trường & Admin</SelectItem>
                          <SelectItem value="class">3. Toàn bộ Lớp / 45 Chi đoàn</SelectItem>
                          <SelectItem value="specific_users">4. Chi đoàn / Cá nhân được chỉ định</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <p className="text-xs text-slate-500">
                      Hệ thống khóa quyền trực tiếp ở cơ sở dữ liệu (RLS) — người ngoài nhóm được chọn không thể truy cập nội dung này.
                    </p>
                  </div>

                  {visibility === 'specific_users' && (
                    <div className="space-y-2 pt-2 border-t">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <Label className="text-xs font-semibold text-teal-800">
                          Chọn Chi đoàn / Cá nhân được phép nhận ({selectedTargetIds.length} đã chọn)
                        </Label>
                        <Input
                          placeholder="Lọc nhanh tên lớp / tài khoản..."
                          value={targetSearch}
                          onChange={(e) => setTargetSearch(e.target.value)}
                          className="h-8 text-xs sm:w-56 bg-white"
                        />
                      </div>

                      <div className="max-h-40 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-2 bg-white rounded-md border">
                        {selectableTargets.map((u) => {
                          const checked = selectedTargetIds.includes(u.id)
                          return (
                            <label
                              key={u.id}
                              className={`flex items-center gap-1.5 px-2 py-1 rounded text-xs cursor-pointer border ${
                                checked
                                  ? 'bg-teal-50 border-teal-400 text-teal-900 font-semibold'
                                  : 'border-transparent hover:bg-slate-50 text-slate-700'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleTargetUser(u.id)}
                                className="rounded text-teal-600"
                              />
                              <span className="truncate uppercase">{u.username}</span>
                            </label>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="content">Nội dung cụ thể & Yêu cầu thực hiện (nếu có)</Label>
                  <Textarea
                    id="content"
                    rows={5}
                    placeholder="Nhập nội dung thông báo, thời gian, địa điểm, yêu cầu cụ thể đối với người nhận..."
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="postImage" className="flex items-center gap-1.5">
                    <ImagePlus className="w-4 h-4 text-blue-600" />
                    <span>Hình ảnh / Công văn đính kèm (tùy chọn)</span>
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
                  <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={requireAck}
                      onChange={(e) => setRequireAck(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <CheckSquare className="w-4 h-4 text-emerald-600" />
                    <span>Yêu cầu người nhận bấm &quot;Xác nhận đã đọc&quot;</span>
                  </label>

                  <Button
                    type="submit"
                    className={
                      isUrgent
                        ? 'bg-red-600 hover:bg-red-700 text-white shrink-0 font-semibold'
                        : 'bg-blue-600 hover:bg-blue-700 text-white shrink-0'
                    }
                    disabled={submittingPost}
                  >
                    {submittingPost
                      ? 'Đang gửi...'
                      : isUrgent
                        ? '(!) Phát Thông báo Hỏa tốc'
                        : 'Đăng thông báo'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Danh sách thông báo đã đăng ({posts.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {posts.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">
                  Chưa có bài viết nào.
                </p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tiêu đề</TableHead>
                      <TableHead>Đối tượng xem</TableHead>
                      <TableHead>Xác nhận đọc</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {posts.map((post) => {
                      const archived = isPostArchived(post)
                      const targetTotal =
                        post.visibility === 'specific_users' && post.target_user_ids?.length
                          ? post.target_user_ids.length
                          : classAccounts.length || 45

                      return (
                        <TableRow key={post.id} className={post.is_urgent ? 'bg-red-50/50' : ''}>
                          <TableCell className="font-medium max-w-xs">
                            <div className="flex items-center gap-2">
                              {post.is_urgent && (
                                <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-red-600 text-white text-xs font-bold shrink-0">
                                  !
                                </span>
                              )}
                              <span className="truncate">{post.title}</span>
                            </div>
                          </TableCell>
                          <TableCell>{getVisibilityLabel(post)}</TableCell>
                          <TableCell className="text-sm">
                            {post.require_ack ? (
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-emerald-700">
                                  {post.ack_count || 0} / {targetTotal}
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
                          <TableCell className="text-xs">
                            {archived ? (
                              <Badge variant="secondary">Đã lưu trữ</Badge>
                            ) : (
                              <span className="text-slate-500">
                                {new Date(post.created_at).toLocaleDateString('vi-VN')} ({post.retention_months}T)
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-right space-x-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleToggleArchive(post)}
                              title={archived ? 'Khôi phục lên trang chủ' : 'Chuyển vào lưu trữ'}
                              className="text-slate-600 hover:text-blue-600"
                            >
                              <Archive className="w-4 h-4" />
                            </Button>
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
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: GIAO NHIỆM VỤ & TỰ ĐỘNG TRỪ ĐIỂM THI ĐUA */}
        <TabsContent value="tasks" className="space-y-6 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <ClipboardCheck className="w-5 h-5 text-blue-600" />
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

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-3.5 rounded-lg bg-slate-50 border">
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
                    <Label className="text-xs text-red-600 font-semibold">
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
                  <Label htmlFor="taskDesc">Yêu cầu cụ thể & Hướng dẫn nộp minh chứng</Label>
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
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  {submittingTask ? 'Đang giao...' : 'Giao nhiệm vụ cho 45 Chi đoàn'}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* Danh sách nhiệm vụ đã giao */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Danh sách nhiệm vụ đã giao ({tasks.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {tasks.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">Chưa có nhiệm vụ nào.</p>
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
                      const taskSubs = allSubmissions.filter((s) => s.task_id === task.id)
                      const isOverdue =
                        nowTimestamp > 0 && new Date(task.deadline).getTime() < nowTimestamp

                      return (
                        <TableRow key={task.id}>
                          <TableCell className="font-medium max-w-xs">{task.title}</TableCell>
                          <TableCell className="text-xs">
                            <span className={isOverdue ? 'text-red-600 font-semibold' : ''}>
                              {new Date(task.deadline).toLocaleString('vi-VN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                              })}
                            </span>
                          </TableCell>
                          <TableCell className="text-xs space-x-1">
                            <Badge className="bg-emerald-100 text-emerald-800">+{task.max_points}đ</Badge>
                            <Badge className="bg-amber-100 text-amber-800">-{task.late_penalty}đ</Badge>
                            <Badge className="bg-red-100 text-red-800">-{task.missing_penalty}đ</Badge>
                          </TableCell>
                          <TableCell>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setInspectTask(task)}
                              className="h-7 px-2 text-xs gap-1 text-blue-700 border-blue-200"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              {taskSubs.length} / {classAccounts.length || 45} lớp
                            </Button>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteTask(task.id)}
                              className="text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {/* Bảng tổng hợp điểm thi đua tự động 45 Chi đoàn */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-600" />
                Bảng tổng hợp điểm thi đua tự động (45 Chi đoàn)
              </CardTitle>
              <CardDescription>
                Tự động tổng hợp điểm đúng hạn, trừ điểm nộp muộn và trừ điểm quá hạn chưa nộp trên toàn bộ nhiệm vụ
              </CardDescription>
            </CardHeader>
            <CardContent>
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
                      <TableCell className="font-bold uppercase text-blue-700">
                        {row.username}
                      </TableCell>
                      <TableCell className="text-center text-emerald-700 font-semibold">
                        {row.onTimeCount}
                      </TableCell>
                      <TableCell className="text-center text-amber-600 font-semibold">
                        {row.lateCount}
                      </TableCell>
                      <TableCell className="text-center text-red-600 font-semibold">
                        {row.missingCount}
                      </TableCell>
                      <TableCell className="text-right font-extrabold">
                        <span className={row.score < 0 ? 'text-red-600' : 'text-slate-900'}>
                          {row.score > 0 ? `+${row.score}` : row.score} đ
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: QUẢN LÝ 45 CHI ĐOÀN */}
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
                      <TableCell>
                        {cls.full_name || `Chi đoàn ${cls.username.toUpperCase()}`}
                      </TableCell>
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

        {/* TAB 4: QUẢN LÝ TÀI LIỆU */}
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

      {/* MODAL CHI TIẾT ĐỐI TƯỢNG ĐÃ ĐỌC / CHƯA ĐỌC */}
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
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold text-red-600">
                      CHƯA xác nhận ({unackedClasses.length})
                    </h4>
                    {unackedClasses.length === 0 ? (
                      <p className="text-xs text-emerald-700 bg-emerald-50 p-2.5 rounded-lg">
                        Tuyệt vời! Toàn bộ đối tượng nhận tin đã xác nhận thông báo này.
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

                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold text-emerald-700">
                      ĐÃ xác nhận ({ackedClasses.length})
                    </h4>
                    {ackedClasses.length === 0 ? (
                      <p className="text-xs text-slate-500">Chưa có đơn vị/cá nhân nào xác nhận.</p>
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

      {/* MODAL CHI TIẾT MINH CHỨNG & TRỪ ĐIỂM TỪNG CHI ĐOÀN CHO NHIỆM VỤ */}
      {inspectTask && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[85vh] flex flex-col shadow-xl border">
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
                        <TableCell className="font-bold uppercase text-blue-700">
                          {cls.username}
                        </TableCell>
                        <TableCell className="text-xs">
                          {sub?.status === 'on_time' ? (
                            <Badge className="bg-emerald-100 text-emerald-800">Đúng hạn</Badge>
                          ) : sub?.status === 'late' ? (
                            <Badge className="bg-amber-100 text-amber-800">Nộp muộn</Badge>
                          ) : isOverdue ? (
                            <Badge className="bg-red-100 text-red-700">Quá hạn chưa nộp</Badge>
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
                                  className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"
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
                            <span className="text-emerald-700">+{sub.awarded_points}đ</span>
                          ) : isOverdue ? (
                            <span className="text-red-600">-{inspectTask.missing_penalty}đ</span>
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