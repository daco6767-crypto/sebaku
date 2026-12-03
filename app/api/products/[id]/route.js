import { NextResponse } from "next/server";
import { deleteProduct, updateProduct } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function PUT(request, context) {
  try {
    const { id } = await context.params;
    const productId = Number(id);
    if (!Number.isInteger(productId)) {
      return NextResponse.json({ error: "올바르지 않은 상품 ID입니다." }, { status: 400 });
    }

    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const emoji = typeof body.emoji === "string" && body.emoji.trim() ? body.emoji.trim() : undefined;
    const price = Number(body.price);

    if (!name || !Number.isFinite(price) || price < 0) {
      return NextResponse.json(
        { error: "상품 이름과 0원 이상의 가격을 입력해 주세요." },
        { status: 400 }
      );
    }

    const updated = updateProduct(productId, { name, price: Math.floor(price), emoji });
    if (!updated) {
      return NextResponse.json({ error: "상품을 찾을 수 없습니다." }, { status: 404 });
    }

    return NextResponse.json({ product: updated });
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
}

export async function DELETE(_request, context) {
  const { id } = await context.params;
  const productId = Number(id);
  if (!Number.isInteger(productId)) {
    return NextResponse.json({ error: "올바르지 않은 상품 ID입니다." }, { status: 400 });
  }

  const deleted = deleteProduct(productId);
  if (!deleted) {
    return NextResponse.json({ error: "상품을 찾을 수 없습니다." }, { status: 404 });
  }

  return NextResponse.json({ deletedId: productId });
}
