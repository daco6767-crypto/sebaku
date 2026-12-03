import "./globals.css";
import TopBar from "./components/TopBar";

export const metadata = {
  title: "세바쿠 계산대",
  description: "세상을 바꾸는 쿠키 계산대 웹앱",
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>
        <TopBar />
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
