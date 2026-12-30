import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyToken } from "@/lib/auth";
import { cookies } from "next/headers";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const cookieStore = cookies();
    const token = cookieStore.get("token")?.value;

    if (!token) {
      return NextResponse.json({ error: "Chưa xác thực" }, { status: 401 });
    }

    const payload = verifyToken(token);
    if (!payload || payload.role === "VIEWER") {
      return NextResponse.json(
        { error: "Bộ phận Viewer không có quyền thêm tài liệu đính kèm" },
        { status: 403 },
      );
    }

    const modelId = params.id;
    const { fileName, fileType, extension, fileUrl, fileSize } = await request.json();

    if (!fileName || !fileUrl) {
      return NextResponse.json(
        { error: "Thiếu thông tin tài liệu đính kèm bắt buộc" },
        { status: 400 },
      );
    }

    const attachment = await prisma.modelAttachment.create({
      data: {
        modelId,
        fileName,
        fileType: fileType || "DOCUMENT",
        extension: extension || "pdf",
        fileUrl,
        fileSize: fileSize || 0,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: payload.userId,
        action: "ADD_MODEL_ATTACHMENT",
        targetType: "MODEL_ATTACHMENT",
        targetId: attachment.id,
        details: `Added attachment ${fileName} to 3D model ${modelId}`,
      },
    });

    return NextResponse.json({ success: true, attachment });
  } catch (error: any) {
    console.error("Add model attachment error:", error);
    return NextResponse.json(
      { error: "Lỗi thêm tài liệu đính kèm" },
      { status: 500 },
    );
  }
}
