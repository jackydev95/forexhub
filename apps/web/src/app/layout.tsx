import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "ForexHub Chart",
  description: "ForexHub — Chart giao dịch đa sàn Forex, vàng, chỉ số & crypto realtime",
  manifest: "/manifest.json",
  icons: {
    icon: "/img/logo.svg",
    apple: "/img/icon-180.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "ForexHub",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#131722",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <link rel="stylesheet" href="/css/app.css" />
        <style>{`
          #wrap.drawing canvas { cursor: crosshair !important; }
          #wrap.cur-move canvas { cursor: move !important; }
          #wrap.cur-point canvas { cursor: pointer !important; }
          .mesh-pill {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            padding: 3px 8px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 600;
            text-decoration: none;
            color: var(--text);
            border: 1px solid var(--border);
            background: rgba(38, 166, 154, 0.12);
            margin-right: 4px;
            white-space: nowrap;
          }
          .mesh-pill:hover { background: rgba(38, 166, 154, 0.24); }
          .mesh-pill .mdot {
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background: #26a69a;
          }
        `}</style>
        <script
          dangerouslySetInnerHTML={{
            __html: `window.BTF_CC="VN";try{if(localStorage.getItem("tvw:theme")==='"light"')document.documentElement.dataset.theme="light";}catch(e){}`,
          }}
        />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
