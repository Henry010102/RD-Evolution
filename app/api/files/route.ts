import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyToken } from "@/lib/auth";
import { cookies } from "next/headers";
import {
  generateUploadPresignedUrl,
  generateDownloadPresignedUrl,
} from "@/lib/storage";

export async function GET(request: Request) {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Chưa xác thực" }, { status: 401 });
    }

    const payload = verifyToken(token);
    if (!payload) {
      return NextResponse.json(
        { error: "Token không hợp lệ" },
        { status: 401 },
      );
    }

    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId");
    const taskId = searchParams.get("taskId");

    // RBAC rule: Viewers only see RELEASED files
    const statusFilter =
      payload.role === "VIEWER" ? { status: "RELEASED" as const } : undefined;

    const files = await prisma.designFile.findMany({
      where: {
        projectId: projectId || undefined,
        taskId: taskId || undefined,
        ...statusFilter,
      },
      include: {
        uploader: { select: { fullName: true } },
        project: { select: { code: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    // Attach download presigned URLs
    const filesWithUrls = await Promise.all(
      files.map(async (file) => {
        try {
          const downloadUrl = await generateDownloadPresignedUrl(file.fileUrl);
          return { ...file, downloadUrl };
        } catch {
          return { ...file, downloadUrl: "#" };
        }
      }),
    );

    return NextResponse.json({ files: filesWithUrls });
  } catch (error: any) {
    console.error("Get files error:", error);
    return NextResponse.json(
      { error: "Lỗi tải danh sách file" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Chưa xác thực" }, { status: 401 });
    }

    const payload = verifyToken(token);
    if (!payload || payload.role === "VIEWER") {
      return NextResponse.json(
        { error: "Bộ phận Viewer không có quyền upload file" },
        { status: 403 },
      );
    }

    const {
      projectId,
      taskId,
      fileName,
      fileType,
      fileExtension,
      fileSize,
      version,
      status,
      changelog,
      fileUrl,
    } = await request.json();

    if (!projectId || !fileName || !fileUrl) {
      return NextResponse.json(
        { error: "Thiếu thông tin file bắt buộc" },
        { status: 400 },
      );
    }

    const designFile = await prisma.designFile.create({
      data: {
        projectId,
        taskId: taskId || null,
        fileName,
        fileType: fileType || "PDF",
        fileExtension: fileExtension || "pdf",
        fileUrl,
        fileSize: fileSize || 0,
        version: version || "1.0",
        status:
          payload.role === "ADMIN" || payload.role === "MANAGER"
            ? status || "DRAFT"
            : "DRAFT", // Engineers/Managers create as DRAFT or pending
        changelog,
        uploadedById: payload.userId,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: payload.userId,
        action: "UPLOAD_FILE",
        targetType: "FILE",
        targetId: designFile.id,
        details: `Uploaded file ${fileName} (${version}) for project ${projectId}`,
      },
    });

    return NextResponse.json({ success: true, designFile });
  } catch (error: any) {
    console.error("Upload file metadata error:", error);
    return NextResponse.json(
      { error: "Lỗi lưu thông tin file" },
      { status: 500 },
    );
  }
}
