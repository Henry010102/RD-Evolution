import { PrismaClient, Role, ProjectStatus, TaskStatus, TaskPriority, FileType, FileStatus, NodeType } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding database...')

  // Clear existing data in correct dependency order
  await prisma.nodeDrawingMapping.deleteMany()
  await prisma.assemblyNode.deleteMany()
  await prisma.auditLog.deleteMany()
  await prisma.comment.deleteMany()
  await prisma.designFile.deleteMany()
  await prisma.modelAttachment.deleteMany()
  await prisma.model3DItem.deleteMany()
  await prisma.task.deleteMany()
  await prisma.projectPermission.deleteMany()
  await prisma.project.deleteMany()
  await prisma.user.deleteMany()

  const passwordHash = await bcrypt.hash('123456', 10)

  // 1. Create Users
  const admin = await prisma.user.create({
    data: {
      email: 'admin@rdevolution.com',
      username: 'admin',
      passwordHash,
      fullName: 'Nguyễn Văn Admin (IT/R&D Head)',
      department: 'Ban Giám Đốc / IT',
      role: Role.ADMIN,
    },
  })

  const manager = await prisma.user.create({
    data: {
      email: 'manager@rdevolution.com',
      username: 'manager',
      passwordHash,
      fullName: 'Trần Thị Manager (Trưởng nhóm R&D)',
      department: 'Phòng R&D Mechanical',
      role: Role.MANAGER,
    },
  })

  const engineer = await prisma.user.create({
    data: {
      email: 'engineer@rdevolution.com',
      username: 'engineer',
      passwordHash,
      fullName: 'Lê Văn Engineer (Kỹ sư thiết kế 3D)',
      department: 'Phòng R&D Mechanical',
      role: Role.ENGINEER,
    },
  })

  const viewer = await prisma.user.create({
    data: {
      email: 'viewer@rdevolution.com',
      username: 'viewer',
      passwordHash,
      fullName: 'Phạm Văn Viewer (Bộ phận Sản xuất/QC)',
      department: 'Xưởng Sản xuất Số 1',
      role: Role.VIEWER,
    },
  })

  console.log('✅ Users created:', { admin: admin.email, manager: manager.email, engineer: engineer.email, viewer: viewer.email })

  // 2. Create Sample Project
  const project = await prisma.project.create({
    data: {
      code: 'SP-001',
      name: 'Máy đóng gói tự động tốc độ cao V2',
      description: 'Dự án thiết kế máy đóng gói tự động cho dây chuyền thực phẩm.',
      status: ProjectStatus.ACTIVE,
      createdById: manager.id,
    },
  })

  // 3. Create Project Permissions
  await prisma.projectPermission.createMany({
    data: [
      { projectId: project.id, userId: engineer.id, canUpload: true, canDownload: true, canApprove: false },
      { projectId: project.id, userId: viewer.id, canUpload: false, canDownload: true, canApprove: false },
    ],
  })

  // 4. Create Sample Task
  const task = await prisma.task.create({
    data: {
      projectId: project.id,
      title: 'Thiết kế cụm băng tải cấp phôi 3D',
      description: 'Hoàn thiện bản vẽ 3D cụm băng tải và xuất file STEP, PDF bản vẽ chế tạo.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      assignedToId: engineer.id,
      createdById: manager.id,
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  })

  // 5. Create Sample 3D Model Item with Assembly Tree & Drawing Mappings
  const model3D = await prisma.model3DItem.create({
    data: {
      projectId: project.id,
      name: 'Cụm Băng Tải Tự Động V2',
      fileName: 'conveyor_assembly_v1.glb',
      format: 'glb',
      fileUrl: 'files/sample_conveyor.glb',
      fileSize: 2048576,
      defaultScale: 1.0,
      backgroundColor: '#0f172a',
      createdById: engineer.id,
      attachments: {
        create: [
          {
            fileName: 'Assembly_Drawing_A1.pdf',
            fileType: 'application/pdf',
            extension: 'pdf',
            fileUrl: 'files/drawings/Assembly_Drawing_A1.pdf',
            fileSize: 524288,
          },
        ],
      },
    },
  })

  // Root Assembly Node
  const rootNode = await prisma.assemblyNode.create({
    data: {
      modelId: model3D.id,
      name: 'Root_Assembly_Conveyor',
      nodeType: NodeType.ASSEMBLY,
      meshName: 'Root',
      properties: JSON.stringify({ weight: '45.5kg', material: 'Aluminium 6061', supplier: 'In-house' }),
    },
  })

  // Sub-Assembly Node
  const subAssemblyNode = await prisma.assemblyNode.create({
    data: {
      modelId: model3D.id,
      parentId: rootNode.id,
      name: 'SubAssembly_DriveRoller',
      nodeType: NodeType.SUB_ASSEMBLY,
      meshName: 'DriveRoller_Sub',
      properties: JSON.stringify({ weight: '12.2kg', material: 'Steel C45', supplier: 'VinaMech' }),
    },
  })

  // Part Node 1
  const part1 = await prisma.assemblyNode.create({
    data: {
      modelId: model3D.id,
      parentId: subAssemblyNode.id,
      name: 'Part_RollerShaft_01',
      nodeType: NodeType.PART,
      meshName: 'RollerShaft',
      properties: JSON.stringify({ weight: '3.5kg', material: 'SUS304', tolerance: '±0.02mm' }),
    },
  })

  // Add Drawing Mappings to Part 1
  await prisma.nodeDrawingMapping.create({
    data: {
      nodeId: part1.id,
      fileName: 'Drawing_RollerShaft_ISO.pdf',
      fileUrl: 'files/drawings/Drawing_RollerShaft_ISO.pdf',
      fileType: 'PDF',
      fileSize: 104857,
    },
  })

  // Part Node 2
  const part2 = await prisma.assemblyNode.create({
    data: {
      modelId: model3D.id,
      parentId: subAssemblyNode.id,
      name: 'Part_BearingBlock_02',
      nodeType: NodeType.PART,
      meshName: 'BearingBlock',
      properties: JSON.stringify({ weight: '1.8kg', material: 'Cast Iron', tolerance: '±0.05mm' }),
    },
  })

  await prisma.nodeDrawingMapping.create({
    data: {
      nodeId: part2.id,
      fileName: 'Drawing_BearingBlock_Spec.pdf',
      fileUrl: 'files/drawings/Drawing_BearingBlock_Spec.pdf',
      fileType: 'PDF',
      fileSize: 89128,
    },
  })

  // 6. Create Sample Comment
  await prisma.comment.create({
    data: {
      taskId: task.id,
      userId: manager.id,
      content: 'Kỹ sư lưu ý kiểm tra kỹ kích thước lắp ráp với motor bước nhé.',
    },
  })

  console.log('🎉 Seeding completed successfully with Assembly Tree and Drawings!')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
