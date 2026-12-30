'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Đăng nhập thất bại')
      }

      router.push('/dashboard')
      router.refresh()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Quick credentials filler for testing/demo
  const fillDemo = (roleEmail: string) => {
    setEmail(roleEmail)
    setPassword('123456')
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-900 px-4">
      <div className="w-full max-w-md space-y-8 rounded-2xl bg-white p-8 shadow-2xl">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900">R&D PDM & Task Portal</h2>
          <p className="mt-2 text-sm text-slate-600">Hệ thống quản lý thiết kế R&D & Phân phối bản vẽ an toàn</p>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700 border border-red-200">
            {error}
          </div>
        )}

        <form className="mt-8 space-y-6" onSubmit={handleLogin}>
          <div>
            <label className="block text-sm font-medium text-slate-700">Email đăng nhập</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@rdevolution.com"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Mật khẩu</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:ring-offset-2 disabled:opacity-50"
          >
            {loading ? 'Đang xử lý...' : 'Đăng nhập hệ thống'}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-6">
          <p className="text-xs text-center text-slate-500 mb-3">Tài khoản demo nhanh (Mật khẩu chung: <code className="font-semibold text-slate-700">123456</code>):</p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => fillDemo('admin@rdevolution.com')}
              className="rounded bg-slate-100 p-2 text-slate-700 hover:bg-slate-200 text-left font-medium"
            >
              👑 Admin (IT Head)
            </button>
            <button
              type="button"
              onClick={() => fillDemo('manager@rdevolution.com')}
              className="rounded bg-slate-100 p-2 text-slate-700 hover:bg-slate-200 text-left font-medium"
            >
              📊 Manager (R&D Lead)
            </button>
            <button
              type="button"
              onClick={() => fillDemo('engineer@rdevolution.com')}
              className="rounded bg-slate-100 p-2 text-slate-700 hover:bg-slate-200 text-left font-medium"
            >
              ⚙️ Engineer (3D Designer)
            </button>
            <button
              type="button"
              onClick={() => fillDemo('viewer@rdevolution.com')}
              className="rounded bg-slate-100 p-2 text-slate-700 hover:bg-slate-200 text-left font-medium"
            >
              🏭 Viewer (Production/QC)
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
