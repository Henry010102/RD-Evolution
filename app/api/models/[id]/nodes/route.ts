import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyToken } from "@/lib/auth";
import { cookies } from "next/headers";

// GET /api/models/[id]/nodes - Get assembly tree nodes for a 3D model
export async function GET(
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
    if (!payload) {
      return NextResponse.json({ error: "Token không hợp lệ" }, { status: 401 });
    }

    const modelId = params.id;

    // Fetch root nodes (parentId is null) with recursive children and drawings
    const nodes = await prisma.assemblyNode.findMany({
      where: {
        modelId,
        parentId: null,
      },
      include: {
        children: {
          include: {
            children: {
              include: {
                children: true,
                drawings: true,
              },
            },
            drawings: true,
          },
        },
        drawings: true,
      },
    });

    return NextResponse.json({ success: true, nodes });
  } catch (error: any) {
    console.error("Get assembly nodes error:", error);
    return NextResponse.json(
      { error: "Lỗi lấy cấu trúc cây lắp ráp" },
      { status: 500 },
    );
  }
}

// POST /api/models/[id]/nodes - Create assembly nodes for a 3D model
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
        { error: "Viewer không có quyền chỉnh sửa cây lắp ráp" },
        { status: 403 },
      );
    }

    const modelId = params.id;
    const body = await request.json();
    const { name, parentId, nodeType, meshName, properties } = body;

    if (!name) {
      return NextResponse.json(
        { error: "Tên node lắp ráp là bắt buộc" },
        { status: 400 },
      );
    }

    const newNode = await prisma.assemblyNode.create({
      data: {
        modelId,
        parentId: parentId || null,
        name,
        nodeType: nodeType || "PART",
        meshName: meshName || null,
        properties: properties ? JSON.stringify(properties) : null,
      },
      include: {
        drawings: true,
      },
    });

    // Audit log
    await prisma.auditLog.create({
      data: {
        userId: payload.userId,
        action: "CREATE_ASSEMBLY_NODE",
        targetType: "ASSEMBLY_NODE",
        targetId: newNode.id,
        details: `Created assembly node ${name} (${nodeType}) for model ${modelId}`,
      },
    });

    return NextResponse.json({ success: true, node: newNode });
  } catch (error: any) {
    console.error("Create assembly node error:", error);
    return NextResponse.json(
      { error: "Lỗi tạo node lắp ráp" },
      { status: 500 },
    );
  }
}
