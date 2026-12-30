import { cookies } from 'next/headers'
import { verifyToken } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { FolderKanban, CheckSquare, FileBox, ShieldAlert, LogOut, Cpu, Users } from 'lucide-react'

export default async function DashboardPage() {
  const cookieStore = cookies()
  const token = cookieStore.get('token')?.value

  if (!token) {
    redirect('/login')
  }

  const payload = verifyToken(token)
  if (!payload) {
    redirect('/login')
  }

  // Fetch counts & stats
  const projectCount = await prisma.project.count()
  const taskCount = await prisma.task.count()
  const fileCount = await prisma.designFile.count()
  const recentProjects = await prisma.project.findMany({
    take: 5,
    orderBy: { createdAt: 'desc' },
    include: { createdBy: { select: { fullName: true } } },
  })

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Top Header */}
      <header className="bg-white shadow-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Cpu className="h-8 w-8 text-indigo-600" />
            <h1 className="text-xl font-bold text-slate-900">R&D PDM & Task Portal</h1>
          </div>
          <div className="flex items-center space-x-4">
            <div className="text-right">
              <p className="text-sm font-semibold text-slate-900">{payload.email}</p>
              <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-indigo-100 text-indigo-800">
                {payload.role} • {payload.department}
              </span>
            </div>
            <form action="/api/auth/logout" method="POST">
              <button
                type="submit"
                className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-slate-100"
                title="Đăng xuất"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Welcome Banner */}
        <div className="bg-gradient-to-r from-indigo-600 to-violet-600 rounded-2xl p-6 text-white shadow-lg">
          <h2 className="text-2xl font-bold">Chào mừng trở lại, {payload.role}!</h2>
          <p className="mt-2 text-indigo-100 text-sm">
            Hệ thống quản lý thiết kế R&D, kiểm soát phiên bản tài liệu 3D và giao việc kỹ thuật số.
          </p>
          <div className="mt-6 flex flex-wrap gap-4">
            <Link
              href="/dashboard/projects"
              className="px-4 py-2 bg-white text-indigo-600 font-semibold rounded-lg shadow hover:bg-indigo-50 transition"
            >
              Quản lý Dự án
            </Link>
            <Link
              href="/dashboard/tasks"
              className="px-4 py-2 bg-indigo-500 text-white font-semibold rounded-lg shadow hover:bg-indigo-400 transition"
            >
              Danh sách Task
            </Link>
            <Link
              href="/dashboard/viewer"
              className="px-4 py-2 bg-violet-500 text-white font-semibold rounded-lg shadow hover:bg-violet-400 transition"
            >
              Trình xem 3D & Bản vẽ
            </Link>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Tổng số Dự án</p>
              <h3 className="text-3xl font-bold text-slate-900 mt-1">{projectCount}</h3>
            </div>
            <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
              <FolderKanban className="h-8 w-8" />
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Task Thiết kế</p>
              <h3 className="text-3xl font-bold text-slate-900 mt-1">{taskCount}</h3>
            </div>
            <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
              <CheckSquare className="h-8 w-8" />
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Tài liệu PDM</p>
              <h3 className="text-3xl font-bold text-slate-900 mt-1">{fileCount}</h3>
            </div>
            <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
              <FileBox className="h-8 w-8" />
            </div>
          </div>
        </div>

        {/* Recent Projects Section */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-slate-900">Dự án R&D gần đây</h3>
            <Link href="/dashboard/projects" className="text-sm font-medium text-indigo-600 hover:text-indigo-500">
              Xem tất cả →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentProjects.map((project) => (
              <div key={project.id} className="py-3 flex items-center justify-between">
                <div>
                  <span className="inline-block px-2 py-0.5 text-xs font-semibold bg-slate-100 text-slate-700 rounded mr-2">
                    {project.code}
                  </span>
                  <span className="font-semibold text-slate-900">{project.name}</span>
                  <p className="text-xs text-slate-500 mt-0.5">{project.description || 'Không có mô tả'}</p>
                </div>
                <div className="text-right text-xs text-slate-500">
                  <span>Tạo bởi: {project.createdBy.fullName}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  )
}
