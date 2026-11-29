/**
 * =========================================================================================
 * SERVICE TRỢ LÝ ẢO THƯ VIỆN AI (CHATBOT SERVICE)
 * =========================================================================================
 * Kết nối với endpoint `/api/chatbot` ở Backend (tích hợp Google Gemini AI + truy vấn dữ liệu
 * kho sách thực tế trong MongoDB) để hỗ trợ thủ thư và quản trị viên tra cứu nhanh thông tin
 * đầu sách, tồn kho và quy định nghiệp vụ mượn trả.
 * =========================================================================================
 */
import createApiClient from "./api.service";

class ChatbotService {
    constructor(baseUrl = "/api/chatbot") {
        this.api = createApiClient(baseUrl);
    }

    /**
     * Gửi câu hỏi của người dùng kèm lịch sử hội thoại lên Chatbot AI.
     * @param {string} message - Nội dung câu hỏi hiện tại
     * @param {Array} history - Mảng lịch sử các lượt hội thoại trước đó
     * @returns {Promise<Object>} Phản hồi từ AI kèm danh sách sách gợi ý (`suggestedBooks`)
     */
    async ask(message, history = []) {
        return (await this.api.post("/ask", { message, history })).data;
    }
}

export default new ChatbotService();
