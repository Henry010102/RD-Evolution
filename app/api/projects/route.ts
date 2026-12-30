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

    const payload = verifyToken(token)
    if (!payload) {
      return NextResponse.json({ error: 'Token không hợp lệ' }, { status: 401 })
    }

    const projects = await prisma.project.findMany({
      include: {
        createdBy: {
          select: { fullName: true, department: true },
        },
        _count: {
          select: { tasks: true, files: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return NextResponse.json({ projects })
  } catch (error: any) {
    console.error('Get projects error:', error)
    return NextResponse.json({ error: 'Lỗi tải danh sách dự án' }, { status: 500 })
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
    if (!payload || (payload.role !== 'ADMIN' && payload.role !== 'MANAGER')) {
      return NextResponse.json({ error: 'Không có quyền tạo dự án' }, { status: 403 })
    }

    const { code, name, description } = await request.json()

    if (!code || !name) {
      return NextResponse.json({ error: 'Thiếu mã dự án hoặc tên dự án' }, { status: 400 })
    }

    const project = await prisma.project.create({
      data: {
        code,
        name,
        description,
        createdById: payload.userId,
      },
    })

    return NextResponse.json({ success: true, project })
  } catch (error: any) {
    console.error('Create project error:', error)
    return NextResponse.json({ error: 'Lỗi tạo dự án (có thể trùng mã dự án)' }, { status: 500 })
  }
}
