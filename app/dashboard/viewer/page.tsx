'use client'

import React, { useState, useEffect, useRef, Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Stage, useGLTF } from '@react-three/drei'
import Link from 'next/link'
import { 
  ArrowLeft, Box, Upload, Eye, EyeOff, Plus, Trash2, FileText, Download, 
  Settings, Layers, Palette, ZoomIn, RefreshCw, CheckCircle, AlertCircle, FileSpreadsheet, 
  ChevronRight, ChevronDown, Cpu, Shield, Compass, FileCheck
} from 'lucide-react'

// Assembly Node interface
interface AssemblyNode {
  id: string
  name: string
  partNumber: string
  nodeType: string
  material?: string
  mass?: number
  isIsolated?: boolean
  isVisible: boolean
  children?: AssemblyNode[]
  drawings?: Array<{
    id: string
    title: string
    drawingNumber: string
    fileUrl: string
    fileSize: number
    extension: string
  }>
}

// Error boundary for Three.js GLTF loader
class GLTFErrorBoundary extends React.Component<{ fallback: React.ReactNode; children: React.ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError(error: any) {
    return { hasError: true };
  }
  componentDidCatch(error: any, errorInfo: any) {
    console.warn("GLTF Load Error (falling back to procedural 3D model):", error);
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

// Actual GLTF file loader component
function ActualGLTFModel({ url, scale }: { url: string; scale: number }) {
  const { scene } = useGLTF(url)
  return <primitive object={scene} scale={[scale, scale, scale]} />
}

// 3D Model component loader with fallback & recursive highlighting/isolation
function ModelLoader({ 
  url, 
  scale, 
  format, 
  selectedNodeId, 
  onSelectNode 
}: { 
  url: string; 
  scale: number; 
  format: string;
  selectedNodeId?: string | null;
  onSelectNode?: (nodeName: string) => void;
}) {
  const proceduralFallback = (
    <group scale={[scale, scale, scale]}>
      {/* Base frame */}
      <mesh 
        position={[0, -1, 0]}
        onClick={(e) => { e.stopPropagation(); onSelectNode?.('Khung Inox định hình'); }}
      >
        <boxGeometry args={[4, 0.4, 2]} />
        <meshStandardMaterial 
          color={selectedNodeId === 'Frame' ? '#6366f1' : '#334155'} 
          roughness={0.4} 
          metalness={0.8} 
        />
      </mesh>
      {/* Conveyor belt */}
      <mesh 
        position={[0, -0.6, 0]}
        onClick={(e) => { e.stopPropagation(); onSelectNode?.('Băng tải PU trắng'); }}
      >
        <boxGeometry args={[3.6, 0.2, 1.6]} />
        <meshStandardMaterial 
          color={selectedNodeId === 'Belt' ? '#6366f1' : '#0ea5e9'} 
          roughness={0.2} 
          metalness={0.5} 
        />
      </mesh>
      {/* Motor unit */}
      <group position={[-1.5, 0, 0]}>
        <mesh 
          onClick={(e) => { e.stopPropagation(); onSelectNode?.('Motor bước 57BYH'); }}
        >
          <cylinderGeometry args={[0.5, 0.5, 1, 32]} />
          <meshStandardMaterial 
            color={selectedNodeId === 'Motor' ? '#6366f1' : '#f59e0b'} 
            roughness={0.3} 
            metalness={0.9} 
          />
        </mesh>
      </group>
      {/* Sensor box */}
      <mesh 
        position={[1.2, 0.2, 0.6]}
        onClick={(e) => { e.stopPropagation(); onSelectNode?.('Cảm biến quang điện'); }}
      >
        <boxGeometry args={[0.6, 0.6, 0.6]} />
        <meshStandardMaterial 
          color={selectedNodeId === 'Sensor' ? '#6366f1' : '#ef4444'} 
          roughness={0.5} 
          metalness={0.2} 
        />
      </mesh>
    </group>
  )

  if (url && (url.startsWith('/uploads/') || url.startsWith('http') || format === 'glb' || format === 'gltf')) {
    return (
      <GLTFErrorBoundary fallback={proceduralFallback}>
        <Suspense fallback={null}>
          <ActualGLTFModel url={url} scale={scale} />
        </Suspense>
      </GLTFErrorBoundary>
    )
  }

  return proceduralFallback;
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
  
  // Assembly Nodes Tree state
  const [assemblyNodes, setAssemblyNodes] = useState<AssemblyNode[]>([])
  const [selectedNode, setSelectedNode] = useState<AssemblyNode | null>(null)
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({})

  // Admin controls state
  const [scale, setScale] = useState<number>(1.0)
  const [bgColor, setBgColor] = useState<string>('#0f172a')
  const [activeTab, setActiveTab] = useState<'bom' | 'tree' | 'drawings' | 'admin'>('tree')

  // New Model Modal
  const [showAddModal, setShowAddModal] = useState(false)
  const [newModelName, setNewModelName] = useState('')
  const [newModelUrl, setNewModelUrl] = useState('files/sample_conveyor.glb')
  const [newModelFile, setNewModelFile] = useState<File | null>(null)
  const [newModelUploadType, setNewModelUploadType] = useState<'file' | 'url'>('file')
  const [uploading, setUploading] = useState(false)
  
  // New Drawing Mapping Modal
  const [showDrawingModal, setShowDrawingModal] = useState(false)
  const [drawingTitle, setDrawingTitle] = useState('')
  const [drawingNumber, setDrawingNumber] = useState('')
  const [drawingUrl, setDrawingUrl] = useState('files/sample_drawing.pdf')
  const [drawingUploadType, setDrawingUploadType] = useState<'file' | 'url'>('file')
  const [drawingFile, setDrawingFile] = useState<File | null>(null)
  const [drawingUploading, setDrawingUploading] = useState(false)

  useEffect(() => {
    fetchProjectsAndModels()
  }, [selectedProjectId])

  useEffect(() => {
    if (selectedModel) {
      fetchAssemblyNodes(selectedModel.id)
    } else {
      setAssemblyNodes([])
      setSelectedNode(null)
    }
  }, [selectedModel])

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

  const fetchAssemblyNodes = async (modelId: string) => {
    try {
      const res = await fetch(`/api/models/${modelId}/nodes`)
      const data = await res.json()
      if (data.nodes) {
        setAssemblyNodes(data.nodes)
        // Auto expand root
        const initialExpanded: Record<string, boolean> = {}
        data.nodes.forEach((n: AssemblyNode) => {
          initialExpanded[n.id] = true
        })
        setExpandedNodes(initialExpanded)
      }
    } catch (err) {
      console.error('Error fetching assembly nodes:', err)
    }
  }

  const handleSelectModel = (model: ModelItem) => {
    setSelectedModel(model)
    setScale(model.defaultScale || 1.0)
    setBgColor(model.backgroundColor || '#0f172a')
  }

  const toggleNodeExpand = (nodeId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setExpandedNodes(prev => ({ ...prev, [nodeId]: !prev[nodeId] }))
  }

  const handleSelectNodeByName = (nodeName: string) => {
    // Find node in tree by name
    const findByName = (nodes: AssemblyNode[]): AssemblyNode | null => {
      for (const n of nodes) {
        if (n.name.toLowerCase().includes(nodeName.toLowerCase())) return n
        if (n.children) {
          const found = findByName(n.children)
          if (found) return found
        }
      }
      return null
    }
    const matched = findByName(assemblyNodes)
    if (matched) {
      setSelectedNode(matched)
      setActiveTab('drawings')
    }
  }

  const handleAddDrawingMapping = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedNode || !selectedModel) return
    setDrawingUploading(true)
    try {
      let res: Response
      if (drawingUploadType === 'file') {
        if (!drawingFile) {
          alert('Vui lòng chọn file bản vẽ từ máy tính')
          setDrawingUploading(false)
          return
        }
        const formData = new FormData()
        formData.append('file', drawingFile)
        formData.append('title', drawingTitle)
        formData.append('drawingNumber', drawingNumber || 'DWG-001')

        res = await fetch(`/api/models/${selectedModel.id}/nodes/${selectedNode.id}/drawings`, {
          method: 'POST',
          body: formData,
        })
      } else {
        res = await fetch(`/api/models/${selectedModel.id}/nodes/${selectedNode.id}/drawings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: drawingTitle,
            drawingNumber: drawingNumber || 'DWG-001',
            fileUrl: drawingUrl,
            fileSize: 1536000,
            extension: 'pdf'
          }),
        })
      }

      if (res.ok) {
        setShowDrawingModal(false)
        setDrawingTitle('')
        setDrawingNumber('')
        setDrawingFile(null)
        fetchAssemblyNodes(selectedModel.id)
        alert('Đã tải lên và liên kết bản vẽ 2D thành công!')
      } else {
        const data = await res.json()
        alert(data.error || 'Lỗi liên kết bản vẽ')
      }
    } catch (err: any) {
      console.error('Add drawing mapping error:', err)
      alert('Lỗi kết nối khi tải lên bản vẽ: ' + (err.message || ''))
    } finally {
      setDrawingUploading(false)
    }
  }

  const renderAssemblyTree = (nodes: AssemblyNode[]) => {
    return nodes.map(node => {
      const hasChildren = node.children && node.children.length > 0
      const isExpanded = expandedNodes[node.id]
      const isSelected = selectedNode?.id === node.id

      return (
        <div key={node.id} className="select-none">
          <div
            onClick={() => setSelectedNode(node)}
            className={`flex items-center justify-between py-1.5 px-2 rounded-lg cursor-pointer transition text-xs ${
              isSelected ? 'bg-indigo-600/30 border border-indigo-500/50 text-white font-medium' : 'hover:bg-slate-900 text-slate-300'
            }`}
          >
            <div className="flex items-center space-x-1.5 overflow-hidden">
              {hasChildren ? (
                <button onClick={(e) => toggleNodeExpand(node.id, e)} className="p-0.5 text-slate-400 hover:text-white">
                  {isExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                </button>
              ) : (
                <span className="w-3.5" />
              )}
              {node.nodeType === 'ASSEMBLY' ? (
                <Layers className="h-3.5 w-3.5 text-amber-400 flex-shrink-0" />
              ) : (
                <Box className="h-3.5 w-3.5 text-indigo-400 flex-shrink-0" />
              )}
              <span className="truncate">{node.name}</span>
            </div>

            <div className="flex items-center space-x-1 text-[10px] text-slate-400 flex-shrink-0">
              <span className="bg-slate-900 px-1.5 py-0.5 rounded border border-slate-800">{node.partNumber}</span>
            </div>
          </div>

          {hasChildren && isExpanded && (
            <div className="pl-4 border-l border-slate-800/80 ml-2 mt-1 space-y-1">
              {renderAssemblyTree(node.children!)}
            </div>
          )}
        </div>
      )
    })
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
              <span>Trình xem 3D & Quản trị PDM (Cây Lắp Ráp & Bản Vẽ)</span>
            </h1>
            <p className="text-xs text-slate-400">
              Dự án: {projects.find(p => p.id === selectedProjectId)?.name || 'Đang tải...'}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-3">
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
        {/* Left Sidebar: Assembly Tree (Assemblies & Parts) */}
        <div className="w-80 bg-slate-950 border-r border-slate-800 flex flex-col">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center space-x-1.5">
              <Layers className="h-4 w-4 text-indigo-400" />
              <span>Cây Lắp Ráp (Assembly Tree)</span>
            </h2>
            <span className="text-xs bg-slate-800 px-2 py-0.5 rounded text-slate-300">
              {assemblyNodes.length} cụm
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-1">
            {loading ? (
              <p className="text-xs text-slate-500 text-center py-4">Đang tải cây lắp ráp...</p>
            ) : assemblyNodes.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-4">Chưa có cây phân cấp linh kiện cho mô hình này.</p>
            ) : (
              renderAssemblyTree(assemblyNodes)
            )}
          </div>

          {/* Model Selector footer in sidebar */}
          <div className="p-3 bg-slate-900 border-t border-slate-800">
            <p className="text-[11px] text-slate-400 mb-1 font-medium">Danh sách mô hình 3D:</p>
            <select
              value={selectedModel?.id || ''}
              onChange={(e) => {
                const found = models.find(m => m.id === e.target.value)
                if (found) handleSelectModel(found)
              }}
              className="w-full bg-slate-950 text-xs border border-slate-700 rounded-lg px-2.5 py-2 text-slate-200 focus:outline-none focus:border-indigo-500"
            >
              {models.map(m => (
                <option key={m.id} value={m.id}>{m.name} ({m.format.toUpperCase()})</option>
              ))}
            </select>
          </div>
        </div>

        {/* Center: 3D Viewport with Raycasting & Isolation */}
        <div className="flex-1 relative flex flex-col">
          {selectedModel && selectedModel.isVisible ? (
            <div className="flex-1 relative">
              <Canvas shadows camera={{ position: [5, 5, 5], fov: 50 }}>
                <color attach="background" args={[bgColor]} />
                <Stage intensity={0.7} environment="city">
                  <ModelLoader 
                    url={selectedModel.fileUrl} 
                    scale={scale} 
                    format={selectedModel.format}
                    selectedNodeId={selectedNode ? selectedNode.name.includes('Khung') ? 'Frame' : selectedNode.name.includes('Motor') ? 'Motor' : selectedNode.name.includes('Băng tải') ? 'Belt' : selectedNode.name.includes('Cảm biến') ? 'Sensor' : null : null}
                    onSelectNode={handleSelectNodeByName}
                  />
                </Stage>
                <OrbitControls autoRotate={!selectedNode} autoRotateSpeed={0.5} />
              </Canvas>

              {/* Viewport Overlay Info */}
              <div className="absolute top-4 left-4 bg-slate-950/80 backdrop-blur border border-slate-800 px-4 py-3 rounded-xl text-xs space-y-1 shadow-lg max-w-sm">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200">{selectedModel.name}</span>
                  <span className="text-[10px] bg-emerald-950 text-emerald-400 px-2 py-0.5 rounded border border-emerald-800">Đã Phát Hành</span>
                </div>
                {selectedNode && (
                  <p className="text-indigo-400 font-semibold text-[11px] pt-1 border-t border-slate-800">
                    Đang chọn: {selectedNode.name} [{selectedNode.partNumber}]
                  </p>
                )}
                <p className="text-[10px] text-slate-400">💡 Mẹo: Nhấp vào các linh kiện trên 3D hoặc Cây lắp ráp để chọn và xem bản vẽ 2D tương ứng.</p>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center bg-slate-900 text-slate-500 text-sm">
              {selectedModel ? 'Mô hình đang bị ẩn (Invisible).' : 'Vui lòng chọn mô hình 3D.'}
            </div>
          )}
        </div>

        {/* Right Sidebar: Context-Aware Drawing Mapping & BOM */}
        <div className="w-80 bg-slate-950 border-l border-slate-800 flex flex-col">
          {/* Tabs */}
          <div className="flex border-b border-slate-800">
            <button
              onClick={() => setActiveTab('tree')}
              className={`flex-1 py-3 text-xs font-semibold border-b-2 transition ${
                activeTab === 'tree' ? 'border-indigo-500 text-indigo-400 bg-slate-900/50' : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Thuộc tính & Bản vẽ
            </button>
            <button
              onClick={() => setActiveTab('bom')}
              className={`flex-1 py-3 text-xs font-semibold border-b-2 transition ${
                activeTab === 'bom' ? 'border-indigo-500 text-indigo-400 bg-slate-900/50' : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Vật tư (BOM)
            </button>
            <button
              onClick={() => setActiveTab('admin')}
              className={`flex-1 py-3 text-xs font-semibold border-b-2 transition ${
                activeTab === 'admin' ? 'border-indigo-500 text-indigo-400 bg-slate-900/50' : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              Cấu hình
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
            {activeTab === 'tree' && (
              <div className="space-y-4">
                {selectedNode ? (
                  <div className="space-y-3">
                    <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-indigo-300">{selectedNode.name}</span>
                        <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded text-slate-300">{selectedNode.partNumber}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 pt-1 border-t border-slate-800">
                        <div>Loại: <span className="text-slate-200">{selectedNode.nodeType}</span></div>
                        <div>Vật liệu: <span className="text-slate-200">{selectedNode.material || 'N/A'}</span></div>
                        <div>Khối lượng: <span className="text-slate-200">{selectedNode.mass ? `${selectedNode.mass} kg` : 'N/A'}</span></div>
                      </div>
                    </div>

                    {/* Mapped Drawings */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="font-semibold text-slate-400 uppercase tracking-wider text-[11px]">Bản vẽ 2D / PDF liên kết</h4>
                        <button
                          onClick={() => setShowDrawingModal(true)}
                          className="px-2 py-1 bg-indigo-600 hover:bg-indigo-500 text-[10px] font-semibold rounded transition flex items-center space-x-1"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Thêm bản vẽ</span>
                        </button>
                      </div>

                      {selectedNode.drawings && selectedNode.drawings.length > 0 ? (
                        selectedNode.drawings.map(dwg => (
                          <div key={dwg.id} className="p-2.5 bg-slate-900 rounded-lg border border-slate-800 flex items-center justify-between">
                            <div className="flex items-center space-x-2 overflow-hidden">
                              <FileCheck className="h-4 w-4 text-emerald-400 flex-shrink-0" />
                              <div className="overflow-hidden">
                                <p className="font-medium text-slate-200 truncate">{dwg.title}</p>
                                <p className="text-[10px] text-slate-400">{dwg.drawingNumber} • {(dwg.fileSize / 1024 / 1024).toFixed(1)} MB</p>
                              </div>
                            </div>
                            <a
                              href={dwg.fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 text-slate-400 hover:text-white rounded bg-slate-800 hover:bg-indigo-600 transition"
                              title="Xem bản vẽ"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        ))
                      ) : (
                        <p className="text-slate-500 text-center py-4 bg-slate-900/50 rounded-lg">Chưa có bản vẽ 2D nào được liên kết với linh kiện này.</p>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-500 text-center py-8">Vui lòng chọn một cụm lắp ráp hoặc linh kiện từ Cây lắp ráp bên trái để xem thông tin chi tiết và bản vẽ 2D.</p>
                )}
              </div>
            )}

            {activeTab === 'bom' && (
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Danh mục Vật tư Tổng hợp (BOM)</h3>
                <div className="space-y-2">
                  <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800 flex justify-between items-center">
                    <div>
                      <p className="font-semibold text-slate-200">01. Khung Inox định hình</p>
                      <p className="text-[10px] text-slate-400">Vật liệu: SUS304</p>
                    </div>
                    <span className="text-xs font-medium bg-slate-800 px-2 py-1 rounded text-slate-300">1 bộ</span>
                  </div>
                  <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800 flex justify-between items-center">
                    <div>
                      <p className="font-semibold text-slate-200">02. Motor bước 57BYH</p>
                      <p className="text-[10px] text-slate-400">Công suất: 24V 3A</p>
                    </div>
                    <span className="text-xs font-medium bg-slate-800 px-2 py-1 rounded text-slate-300">2 cái</span>
                  </div>
                  <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-800 flex justify-between items-center">
                    <div>
                      <p className="font-semibold text-slate-200">03. Băng tải PU trắng</p>
                      <p className="text-[10px] text-slate-400">Dày 2mm, nhám</p>
                    </div>
                    <span className="text-xs font-medium bg-slate-800 px-2 py-1 rounded text-slate-300">1.5 m</span>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'admin' && selectedModel && (
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Cấu hình Hiển thị 3D</h3>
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
              </div>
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
            <form onSubmit={async (e) => {
              e.preventDefault()
              if (!selectedProjectId || !newModelName) {
                alert('Vui lòng chọn dự án và nhập tên mô hình')
                return
              }
              if (newModelUploadType === 'file' && !newModelFile) {
                alert('Vui lòng chọn file 3D từ máy tính của bạn')
                return
              }

              try {
                setUploading(true)
                const formData = new FormData()
                formData.append('projectId', selectedProjectId)
                formData.append('name', newModelName)
                if (newModelUploadType === 'file' && newModelFile) {
                  formData.append('file', newModelFile)
                } else {
                  formData.append('fileUrl', newModelUrl)
                  formData.append('fileName', newModelName + '.glb')
                  formData.append('format', 'glb')
                }
                formData.append('defaultScale', scale.toString())
                formData.append('backgroundColor', bgColor)

                const res = await fetch('/api/models', {
                  method: 'POST',
                  body: formData,
                })
                
                const data = await res.json()
                if (!res.ok) {
                  throw new Error(data.error || 'Lỗi tải lên mô hình 3D')
                }

                setShowAddModal(false)
                setNewModelName('')
                setNewModelFile(null)
                fetchProjectsAndModels()
              } catch (err: any) {
                console.error('Upload error:', err)
                alert(err.message || 'Không thể tải lên file. Vui lòng thử lại.')
              } finally {
                setUploading(false)
              }
            }} className="space-y-4 text-xs">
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

              <div className="space-y-2">
                <label className="text-slate-300 block font-medium">Nguồn file 3D</label>
                <div className="flex space-x-4">
                  <label className="flex items-center space-x-2 text-slate-300 cursor-pointer">
                    <input 
                      type="radio" 
                      name="uploadType" 
                      checked={newModelUploadType === 'file'} 
                      onChange={() => setNewModelUploadType('file')} 
                    />
                    <span>Tải file từ máy (.glb, .gltf, .obj, .stl)</span>
                  </label>
                  <label className="flex items-center space-x-2 text-slate-300 cursor-pointer">
                    <input 
                      type="radio" 
                      name="uploadType" 
                      checked={newModelUploadType === 'url'} 
                      onChange={() => setNewModelUploadType('url')} 
                    />
                    <span>Nhập URL / S3 Key</span>
                  </label>
                </div>
              </div>

              {newModelUploadType === 'file' ? (
                <div>
                  <label className="text-slate-300 block mb-1 font-medium">Chọn file 3D</label>
                  <input
                    type="file"
                    accept=".glb,.gltf,.obj,.stl,.step,.stp"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        const file = e.target.files[0]
                        setNewModelFile(file)
                        if (!newModelName) {
                          setNewModelName(file.name.replace(/\.[^/.]+$/, ''))
                        }
                      }
                    }}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white file:mr-4 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-500"
                  />
                  {newModelFile && (
                    <p className="text-emerald-400 mt-1">Đã chọn: {newModelFile.name} ({(newModelFile.size / 1024 / 1024).toFixed(2)} MB)</p>
                  )}
                </div>
              ) : (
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
              )}

              <div className="flex justify-end space-x-3 pt-2">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-semibold"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-semibold disabled:opacity-50 flex items-center space-x-2"
                >
                  {uploading ? (
                    <>
                      <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Đang tải lên...</span>
                    </>
                  ) : (
                    <span>Tải lên & Thêm</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Drawing Mapping Modal */}
      {showDrawingModal && selectedNode && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-white flex items-center space-x-2">
              <FileCheck className="h-5 w-5 text-indigo-400" />
              <span>Liên kết Bản vẽ 2D cho: {selectedNode.name}</span>
            </h3>
            <form onSubmit={handleAddDrawingMapping} className="space-y-4 text-xs">
              <div>
                <label className="text-slate-300 block mb-1 font-medium">Tiêu đề bản vẽ</label>
                <input
                  type="text"
                  required
                  value={drawingTitle}
                  onChange={(e) => setDrawingTitle(e.target.value)}
                  placeholder="Ví dụ: Bản vẽ chế tạo Trục Lăn"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="text-slate-300 block mb-1 font-medium">Số hiệu bản vẽ (Drawing Number)</label>
                <input
                  type="text"
                  required
                  value={drawingNumber}
                  onChange={(e) => setDrawingNumber(e.target.value)}
                  placeholder="DWG-ROD-01"
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-2">
                <label className="text-slate-300 block font-medium">Nguồn file bản vẽ</label>
                <div className="flex space-x-4">
                  <label className="flex items-center space-x-2 text-slate-300 cursor-pointer">
                    <input 
                      type="radio" 
                      name="drawingUploadType" 
                      checked={drawingUploadType === 'file'} 
                      onChange={() => setDrawingUploadType('file')} 
                    />
                    <span>Tải file từ máy (.pdf, .dwg, .png)</span>
                  </label>
                  <label className="flex items-center space-x-2 text-slate-300 cursor-pointer">
                    <input 
                      type="radio" 
                      name="drawingUploadType" 
                      checked={drawingUploadType === 'url'} 
                      onChange={() => setDrawingUploadType('url')} 
                    />
                    <span>Nhập URL / S3 Key</span>
                  </label>
                </div>
              </div>

              {drawingUploadType === 'file' ? (
                <div>
                  <label className="text-slate-300 block mb-1 font-medium">Chọn file bản vẽ</label>
                  <input
                    type="file"
                    accept=".pdf,.dwg,.dxf,.png,.jpg,.jpeg"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        const file = e.target.files[0]
                        setDrawingFile(file)
                        if (!drawingTitle) {
                          setDrawingTitle(file.name.replace(/\.[^/.]+$/, ''))
                        }
                      }
                    }}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white file:mr-4 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-500"
                  />
                  {drawingFile && (
                    <p className="text-emerald-400 mt-1">Đã chọn: {drawingFile.name} ({(drawingFile.size / 1024 / 1024).toFixed(2)} MB)</p>
                  )}
                </div>
              ) : (
                <div>
                  <label className="text-slate-300 block mb-1 font-medium">Đường dẫn file (URL / S3 Key)</label>
                  <input
                    type="text"
                    required
                    value={drawingUrl}
                    onChange={(e) => setDrawingUrl(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-indigo-500"
                  />
                </div>
              )}

              <div className="flex justify-end space-x-3 pt-2">
                <button
                  type="button"
                  disabled={drawingUploading}
                  onClick={() => setShowDrawingModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg font-semibold"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={drawingUploading}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-semibold disabled:opacity-50 flex items-center space-x-2"
                >
                  {drawingUploading ? (
                    <>
                      <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Đang tải lên...</span>
                    </>
                  ) : (
                    <span>Liên Kết Bản Vẽ</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

