"use client";

import { useEffect, useState } from "react";

const numberFmt = new Intl.NumberFormat("ko-KR");
const formatWon = (amount) => `${numberFmt.format(Number(amount) || 0)}원`;

export default function RecordsPage() {
  const [summary, setSummary] = useState({
    todayTotal: 0,
    itemCounts: [],
    records: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/sales", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setSummary({
          todayTotal: data.todayTotal || 0,
          itemCounts: data.itemCounts || [],
          records: data.records || [],
        });
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("판매 기록을 불러오지 못했습니다.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const rows = [];
  for (const rec of summary.records) {
    for (let idx = 0; idx < (rec.items || []).length; idx++) {
      const item = rec.items[idx];
      rows.push({
        key: `${rec.id}-${idx}`,
        timeText: rec.timeText,
        emoji: item.emoji || "🍪",
        name: item.name,
        qty: item.qty,
        subtotal: item.subtotal,
      });
    }
  }

  return (
    <>
      <h1 className="page-title">오늘 판매 기록</h1>

      <section className="summary-grid" aria-label="오늘 매출 요약">
        <div className="summary-card">
          <div className="summary-label">오늘 총 매출</div>
          <div className="summary-big num">{formatWon(summary.todayTotal)}</div>
        </div>

        <div className="summary-card">
          <div className="summary-label">상품별 판매 개수</div>
          <div className="badge-list">
            {summary.itemCounts.length === 0 ? (
              <span style={{ color: "var(--text-sub)", fontSize: "0.92rem" }}>
                오늘 판매된 쿠키가 아직 없습니다.
              </span>
            ) : (
              summary.itemCounts.map((c) => (
                <span key={c.name} className="count-badge">
                  <span>{c.emoji || "🍪"}</span>
                  <span>{c.name}</span>
                  <strong className="num">{numberFmt.format(c.qty)}개</strong>
                </span>
              ))
            )}
          </div>
        </div>
      </section>

      <section className="card" aria-label="판매 내역 목록">
        <div className="table-wrap">
          <table className="records-table">
            <thead>
              <tr>
                <th>시간</th>
                <th>상품</th>
                <th className="right">수량</th>
                <th className="right">금액</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: "center", padding: "32px" }}>
                    불러오는 중...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={4}>{error}</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    style={{
                      textAlign: "center",
                      padding: "32px",
                      color: "var(--text-sub)",
                    }}
                  >
                    아직 판매 기록이 없습니다.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.key}>
                    <td className="num">{row.timeText}</td>
                    <td>
                      {row.emoji} {row.name}
                    </td>
                    <td className="right num">{numberFmt.format(row.qty)}개</td>
                    <td className="right num">
                      <strong>{formatWon(row.subtotal)}</strong>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
