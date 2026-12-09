"use client";

import { useEffect, useState } from "react";

const EMOJIS = ["🍪", "🍫", "🍵", "🍓", "🥜", "🧀", "🍯", "🍋"];
const numberFmt = new Intl.NumberFormat("ko-KR");
const formatWon = (amount) => `${numberFmt.format(Number(amount) || 0)}원`;

export default function ProductsPage() {
  const [authLoading, setAuthLoading] = useState(true);
  const [seller, setSeller] = useState(null);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [loginError, setLoginError] = useState("");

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
    setLoading(true);
    const res = await fetch("/api/products", { cache: "no-store" });
    const data = await res.json();
    setProducts(data.products || []);
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => res.json())
      .then(async (data) => {
        if (!active) return;
        if (data.authenticated && data.user) {
          setSeller(data.user);
          await loadProducts();
        } else {
          setSeller(null);
          setLoading(false);
        }
        setAuthLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setSeller(null);
        setAuthLoading(false);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError("");
    setLoginSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "로그인에 실패했습니다.");
      }
      setSeller(data.user);
      setLoginPassword("");
      await loadProducts();
      showToast("판매자로 로그인되었습니다.");
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoginSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setSeller(null);
    setProducts([]);
    setEditingId(null);
    showToast("로그아웃되었습니다.");
  }

  function handleUnauthorized() {
    setSeller(null);
    setEditingId(null);
    showToast("로그인이 만료되었습니다. 다시 로그인해 주세요.");
  }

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
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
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
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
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
      if (res.status === 401) {
        handleUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "삭제에 실패했습니다.");
      await loadProducts();
      showToast("상품이 삭제되었습니다.");
    } catch (err) {
      showToast(err.message);
    }
  }

  if (authLoading) {
    return (
      <>
        <h1 className="page-title">상품 관리</h1>
        <section className="card">
          <div className="cart-empty">로그인 상태를 확인하는 중...</div>
        </section>
      </>
    );
  }

  if (!seller) {
    return (
      <>
        <h1 className="page-title">상품 관리</h1>
        <section className="card auth-card" aria-label="판매자 로그인">
          <h2 style={{ margin: "0 0 8px", fontSize: "1.2rem", fontWeight: 800 }}>
            🔐 판매자 로그인
          </h2>
          <p className="auth-desc">
            상품 추가·수정·삭제는 로그인한 판매자만 이용할 수 있습니다.
          </p>

          <form className="auth-form" onSubmit={handleLogin}>
            <div className="field">
              <label htmlFor="seller-email">이메일</label>
              <input
                id="seller-email"
                type="email"
                className="input"
                placeholder="seller@example.com"
                autoComplete="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="seller-password">비밀번호</label>
              <input
                id="seller-password"
                type="password"
                className="input"
                placeholder="비밀번호를 입력하세요"
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
              />
            </div>

            {loginError && <div className="auth-error">{loginError}</div>}

            <button
              type="submit"
              className="btn-primary"
              disabled={loginSubmitting}
            >
              {loginSubmitting ? "로그인 중..." : "판매자 로그인"}
            </button>
          </form>
        </section>
        {toast && <div className="toast">{toast}</div>}
      </>
    );
  }

  return (
    <>
      <div className="auth-header-row">
        <h1 className="page-title" style={{ margin: 0 }}>
          상품 관리
        </h1>
        <div className="auth-user-bar">
          <span className="auth-badge">👤 {seller.email}</span>
          <button type="button" className="btn-outline" onClick={handleLogout}>
            로그아웃
          </button>
        </div>
      </div>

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
