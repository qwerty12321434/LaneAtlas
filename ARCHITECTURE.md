# LaneAtlas · Quyết định kỹ thuật cho Phase 2–3

**Thiết kế đã duyệt cho Phase 2–3.** LaneAtlas dùng React + TypeScript + Vite cho giao diện và Python cho quá trình sinh, ghép và đánh giá bản đồ ngoại tuyến. Mốc đối chiếu là Git `156632c`, tag `baseline-3-views`. Tại mốc này viewer dùng JavaScript thuần, chưa chạy TopoNet.

**Tiến độ thực tế** được ghi trong [README](README.md) và [báo cáo 11005](RESULTS-11005.md). React đang dùng bộ nối với JavaScript cũ cho renderer và một phần điều khiển. Canvas vẫn là mặc định. Worker WSL dùng uv và Python 3.8 riêng. Mỗi lần chạy có thư mục báo cáo con theo chuỗi. Các phần bên dưới mô tả cả mục tiêu tiếp theo, bao gồm kiểm chứng trên nhiều chuỗi.

## Bài toán và tiêu chí hoàn thành

Từ ảnh sáu camera của OpenLane-V2 Subset B, hiệu chuẩn và pose được cấp, sinh đồ thị tim làn cục bộ có hướng rồi ghép thành bản đồ trong hệ tọa độ chung của từng chuỗi. Cần xem được prediction, GT, sai lệch và kết quả ghép trong LaneAtlas. Đầu ra là nhãn ứng viên có nguồn gốc và độ tin cậy để rà soát trước khi dùng cho E2E.

Vòng đầu lấy tim làn và quan hệ làn–làn làm đầu ra chính. Phần tử giao thông trên ảnh và liên kết làn–phần tử là mục tiêu tiếp theo. Không gán chiều rộng giả định thành biên đo được. Dữ liệu val hiện có không chứa polygon đường hay biên làn chuẩn cho bài toán này.

## Luồng dữ liệu

```text
OpenLane-V2 Subset B
  ├─ 6 ảnh + hiệu chuẩn ─► TopoNet ─► đồ thị cục bộ ─► ghép theo pose ─► đồ thị toàn chuỗi
  ├─ nhãn GT ────────────► đánh giá đồ thị cục bộ và phần toàn chuỗi có nhãn đối chiếu
  └─ ảnh + hiệu chuẩn + pose ──► độ sâu / tam giác hóa ──► Base Map

Tệp demo hiện có ─► bộ đọc dữ liệu cũ ─┐
Kết quả runs/ ────► bộ đọc JSON ───────┴─► React + Zustand ─┬─► Canvas 2D / Three.js
                                                           ├─► ảnh và phép chiếu
                                                           └─► đối chiếu và biểu đồ
```

## Phase 2–3 · Xử lý ngoại tuyến

Chạy ngoại tuyến theo chuỗi. Mỗi bước đọc và ghi tệp để thử lại từng bước mà không chạy lại toàn bộ. Tách hai môi trường Python, trao đổi qua JSON chuẩn hóa.

