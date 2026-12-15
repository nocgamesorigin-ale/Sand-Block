# Công cụ tạo màn – Xoá Cát

**Bản công khai (chia sẻ cho người khác):** https://nocgamesorigin-ale.github.io/Sand-Block/tools/tao-man.html
Người dùng thả ảnh, tạo màn, chơi thử, kiểm độ khó, rồi bấm **Tải gói màn** và gửi file `.json` cho người quản lý.
Người quản lý mở bản trên máy (dưới đây), bấm **Mở gói màn…** rồi **Lưu vào levels/**.

## Bản trên máy (có lưu vào game)

Chạy trên máy (không cần mạng):

```bash
cd "/Volumes/SSD_Luu_Tru/Game We/Sand Block/xoa-cat"
python3 tools/server.py
```

Mở http://127.0.0.1:8779/tools/tao-man.html

1. Chọn ảnh tranh chính (vuông). Tuỳ chọn: ảnh tranh phụ cho phần tháp phía trên.
2. Chọn màn khuôn (màn gốc có độ khó muốn giữ). Mọi tham số độ khó lấy từ khuôn:
   số khối từng băng, hình khối, khay, chướng ngại, cờ khó.
3. Xem trước tranh cát, các băng/khối và các mục kiểm tra.
4. "Kiểm độ khó": bot chơi màn khuôn và màn mới cùng các seed, so số lần bí, độ đầy khay, thời gian.
5. "Lưu vào levels/": ghi `levels/20xxx.json` và thêm dòng vào `levels/levelData.json`
   (bản sao cũ: `levelData.json.bak`). Màn mới mở trong game qua Cài đặt → Tới màn.

Tranh phụ bỏ trống: phần tháp phía trên và khối của nó giữ nguyên như màn khuôn.
