/**
 * @file backend/app/routes/chatbot.route.js
 * @description Bộ định tuyến API Trợ lý ảo tư vấn thư viện thông minh (AI Chatbot Route Layer).
 *
 * Vai trò trong kiến trúc phân lớp (MEVN Stack):
 * - Thuộc tầng Route (`app/routes/`), được mount tại đường dẫn gốc `/api/chatbot` trong `backend/app.js`.
 * - Chuyển tiếp câu hỏi của người dùng tới `ChatbotController` (`app/controllers/chatbot.controller.js`),
 *   nơi kết hợp dữ liệu kho sách thực tế trong MongoDB với mô hình ngôn ngữ lớn Google Gemini API.
 */

const express = require("express");
const controller = require("../controllers/chatbot.controller");
const { optionalAuth } = require("../middleware/auth.middleware");

const router = express.Router();

/**
 * POST /api/chatbot/ask
 * - Mục đích: Gửi câu hỏi tư vấn sách, quy định mượn trả hoặc tra cứu tình trạng phiếu mượn cho Trợ lý thư viện.
 * - Đầu vào (`req.body`): `{ message, history }`.
 * - Bảo mật/Phân quyền: Sử dụng `optionalAuth` — cho phép cả khách vãng lai (chưa đăng nhập) hỏi thông tin sách/quy định chung,
 *   đồng thời nếu người dùng đã đăng nhập (có Bearer JWT hợp lệ) thì gắn `req.user` để Chatbot cá nhân hóa câu trả lời theo hồ sơ độc giả.
 * - Kết quả trả về: HTTP 200 OK kèm câu trả lời và danh sách sách gợi ý từ thư viện.
 */
router.post("/ask", optionalAuth, controller.ask);

module.exports = router;
