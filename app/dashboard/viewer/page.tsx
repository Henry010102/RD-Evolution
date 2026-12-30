'use client'

import { useState, useEffect, useRef } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Stage, useGLTF } from '@react-three/drei'
import Link from 'next/link'
import { 
  ArrowLeft, Box, Upload, Eye, EyeOff, Plus, Trash2, FileText, Download, 
  Settings, Layers, Palette, ZoomIn, RefreshCw, CheckCircle, AlertCircle, FileSpreadsheet 
} from 'lucide-react'

// 3D Model component loader with fallback
function ModelLoader({ url, scale, format }: { url: string; scale: number; format: string }) {
  // If URL is a valid http/blob .glb or sample, try to load
  try {
    if (url && (url.endsWith('.glb') || url.endsWith('.gltf') || url.includes('http'))) {
      const { scene } = useGLTF(url)
      return <primitive object={scene} scale={[scale, scale, scale]} />
    }
  } catch (e) {
    console.warn("Failed to load GLTF, falling back to geometric assembly", e)
  }

  // Fallback procedural CAD assembly representation
  return (
    <group scale={[scale, scale, scale]}>
      {/* Base frame */}
      <mesh position={[0, -1, 0]}>
        <boxGeometry args={[4, 0.4, 2]} />
        <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.8} />
      </mesh>
      {/* Conveyor belt */}
      <mesh position={[0, -0.6, 0]}>
        <boxGeometry args={[3.6, 0.2, 1.6]} />
        <meshStandardMaterial color="#0ea5e9" roughness={0.2} metalness={0.5} />
      </mesh>
      {/* Motor unit */}
      <mesh position={[-1.5, 0, 0]}>
        <cylinderGeometry args={[0.5, 0.5, 1, 32]} />
        <meshStandardMaterial color="#f59e0b" roughness={0.3} metalness={0.9} />
      </mesh>
      {/* Sensor box */}
      <mesh position={[1.2, 0.2, 0.6]}>
        <boxGeometry args={[0.6, 0.6, 0.6]} />
        <meshStandardMaterial color="#ef4444" roughness={0.5} metalness={0.2} />
      </mesh>
    </group>
  )
}

interface ModelItem {
  id: string
  name: string
  isVisible: boolean
  fileName: string
  format: string
  fileUrl: string
  fileSize: number
  defaultScale: number
  backgroundColor: string
  creator?: { fullName: string }
  attachments: Array<{
    id: string
    fileName: string
    fileType: string
    extension: string
    fileUrl: string
    fileSize: number
  }>
}

