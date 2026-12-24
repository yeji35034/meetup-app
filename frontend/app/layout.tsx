import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "모임한칸",
  description: "일주일 중 한 칸, 함께 보낼 소모임을 찾아보세요.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
