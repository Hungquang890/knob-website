'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Users, KeyRound, Search } from 'lucide-react'
import { UserProfile, AdminPermissions } from '@/types/admin'

interface TabClassesProps {
  classAccounts: UserProfile[]
  permissions: AdminPermissions
  onOpenResetModal: (user: UserProfile) => void
}

export function TabClasses({
  classAccounts,
  permissions,
  onOpenResetModal,
}: TabClassesProps) {
  const [classSearch, setClassSearch] = useState('')

  const filteredClasses = classAccounts.filter(
    (c) =>
      c.username.toLowerCase().includes(classSearch.toLowerCase().trim()) ||
      (c.full_name || '').toLowerCase().includes(classSearch.toLowerCase().trim())
  )

  return (
    <div className="space-y-6 mt-4">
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
                        onClick={() => onOpenResetModal(cls)}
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
    </div>
  )
}