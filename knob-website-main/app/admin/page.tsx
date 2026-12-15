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
  KeyRound,
  Search,
  Archive,
  ClipboardCheck,
  Award,
  ExternalLink,
  ShieldCheck,
  Flame,
  Send,
  UserCog,
  UserPlus,
} from 'lucide-react'

type UserRole =
  | 'admin'
  | 'youth_secretary'
  | 'standing_committee'
  | 'red_flag'
  | 'class_account'

const ROLE_CONFIG: Record<
  UserRole,
  { label: string; badgeClass: string; desc: string }
> = {
  admin: {
    label: 'Quản trị viên Hệ thống',
    badgeClass: 'bg-purple-100 text-purple-800 border-purple-200',
    desc: 'Toàn quyền hệ thống, cấp/xóa tài khoản, phân quyền nhân sự, xóa dữ liệu & reset mật khẩu',
  },
  youth_secretary: {
    label: 'Bí thư / Phó Bí thư Đoàn trường',
    badgeClass: 'bg-indigo-100 text-indigo-800 border-indigo-200',
    desc: 'Phát thông báo hỏa tốc, ban hành văn bản, giao nhiệm vụ & quản lý nhân sự',
  },
  standing_committee: {
    label: 'Ban Thường vụ / BCH Đoàn',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
    desc: 'Đăng bản tin hoạt động, giao nhiệm vụ & theo dõi đối soát Chi đoàn',
  },
  red_flag: {
    label: 'Ban Thi đua / Cờ đỏ',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    desc: 'Kiểm tra tiến độ nộp bài, đối soát minh chứng & tổng hợp điểm thi đua',
  },
  class_account: {
    label: 'Chi đoàn trực thuộc',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    desc: 'Tiếp nhận văn bản, xác nhận đã đọc & nộp minh chứng nhiệm vụ lớp',
  },
}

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
  role: UserRole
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
  const [currentUserId, setCurrentUserId] = useState<string>('')
  const [currentUserRole, setCurrentUserRole] = useState<UserRole>('admin')
  const [adminName, setAdminName] = useState<string>('Ban Quản Trị Đoàn Trường')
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

  const [visibility, setVisibility] = useState<
    'public' | 'youth_secretary' | 'class' | 'specific_users'
  >('public')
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

  // State quản lý Nhiệm vụ & Điểm thi đua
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

  // State quản lý tài khoản & Phân quyền
  const [allProfiles, setAllProfiles] = useState<UserProfile[]>([])
  const [classSearch, setClassSearch] = useState('')
  const [roleSearch, setRoleSearch] = useState('')
  const [updatingRoleUserId, setUpdatingRoleUserId] = useState<string | null>(null)
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null)

  // State Modal Đặt lại mật khẩu cho toàn bộ tài khoản
  const [resetTargetUser, setResetTargetUser] = useState<UserProfile | null>(null)
  const [resetPasswordInput, setResetPasswordInput] = useState<string>('ThaiPhien@2026')
  const [submittingReset, setSubmittingReset] = useState<boolean>(false)

  // State Form tạo tài khoản mới
  const [newUsername, setNewUsername] = useState('')
  const [newFullName, setNewFullName] = useState('')
  const [newPassword, setNewPassword] = useState('ThaiPhien@2026')
  const [newUserRole, setNewUserRole] = useState<UserRole>('class_account')
  const [creatingUser, setCreatingUser] = useState(false)

  // State quản lý Tài liệu (Tự động điền năm học trong useEffect)
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [docTitle, setDocTitle] = useState('')
  const [docSchoolYear, setDocSchoolYear] = useState('')
  const [docCategory, setDocCategory] = useState('Biểu mẫu')
  const [docFile, setDocFile] = useState<File | null>(null)
  const [uploadingDoc, setUploadingDoc] = useState(false)

  const [message, setMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  useEffect(() => {
    const now = new Date()
    setNowTimestamp(now.getTime())
    const startYear = now.getMonth() + 1 >= 8 ? now.getFullYear() : now.getFullYear() - 1
    setDocSchoolYear(`${startYear}-${startYear + 1}`)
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
        .select('role, full_name')
        .eq('id', user.id)
        .single()

      const allowedRoles: UserRole[] = [
        'admin',
        'youth_secretary',
        'standing_committee',
        'red_flag',
      ]

      if (!profile || !allowedRoles.includes(profile.role as UserRole)) {
        router.push('/')
        return
      }

      setCurrentUserId(user.id)
      setCurrentUserRole(profile.role as UserRole)
      if (profile.full_name) {
        setAdminName(profile.full_name)
      }

      setLoadingAuth(false)
      fetchPosts()
      fetchDocuments()
      fetchProfiles()
      fetchTasksAndSubmissions()
    }

    initAdmin()
  }, [supabase, router])

  // Ma trận quyền hạn theo vai trò
  const permissions = {
    canPublishPosts: ['admin', 'youth_secretary', 'standing_committee'].includes(
      currentUserRole
    ),
    canSendUrgent: ['admin', 'youth_secretary'].includes(currentUserRole),
    canDeleteContent: ['admin', 'youth_secretary'].includes(currentUserRole),
    canCreateTasks: ['admin', 'youth_secretary', 'standing_committee'].includes(
      currentUserRole
    ),
    canCreateUsers: currentUserRole === 'admin',
    canDeleteUsers: currentUserRole === 'admin',
    canResetPasswords: currentUserRole === 'admin',
    canManageRoles: ['admin', 'youth_secretary'].includes(currentUserRole),
  }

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
        (a.username || '').localeCompare(b.username || '', undefined, { numeric: true })
      )
      setAllProfiles(sorted as UserProfile[])
    }
  }

  const classAccounts = allProfiles.filter((p) => p.role === 'class_account')

  // Chọn nhanh theo nhóm Khối (10, 11, 12) hoặc Cán bộ Đoàn
  const selectTargetGroup = (group: '10' | '11' | '12' | 'staff' | 'clear') => {
    if (group === 'clear') {
      setSelectedTargetIds([])
      return
    }
    if (group === 'staff') {
      const ids = allProfiles
        .filter((u) =>
          ['youth_secretary', 'standing_committee', 'red_flag'].includes(u.role)
        )
        .map((u) => u.id)
      setSelectedTargetIds((prev) => Array.from(new Set([...prev, ...ids])))
      return
    }
    const gradeIds = classAccounts
      .filter((c) => (c.username || '').toLowerCase().startsWith(group))
      .map((c) => c.id)
    setSelectedTargetIds((prev) => Array.from(new Set([...prev, ...gradeIds])))
  }

  const handleUsernameInput = (val: string) => {
    const cleaned = val.toLowerCase().replace(/[^a-z0-9._-]/g, '')
    setNewUsername(cleaned)
    if (/^(10|11|12)[a-z]\d{1,2}$/i.test(cleaned) && !newFullName) {
      setNewFullName(`Chi đoàn ${cleaned.toUpperCase()}`)
    }
  }

  const handleCreateNewUser = async (e: React.FormEvent) => {
    e.preventDefault()
    if (creatingUser || !permissions.canCreateUsers) return

    const cleanUsername = newUsername.trim().toLowerCase()
    if (cleanUsername.length < 2) {
      setMessage({
        type: 'error',
        text: 'Tên đăng nhập phải có ít nhất 2 ký tự không dấu.',
      })
      return
    }

    setCreatingUser(true)
    setMessage(null)

    try {
      const res = await fetch('/api/admin/create-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: cleanUsername,
          fullName: newFullName.trim() || cleanUsername.toUpperCase(),
          password: newPassword.trim(),
          role: newUserRole,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        setMessage({
          type: 'error',
          text: data.error || 'Không thể tạo tài khoản mới.',
        })
      } else {
        setMessage({
          type: 'success',
          text: `Đã cấp tài khoản "${data.user.username.toUpperCase()}" (${ROLE_CONFIG[newUserRole].label}) thành công!`,
        })
        setNewUsername('')
        setNewFullName('')
        setNewPassword('ThaiPhien@2026')
        setNewUserRole('class_account')
        await fetchProfiles()
      }
    } catch {
      setMessage({
        type: 'error',
        text: 'Không thể kết nối tới API tạo tài khoản. Vui lòng kiểm tra mạng hoặc server.',
      })
    } finally {
      setCreatingUser(false)
    }
  }

  const openResetPasswordModal = (user: UserProfile) => {
    setResetTargetUser(user)
    setResetPasswordInput('ThaiPhien@2026')
  }

  const handleConfirmResetPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!resetTargetUser || submittingReset || !permissions.canResetPasswords) return

    if (resetPasswordInput.trim().length < 6) {
      setMessage({
        type: 'error',
        text: 'Mật khẩu mới phải có tối thiểu 6 ký tự.',
      })
      return
    }

    setSubmittingReset(true)
    setMessage(null)

    try {
      const res = await fetch('/api/admin/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: resetTargetUser.id,
          newPassword: resetPasswordInput.trim(),
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        setMessage({
          type: 'error',
          text: data.error || 'Không thể đặt lại mật khẩu.',
        })
      } else {
        setMessage({
          type: 'success',
          text: `Đã đặt lại mật khẩu mới cho "${resetTargetUser.username.toUpperCase()}" thành "${resetPasswordInput.trim()}"! Nhắc người dùng tự đổi lại mật khẩu tại trang /change-password sau khi đăng nhập.`,
        })
        setResetTargetUser(null)
      }
    } catch {
      setMessage({
        type: 'error',
        text: 'Lỗi kết nối máy chủ khi đặt lại mật khẩu.',
      })
    } finally {
      setSubmittingReset(false)
    }
  }

  const handleDeleteUser = async (user: UserProfile) => {
    if (!permissions.canDeleteUsers) {
      setMessage({
        type: 'error',
        text: 'Chỉ Quản trị viên Hệ thống (Admin) mới có quyền xóa tài khoản.',
      })
      return
    }
    if (user.id === currentUserId) {
      setMessage({
        type: 'error',
        text: 'Bạn không thể tự xóa tài khoản của chính mình.',
      })
      return
    }

    if (
      !confirm(
        `CẢNH BÁO: Bạn có chắc chắn muốn XÓA VĨNH VIỄN tài khoản "${user.username.toUpperCase()}" (${user.full_name || 'Chưa đặt tên'})?\nThao tác này không thể hoàn tác!`
      )
    ) {
      return
    }

    setDeletingUserId(user.id)
    setMessage(null)

    try {
      const res = await fetch('/api/admin/delete-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id }),
      })

      const data = await res.json()

      if (!res.ok) {
        setMessage({
          type: 'error',
          text: data.error || 'Không thể xóa tài khoản.',
        })
      } else {
        setMessage({
          type: 'success',
          text: `Đã xóa vĩnh viễn tài khoản "${user.username.toUpperCase()}" khỏi hệ thống.`,
        })
        await fetchProfiles()
      }
    } catch {
      setMessage({
        type: 'error',
        text: 'Lỗi kết nối máy chủ khi xóa tài khoản.',
      })
    } finally {
      setDeletingUserId(null)
    }
  }

  const handleUpdateUserRole = async (user: UserProfile, newRole: UserRole) => {
    if (user.id === currentUserId) {
      setMessage({
        type: 'error',
        text: 'Bạn không thể tự thay đổi vai trò của chính mình.',
      })
      return
    }
    if (newRole === 'admin' && currentUserRole !== 'admin') {
      setMessage({
        type: 'error',
        text: 'Chỉ Quản trị viên Hệ thống (Admin) mới có thể cấp quyền Admin.',
      })
      return
    }

    setUpdatingRoleUserId(user.id)
    setMessage(null)

    const { error } = await supabase.rpc('admin_update_user_role', {
      target_user_id: user.id,
      new_role: newRole,
    })

    if (error) {
      setMessage({
        type: 'error',
        text: `Lỗi cập nhật vai trò ${user.username.toUpperCase()}: ${error.message}`,
      })
    } else {
      setMessage({
        type: 'success',
        text: `Đã chuyển tài khoản ${user.username.toUpperCase()} sang vai trò "${ROLE_CONFIG[newRole].label}"!`,
      })
      fetchProfiles()
    }
    setUpdatingRoleUserId(null)
  }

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
        text: 'Đã giao nhiệm vụ mới cho các Chi đoàn thành công!',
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
      is_urgent: permissions.canSendUrgent ? isUrgent : false,
      retention_months: retentionMonths,
      is_internal: visibility !== 'public',
      require_ack: requireAck,
    })

    if (error) {
      setMessage({ type: 'error', text: `Lỗi đăng bài: ${error.message}` })
    } else {
      let pushInfo = ''
      if (isUrgent && permissions.canSendUrgent) {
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
        text:
          isUrgent && permissions.canSendUrgent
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
      setMessage({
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
      setMessage({
        type: 'error',
        text: `Lỗi lưu thông tin tài liệu: ${dbError.message}`,
      })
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
      <div className="container mx-auto px-4 py-16 text-center text-slate-500">
        Đang kiểm tra phân quyền Đoàn trường THPT Thái Phiên...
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
        return (
          <Badge className="bg-indigo-100 text-indigo-800 hover:bg-indigo-100">
            Ban Chấp hành Đoàn
          </Badge>
        )
      case 'class':
        return (
          <Badge className="bg-sky-100 text-sky-900 hover:bg-sky-100">
            45 Chi đoàn
          </Badge>
        )
      case 'specific_users':
        return (
          <Badge className="bg-teal-100 text-teal-800 hover:bg-teal-100">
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

  const filteredRoleProfiles = allProfiles.filter(
    (u) =>
      u.username.toLowerCase().includes(roleSearch.toLowerCase().trim()) ||
      (u.full_name || '').toLowerCase().includes(roleSearch.toLowerCase().trim()) ||
      (ROLE_CONFIG[u.role]?.label || '')
        .toLowerCase()
        .includes(roleSearch.toLowerCase().trim())
  )

  const selectableTargets = allProfiles.filter(
    (u) =>
      u.role !== 'admin' &&
      (u.username.toLowerCase().includes(targetSearch.toLowerCase().trim()) ||
        (u.full_name || '').toLowerCase().includes(targetSearch.toLowerCase().trim()))
  )

  const urgentCount = posts.filter((p) => p.is_urgent && !isPostArchived(p)).length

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
      <div className="container mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6 max-w-5xl space-y-6">
        {/* BANNER TRUNG TÂM ĐIỀU HÀNH ĐOÀN TRƯỜNG THPT THÁI PHIÊN (ẢNH MÙA LÁ BÀNG ĐỎ SÁNG RÕ) */}
        <section className="relative overflow-hidden rounded-3xl bg-[#002855] text-white shadow-xl border border-amber-400/30">
          <img
            src="/school/red-leaves.jpg"
            alt="Mùa lá bàng đỏ sân trường THPT Thái Phiên"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#001836]/82 via-[#002E63]/68 to-[#004A8F]/62" />
          <div className="absolute inset-y-0 left-0 w-1.5 sm:w-2 bg-gradient-to-b from-[#C8102E] via-[#F59E0B] to-[#0054A6]" />

          <div className="relative p-5 sm:p-7 pl-6 sm:pl-9">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#C8102E] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white border border-red-400/40 shadow-xs">
                  <Flame className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />
                  <span>TRUNG TÂM ĐIỀU HÀNH • THPT THÁI PHIÊN 1960</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight drop-shadow-sm">
                  Quản trị Văn học Điện tử{' '}
                  <span className="text-amber-300">Đoàn Thanh niên</span>
                </h1>
                <p className="text-xs sm:text-sm text-white/95 drop-shadow-xs">
                  {ROLE_CONFIG[currentUserRole]?.desc}
                </p>
              </div>

              <div className="flex items-center gap-2.5 bg-[#001836]/75 backdrop-blur-md border border-amber-300/45 rounded-2xl px-4 py-3 shrink-0 shadow-sm">
                <ShieldCheck className="w-5 h-5 text-amber-300 shrink-0" />
                <div>
                  <p className="text-[11px] text-amber-200 font-bold">
                    {ROLE_CONFIG[currentUserRole]?.label}
                  </p>
                  <p className="text-xs font-extrabold text-white">{adminName}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 mt-5">
              <div className="rounded-2xl bg-[#001836]/75 backdrop-blur-md border border-white/25 p-3 shadow-sm">
                <p className="text-[11px] text-sky-200 font-semibold">Văn bản & Bản tin</p>
                <p className="text-xl sm:text-2xl font-black mt-0.5">{posts.length}</p>
              </div>
              <div className="rounded-2xl bg-[#9B0D24]/80 backdrop-blur-md border border-red-300/45 p-3 shadow-sm">
                <p className="text-[11px] text-red-100 font-semibold">Thông báo Hỏa tốc</p>
                <p className="text-xl sm:text-2xl font-black mt-0.5">{urgentCount}</p>
              </div>
              <div className="rounded-2xl bg-[#001836]/75 backdrop-blur-md border border-white/25 p-3 shadow-sm">
                <p className="text-[11px] text-sky-200 font-semibold">Nhiệm vụ thi đua</p>
                <p className="text-xl sm:text-2xl font-black mt-0.5">{tasks.length}</p>
              </div>
              <div className="rounded-2xl bg-[#001836]/75 backdrop-blur-md border border-amber-300/40 p-3 shadow-sm">
                <p className="text-[11px] text-amber-200 font-semibold">Chi đoàn trực thuộc</p>
                <p className="text-xl sm:text-2xl font-black mt-0.5">
                  {classAccounts.length || 45}
                </p>
              </div>
            </div>
          </div>
        </section>

        {message && (
          <div
            className={`p-3.5 rounded-xl border flex items-center gap-2.5 text-sm shadow-xs ${
              message.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-[#C8102E]'
            }`}
          >
            {message.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-[#C8102E]" />
            )}
            <span className="font-medium">{message.text}</span>
          </div>
        )}

        <Tabs
          defaultValue={currentUserRole === 'red_flag' ? 'tasks' : 'posts'}
          className="w-full"
        >
          <TabsList className="flex w-full overflow-x-auto sm:grid sm:grid-cols-5 !h-auto min-h-11 p-1.5 bg-white/95 backdrop-blur-md border border-slate-200 rounded-2xl shadow-xs gap-1.5 justify-start sm:justify-center">
            <TabsTrigger
              value="posts"
              className="shrink-0 px-3 py-2 text-xs font-bold data-[state=active]:bg-[#003A70] data-[state=active]:text-white rounded-xl whitespace-nowrap"
            >
              Thông báo & Hỏa tốc
            </TabsTrigger>
            <TabsTrigger
              value="tasks"
              className="shrink-0 px-3 py-2 text-xs font-bold data-[state=active]:bg-[#003A70] data-[state=active]:text-white rounded-xl whitespace-nowrap"
            >
              Nhiệm vụ & Thi đua
            </TabsTrigger>
            <TabsTrigger
              value="classes"
              className="shrink-0 px-3 py-2 text-xs font-bold data-[state=active]:bg-[#003A70] data-[state=active]:text-white rounded-xl whitespace-nowrap"
            >
              Chi đoàn ({classAccounts.length || 45})
            </TabsTrigger>
            <TabsTrigger
              value="documents"
              className="shrink-0 px-3 py-2 text-xs font-bold data-[state=active]:bg-[#003A70] data-[state=active]:text-white rounded-xl whitespace-nowrap"
            >
              Kho tài liệu
            </TabsTrigger>
            <TabsTrigger
              value="roles"
              className="shrink-0 px-3 py-2 text-xs font-bold data-[state=active]:bg-[#003A70] data-[state=active]:text-white rounded-xl whitespace-nowrap"
            >
              Phân quyền & Nhân sự
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: QUẢN LÝ BÀI VIẾT & THÔNG BÁO HỎA TỐC */}
          <TabsContent value="posts" className="space-y-6 mt-4">
            {permissions.canPublishPosts && (
              <Card
                className={
                  isUrgent
                    ? 'border-[#C8102E] bg-red-50/30 shadow-sm'
                    : 'border-slate-200/90 bg-white shadow-sm'
                }
              >
                <CardHeader className="border-b border-slate-100 pb-4">
                  <CardTitle className="text-lg flex items-center gap-2 text-slate-900">
                    <PlusCircle
                      className={`w-5 h-5 ${isUrgent ? 'text-[#C8102E]' : 'text-[#003A70]'}`}
                    />
                    Soạn thông báo / Tin tức mới
                  </CardTitle>
                  <CardDescription>
                    Chọn đúng đối tượng được phép xem, chọn nhanh theo Khối hoặc bật chế độ Hỏa tốc
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-5">
                  <form onSubmit={handleCreatePost} className="space-y-4">
                    {permissions.canSendUrgent && (
                      <div className="p-3.5 rounded-xl border border-red-200 bg-red-50/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <label className="flex items-start sm:items-center gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isUrgent}
                            onChange={(e) => {
                              setIsUrgent(e.target.checked)
                              if (e.target.checked) setRequireAck(true)
                            }}
                            className="mt-1 sm:mt-0 rounded border-red-400 text-[#C8102E] focus:ring-[#C8102E]"
                          />
                          <div>
                            <span className="font-bold text-[#C8102E] text-sm flex items-center gap-1.5">
                              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#C8102E] text-white text-xs font-extrabold">
                                !
                              </span>
                              GỬI THÔNG BÁO HỎA TỐC
                            </span>
                            <p className="text-xs text-[#C8102E] mt-0.5">
                              Ghim lên đầu trang với nền đỏ cảnh báo, phát chuông báo hiệu, đẩy thông báo về điện thoại và tự động yêu cầu xác nhận đọc
                            </p>
                          </div>
                        </label>
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="md:col-span-2 space-y-2">
                        <Label htmlFor="title">Tiêu đề ngắn gọn, rõ ràng</Label>
                        <Input
                          id="title"
                          placeholder="VD: [HỎA TỐC] Triệu tập Bí thư các Chi đoàn họp gấp..."
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          required
                        />
                      </div>

                      <div className="space-y-2">
                        <Label>Chuyên mục</Label>
                        <Select
                          value={category}
                          onValueChange={(val) => val && setCategory(val)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Chọn chuyên mục" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="announcement">
                              Thông báo Đoàn trường
                            </SelectItem>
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

                    <div className="space-y-3 p-3.5 rounded-xl bg-sky-50/60 border border-sky-200/80">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                        <div className="space-y-1.5">
                          <Label className="text-[#003A70] font-semibold">
                            Đối tượng được phép xem (Phân quyền bảo mật)
                          </Label>
                          <Select
                            value={visibility}
                            onValueChange={(val) =>
                              val &&
                              setVisibility(
                                val as
                                  | 'public'
                                  | 'youth_secretary'
                                  | 'class'
                                  | 'specific_users'
                              )
                            }
                          >
                            <SelectTrigger className="bg-white">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="public">
                                1. Công khai (Tất cả mọi người)
                              </SelectItem>
                              <SelectItem value="youth_secretary">
                                2. Chỉ Ban Chấp hành Đoàn & Admin
                              </SelectItem>
                              <SelectItem value="class">
                                3. Toàn bộ Lớp / Các Chi đoàn
                              </SelectItem>
                              <SelectItem value="specific_users">
                                4. Chọn theo Khối / Chi đoàn / Cá nhân chỉ định
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <p className="text-xs text-slate-600">
                          Hệ thống khóa quyền trực tiếp ở cơ sở dữ liệu (RLS) — người ngoài nhóm được chọn không thể truy cập nội dung này.
                        </p>
                      </div>

                      {visibility === 'specific_users' && (
                        <div className="space-y-2.5 pt-2 border-t border-sky-200/60">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-semibold text-slate-600 mr-1">
                              Chọn nhanh nhóm:
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => selectTargetGroup('10')}
                              className="h-7 text-xs bg-white border-sky-300 text-[#003A70] hover:bg-sky-100"
                            >
                              + Khối 10
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => selectTargetGroup('11')}
                              className="h-7 text-xs bg-white border-sky-300 text-[#003A70] hover:bg-sky-100"
                            >
                              + Khối 11
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => selectTargetGroup('12')}
                              className="h-7 text-xs bg-white border-sky-300 text-[#003A70] hover:bg-sky-100"
                            >
                              + Khối 12
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => selectTargetGroup('staff')}
                              className="h-7 text-xs bg-white border-indigo-300 text-indigo-700 hover:bg-indigo-50"
                            >
                              + Cán bộ Đoàn
                            </Button>
                            {selectedTargetIds.length > 0 && (
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => selectTargetGroup('clear')}
                                className="h-7 text-xs text-[#C8102E] hover:bg-red-50"
                              >
                                Bỏ chọn ({selectedTargetIds.length})
                              </Button>
                            )}
                          </div>

                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <Label className="text-xs font-semibold text-teal-800">
                              Danh sách nhận tin ({selectedTargetIds.length} đã chọn)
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
                      <Label htmlFor="content">
                        Nội dung cụ thể & Yêu cầu thực hiện (nếu có)
                      </Label>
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
                        <ImagePlus className="w-4 h-4 text-[#003A70]" />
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
                        <p className="text-xs text-emerald-700 font-medium">
                          {imageSizeInfo}
                        </p>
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
                            className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#C8102E] text-white flex items-center justify-center shadow hover:bg-red-700"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t">
                      <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={requireAck}
                          onChange={(e) => setRequireAck(e.target.checked)}
                          className="rounded border-slate-300 text-[#003A70] focus:ring-[#003A70]"
                        />
                        <CheckSquare className="w-4 h-4 text-emerald-600" />
                        <span>Yêu cầu người nhận bấm &quot;Xác nhận đã đọc&quot;</span>
                      </label>

                      <Button
                        type="submit"
                        className={
                          isUrgent && permissions.canSendUrgent
                            ? 'bg-[#C8102E] hover:bg-red-700 text-white shrink-0 font-bold gap-1.5 rounded-xl'
                            : 'bg-[#003A70] hover:bg-[#002855] text-white shrink-0 font-semibold gap-1.5 rounded-xl'
                        }
                        disabled={submittingPost}
                      >
                        <Send className="w-4 h-4" />
                        {submittingPost
                          ? 'Đang gửi...'
                          : isUrgent && permissions.canSendUrgent
                            ? '(!) Phát Thông báo Hỏa tốc'
                            : 'Đăng thông báo'}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            <Card className="border-slate-200/90 shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg">
                  Danh sách thông báo đã đăng ({posts.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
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
                          post.visibility === 'specific_users' &&
                          post.target_user_ids?.length
                            ? post.target_user_ids.length
                            : classAccounts.length || 45

                        return (
                          <TableRow
                            key={post.id}
                            className={post.is_urgent ? 'bg-red-50/50' : ''}
                          >
                            <TableCell className="font-medium max-w-xs">
                              <div className="flex items-center gap-2">
                                {post.is_urgent && (
                                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#C8102E] text-white text-xs font-bold shrink-0">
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
                                  <span className="font-semibold text-emerald-700 whitespace-nowrap">
                                    {post.ack_count || 0} / {targetTotal}
                                  </span>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleInspectPostAck(post)}
                                    className="h-7 px-2 text-xs gap-1 text-[#003A70] border-sky-200 hover:bg-sky-50"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    Chi tiết
                                  </Button>
                                </div>
                              ) : (
                                <span className="text-slate-400">Không yêu cầu</span>
                              )}
                            </TableCell>
                            <TableCell className="text-xs whitespace-nowrap">
                              {archived ? (
                                <Badge variant="secondary">Đã lưu trữ</Badge>
                              ) : (
                                <span className="text-slate-500">
                                  {new Date(post.created_at).toLocaleDateString('vi-VN')}{' '}
                                  ({post.retention_months}T)
                                </span>
                              )}
                            </TableCell>
                            <TableCell className="text-right space-x-1 whitespace-nowrap">
                              {permissions.canDeleteContent ? (
                                <>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleToggleArchive(post)}
                                    title={
                                      archived
                                        ? 'Khôi phục lên trang chủ'
                                        : 'Chuyển vào lưu trữ'
                                    }
                                    className="text-slate-600 hover:text-[#003A70]"
                                  >
                                    <Archive className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleDeletePost(post.id)}
                                    className="text-[#C8102E] hover:text-red-700 hover:bg-red-50"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </>
                              ) : (
                                <span className="text-xs text-slate-400">Chỉ xem</span>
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
          </TabsContent>

          {/* TAB 2: GIAO NHIỆM VỤ & TỰ ĐỘNG TRỪ ĐIỂM THI ĐUA */}
          <TabsContent value="tasks" className="space-y-6 mt-4">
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
          </TabsContent>

          {/* TAB 3: QUẢN LÝ CHI ĐOÀN */}
          <TabsContent value="classes" className="space-y-6 mt-4">
            <Card className="border-slate-200/90 shadow-sm">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Users className="w-5 h-5 text-[#003A70]" />
                    Quản lý tài khoản Chi đoàn ({classAccounts.length})
                  </CardTitle>
                  <CardDescription>
                    {permissions.canResetPasswords
                      ? 'Đặt lại mật khẩu mới (mặc định ThaiPhien@2026 hoặc tự nhập) khi Bí thư lớp quên mật khẩu'
                      : 'Danh sách tài khoản các Chi đoàn trực thuộc hệ thống'}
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
              <CardContent className="overflow-x-auto">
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
                        <TableCell className="font-bold uppercase text-[#003A70]">
                          {cls.username}
                        </TableCell>
                        <TableCell className="whitespace-nowrap">
                          {cls.full_name || `Chi đoàn ${cls.username.toUpperCase()}`}
                        </TableCell>
                        <TableCell className="text-xs text-slate-500">
                          {cls.username}@knob.local
                        </TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          {permissions.canResetPasswords ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openResetPasswordModal(cls)}
                              className="gap-1.5 text-amber-700 border-amber-200 hover:bg-amber-50 rounded-xl"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                              Đặt lại mật khẩu
                            </Button>
                          ) : (
                            <span className="text-xs text-slate-400">Chỉ Admin</span>
                          )}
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
          </TabsContent>

          {/* TAB 5: CẤP TÀI KHOẢN MỚI, PHÂN QUYỀN, RESET MẬT KHẨU & XÓA TÀI KHOẢN */}
          <TabsContent value="roles" className="space-y-6 mt-4">
            {permissions.canCreateUsers && (
              <Card className="border-slate-200/90 shadow-sm bg-white">
                <CardHeader className="border-b border-slate-100 pb-4">
                  <CardTitle className="text-lg flex items-center gap-2 text-slate-900">
                    <UserPlus className="w-5 h-5 text-[#003A70]" />
                    Cấp phát tài khoản mới
                  </CardTitle>
                  <CardDescription>
                    Tạo trực tiếp tài khoản Cán bộ Đoàn, Ban Thi đua hoặc Chi đoàn mới (Email nội bộ tự động gắn đuôi @knob.local)
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-5">
                  <form onSubmit={handleCreateNewUser} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="space-y-1.5">
                        <Label htmlFor="newUsername">Tên đăng nhập (ID)</Label>
                        <Input
                          id="newUsername"
                          placeholder="VD: bithu2, codo1, 10a16"
                          value={newUsername}
                          onChange={(e) => handleUsernameInput(e.target.value)}
                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="newFullName">Tên hiển thị / Chức danh</Label>
                        <Input
                          id="newFullName"
                          placeholder="VD: Phó Bí thư Đoàn trường"
                          value={newFullName}
                          onChange={(e) => setNewFullName(e.target.value)}
                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="newPassword">Mật khẩu khởi tạo</Label>
                        <Input
                          id="newPassword"
                          type="text"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label>Vai trò phân quyền</Label>
                        <Select
                          value={newUserRole}
                          onValueChange={(val) => val && setNewUserRole(val as UserRole)}
                        >
                          <SelectTrigger className="bg-white">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="admin">
                              Quản trị viên Hệ thống
                            </SelectItem>
                            <SelectItem value="youth_secretary">
                              Bí thư / Phó Bí thư Đoàn
                            </SelectItem>
                            <SelectItem value="standing_committee">
                              Ban Thường vụ / BCH Đoàn
                            </SelectItem>
                            <SelectItem value="red_flag">
                              Ban Thi đua / Cờ đỏ
                            </SelectItem>
                            <SelectItem value="class_account">
                              Chi đoàn trực thuộc
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                      <p className="text-xs text-slate-500">
                        Tài khoản mới có thể đăng nhập ngay bằng Tên đăng nhập và Mật khẩu khởi tạo ở trên.
                      </p>
                      <Button
                        type="submit"
                        disabled={creatingUser}
                        className="bg-[#003A70] hover:bg-[#002855] text-white font-semibold gap-1.5 shrink-0 rounded-xl"
                      >
                        <UserPlus className="w-4 h-4" />
                        {creatingUser ? 'Đang tạo...' : 'Tạo tài khoản mới'}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            {/* Bảng ma trận mô tả quyền hạn */}
            <Card className="border-slate-200/90 shadow-sm bg-sky-50/40">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2 text-[#003A70]">
                  <ShieldCheck className="w-5 h-5" />
                  Ma trận phân quyền 5 cấp Đoàn trường THPT Thái Phiên
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {(Object.keys(ROLE_CONFIG) as UserRole[]).map((rKey) => (
                  <div
                    key={rKey}
                    className="p-3 rounded-xl bg-white border border-slate-200/80 space-y-1"
                  >
                    <Badge variant="outline" className={ROLE_CONFIG[rKey].badgeClass}>
                      {ROLE_CONFIG[rKey].label}
                    </Badge>
                    <p className="text-slate-600 leading-relaxed pt-1">
                      {ROLE_CONFIG[rKey].desc}
                    </p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="border-slate-200/90 shadow-sm">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <UserCog className="w-5 h-5 text-[#003A70]" />
                    Danh sách nhân sự & Phân quyền ({allProfiles.length})
                  </CardTitle>
                  <CardDescription>
                    Bổ nhiệm chức danh nhân sự trên hệ thống (Việc cấp mới, xóa tài khoản và đặt lại mật khẩu do Quản trị viên Hệ thống thực hiện)
                  </CardDescription>
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    placeholder="Tìm tài khoản hoặc chức danh..."
                    value={roleSearch}
                    onChange={(e) => setRoleSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <div className="max-h-[540px] overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tài khoản</TableHead>
                        <TableHead>Họ tên / Đơn vị</TableHead>
                        <TableHead>Vai trò hiện tại</TableHead>
                        <TableHead className="text-right">Thao tác quản trị</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRoleProfiles.map((u) => {
                        const roleInfo =
                          ROLE_CONFIG[u.role] || ROLE_CONFIG.class_account
                        const canEditThisUser =
                          permissions.canManageRoles &&
                          u.id !== currentUserId &&
                          !(u.role === 'admin' && currentUserRole !== 'admin')

                        return (
                          <TableRow key={u.id}>
                            <TableCell className="font-bold uppercase text-slate-900">
                              {u.username}
                            </TableCell>
                            <TableCell className="text-xs text-slate-600 whitespace-nowrap">
                              {u.full_name || '—'}
                            </TableCell>
                            <TableCell className="whitespace-nowrap">
                              <Badge
                                variant="outline"
                                className={roleInfo.badgeClass}
                              >
                                {roleInfo.label}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right whitespace-nowrap">
                              {canEditThisUser ? (
                                <div className="flex items-center justify-end gap-1.5">
                                  <Select
                                    value={u.role}
                                    disabled={
                                      updatingRoleUserId === u.id ||
                                      deletingUserId === u.id
                                    }
                                    onValueChange={(val) =>
                                      val && handleUpdateUserRole(u, val as UserRole)
                                    }
                                  >
                                    <SelectTrigger className="w-40 h-8 text-xs bg-white">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {currentUserRole === 'admin' && (
                                        <SelectItem value="admin">
                                          Quản trị viên Hệ thống
                                        </SelectItem>
                                      )}
                                      <SelectItem value="youth_secretary">
                                        Bí thư / Phó Bí thư Đoàn
                                      </SelectItem>
                                      <SelectItem value="standing_committee">
                                        Ban Thường vụ / BCH Đoàn
                                      </SelectItem>
                                      <SelectItem value="red_flag">
                                        Ban Thi đua / Cờ đỏ
                                      </SelectItem>
                                      <SelectItem value="class_account">
                                        Chi đoàn trực thuộc
                                      </SelectItem>
                                    </SelectContent>
                                  </Select>

                                  {permissions.canResetPasswords && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => openResetPasswordModal(u)}
                                      title={`Đặt lại mật khẩu cho ${u.username.toUpperCase()}`}
                                      className="h-8 px-2.5 text-xs gap-1 text-amber-700 border-amber-200 hover:bg-amber-50 shrink-0"
                                    >
                                      <KeyRound className="w-3.5 h-3.5" />
                                      Đổi MK
                                    </Button>
                                  )}

                                  {permissions.canDeleteUsers && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      disabled={deletingUserId === u.id}
                                      onClick={() => handleDeleteUser(u)}
                                      title={`Xóa vĩnh viễn tài khoản ${u.username.toUpperCase()}`}
                                      className="h-8 px-2 text-[#C8102E] hover:text-red-700 hover:bg-red-50 shrink-0"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  )}
                                </div>
                              ) : (
                                <span className="text-xs text-slate-400">
                                  {u.id === currentUserId
                                    ? 'Tài khoản của bạn'
                                    : 'Được bảo vệ'}
                                </span>
                              )}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* MODAL ĐẶT LẠI MẬT KHẨU (MẶC ĐỊNH HOẶC TÙY CHỌN) */}
        {resetTargetUser && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full shadow-xl border overflow-hidden">
              <div className="p-4 border-b flex items-center justify-between bg-amber-50/70">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-amber-600" />
                  <h3 className="font-bold text-slate-900">
                    Đặt lại mật khẩu tài khoản
                  </h3>
                </div>
                <button
                  onClick={() => setResetTargetUser(null)}
                  className="text-slate-400 hover:text-slate-700 p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleConfirmResetPassword} className="p-4 space-y-4">
                <div className="p-3 rounded-lg bg-slate-50 border text-xs space-y-1">
                  <p className="text-slate-600">
                    Tài khoản:{' '}
                    <span className="font-bold uppercase text-[#003A70]">
                      {resetTargetUser.username}
                    </span>
                  </p>
                  <p className="text-slate-600">
                    Đơn vị / Chức danh:{' '}
                    <span className="font-semibold text-slate-800">
                      {resetTargetUser.full_name || '—'}
                    </span>
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="resetPwdInput">Mật khẩu mới (tối thiểu 6 ký tự)</Label>
                    <button
                      type="button"
                      onClick={() => setResetPasswordInput('ThaiPhien@2026')}
                      className="text-[11px] font-semibold text-[#003A70] hover:underline"
                    >
                      Dùng mặc định (ThaiPhien@2026)
                    </button>
                  </div>
                  <Input
                    id="resetPwdInput"
                    type="text"
                    value={resetPasswordInput}
                    onChange={(e) => setResetPasswordInput(e.target.value)}
                    placeholder="Nhập mật khẩu mới..."
                    required
                  />
                  <p className="text-[11px] text-amber-700 bg-amber-50 p-2 rounded border border-amber-200/80">
                    Khuyến nghị: Sau khi nhận mật khẩu mới, hãy nhắc người dùng đăng nhập và tự đổi lại mật khẩu riêng tại mục <strong>Đổi mật khẩu (/change-password)</strong>.
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setResetTargetUser(null)}
                    disabled={submittingReset}
                  >
                    Hủy
                  </Button>
                  <Button
                    type="submit"
                    disabled={submittingReset}
                    className="bg-amber-600 hover:bg-amber-700 text-white font-semibold gap-1.5 rounded-xl"
                  >
                    <KeyRound className="w-4 h-4" />
                    {submittingReset ? 'Đang cập nhật...' : 'Xác nhận đặt lại'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL CHI TIẾT ĐỐI TƯỢNG ĐÃ ĐỌC / CHƯA ĐỌC */}
        {inspectPost && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-xl border">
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
                      <h4 className="text-sm font-semibold text-[#C8102E]">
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
                              className="bg-white text-[#C8102E] border-red-200 uppercase font-semibold"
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
                        <p className="text-xs text-slate-500">
                          Chưa có đơn vị/cá nhân nào xác nhận.
                        </p>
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
    </div>
  )
}