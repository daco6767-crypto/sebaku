function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase 환경변수(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)가 설정되지 않았습니다.");
  }
  return { url: url.replace(/\/$/, ""), key };
}

async function supabaseFetch(path, options = {}) {
  const { url, key } = getSupabaseConfig();
  const response = await fetch(`${url}/rest/v1${path}`, {
    ...options,
    cache: "no-store",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    const message = data?.message || data?.error || "Supabase 요청 처리 중 오류가 발생했습니다.";
    throw new Error(message);
  }
  return data;
}

function getTodayKey() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Seoul" });
}

function getTimeText() {
  return new Date().toLocaleTimeString("ko-KR", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: "Asia/Seoul",
  });
}

export async function listProducts() {
  return supabaseFetch("/products?select=id,name,price,emoji&order=id.asc");
}

export async function addProduct({ name, price, emoji }) {
  const rows = await supabaseFetch("/products?select=id,name,price,emoji", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      name,
      price,
      emoji: emoji || "🍪",
    }),
  });
  return rows[0];
}

export async function updateProduct(id, { name, price, emoji }) {
  const payload = { name, price };
  if (emoji) payload.emoji = emoji;

  const rows = await supabaseFetch(`/products?id=eq.${id}&select=id,name,price,emoji`, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(payload),
  });
  return rows[0] || null;
}

export async function deleteProduct(id) {
  const rows = await supabaseFetch(`/products?id=eq.${id}&select=id`, {
    method: "DELETE",
    headers: { Prefer: "return=representation" },
  });
  return Array.isArray(rows) && rows.length > 0;
}

function mapSaleRow(row) {
  return {
    id: row.id,
    timeText: row.time_text,
    dateKey: row.date_key,
    items: Array.isArray(row.items) ? row.items : [],
    total: row.total,
  };
}

export async function createSale(items) {
  const parsedItems = [];
  for (const reqItem of items) {
    const productId = Number(reqItem.productId);
    const qty = Number(reqItem.qty);
    if (!Number.isInteger(productId) || !Number.isInteger(qty) || qty <= 0) continue;
    parsedItems.push({ productId, qty });
  }

  if (parsedItems.length === 0) {
    throw new Error("유효한 수량의 상품이 없습니다.");
  }

  const uniqueIds = [...new Set(parsedItems.map((i) => i.productId))];
  const products = await supabaseFetch(
    `/products?select=id,name,price,emoji&id=in.(${uniqueIds.join(",")})`
  );
  const productMap = new Map(products.map((p) => [p.id, p]));

  const saleItems = [];
  let total = 0;

  for (const { productId, qty } of parsedItems) {
    const product = productMap.get(productId);
    if (!product) {
      throw new Error("존재하지 않는 상품이 포함되어 있습니다.");
    }
    const subtotal = product.price * qty;
    total += subtotal;
    saleItems.push({
      productId: product.id,
      name: product.name,
      emoji: product.emoji,
      price: product.price,
      qty,
      subtotal,
    });
  }

  const rows = await supabaseFetch("/sales?select=id,date_key,time_text,total,items", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      date_key: getTodayKey(),
      time_text: getTimeText(),
      total,
      items: saleItems,
    }),
  });

  return mapSaleRow(rows[0]);
}

export async function getSalesSummary() {
  const rows = await supabaseFetch("/sales?select=id,date_key,time_text,total,items&order=id.desc&limit=200");
  const records = rows.map(mapSaleRow);
  const todayKey = getTodayKey();
  let todayTotal = 0;
  const countsMap = new Map();

  for (const sale of records) {
    if (sale.dateKey !== todayKey) continue;
    todayTotal += sale.total;
    for (const item of sale.items) {
      const prev = countsMap.get(item.name);
      if (prev) {
        prev.qty += item.qty;
      } else {
        countsMap.set(item.name, {
          name: item.name,
          emoji: item.emoji,
          qty: item.qty,
        });
      }
    }
  }

  const itemCounts = Array.from(countsMap.values()).sort((a, b) => b.qty - a.qty);

  return {
    todayKey,
    todayTotal,
    itemCounts,
    records,
  };
}
