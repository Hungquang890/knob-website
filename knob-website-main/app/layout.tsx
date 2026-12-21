import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import Link from 'next/link'
import './globals.css'
import Navbar from '@/components/Navbar'
import { Flame, MapPin, Mail, ShieldCheck, Compass, ChevronRight } from 'lucide-react'

const inter = Inter({ subsets: ['latin', 'vietnamese'] })

export const viewport: Viewport = {
  themeColor: '#003A70',
  width: 'device-width',
  initialScale: 1,
}

export const metadata: Metadata = {
  title: 'Văn học Điện tử Đoàn Thanh niên | Trường THPT Thái Phiên',
  description:
    'Hệ thống ban hành văn bản chỉ đạo, thông báo hỏa tốc và quản lý thi đua Đoàn TNCS Hồ Chí Minh trường THPT Thái Phiên (Thành lập năm 1960)',
  manifest: '/manifest.json',
  applicationName: 'ĐTN Thái Phiên',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'ĐTN Thái Phiên',
  },
  icons: {
    icon: '/logo-thai-phien.png',
    apple: '/logo-thai-phien.png',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="vi" className="m-0 p-0 bg-[#001F42]">
      <body
        className={`${inter.className} m-0 p-0 min-h-screen flex flex-col text-slate-900 antialiased bg-[#EBF1F8]`}
      >
        <Navbar />
        <main className="flex-1 flex flex-col">{children}</main>

        {/* CHÂN TRANG BẢN SẮC TRUYỀN THỐNG THPT THÁI PHIÊN 1960 */}
        <footer className="relative overflow-hidden bg-[#001D3D] text-sky-100 mt-auto pb-16 sm:pb-0">
          {/* Ảnh khuôn viên trường hiện rõ nét hơn */}
          <img
            src="/school/hero-campus.jpg"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-35 pointer-events-none select-none"
          />

          {/* Lớp phủ chuyển sắc Xanh Hải Cảng giữ chữ trắng & vàng sắc nét */}
          <div className="absolute inset-0 bg-gradient-to-b from-[#001836]/82 via-[#002855]/72 to-[#001D3D]/86 pointer-events-none" />

          {/* Dải lụa nhấn 3 màu Đỏ Phượng Vĩ - Vàng Sao - Xanh Hải Cảng */}
          <div className="relative h-[3px] w-full bg-gradient-to-r from-[#C8102E] via-[#F59E0B] to-[#0054A6]" />

          <div className="relative container mx-auto max-w-6xl px-4 py-9 grid grid-cols-1 md:grid-cols-12 gap-7 text-xs">
            {/* Cột 1: Logo trường THPT Thái Phiên & Bản sắc truyền thống */}
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-3">
                {/* Cụm Logo Trường THPT Thái Phiên + Huy hiệu Đoàn */}
                <div className="relative flex items-center shrink-0">
                  <div className="w-12 h-12 rounded-full bg-white ring-2 ring-amber-400/80 shadow-md flex items-center justify-center overflow-hidden p-0.5">
                    <img
                      src="/logo-thai-phien.png"
                      alt="Logo Trường THPT Thái Phiên"
                      className="w-full h-full object-contain rounded-full"
                    />
                  </div>
                  <div
                    title="Đoàn TNCS Hồ Chí Minh"
                    className="-ml-2.5 mt-6 w-5 h-5 rounded-full bg-[#C8102E] border-2 border-[#002855] flex items-center justify-center shadow-xs"
                  >
                    <Flame className="w-3 h-3 text-amber-300 fill-amber-300" />
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-amber-400/25 text-amber-300 border border-amber-300/40">
                      EST. 1960
                    </span>
                    <span className="text-[11px] font-bold text-sky-200 uppercase tracking-wider">
                      Thành phố Cảng
                    </span>
                  </div>
                  <p className="text-white font-black text-sm tracking-tight mt-0.5 drop-shadow-xs">
                    ĐOÀN TRƯỜNG THPT THÁI PHIÊN
                  </p>
                </div>
              </div>

              <p className="text-sky-100/90 leading-relaxed drop-shadow-xs">
                Ấn phẩm Văn học Điện tử & Trạm Điều hành số công tác Đoàn — Nơi kết nối
                45 Chi đoàn trực thuộc, lan tỏa truyền thống dạy tốt, học tốt và xung kích
                sáng tạo của tuổi trẻ Thái Phiên.
              </p>
            </div>

            {/* Cột 2: Lối tắt phân hệ */}
            <div className="md:col-span-3 space-y-2.5">
              <p className="text-amber-300 font-extrabold uppercase tracking-wider flex items-center gap-1.5 drop-shadow-xs">
                <Compass className="w-3.5 h-3.5" />
                <span>Chuyên trang số</span>
              </p>
              <ul className="space-y-2 text-sky-100/95 font-medium">
                <li>
                  <Link
                    href="/"
                    className="inline-flex items-center gap-1.5 hover:text-amber-300 transition-colors"
                  >
                    <ChevronRight className="w-3.5 h-3.5 text-amber-400/90 shrink-0" />
                    <span>Bảng tin & Công điện Hỏa tốc</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href="/tasks"
                    className="inline-flex items-center gap-1.5 hover:text-amber-300 transition-colors"
                  >
                    <ChevronRight className="w-3.5 h-3.5 text-amber-400/90 shrink-0" />
                    <span>Nhiệm vụ & Bảng vàng Thi đua</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href="/documents"
                    className="inline-flex items-center gap-1.5 hover:text-amber-300 transition-colors"
                  >
                    <ChevronRight className="w-3.5 h-3.5 text-amber-400/90 shrink-0" />
                    <span>Kho Biểu mẫu & Kế hoạch Đoàn</span>
                  </Link>
                </li>
                <li>
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-1.5 hover:text-amber-300 transition-colors"
                  >
                    <ChevronRight className="w-3.5 h-3.5 text-amber-400/90 shrink-0" />
                    <span>Cổng đăng nhập 45 Chi đoàn</span>
                  </Link>
                </li>
              </ul>
            </div>

            {/* Cột 3: Liên hệ & Tiêu chuẩn */}
            <div className="md:col-span-4 space-y-2.5">
              <p className="text-amber-300 font-extrabold uppercase tracking-wider drop-shadow-xs">
                Văn phòng Đoàn Thanh niên
              </p>
              <p className="flex items-start gap-2 text-sky-100/95 leading-relaxed">
                <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                <span>Văn phòng Đoàn TNCS Hồ Chí Minh – Trường THPT Thái Phiên</span>
              </p>
              <p className="flex items-center gap-2 text-sky-100/95">
                <Mail className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>doantruong@thptthaiphien.edu.vn</span>
              </p>
              <div className="pt-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#001836]/65 backdrop-blur-xs border border-white/20 text-[11px] text-sky-100">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Bảo mật phân quyền 5 cấp & Web Push Realtime</span>
                </span>
              </div>
            </div>
          </div>

          <div className="relative border-t border-white/15 bg-[#00152E]/60 py-3.5 px-4 text-center text-[11px] text-sky-200/90">
            © Đoàn TNCS Hồ Chí Minh Trường THPT Thái Phiên (1960) • Hệ thống Văn học Điện tử Đoàn Thanh niên
          </div>
        </footer>
      </body>
    </html>
  )
}