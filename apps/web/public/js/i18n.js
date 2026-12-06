// Ngon ngu giao dien: user o Viet Nam (Cloudflare CF-IPCountry = VN) -> tieng Viet, con lai -> tieng Anh.
// User tu chon (menu tai khoan / nut EN-VI) duoc luu o localStorage "tvw:lang".
// Dich o tang hien thi: tu dien Viet -> Anh ap len chu, title, placeholder, alert/confirm/prompt
// nen code giao dien van viet tieng Viet nhu cu.
(function () {
  var cc = String(window.BTF_CC || "").toUpperCase(), saved = null;
  try { saved = localStorage.getItem("tvw:lang"); } catch (e) {}
  var lang = saved === "vi" || saved === "en" ? saved : cc ? (cc === "VN" ? "vi" : "en") : (/^vi/i.test(navigator.language || "") ? "vi" : "en");
  window.BTF_LANG = lang;
  window.BTF_LOC = lang === "en" ? "en-GB" : "vi-VN";
  document.documentElement.lang = lang;
  window.BTF_setLang = function (l) { try { localStorage.setItem("tvw:lang", l); } catch (e) {} location.reload(); };
  window.T = function (s) { return s; };
  // nut doi ngon ngu o goc trang dang nhap / dang ky / dat lai mat khau
  document.addEventListener("DOMContentLoaded", function () {
    if (!document.querySelector(".auth")) return;
    var b = document.createElement("a");
    b.href = "#"; b.setAttribute("data-noi18n", "");
    b.textContent = lang === "en" ? "🌐 Tiếng Việt" : "🌐 English";
    b.style.cssText = "position:fixed;top:12px;right:14px;font-size:13px;color:var(--muted,#888);text-decoration:none;z-index:9";
    b.onclick = function (e) { e.preventDefault(); window.BTF_setLang(lang === "en" ? "vi" : "en"); };
    document.body.appendChild(b);
  });
  if (lang !== "en") return;

  var D = {
    // ---- loi tu server (khong dau)
    "Can nhap tieu de": "Title is required", "Chua co du lieu": "No data yet", "Chua co lich kinh te": "No economic calendar yet",
    "Chua dang nhap": "Not signed in", "Chua xac nhan email": "Email not verified", "Dang ky dang tat": "Registration is closed",
    "Du lieu qua lon": "Data too large", "Email da duoc dung": "Email already in use", "Email khong hop le": "Invalid email",
    "Email khong hop le hoac da duoc dung": "Invalid or already used email", "Gui cham lai": "Slow down a little",
    "JSON khong hop le": "Invalid JSON", "Khong co canh bao": "Alert not found", "Khong co quyen": "Permission denied",
    "Khong co tai khoan": "Account not found", "Khong the doi quyen cua chinh minh": "You can't change your own role",
    "Khong the tu khoa chinh minh": "You can't lock yourself", "Khong the xoa chinh minh": "You can't delete yourself",
    "Khong tim thay": "Not found", "Link het han hoac khong hop le": "Link expired or invalid", "Loi server": "Server error",
    "Mat khau hien tai khong dung": "Current password is incorrect", "Mat khau moi toi thieu 8 ky tu": "New password must be at least 8 characters",
    "Mat khau toi thieu 8 ky tu": "Password must be at least 8 characters", "Phuong thuc khong ho tro": "Method not supported",
    "Qua nhieu lan dang ky, thu lai sau": "Too many sign-ups, try again later", "Qua nhieu lan, thu lai sau": "Too many attempts, try again later",
    "Sai qua nhieu lan. Thu lai sau 10 phut.": "Too many failed attempts. Try again in 10 minutes.",
    "Ten 3-32 ky tu: chu, so, . _ -": "Name 3-32 characters: letters, digits, . _ -", "Ten da ton tai": "Name already exists",
    "Ten khong hop le": "Invalid name", "Tham so khong hop le": "Invalid parameter", "Tin nhan trong": "Empty message",
    "Toi da 20 y tuong moi ngay": "At most 20 ideas per day", "Toi da 50 canh bao": "At most 50 alerts", "Yeu cau khong hop le": "Invalid request",
    "Sai ten dang nhap hoac mat khau": "Wrong username or password", "Tai khoan da bi khoa": "Account is locked",

    // ---- cau day du
    "Đăng nhập · ForexHub": "Sign in · ForexHub", "Đăng ký · ForexHub": "Sign up · ForexHub",
    "Đặt lại mật khẩu · ForexHub": "Reset password · ForexHub", "Quản trị · ForexHub": "Admin · ForexHub",
    "Chart giao dịch dành cho thành viên": "Trading charts for members", "Tên đăng nhập hoặc email": "Username or email",
    "Quên mật khẩu?": "Forgot password?", "Quên mật khẩu": "Forgot password", "Đăng ký tài khoản": "Create an account",
    "Nhập email đã đăng ký, chúng tôi sẽ gửi link đặt lại mật khẩu": "Enter your registered email and we'll send you a password reset link",
    "Gửi link đặt lại": "Send reset link", "← Quay lại đăng nhập": "← Back to sign in",
    "Sai tên đăng nhập hoặc mật khẩu": "Wrong username or password", "Tài khoản đã bị khoá, liên hệ quản trị viên": "Account is locked, contact an administrator",
    "Sai quá nhiều lần. Thử lại sau 10 phút": "Too many failed attempts. Try again in 10 minutes",
    "Bạn thao tác quá nhiều lần, thử lại sau ít phút": "Too many attempts, try again in a few minutes",
    "Kích hoạt thành công! Bạn có thể đăng nhập ngay": "Account activated! You can sign in now",
    "Đã đặt mật khẩu mới. Hãy đăng nhập lại": "New password set. Please sign in again",
    "Link kích hoạt không hợp lệ hoặc đã hết hạn. Đăng nhập để nhận link mới": "Activation link is invalid or expired. Sign in to get a new one",
    "Tài khoản chưa kích hoạt. Hãy mở email": "Account not activated yet. Open the email sent to", "và bấm link kích hoạt": "and click the activation link",
    "Gửi lại email": "Resend email", "Đã gửi lại email kích hoạt. Kiểm tra cả mục Spam/Quảng cáo": "Activation email resent. Check your Spam/Promotions folder too",
    "Không gửi được, thử lại sau": "Couldn't send, try again later", "Không đăng nhập được": "Couldn't sign in", "Không kết nối được server": "Can't connect to the server",
    "Nếu email này đã đăng ký, link đặt lại mật khẩu đã được gửi. Kiểm tra cả mục Spam": "If this email is registered, a reset link has been sent. Check your Spam folder too",
    "Đã gửi lại. Kiểm tra cả mục Spam": "Sent again. Check your Spam folder too",
    "Miễn phí. Kích hoạt qua email là dùng được ngay": "Free. Activate by email and start right away",
    "Tên đăng nhập 3-32 ký tự: chữ không dấu, số, . _": "Username 3-32 characters: letters, digits, . _",
    "3-32 ký tự: chữ không dấu, số, . _": "3-32 characters: letters, digits, . _", "3-32 ký tự: chữ, số, . _": "3-32 characters: letters, digits, . _",
    "Tên 3-32 ký tự: chữ, số, . _": "Name 3-32 characters: letters, digits, . _",
    "Mật khẩu (tối thiểu 8 ký tự": "Password (at least 8 characters", "Nhập lại mật khẩu": "Repeat password", "Tạo tài khoản": "Create account",
    "Đã có tài khoản? Đăng nhập": "Already have an account? Sign in", "Hiện chưa mở đăng ký": "Registration is currently closed",
    "Kiểm tra email của bạn": "Check your email", "Chúng tôi đã gửi link kích hoạt tới": "We've sent an activation link to",
    "Mở email và bấm": "Open the email and click", "link có hiệu lực 24 giờ). Không thấy email? Xem mục": "the link is valid for 24 hours). Can't find it? Check",
    "Đến trang đăng nhập": "Go to sign in", "Về trang đăng nhập": "Back to sign in", "Bạn đăng ký quá nhiều lần, thử lại sau": "Too many sign-ups, try again later",
    "Email không hợp lệ hoặc đã được dùng": "Invalid or already used email", "Email này đã được đăng ký": "This email is already registered",
    "Tên đăng nhập đã có người dùng": "Username is already taken", "Mật khẩu nhập lại không khớp": "Passwords don't match",
    "Không đăng ký được": "Couldn't sign up", "Email (không bắt buộc": "Email (optional",
    "Đặt mật khẩu mới": "Set a new password", "Mật khẩu mới (tối thiểu 8 ký tự": "New password (at least 8 characters",
    "Nhập lại mật khẩu mới": "Repeat new password", "Lưu mật khẩu": "Save password",
    "Thiếu mã đặt lại. Hãy mở đúng link trong email": "Missing reset code. Open the exact link from the email",
    "Link đã hết hạn hoặc không hợp lệ. Hãy yêu cầu link mới ở trang đăng nhập": "Link expired or invalid. Request a new one from the sign-in page",
    "Thao tác quá nhiều lần, thử lại sau": "Too many attempts, try again later", "Không đặt được mật khẩu": "Couldn't set the password",
    "Bạn không có quyền quản trị": "You don't have admin rights", "Quản trị tài khoản": "Account admin", "Danh sách tài khoản": "Accounts",
    "Đăng nhập gần nhất": "Last sign-in", "Mật khẩu (để trống = tự tạo": "Password (leave empty = auto-generate",
    "Ghi chú (tên khách, SĐT": "Note (customer name, phone", "chỉ hiện một lần, hãy gửi cho người dùng": "shown only once, send it to the user",
    "Mật khẩu của": "Password of", "Đặt lại mật khẩu cho": "Reset password for", "Xoá vĩnh viễn tài khoản": "Permanently delete account",
    "? Người này sẽ bị đăng xuất": "? This user will be signed out", "? Không thể hoàn tác": "? This can't be undone",
    "Không thể đổi quyền của chính mình": "You can't change your own role", "Không thể tự khoá chính mình": "You can't lock yourself",
    "Không thể xoá chính mình": "You can't delete yourself", "Đặt lại mật khẩu": "Reset password", "← Về chart": "← Back to chart", "Về chart": "Back to chart",

    "Chọn sàn": "Choose broker", "Chọn mã": "Choose symbol", "Tìm mã (gõ chữ bất kỳ trên chart": "Search symbol (type any letter on the chart",
    "Thêm vào Yêu thích (lên đầu Watchlist": "Add to Favorites (top of Watchlist", "Kiểu chart": "Chart type", "Chỉ báo (/": "Indicators (/",
    "Bar Replay – phát lại nến": "Bar Replay", "Đổi sáng/tối": "Toggle light/dark", "Chụp ảnh chart": "Take snapshot", "Toàn màn hình": "Fullscreen",
    "Đổi mật khẩu": "Change password", "Phím tắt": "Keyboard shortcuts", "Đăng xuất": "Sign out",
    "Mật khẩu hiện tại": "Current password", "Mật khẩu mới (≥ 8 ký tự": "New password (≥ 8 characters", "Đã đổi mật khẩu": "Password changed",
    "Không đổi được mật khẩu": "Couldn't change password", "Mật khẩu hiện tại không đúng": "Current password is incorrect",
    "Mật khẩu mới tối thiểu 8 ký tự": "New password must be at least 8 characters", "Mật khẩu tối thiểu 8 ký tự": "Password must be at least 8 characters",
    "Đang chờ MT5 lấy giá kết nối (service": "Waiting for the MT5 price feed to connect (service", "Chưa có dữ liệu sàn nào": "No broker data yet",
    "Mất kết nối server": "Lost connection to server", "Mất kết nối, đang thử lại": "Connection lost, retrying", "Đang kết nối": "Connecting",
    "Không kết nối được server chart (lỗi": "Can't connect to the chart server (error", "Hãy đóng các cửa sổ server cũ rồi chạy lại": "Close old server windows and run again",
    "MT5 không gửi dữ liệu": "MT5 is not sending data", "đang chờ dữ liệu từ MT5": "waiting for data from MT5",
    "Cần service TVWebLoader đang chạy trong MT5": "Requires the TVWebLoader service running in MT5",
    "Đang tải": "Loading", "Đang tải giá": "Loading prices", "Đang tải lịch kinh tế": "Loading economic calendar", "Chưa có dữ liệu": "No data yet",
    "Chưa có dữ liệu khung": "No data for timeframe", "hiện không có dữ liệu": "has no data right now", "Dữ liệu khung": "Timeframe data", "chỉ có từ": "only available from",
    "Lỗi server": "Server error", "Không lưu được": "Couldn't save", "Đã lưu": "Saved", "Không đăng được": "Couldn't post",

    // ---- Watchlist / sidebar
    "Danh sách trống. Bấm ＋ để thêm mã": "List is empty. Click ＋ to add symbols", "Thêm mã vào Watchlist": "Add symbol to Watchlist",
    "Đưa Watchlist về mặc định?": "Reset Watchlist to default?", "Không tìm thấy mã nào": "No symbols found", "đã có trong Watchlist": "is already in the Watchlist",
    "lên đầu Watchlist": "to the top of the Watchlist", "vào Watchlist": "to Watchlist", "khỏi Yêu thích": "from Favorites", "Bỏ khỏi Yêu thích": "Remove from Favorites",
    "★ YÊU THÍCH": "★ FAVORITES", "★ Đã thêm": "★ Added", "NHÓM MỚI": "NEW SECTION", "＋  Thêm nhóm (section": "＋  Add section (section",
    "Đổi tên nhóm": "Rename section", "Tên nhóm": "Section name", "Xoá nhóm \"": "Delete section \"", "\"? (các mã trong nhóm vẫn giữ lại": "\"? (its symbols are kept",
    "Watchlist, chi tiết mã": "Watchlist, symbol details", "Đóng cửa hôm trước": "Previous close", "Mở cửa hôm nay": "Today's open", "Volume hôm nay": "Today's volume",
    "Thay đổi": "Change", "Biến động": "Range", "Sàn": "Broker", "Mã": "Symbol", "Sản phẩm": "Product", "Mở chart": "Open chart",
    "Hotlists – mã tăng/giảm mạnh": "Hotlists – top gainers/losers", "Tăng mạnh": "Top gainers", "Giảm mạnh": "Top losers", "Biến động mạnh": "Most volatile",
    "Top 50 trong tất cả mã của các sàn (so với giá đóng cửa hôm trước": "Top 50 across all broker symbols (vs. previous close",
    "Cây đối tượng & cửa sổ dữ liệu": "Object tree & data window", "Cây đối tượng": "Object tree", "Cửa sổ dữ liệu": "Data window",
    "Chưa có hình vẽ nào trên mã này": "No drawings on this symbol yet", "Chưa có chỉ báo": "No indicators", "Chart chính": "Main chart",
    "Phiên giao dịch": "Trading sessions", "Giờ của bạn": "Your time", "giờ địa phương": "local time", "Đang mở": "Open", "đang mở": "open", "Nghỉ lễ": "Holiday",
    "Giờ phiên theo quy ước thị trường Forex (đã tính giờ mùa hè). Lịch tin tức kinh tế cần nguồn dữ liệu riêng nên chưa có": "Session hours follow Forex market conventions (DST included)",
    "Ý tưởng": "Ideas", "Ý tưởng giao dịch": "Trading ideas", "＋ Đăng ý tưởng": "＋ Publish idea", "Đăng ý tưởng giao dịch": "Publish a trading idea",
    "💡  Đăng ý tưởng": "💡  Publish idea", "💡 Đã đăng ý tưởng": "💡 Idea published", "Chưa có ý tưởng nào": "No ideas yet",
    "Hãy chia sẻ nhận định của bạn kèm ảnh chart": "Share your analysis with a chart snapshot", "Kèm ảnh chart hiện tại (gồm hình vẽ": "Attach current chart image (with drawings",
    "Ý tưởng hiển thị cho mọi thành viên đã đăng nhập. Không phải lời khuyên đầu tư": "Ideas are visible to all signed-in members. Not investment advice",
    "Xoá ý tưởng này?": "Delete this idea?", "Tối đa 20 ý tưởng mỗi ngày": "At most 20 ideas per day", "Cần nhập tiêu đề": "Title is required",
    "Tiêu đề": "Title", "Nội dung": "Content", "Đăng": "Publish", "Xu hướng": "Direction", "▼ Bán (Short": "▼ Sell (Short", "● Trung lập": "● Neutral",
    "Chưa có tin nhắn. Hãy chào mọi người 👋": "No messages yet. Say hi to everyone 👋", "Gửi chậm lại một chút": "Slow down a little", "Gửi": "Send",
    "Thông báo": "Notifications", "Chưa có thông báo nào": "No notifications yet", "Cảnh báo kích hoạt sẽ hiện ở đây": "Triggered alerts will appear here",
    "Thông báo của trình duyệt": "Browser notifications", "Trợ giúp": "Help", "Thanh trên": "Top bar", "Thanh bên trái": "Left toolbar", "Thanh bên phải": "Right sidebar",
    "chọn sàn, mã, khung thời gian, kiểu nến, Chỉ báo, Replay, Cảnh báo, Strategy Tester, Pine Editor": "broker, symbol, timeframe, chart type, Indicators, Replay, Alerts, Strategy Tester, Pine Editor",
    "công cụ vẽ (trend line, Fibonacci, hình học, chữ, Long/Short…). Giữ chuột vào nút để mở nhóm công cụ": "drawing tools (trend line, Fibonacci, shapes, text, Long/Short…). Hold a button to open its tool group",
    "Watchlist & chi tiết mã, Cảnh báo, Cây đối tượng & cửa sổ dữ liệu, Hotlists, Phiên giao dịch, Ý tưởng, Chat, Thông báo": "Watchlist & details, Alerts, Object tree & data window, Hotlists, Sessions, Ideas, Chat, Notifications",
    "bấm Replay → click lên nến muốn bắt đầu → ▶ để phát, Shift+→ tiến 1 bước": "click Replay → click the starting bar → ▶ to play, Shift+→ to step",
    "viết chỉ báo/strategy theo cú pháp Pine Script v5/v6, Ctrl+Enter để thêm vào chart": "write indicators/strategies in Pine Script v5/v6 syntax, Ctrl+Enter to add to chart",
    "Kéo để đổi độ rộng": "Drag to resize width", "Kéo để đổi chiều cao": "Drag to resize height",

    // ---- tin tuc
    "Tin tức – Lịch kinh tế": "News – Economic calendar", "Tin tiếp theo": "Next event", "⚠ Tin mạnh": "⚠ High impact", "Chỉ tin ảnh hưởng mã đang xem": "Only events for current symbol",
    "Không có tin nào theo bộ lọc này": "No events match this filter", "Hôm qua": "Yesterday", "Hôm nay": "Today", "Ngày mai": "Tomorrow", "Cả tuần": "This week",
    "Thực tế": "Actual", "Dự báo": "Forecast", "Trước": "Previous", "Thời điểm": "Time", "Bây giờ": "Now", "vừa xong": "just now",
    "phút trước": "min ago", "giờ trước": "h ago", "ngày trước": "days ago",
    "Nguồn: MetaQuotes Economic Calendar (qua MT5), tự cập nhật mỗi 30 giây. Giờ theo máy của bạn. Màu số Thực tế: xanh = tốt, đỏ = xấu cho đồng tiền": "Source: MetaQuotes Economic Calendar (via MT5), updated every 30 seconds. Times are in your local time. Actual colors: green = good, red = bad for the currency",
    "Thời gian theo UTC, giống trục thời gian của chart": "Times are UTC, same as the chart time axis",

    // ---- canh bao
    "Cảnh báo": "Alerts", "Tạo cảnh báo": "Create alert", "＋ Tạo cảnh báo": "＋ Create alert", "⏰  Tạo cảnh báo": "⏰  Create alert", "Sửa cảnh báo": "Edit alert",
    "Cảnh báo nhanh": "Quick alert", "Cảnh báo theo": "Alert on", "Chưa có cảnh báo nào": "No alerts yet", "Bấm ＋ hoặc nút ⏰ trên thanh trên để tạo": "Click ＋ or the ⏰ button in the top bar to create one",
    "Chưa có lần kích hoạt nào": "No triggers yet", "Xoá cảnh báo này?": "Delete this alert?", "Tối đa 50 cảnh báo": "At most 50 alerts", "☰  Quản lý cảnh báo": "☰  Manage alerts",
    "Điều kiện": "Condition", "Cắt": "Crossing", "Cắt lên": "Crossing up", "Cắt xuống": "Crossing down", "Lớn hơn": "Greater than", "Nhỏ hơn": "Less than",
    "Vào vùng": "Entering channel", "Ra khỏi vùng": "Exiting channel", "Giá trị": "Value", "Giá": "Price", "Giá cắt": "Price crossing",
    "Chỉ một lần": "Only once", "Mỗi lần (tối đa 1 lần/phút": "Every time (max once per minute", "Mỗi nến một lần": "Once per bar",
    "Popup + âm thanh trên web": "Popup + sound on the web", "Gửi email (cả khi đã tắt web": "Send email (even when the website is closed",
    "Hết hạn": "Expires", "Tạm dừng": "Paused", "Đang chạy": "Active", "Đã kích hoạt": "Triggered", "đã báo": "triggered", "Nhật ký": "Log",
    "Chưa hiểu câu này. Thử: \"giá vượt 2700\", \"RSI dưới 30\", \"giá cắt EMA 200\"": "Couldn't understand. Try: \"price above 2700\", \"RSI below 30\", \"price crosses EMA 200\"",
    "EMA 20 cắt EMA 50": "EMA 20 crosses EMA 50", "Giá cắt SMA 50": "Price crosses SMA 50", "RSI cắt 30": "RSI crosses 30", "RSI cắt 70": "RSI crosses 70",

    // ---- chi bao / pine
    "ƒx  Chỉ báo": "ƒx  Indicators", "Chỉ báo": "Indicators", "chỉ báo": "indicators", "Script của tôi": "My scripts", "Thêm vào chart": "Add to chart",
    "Đường trung bình": "Moving averages", "Dao động": "Oscillators", "Dải giá / kênh": "Bands / channels", "Khối lượng": "Volume", "Pivot & cấu trúc": "Pivots & structure", "Khác": "Other",
    "Pine Editor – tự viết chỉ báo": "Pine Editor – write your own indicator", "{ } Mở Pine Editor – tự viết chỉ báo": "{ } Open Pine Editor – write your own indicator",
    "Ẩn chỉ báo": "Hide indicator", "Thông số": "Inputs", "Kiểu": "Style", "Hiển thị": "Visibility", "Mặc định": "Defaults", "Áp dụng": "Apply",
    "Chu kỳ": "Length", "Chu kỳ ATR": "ATR length", "ATR chu kỳ": "ATR length", "Chu kỳ DI": "DI length", "Chu kỳ RSI": "RSI length", "Chu kỳ Stoch": "Stoch length",
    "Chu kỳ dừng": "Stop length", "Chu kỳ trên": "Upper length", "Chu kỳ dưới": "Lower length", "Nguồn": "Source", "Độ lệch": "Offset", "Độ lệch (%": "Deviation (%",
    "Độ lệch chuẩn": "StdDev", "Hệ số": "Factor", "Hệ số ATR": "ATR multiplier", "Hệ số chia": "Divisor", "Bước tăng": "Increment", "Tối đa": "Maximum",
    "Làm mượt": "Smoothing", "Làm mượt %K": "%K smoothing", "Làm mượt ADX": "ADX smoothing", "Loại MA": "MA type", "Dịch chuyển": "Offset",
    "Hàm (Jaw": "Jaw (Jaw", "Răng (Teeth": "Teeth (Teeth", "Môi (Lips": "Lips (Lips", "Dịch Jaw": "Jaw offset", "Dịch Teeth": "Teeth offset", "Dịch Lips": "Lips offset",
    "Fractal trên": "Up fractal", "Fractal dưới": "Down fractal", "Số nến trái": "Left bars", "Số nến phải": "Right bars", "Số nến": "Bars",
    "ROC dài": "Long ROC", "ROC ngắn": "Short ROC", "Chậm": "Slow", "Nhanh": "Fast", "VWAP (theo ngày": "VWAP (daily", "Chuỗi tăng/giảm": "Up/down streak",
    "Giữa": "Basis", "Trên": "Upper", "Dưới": "Lower", "Mua": "Buy", "Bán": "Sell", "EMA nhanh": "Fast EMA", "EMA chậm": "Slow EMA", "Xu hướng giảm": "Downtrend", "Xu hướng tăng": "Uptrend",
    "Vượt trên": "Break above", "Thủng dưới": "Break below", "Chốt lời (x ATR": "Take profit (x ATR", "Cắt lỗ (x ATR": "Stop loss (x ATR", "Mua khi RSI cắt lên": "Buy when RSI crosses up",
    "Chỉ báo của tôi": "My indicator", "chỉ báo trên chart?": "indicators on chart?", "\"? Chỉ báo này cũng bị gỡ khỏi chart": "\"? This indicator will also be removed from the chart",
    "\" đã có trên chart (đã cập nhật": "\" is already on the chart (updated", "\" vào chart": "\" to chart",
    "Mẫu ▾": "Templates ▾", "Bắt đầu từ mẫu": "Start from template", "Tạo mới từ mẫu": "New from template", "Trống (bắt đầu từ đầu": "Blank (start from scratch",
    "Script mới (chưa lưu": "New script (unsaved", "Lưu (Ctrl+S": "Save (Ctrl+S", "Lưu và thêm vào chart (Ctrl+Enter": "Save and add to chart (Ctrl+Enter",
    "Xoá script": "Delete script", "Xoá script \"": "Delete script \"", "Tối đa 50 script. Hãy xoá bớt": "At most 50 scripts. Please delete some",
    "Script lỗi": "Script error", "Lỗi khi chạy": "Runtime error", "Script chưa có plot() nào để vẽ": "Script has no plot() to draw",
    "Script chạy quá lâu (> 8 giây) – hãy giảm vòng lặp/khối tính toán": "Script ran too long (> 8 s) – reduce loops/calculations",
    "Bollinger + nến vượt dải": "Bollinger + band breakouts", "EMA cắt nhau + tín hiệu": "EMA cross + signals", "RSI có vùng quá mua/bán": "RSI with overbought/oversold zones",
    "Supertrend + tín hiệu đảo chiều": "Supertrend + reversal signals", "Strategy: EMA cắt nhau + TP/SL": "Strategy: EMA cross + TP/SL",
    "Strategy: RSI bắt đáy + dời SL hòa vốn": "Strategy: RSI dip buy + move SL to break-even", "MACD histogram màu": "MACD colored histogram",
    "Biến \"": "Variable \"", "\" chưa được khai báo (dùng = trước khi dùng": "\" is not declared (use = before using it", "Không biết biến \"": "Unknown variable \"",
    "Chưa hỗ trợ \"": "Not supported: \"", "Chưa hỗ trợ hàm \"": "Function not supported: \"", "\" chưa hỗ trợ": "\" is not supported", "\" chưa hỗ trợ, đã bỏ qua": "\" is not supported, skipped",
    "Chưa hỗ trợ \"switch\". Hãy dùng if / else if": "\"switch\" is not supported. Use if / else if", "Chưa hỗ trợ \"for ... in\"": "\"for ... in\" is not supported",
    "Chưa hỗ trợ array/matrix/map": "array/matrix/map are not supported", "Chưa hỗ trợ \"strategy": "Not supported: \"strategy",
    "\" chỉ dùng trong script strategy": "\" can only be used in a strategy script", "\" chỉ được dùng ở đầu dòng, ngoài mọi khối if/for/hàm (giống Pine": "\" can only be used at line start, outside any if/for/function block (as in Pine",
    "\" dạng biểu thức (x = if ...). Hãy khai báo biến trước rồi gán trong if": "\" as an expression (x = if ...). Declare the variable first and assign inside the if",
    "\" nằm ngoài vòng lặp": "\" is outside a loop", "\" sau câu lệnh": "\" after statement", "Thiếu \"": "Missing \"", "Thừa \"": "Unexpected \"", "Không hiểu \"": "Can't parse \"",
    "Ký tự không hợp lệ: \"": "Invalid character: \"", "Chuỗi chưa đóng dấu nháy": "Unterminated string", "Biểu thức không hợp lệ": "Invalid expression",
    "Thiếu biểu thức ở cuối dòng": "Missing expression at end of line", "Thiếu \"to\" trong vòng for": "Missing \"to\" in for loop", "Thiếu biến đếm trong for": "Missing counter variable in for",
    "Sau điều kiện if phải xuống dòng": "A new line is required after the if condition", "Sau else phải xuống dòng": "A new line is required after else",
    "Sau for phải xuống dòng": "A new line is required after for", "Sau while phải xuống dòng": "A new line is required after while",
    "Khối lệnh trống – các dòng bên trong phải thụt lề vào": "Empty block – inner lines must be indented", "Tham số hàm không hợp lệ": "Invalid function argument",
    "Gọi hàm lồng quá sâu": "Function calls nested too deeply", "Vòng for chạy quá nhiều lần": "for loop ran too many iterations", "Vòng while chạy quá nhiều lần": "while loop ran too many iterations",
    "Chỉ số lịch sử [n] không được âm": "History index [n] can't be negative", "Vế phải không trả về nhiều giá trị": "Right-hand side doesn't return multiple values",
    "Strategy chưa có lệnh strategy.entry(...) nào": "Strategy has no strategy.entry(...) calls",

    // ---- strategy tester
    "Strategy Tester – kết quả backtest": "Strategy Tester – backtest results", "Chọn strategy": "Choose strategy", "Tổng quan": "Overview", "Danh sách lệnh": "List of trades",
    "Lợi nhuận ròng": "Net profit", "Tổng số lệnh": "Total trades", "Tỷ lệ thắng": "Win rate", "Sụt giảm tối đa": "Max drawdown", "Lãi/lỗ TB mỗi lệnh": "Avg trade P&L",
    "Lệnh lãi lớn nhất": "Largest win", "Lệnh lỗ lớn nhất": "Largest loss", "Vốn ban đầu": "Initial capital", "Lệnh đang mở": "Open trade", "Lãi/Lỗ": "P&L",
    "Lệnh": "Trade", "Loại": "Type", "Vào": "Entry", "Ra": "Exit", "Dài": "Long", "Ngắn": "Short", "lệnh, lãi": "trades, profit", "thắng /": "won /",
    "Chưa có strategy nào trên chart. Thêm từ Pine Editor hoặc Chỉ báo → Script của tôi": "No strategy on the chart. Add one from Pine Editor or Indicators → My scripts",
    "Chưa có lệnh nào trong dữ liệu đang tải": "No trades in the loaded data", "Dữ liệu đang tải": "Loaded data",
    "Đường vốn theo từng nến (gồm cả lãi/lỗ của lệnh đang mở). Kết quả mô phỏng trên dữ liệu đang tải, không bao gồm trượt giá": "Equity per bar (including open-trade P&L). Simulated on loaded data, slippage not included",

    // ---- replay
    "Chọn nến (click lên chart": "Select bar (click on chart", "Chọn ngày": "Select date", "Chọn ngày bắt đầu replay": "Select replay start date",
    "Nến ngẫu nhiên": "Random bar", "Ngày sớm nhất có dữ liệu": "First available date", "Di chuột và click lên chart để chọn nến bắt đầu replay": "Move the mouse and click the chart to select the replay start bar",
    "Tốc độ phát": "Playback speed", "Khung cập nhật": "Update interval", "Replay đã tới thời gian thực": "Replay reached real time", "Bắt đầu": "Start",
    "để phát từng phần nến": "to play intra-bar", "cần dữ liệu tick": "needs tick data", "trước mốc đó nến sẽ hiện nguyên cây": "before that point bars are shown whole",

    // ---- khung thoi gian / kieu nen
    "Khung thời gian": "Timeframe", "＋ Thêm khung tuỳ chỉnh": "＋ Add custom interval", "Kiểu biểu đồ": "Chart type", "sắp có": "coming soon",
    "giây": "seconds", "phút": "minutes", "giờ": "hours", "ngày": "days", "tuần": "weeks", "tháng": "months", "Năm": "Year",
    "1 giây": "1 second", "5 giây": "5 seconds", "10 giây": "10 seconds", "15 giây": "15 seconds", "30 giây": "30 seconds", "45 giây": "45 seconds",
    "Hiện Volume": "Show Volume", "Tự co giãn trục giá": "Auto-scale price axis", "Phần trăm": "Percent",

    // ---- ve
    "Huỷ": "Cancel", "Đóng": "Close", "Đóng (Esc": "Close (Esc", "Lưu": "Save", "Xoá": "Delete", "Sửa": "Edit", "Thêm": "Add", "Tạo": "Create", "Có": "Yes", "Không": "No",
    "Mở": "Open", "Cập nhật": "Updated", "Đã tạo": "Created", "Đã thêm": "Added", "Đã thêm \"": "Added \"", "Đã xoá \"": "Deleted \"", "Đã lưu \"": "Saved \"", "Đã bỏ": "Removed",
    "Đã điều chỉnh": "Adjusted", "Tên": "Name", "Tên / nội dung": "Name / content", "Tên đã tồn tại": "Name already exists", "Email không hợp lệ": "Invalid email",
    "Tên đăng nhập": "Username", "Mật khẩu": "Password", "Đăng nhập": "Sign in", "Đăng ký": "Sign up", "Tài khoản": "Account", "Quyền": "Role", "Trạng thái": "Status",
    "Thành viên": "Member", "Quản trị": "Admin", "Khoá": "Lock", "Mở khoá": "Unlock", "Kích hoạt": "Activate", "Kích hoạt tài khoản": "Activate account", "Quảng cáo": "Promotions",
    "Ghi chú": "Note", "Chữ": "Text", "Nền": "Background", "Viền": "Border", "Toạ độ": "Coordinates", "Độ mờ": "Opacity", "Màu khác": "More colors", "Dòng": "Line",
    "Đường": "Line", "Liền": "Solid", "Liền ───": "Solid ───", "Gạch": "Dashed", "Chấm": "Dotted", "Mũi tên": "Arrow", "Điểm": "Point", "Mức giá": "Price level",
    "Đường ngang": "Horizontal line", "Tia ngang": "Horizontal ray", "Đường dọc": "Vertical line", "Đường chữ thập": "Cross line", "Chữ thập": "Cross",
    "Hình chữ nhật": "Rectangle", "Đo giá & thời gian": "Price & time measure", "Cục tẩy": "Eraser", "đường xu hướng": "trend line", "tia xu hướng": "trend ray",
    "Vùng giá (2 mức": "Price range (2 levels", "Hiện hình này trên các khung thời gian": "Show this drawing on timeframes", "Hiện nền": "Show background",
    "Công cụ này dùng bộ màu riêng (các mức Fibonacci / vùng lời-lỗ": "This tool uses its own colors (Fibonacci levels / profit-loss zones",
    "Ẩn hình vẽ": "Hide drawings", "Ẩn tất cả": "Hide all", "Bỏ tất cả": "Remove all", "Chọn tất cả": "Select all", "Tắt nam châm": "Magnet off",
    "Weak magnet (bám khi gần": "Weak magnet (snaps when close", "Strong magnet (luôn bám": "Strong magnet (always snaps",
    "hình vẽ": "drawings", "hình vẽ &": "drawings &", "hình vẽ của mã này? (Ctrl+Z để hoàn tác": "drawings on this symbol? (Ctrl+Z to undo",
    "Xoá tất cả hình vẽ của mã này? (Có thể hoàn tác bằng Ctrl+Z": "Delete all drawings on this symbol? (Undo with Ctrl+Z",
    "Xoá tất cả hình vẽ và chỉ báo?": "Delete all drawings and indicators?", "Hoàn tác (Ctrl+Z": "Undo (Ctrl+Z", "Hoàn tác (Ctrl+Z) – còn": "Undo (Ctrl+Z) –", "Làm lại (Ctrl+Y": "Redo (Ctrl+Y",
    "Không có gì để hoàn tác": "Nothing to undo", "Không có gì để làm lại": "Nothing to redo",
    "click lên chart (Esc để huỷ": "click on the chart (Esc to cancel", "click điểm": "click point", "Esc để huỷ": "Esc to cancel",
    "click từng điểm, click lại điểm cuối hoặc Enter để kết thúc (Esc để huỷ": "click each point, click the last point again or press Enter to finish (Esc to cancel",
    "giữ chuột và kéo để vẽ (Esc để huỷ": "hold and drag to draw (Esc to cancel",
    "⧉  Nhân bản": "⧉  Clone", "⤒  Đưa lên trên cùng": "⤒  Bring to front", "⤓  Đưa xuống dưới cùng": "⤓  Send to back", "👁  Ẩn": "👁  Hide", "👁  Ẩn hình này": "👁  Hide drawing",
    "🔒  Khoá": "🔒  Lock", "🔓  Mở khoá": "🔓  Unlock", "🗑  Xoá": "🗑  Delete", "⚙  Cài đặt": "⚙  Settings", "📷  Chụp ảnh chart": "📷  Take snapshot",
    "👤  Quản trị tài khoản": "👤  Account admin", "★  Lưu làm mặc định cho": "★  Save as default for", "★  Lưu kiểu này làm mặc định cho": "★  Save this style as default for",
    "↺  Khôi phục mặc định": "↺  Reset to default", "↺  Bỏ kiểu mặc định đã lưu": "↺  Remove saved default style", "Đã lưu kiểu mặc định cho": "Saved default style for",
    "Đã bỏ kiểu mặc định của": "Removed default style of", "Đảo chiều": "Flip", "Tự động": "Auto", "Vừa": "Medium", "Thấp": "Low", "Tạo thủ công ›": "Create manually ›",
    "Huỷ công cụ / bỏ chọn": "Cancel tool / deselect", "Xoá hình đang chọn": "Delete selected drawing", "Hoàn tác / làm lại": "Undo / redo",
    "Mở danh sách chỉ báo": "Open indicators list", "Lăn chuột": "Mouse wheel", "Kéo trục giá": "Drag price axis", "Co giãn giá": "Scale price",
    "Double-click trục giá": "Double-click price axis", "Tự co giãn lại": "Auto-scale again",
    "Tất cả sàn": "All brokers", "Tất cả loại": "All types", "tất cả thành viên": "all members", "Danh sách": "List", "Tìm mã": "Search symbol",
    "Thêm mã": "Add symbol", "Yêu thích": "Favorites", "Tin tức": "News", "Lịch kinh tế": "Economic calendar", "Ngôn ngữ": "Language",

    // ---- tu don (dung khi ghep cau)
    "bạn": "you", "bước": "step", "còn": "left", "hoặc": "or", "lần": "times", "lỗi": "errors", "mã": "symbols", "nến": "bars", "tín hiệu": "signals",
    "Tổng": "Total", "Lỗi": "Error", "＋ Mới": "＋ New", "Mới": "New", "Nhập chữ": "Enter text", "không có nội dung": "no content", "＋ Thêm": "＋ Add",
    "Chọn khung thời gian": "Select timeframe", "Style con trỏ": "Cursor style", "công cụ": "tools", "đang chọn": "selected", "Chọn icon": "Choose icon",
    "Magnet mode: bám O/H/L/C": "Magnet mode: snap to O/H/L/C", "bám": "snap", "Style nam châm": "Magnet style", "Tuỳ chọn ẩn": "Hide options",
    "Tuỳ chọn xoá": "Remove options", "Ẩn/hiện": "Show/hide", "Cài đặt": "Settings", "Ẩn danh sách": "Hide list", "Kéo để di chuyển": "Drag to move",
    "Hiện danh sách": "Show list", "Quản trị viên": "Administrator", "Ngôn ngữ": "Language", "Đăng ký miễn phí để tiếp tục": "Sign up free to continue", "Đăng ký miễn phí": "Sign up free",
    "Đã có tài khoản? Đăng nhập": "Already have an account? Sign in",
    "Bạn đã dùng thử 1 phút. Tạo tài khoản miễn phí để tiếp tục xem chart realtime, lưu hình vẽ, chỉ báo, cảnh báo giá và Watchlist":
      "Your 1-minute preview has ended. Create a free account to keep using real-time charts and save drawings, indicators, price alerts and your Watchlist", "Mẫu": "Templates", "Màu": "Color", "Màu chữ": "Text color", "Độ dày": "Width", "Kiểu đường": "Line style",
    "Thêm chữ": "Add text", "Thêm cảnh báo": "Add alert", "Khoá": "Lock", "Thêm nữa": "More"
  };

  var VN = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;
  var keys = Object.keys(D).filter(function (k) { return VN.test(k); }).sort(function (a, b) { return b.length - a.length; });
  var esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); };
  var SEG = new RegExp("(?<![\\p{L}\\p{N}])(?:" + keys.map(esc).join("|") + ")(?![\\p{L}\\p{N}])", "gu");
  var cache = new Map();

  function tr(s) {
    if (!s || s.length > 2000) return s;
    var hit = cache.get(s);
    if (hit !== undefined) return hit;
    var m = /^(\s*)([\s\S]*?)([\s.:…!?]*)$/.exec(s), core = m[2], out;
    if (D[core] !== undefined) out = m[1] + D[core] + m[3];
    else if (D[core + m[3].trim()] !== undefined) out = m[1] + D[core + m[3].trim()];
    else if (VN.test(s)) out = s.replace(SEG, function (w) { return D[w]; });
    else out = s;
    if (cache.size > 5000) cache.clear();
    cache.set(s, out);
    return out;
  }
  window.T = tr;

  var SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, CODE: 1, PRE: 1 };
  var ATTRS = ["title", "placeholder", "aria-label"];
  function skip(el) { return !el || SKIP[el.nodeName] || (el.closest && el.closest("[data-noi18n],[contenteditable=true]")); }
  function doText(n) { if (skip(n.parentNode)) return; var v = n.nodeValue, t = tr(v); if (t !== v) n.nodeValue = t; }
  function doAttrs(el) {
    if (skip(el)) return;
    for (var i = 0; i < ATTRS.length; i++) { var v = el.getAttribute(ATTRS[i]); if (v) { var t = tr(v); if (t !== v) el.setAttribute(ATTRS[i], t); } }
    if (el.nodeName === "INPUT" && (el.type === "button" || el.type === "submit") && el.value) { var t2 = tr(el.value); if (t2 !== el.value) el.value = t2; }
  }
  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    doAttrs(root);
    if (skip(root)) return;
    var w = document.createTreeWalker(root, 5), n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
  }
  new MutationObserver(function (list) {
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (r.type === "childList") { for (var j = 0; j < r.addedNodes.length; j++) walk(r.addedNodes[j]); }
      else if (r.type === "characterData") doText(r.target);
      else if (r.type === "attributes") doAttrs(r.target);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  if (document.documentElement) walk(document.documentElement);

  var A = window.alert, C = window.confirm, P = window.prompt;
  window.alert = function (s) { return A.call(window, tr(String(s))); };
  window.confirm = function (s) { return C.call(window, tr(String(s))); };
  window.prompt = function (s, d) { return P.call(window, tr(String(s)), d); };
})();
