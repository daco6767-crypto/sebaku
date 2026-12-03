import { NextResponse } from "next/server";
import { addProduct, listProducts } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ products: listProducts() });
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

    const product = addProduct({ name, price: Math.floor(price), emoji });
    return NextResponse.json({ product }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
}
