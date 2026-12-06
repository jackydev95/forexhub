export const ERROR_VI: Record<string, string> = {
  "Sai ten dang nhap hoac mat khau": "Sai tên đăng nhập hoặc mật khẩu",
  "Tai khoan da bi khoa": "Tài khoản đã bị khoá, liên hệ quản trị viên",
  "Sai qua nhieu lan. Thu lai sau 10 phut.": "Sai quá nhiều lần. Thử lại sau 10 phút.",
  "Qua nhieu lan, thu lai sau": "Bạn thao tác quá nhiều lần, thử lại sau ít phút.",
  "Ten 3-32 ky tu: chu, so, . _ -": "Tên đăng nhập 3-32 ký tự: chữ không dấu, số, . _ -",
  "Email khong hop le": "Email không hợp lệ",
  "Mat khau toi thieu 8 ky tu": "Mật khẩu tối thiểu 8 ký tự",
  "Ten da ton tai": "Tên đăng nhập đã có người dùng",
  "Email da duoc dung": "Email này đã được đăng ký",
  "Email khong hop le hoac da duoc dung": "Email không hợp lệ hoặc đã được dùng",
  "Qua nhieu lan dang ky, thu lai sau": "Bạn đăng ký quá nhiều lần, thử lại sau",
  "Dang ky dang tat": "Hiện chưa mở đăng ký",
  "Khong the tu khoa chinh minh": "Không thể tự khoá chính mình",
  "Khong the xoa chinh minh": "Không thể xoá chính mình",
  "Khong the doi quyen cua chinh minh": "Không thể đổi quyền của chính mình",
  "Khong co quyen": "Bạn không có quyền quản trị",
};

export function localizeApiError(code: unknown, fallback = "Đã xảy ra lỗi"): string {
  if (typeof code !== "string" || !code) return fallback;
  return ERROR_VI[code] || code;
}

export interface JsonApiResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T & { error?: string; email?: string };
}

export async function postJson<T = Record<string, unknown>>(
  path: string,
  body: unknown
): Promise<JsonApiResult<T>> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string; email?: string };
  return { ok: res.ok, status: res.status, data };
}

export async function getJson<T = Record<string, unknown>>(
  path: string
): Promise<JsonApiResult<T>> {
  const res = await fetch(path, { cache: "no-store" });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  return { ok: res.ok, status: res.status, data };
}
