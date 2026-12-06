"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { getJson, localizeApiError, postJson } from "@/lib/api";

interface AdminUserRow {
  name: string;
  email: string;
  role: "admin" | "user";
  active: boolean;
  verified: boolean;
  note: string;
  lastLogin: number;
}

export default function AdminPage() {
  const [me, setMe] = useState<{ name: string; role: string } | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [err, setErr] = useState("");
  const [secretInfo, setSecretInfo] = useState<{ name: string; password: string } | null>(null);

  const [nName, setNName] = useState("");
  const [nPass, setNPass] = useState("");
  const [nEmail, setNEmail] = useState("");
  const [nNote, setNNote] = useState("");
  const [nRole, setNRole] = useState<"user" | "admin">("user");

  const callApi = useCallback(async <T,>(path: string, body?: unknown): Promise<T> => {
    const res = body ? await postJson<T>(path, body) : await getJson<T>(path);
    if (res.status === 401) {
      window.location.replace("/login.html");
      throw new Error("401");
    }
    if (!res.ok) throw new Error(localizeApiError(res.data.error, "Lỗi"));
    return res.data;
  }, []);

  const load = useCallback(async () => {
    const profile = await callApi<{ name: string; role: string }>("/api/me");
    setMe(profile);
    if (profile.role !== "admin") {
      setForbidden(true);
      return;
    }
    const list = await callApi<AdminUserRow[]>("/api/admin/users");
    setUsers(list);
  }, [callApi]);

  useEffect(() => {
    load().catch((x) => {
      if (x instanceof Error && x.message !== "401") setErr(x.message);
    });
  }, [load]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setErr("");
    setSecretInfo(null);
    const name = nName.trim();
    try {
      const r = await callApi<{ password: string }>("/api/admin/create", {
        name,
        password: nPass,
        email: nEmail.trim(),
        note: nNote,
        role: nRole,
      });
      setSecretInfo({ name, password: r.password });
      setNName("");
      setNPass("");
      setNEmail("");
      setNNote("");
      setNRole("user");
      await load();
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Lỗi");
    }
  }

  async function onAction(action: "verify" | "toggle" | "reset" | "delete", u: AdminUserRow) {
    setErr("");
    setSecretInfo(null);
    try {
      if (action === "toggle") {
        await callApi("/api/admin/update", { name: u.name, active: !u.active });
      } else if (action === "verify") {
        await callApi("/api/admin/update", { name: u.name, verified: true });
      } else if (action === "reset") {
        if (!window.confirm(`Đặt lại mật khẩu cho ${u.name}? Người này sẽ bị đăng xuất.`)) return;
        const r = await callApi<{ password: string }>("/api/admin/reset", { name: u.name });
        setSecretInfo({ name: u.name, password: r.password });
      } else if (action === "delete") {
        if (!window.confirm(`Xoá vĩnh viễn tài khoản ${u.name}? Không thể hoàn tác.`)) return;
        await callApi("/api/admin/delete", { name: u.name });
      }
      await load();
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Lỗi");
    }
  }

  if (forbidden) {
    return (
      <div className="auth">
        <div className="card">
          Bạn không có quyền quản trị. <a href="/">Về chart</a>
        </div>
      </div>
    );
  }

  return (
    <div className="admin">
      <div className="head">
        <div className="brand" style={{ fontSize: 18 }}>
          <img className="mark" src="/img/logo.svg" alt="ForexHub" />
          Forex<b>Hub</b>
        </div>
        <h2>Quản lý tài khoản</h2>
        <span className="spacer" />
        <a href="/mesh" style={{ marginRight: 12 }}>
          Service Mesh
        </a>
        <a href="/">← Về chart</a>
      </div>

      <h3>Tạo tài khoản mới</h3>
      <form className="row" onSubmit={onCreate}>
        <input
          placeholder="Tên đăng nhập *"
          required
          pattern="[A-Za-z0-9._\-]{3,32}"
          value={nName}
          onChange={(e) => setNName(e.target.value)}
        />
        <input
          placeholder="Mật khẩu (bỏ trống = tự tạo)"
          value={nPass}
          onChange={(e) => setNPass(e.target.value)}
        />
        <input
          type="email"
          placeholder="Email (không bắt buộc)"
          value={nEmail}
          onChange={(e) => setNEmail(e.target.value)}
        />
        <input
          placeholder="Ghi chú"
          value={nNote}
          onChange={(e) => setNNote(e.target.value)}
        />
        <select value={nRole} onChange={(e) => setNRole(e.target.value as "user" | "admin")}>
          <option value="user">Thành viên</option>
          <option value="admin">Quản trị</option>
        </select>
        <button className="btn" type="submit">
          Tạo
        </button>
      </form>

      {err && <p className="err">{err}</p>}
      {secretInfo && (
        <p>
          Mật khẩu của <b>{secretInfo.name}</b>:{" "}
          <span className="secret">{secretInfo.password}</span>{" "}
          <span className="muted">(chỉ hiện một lần, hãy gửi cho người dùng)</span>
        </p>
      )}

      <h3>Danh sách tài khoản</h3>
      <div className="tbl">
        <table>
          <thead>
            <tr>
              <th>Tên</th>
              <th>Email</th>
              <th>Quyền</th>
              <th>Trạng thái</th>
              <th>Ghi chú</th>
              <th>Đăng nhập gần nhất</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.name}>
                <td>
                  <b>{u.name}</b>
                  {me && u.name.toLowerCase() === me.name.toLowerCase() && (
                    <span className="muted"> (bạn)</span>
                  )}
                </td>
                <td>{u.email || "—"}</td>
                <td>{u.role === "admin" ? "Quản trị" : "Thành viên"}</td>
                <td>
                  <span className={`badge ${u.active && u.verified ? "ok" : "off"}`}>
                    {!u.active
                      ? "Đã khoá"
                      : u.verified
                        ? "Hoạt động"
                        : "Chờ kích hoạt email"}
                  </span>
                </td>
                <td className="note">{u.note}</td>
                <td>{u.lastLogin ? new Date(u.lastLogin * 1000).toLocaleString("vi-VN") : "—"}</td>
                <td>
                  {!u.verified && (
                    <button onClick={() => void onAction("verify", u)}>Kích hoạt</button>
                  )}
                  <button onClick={() => void onAction("toggle", u)}>
                    {u.active ? "Khoá" : "Mở khoá"}
                  </button>
                  <button onClick={() => void onAction("reset", u)}>Đặt lại mật khẩu</button>
                  <button
                    onClick={() => void onAction("delete", u)}
                    style={{ color: "var(--down)" }}
                  >
                    Xoá
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
