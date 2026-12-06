"use client";

import { FormEvent, useState } from "react";
import { localizeApiError, postJson } from "@/lib/api";

export default function RegisterPage() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const [autoVerified, setAutoVerified] = useState(false);
  const [resendMsg, setResendMsg] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErr("");
    if (password !== password2) {
      setErr("Mật khẩu nhập lại không khớp");
      return;
    }
    setBusy(true);
    try {
      const { ok, data } = await postJson<{ verified?: boolean }>("/api/register", {
        username: username.trim(),
        email: email.trim(),
        password,
      });
      if (ok) {
        setAutoVerified(Boolean(data.verified));
        setDone(true);
        return;
      }
      setErr(localizeApiError(data.error, "Không đăng ký được"));
    } catch {
      setErr("Không kết nối được server");
    }
    setBusy(false);
  }

  async function onResend() {
    const { ok, data } = await postJson("/api/resend", { email: email.trim() });
    setResendMsg(
      ok
        ? "Đã gửi lại. Kiểm tra cả mục Spam."
        : localizeApiError(data.error, "Không gửi được, thử lại sau")
    );
  }

  return (
    <div className="auth">
      {!done ? (
        <form className="card" onSubmit={onSubmit} autoComplete="on">
          <div className="brand" style={{ fontSize: 18 }}>
            <img className="mark" src="/img/logo.svg" alt="ForexHub" />
            Forex<b>Hub</b>
          </div>
          <h1>Đăng ký tài khoản</h1>
          <div className="muted">Miễn phí. Kích hoạt qua email là dùng được ngay.</div>
          <label htmlFor="u">Tên đăng nhập</label>
          <input
            id="u"
            autoComplete="username"
            required
            pattern="[A-Za-z0-9._\-]{3,32}"
            title="3-32 ký tự: chữ không dấu, số, . _ -"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <label htmlFor="e">Email (Gmail)</label>
          <input
            id="e"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <label htmlFor="p">Mật khẩu (tối thiểu 8 ký tự)</label>
          <input
            id="p"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <label htmlFor="p2">Nhập lại mật khẩu</label>
          <input
            id="p2"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password2}
            onChange={(e) => setPassword2(e.target.value)}
          />
          <button className="btn" type="submit" disabled={busy}>
            Đăng ký
          </button>
          {err && <p className="err">{err}</p>}
          <div className="links">
            <span />
            <a href="/login.html">Đã có tài khoản? Đăng nhập</a>
          </div>
        </form>
      ) : (
        <div className="card">
          <div className="brand" style={{ fontSize: 18 }}>
            <img className="mark" src="/img/logo.svg" alt="ForexHub" />
            Forex<b>Hub</b>
          </div>
          <h1>{autoVerified ? "Đăng ký thành công!" : "Kiểm tra email của bạn"}</h1>
          {autoVerified ? (
            <p>
              Tài khoản <b>{username}</b> đã được kích hoạt sẵn. Bạn có thể đăng nhập ngay!
            </p>
          ) : (
            <>
              <p>
                Chúng tôi đã gửi link kích hoạt tới <b>{email}</b>.
              </p>
              <p className="muted">
                Mở email và bấm <b>Kích hoạt tài khoản</b> (link có hiệu lực 24 giờ). Không thấy
                email? Xem mục <b>Spam</b> hoặc <b>Quảng cáo</b>.
              </p>
              <button className="btn ghost" onClick={() => void onResend()}>
                Gửi lại email
              </button>
              {resendMsg && <p className="err">{resendMsg}</p>}
            </>
          )}
          <div className="links">
            <span />
            <a href={`/login.html?ok=verified&u=${encodeURIComponent(username)}`}>
              Đến trang đăng nhập
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
