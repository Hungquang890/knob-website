export type UserRole =
  | 'admin'
  | 'youth_secretary'
  | 'standing_committee'
  | 'red_flag'
  | 'class_account'

export const ROLE_CONFIG: Record<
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

export interface AdminPermissions {
  canPublishPosts: boolean
  canSendUrgent: boolean
  canDeleteContent: boolean
  canCreateTasks: boolean
  canRecordConduct: boolean
  canExportRanking: boolean
  canCreateUsers: boolean
  canDeleteUsers: boolean
  canResetPasswords: boolean
  canManageRoles: boolean
}

export interface Post {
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

export interface DocumentItem {
  id: string
  title: string
  file_url: string
  school_year: string
  category: string
  created_at: string
}

export interface UserProfile {
  id: string
  username: string
  full_name: string
  role: UserRole
}

export interface AckRecord {
  user_id: string
  acknowledged_at: string
}

export interface TaskItem {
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

export interface TaskSubmission {
  id: string
  task_id: string
  user_id: string
  note: string | null
  proof_url: string | null
  submitted_at: string
  status: 'on_time' | 'late'
  awarded_points: number
}

export interface ConductLog {
  id: string
  class_id: string
  log_date: string
  session: 'Sáng' | 'Chiều' | 'Truy bài'
  log_type: 'minus' | 'plus'
  category: string
  description: string | null
  points: number
  recorded_by: string | null
  created_at: string
}