| Thành phần | Công nghệ và trách nhiệm |
|---|---|
| Chuẩn bị dữ liệu | Python 3.11, uv, Pydantic 2, NumPy, OpenCV. Đọc info/*.json và ảnh nguồn, kiểm tra timestamp, thứ tự camera, K, extrinsic, pose và tạo manifest tách nhãn. |
| Suy luận | Môi trường Linux cô lập, ưu tiên WSL2 Ubuntu và Conda. TopoNet-R50 Subset B, PyTorch và bộ OpenMMLab đúng phiên bản repo. Dùng checkpoint công khai, batch 1, lưu prediction trước khi xử lý tiếp. |
| Bản đồ nền | Giữ Depth Anything V2 Small, ONNX Runtime DirectML và OpenCV hiện có trên Windows. Chạy độc lập để đối chiếu trực quan. Không dùng độ sâu này làm chuẩn hình học hay đầu vào bắt buộc của TopoNet. |
| Ghép hình học | NumPy, SciPy, Shapely 2. Biến đổi XYZ, lấy mẫu theo chiều dài, lọc ứng viên trên XY và ghép đoạn bằng phần chồng lấn. |
| Đồ thị | NetworkX DiGraph. Nút là đoạn làn, cạnh là quan hệ đi tiếp có hướng. Lưu bằng chứng và điểm tin cậy theo lần quan sát. |
| Đánh giá | Devkit OpenLane-V2 tương thích với checkpoint cho kết quả cục bộ. SciPy, NumPy và pandas cho kiểm tra bổ sung, thống kê theo chuỗi và CSV. |
| Trao đổi với giao diện | Tệp JSON có phiên bản, đọc theo chuỗi và timestamp. Giữ bộ đọc riêng cho dữ liệu JS đã tạo để tránh phải dựng lại toàn bộ demo. |
| Kiểm thử | pytest cho phần Python. Playwright trên Chrome cho viewer, xuất tệp và kiểm tra chuyển cảnh. Git theo từng mốc có thể chạy lại. |

Các lệnh Python dự kiến gồm `preprocess`, `predict`, `fuse`, `evaluate`, `export`. Mỗi bước có thể chạy lại từ kết quả bước trước. Vòng đầu dùng tệp trên máy, chưa cần cơ sở dữ liệu. Màn hình Inference cho chọn cấu hình, sao chép lệnh chạy và mở kết quả. Nút chạy trực tiếp từ trình duyệt sẽ cần API cục bộ riêng.

## Giao diện LaneAtlas

**Map Explorer là màn hình mặc định.** Thanh trên chọn chuỗi và lần chạy. Bên trái là các lớp cùng checkbox, ở giữa là bản đồ, bên phải là thông tin đối tượng và sáu camera. Timeline phía dưới điều khiển phát, tạm dừng, tốc độ và chuyển khung. Hai panel bên có thể thu gọn. Dùng nền tối, chú giải màu nhất quán và nhãn nguồn dữ liệu luôn nhìn thấy.

| Phần | Công nghệ | Trách nhiệm |
|---|---|---|
| Ứng dụng | React, TypeScript strict, Vite, pnpm | Tách component, kiểm tra kiểu, khóa phiên bản thư viện bằng pnpm-lock.yaml và build ứng dụng chạy tại localhost |
| Điều khiển | Tailwind CSS, shadcn/ui, Lucide React | Panel, checkbox, slider, tooltip, menu và biểu tượng |
| Trạng thái | Zustand | Một nguồn chung cho chuỗi, frame, playback, camera, góc nhìn, lớp, đối tượng đang trỏ và lần chạy |
| Toàn tuyến và 2D | Canvas 2D | Vector, topology, quỹ đạo, chọn đối tượng và chiếu lên ảnh |
| 3D | Renderer hiện tại trước, thử Three.js + React Three Fiber sau | Đo tốc độ dựng mây điểm, kiểm tra che khuất, điều khiển camera và căn chỉnh HD Map |
| Phân tích | Recharts | Vẽ chỉ số thực từ báo cáo, liên kết lỗi về đúng khung hình |
| Kiểm thử | Playwright trên Chrome | Chạy cùng kịch bản trên bản cũ và bản React, đối chiếu hành vi và ảnh |

### Quy tắc tương tác

- Giữ ba góc nhìn **Toàn tuyến / 2D / 3D** riêng biệt và ba lựa chọn **HD Map / Base Map / Chồng lớp**. Đổi góc nhìn giữ nguyên chuỗi, frame và các lớp đang bật. Toàn tuyến hiển thị phạm vi chuỗi, 2D và 3D giữ cách bám theo xe hiện tại.
- Trỏ vào làn để xem thuộc tính và tô sáng làn trước, làn sau khi có topology. Trỏ vào tên lớp để nhận diện các đối tượng của lớp đó. Hover không đổi checkbox hoặc làm hiện lại lớp đã tắt.
- Cùng một frame điều khiển bản đồ, pose, sáu ảnh và lớp chiếu. Khi tua nhanh hoặc đổi chuỗi, bỏ phản hồi cũ. Khi thiếu dữ liệu, báo rõ nguồn và frame bị thiếu.
- **Comparison** đồng bộ góc nhìn và thời gian giữa GT và dự đoán. **Evaluation** phân tách chỉ số cục bộ và toàn chuỗi. **Error Analysis** mở lại đúng đối tượng từ danh sách lỗi. **Export** giữ JSON, CSV và PLY theo loại dữ liệu, ghi rõ nguồn và hệ tọa độ.

### Ranh giới mã nguồn dự kiến

```text
LaneAtlas/
  index.html, *.js, *.css      viewer cũ để đối chiếu và quay lại
  web/src/
    app/                       bố cục và điều hướng
    features/                  explorer, inference, comparison, evaluation, errors, export
    components/ui/             các điều khiển dùng chung
    domain/                    kiểu Scene, Frame, Pose, LaneGraph, Run và quy ước tọa độ
    data/                      bộ đọc demo cũ, kết quả JSON và cache
    store/                     Zustand và các thao tác đồng bộ
    renderers/                 Canvas, bộ nối renderer cũ và thử nghiệm Three.js
  pipeline/                    xử lý Python và kiểm thử
  runs/                        kết quả sinh ra, nằm ngoài Git
  start.cmd                    mở ứng dụng React trên localhost
```

React quản lý vòng đời canvas và điều khiển. Renderer nhận dữ liệu đã chuẩn hóa, tự vẽ và trả về ID khi trỏ chuột. Dùng lại phép chiếu, đọc mây điểm và tính hình học hiện có. Tách phần truy cập DOM khỏi các hàm này. Chỉ giữ ID và trạng thái điều khiển trong Zustand. Mảng điểm ở bộ đệm riêng, giải phóng tài nguyên GPU khi thay cảnh.

Trong lúc phát triển, Vite phục vụ giao diện. Khi chạy bản build, máy chủ tĩnh cục bộ phục vụ `dist` và các đường dẫn dữ liệu được phép trên loopback. Chỉ ánh xạ thư mục ảnh cần dùng, `data/`, `points/`, `dense/`, `roads/` và `runs/`. Không đưa dataset vào bundle. Chỉ nạp callback JS do dự án tạo từ nguồn tin cậy. Kiểm tra cấu trúc JSON mới khi đọc. Giữ cách mở `index.html` của bản cũ độc lập với `start.cmd`.

### Thứ tự chuyển giao diện

| Mốc | Công việc | Điều kiện hoàn thành |
|---|---|---|
| FE0 | Kiểm tra tag và ghi nhận hành vi bản cũ | Có kết quả đối chiếu cho cùng chuỗi, frame và thao tác |
| FE1 | Tạo web/, cấu hình TypeScript, Vite, Tailwind, shadcn/ui, Lucide và Zustand | Cài lại từ lockfile, kiểm tra kiểu và build thành công |
| FE2 | Chuyển điều khiển sang React, nối dữ liệu cũ và renderer | Chạy được bằng start.cmd, kiểm thử ba góc nhìn, hover, checkbox, playback, tuyến ghép, sáu camera và xuất tệp |
| FE3 | Thử Three.js sau tùy chọn renderer | So cùng khung, số điểm, kích thước cửa sổ và thao tác. Ghi FPS, thời gian khung p95, bộ nhớ và sai lệch hiển thị. Chỉ đổi mặc định khi có lợi và không mất tính năng |
| FE4 | Nối các màn hình phân tích vào runs/ | Từ một lỗi mở lại đúng ảnh, GT và prediction. Không có kết quả thì hiện trạng thái trống |

Mỗi mốc có commit riêng sau khi kiểm thử. Giữ bản cũ hoạt động trong suốt quá trình chuyển đổi. Ưu tiên kiểm chứng mô hình ngay trong tuần 3, không chờ xong thử nghiệm 3D.

## Ngăn rò rỉ nhãn

1. Bộ chuẩn bị tách manifest cảm biến và GT. Chỉ evaluator và lớp GT trong viewer cần đọc nhãn. Không lấy data/*.js hiện tại làm đầu vào mô hình vì chứa cả nhãn. Nếu devkit cần PKL cho val, tạo đúng định dạng và kiểm tra tensor đầu vào của test pipeline.
2. Inference chạy với ảnh và metadata. Fusion chỉ được đọc prediction và pose. Tạo ID mới theo chuỗi. Không dùng ID, cạnh hay tim làn thật để ghép.
3. Giữ pipeline.js hiện tại dưới tên “Tái dựng từ nhãn”. Chế độ “Dự đoán từ ảnh” phải báo thiếu kết quả khi chưa chạy, không tự chuyển sang dữ liệu nhãn.
4. Kiểm thử bắt buộc bằng cách bỏ nhãn khỏi đường dẫn mà inference và fusion nhìn thấy. Các dự đoán phải giữ nguyên trong dung sai số học. Nhãn có thể dùng để chấm sau khi đã lưu kết quả.
5. Dùng chuỗi gốc làm đơn vị chấm. 27 nhóm tuyến suy ra từ thời gian và vị trí chỉ dùng để demo đến khi xác minh được tính liên tục. Không xem các frame kề nhau là các mẫu độc lập khi phân chia phát triển và đánh giá.

## Hợp đồng đầu ra đề xuất

- `runs/<run>/<scene>/local/<timestamp>.json` chứa version, chuỗi, timestamp dạng chuỗi, hệ ego XYZ mét, pose ego sang global, lanes với id dự đoán, points, score và edges với from, to, score. Giữ dữ liệu gốc của mô hình để chấm trước khi cắt ngưỡng hiển thị.
- `runs/<run>/<scene>/global.json` chứa đồ thị hợp nhất, hệ global mét, danh sách khung nguồn của mỗi đoạn, số lần quan sát và trạng thái cần kiểm tra. Global gắn với hệ tọa độ của chuỗi, không mặc định là WGS84.
- `runs/<run>/manifest.json` ghi mã commit, mã băm checkpoint, phiên bản môi trường, cấu hình, phân chia chuỗi, thiết bị và seed.
- `runs/<run>/evaluation/` chứa metrics.csv, report.json và failure_cases.json. Mỗi lỗi có scene, timestamp, loại lỗi, ID liên quan và thông tin để mở lại trong viewer.

JSON là định dạng nội bộ đầu tiên. Khi có hợp đồng của nhóm E2E, xác định phép chuyển đổi cần thiết. Chưa cam kết xuất Lanelet2/OpenDRIVE khi thiếu biên và quy tắc làn.

## Ghép và kiểm tra chất lượng

Chuyển từng điểm từ ego sang global bằng p_g = R p_e + t. Kiểm tra chiều ma trận bằng phép biến đổi khứ hồi và phép chiếu ảnh. Lọc ứng viên bằng chỉ mục không gian. So sánh khoảng cách hai chiều trên phần chồng, hướng tiếp tuyến và tỷ lệ chồng. Dùng linear_sum_assignment cho ghép một–một có ngưỡng loại bỏ, cho phép đối tượng chưa ghép. Không ép nhập nhánh rẽ hoặc hai làn ngược chiều. Chỉ trung bình các mẫu đã căn chỉnh, giữ phần mới và ghi lại số quan sát. Chấm cạnh dựa vào dự đoán quan hệ cùng kiểm tra hướng, khoảng hở và sự lặp lại. Dùng quy tắc nối đầu mút làm đối chứng.

Báo cáo cục bộ gồm DET_l, TOP_ll và nếu đủ đầu ra thì DET_t, TOP_lt, OLS theo devkit. Khi tính F1 riêng, ghép ID dự đoán với GT theo hình học trước khi đối chiếu cạnh. Báo thêm RMSE, Chamfer, độ phủ trong 1 m, tỷ lệ thừa, thời gian từng bước và VRAM đỉnh. Chấm global bằng cách chiếu ngược vào vùng có GT từng khung và kiểm tra thủ công làn trùng, đoạn đứt, sai nhánh. Ghi rõ đây là đánh giá theo vùng, không có GT toàn tuyến độc lập. Không so trực tiếp OLS với F1 của bản tái dựng từ nhãn.

## Kế hoạch tích hợp và điều kiện chuyển bước

| Giai đoạn | Giao diện | Sản phẩm cần kiểm tra |
|---|---|---|
| Tuần 3 · Phase 2 | FE0–FE1, khởi đầu FE2 | Mở chuỗi mẫu và xác nhận khả năng chạy mô hình |
| Tuần 4 · Phase 2 | Hoàn tất FE2, bắt đầu Comparison | Xem cùng frame từ demo và lần chạy mới, phân biệt rõ nguồn |
| Tuần 5 · Phase 3 | FE3 và nối báo cáo FE4 | Đồ thị toàn chuỗi, số liệu renderer và danh sách lỗi |
| Tuần 6 · Phase 3 | Hoàn tất FE4 và kiểm thử hồi quy | Bản build, dữ liệu xuất và báo cáo có thể tái lập |

- Tuần 3. Thử 11005 khung 13, sau đó cả 11005. Kiểm tra đọc đúng 6 camera, kích thước ảnh sau resize, hiệu chuẩn, một prediction không dùng nhãn và hiển thị lại trên ảnh. Ghi thời gian và đỉnh bộ nhớ. Máy hiện có RTX 4050 Laptop 6 GB và RAM 16 GiB. Chưa xác nhận WSL hay bộ CUDA cũ chạy được. Không dành quá hai ngày đầu chỉ để xử lý môi trường.
- Nếu thiếu bộ nhớ hoặc không tương thích, tách worker suy luận sang máy Linux có GPU phù hợp nếu có quyền sử dụng, chỉ mang kết quả về viewer. Không tự tải dữ liệu lên dịch vụ ngoài. Nếu không có máy khác, chạy đối chứng OpenCV phát hiện vạch trên ảnh, IPM và fit đường để kiểm tra đường ống. Đối chứng này không thay cho dự đoán tim làn và topology.
- Tuần 4. Lưu prediction cục bộ cho nhiều cảnh, mở được ba lớp dự đoán, GT và lỗi. Chốt cấu hình trên nhóm phát triển trước khi chấm nhóm giữ riêng.
- Tuần 5. Ghép global, dựng đồ thị, xuất JSON. Kiểm tra một đoạn thẳng, một ngã rẽ, hai làn song song, một cảnh xe đứng yên và một cảnh đêm. Đối chiếu có và không có fusion.
- Tuần 6. Chạy đánh giá trên nhóm giữ riêng, báo cáo tài nguyên, lỗi và giới hạn. Chỉ mở rộng lên toàn bộ 150 chuỗi khi thời gian và tài nguyên cho phép. Không gọi kết quả val là test chính thức.

Yêu cầu base map bằng 3D SLAM vẫn là phần thiếu nếu mentor bắt buộc. Dùng pose có sẵn và dựng mây điểm camera không hoàn thành mục này. Cần thống nhất phạm vi camera-only hoặc bổ sung một nhánh ước lượng pose và đánh giá quỹ đạo riêng.

## Nguồn kỹ thuật

- [Tích hợp React vào dự án hiện có](https://react.dev/learn/add-react-to-an-existing-project)
- [shadcn/ui với Vite](https://ui.shadcn.com/docs/installation/vite)

- [OpenLane-V2 và devkit](https://github.com/OpenDriveLab/OpenLane-V2/blob/master/docs/getting_started.md)
- [TopoNet, model zoo và môi trường gốc](https://github.com/OpenDriveLab/TopoNet)
- [Cấu hình chính thức cho Subset B](https://github.com/OpenDriveLab/TopoNet/blob/main/projects/configs/toponet_r50_8x1_24e_olv2_subset_B.py)
- [Checkpoint TopoNet-R50 Subset B](https://huggingface.co/OpenDriveLab/toponet_r50_8x1_24e_olv2_subset_B/tree/main)