export default function Viewer3DPage() {
  const [models, setModels] = useState<ModelItem[]>([])
  const [selectedModel, setSelectedModel] = useState<ModelItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [projects, setProjects] = useState<Array<{ id: string; code: string; name: string }>>([])
  const [selectedProjectId, setSelectedProjectId] = useState<string>('')
  
  // Admin controls state
  const [scale, setScale] = useState<number>(1.0)
  const [bgColor, setBgColor] = useState<string>('#0f172a')
  const [activeTab, setActiveTab] = useState<'bom' | 'attachments' | 'admin'>('bom')

  // New Model Modal
  const [showAddModal, setShowAddModal] = useState(false)
  const [newModelName, setNewModelName] = useState('')
  const [newModelUrl, setNewModelUrl] = useState('files/sample_conveyor.glb')
  
  // New Attachment Modal
  const [showAttachModal, setShowAttachModal] = useState(false)
  const [attName, setAttName] = useState('')
  const [attUrl, setAttUrl] = useState('')

  useEffect(() => {
    fetchProjectsAndModels()
  }, [selectedProjectId])

  const fetchProjectsAndModels = async () => {
    try {
      setLoading(true)
      const projRes = await fetch('/api/projects')
      const projData = await projRes.json()
      if (projData.projects) {
        setProjects(projData.projects)
        if (!selectedProjectId && projData.projects.length > 0) {
          setSelectedProjectId(projData.projects[0].id)
          return
        }
      }

      const url = selectedProjectId ? `/api/models?projectId=${selectedProjectId}` : '/api/models'
      const modelRes = await fetch(url)
      const modelData = await modelRes.json()
      if (modelData.models) {
        setModels(modelData.models)
        if (modelData.models.length > 0 && (!selectedModel || !modelData.models.find((m: ModelItem) => m.id === selectedModel.id))) {
          setSelectedModel(modelData.models[0])
          setScale(modelData.models[0].defaultScale || 1.0)
          setBgColor(modelData.models[0].backgroundColor || '#0f172a')
        } else if (modelData.models.length === 0) {
          setSelectedModel(null)
        }
      }
    } catch (err) {
      console.error('Error fetching data:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleSelectModel = (model: ModelItem) => {
    setSelectedModel(model)
    setScale(model.defaultScale || 1.0)
    setBgColor(model.backgroundColor || '#0f172a')
  }

  const handleToggleVisibility = async (modelId: string, currentVisible: boolean, e: React.MouseEvent) => {
    e.stopPropagation()
    try {
      const res = await fetch(`/api/models/${modelId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isVisible: !currentVisible }),
      })
      if (res.ok) {
        setModels(models.map(m => m.id === modelId ? { ...m, isVisible: !currentVisible } : m))
        if (selectedModel?.id === modelId) {
          setSelectedModel({ ...selectedModel, isVisible: !currentVisible })
        }
      }
    } catch (err) {
      console.error('Toggle visibility error:', err)
    }
  }

  const handleUpdateProperties = async () => {
    if (!selectedModel) return
    try {
      const res = await fetch(`/api/models/${selectedModel.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ defaultScale: scale, backgroundColor: bgColor }),
      })
      if (res.ok) {
        alert('Đã lưu cấu hình mô hình 3D thành công!')
        fetchProjectsAndModels()
      } else {
        const data = await res.json()
        alert(data.error || 'Lỗi lưu cấu hình')
      }
    } catch (err) {
      console.error('Update properties error:', err)
    }
  }

  const handleCreateModel = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProjectId || !newModelName) return
    try {
      const res = await fetch('/api/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedProjectId,
          name: newModelName,
          fileName: newModelName + '.glb',
          format: 'glb',
          fileUrl: newModelUrl,
          fileSize: 2048576,
          defaultScale: 1.0,
          backgroundColor: '#0f172a',
        }),
      })
      if (res.ok) {
        setShowAddModal(false)
        setNewModelName('')
        fetchProjectsAndModels()
      } else {
        const data = await res.json()
        alert(data.error || 'Lỗi thêm mô hình')
      }
    } catch (err) {
      console.error('Create model error:', err)
    }
  }

  const handleAddAttachment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedModel || !attName) return
    try {
      const res = await fetch(`/api/models/${selectedModel.id}/attachments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: attName,
          fileType: attName.endsWith('.pdf') ? 'DRAWING' : 'BOM',
          extension: attName.split('.').pop() || 'pdf',
          fileUrl: attUrl || 'files/sample_drawing.pdf',
          fileSize: 1048576,
        }),
      })
      if (res.ok) {
        setShowAttachModal(false)
        setAttName('')
        setAttUrl('')
        fetchProjectsAndModels()
      } else {
        const data = await res.json()
        alert(data.error || 'Lỗi thêm tài liệu đính kèm')
      }
    } catch (err) {
      console.error('Add attachment error:', err)
    }
  }

  const handleDeleteModel = async (modelId: string) => {
    if (!confirm('Bạn có chắc chắn muốn xóa mô hình 3D này và toàn bộ tài liệu đính kèm?')) return
    try {
      const res = await fetch(`/api/models/${modelId}`, { method: 'DELETE' })
      if (res.ok) {
        setSelectedModel(null)
        fetchProjectsAndModels()
      } else {
        const data = await res.json()
        alert(data.error || 'Lỗi xóa mô hình')
      }
    } catch (err) {
      console.error('Delete model error:', err)
    }
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800 px-6 py-4 flex items-center justify-between bg-slate-950">
        <div className="flex items-center space-x-4">
          <Link href="/dashboard" className="p-2 text-slate-400 hover:text-white rounded-lg bg-slate-800 transition">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-lg font-bold flex items-center space-x-2">
              <Box className="h-5 w-5 text-indigo-400" />
              <span>Trình xem 3D & Quản trị PDM (CAD Web Viewer)</span>
            </h1>
            <p className="text-xs text-slate-400">
              Dự án: {projects.find(p => p.id === selectedProjectId)?.name || 'Đang tải...'}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          {/* Project selector */}
          <select
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
            className="bg-slate-900 text-xs border border-slate-700 rounded-lg px-3 py-2 text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            {projects.map(p => (
              <option key={p.id} value={p.id}>[{p.code}] {p.name}</option>
            ))}
          </select>

          <button
            onClick={() => setShowAddModal(true)}
            className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold rounded-lg shadow transition flex items-center space-x-1"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm mô hình 3D</span>
          </button>
        </div>
      </header>

      {/* Split-Layout Workspace */}
      <div className="flex-1 h-[calc(100vh-73px)] relative flex overflow-hidden">
        {/* Left Sidebar: Model List & Admin Controls */}
        <div className="w-80 bg-slate-950 border-r border-slate-800 flex flex-col">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1.5">
              <Layers className="h-4 w-4 text-indigo-400" />
              <span>Cấu trúc Cụm Lắp Ráp (Assemblies)</span>
            </h2>
            <span className="text-xs bg-slate-800 px-2 py-0.5 rounded text-slate-300">{models.length}</span>
          </div>

          {/* Model List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {loading ? (
              <p className="text-xs text-slate-500 text-center py-4">Đang tải danh sách...</p>
            ) : models.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">Chưa có mô hình 3D nào trong dự án.</p>
            ) : (
              models.map((model) => (
                <div
                  key={model.id}
                  onClick={() => handleSelectModel(model)}
                  className={`p-3 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                    selectedModel?.id === model.id
                      ? 'bg-indigo-950/40 border-indigo-500/50 shadow-md'
                      : 'bg-slate-900/60 border-slate-800 hover:bg-slate-900'
                  }`}
                >
                  <div className="flex items-center space-x-3 overflow-hidden">
                    <Box className={`h-5 w-5 flex-shrink-0 ${model.isVisible ? 'text-indigo-400' : 'text-slate-600'}`} />
                    <div className="overflow-hidden">
                      <p className={`text-xs font-semibold truncate ${model.isVisible ? 'text-slate-200' : 'text-slate-500 line-through'}`}>
                        {model.name}
                      </p>
                      <p className="text-[10px] text-slate-400">{model.format.toUpperCase()} • {(model.fileSize / 1024 / 1024).toFixed(1)} MB</p>
                    </div>
                  </div>

                  <div className="flex items-center space-x-1">
                    <button
                      onClick={(e) => handleToggleVisibility(model.id, model.isVisible, e)}
                      className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800"
                      title={model.isVisible ? 'Ẩn mô hình' : 'Hiện mô hình'}
                    >
                      {model.isVisible ? <Eye className="h-4 w-4 text-emerald-400" /> : <EyeOff className="h-4 w-4 text-slate-600" />}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Admin / Config Panel at bottom of sidebar */}
          {selectedModel && (
            <div className="p-4 bg-slate-900 border-t border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-300 flex items-center space-x-1">
                  <Settings className="h-3.5 w-3.5 text-indigo-400" />
                  <span>Cấu hình Hiển thị 3D</span>
                </span>
                <button
                  onClick={() => handleDeleteModel(selectedModel.id)}
                  className="text-red-400 hover:text-red-300 p-1"
                  title="Xóa mô hình"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Tỷ lệ phóng to (Scale): {scale}x</label>
                  <input
                    type="range"
                    min="0.2"
                    max="3.0"
                    step="0.1"
                    value={scale}
                    onChange={(e) => setScale(parseFloat(e.target.value))}
                    className="w-full accent-indigo-500 cursor-pointer"
                  />
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Màu nền Viewport</label>
                  <div className="flex items-center space-x-2">
                    {['#0f172a', '#1e293b', '#000000', '#ffffff'].map((c) => (
                      <button
                        key={c}
                        onClick={() => setBgColor(c)}
                        className={`w-6 h-6 rounded-full border ${bgColor === c ? 'border-indigo-400 ring-2 ring-indigo-500/50' : 'border-slate-700'}`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>

                <button
                  onClick={handleUpdateProperties}
                  className="w-full py-1.5 bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold rounded shadow transition mt-2"
                >
                  Lưu Cấu Hình
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Center: 3D Viewport */}
        <div className="flex-1 relative flex flex-col">
          {selectedModel && selectedModel.isVisible ? (
            <div className="flex-1 relative">
              <Canvas shadows camera={{ position: [5, 5, 5], fov: 50 }}>
                <color attach="background" args={[bgColor]} />
                <Stage intensity={0.7} environment="city">
                  <ModelLoader url={selectedModel.fileUrl} scale={scale} format={selectedModel.format} />
                </Stage>
                <OrbitControls autoRotate autoRotateSpeed={0.5} />
              </Canvas>

              {/* Viewport Overlay Info */}
              <div className="absolute top-4 left-4 bg-slate-950/80 backdrop-blur border border-slate-800 px-4 py-2 rounded-xl text-xs space-y-1 shadow-lg">
                <p className="font-bold text-slate-200">{selectedModel.name}</p>
                <p className="text-[10px] text-emerald-400 flex items-center space-x-1">
                  <CheckCircle className="h-3 w-3" />
                  <span>Trạng thái: Đã ban hành (Released)</span>
                </p>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center bg-slate-900 text-slate-500 text-sm">
              {selectedModel ? 'Mô hình đang bị ẩn (Invisible).' : 'Vui lòng chọn mô hình 3D từ danh sách bên trái.'}
            </div>
          )}
        </div>

        {/* Right Sidebar: Attachments & BOM Panel */}
        <div className="w-80 bg-slate-950 border-l border-slate-800 flex flex-col">
          {/* Tabs */}
          <div className="flex border-b border-slate-800">
            <button
              onClick={() => setActiveTab('bom')}
              className={`flex-1 py-3 text-xs font-semibold border-b-2 transition ${
                activeTab === 'bom' ? 'border-indigo-500 text-indigo-400 bg-slate-900/50' : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Vật tư (BOM)
            </button>
            <button
              onClick={() => setActiveTab('attachments')}
              className={`flex-1 py-3 text-xs font-semibold border-b-2 transition ${
                activeTab === 'attachments' ? 'border-indigo-500 text-indigo-400 bg-slate-900/50' : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Tài liệu & Bản vẽ
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {activeTab === 'bom' ? (
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Danh mục Vật tư (BOM)</h3>
                <div className="space-y-2">
                  <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800 text-xs flex justify-between items-center">
                    <div>
                      <p className="font-semibold text-slate-200">01. Khung Inox định hình</p>
                      <p className="text-[10px] text-slate-400">Vật liệu: SUS304</p>
                    </div>
                    <span className="text-xs font-medium bg-slate-800 px-2 py-1 rounded text-slate-300">1 bộ</span>
                  </div>
                  <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800 text-xs flex justify-between items-center">
                    <div>
                      <p className="font-semibold text-slate-200">02. Motor bước 57BYH</p>
                      <p className="text-[10px] text-slate-400">Công suất: 24V 3A</p>
                    </div>
                    <span className="text-xs font-medium bg-slate-800 px-2 py-1 rounded text-slate-300">2 cái</span>
                  </div>
                  <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800 text-xs flex justify-between items-center">
                    <div>
                      <p className="font-semibold text-slate-200">03. Băng tải PU trắng</p>
                      <p className="text-[10px] text-slate-400">Dày 2mm, nhám</p>
                    </div>
                    <span className="text-xs font-medium bg-slate-800 px-2 py-1 rounded text-slate-300">1.5 m</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Tài liệu đính kèm</h3>
                  {selectedModel && (
                    <button
                      onClick={() => setShowAttachModal(true)}
                      className="px-2 py-1 bg-indigo-600 hover:bg-indigo-500 text-[10px] font-semibold rounded transition flex items-center space-x-1"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Thêm tài liệu</span>
                    </button>
                  )}
                </div>

                <div className="space-y-2">
                  {selectedModel?.attachments && selectedModel.attachments.length > 0 ? (
                    selectedModel.attachments.map((att) => (
                      <div key={att.id} className="p-2.5 bg-slate-900 rounded-lg border border-slate-800 text-xs flex items-center justify-between">
                        <div className="flex items-center space-x-2 overflow-hidden">
                          <FileText className="h-4 w-4 text-red-400 flex-shrink-0" />
                          <div className="overflow-hidden">
                            <p className="font-medium text-slate-200 truncate">{att.fileName}</p>
                            <p className="text-[10px] text-slate-400">{att.extension.toUpperCase()} • {(att.fileSize / 1024 / 1024).toFixed(1)} MB</p>
                          </div>
                        </div>
                        <a
                          href={att.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 text-slate-400 hover:text-white rounded bg-slate-800 hover:bg-indigo-600 transition"
                          title="Tải xuống / Xem"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500 text-center py-4">Chưa có tài liệu đính kèm cho mô hình này.</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Action */}
          <div className="p-4 border-t border-slate-800">
            {selectedModel && (
              <a
                href={selectedModel.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow transition flex items-center justify-center space-x-2"
              >
                <Download className="h-4 w-4" />
                <span>Tải xuống File 3D Gốc (.GLB)</span>
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Add Model Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <Box className="h-5 w-5 text-indigo-400" />
              <span>Thêm Mô Hình 3D Mới</span>
            </h3>
            <form onSubmit={handleCreateModel} className="space-y-4 text-xs">
              <div>
                <label className="text-slate-300 block mb-1 font-medium">Tên mô hình / Cụm lắp ráp</label>
                <input
                  type="text"
                  required
                  value={newModelName}
                  onChange={(e) => setNewModelName(e.target.value)}
                  placeholder="Ví dụ: Cụm cơ cấu tay gắp robot"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-slate-300 block mb-1 font-medium">Đường dẫn file (URL / S3 Key)</label>
                <input
                  type="text"
                  required
                  value={newModelUrl}
                  onChange={(e) => setNewModelUrl(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-semibold"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-semibold"
                >
                  Thêm Mô Hình
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Attachment Modal */}
      {showAttachModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <FileText className="h-5 w-5 text-indigo-400" />
              <span>Thêm Tài Liệu Đính Kèm / Bản Vẽ</span>
            </h3>
            <form onSubmit={handleAddAttachment} className="space-y-4 text-xs">
              <div>
                <label className="text-slate-300 block mb-1 font-medium">Tên tài liệu / Bản vẽ</label>
                <input
                  type="text"
                  required
                  value={attName}
                  onChange={(e) => setAttName(e.target.value)}
                  placeholder="Ví dụ: Ban_ve_che_tao_conveyor.pdf"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-slate-300 block mb-1 font-medium">Đường dẫn file (URL)</label>
                <input
                  type="text"
                  required
                  value={attUrl}
                  onChange={(e) => setAttUrl(e.target.value)}
                  placeholder="files/sample_drawing.pdf"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAttachModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-semibold"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-semibold"
                >
                  Thêm Tài Liệu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
