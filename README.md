# LaneAtlas · OpenLane-V2

LaneAtlas khảo sát cách dùng ảnh đa camera, hiệu chuẩn và pose từ OpenLane-V2 để ghép hình học làn và kiểm tra các kết nối có hướng. Xem [kiến trúc](ARCHITECTURE.md) và [kết quả thực nghiệm trên 40 frame của scene 11005](RESULTS-11005.md).

![Demo đối chiếu kết quả ghép V2 và V3 trên scene 11005](docs/fusion-v3.png)

## Chạy từ bản clone

Cần Node.js 24, pnpm 11 và Chrome hoặc Edge. Chuẩn bị [OpenLane-V2 Subset B](https://github.com/OpenDriveLab/OpenLane-V2) theo cấu trúc sau, gồm ít nhất `info/` và các ảnh khớp với đường dẫn trong nhãn cho scene muốn xem:

```text
workspace/
  LaneAtlas/
  OpenLane-V2/
    subset_B/
      val/
        11005/
          info/
          image/
```

Từ thư mục LaneAtlas, tạo dữ liệu xem trên trình duyệt rồi khởi động React:

```powershell
node build.cjs
cd web
pnpm install --frozen-lockfile
node start.mjs
```

Mở địa chỉ localhost mà chương trình in ra. Trên Windows, sau bước `node build.cjs`, có thể dùng `start.cmd` để cài phụ thuộc và mở ứng dụng. Giữ tiến trình máy chủ khi xem, dùng Ctrl+C để dừng.

## Chạy thử nghiệm TopoNet và demo V2/V3

Repo chứa mã nguồn và báo cáo. Ảnh và nhãn gốc, checkpoint, dữ liệu sinh trong `data/` và `runs/`, cùng các HTML demo có dữ liệu nhúng, được chuẩn bị ở máy chạy. Cấu hình WSL2/CUDA và các lệnh tái lập TopoNet, ghép nhiều frame và tạo demo nằm trong [báo cáo 11005](RESULTS-11005.md). Sau khi tạo, mở `demo-fusion-v3.html` hoặc chọn **Phân tích → Bản đồ ghép → So sánh V2 ↔ V3**.

Trong demo, dùng **Khớp thêm**, **Mất khớp** và **Cạnh lệch GT** để so sánh hình học và kết nối. Các con số trong báo cáo mô tả một scene validation đã dùng để tinh chỉnh. Các mã commit được dẫn trong tài liệu kỹ thuật thuộc lịch sử phát triển cục bộ.

## Sử dụng giao diện

1. Chuỗi mặc định là 11005, khung 13. Chọn Toàn tuyến, 2D hoặc 3D và đổi giữa Base Map, HD Map và Chồng lớp. Di chuột lên một làn để xem kết nối. Nút cạnh Hướng dẫn thu gọn panel camera.
2. Mở **Phân tích → Đối chiếu**. Màu vàng đứt đoạn hiển thị tim làn GT. Màu xanh hiển thị nguồn được chọn. Chọn **Kết quả từ ảnh** và nhập tên lần chạy. Hai checkbox áp dụng đồng thời cho bản đồ và ảnh. Dùng menu trên ảnh để đổi camera.
3. Bản đồ chính và mục 03 Đánh giá vẫn chạy đối chứng từ nhãn lịch sử. Mở **Phân tích → Đánh giá** để chọn báo cáo TopoNet. Mục **Lỗi** dẫn về khung cần kiểm tra.
4. Ở Base Map, chọn RGB dày · AI, chờ số điểm xuất hiện rồi bấm biểu tượng khối lập phương bên phải. WebGL hiển thị riêng các điểm RGB của khung đang xem. Xem [phép đo](BASELINE.md).

## Phát triển và kiểm thử

Các lệnh sau chạy từ thư mục LaneAtlas. Dùng Node.js 24, pnpm 11, Chrome và Python 3.11. Dữ liệu dẫn xuất, mô hình, môi trường cục bộ và bản build nằm ngoài Git.

```powershell
cd web
pnpm install --frozen-lockfile
pnpm build
node regression.mjs
node benchmark.mjs
cd ..
uv venv --python 3.11 .venv
uv pip install -r pipeline/requirements.txt
.\.venv\Scripts\python.exe -m pytest pipeline -q
.\.venv\Scripts\python.exe pipeline/main.py --scene 11005 --engine opencv --run opencv
cd web
node analysis-test.mjs opencv
cd ..
```

Lần chạy `opencv` chỉ tạo đoạn vạch ứng viên bằng ảnh trước và giả định đường phẳng. Họa tiết gạch, vỉa hè và bóng cây dễ tạo đoạn sai. Không dùng kết quả này để đánh giá tim làn. Dữ liệu gốc của demo trong `data/*.js` có nhãn. Mô hình chỉ đọc manifest ở `runs/sensors/` và ảnh. Lệnh có `--prepared` dùng lại manifest đã tạo. Chỉ số `--frame` bắt đầu từ 1.

## RGB dày từ 6 camera

Mở [demo-3d.html](demo-3d.html) để vào chuỗi 11003 khung 39, hoặc chọn Base Map → RGB dày · AI → Góc phố. Kéo ngang để nhìn quanh, cuộn để thu phóng. Chọn một trong 6 ảnh để đổi hướng. Cỡ 1 px giúp thấy từng điểm. Với cỡ từ 2 px, bộ dựng hình tăng kích thước điểm theo khoảng cách hoặc mức zoom để giảm khe hở. Tắt Góc phố để xoay quanh xe hoặc chọn Chồng lớp để xem tim làn. Mở RGB cũ · Đa khung để so với tam giác hóa.

![Khung 39](dense-bus.png)

* [dense.py](dense.py) chạy [Depth Anything V2 Small](https://huggingface.co/onnx-community/depth-anything-v2-small) trên từng ảnh, không dùng nhãn làn. Ảnh RGB lưu ở 640 × 360 mỗi camera. Độ sâu nghịch đảo tương đối được chuẩn hóa và lưu PNG 8 bit. Chuỗi 11005, 11003, 11130, 11031, 11023, 11020 dùng đầu vào mô hình 518 × 294, các chuỗi còn lại 336 × 196.
* [dense.js](dense.js) nội suy trường độ sâu, ước lượng tỷ lệ từ các tia có khả năng giao mặt đường ở phần dưới ảnh và dùng K cùng ngoại chuẩn, pose để dựng điểm XYZ có màu. Điểm gần mặt đất được kéo về Z = 0 theo tia nhìn. Đây là giả định mặt phẳng cục bộ. Sai tỷ lệ giữa các camera, dốc, vùng khuất và vật cao có thể gây biến dạng. Không dùng chế độ này để đo khoảng cách an toàn hay làm ground truth.
* [ground.py](ground.py) gom màu quan sát phù hợp với mặt đường trên lưới XY 8 cm và giữ lần đầu theo thời gian. Nền đường tích lũy cung cấp ngữ cảnh, có thể tắt. Màu trên ô không đảm bảo đó là đường có thể đi. Đối tượng ở khung hiện tại được dựng riêng để tránh chồng bóng xe. Toàn tuyến cho thấy nền tích lũy và đám mây đặc ở vị trí hiện tại. Bản đồ 2D và góc nghiêng giới hạn điểm AI trong bán kính khoảng 29 m, cao tối đa 10 m để dễ quan sát.
* [PLY mẫu](11003-frame39.ply) và nút RGB dày · PLY lưu các đỉnh XYZ RGB từ 6 ảnh tại khung hiện tại trước khi cắt vùng hiển thị. Tỷ lệ mét là xấp xỉ. Lớp nền đường tích lũy không nằm trong tệp. Số lượng điểm đã nội suy không thể dùng để kết luận độ chính xác cao hơn phương pháp tam giác hóa.
* Dữ liệu đã dựng chạy offline. Để tạo lại, dùng Python với numpy, opencv-python và onnxruntime-directml, trong thư mục LaneAtlas có depth-small.onnx (SHA256 afb6a5c28f3b6bf1618c6e43f02073ef9dfdc70e937502d51603e57b0a1df10c). Dùng python dense.py 11003 --width 518 rồi python ground.py 11003 cho một chuỗi. Cấu hình DirectML hiện chọn GPU thứ hai trên máy này. Dùng node test-dense.cjs với Playwright và Chrome để kiểm thử và xuất lại mẫu.

## Tam giác hóa từ camera

Mở **Base Map → Độ cao · Đa khung** ở chuỗi 11005. Tua đến khung 40, kéo ngang để xoay và kéo dọc để thay đổi góc nâng. Shift + kéo để dịch, cuộn để zoom, **Vừa khung** để xem toàn bộ điểm tích lũy. Chọn **RGB cũ · Đa khung** để dùng màu RGB từ camera hoặc **Chồng lớp** để xem vector HD Map. Toàn tuyến và 2D chiếu tập điểm xuống XY. Chỉ những điểm đã có đủ hai quan sát tại thời điểm đang xem mới xuất hiện.

![Điểm 3D theo độ cao](points.png)

**Xuất dữ liệu → Mây điểm camera · PLY** lưu các điểm tích lũy đến khung đã chọn, trong hệ toàn cục của chuỗi. Mỗi đỉnh có XYZ float32 tính bằng mét và RGB uint8. [Mẫu 11005](11005.ply) có 83.842 điểm, trong đó 64.178 điểm có Z trên 2 m. Tệp JSON tim làn là dữ liệu khác. Xem [thống kê theo chuỗi](point-summary.csv) để chọn đoạn quan sát. Nếu vùng chồng camera hẹp, thử 11003 hoặc 11005.

### Phương pháp và giới hạn

1. [reconstruct.py](reconstruct.py) dùng ảnh OpenLane-V2, K, ngoại chuẩn và pose. Không đọc tim làn để suy ra độ sâu. Ghép từng camera với chính nó sau khi xe di chuyển ít nhất 0,55 m. Tính DIS optical flow hai chiều trên ảnh 640 × 360, lọc theo sai số đi về, độ tương phản và màu xám.
2. Biến tia nhìn qua hai pixel tương ứng về cùng hệ toàn cục bằng pose và ngoại chuẩn. Điểm XYZ là trung điểm đoạn vuông góc chung giữa hai tia. Loại tia quá gần song song, điểm phía sau, ngoài phạm vi 2–50 m, ngoài Z từ −1,2 đến 22 m, sai số chiếu lại từ 1,1 pixel trở lên và độ sâu thiếu nhất quán cục bộ.
3. Nếu toàn chuỗi không có điểm thời gian, thử cặp camera kề nhau cách mỗi 8 khung. Xoay ảnh thứ hai về hướng camera thứ nhất và giữ khoảng cách tâm camera. Vùng nhìn chung nhỏ nên kết quả có thể rất thưa. Không điền điểm giả cho vùng thiếu dữ liệu.
4. Giữ điểm đầu tiên mỗi voxel cạnh 14 cm. Lưu trong points/ với bước tọa độ 1 cm so với pose đầu, kèm màu và khung quan sát sau. [points.js](points.js) dựng hình trực giao với bộ đệm độ sâu. Chỉ số lỗi chiếu toàn chuỗi là trung vị của sai số lớn hơn trong hai ảnh mỗi cặp trước làm tròn XYZ. Đây là kiểm tra nội bộ trên chính các cặp đã qua lọc. Chưa có kiểm chứng sai số XYZ độc lập.

Điểm ảnh ít họa tiết trên mặt đường thường không đủ tin cậy, nên mặt đường có thể trống. Xe cộ, vật thể chuyển động, chênh lệch thời gian camera, pose sai và họa tiết lặp có thể tạo điểm trôi. Đây là tái dựng hình học có pose cho trước, chưa có SLAM hay quét LiDAR.

### Tạo lại điểm

Dùng Python 3.12, NumPy và OpenCV có DISOpticalFlow. Bản đã dựng chạy trực tiếp với index.html, không cần Python để xem.

```powershell
python reconstruct.py 11005
python reconstruct.py --all
node check-points.cjs
```

Lệnh cuối kiểm tra kích thước, thứ tự khung và phạm vi Z, sau đó ghi CSV cùng PLY mẫu. Kiểm thử giao diện bằng node test-points.cjs khi có Playwright và Chrome.

## Kịch bản demo trong 3 phút

1. **Chuỗi 11005, khung 13, lịch sử 5.** Có 34 đoạn, 32 cạnh có hướng, tổng chiều dài XY làm tròn 607 m (cộng cả các nhánh, khác quãng đường xe chạy). Xanh ngọc là tim làn, xanh dương là đoạn được gắn cờ giao lộ hoặc connector. Mũi tên theo thứ tự điểm. Bấm một làn để xem nguồn và chọn nhánh kế tiếp. Bấm ảnh thu nhỏ để xem 6 hướng, tắt Chiếu làn để đối chiếu ảnh gốc.
2. **Toàn tuyến.** Bấm ▶. Điểm màu tích lũy từ mọi khung trước thời điểm hiện tại trong tọa độ toàn cục. Vùng vàng biểu thị cửa sổ cục bộ 100 × 50 m. Vệt hồng là hành trình xe đến hiện tại. Khung nhìn tự co theo phạm vi quan sát. Chỉ số và camera bên phải vẫn theo bản đồ cục bộ. Quay về 2D hoặc 3D để chọn làn, bật GT và thay đổi lịch sử.
3. **03 Đánh giá.** Chọn cột độ phủ hoặc một hàng lỗi. Bấm “Mở ca thiếu làn” để nhảy về 11086 / 29. Quan sát đường GT vàng ở hai đầu bản đồ. Đổi lịch sử từ 5 sang 10, xem lại kết nối và độ phủ. Bấm “Xuất dữ liệu” để lưu bản đồ và báo cáo.

![Giao diện](preview.png)
![Tích lũy](world.png)

## Phase 2 · Dữ liệu và quy trình

Dùng OpenLane-V2 subset_B/val, nguồn NuScenes. 150 chuỗi, 6.019 khung, 36.114 đường dẫn ảnh đã được kiểm tra tồn tại. Ưu tiên yêu cầu dùng OpenLane-V2. Đây là PoC tái dựng dựa trên annotation và pose cung cấp sẵn. Không có raw LiDAR trong phần dữ liệu này, không ước lượng odometry, loop closure hoặc SLAM. Không huấn luyện hoặc chạy mô hình nhận diện từ ảnh. HD Map dùng đường vector trong không gian. Phần Base Map 3D bên trên có dữ liệu XYZ riêng.

- **build.cjs** đọc từng info/*.json theo thời gian. Lấy mẫu tim làn cách 0,65 m dọc đoạn XY và làm tròn tọa độ đến mm. Đổi ma trận topology_lclc và topology_lcte sang danh sách cặp ID. Giữ pose, calibration và traffic_element. Hộp vàng trên camera trước là GT 2D, chưa có vị trí 3D của biển hoặc đèn. Chỉ đánh giá topology làn–làn.
- **pipeline.js** dùng X trước, Y trái, Z lên. Từ khung s về toàn cục dùng p_g = R_s p_s + t_s. Về xe hiện tại dùng p_t = R_tᵀ (p_g − t_t). Pose hiện tại có sẵn. Cắt theo điểm |x| ≤ 50, |y| ≤ 25. Với mỗi ID giữ đoạn liên tục dài nhất từ lịch sử, tối thiểu 0,5 m. Không nối dài các mảnh rời. Nối A → B khi A khác B và khoảng cách XY cuối A đến đầu B ≤ 1 m. Không đọc cạnh GT để sinh cạnh.
- **app.js** chiếu p_cam = R_extᵀ (p_t − t_ext) rồi lấy u = fx X/Z + cx, v = fy Y/Z + cy với Z > 0,5 m. Không xử lý che khuất. Mặt đường phẳng gần đúng, sai lệch pose và hiệu chuẩn có thể làm lệch overlay. Biên nét đứt giả định rộng 3,4 m cho mọi làn, không đưa vào đánh giá.
- **Toàn tuyến** giữ mẫu cuối cho mỗi cặp (ID, ô XY 0,5 m). Đây là tập điểm ngữ nghĩa lấy từ tim làn, không phải quét LiDAR. Dùng mọi khung trước, độc lập bộ chọn lịch sử cục bộ.

### Định dạng đầu ra

| Tệp | Nội dung và cách sử dụng |
|---|---|
| JSON bản đồ | time là chuỗi microsecond, pose xe → global, sensor chứa K và ngoại chuẩn camera → xe. lanes gồm id, c (cờ giao lộ/connector), p (dãy XYZ theo chiều đi, mét hệ xe), len (m XY), source (timestamp nguồn). edges là [ID đầu, ID đích]. |
| JSON điểm toàn tuyến | points gồm id, c, p XYZ toàn cục. track là dãy vị trí xe. Không có quy chiếu địa lý WGS84. |
| CSV chỉ số | Mỗi dòng là một khung. coverage và f1 trong [0,1]. Ô trống là không xác định. Mở timestamp dưới dạng text để tránh làm tròn. |
| JSON báo cáo | Trung bình chuỗi và từng khung, fp/fn là danh sách cặp ID thừa/thiếu, missing là ID GT chưa dựng. |

JSON giữ được ID và hệ tọa độ gốc, dễ kiểm tra trên web. Lanelet2 cần biên trái/phải đáng tin cậy và quy tắc đường. OpenDRIVE cần đường tham chiếu, mặt cắt và mô hình nút giao. Chưa xuất hai chuẩn này vì chưa xác minh đủ hình học biên và quy tắc. Không dùng kết quả cho điều khiển xe.

## Phase 3 · Báo cáo thực nghiệm

Chạy Node.js 24 trên máy cục bộ, lịch sử tối đa 5 khung, bỏ khung đầu mỗi chuỗi. So với GT tại thời điểm hiện tại. Cùng nguồn bản đồ và dùng lại ID nhãn qua thời gian nên các con số chỉ đo khả năng tái dựng. Không so sánh trực tiếp với benchmark perception OpenLane-V2.

| Trung bình theo khung hợp lệ | Kết quả | Số khung |
|---|---:|---:|
| RMSE từ điểm dựng tới GT | 0,07152 m | 5.869 |
| Chamfer đối xứng | 0,08397 m | 5.869 |
| Độ phủ GT trong 1 m | 97,51% | 5.869 |
| F1 cạnh có hướng | 96,10% | 5.804 |
| Thời gian dựng vector | 0,625 ms | 5.869 |

Lấy mẫu lại từng polyline cách 0,75 m theo XY, giữ cuối đoạn nếu cách điểm gần nhất vừa lấy trên 0,05 m. Với A là tập điểm dựng và B là GT, d(a,B) là khoảng cách Euclid XY tới điểm gần nhất trên tập mẫu, không ép cùng ID. RMSE = √mean d(a,B)². Chamfer = (mean d(a,B) + mean d(b,A))/2. Độ phủ = tỷ lệ b có d(b,A) ≤ 1 m. F1 = 2TP/(2TP+FP+FN) theo cặp ID có hướng. Loại 65 khung không có cạnh ở cả hai phía khỏi trung bình F1.

Thời gian cộng dồn dựng và đánh giá 1 / 10 / 50 / 150 chuỗi đầu lần lượt 0,066 / 0,845 / 5,531 / 17,981 giây trong một lần chạy. Không bao gồm đọc dữ liệu, tiền xử lý, hiển thị hay suy luận ảnh. Độ phức tạp nối cạnh O(L²) theo số làn, tính khoảng cách O(|A|×|B|). Không ngoại suy tốc độ thời gian thực từ kết quả này.

![Đánh giá](evaluation.png)

### Phân tích lỗi

- **11086 / 29** có độ phủ thấp nhất 64,35%, RMSE 0,155 m, Chamfer 1,257 m, đúng 3 cạnh, thiếu 7, thừa 0. Sáu trong bảy ID bị bỏ sót vắng mặt ở cả 5 khung nguồn, nằm gần mép sau vùng đánh giá (x khoảng −50 đến −43 m). Một ID đã có trong một khung nhưng không còn đoạn đạt điều kiện. RMSE một chiều nhỏ vì chỉ đo phần đã dựng.
- **11005 / 32** đủ ID nhưng chỉ phủ 90,86%, thiếu một cạnh. Có mặt một ID chưa bảo đảm bao phủ hết chiều dài. Cần kiểm tra điểm cắt và đoạn còn thiếu trước khi tăng ngưỡng nối.

![Ca thiếu làn](failure.png)

**Ưu tiên kỹ thuật tiếp theo.** Đầu tiên lấy cảm biến thô và đối chiếu timestamp, pose, hiệu chuẩn trước khi thử SLAM và trích xuất độc lập. Sau đó ghép các đoạn chồng lấn bằng hình học, kiểm tra hướng tiếp tuyến khi nối và đánh giá với ID ghép độc lập. Cuối cùng dùng chỉ mục không gian, đo thêm bộ nhớ, độ trễ toàn pipeline và phân tích theo loại giao lộ.

## Tái lập

Trong thư mục LaneAtlas, dùng Node.js 24. Hai lệnh đầu chỉ cần module có sẵn của Node.

```powershell
node build.cjs
node evaluate.cjs
```

Kết quả chi tiết có trong [frames.csv](frames.csv), [scenes.csv](scenes.csv) và [benchmark.json](benchmark.json). Số liệu tham chiếu trên giao diện và tài liệu là ảnh chụp lần chạy này. Nếu đổi thuật toán hãy cập nhật lại mốc tham chiếu. Có thể chạy node smoke.cjs khi đã cài Playwright và Chrome để kiểm thử giao diện và tạo lại bốn ảnh minh họa.

## Tùy chọn IPM để đối chiếu với HD Map

Chọn **Base Map → IPM · Ảnh phẳng** để xem ảnh mặt đường, **HD Map** để xem vector, **Chồng lớp** để xem tim làn trên nền ảnh. Dùng được trong Toàn tuyến, 2D và 3D. Chuyển lớp giữ nguyên góc, mức thu phóng và khung hình. Đợi bộ đếm IPM hoàn tất. Tua đến cuối chuỗi để thấy toàn bộ vệt ảnh. Phần không có quan sát giữ nền lưới.

[base.js](base.js) lấy ảnh sáu camera từ khung đầu đến khung đang chọn, không dùng nhãn làn để sinh ảnh nền. Với mỗi ô 1 m trong vùng 28 × 18 m quanh xe, chiếu tọa độ mặt phẳng global Z = 0 sang camera bằng pose, extrinsic và K. Chọn camera nhìn thấy tâm ô gần trục giữa ảnh theo chiều ngang, nội suy hai tam giác và ghép ảnh ở 16 px/m. Ảnh mới đè ảnh cũ với rìa mờ. Bản đồ này không đo chiều cao. Vật thể đứng, xe chuyển động và mặt đường dốc gây nhòe, lặp hoặc kéo dài. Với IPM, 3D là góc nhìn nghiêng. Các chỉ số Phase 3 vẫn đánh giá HD Map.

[Danh sách dữ liệu OpenLane-V2 chính thức](https://github.com/OpenDriveLab/OpenLane-V2/blob/master/data/README.md) không liệt kê gói LiDAR thô. Phép chiếu IPM không thay thế 3D SLAM.

![Chồng lớp](mix.png)



## Ghép chuỗi liên tiếp

Mở [tuyen-ghep.html](tuyen-ghep.html) để xem toàn cảnh 11140 → 11147. Bấm ▶ để phát lại từ đầu, chọn một ID ở hàng Đoạn gốc hoặc kéo thanh thời gian. Có thể chọn 27 tuyến trong mục Chuỗi / tuyến. Chọn Chuỗi gốc để xem độc lập. Mỗi tuyến ghép dùng một trục thời gian, không thay đổi các khung gốc hay tạo ảnh trung gian.

[Thuật toán](routes.cjs) sắp 150 chuỗi theo timestamp của ảnh trước. Với mỗi cặp kề nhau, yêu cầu khoảng thời gian dương tối đa 1 giây, khoảng cách XY tối đa 10 m, tốc độ trung bình qua điểm nối tối đa 20 m/s và chênh lệch yaw tối đa 10°. Đây là ngưỡng lựa chọn cho demo, không phải xác nhận cùng chuyến ghi của bộ dữ liệu. Các khoảng trống trong giới hạn này được giữ theo timestamp, không bù dữ liệu. 56 điểm nối tạo thành 27 nhóm gồm 83 chuỗi. 67 chuỗi còn lại chỉ hiển thị riêng. Xem [bảng kiểm tra 149 cặp](joins.csv). Chạy node routes.cjs sau khi tạo lại data/.

Góc Toàn tuyến kết hợp quỹ đạo xe và các điểm tim làn từ lịch sử. Khung đầu tiên chưa có dữ liệu HD lịch sử và không tính vào thống kê. Chế độ RGB dày hiển thị 6 ảnh của khung hiện tại cùng nền đường tích lũy. Đa khung ghép các điểm đã dựng ở từng chuỗi, không tính lại optical flow qua điểm nối. Mốc đánh giá 150 chuỗi vẫn thuộc bộ gốc. Tốc độ phát thực tế phụ thuộc khả năng dựng hình của máy.

![Tuyến ghép](route.png)

## Tra đối tượng bằng chuột

Trong HD Map và Chồng lớp, rê lên một đoạn làn để xem ID và các lớp bên dưới con trỏ. Ở 2D/3D, vàng là đoạn đang xem, xanh dương là làn đi vào và xanh lá là làn đi ra theo các cạnh do thuật toán dựng. Nếu có lớp bị tắt, tỷ lệ hiển thị số làn đang thấy trên tổng số liên kết. Bấm để ghim, sau đó chọn ID đi vào hoặc đi ra. Tắt lớp sẽ ẩn cả đường đang ghim thuộc lớp đó.

Rê lên tên lớp làm nổi những đối tượng đang bật. Số bên cạnh tính theo lớp trong khung dữ liệu, gồm cả phần nằm ngoài màn hình khi zoom. Biên minh họa, mũi tên, điểm nối và đường GT được tính riêng. Toàn tuyến nhóm điểm theo ID từ các khung trước. Lớp tim làn, làn nối và quỹ đạo ở Toàn tuyến có lựa chọn riêng, không suy đoán quan hệ kết nối toàn cục.

Tương tác tham khảo [Figure 2 của KE:SAI](https://kesai.eu/blog/2026-12-02-py123d/), triển khai bằng Canvas trong inspect.js. Kiểm tra bằng node test-inspect.cjs.
