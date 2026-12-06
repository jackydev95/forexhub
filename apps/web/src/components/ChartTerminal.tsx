"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    __btfAppBooted?: boolean;
  }
}

const SCRIPT_CHAIN = [
  "/js/i18n.js",
  "/js/lightweight-charts.standalone.production.js",
  "/js/indicators.js",
  "/js/pine.js",
  "/js/drawings.js",
  "/js/app.js",
];

function loadScriptOnce(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[data-btf-src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === "1") {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), {
        once: true,
      });
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = false;
    script.dataset.btfSrc = src;
    script.onload = () => {
      script.dataset.loaded = "1";
      resolve();
    };
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.body.appendChild(script);
  });
}

export default function ChartTerminal() {
  const mountedRef = useRef(false);

  useEffect(() => {
    if (mountedRef.current || window.__btfAppBooted) return;
    mountedRef.current = true;
    window.__btfAppBooted = true;

    (async () => {
      for (const src of SCRIPT_CHAIN) {
        await loadScriptOnce(src);
      }
    })().catch((err) => {
      console.error("[ForexHub] Script boot error:", err);
    });
  }, []);

  return (
    <div id="app">
      <div id="top">
        <div className="brand hide-sm" style={{ marginRight: 8 }}>
          <img className="mark" src="/img/logo.svg" alt="ForexHub" />
          Forex<b>Hub</b>
        </div>
        <select id="broker" title="Chọn sàn" />
        <select id="symbol" title="Chọn mã" />
        <button id="symSearch" title="Tìm mã (gõ chữ bất kỳ trên chart)">
          <svg viewBox="0 0 20 20">
            <circle cx="8.5" cy="8.5" r="5.5" />
            <path d="m13 13 4.5 4.5" />
          </svg>
        </button>
        <button id="favBtn" title="Thêm vào Yêu thích (lên đầu Watchlist)">
          ☆
        </button>
        <div className="sep" />
        <span id="tfs" style={{ display: "flex" }} />
        <div className="sep" />
        <button id="typeBtn" title="Kiểu chart" />
        <button id="indBtn" title="Chỉ báo (/)">
          <b style={{ fontStyle: "italic", fontFamily: "Georgia,serif" }}>ƒx</b>{" "}
          <span className="hide-sm">Chỉ báo</span>
        </button>
        <button id="replayBtn" title="Bar Replay – phát lại nến">
          <svg viewBox="0 0 20 20">
            <path d="M9 5 3 10l6 5zM17 5l-6 5 6 5z" />
          </svg>{" "}
          <span className="hide-sm">Replay</span>
        </button>
        <button id="alertBtn" title="Cảnh báo">
          <svg viewBox="0 0 20 20">
            <circle cx="10" cy="11" r="6" />
            <path d="M10 8v3l2 1.5M3 4l2.5-2M17 4l-2.5-2" />
          </svg>{" "}
          <span className="hide-sm">Cảnh báo</span>
          <span className="cnt" />
        </button>
        <button
          id="testerBtn"
          title="Strategy Tester – kết quả backtest"
          style={{ display: "none" }}
        >
          <svg viewBox="0 0 20 20">
            <path d="M3 17V3M3 17h14" />
            <path d="M6 13l3-4 3 2 4-6" />
          </svg>{" "}
          <span className="hide-sm">Strategy Tester</span>
        </button>
        <button id="pineBtn" title="Pine Editor – tự viết chỉ báo">
          <b style={{ fontFamily: "Consolas,monospace" }}>{"{ }"}</b>{" "}
          <span className="hide-sm">Pine Editor</span>
        </button>
        <div className="sep" />
        <button id="undoBtn" title="Hoàn tác (Ctrl+Z)">
          <svg viewBox="0 0 20 20">
            <path d="M7 5 3 9l4 4" />
            <path d="M3 9h9a5 5 0 0 1 0 10h-2" />
          </svg>
        </button>
        <button id="redoBtn" title="Làm lại (Ctrl+Y)">
          <svg viewBox="0 0 20 20">
            <path d="m13 5 4 4-4 4" />
            <path d="M17 9H8a5 5 0 0 0 0 10h2" />
          </svg>
        </button>
        <span className="spacer" />
        <a
          href="/mesh"
          className="mesh-pill hide-sm"
          title="Service Mesh & Microservices Topology"
          data-noi18n=""
        >
          <span className="mdot" />
          Mesh
        </a>
        <span id="quote" />
        <span id="status">
          <span id="dot" />
          <span id="statusText" className="hide-sm">
            Đang kết nối…
          </span>
        </span>
        <button id="shotBtn" title="Chụp ảnh chart">
          <svg viewBox="0 0 20 20">
            <path d="M3 7h3l1.5-2h5L14 7h3v9H3z" />
            <circle cx="10" cy="11.5" r="3" />
          </svg>
        </button>
        <button id="fullBtn" title="Toàn màn hình">
          <svg viewBox="0 0 20 20">
            <path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4" />
          </svg>
        </button>
        <button id="themeBtn" title="Đổi sáng/tối" />
        <button id="langBtn" title="Ngôn ngữ" />
        <span id="guestBtns" hidden>
          <a href="/login.html" className="tb-link">
            Đăng nhập
          </a>
          <a href="/register.html" className="tb-cta">
            Đăng ký
          </a>
        </span>
        <button id="userBtn" title="Tài khoản" hidden />
      </div>

      <div id="left" />

      <div id="wrap">
        <div id="chart" />
        <canvas id="draw" />
        <div id="legend">
          <div className="h" id="legH" />
          <div className="v" id="legV" />
          <div id="legI" />
        </div>
        <div id="paneLegends" />
        <div id="drawbar" />
        <div id="hint" />
        <button id="autoBtn" title="Tự co giãn trục giá">
          A
        </button>
        <button id="drawFab" title="Công cụ vẽ">
          <svg viewBox="0 0 20 20">
            <path d="M4 14 13 5l2 2-9 9H4z" />
            <path d="m11.5 6.5 2 2" />
          </svg>
        </button>
        <a
          id="credit"
          href="https://www.tradingview.com/lightweight-charts/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Charting by TradingView Lightweight Charts™
        </a>
        <div id="scriptTables" />
        <div id="rpShade" hidden />
        <div id="replayBar" hidden />
        <div id="empty" />

        <div id="pine" hidden>
          <div id="pineGrip" title="Kéo để đổi chiều cao" />
          <div className="pine-bar">
            <b className="pine-title">Pine Editor</b>
            <select id="pineSel" title="Script của tôi" />
            <button id="pineNew" title="Tạo mới từ mẫu">
              ＋ Mới
            </button>
            <button id="pineSave" title="Lưu (Ctrl+S)">
              Lưu
            </button>
            <button id="pineAdd" className="primary" title="Lưu và thêm vào chart (Ctrl+Enter)">
              Thêm vào chart
            </button>
            <button id="pineDel" title="Xoá script">
              Xoá
            </button>
            <span className="spacer" />
            <button id="pineClose" title="Đóng (Esc)">
              ✕
            </button>
          </div>
          <textarea
            id="pineCode"
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            wrap="off"
          />
          <div id="pineMsg" className="pine-msg" />
        </div>

        <div id="tester" hidden>
          <div className="pine-bar">
            <b className="pine-title">Strategy Tester</b>
            <select id="testerSel" title="Chọn strategy" />
            <button data-ttab="sum" className="on">
              Tổng quan
            </button>
            <button data-ttab="list">Danh sách lệnh</button>
            <span className="spacer" />
            <button id="testerClose" title="Đóng">
              ✕
            </button>
          </div>
          <div id="testerBody" />
        </div>
      </div>

      <div id="side" hidden>
        <div id="sideGrip" title="Kéo để đổi độ rộng" />
        <div id="sideIn" />
      </div>
      <div id="rbar" />
    </div>
  );
}
