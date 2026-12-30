import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyToken } from "@/lib/auth";
import { cookies } from "next/headers";
import { writeFile, mkdir } from "fs/promises";
import path from "path";

// POST /api/models/[id]/nodes/[nodeId]/drawings - Map 2D drawing to assembly node (supports multipart file upload & JSON)
export async function POST(
  request: Request,
  { params }: { params: { id: string; nodeId: string } }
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
        { error: "Viewer không có quyền gán bản vẽ" },
        { status: 403 },
      );
    }

    const { nodeId } = params;
    const contentType = request.headers.get("content-type") || "";

    let fileName: string;
    let fileUrl: string;
    let fileType: string = "PDF";
    let fileSize: number = 0;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file") as File | null;
      const title = (formData.get("title") as string) || "Bản vẽ kỹ thuật";

      if (file) {
        const uploadDir = path.join(process.cwd(), "public", "uploads");
        await mkdir(uploadDir, { recursive: true });
        const buffer = Buffer.from(await file.arrayBuffer());
        const cleanFileName = `${Date.now()}-${file.name.replace(/\s+/g, "_")}`;
        const filePath = path.join(uploadDir, cleanFileName);
        await writeFile(filePath, buffer);
        fileUrl = `/uploads/${cleanFileName}`;
        fileName = title ? `${title} (${file.name})` : file.name;
        fileSize = file.size;
        fileType = file.name.split(".").pop()?.toUpperCase() || "PDF";
      } else {
        fileUrl = (formData.get("fileUrl") as string) || "";
        fileName = (formData.get("fileName") as string) || title;
        fileType = (formData.get("fileType") as string) || "PDF";
        fileSize = Number(formData.get("fileSize")) || 0;
      }
    } else {
      const body = await request.json();
      fileName = body.fileName || body.title || "Bản vẽ kỹ thuật";
      fileUrl = body.fileUrl;
      fileType = body.fileType || body.extension || "PDF";
      fileSize = body.fileSize || 0;
    }

    if (!fileName || !fileUrl) {
      return NextResponse.json(
        { error: "Thiếu tên file hoặc đường dẫn file bản vẽ (hoặc chưa chọn file từ máy tính)" },
        { status: 400 },
      );
    }

    const drawing = await prisma.nodeDrawingMapping.create({
      data: {
        nodeId,
        fileName,
        fileUrl,
        fileType,
        fileSize,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: payload.userId,
        action: "MAP_NODE_DRAWING",
        targetType: "NODE_DRAWING",
        targetId: drawing.id,
        details: `Mapped 2D drawing ${fileName} to assembly node ${nodeId}`,
      },
    });

    return NextResponse.json({ success: true, drawing });
  } catch (error: any) {
    console.error("Map node drawing error:", error);
    return NextResponse.json(
      { error: "Lỗi gán bản vẽ cho node: " + (error.message || "") },
      { status: 500 },
    );
  }
}
