import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export async function generateFacebookPost(property: any, contactName?: string, contactPhone?: string) {
  const prompt = `
    Bạn là một chuyên gia môi giới bất động sản tại Việt Nam. 
    Hãy viết một bài đăng Facebook hấp dẫn để quảng cáo bất động sản sau:
    - Mã Số (SKU): ${property.sku}
    - Địa chỉ: ${property.address}
    - Phường: ${property.ward}
    - Hiện trạng: ${property.status}
    - Giá bán: ${property.price}
    - Pháp lý: ${property.certificate}
    - Mô tả: ${property.description}
    - Cấu trúc: ${property.bedrooms} PN, ${property.toilets} Toilet.
    ${contactName ? `- Người liên hệ: ${contactName}` : ""}
    ${contactPhone ? `- Số điện thoại: ${contactPhone}` : ""}
    
    Yêu cầu:
    - Ngôn ngữ: Tiếng Việt.
    - Phong cách: NGẮN GỌN, XÚC TÍCH, NHƯNG ĐẦY ĐỦ CHI TIẾT (Bullet points).
    - Có sử dụng emoji phù hợp.
    - Có lời kêu gọi hành động (CTA)${contactPhone ? ` liên hệ ngay số ${contactPhone}` : ""}.
    - Không được có các đoạn text giả (placeholder).
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        temperature: 0.8,
      }
    });

    return response.text || "Không thể tạo nội dung bài viết.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Lỗi khi tạo nội dung bài viết.";
  }
}
