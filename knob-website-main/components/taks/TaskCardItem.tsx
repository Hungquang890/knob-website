'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export interface EnhancedTask {
  id: string;
  title: string;
  description?: string;
  status: string;
  category?: 'academic' | 'activity';
  priority?: 'low' | 'normal' | 'urgent';
  due_date?: string;
  attachment_url?: string;
  tags?: string[];
  department_filter?: string;
}

const PRIORITY_STYLES: Record<string, { label: string; className: string }> = {
  urgent: { label: 'Khẩn cấp', className: 'bg-red-100 text-red-700 border-red-200' },
  normal: { label: 'Bình thường', className: 'bg-blue-100 text-blue-700 border-blue-200' },
  low: { label: 'Thấp', className: 'bg-slate-100 text-slate-700 border-slate-200' },
};

export function TaskCardItem({
  task,
  onStatusChange,
  canEdit,
}: {
  task: EnhancedTask;
  onStatusChange?: (taskId: string, newStatus: string) => void;
  canEdit?: boolean;
}) {
  const priorityInfo = PRIORITY_STYLES[task.priority || 'normal'] || PRIORITY_STYLES.normal;

  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardHeader className="pb-2 flex flex-row items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline" className={priorityInfo.className}>
              {priorityInfo.label}
            </Badge>
            {task.department_filter && (
              <Badge variant="secondary" className="text-xs">
                {task.department_filter}
              </Badge>
            )}
            {task.tags?.map((tag, i) => (
              <Badge key={i} variant="outline" className="text-xs">
                #{tag}
              </Badge>
            ))}
          </div>
          <CardTitle className="text-base pt-1">{task.title}</CardTitle>
        </div>

        {canEdit && onStatusChange && (
          <select
            value={task.status}
            onChange={(e) => onStatusChange(task.id, e.target.value)}
            className="text-xs border rounded px-2 py-1 bg-background"
          >
            <option value="todo">Chưa làm</option>
            <option value="in_progress">Đang làm</option>
            <option value="done">Hoàn thành</option>
          </select>
        )}
      </CardHeader>

      <CardContent className="space-y-3 text-sm text-muted-foreground">
        {task.description && <p className="line-clamp-2">{task.description}</p>}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t text-xs">
          <span>
            {task.due_date
              ? `📅 Hạn: ${new Date(task.due_date).toLocaleDateString('vi-VN')}`
              : 'Không giới hạn thời gian'}
          </span>

          {task.attachment_url && (
            <a
              href={task.attachment_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-primary font-medium hover:underline"
            >
              🔗 Tài liệu / Drive đính kèm
            </a>
          )}
        </div>
      </CardContent>
    </Card>
  );
}