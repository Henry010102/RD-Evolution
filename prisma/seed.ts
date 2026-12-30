import { PrismaClient, Role, ProjectStatus, TaskStatus, TaskPriority, FileType, FileStatus } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding database...')

  // Clear existing data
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

  // 5. Create Sample Design File
  await prisma.designFile.create({
    data: {
      projectId: project.id,
      taskId: task.id,
      fileName: 'conveyor_assembly_v1.glb',
      fileType: FileType.MODEL_3D,
      fileExtension: 'glb',
      fileUrl: 'files/sample_conveyor.glb',
      fileSize: 2048576, // 2MB
      version: '1.0',
      status: FileStatus.RELEASED,
      changelog: 'Phiên bản ban hành đầu tiên phục vụ kiểm tra sản xuất.',
      uploadedById: engineer.id,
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

  console.log('🎉 Seeding completed successfully!')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
