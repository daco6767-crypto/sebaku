import { NextResponse } from "next/server";
import { createSale, getSalesSummary } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getSalesSummary());
}

export async function POST(request) {
  try {
    const body = await request.json();
    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json({ error: "장바구니가 비어 있습니다." }, { status: 400 });
    }

    const sale = createSale(body.items);
    return NextResponse.json({ sale }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || "판매 처리 중 오류가 발생했습니다." },
      { status: 400 }
    );
  }
}
