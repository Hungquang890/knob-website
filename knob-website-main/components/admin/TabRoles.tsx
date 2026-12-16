'use client'

import { useState } from 'react'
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
import {
  Trash2,
  KeyRound,
  Search,
  ShieldCheck,
  UserCog,
  UserPlus,
} from 'lucide-react'
import {
  UserRole,
  UserProfile,
  ROLE_CONFIG,
  AdminPermissions,
} from '@/types/admin'

interface TabRolesProps {
  allProfiles: UserProfile[]
  currentUserId: string
  currentUserRole: UserRole
  permissions: AdminPermissions
  onRefresh: () => void
  onOpenResetModal: (user: UserProfile) => void
  onMessage: (msg: { type: 'success' | 'error'; text: string } | null) => void
}

export function TabRoles({
  allProfiles,
  currentUserId,
  currentUserRole,
  permissions,
  onRefresh,
  onOpenResetModal,
  onMessage,
}: TabRolesProps) {
  const supabase = createClient()

  const [roleSearch, setRoleSearch] = useState('')
  const [updatingRoleUserId, setUpdatingRoleUserId] = useState<string | null>(null)
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null)

  const [newUsername, setNewUsername] = useState('')
  const [newFullName, setNewFullName] = useState('')
  const [newPassword, setNewPassword] = useState('ThaiPhien@2026')
  const [newUserRole, setNewUserRole] = useState<UserRole>('class_account')
  const [creatingUser, setCreatingUser] = useState(false)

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
      onMessage({
        type: 'error',
        text: 'Tên đăng nhập phải có ít nhất 2 ký tự không dấu.',
      })
      return
    }

    setCreatingUser(true)
    onMessage(null)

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
        onMessage({
          type: 'error',
          text: data.error || 'Không thể tạo tài khoản mới.',
        })
      } else {
        onMessage({
          type: 'success',
          text: `Đã cấp tài khoản "${data.user.username.toUpperCase()}" (${ROLE_CONFIG[newUserRole].label}) thành công!`,
        })
        setNewUsername('')
        setNewFullName('')
        setNewPassword('ThaiPhien@2026')
        setNewUserRole('class_account')
        onRefresh()
      }
    } catch {
      onMessage({
        type: 'error',
        text: 'Không thể kết nối tới API tạo tài khoản. Vui lòng kiểm tra mạng hoặc server.',
      })
    } finally {
      setCreatingUser(false)
    }
  }

  const handleDeleteUser = async (user: UserProfile) => {
    if (!permissions.canDeleteUsers) {
      onMessage({
        type: 'error',
        text: 'Chỉ Quản trị viên Hệ thống (Admin) mới có quyền xóa tài khoản.',
      })
      return
    }
    if (user.id === currentUserId) {
      onMessage({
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
    onMessage(null)

    try {
      const res = await fetch('/api/admin/delete-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id }),
      })

      const data = await res.json()

      if (!res.ok) {
        onMessage({
          type: 'error',
          text: data.error || 'Không thể xóa tài khoản.',
        })
      } else {
        onMessage({
          type: 'success',
          text: `Đã xóa vĩnh viễn tài khoản "${user.username.toUpperCase()}" khỏi hệ thống.`,
        })
        onRefresh()
      }
    } catch {
      onMessage({
        type: 'error',
        text: 'Lỗi kết nối máy chủ khi xóa tài khoản.',
      })
    } finally {
      setDeletingUserId(null)
    }
  }

  const handleUpdateUserRole = async (user: UserProfile, newRole: UserRole) => {
    if (user.id === currentUserId) {
      onMessage({
        type: 'error',
        text: 'Bạn không thể tự thay đổi vai trò của chính mình.',
      })
      return
    }
    if (newRole === 'admin' && currentUserRole !== 'admin') {
      onMessage({
        type: 'error',
        text: 'Chỉ Quản trị viên Hệ thống (Admin) mới có thể cấp quyền Admin.',
      })
      return
    }

    setUpdatingRoleUserId(user.id)
    onMessage(null)

    const { error } = await supabase.rpc('admin_update_user_role', {
      target_user_id: user.id,
      new_role: newRole,
    })

    if (error) {
      onMessage({
        type: 'error',
        text: `Lỗi cập nhật vai trò ${user.username.toUpperCase()}: ${error.message}`,
      })
    } else {
      onMessage({
        type: 'success',
        text: `Đã chuyển tài khoản ${user.username.toUpperCase()} sang vai trò "${ROLE_CONFIG[newRole].label}"!`,
      })
      onRefresh()
    }
    setUpdatingRoleUserId(null)
  }

  const filteredRoleProfiles = allProfiles.filter(
    (u) =>
      u.username.toLowerCase().includes(roleSearch.toLowerCase().trim()) ||
      (u.full_name || '').toLowerCase().includes(roleSearch.toLowerCase().trim()) ||
      (ROLE_CONFIG[u.role]?.label || '')
        .toLowerCase()
        .includes(roleSearch.toLowerCase().trim())
  )

  return (
    <div className="space-y-6 mt-4">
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
                                onClick={() => onOpenResetModal(u)}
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
    </div>
  )
}