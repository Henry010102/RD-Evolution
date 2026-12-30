import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { verifyToken } from '@/lib/auth'
import { cookies } from 'next/headers'

export async function GET(request: Request) {
  try {
    const cookieStore = cookies()
    const token = cookieStore.get('token')?.value

    if (!token) {
      return NextResponse.json({ error: 'Chưa xác thực' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const projectId = searchParams.get('projectId')

    const tasks = await prisma.task.findMany({
      where: projectId ? { projectId } : undefined,
      include: {
        project: { select: { code: true, name: true } },
        assignee: { select: { fullName: true, department: true } },
        createdBy: { select: { fullName: true } },
        _count: { select: { files: true, comments: true } },
      },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({ tasks })
  } catch (error: any) {
    console.error('Get tasks error:', error)
    return NextResponse.json({ error: 'Lỗi tải danh sách task' }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const cookieStore = cookies()
    const token = cookieStore.get('token')?.value

    if (!token) {
      return NextResponse.json({ error: 'Chưa xác thực' }, { status: 401 })
    }

    const payload = verifyToken(token)
    if (!payload || (payload.role !== 'ADMIN' && payload.role !== 'MANAGER' && payload.role !== 'ENGINEER')) {
      return NextResponse.json({ error: 'Không có quyền tạo task' }, { status: 403 })
    }

    const { projectId, title, description, priority, assignedToId, dueDate } = await request.json()

    if (!projectId || !title) {
      return NextResponse.json({ error: 'Thiếu thông tin dự án hoặc tiêu đề task' }, { status: 400 })
    }

    const task = await prisma.task.create({
      data: {
        projectId,
        title,
        description,
        priority: priority || 'MEDIUM',
        assignedToId: assignedToId || null,
        createdById: payload.userId,
        dueDate: dueDate ? new Date(dueDate) : null,
      },
    })

    return NextResponse.json({ success: true, task })
  } catch (error: any) {
    console.error('Create task error:', error)
    return NextResponse.json({ error: 'Lỗi tạo task' }, { status: 500 })
  }
}
