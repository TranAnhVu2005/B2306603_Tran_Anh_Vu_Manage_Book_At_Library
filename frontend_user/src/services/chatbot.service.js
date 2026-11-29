/**
 * =========================================================================================
 * SERVICE TRỢ LÝ AI THƯ VIỆN (CHATBOT SERVICE)
 * =========================================================================================
 * Giao tiếp với endpoint `POST /api/chatbot/ask` ở Backend.
 * Backend kết hợp mô hình ngôn ngữ Gemini API cùng dữ liệu thực tế trong kho sách MongoDB
 * (RAG / Context Injection) để giải đáp quy định mượn trả (tối đa 3 cuốn, hạn 14 ngày) và
 * gợi ý các đầu sách phù hợp kèm danh sách `books` có thể bấm vào để xem chi tiết.
 * =========================================================================================
 */
import createApiClient from "./api.service";

class ChatbotService {
    /**
     * Khởi tạo Axios client cho phân hệ Chatbot AI (`/api/chatbot`).
     * @param {string} baseUrl - Đường dẫn gốc của API chatbot
     */
    constructor(baseUrl = "/api/chatbot") {
        this.api = createApiClient(baseUrl);
    }

    /**
     * Gửi câu hỏi của độc giả cùng lịch sử hội thoại gần nhất lên Trợ lý AI.
     * @param {string} message - Nội dung câu hỏi của người dùng
     * @param {Array<{role: string, text: string}>} history - Lịch sử các lượt chat trước đó để giữ ngữ cảnh
     * @returns {Promise<Object>} Phản hồi gồm `{ message, data: { reply, books, suggestions, mode } }`
     */
    async ask(message, history = []) {
        return (await this.api.post("/ask", { message, history })).data;
    }
}

export default new ChatbotService();
