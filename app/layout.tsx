import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "R&D PDM & Task Portal - Hệ thống Quản lý Thiết kế R&D",
  description:
    "Nền tảng quản lý thiết kế 3D, bản vẽ kỹ thuật và phân phối tài liệu R&D doanh nghiệp",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}
