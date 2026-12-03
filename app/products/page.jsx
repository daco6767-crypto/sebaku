"use client";

import { useEffect, useState } from "react";

const EMOJIS = ["🍪", "🍫", "🍵", "🍓", "🥜", "🧀", "🍯", "🍋"];
const numberFmt = new Intl.NumberFormat("ko-KR");
const formatWon = (amount) => `${numberFmt.format(Number(amount) || 0)}원`;

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newEmoji, setNewEmoji] = useState("🍪");
  const [newName, setNewName] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editEmoji, setEditEmoji] = useState("🍪");
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [toast, setToast] = useState("");

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(""), 2200);
  }

  async function loadProducts() {
    const res = await fetch("/api/products", { cache: "no-store" });
    const data = await res.json();
    setProducts(data.products || []);
    setLoading(false);
  }

  useEffect(() => {
    loadProducts().catch(() => setLoading(false));
  }, []);

  async function handleAdd(e) {
    e.preventDefault();
    const name = newName.trim();
    const price = Number(newPrice);
    if (!name || Number.isNaN(price) || price < 0) {
      showToast("상품 이름과 0원 이상의 가격을 입력해 주세요.");
      return;
    }

    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          price: Math.floor(price),
          emoji: newEmoji,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "추가에 실패했습니다.");
      setNewName("");
      setNewPrice("");
      await loadProducts();
      showToast("상품이 추가되었습니다.");
    } catch (err) {
      showToast(err.message);
    }
  }

  function startEdit(p) {
    setEditingId(p.id);
    setEditEmoji(p.emoji || "🍪");
    setEditName(p.name);
    setEditPrice(String(p.price));
  }

  async function handleSave(id) {
    const name = editName.trim();
    const price = Number(editPrice);
    if (!name || Number.isNaN(price) || price < 0) {
      showToast("올바른 이름과 가격을 입력해 주세요.");
      return;
    }
    try {
      const res = await fetch(`/api/products/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          price: Math.floor(price),
          emoji: editEmoji,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "수정에 실패했습니다.");
      setEditingId(null);
      await loadProducts();
      showToast("상품이 수정되었습니다.");
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleDelete(id) {
    try {
      const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "삭제에 실패했습니다.");
      await loadProducts();
      showToast("상품이 삭제되었습니다.");
    } catch (err) {
      showToast(err.message);
    }
  }

  return (
    <>
      <h1 className="page-title">상품 관리</h1>

      <section className="card" aria-label="상품 추가">
        <form className="form-row" onSubmit={handleAdd}>
          <div className="field" style={{ flex: "0 0 auto" }}>
            <label>이모지</label>
            <div className="emoji-picker">
              {EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  className={`emoji-option ${em === newEmoji ? "selected" : ""}`}
                  onClick={() => setNewEmoji(em)}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="add-name">상품 이름</label>
            <input
              id="add-name"
              type="text"
              className="input"
              placeholder="예: 세바쿠 피스타치오"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
            />
          </div>

          <div className="field" style={{ maxWidth: "180px" }}>
            <label htmlFor="add-price">가격 (원)</label>
            <input
              id="add-price"
              type="number"
              className="input num"
              placeholder="4000"
              min="0"
              step="100"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
              required
            />
          </div>

          <button type="submit" className="btn-secondary">
            상품 추가
          </button>
        </form>
      </section>

      <section className="card" aria-label="등록된 상품 목록">
        <div className="product-manage-list">
          {loading ? (
            <div className="cart-empty">불러오는 중...</div>
          ) : products.length === 0 ? (
            <div className="cart-empty">
              등록된 상품이 없습니다. 위에서 쿠키를 추가해 주세요.
            </div>
          ) : (
            products.map((p) =>
              editingId === p.id ? (
                <div key={p.id} className="manage-row">
                  <div className="form-row" style={{ width: "100%" }}>
                    <div className="field" style={{ flex: "0 0 auto" }}>
                      <label>이모지</label>
                      <div className="emoji-picker">
                        {EMOJIS.map((em) => (
                          <button
                            key={em}
                            type="button"
                            className={`emoji-option ${em === editEmoji ? "selected" : ""}`}
                            onClick={() => setEditEmoji(em)}
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="field">
                      <label>상품 이름</label>
                      <input
                        type="text"
                        className="input"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                      />
                    </div>

                    <div className="field" style={{ maxWidth: "160px" }}>
                      <label>가격 (원)</label>
                      <input
                        type="number"
                        min="0"
                        step="100"
                        className="input num"
                        value={editPrice}
                        onChange={(e) => setEditPrice(e.target.value)}
                      />
                    </div>

                    <div className="manage-actions">
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={() => handleSave(p.id)}
                      >
                        저장
                      </button>
                      <button
                        type="button"
                        className="btn-outline"
                        onClick={() => setEditingId(null)}
                      >
                        취소
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div key={p.id} className="manage-row">
                  <div className="manage-info">
                    <span className="manage-emoji">{p.emoji || "🍪"}</span>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: "1.02rem" }}>
                        {p.name}
                      </div>
                      <div
                        className="num"
                        style={{ color: "var(--caramel-dark)", fontWeight: 700 }}
                      >
                        {formatWon(p.price)}
                      </div>
                    </div>
                  </div>
                  <div className="manage-actions">
                    <button
                      type="button"
                      className="btn-outline"
                      onClick={() => startEdit(p)}
                    >
                      수정
                    </button>
                    <button
                      type="button"
                      className="btn-danger"
                      onClick={() => handleDelete(p.id)}
                    >
                      삭제
                    </button>
                  </div>
                </div>
              )
            )
          )}
        </div>
      </section>

      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
