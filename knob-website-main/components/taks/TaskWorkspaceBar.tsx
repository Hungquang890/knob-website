'use client';

import React from 'react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

interface TaskWorkspaceBarProps {
  activeCategory: 'activity' | 'academic';
  onCategoryChange: (val: 'activity' | 'academic') => void;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  priorityFilter: string;
  onPriorityChange: (val: string) => void;
  canAccessAcademic: boolean; // Chỉ true với 'admin' và 'teacher'
  counts: {
    activity: number;
    academic: number;
  };
}

export function TaskWorkspaceBar({
  activeCategory,
  onCategoryChange,
  searchQuery,
  onSearchChange,
  priorityFilter,
  onPriorityChange,
  canAccessAcademic,
  counts,
}: TaskWorkspaceBarProps) {
  return (
    <div className="space-y-4 bg-card p-4 rounded-xl border shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Chuyển đổi không gian làm việc */}
        <Tabs
          value={activeCategory}
          onValueChange={(v) => onCategoryChange(v as 'activity' | 'academic')}
          className="w-full sm:w-auto"
        >
          <TabsList className="grid w-full sm:w-auto grid-cols-2">
            <TabsTrigger value="activity" className="gap-2">
              🎯 Hoạt động & Đoàn thể
              <Badge variant="secondary" className="ml-1 text-xs">
                {counts.activity}
              </Badge>
            </TabsTrigger>

            {canAccessAcademic && (
              <TabsTrigger value="academic" className="gap-2">
                📚 Chuyên môn Giáo viên
                <Badge variant="secondary" className="ml-1 text-xs">
                  {counts.academic}
                </Badge>
              </TabsTrigger>
            )}
          </TabsList>
        </Tabs>

        {/* Thanh tìm kiếm & Lọc mức độ ưu tiên */}
        <div className="flex flex-wrap items-center gap-2">
          <Input
            placeholder="Tìm đầu việc, lớp, ban..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full sm:w-56 h-9"
          />
          <select
            value={priorityFilter}
            onChange={(e) => onPriorityChange(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">Tất cả mức độ</option>
            <option value="urgent">🔴 Khẩn cấp</option>
            <option value="normal">🔵 Bình thường</option>
            <option value="low">⚪ Thấp</option>
          </select>
        </div>
      </div>
    </div>
  );
}