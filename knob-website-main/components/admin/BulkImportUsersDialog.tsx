'use client';

import React, { useState } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

interface ParsedUser {
  username: string;
  full_name: string;
  role: string;
  class_name: string;
  department: string;
}

const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  teacher: 'Giáo viên',
  youth_secretary: 'Bí thư Đoàn',
  standing_committee: 'Ban Thường vụ',
  red_flag: 'Cờ đỏ',
  class_account: 'Chi đoàn / Lớp',
};

export function BulkImportUsersDialog({ onSuccess }: { onSuccess?: () => void }) {
  const [open, setOpen] = useState(false);
  const [parsedUsers, setParsedUsers] = useState<ParsedUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<any[] | null>(null);

  const handleDownloadTemplate = () => {
    const csvContent =
      '\uFEFFusername,full_name,role,class_name,department\n' +
      'chidoan.12a1,Chi đoàn 12A1,class_account,12A1,\n' +
      'codo.nguyenvana,Nguyễn Văn A,red_flag,11A2,Đội Cờ Đỏ\n' +
      'gv.tranthib,Cô Trần Thị B,teacher,,Tổ Ngữ Văn\n';
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mau_tai_khoan_knob.csv';
    a.click();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setResults(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '');
      const dataLines = lines.slice(1);

      const validRoles = Object.keys(ROLE_LABELS);
      const users: ParsedUser[] = dataLines.map((line) => {
        const cols = line.split(/[,;]/).map((c) => c.trim().replace(/^"|"$/g, ''));
        const role = validRoles.includes(cols[2]) ? cols[2] : 'class_account';

        return {
          username: (cols[0] || '').toLowerCase().replace(/[^a-z0-9._-]/g, ''),
          full_name: cols[1] || '',
          role,
          class_name: cols[3] || '',
          department: cols[4] || '',
        };
      });

      setParsedUsers(users.filter((u) => u.username.length >= 2));
    };
    reader.readAsText(file, 'UTF-8');
  };

  const handleImport = async () => {
    if (parsedUsers.length === 0) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/create-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ users: parsedUsers }),
      });
      const data = await res.json();
      if (data.results) {
        setResults(data.results);
        if (onSuccess) onSuccess();
      } else if (data.error) {
        alert(data.error);
      }
    } catch {
      alert('Có lỗi xảy ra khi nhập danh sách!');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={buttonVariants({ variant: 'outline' })}>
        📥 Nhập danh sách CSV
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Cấp tài khoản hàng loạt (Chi đoàn, Cờ đỏ & Giáo viên)</DialogTitle>
          <DialogDescription>
            Tải lên file CSV danh sách tài khoản. Mật khẩu khởi tạo mặc định là{' '}
            <strong>ThaiPhien@2026</strong>.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center justify-between gap-3 py-2 border-b">
          <Button type="button" variant="secondary" size="sm" onClick={handleDownloadTemplate}>
            📄 Tải file CSV mẫu
          </Button>
          <input
            type="file"
            accept=".csv"
            onChange={handleFileUpload}
            className="text-sm file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-primary file:text-primary-foreground cursor-pointer"
          />
        </div>

        {parsedUsers.length > 0 && !results && (
          <div className="space-y-4">
            <p className="text-sm font-medium">
              Đã nhận diện <strong>{parsedUsers.length}</strong> tài khoản hợp lệ:
            </p>
            <div className="border rounded-md max-h-64 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tên đăng nhập</TableHead>
                    <TableHead>Tên hiển thị</TableHead>
                    <TableHead>Vai trò</TableHead>
                    <TableHead>Lớp / Tổ-Ban</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsedUsers.map((u, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="font-mono text-xs">{u.username}</TableCell>
                      <TableCell className="font-medium">{u.full_name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{ROLE_LABELS[u.role] || u.role}</Badge>
                      </TableCell>
                      <TableCell>
                        {[u.class_name, u.department].filter(Boolean).join(' - ') || '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setParsedUsers([])}>
                Xóa danh sách
              </Button>
              <Button onClick={handleImport} disabled={loading}>
                {loading ? 'Đang khởi tạo...' : `Tạo ${parsedUsers.length} tài khoản`}
              </Button>
            </div>
          </div>
        )}

        {results && (
          <div className="space-y-3">
            <p className="text-sm font-semibold text-green-600">
              Hoàn tất: {results.filter((r) => r.success).length}/{results.length} tài khoản được tạo!
            </p>
            <div className="border rounded-md max-h-60 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tên đăng nhập</TableHead>
                    <TableHead>Trạng thái</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {results.map((r, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-mono text-xs">{r.username}</TableCell>
                      <TableCell>
                        {r.success ? (
                          <Badge className="bg-green-600">Thành công</Badge>
                        ) : (
                          <span className="text-xs text-red-600">{r.error}</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}