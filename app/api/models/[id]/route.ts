import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyToken } from "@/lib/auth";
import { cookies } from "next/headers";

export async function PATCH(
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
        { error: "Bộ phận Viewer không có quyền cập nhật mô hình 3D" },
        { status: 403 },
      );
    }

    const modelId = params.id;
    const body = await request.json();

    const updatedModel = await prisma.model3DItem.update({
      where: { id: modelId },
      data: {
        name: body.name !== undefined ? body.name : undefined,
        isVisible: body.isVisible !== undefined ? body.isVisible : undefined,
        defaultScale: body.defaultScale !== undefined ? body.defaultScale : undefined,
        backgroundColor: body.backgroundColor !== undefined ? body.backgroundColor : undefined,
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
        action: "UPDATE_3D_MODEL",
        targetType: "MODEL_3D",
        targetId: modelId,
        details: `Updated 3D model ${updatedModel.name}`,
      },
    });

    return NextResponse.json({ success: true, modelItem: updatedModel });
  } catch (error: any) {
    console.error("Update 3D model error:", error);
    return NextResponse.json(
      { error: "Lỗi cập nhật mô hình 3D" },
      { status: 500 },
    );
  }
}

export async function DELETE(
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
    if (!payload || (payload.role !== "ADMIN" && payload.role !== "MANAGER")) {
      return NextResponse.json(
        { error: "Chỉ Admin hoặc Manager mới có quyền xóa mô hình 3D" },
        { status: 403 },
      );
    }

    const modelId = params.id;

    // Delete attachments first or cascade
    await prisma.modelAttachment.deleteMany({
      where: { modelId },
    });

    await prisma.model3DItem.delete({
      where: { id: modelId },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: payload.userId,
        action: "DELETE_3D_MODEL",
        targetType: "MODEL_3D",
        targetId: modelId,
        details: `Deleted 3D model ID ${modelId}`,
      },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Delete 3D model error:", error);
    return NextResponse.json(
      { error: "Lỗi xóa mô hình 3D" },
      { status: 500 },
    );
  }
}
