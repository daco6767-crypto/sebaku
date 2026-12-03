const INITIAL_PRODUCTS = [
  { id: 1, name: "세바쿠 오리지널", price: 3000, emoji: "🍪" },
  { id: 2, name: "세바쿠 다크초코", price: 3500, emoji: "🍫" },
  { id: 3, name: "세바쿠 말차화이트", price: 3800, emoji: "🍵" },
];

function getStore() {
  if (!globalThis.__sebakuStore) {
    globalThis.__sebakuStore = {
      nextProductId: 4,
      nextSaleId: 1,
      products: INITIAL_PRODUCTS.map((p) => ({ ...p })),
      sales: [],
    };
  }
  return globalThis.__sebakuStore;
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

export function listProducts() {
  return getStore().products;
}

export function addProduct({ name, price, emoji }) {
  const store = getStore();
  const product = {
    id: store.nextProductId++,
    name,
    price,
    emoji: emoji || "🍪",
  };
  store.products.push(product);
  return product;
}

export function updateProduct(id, { name, price, emoji }) {
  const store = getStore();
  const product = store.products.find((p) => p.id === id);
  if (!product) return null;
  product.name = name;
  product.price = price;
  if (emoji) product.emoji = emoji;
  return product;
}

export function deleteProduct(id) {
  const store = getStore();
  const index = store.products.findIndex((p) => p.id === id);
  if (index === -1) return false;
  store.products.splice(index, 1);
  return true;
}

export function createSale(items) {
  const store = getStore();
  const saleItems = [];
  let total = 0;

  for (const reqItem of items) {
    const productId = Number(reqItem.productId);
    const qty = Number(reqItem.qty);
    if (!Number.isInteger(qty) || qty <= 0) continue;

    const product = store.products.find((p) => p.id === productId);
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

  if (saleItems.length === 0) {
    throw new Error("유효한 수량의 상품이 없습니다.");
  }

  const sale = {
    id: store.nextSaleId++,
    timeText: getTimeText(),
    dateKey: getTodayKey(),
    items: saleItems,
    total,
  };
  store.sales.push(sale);
  return sale;
}

export function getSalesSummary() {
  const store = getStore();
  const todayKey = getTodayKey();
  let todayTotal = 0;
  const countsMap = new Map();

  for (const sale of store.sales) {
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
  const records = [...store.sales].reverse();

  return {
    todayKey,
    todayTotal,
    itemCounts,
    records,
  };
}
