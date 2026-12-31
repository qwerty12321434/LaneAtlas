# FE0 · LaneAtlas 156632c

Chrome, Playwright, OpenLane-V2 Subset B local. Cả năm lệnh đã chạy thành công trước khi chuyển giao diện.

| Lệnh | Mốc đối chiếu |
|---|---|
| node smoke.cjs | Xuất JSON cục bộ, toàn tuyến, CSV và báo cáo cho 11003 |
| node test-inspect.cjs | Hover làn 44d28d30, một làn vào và một làn ra, kiểm tra lớp |
| node test-route.cjs | Tuyến 320 khung, cuối 11147/39 |
| node test-points.cjs | 11005 khung 40, PLY 83.842 điểm |
| node test-dense.cjs | 1.339.796 điểm ở dense-map và dense-street, 1.291.073 ở dense-bus và dense-mix |

Dùng tag `baseline-3-views` để mở lại mã gốc. Tệp dữ liệu và mô hình ở ngoài Git.

## FE3 · Thử nghiệm Three.js

Chạy `node benchmark.mjs` trong web sau khi build. Chrome headless sử dụng Intel UHD Graphics, cửa sổ 1366 × 768, vùng vẽ 843 × 579, chuỗi 11005 khung 13, 1.339.796 điểm đầu vào, không phủ đường tích lũy. Một lượt kéo 40 bước. Khoảng cách giữa các callback requestAnimationFrame phản ánh nhịp trình duyệt, không đo trực tiếp thời gian GPU.

| Cách vẽ | Nhịp trung bình (Hz) | p95 (ms) | JS heap (MB) |
|---|---:|---:|---:|
| Canvas | 49,8 | 45,1 | 95,5 |
| WebGL | 51,2 | 53,7 | 87,4 |

Hai phép chiếu, cách lọc điểm và điều khiển khác nhau. WebGL vẫn có lỗ quanh xe và hình học biến dạng ở vùng xa. Mẫu thử nhỏ và chưa đo VRAM. Giữ Canvas mặc định, WebGL chỉ để xem một khung RGB.
