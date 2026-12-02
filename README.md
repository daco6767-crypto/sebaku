# 🍪 세바쿠(세상을 바꾸는 쿠키) 계산대 웹앱

외부 라이브러리 설치나 데이터베이스 없이, Windows 기본 내장 PowerShell HTTP 서버와 순수 HTML/CSS/JS로 동작하는 쿠키 계산대(POS) 웹앱입니다.

## 실행 방법

```powershell
powershell -ExecutionPolicy Bypass -File .\server.ps1
```

실행 후 브라우저에서 `http://localhost:8080` 으로 접속하세요.

## 화면 구성
- **판매 (`/`)**: 상품 카드 탭으로 장바구니 담기, 수량 `+/−` 조절, 합계 계산, 판매 완료
- **판매 기록 (`/records`)**: 오늘 총 매출, 상품별 판매 개수, 최신순 판매 내역
- **상품 관리 (`/products`)**: 상품 추가 · 수정 · 삭제 (이름, 가격, 이모지)
