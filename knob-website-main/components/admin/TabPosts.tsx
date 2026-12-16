'use client'

import { useState, useRef } from 'react'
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  PlusCircle,
  Trash2,
  CheckSquare,
  ImagePlus,
  X,
  Eye,
  Archive,
  Send,
} from 'lucide-react'
import { Post, UserProfile, AckRecord, AdminPermissions } from '@/types/admin'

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

interface TabPostsProps {
  posts: Post[]
  allProfiles: UserProfile[]
  classAccounts: UserProfile[]
  permissions: AdminPermissions
  nowTimestamp: number
  onRefresh: () => void
  onMessage: (msg: { type: 'success' | 'error'; text: string } | null) => void
}

export function TabPosts({
  posts,
  allProfiles,
  classAccounts,
  permissions,
  nowTimestamp,
  onRefresh,
  onMessage,
}: TabPostsProps) {
  const supabase = createClient()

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

  // Modal chi tiết đã đọc / chưa đọc
  const [inspectPost, setInspectPost] = useState<Post | null>(null)
  const [ackDetails, setAckDetails] = useState<AckRecord[]>([])
  const [loadingAckDetails, setLoadingAckDetails] = useState(false)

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

  const toggleTargetUser = (id: string) => {
    setSelectedTargetIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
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
    if (visibility === 'specific_users' && selectedTargetIds.length === 0) {
      onMessage({
        type: 'error',
        text: 'Vui lòng chọn ít nhất 1 Chi đoàn hoặc cá nhân nhận tin!',
      })
      return
    }

    setSubmittingPost(true)
    onMessage(null)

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
        onMessage({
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
      onMessage({ type: 'error', text: `Lỗi đăng bài: ${error.message}` })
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

      onMessage({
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
      onRefresh()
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
      onMessage({ type: 'error', text: `Lỗi cập nhật lưu trữ: ${error.message}` })
    } else {
      onRefresh()
      onMessage({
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
      onMessage({ type: 'error', text: `Không thể xóa bài viết: ${error.message}` })
    } else {
      onRefresh()
      onMessage({ type: 'success', text: 'Đã xóa bài viết.' })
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
      onMessage({
        type: 'error',
        text: `Lỗi tải danh sách đối soát: ${error.message}`,
      })
    } else if (data) {
      setAckDetails(data)
    }
    setLoadingAckDetails(false)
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

  const selectableTargets = allProfiles.filter(
    (u) =>
      u.role !== 'admin' &&
      (u.username.toLowerCase().includes(targetSearch.toLowerCase().trim()) ||
        (u.full_name || '').toLowerCase().includes(targetSearch.toLowerCase().trim()))
  )

  const targetPoolForInspect =
    inspectPost?.visibility === 'specific_users' && inspectPost.target_user_ids?.length
      ? allProfiles.filter((u) => inspectPost.target_user_ids?.includes(u.id))
      : classAccounts

  const ackMap = new Map(ackDetails.map((item) => [item.user_id, item.acknowledged_at]))
  const ackedClasses = targetPoolForInspect.filter((c) => ackMap.has(c.id))
  const unackedClasses = targetPoolForInspect.filter((c) => !ackMap.has(c.id))

  return (
    <div className="space-y-6 mt-4">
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
    </div>
  )
}