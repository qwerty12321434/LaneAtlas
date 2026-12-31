# LaneAtlas · Lần chạy TopoNet trên 11005

Mở **start.cmd → Phân tích**. Chọn **Kết quả từ ảnh**, lần chạy `toponet`. Khung 13 là ví dụ khởi đầu. Dùng mục Lỗi để mở khung 40, nơi chỉ 43,2% điểm tham chiếu nằm trong phạm vi 1 m của dự đoán.

## Dữ liệu và cách chạy

- OpenLane-V2 Subset B val, chuỗi 11005, 40 khung, 240 ảnh. Mỗi lần suy luận dùng tensor 1 × 6 × 3 × 480 × 800 gồm ảnh đã thu nhỏ và thêm vùng đệm. Worker dùng pose và hiệu chuẩn có sẵn. Không cung cấp nhãn cho mô hình hoặc bước ghép.
- [TopoNet-R50 Subset B](https://github.com/OpenDriveLab/TopoNet/tree/04367644cae97e9b84ea25909c26a93b28c0ff14) và [checkpoint chính thức](https://huggingface.co/OpenDriveLab/toponet_r50_8x1_24e_olv2_subset_B/tree/main). SHA-256 `b5a03a60ef9ed3a3340477b9625b2fe0f3e753e6811885a92f76b9a806cffdd5`. Mã lần chạy `5d45be5`.
- Windows Python 3.11 và Ubuntu 24.04 WSL2 Python 3.8.20. Dùng uv thay cho Conda để cô lập hai môi trường. PyTorch 1.9.1+cu111, MMCV Full 1.5.2 và RTX 4050 Laptop. MMDetection3D nhập một số thư viện định dạng dataset khác, bao gồm nuscenes-devkit. Không đọc ảnh, nhãn hay LiDAR từ dataset khác.
- Bộ chuyển đổi gọi test pipeline của TopoNet trực tiếp trên manifest cảm biến. Khi chạy riêng khung 13 và chạy cả chuỗi, danh sách làn và cạnh ở khung đó giống hệt nhau. Không huấn luyện lại.
- Lệnh tái lập từ PowerShell trong LaneAtlas, sau khi chuẩn bị môi trường Windows theo README. Máy hiện tại đã có worker. Khi dựng máy mới, dùng `wsl -d Ubuntu-24.04 -e bash pipeline/setup-worker.sh`. Script tổng hợp lại các bước cài đặt, chưa thử cài sạch lần thứ hai.

```powershell
.\.venv\Scripts\python.exe pipeline/main.py --engine toponet --run toponet --scene 11005
.\.venv\Scripts\python.exe pipeline/fusion.py toponet 11005
.\.venv\Scripts\python.exe pipeline/evaluate.py toponet 11005
wsl -d Ubuntu-24.04 -e .workers/.venv/bin/python pipeline/devkit.py toponet 11005
cd web
node analysis-test.mjs toponet
```

## Kết quả cục bộ

Các chỉ số dưới đây chỉ mô tả **một chuỗi validation**. OpenLane-V2 devkit 1.1.0 nhận toàn bộ điểm tin cậy và ma trận quan hệ trước ngưỡng. Cách lấy 11 điểm trên đường GT gồm 201 điểm bám theo bộ chuyển đổi Subset B của TopoNet.

| Chỉ số devkit, thang 100 | Giá trị |
|---|---:|
| OpenLane-V2 Score | 36,44 |
| DET_l | 37,31 |
| DET_t | 25,37 |
| TOP_ll | 7,73 |
| TOP_lt | 30,58 |

SciPy cảnh báo chia cho 0 khi nội suy trong lần chạy devkit. Năm giá trị trên đều hữu hạn. Cần điều tra riêng trước khi công bố benchmark. Không báo cáo F-score 3D.

Chẩn đoán riêng ở ngưỡng làn 0,30, lấy mẫu XYZ khoảng 0,75 m và tính khoảng cách trên XY. Trung bình cộng các khung có giá trị.

| Phép đo | Giá trị |
|---|---:|
| Độ phủ GT trong 1 m | 78,91% |
| Điểm dự đoán xa GT hơn 1 m | 23,26% |
| RMSE từ dự đoán đến điểm GT gần nhất | 0,984 m |
| Chamfer hai chiều | 0,806 m |
| Đọc ảnh, tiền xử lý và suy luận, không tính khởi động worker, ghi tệp và ghép | 445 ms/khung |
| Đỉnh bộ nhớ tensor theo PyTorch, không phải tổng VRAM | 844 MiB |

## Bản đồ ghép

Từ 1.321 quan sát vượt ngưỡng, phép ghép tạo 395 đoạn và 30 cạnh. Lọc từ hai quan sát trở lên còn 227 đoạn và 29 cạnh hiển thị. Đây là các đoạn ứng viên có thể trùng nhau hoặc bị đứt ở nút giao. Chưa có GT toàn chuỗi độc lập. Mô hình Subset B sinh đường trên XY, giá trị Z cục bộ được đặt bằng 0. Bản đồ nền dùng camera và pose cung cấp sẵn. Phần SLAM 3D chưa được thực hiện.

Xem `runs/toponet/11005/local/` để lấy JSON từng khung và NPZ chứa ma trận quan hệ, phần tử giao thông. Đồ thị nằm trong `runs/toponet/11005/global.json`. Báo cáo và CSV ở `runs/toponet/evaluation/11005/`. Dữ liệu sinh ra nằm ngoài Git. Tên lần chạy mới giúp giữ nguyên kết quả thí nghiệm trước.

## Thử nghiệm ghép đa khung · 11005

Mở [demo-fusion.html](demo-fusion.html) trực tiếp hoặc **Phân tích → Bản đồ ghép → So sánh song song**. Dùng **Xem nút giao**, chọn một đoạn rồi chọn ID đi vào hoặc đi ra. Dùng **Nhãn GT** để kiểm tra những làn bị mất. Cả hai bản đều được tính ngoại tuyến trên 40 khung. Chế độ này không mô phỏng dữ liệu đến theo thời gian thực.

Mỗi lần quan sát dùng dự đoán có điểm từ 0,30 và pose được cấp. Bản mới loại đoạn ngắn dưới 3 m, tạo nhóm theo đoạn có điểm cao, so phần chồng và hướng ở hai đầu, giữ tối đa một phiếu hình học mỗi khung. Nhóm cần ít nhất ba khung và điểm trung bình từ 0,45. Lấy trung vị độ lệch theo pháp tuyến trên đường tham chiếu của nhóm rồi làm mượt. Cách này có thể bỏ mất đuôi làn và tách một làn dài thành nhiều phần.

Cạnh có hướng cần hai đoạn cùng xuất hiện. Dùng ma trận quan hệ gốc của TopoNet, xét số khung có điểm từ 0,20, đỉnh từ 0,50 và kiểm tra khoảng hở, lệch ngang, hướng. Kết nối chỉ dựa vào hình học hoặc thiếu hai phiếu được đánh dấu cần kiểm tra. Trên bản mới có 1 trong 73 cạnh cần kiểm tra theo quy tắc này. Các cạnh còn lại vẫn có thể sai.

| So cùng ngưỡng ≥ 3 khung | Bản ban đầu | Ghép đa khung |
|---|---:|---:|
| Đoạn dự đoán | 153 | 79 |
| Đoạn ghép được với GT | 42 | 37 |
| F1 đoạn | 40,58% | 55,64% |
| Cạnh dự đoán | 26 | 73 |
| Cạnh đúng chiều và đúng cặp | 6 | 29 |
| F1 cạnh | 15,38% | 46,40% |
| Độ phủ điểm tham chiếu trong 1 m | 89,55% | 81,12% |

Đây là phép đo chẩn đoán **sau ghép**, khác điểm devkit và độ phủ cục bộ theo khung. Chỉ bước kiểm tra đọc nhãn, lấy đoạn dài nhất quan sát được cho từng ID có chiều dài từ 0,75 m. Giữ 54 ID và 52 cạnh có cả hai đầu nằm trong tập này. Chọn cặp ghép một–một bằng thuật toán phân công trên độ tương đồng. Tối thiểu 50% số điểm theo mỗi chiều phải nằm trong 1 m và có tích vô hướng tiếp tuyến đơn vị lớn hơn 0,7. F1 cạnh bằng hai lần số cạnh đúng chia tổng số cạnh dự đoán và tham chiếu. Một cạnh nối tới đoạn không ghép được cũng bị tính sai.

Kết quả trên cùng chuỗi phát triển chưa cho thấy khả năng tổng quát. Cần kiểm tra 44 cạnh chưa khớp và các nhánh ngắn bị lọc. Ưu tiên bảo toàn phần làn chỉ xuất hiện ở rìa vùng quan sát trước khi mở rộng.

Tạo lại từ LaneAtlas sau khi có lần chạy TopoNet và bản ghép ban đầu. Tệp HTML chứa dữ liệu minh họa trích từ OpenLane-V2, được tạo tại máy và nằm ngoài Git.

```powershell
.\.venv\Scripts\python.exe pipeline/consensus.py
.\.venv\Scripts\python.exe pipeline/check_consensus.py
.\.venv\Scripts\python.exe -m pytest pipeline -q
cd web
node make-demo.mjs
pnpm build
node test-fusion.mjs
node analysis-test.mjs toponet
```

## V3 · Khôi phục làn và chỉnh nút giao

[Mở so sánh V2 ↔ V3](demo-fusion-v3.html) · [Mở bản cũ V1 ↔ V2](demo-fusion.html)

Cùng 40 khung TopoNet của chuỗi 11005. Bản ghép dùng dự đoán, pose và phiếu liên kết theo khung. GT chỉ dùng khi đánh giá và hiển thị. Các ngưỡng đã được điều chỉnh trên chính chuỗi này. Đây là phép đo phát triển, chưa đánh giá khả năng tổng quát hay thay thế kết quả devkit.

| Mốc | Đoạn dự đoán | Làn khớp / 54 | Độ phủ trong 1 m | Cạnh khớp / 52 | Cạnh không khớp |
| --- | ---: | ---: | ---: | ---: | ---: |
| V2 · 837c29a | 79 | 37 | 81,12% | 29 | 44 |
| Bổ sung quan sát · 5194982 | 101 | 41 | 91,44% | 30 | 51 |
| Gộp trùng và lọc liên kết · 894b2ec | 91 | 41 | 91,25% | 29 | 21 |
| V3 · 1e83a2c | 67 | 41 | 89,11% | 29 | 21 |

V3 xét thêm dự đoán từ ngưỡng 0,20 có hỗ trợ qua ít nhất 3 khung, gộp đường trùng cùng hướng và kiểm tra mức đồng thuận ở các nhánh. Sau đó 24 đoạn yếu được tách riêng trong trường `uncertain` của `refined.json`. Bước này cùng với chỉnh đầu mút làm giảm độ phủ so với mốc liền trước. Khoảng hở trung bình trên các cạnh được giữ của mỗi bản giảm từ 1,558 m ở V2 xuống 0,779 m ở V3. Hai tập cạnh khác nhau nên không thể quy toàn bộ mức giảm cho chỉnh đầu mút.

Trong bán kính 30 m quanh (892, 1635) theo tọa độ XY của chuỗi, Chamfer trung bình hai chiều giảm từ 0,584 m xuống 0,503 m và độ phủ tăng từ 95,44% lên 95,74%. Toàn chuỗi, F1 làn tăng từ 55,64% lên 67,77%, F1 kết nối tăng từ 46,40% lên 56,86%.

Mỗi ID GT dùng đoạn quan sát dài nhất đủ 0,75 m. Ghép một–một yêu cầu ít nhất một nửa số điểm theo mỗi chiều cách đường kia tối đa 1 m và tích vô hướng tiếp tuyến đơn vị lớn hơn 0,7. Độ phủ chỉ đo khoảng cách từ điểm GT đến dự đoán. Cạnh không khớp gồm cả trường hợp chưa ghép được làn ở một đầu.

Bấm **Khớp thêm** hoặc **Mất khớp** để đối chiếu đường tím sáng trên cả hai bản đồ. ID dự đoán chỉ có nghĩa trong từng bản. Có 5 ID GT mới khớp và 1 ID mất khớp. Điều này có thể do thay đổi phân đoạn. Có 2 kết nối GT mới khớp và 2 kết nối mất khớp. Bật **Cạnh lệch GT** để xem vòng đỏ ở giữa các đầu mút.

### Tạo lại V3 từ dự đoán cục bộ và consensus.json của V2

Các tệp trong runs và hai HTML chứa dữ liệu được tạo tại máy, nằm ngoài Git. Các lệnh sau giữ nguyên demo cũ.

```powershell
.\.venv\Scripts\python.exe pipeline/refine.py
.\.venv\Scripts\python.exe pipeline/check_refined.py
.\.venv\Scripts\python.exe -m pytest pipeline -q
cd web
node make-demo.mjs --refined
pnpm build
node test-fusion.mjs --refined
node analysis-test.mjs toponet
```
