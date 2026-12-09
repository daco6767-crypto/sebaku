import { NextResponse } from "next/server";
import { getSellerSession, setAuthCookies } from "@/lib/auth";
import { deleteProduct, updateProduct } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function PUT(request, context) {
  try {
    const session = await getSellerSession();
    if (!session) {
      return NextResponse.json({ error: "판매자 로그인이 필요합니다." }, { status: 401 });
    }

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

    const updated = await updateProduct(
      productId,
      { name, price: Math.floor(price), emoji },
      session.accessToken
    );
    if (!updated) {
      return NextResponse.json({ error: "상품을 찾을 수 없습니다." }, { status: 404 });
    }

    const response = NextResponse.json({ product: updated });
    if (session.refreshedSession) {
      setAuthCookies(response, session.refreshedSession);
    }
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "잘못된 요청입니다." },
      { status: 400 }
    );
  }
}

export async function DELETE(_request, context) {
  try {
    const session = await getSellerSession();
    if (!session) {
      return NextResponse.json({ error: "판매자 로그인이 필요합니다." }, { status: 401 });
    }

    const { id } = await context.params;
    const productId = Number(id);
    if (!Number.isInteger(productId)) {
      return NextResponse.json({ error: "올바르지 않은 상품 ID입니다." }, { status: 400 });
    }

    const deleted = await deleteProduct(productId, session.accessToken);
    if (!deleted) {
      return NextResponse.json({ error: "상품을 찾을 수 없습니다." }, { status: 404 });
    }

    const response = NextResponse.json({ deletedId: productId });
    if (session.refreshedSession) {
      setAuthCookies(response, session.refreshedSession);
    }
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "상품 삭제 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
