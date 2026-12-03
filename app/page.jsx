"use client";

import { useEffect, useMemo, useState } from "react";

const numberFmt = new Intl.NumberFormat("ko-KR");
const formatWon = (amount) => `${numberFmt.format(Number(amount) || 0)}원`;

export default function PosPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cart, setCart] = useState([]); // [{ product, qty }]
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState("");

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 2200);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/products", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setProducts(data.products || []);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("상품 목록을 불러오지 못했습니다.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function addToCart(product) {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [...prev, { product, qty: 1 }];
    });
  }

  function changeQty(productId, delta) {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  }

  const total = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.price * item.qty, 0),
    [cart]
  );

  async function handleCompleteSale() {
    if (cart.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart.map(({ product, qty }) => ({ productId: product.id, qty })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "판매 처리에 실패했습니다.");
      setCart([]);
      showToast(`판매 완료! (${formatWon(data.sale.total)})`);
    } catch (err) {
      showToast(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <div className="pos-layout">
        <section aria-label="쿠키 메뉴">
          <h1 className="page-title">쿠키 선택</h1>
          {loading ? (
            <div className="card">불러오는 중...</div>
          ) : error ? (
            <div className="card">{error}</div>
          ) : products.length === 0 ? (
            <div className="card">
              등록된 상품이 없습니다. &apos;상품 관리&apos;에서 쿠키를 추가해 주세요.
            </div>
          ) : (
            <div className="product-grid">
              {products.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="cookie-card"
                  onClick={() => addToCart(p)}
                >
                  <span className="cookie-emoji">{p.emoji || "🍪"}</span>
                  <span className="cookie-name">{p.name}</span>
                  <span className="cookie-price num">{formatWon(p.price)}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <aside className="receipt-panel" aria-label="주문 장바구니">
          <div className="receipt-header">
            <h2>🧾 주문 내역</h2>
            <button
              type="button"
              className="btn-clear"
              onClick={() => setCart([])}
            >
              비우기
            </button>
          </div>

          <div className="cart-list">
            {cart.length === 0 ? (
              <div className="cart-empty">
                쿠키 카드를 눌러 장바구니에 담아주세요 🍪
              </div>
            ) : (
              cart.map(({ product, qty }) => (
                <div key={product.id} className="cart-row">
                  <div className="cart-item-info">
                    <div className="cart-item-name">
                      {product.emoji || "🍪"} {product.name}
                    </div>
                    <div className="cart-item-sub num">
                      {formatWon(product.price)} × {qty} ={" "}
                      <strong>{formatWon(product.price * qty)}</strong>
                    </div>
                  </div>
                  <div className="qty-controls">
                    <button
                      type="button"
                      className="qty-btn"
                      aria-label="수량 감소"
                      onClick={() => changeQty(product.id, -1)}
                    >
                      −
                    </button>
                    <span className="qty-value num">{qty}</span>
                    <button
                      type="button"
                      className="qty-btn"
                      aria-label="수량 증가"
                      onClick={() => changeQty(product.id, 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="receipt-footer">
            <div className="total-row">
              <span className="total-label">합계</span>
              <span className="total-amount num">{formatWon(total)}</span>
            </div>
            <button
              type="button"
              className="btn-primary"
              disabled={cart.length === 0 || submitting}
              onClick={handleCompleteSale}
            >
              {submitting ? "처리 중..." : "판매 완료"}
            </button>
          </div>
        </aside>
      </div>

      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
