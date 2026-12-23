'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  CheckCircle2,
  AlertCircle,
  X,
  KeyRound,
  ShieldCheck,
  Flame,
  Bell,
  ClipboardCheck,
  Flag,
  Trophy,
  Users,
  FolderOpen,
  UserCog,
} from 'lucide-react'
import {
  UserRole,
  ROLE_CONFIG,
  Post,
  DocumentItem,
  UserProfile,
  TaskItem,
  TaskSubmission,
  ConductLog,
} from '@/types/admin'
import { TabPosts } from '@/components/admin/TabPosts'
import { TabTasks } from '@/components/admin/TabTasks'
import { TabConduct } from '@/components/admin/TabConduct'
import { TabRanking } from '@/components/admin/TabRanking'
import { TabClasses } from '@/components/admin/TabClasses'
import { TabDocuments } from '@/components/admin/TabDocuments'
import { TabRoles } from '@/components/admin/TabRoles'

export default function AdminPage() {
  const supabase = createClient()
  const router = useRouter()

  const [loadingAuth, setLoadingAuth] = useState(true)
  const [currentUserId, setCurrentUserId] = useState<string>('')
  const [currentUserRole, setCurrentUserRole] = useState<UserRole>('admin')
  const [adminName, setAdminName] = useState<string>('Ban Quản Trị Đoàn Trường')
  const [nowTimestamp, setNowTimestamp] = useState<number>(0)

  const [posts, setPosts] = useState<Post[]>([])
  const [tasks, setTasks] = useState<TaskItem[]>([])
  const [allSubmissions, setAllSubmissions] = useState<TaskSubmission[]>([])
  const [conductLogs, setConductLogs] = useState<ConductLog[]>([])
  const [allProfiles, setAllProfiles] = useState<UserProfile[]>([])
  const [documents, setDocuments] = useState<DocumentItem[]>([])

  // Modal Đặt lại mật khẩu dùng chung cho Tab Chi đoàn & Tab Phân quyền
  const [resetTargetUser, setResetTargetUser] = useState<UserProfile | null>(null)
  const [resetPasswordInput, setResetPasswordInput] = useState<string>('ThaiPhien@2026')
  const [submittingReset, setSubmittingReset] = useState<boolean>(false)

  const [message, setMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const fetchPosts = useCallback(async () => {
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
  }, [supabase])

  const fetchTasksAndSubmissions = useCallback(async () => {
    const { data: tasksData } = await supabase
      .from('tasks')
      .select('*')
      .order('deadline', { ascending: false })
    if (tasksData) setTasks(tasksData as TaskItem[])

    const { data: subsData } = await supabase.from('task_submissions').select('*')
    if (subsData) setAllSubmissions(subsData as TaskSubmission[])
  }, [supabase])

  const fetchConductLogs = useCallback(async () => {
    const { data } = await supabase
      .from('conduct_logs')
      .select('*')
      .order('log_date', { ascending: false })
      .order('created_at', { ascending: false })
    if (data) setConductLogs(data as ConductLog[])
  }, [supabase])

  const fetchDocuments = useCallback(async () => {
    const { data } = await supabase
      .from('documents')
      .select('id, title, file_url, school_year, category, created_at')
      .order('created_at', { ascending: false })
    if (data) setDocuments(data)
  }, [supabase])

  const fetchProfiles = useCallback(async () => {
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
  }, [supabase])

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
      fetchConductLogs()
    }

    initAdmin()
  }, [
    supabase,
    router,
    fetchPosts,
    fetchDocuments,
    fetchProfiles,
    fetchTasksAndSubmissions,
    fetchConductLogs,
  ])

  const permissions = {
    canPublishPosts: ['admin', 'youth_secretary', 'standing_committee'].includes(
      currentUserRole
    ),
    canSendUrgent: ['admin', 'youth_secretary'].includes(currentUserRole),
    canDeleteContent: ['admin', 'youth_secretary'].includes(currentUserRole),
    canCreateTasks: ['admin', 'youth_secretary', 'standing_committee'].includes(
      currentUserRole
    ),
    canRecordConduct: [
      'admin',
      'youth_secretary',
      'standing_committee',
      'red_flag',
    ].includes(currentUserRole),
    canExportRanking: ['admin', 'youth_secretary'].includes(currentUserRole),
    canCreateUsers: currentUserRole === 'admin',
    canDeleteUsers: currentUserRole === 'admin',
    canResetPasswords: currentUserRole === 'admin',
    canManageRoles: ['admin', 'youth_secretary'].includes(currentUserRole),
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

  if (loadingAuth) {
    return (
      <div className="container mx-auto px-4 py-16 text-center text-slate-500">
        Đang kiểm tra phân quyền Đoàn trường THPT Thái Phiên...
      </div>
    )
  }

  const classAccounts = allProfiles.filter((p) => p.role === 'class_account')

  const isPostArchived = (post: Post) =>
    post.is_archived ||
    (post.expires_at && nowTimestamp > 0
      ? new Date(post.expires_at).getTime() < nowTimestamp
      : false)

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
        {/* BANNER TRUNG TÂM ĐIỀU HÀNH ĐOÀN TRƯỜNG THPT THÁI PHIÊN */}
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
          defaultValue={currentUserRole === 'red_flag' ? 'conduct' : 'posts'}
          className="w-full"
        >
          {/* THANH TAB TRƯỢT NGANG TRÊN ĐIỆN THOẠI, DÀN 7 CỘT TRÊN MÁY TÍNH */}
          <TabsList className="flex items-center justify-start overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:grid lg:grid-cols-7 w-full !h-auto p-1.5 bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl shadow-xs gap-1.5">
            <TabsTrigger
              value="posts"
              className="shrink-0 whitespace-nowrap lg:w-full justify-center gap-1.5 px-3.5 lg:px-2.5 py-2.5 text-xs font-bold text-slate-600 hover:text-[#003A70] data-[state=active]:!bg-[#003A70] data-[state=active]:!text-white data-[state=active]:shadow-xs rounded-xl transition-all"
            >
              <Bell className="w-3.5 h-3.5 shrink-0" />
              <span>Thông báo</span>
            </TabsTrigger>

            <TabsTrigger
              value="tasks"
              className="shrink-0 whitespace-nowrap lg:w-full justify-center gap-1.5 px-3.5 lg:px-2.5 py-2.5 text-xs font-bold text-slate-600 hover:text-[#003A70] data-[state=active]:!bg-[#003A70] data-[state=active]:!text-white data-[state=active]:shadow-xs rounded-xl transition-all"
            >
              <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Nhiệm vụ</span>
            </TabsTrigger>

            <TabsTrigger
              value="conduct"
              className="shrink-0 whitespace-nowrap lg:w-full justify-center gap-1.5 px-3.5 lg:px-2.5 py-2.5 text-xs font-bold text-slate-600 hover:text-[#C8102E] data-[state=active]:!bg-[#C8102E] data-[state=active]:!text-white data-[state=active]:shadow-xs rounded-xl transition-all"
            >
              <Flag className="w-3.5 h-3.5 shrink-0" />
              <span>Sao Đỏ</span>
            </TabsTrigger>

            <TabsTrigger
              value="ranking"
              className="shrink-0 whitespace-nowrap lg:w-full justify-center gap-1.5 px-3.5 lg:px-2.5 py-2.5 text-xs font-bold text-slate-600 hover:text-amber-700 data-[state=active]:!bg-amber-600 data-[state=active]:!text-white data-[state=active]:shadow-xs rounded-xl transition-all"
            >
              <Trophy className="w-3.5 h-3.5 shrink-0" />
              <span>Xếp hạng</span>
            </TabsTrigger>

            <TabsTrigger
              value="classes"
              className="shrink-0 whitespace-nowrap lg:w-full justify-center gap-1.5 px-3.5 lg:px-2.5 py-2.5 text-xs font-bold text-slate-600 hover:text-[#003A70] data-[state=active]:!bg-[#003A70] data-[state=active]:!text-white data-[state=active]:shadow-xs rounded-xl transition-all"
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>Chi đoàn ({classAccounts.length || 45})</span>
            </TabsTrigger>

            <TabsTrigger
              value="documents"
              className="shrink-0 whitespace-nowrap lg:w-full justify-center gap-1.5 px-3.5 lg:px-2.5 py-2.5 text-xs font-bold text-slate-600 hover:text-[#003A70] data-[state=active]:!bg-[#003A70] data-[state=active]:!text-white data-[state=active]:shadow-xs rounded-xl transition-all"
            >
              <FolderOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Tài liệu</span>
            </TabsTrigger>

            <TabsTrigger
              value="roles"
              className="shrink-0 whitespace-nowrap lg:w-full justify-center gap-1.5 px-3.5 lg:px-2.5 py-2.5 text-xs font-bold text-slate-600 hover:text-[#003A70] data-[state=active]:!bg-[#003A70] data-[state=active]:!text-white data-[state=active]:shadow-xs rounded-xl transition-all"
            >
              <UserCog className="w-3.5 h-3.5 shrink-0" />
              <span>Phân quyền</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="posts">
            <TabPosts
              posts={posts}
              allProfiles={allProfiles}
              classAccounts={classAccounts}
              permissions={permissions}
              nowTimestamp={nowTimestamp}
              onRefresh={fetchPosts}
              onMessage={setMessage}
            />
          </TabsContent>

          <TabsContent value="tasks">
            <TabTasks
              tasks={tasks}
              allSubmissions={allSubmissions}
              classAccounts={classAccounts}
              permissions={permissions}
              nowTimestamp={nowTimestamp}
              onRefresh={fetchTasksAndSubmissions}
              onMessage={setMessage}
            />
          </TabsContent>

          <TabsContent value="conduct">
            <TabConduct
              conductLogs={conductLogs}
              classAccounts={classAccounts}
              allProfiles={allProfiles}
              currentUserId={currentUserId}
              permissions={permissions}
              onRefresh={fetchConductLogs}
              onMessage={setMessage}
            />
          </TabsContent>

          <TabsContent value="ranking">
            <TabRanking
              classAccounts={classAccounts}
              tasks={tasks}
              allSubmissions={allSubmissions}
              conductLogs={conductLogs}
              allProfiles={allProfiles}
              nowTimestamp={nowTimestamp}
              canExportExcel={permissions.canExportRanking}
            />
          </TabsContent>

          <TabsContent value="classes">
            <TabClasses
              classAccounts={classAccounts}
              permissions={permissions}
              onOpenResetModal={openResetPasswordModal}
            />
          </TabsContent>

          <TabsContent value="documents">
            <TabDocuments
              documents={documents}
              permissions={permissions}
              onRefresh={fetchDocuments}
              onMessage={setMessage}
            />
          </TabsContent>

          <TabsContent value="roles">
            <TabRoles
              allProfiles={allProfiles}
              currentUserId={currentUserId}
              currentUserRole={currentUserRole}
              permissions={permissions}
              onRefresh={fetchProfiles}
              onOpenResetModal={openResetPasswordModal}
              onMessage={setMessage}
            />
          </TabsContent>
        </Tabs>

        {/* MODAL ĐẶT LẠI MẬT KHẨU */}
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
      </div>
    </div>
  )
}