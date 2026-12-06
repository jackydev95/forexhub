"use client";

import { FormEvent, useEffect, useState } from "react";
import { getJson, localizeApiError, postJson } from "@/lib/api";

export default function LoginPage() {
  const [mode, setMode] = useState<"login" | "forgot">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [forgotEmail, setForgotEmail] = useState("");
  const [allowRegister, setAllowRegister] = useState(true);
  const [busy, setBusy] = useState(false);
  const [okMsg, setOkMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");
  const [unverifiedEmail, setUnverifiedEmail] = useState("");
  const [fOk, setFOk] = useState("");
  const [fErr, setFErr] = useState("");

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("ok") === "verified") {
      setOkMsg("Kích hoạt thành công! Bạn có thể đăng nhập ngay.");
      if (q.get("u")) setUsername(q.get("u") || "");
    }
    if (q.get("ok") === "reset") {
      setOkMsg("Đã đặt mật khẩu mới. Hãy đăng nhập lại.");
    }
    if (q.get("err") === "verify") {
      setErrMsg("Link kích hoạt không hợp lệ hoặc đã hết hạn. Đăng nhập để nhận link mới.");
    }
    void getJson("/api/me").then((r) => {
      if (r.ok) window.location.replace("/");
    });
    void getJson<{ allowRegister?: boolean }>("/api/config")
      .then((r) => {
        if (r.ok && r.data.allowRegister === false) setAllowRegister(false);
      })
      .catch(() => {});
  }, []);

  async function onLogin(e: FormEvent) {
    e.preventDefault();
    setErrMsg("");
    setOkMsg("");
    setUnverifiedEmail("");
    setBusy(true);
    try {
      const { ok, data } = await postJson("/api/login", {
        username: username.trim(),
        password,
      });
      if (ok) {
        window.location.replace("/");
        return;
      }
      if (data.error === "Chua xac nhan email") {
        setUnverifiedEmail(data.email || "");
      } else {
        setErrMsg(localizeApiError(data.error, "Không đăng nhập được"));
      }
    } catch {
      setErrMsg("Không kết nối được server");
    }
    setBusy(false);
  }

  async function onResend() {
    const { ok, data } = await postJson("/api/resend", { email: unverifiedEmail });
    setUnverifiedEmail("");
    setErrMsg(
      ok
        ? "Đã gửi lại email kích hoạt. Kiểm tra cả mục Spam/Quảng cáo."
        : localizeApiError(data.error, "Không gửi được, thử lại sau")
    );
  }

  async function onForgot(e: FormEvent) {
    e.preventDefault();
    setFErr("");
    setFOk("");
    setBusy(true);
    try {
      const { ok, data } = await postJson("/api/forgot", { email: forgotEmail.trim() });
      if (ok) {
        setFOk("Nếu email đã được đăng ký, chúng tôi đã gửi link đặt lại mật khẩu.");
      } else {
        setFErr(localizeApiError(data.error, "Không gửi được"));
      }
    } catch {
      setFErr("Không kết nối được server");
    }
    setBusy(false);
  }

  return (
    <div className="auth">
      {mode === "login" ? (
        <form className="card" onSubmit={onLogin} autoComplete="on">
          <div className="brand" style={{ fontSize: 18 }}>
            <img className="mark" src="/img/logo.svg" alt="ForexHub" />
            Forex<b>Hub</b>
          </div>
          <h1>Đăng nhập</h1>
          <div className="muted">Chart giao dịch dành cho thành viên</div>
          {okMsg && <p className="ok">{okMsg}</p>}
          <label htmlFor="u">Tên đăng nhập hoặc email</label>
          <input
            id="u"
            name="username"
            autoComplete="username"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <label htmlFor="p">Mật khẩu</label>
          <input
            id="p"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button className="btn" type="submit" disabled={busy}>
            Đăng nhập
          </button>
          {unverifiedEmail && (
            <p className="err">
              Tài khoản chưa kích hoạt. Hãy mở email <b>{unverifiedEmail}</b> và bấm link kích
              hoạt.{" "}
              <a
                href="#"
                onClick={(ev) => {
                  ev.preventDefault();
                  void onResend();
                }}
              >
                Gửi lại email
              </a>
            </p>
          )}
          {errMsg && <p className="err">{errMsg}</p>}
          <div className="links">
            <a
              href="#"
              onClick={(ev) => {
                ev.preventDefault();
                setMode("forgot");
              }}
            >
              Quên mật khẩu?
            </a>
            {allowRegister && <a href="/register.html">Đăng ký tài khoản</a>}
          </div>
          <div
            className="muted"
            style={{
              marginTop: 14,
              fontSize: 11,
              borderTop: "1px solid var(--border)",
              paddingTop: 10,
            }}
          >
            Demo: <b>admin</b> / <code>admin123456</code> · <b>trader</b> /{" "}
            <code>trader123456</code>
          </div>
        </form>
      ) : (
        <form className="card" onSubmit={onForgot}>
          <div className="brand" style={{ fontSize: 18 }}>
            <img className="mark" src="/img/logo.svg" alt="ForexHub" />
            Forex<b>Hub</b>
          </div>
          <h1>Quên mật khẩu</h1>
          <div className="muted">
            Nhập email đã đăng ký, chúng tôi sẽ gửi link đặt lại mật khẩu.
          </div>
          <label htmlFor="fe">Email</label>
          <input
            id="fe"
            type="email"
            autoComplete="email"
            required
            value={forgotEmail}
            onChange={(e) => setForgotEmail(e.target.value)}
          />
          <button className="btn" type="submit" disabled={busy}>
            Gửi link đặt lại
          </button>
          {fErr && <p className="err">{fErr}</p>}
          {fOk && <p className="ok">{fOk}</p>}
          <div className="links">
            <a
              href="#"
              onClick={(ev) => {
                ev.preventDefault();
                setMode("login");
              }}
            >
              ← Quay lại đăng nhập
            </a>
          </div>
        </form>
      )}
    </div>
  );
}
