(() => {
  const EMOJIS = ["🍪", "🍫", "🍵", "🍓", "🥜", "🧀", "🍯", "🍋"];
  const numberFmt = new Intl.NumberFormat("ko-KR");

  function formatWon(amount) {
    return `${numberFmt.format(Number(amount) || 0)}원`;
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message) {
    let el = document.getElementById("toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => {
      el.classList.remove("show");
    }, 2200);
  }

  async function api(url, options = {}) {
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || "요청 처리 중 오류가 발생했습니다.");
    }
    return data;
  }

  // =========================================================
  // 1. 판매 화면 (/)
  // =========================================================
  async function initPosPage() {
    const gridEl = document.getElementById("product-grid");
    const cartEl = document.getElementById("cart-list");
    const totalEl = document.getElementById("cart-total");
    const completeBtn = document.getElementById("complete-sale-btn");
    const clearBtn = document.getElementById("clear-cart-btn");

    let products = [];
    const cart = new Map(); // productId -> { product, qty }

    function renderProducts() {
      if (products.length === 0) {
        gridEl.innerHTML = `<div class="card">등록된 상품이 없습니다. '상품 관리'에서 쿠키를 추가해 주세요.</div>`;
        return;
      }
      gridEl.innerHTML = products
        .map(
          (p) => `
          <button type="button" class="cookie-card" data-product-id="${p.id}">
            <span class="cookie-emoji">${escapeHtml(p.emoji || "🍪")}</span>
            <span class="cookie-name">${escapeHtml(p.name)}</span>
            <span class="cookie-price num">${formatWon(p.price)}</span>
          </button>
        `
        )
        .join("");
    }

    function renderCart() {
      const entries = Array.from(cart.values());
      if (entries.length === 0) {
        cartEl.innerHTML = `<div class="cart-empty">쿠키 카드를 눌러 장바구니에 담아주세요 🍪</div>`;
        totalEl.textContent = formatWon(0);
        completeBtn.disabled = true;
        return;
      }

      let total = 0;
      cartEl.innerHTML = entries
        .map(({ product, qty }) => {
          const subtotal = product.price * qty;
          total += subtotal;
          return `
            <div class="cart-row" data-cart-id="${product.id}">
              <div class="cart-item-info">
                <div class="cart-item-name">${escapeHtml(product.emoji || "🍪")} ${escapeHtml(product.name)}</div>
                <div class="cart-item-sub num">${formatWon(product.price)} × ${qty} = <strong>${formatWon(subtotal)}</strong></div>
              </div>
              <div class="qty-controls">
                <button type="button" class="qty-btn" data-action="dec" data-id="${product.id}" aria-label="수량 감소">−</button>
                <span class="qty-value num">${qty}</span>
                <button type="button" class="qty-btn" data-action="inc" data-id="${product.id}" aria-label="수량 증가">+</button>
              </div>
            </div>
          `;
        })
        .join("");

      totalEl.textContent = formatWon(total);
      completeBtn.disabled = false;
    }

    function addToCart(productId) {
      const product = products.find((p) => p.id === productId);
      if (!product) return;
      const existing = cart.get(productId);
      if (existing) {
        existing.qty += 1;
      } else {
        cart.set(productId, { product, qty: 1 });
      }
      renderCart();
    }

    gridEl.addEventListener("click", (e) => {
      const card = e.target.closest(".cookie-card");
      if (!card) return;
      addToCart(Number(card.dataset.productId));
    });

    cartEl.addEventListener("click", (e) => {
      const btn = e.target.closest(".qty-btn");
      if (!btn) return;
      const id = Number(btn.dataset.id);
      const entry = cart.get(id);
      if (!entry) return;

      if (btn.dataset.action === "inc") {
        entry.qty += 1;
      } else {
        entry.qty -= 1;
        if (entry.qty <= 0) cart.delete(id);
      }
      renderCart();
    });

    clearBtn.addEventListener("click", () => {
      cart.clear();
      renderCart();
    });

    completeBtn.addEventListener("click", async () => {
      const items = Array.from(cart.values()).map(({ product, qty }) => ({
        productId: product.id,
        qty,
      }));
      if (items.length === 0) return;

      completeBtn.disabled = true;
      try {
        const res = await api("/api/sales", {
          method: "POST",
          body: JSON.stringify({ items }),
        });
        cart.clear();
        renderCart();
        showToast(`판매 완료! (${formatWon(res.sale.total)})`);
      } catch (err) {
        showToast(err.message);
        completeBtn.disabled = false;
      }
    });

    try {
      const data = await api("/api/products");
      products = data.products || [];
      renderProducts();
      renderCart();
    } catch (err) {
      gridEl.innerHTML = `<div class="card">${escapeHtml(err.message)}</div>`;
    }
  }

  // =========================================================
  // 2. 판매 기록 화면 (/records)
  // =========================================================
  async function initRecordsPage() {
    const totalEl = document.getElementById("today-total");
    const countsEl = document.getElementById("item-counts");
    const listEl = document.getElementById("records-body");

    try {
      const data = await api("/api/sales");
      totalEl.textContent = formatWon(data.todayTotal || 0);

      const counts = data.itemCounts || [];
      if (counts.length === 0) {
        countsEl.innerHTML = `<span style="color: var(--text-sub); font-size: 0.92rem;">오늘 판매된 쿠키가 아직 없습니다.</span>`;
      } else {
        countsEl.innerHTML = counts
          .map(
            (c) => `
            <span class="count-badge">
              <span>${escapeHtml(c.emoji || "🍪")}</span>
              <span>${escapeHtml(c.name)}</span>
              <strong class="num">${numberFmt.format(c.qty)}개</strong>
            </span>
          `
          )
          .join("");
      }

      const records = data.records || [];
      if (records.length === 0) {
        listEl.innerHTML = `<tr><td colspan="4" style="text-align:center; padding: 32px; color: var(--text-sub);">아직 판매 기록이 없습니다.</td></tr>`;
        return;
      }

      const rowsHtml = [];
      for (const rec of records) {
        for (const item of rec.items || []) {
          rowsHtml.push(`
            <tr>
              <td class="num">${escapeHtml(rec.timeText)}</td>
              <td>${escapeHtml(item.emoji || "🍪")} ${escapeHtml(item.name)}</td>
              <td class="right num">${numberFmt.format(item.qty)}개</td>
              <td class="right num"><strong>${formatWon(item.subtotal)}</strong></td>
            </tr>
          `);
        }
      }
      listEl.innerHTML = rowsHtml.join("");
    } catch (err) {
      listEl.innerHTML = `<tr><td colspan="4">${escapeHtml(err.message)}</td></tr>`;
    }
  }

  // =========================================================
  // 3. 상품 관리 화면 (/products)
  // =========================================================
  async function initProductsPage() {
    const addForm = document.getElementById("add-product-form");
    const emojiPickerEl = document.getElementById("add-emoji-picker");
    const nameInput = document.getElementById("add-name");
    const priceInput = document.getElementById("add-price");
    const listEl = document.getElementById("manage-list");

    let selectedEmoji = "🍪";
    let products = [];
    let editingId = null;

    function renderEmojiPicker(container, currentEmoji, onSelect) {
      container.innerHTML = EMOJIS.map(
        (em) => `
        <button type="button" class="emoji-option ${em === currentEmoji ? "selected" : ""}" data-emoji="${em}">${em}</button>
      `
      ).join("");

      container.onclick = (e) => {
        const btn = e.target.closest(".emoji-option");
        if (!btn) return;
        onSelect(btn.dataset.emoji);
        renderEmojiPicker(container, btn.dataset.emoji, onSelect);
      };
    }

    function renderList() {
      if (products.length === 0) {
        listEl.innerHTML = `<div class="cart-empty">등록된 상품이 없습니다. 위에서 쿠키를 추가해 주세요.</div>`;
        return;
      }

      listEl.innerHTML = products
        .map((p) => {
          if (editingId === p.id) {
            return `
              <div class="manage-row" data-id="${p.id}">
                <div class="form-row" style="width: 100%;">
                  <div class="field" style="flex: 0 0 auto;">
                    <label>이모지</label>
                    <div class="emoji-picker" id="edit-emoji-${p.id}"></div>
                  </div>
                  <div class="field">
                    <label>상품 이름</label>
                    <input type="text" class="input" id="edit-name-${p.id}" value="${escapeHtml(p.name)}" />
                  </div>
                  <div class="field" style="max-width: 160px;">
                    <label>가격 (원)</label>
                    <input type="number" min="0" step="100" class="input num" id="edit-price-${p.id}" value="${p.price}" />
                  </div>
                  <div class="manage-actions">
                    <button type="button" class="btn-secondary" data-action="save" data-id="${p.id}">저장</button>
                    <button type="button" class="btn-outline" data-action="cancel">취소</button>
                  </div>
                </div>
              </div>
            `;
          }

          return `
            <div class="manage-row" data-id="${p.id}">
              <div class="manage-info">
                <span class="manage-emoji">${escapeHtml(p.emoji || "🍪")}</span>
                <div>
                  <div style="font-weight: 800; font-size: 1.02rem;">${escapeHtml(p.name)}</div>
                  <div class="num" style="color: var(--caramel-dark); font-weight: 700;">${formatWon(p.price)}</div>
                </div>
              </div>
              <div class="manage-actions">
                <button type="button" class="btn-outline" data-action="edit" data-id="${p.id}">수정</button>
                <button type="button" class="btn-danger" data-action="delete" data-id="${p.id}">삭제</button>
              </div>
            </div>
          `;
        })
        .join("");

      if (editingId !== null) {
        const current = products.find((p) => p.id === editingId);
        const editPicker = document.getElementById(`edit-emoji-${editingId}`);
        if (current && editPicker) {
          editPicker.dataset.selected = current.emoji || "🍪";
          renderEmojiPicker(editPicker, editPicker.dataset.selected, (em) => {
            editPicker.dataset.selected = em;
          });
        }
      }
    }

    async function loadProducts() {
      const data = await api("/api/products");
      products = data.products || [];
      renderList();
    }

    renderEmojiPicker(emojiPickerEl, selectedEmoji, (em) => {
      selectedEmoji = em;
    });

    addForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = nameInput.value.trim();
      const price = Number(priceInput.value);
      if (!name || Number.isNaN(price) || price < 0) {
        showToast("상품 이름과 0원 이상의 가격을 입력해 주세요.");
        return;
      }

      try {
        await api("/api/products", {
          method: "POST",
          body: JSON.stringify({ name, price: Math.floor(price), emoji: selectedEmoji }),
        });
        nameInput.value = "";
        priceInput.value = "";
        await loadProducts();
        showToast("상품이 추가되었습니다.");
      } catch (err) {
        showToast(err.message);
      }
    });

    listEl.addEventListener("click", async (e) => {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;
      const id = Number(btn.dataset.id);

      if (action === "edit") {
        editingId = id;
        renderList();
      } else if (action === "cancel") {
        editingId = null;
        renderList();
      } else if (action === "save") {
        const name = document.getElementById(`edit-name-${id}`).value.trim();
        const price = Number(document.getElementById(`edit-price-${id}`).value);
        const emoji = document.getElementById(`edit-emoji-${id}`).dataset.selected || "🍪";
        if (!name || Number.isNaN(price) || price < 0) {
          showToast("올바른 이름과 가격을 입력해 주세요.");
          return;
        }
        try {
          await api(`/api/products/${id}`, {
            method: "PUT",
            body: JSON.stringify({ name, price: Math.floor(price), emoji }),
          });
          editingId = null;
          await loadProducts();
          showToast("상품이 수정되었습니다.");
        } catch (err) {
          showToast(err.message);
        }
      } else if (action === "delete") {
        try {
          await api(`/api/products/${id}`, { method: "DELETE" });
          await loadProducts();
          showToast("상품이 삭제되었습니다.");
        } catch (err) {
          showToast(err.message);
        }
      }
    });

    try {
      await loadProducts();
    } catch (err) {
      listEl.innerHTML = `<div class="cart-empty">${escapeHtml(err.message)}</div>`;
    }
  }

  // Page router
  const page = document.body.dataset.page;
  if (page === "pos") initPosPage();
  else if (page === "records") initRecordsPage();
  else if (page === "products") initProductsPage();
})();
