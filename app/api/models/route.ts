import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyToken } from "@/lib/auth";
import { cookies } from "next/headers";
import { generateDownloadPresignedUrl } from "@/lib/storage";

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

    const models = await prisma.model3DItem.findMany({
      where: {
        projectId: projectId || undefined,
      },
      include: {
        creator: { select: { fullName: true } },
        attachments: true,
        project: { select: { code: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    // Attach download presigned URLs for model file and attachments
    const modelsWithUrls = await Promise.all(
      models.map(async (model) => {
        let fileUrl = model.fileUrl;
        try {
          if (fileUrl && !fileUrl.startsWith("http")) {
            fileUrl = await generateDownloadPresignedUrl(model.fileUrl);
          }
        } catch {
          // fallback
        }

        const attachmentsWithUrls = await Promise.all(
          model.attachments.map(async (att) => {
            let attUrl = att.fileUrl;
            try {
              if (attUrl && !attUrl.startsWith("http")) {
                attUrl = await generateDownloadPresignedUrl(att.fileUrl);
              }
            } catch {
              // fallback
            }
            return { ...att, fileUrl: attUrl };
          })
        );

        return {
          ...model,
          fileUrl,
          attachments: attachmentsWithUrls,
        };
      })
    );

    return NextResponse.json({ models: modelsWithUrls });
  } catch (error: any) {
    console.error("Get 3D models error:", error);
    return NextResponse.json(
      { error: "Lỗi tải danh sách mô hình 3D" },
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
        { error: "Bộ phận Viewer không có quyền thêm mô hình 3D" },
        { status: 403 },
      );
    }

    const {
      projectId,
      name,
      fileName,
      format,
      fileUrl,
      fileSize,
      defaultScale,
      backgroundColor,
    } = await request.json();

    if (!projectId || !name || !fileUrl) {
      return NextResponse.json(
        { error: "Thiếu thông tin mô hình 3D bắt buộc" },
        { status: 400 },
      );
    }

    const modelItem = await prisma.model3DItem.create({
      data: {
        projectId,
        name,
        fileName: fileName || name,
        format: format || "glb",
        fileUrl,
        fileSize: fileSize || 0,
        defaultScale: defaultScale || 1.0,
        backgroundColor: backgroundColor || "#f8fafc",
        createdById: payload.userId,
      },
      include: {
        creator: { select: { fullName: true } },
        attachments: true,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: payload.userId,
        action: "CREATE_3D_MODEL",
        targetType: "MODEL_3D",
        targetId: modelItem.id,
        details: `Created 3D model ${name} for project ${projectId}`,
      },
    });

    return NextResponse.json({ success: true, modelItem });
  } catch (error: any) {
    console.error("Create 3D model error:", error);
    return NextResponse.json(
      { error: "Lỗi tạo mô hình 3D" },
      { status: 500 },
    );
  }
}
