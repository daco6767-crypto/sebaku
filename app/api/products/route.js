import { NextResponse } from "next/server";
import { addProduct, listProducts } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const products = await listProducts();
    return NextResponse.json({ products });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "상품 목록을 불러오지 못했습니다." },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const emoji = typeof body.emoji === "string" && body.emoji.trim() ? body.emoji.trim() : "🍪";
    const price = Number(body.price);

    if (!name || !Number.isFinite(price) || price < 0) {
      return NextResponse.json(
        { error: "상품 이름과 0원 이상의 가격을 입력해 주세요." },
        { status: 400 }
      );
    }

    const product = await addProduct({ name, price: Math.floor(price), emoji });
    return NextResponse.json({ product }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "잘못된 요청입니다." },
      { status: 400 }
    );
  }
}
