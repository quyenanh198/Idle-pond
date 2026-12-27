# Idle Pond • Roadmap đồ họa Zen Garden

Ngày 26/12/2026 · [Audit và bằng chứng](GRAPHICS_AUDIT.md) · Mốc so sánh `bba5b76`

**Đích đầu tiên** là một hồ hoàn chỉnh với ba cá mẫu, ánh sáng vùng nông và bờ hồ thích ứng màn hình. Dùng cùng dữ liệu chơi để so với bản hiện tại. Các mục dưới đây là công việc đề xuất, chưa nghiệm thu. Mọi con số hiệu năng là mục tiêu thử nghiệm.

## ART-01–10 • Đã bàn giao mỹ thuật v1.0

[Thư mục và hướng dẫn ghép](../art/zen-garden/README.md) · [Manifest](../art/zen-garden/manifest.json) · [Desktop](../art/zen-garden/desktop.webp) · [Mobile](../art/zen-garden/mobile.webp) · [UI](../art/zen-garden/panels.webp)

Đã có 188 mẫu ART-01–08, 20 icon, 7 nền chủ đề, đáy hồ trống và 3 bảng minh họa. Đã kiểm tra file và bản ghép tĩnh. **Chờ Antigravity tích hợp và kiểm thử.** G0–G8 giữ nguyên tiêu chí nghiệm thu. Ưu tiên thử 3 cá mẫu và hồ có trang trí động trước khi thay toàn bộ cảnh.

## Bàn giao cho Antigravity • Đọc trước khi triển khai

**Phân công áp dụng cho toàn bộ G0–G8 bên dưới.** ChatGPT phụ trách mỹ thuật và duyệt hình ảnh. Antigravity phụ trách toàn bộ code, tích hợp và gameplay. Giữ nguyên các thay đổi đã hoạt động. Dùng checklist G0–G8 để kiểm chứng phần còn thiếu trước khi làm lại.

| Phạm vi | ChatGPT • Mỹ thuật | Antigravity • Kỹ thuật và gameplay |
|---|---|---|
| Cảnh quan và cá | Tạo hình, texture, sprite, bảng màu, mẫu vây và bóng | Nạp asset, atlas, Mesh, UV, renderer, quản lý bộ nhớ và fallback |
| Nước và chuyển động | Mẫu ánh sáng, độ trong, dáng bơi, sóng và thời tiết | Shader, animation, vật lý, phân bố đàn, AI và tương tác |
| UI và chủ đề | Bố cục, icon, trạng thái trực quan, mẫu ngang và dọc | React, responsive, vùng chạm, xuất PNG, chuyển chủ đề |
| Dữ liệu và nghiệm thu | So ảnh với mẫu và ghi nhận lỗi hình ảnh | Genetics, save, kinh tế, kiểm thử, benchmark và phát hành |

### Hiện trạng sau [6 commit từ 4612800 đến 2ddc56b](https://github.com/quyenanh198/Idle-pond/compare/461280089c0a95397daa0932d66c8a700692f295...2ddc56be6780e96f757ade558009dc455b752d67)

Hai bản build thành công. Đã so ảnh Chromium dùng SwiftShader, DPR 1, trưa quang, desktop 1280 × 760 với 6 cá và màn dọc 390 × 844 với 18 cá cùng trang trí tối đa. Ảnh đầu phiên cho thấy nước giữa hồ dịu hơn và vảy rõ hơn. **Chưa nghiệm thu G3.** Chưa đo FPS máy thật hoặc thời gian đàn tự tản.

| Mốc | Đã quan sát | Việc Antigravity tiếp tục |
|---|---|---|
| G0 | Có ảnh so sánh ban đầu | Chuẩn hóa S1–S6 và lưu số đo p95 theo thiết bị |
| G1 | Có cụm sen, đá và rêu | Tính lại kích thước và điểm neo khi xoay máy. Kiểm tra vùng thoáng và nền dưới HUD |
| G2 | Có Mesh, cache texture, 7 hoa văn và Graphics dự phòng | Kiểm tra UV, râu có vẻ rời mõm, đường nối vây và 7 hoa văn × 3 độ tuổi |
| G3 | Đã sửa thứ tự smoothstep, khúc xạ theo pixel và điều kiện sinh sóng | Đồng bộ hai vùng sáng cố định với dữ liệu 7 vùng nông trong pondLayout. Loại đá khô khỏi mặt nạ và đo tỷ lệ sáng G3.2 |
| G4 | Trưa quang đã cải thiện | Chụp đủ 8 tổ hợp, kiểm tra chuyển buổi và mưa |
| G5 | 18 cá chồng hình lúc khởi tạo trên màn dọc | Kiểm tra phân bố theo cả chiều dài và chiều rộng hồ. Đo lúc mở và sau 60 giây trước khi chỉnh AI |
| G6 | Có lựa chọn chất lượng | Kiểm tra tương phản HUD, màn dọc, vùng chạm và 4 bộ lọc PNG |
| G7 | Có Eco, Balanced và High | Xác minh DPR khi chuyển mức trực tiếp, đo trên máy thật, kiểm tra tài nguyên và fallback |
| G8 | Chưa thấy chuyển chủ đề trong đợt này | Sau G7 thử Zen Garden → Lotus Sanctuary → Zen Garden |

### Kế hoạch tài nguyên do ChatGPT phụ trách

Các mã ART là hạng mục thiết kế. Số lượng đã bàn giao theo manifest v1.0. Tổng 188 tính từ ART-01 đến ART-08. UI và chủ đề theo dõi riêng.

| Mã | Hạng mục | Số lượng | Mốc tích hợp |
|---|---|---:|---|
| ART-01 | Đá tự nhiên và đá phủ rêu | 24 | G1 |
| ART-02 | Hoa sen và lá sen | 12 + 16 | G1 |
| ART-03 | Cây bờ, dương xỉ và rong | 20 + 12 | G1 |
| ART-04 | Mẫu Koi | 16 | G2, mở rộng G8 |
| ART-05 | Mặt nạ hoa văn | 48 | G2 |
| ART-06 | Vây và đuôi | 12 | G2 |
| ART-07 | Rùa, ếch, bướm | 12 | G5 |
| ART-08 | Mẫu hiệu ứng nước | 16 | G3–G4 |
| ART-09 | UI và icon | Theo màn hình | G6 |
| ART-10 | Cảnh nền theo chủ đề | 7 gồm Zen Garden | G1, G8 |

### Đợt tiếp theo

1. **Antigravity** ưu tiên G0, phân bố 18 cá trên màn dọc, điểm neo sen sau resize và mặt nạ ánh sáng G3. Giữ tài nguyên hiện có làm dự phòng khi tích hợp bộ v1.0.
2. **ChatGPT** đã bàn giao mẫu 4 đá phiến có mép ướt và rêu bám khe, 3 lá, 2 hoa sen, 2 dương xỉ, cùng Kohaku, Tancho và Ogon có vây trong dần về mép. Mẫu bóng mềm và ánh sáng vùng nông đi kèm.
3. **Khi bàn giao** ghi mã ART, phiên bản, đường dẫn thực, kích thước, điểm neo, lớp hiển thị và quy tắc ghép. Nếu thiếu asset, Antigravity ghi rõ mã đang chờ và tiếp tục hạng mục độc lập. Giữ nguyên luật lai khi thay hình cá.
4. **Antigravity** gửi commit, ảnh cùng cảnh trước/sau, video chuyển động, số đo và kết quả hồi quy theo phiếu cuối tài liệu. **ChatGPT** duyệt phần nhìn theo từng mã ART. Ghi riêng trạng thái đã tích hợp, đã kiểm thử kỹ thuật và đã duyệt mỹ thuật.

## Thứ tự giao hàng

| Mốc | Phạm vi | Phụ thuộc | Kết quả để quyết định đi tiếp |
|---|---|---|---|
| G0 · P0 | Công cụ đo và ảnh chuẩn | Mã gốc | Chạy lại được cùng một cảnh |
| G1 · P0 | Bờ hồ, đáy, thực vật | G0 | Bố cục ngang và dọc, mặt nạ vùng nông |
| G2 · P0 | Vật liệu và chuyển động thân cá | G0 | So ba mẫu, sau đó đủ bảy hoa văn |
| G3 · P0 | Ánh nước, khúc xạ, sóng | G1 và G2 | Bản Zen Garden đầu tiên |
| G4 · P1 | Ánh sáng và thời tiết | G3 | Tám điều kiện môi trường |
| G5 · P1 | Hành vi và sinh vật | G2 và G3 | Đàn bơi thoáng, cho ăn ổn định |
| G6 · P1 | Điều khiển, ngắm và chụp | G3, chốt màu sau G4 | Chơi dọc, ngang và xuất PNG |
| G7 · P1 | Tối ưu, tương thích, phát hành | G4–G6 | Có số đo, dự phòng và cách quay lui |
| G8 · P2 | Chủ đề và mở rộng tài nguyên | G7 | Thêm một chủ đề không sửa logic cá |

G1 và G2 có thể làm song song sau G0. Sửa thứ tự ngưỡng smoothstep của A2 ngay khi có ảnh chuẩn. Giữ thay đổi này riêng để đo tác động. Tránh đổi shader, thuật toán đàn và màu cá trong cùng một phép so sánh.

## G0 • Đo trước khi sửa

Liên quan A1–A5. Điểm vào là [PondEngine](../src/engine/PondEngine.ts), [store](../src/store/usePondStore.ts) và [package.json](../package.json).

- [ ] G0.1 Chạy `npm run build` và `npm run preview` sau khi cài phụ thuộc theo lockfile. Ghi commit, trình duyệt, GPU, kích thước CSS, DPR thật và DPR render. Nếu bản gốc lỗi, lưu log riêng.
- [ ] G0.2 Tạo chế độ kiểm thử riêng. Cố định giống, tuổi, vị trí, hướng, độ sâu, thời gian, seed cho cả đàn và hiệu ứng. Dùng bước mô phỏng cố định khi chụp. Không ghi fixture vào save thật.
- [ ] G0.3 Thêm công tắc phát triển cho nền, caustics, khúc xạ, sóng đuôi, renderer cá và HUD. Ghi thời gian khung hình bằng đồng hồ đơn điệu. Tách CPU cập nhật đàn khỏi thời gian khung tổng.
- [ ] G0.4 Lưu ảnh toàn cảnh, ảnh cắt 1:1 của ba cá và video ngắn lúc ăn. Đặt tên theo commit, thiết bị, cảnh, preset và thời điểm. Ghi giá trị thiếu là chưa đo.
- [ ] G0.5 Tạo bản sao save v1 có cha mẹ, cá con, vật trang trí và Giọt Sương. So từng trường sau tải lại, loại trừ các thay đổi hợp lệ do thời gian. Chạy bằng hồ sơ trình duyệt thử nghiệm.

| Cảnh | Dữ liệu cố định | Điều cần thấy |
|---|---|---|
| S1 | 3 cá Kohaku, Tancho, Ogon, trưa quang | Mảng màu, vảy và bóng |
| S2 | 18 cá, đủ 7 hoa văn, trang trí tối đa | Khả năng tìm cá và chi phí dựng hình |
| S3 | S2, cho ăn giữa hồ và sát bờ, chạm tạo sóng | Chọn đúng cá, tranh mồi, vòng sóng |
| S4 | S2, đêm mưa, đổi buổi, bật tắt HUD | Chớp sáng, chi phí shader, độ rõ |
| S5 | Save v1, lai tạo khi còn chỗ, tải lại, xoay máy | Dữ liệu, định danh cá, vị trí lớp |
| S6 | 4 bộ lọc ảnh, chụp liên tiếp và sau resize | PNG đúng màu, đầy khung |

Trong S5 dùng **bản lưu trò chơi v1** đã sao chép. Thử riêng cả trạng thái 17 và 18 cá.

**Quy trình đo** — Mỗi lần làm nóng 15 giây, đo 60 giây, chạy ba lần mỗi cảnh S1–S4 ở tab đang hiển thị. Ghi trung vị của ba giá trị p95 thời gian khung và lần tệ nhất. Đo thêm một phiên 10 phút với S2/S4 xen kẽ. So cùng thiết bị, cấu hình nguồn, trình duyệt và kích thước. Đo hiệu năng theo thời gian thực, tách khỏi bước cố định dùng chụp ảnh.

| Thiết bị tham chiếu đề xuất | Kích thước CSS | Mục tiêu ban đầu |
|---|---|---|
| Mac mini M2, Chrome và Safari | 1280 × 760, 1920 × 1080 | 60 FPS, p95 ≤ 18 ms |
| Điện thoại thật, Safari iOS và Chrome Android | 390 × 844 hoặc gần nhất, xoay ngang | 30 FPS ổn định, p95 ≤ 35 ms |
| Kiểm tra bố cục bổ sung | 360 × 800, 768 × 1024, 2560 × 1440 | Không cắt HUD, cá hoặc khung ảnh bất thường |

**Qua G0** khi hai lần tải cùng fixture cho cùng bố cục, có ảnh và bảng số liệu gốc. Đánh dấu nền tảng chưa thử. Mô phỏng viewport chỉ xác nhận bố cục.

## G1 • Làm lại bố cục hồ và chất liệu bờ

A3 · [RiverbedLayer](../src/engine/layers/RiverbedLayer.ts) · [ShorelineLayer](../src/engine/ecosystem/ShorelineLayer.ts) · [LotusLayer](../src/engine/ecosystem/LotusLayer.ts)

- [ ] G1.1 Tạo cấu hình vùng theo tọa độ chuẩn hóa. Tách đường bờ, độ sâu, vùng cấm che HUD, vị trí sen và vùng cá hoạt động. Cho G3 đọc cùng bản đồ độ sâu.
- [ ] G1.2 Thiết kế hai cụm chính ở trên trái và dưới phải. Phía đối diện dùng sỏi sáng chìm dần, ít đá lớn. Trên màn dọc thu cụm theo cạnh ngắn và chừa chỗ cho dock.
- [ ] G1.3 Làm mẫu 4 đá rêu, 3 lá, 2 hoa, 2 dương xỉ. Tách bóng tiếp xúc khỏi hình để dùng lại qua các buổi. Cố định hướng sáng, tránh lật cả texture có bóng.
- [ ] G1.4 Giữ nền canvas cache. Thử chi tiết bờ độ phân giải cao riêng so với nền 1.600 px. Gộp các sự kiện resize liên tiếp, hủy texture cũ sau khi thay thành công.
- [ ] G1.5 Khi mua thêm sen, phân bổ lại điểm neo theo số lượng đã sở hữu. Cập nhật điểm đậu của ếch và điểm đến của bướm sau đổi hướng máy.

**Qua G1** khi S2 còn khoảng 70–80% diện tích nước mở theo mặt nạ bờ và lá ở cấu hình mẫu, HUD không che hoa chính, không mất vật phẩm khi xoay máy 10 lần. Nếu hồ dọc quá kín, giảm kích thước cụm trước khi giảm chi tiết.

## G2 • Làm cá có chiều sâu và giữ đặc điểm lai

A1 · [KoiEntity](../src/engine/koi/KoiEntity.ts) · [koiGenetics](../src/engine/koi/koiGenetics.ts) · [types](../src/engine/types.ts)

- [ ] G2.1 Tách phần mô phỏng xương khỏi phần dựng hình. Cả Graphics và Mesh nhận chung 14 điểm xương, bề ngang, góc, độ sâu và genome. Dùng cùng logic chọn cá cho cả hai.
- [ ] G2.2 Dựng dải lưới theo tiếp tuyến và pháp tuyến tại từng điểm. Tọa độ UV dọc đi theo chiều dài thân lúc nghỉ. Giới hạn góc gập ở cuống đuôi. Tái sử dụng vùng nhớ đỉnh, chỉ cập nhật vị trí khi bơi.
- [ ] G2.3 Tạo bề mặt một lần từ spotSeed, patternType và màu di truyền. Cắt hoa văn theo biên thân, phủ vảy mờ và dải sáng theo metallicSheen. Cache theo đặc điểm ngoại hình, giải phóng khi hết cá sử dụng.
- [ ] G2.4 Tách vây ngực, lưng và đuôi. Giữ finLength chi phối kích thước, cho đầu vây trễ pha. Thử Butterfly Koi như biến thể vây dài, chưa thêm luật lai.
- [ ] G2.5 Dùng bóng mềm lệch theo hướng sáng. Cá sâu giảm tương phản và sắc ấm. Cá lên ăn hiện rõ vảy, tránh làm thân trắng cháy sáng.
- [ ] G2.6 So A/B ba cá mẫu ở S1 và S3. Chỉ mở rộng sang Sanke, Showa, Asagi, Utsuri khi hình mới giữ dấu hiệu nhận dạng và chi phí phù hợp G0. Nếu thất bại, giữ Graphics, thử riêng texture vây.

| Cá mẫu | Điểm nhận dạng bắt buộc | Lỗi cần loại |
|---|---|---|
| Kohaku | Mảng đỏ hữu cơ trên thân trắng | Đốm trượt khi cá rẽ |
| Tancho | Dấu đỏ trên trán | Dấu lan sang mắt hoặc cổ |
| Ogon | Thân vàng kim, vảy rõ khi đổi hướng | Phủ vàng phẳng hoặc cháy trắng |

**Qua G2** khi 7 hoa văn × 3 giai đoạn lớn có ảnh đối chiếu, cùng seed giữ hoa văn sau tải lại, quay đầu không hở lưới, cá con giữ parentIds và genome. Không đưa texture vào save.

## G3 • Nước trong, ánh sáng đúng độ sâu

A2 · [CausticsLayer](../src/engine/layers/CausticsLayer.ts) · [WaterRefractionFilter](../src/engine/layers/WaterRefractionFilter.ts) · [WaterSurfaceLayer](../src/engine/layers/WaterSurfaceLayer.ts)

- [ ] G3.1 Kiểm tra bản sửa smoothstep từ G0 với hai góc nông. Thay khoảng cách đến góc cố định bằng mặt nạ G1. Giảm lưới sáng giữa hồ trước khi chỉnh màu toàn cảnh.
- [ ] G3.2 Đo độ sáng chênh lệch khi bật và tắt caustics trên nền không cá. Ở trưa quang, thử mục tiêu mức thay đổi trung bình vùng giữa ≤ 40% vùng nông và vùng nông vẫn thấy được hiệu ứng.
- [ ] G3.3 Đổi biên độ khúc xạ sang đơn vị pixel theo độ phân giải render. Thử 0, 1 và 2 px. Kiểm tra ở mép hồ, ngay dưới lá và nơi người chơi chạm. Chỉ tác động nhóm chìm.
- [ ] G3.4 Điều tiết sóng theo tốc độ và độ sâu. Tắt vệt khi cá đứng yên hoặc lặn sâu. Tái sử dụng giới hạn 110 vệt hiện tại. Ưu tiên sóng chạm và cho ăn khi mưa lớn.
- [ ] G3.5 Thử phản chiếu bóng cây ở bờ. Giảm độ sáng tại vùng có cá trắng. Khi vượt ngân sách, hạ độ phân giải lớp nước trước khi hạ độ nét cá.

**Qua G3** khi S1–S4 không thấy lưới sáng phủ giữa hồ, không méo HUD, không vệt tồn đọng sau khi cá dừng. Lưu ảnh A/B và số đo. Đây là mốc duyệt mỹ thuật trước khi mở rộng.

## G4 • Bốn buổi và thời tiết

A2, A5 · [LightingLayer](../src/engine/layers/LightingLayer.ts) · [WeatherLayer](../src/engine/ecosystem/WeatherLayer.ts)

- [ ] G4.1 Gom thông số màu nước, ánh nắng, bóng, caustics, dẫn sáng và phản chiếu vào preset dùng chung. Nội suy theo thời gian thực, chuyển tiếp thử 2–4 giây. Đổi liên tục phải bắt đầu từ màu đang hiển thị.
- [ ] G4.2 Dùng bảng dưới để duyệt cả tám tổ hợp. Mưa giảm phản chiếu nét và giảm nắng, giữ điểm sáng dẫn mắt trên đầu cá.
- [ ] G4.3 Giới hạn hạt mưa theo diện tích và preset. Tách vòng sóng mưa khỏi sự kiện cho ăn. Chế độ giảm chuyển động giảm hạt, chớp và dao động camera.

| Buổi | Quang | Mưa |
|---|---|---|
| Sáng | Sương mỏng, nắng ấm ở bờ | Sương lạnh, gợn nhỏ |
| Trưa | Ngọc bích, sỏi bắt nắng | Bóng mềm, giảm caustics |
| Hoàng hôn | Viền hổ phách một phía | Phản chiếu đồng nhạt |
| Đêm | Trăng xanh, điểm đèn ấm | Vòng mưa bạc thưa |

**Qua G4** khi phân biệt được Tancho và Ogon trong tám ảnh, chuyển nhanh qua bốn buổi không nháy trắng, đổi mưa không sinh thêm thức ăn hoặc Giọt Sương.

## G5 • Đàn cá và hệ sinh thái

A4 · [KoiManager](../src/engine/koi/KoiManager.ts) · [FoodManager](../src/engine/ecosystem/FoodManager.ts) · [PondEngine](../src/engine/PondEngine.ts)

- [ ] G5.1 So cách tránh nhau hiện tại với bán kính theo chiều dài hai cá và chênh lệch độ sâu. Thử nhóm 2–5 con lúc bơi tự do. Giảm căn hướng khi đàn quay vòng tại mép.
- [ ] G5.2 Tách bơi, thả trôi, tìm mồi, nổi lên ăn và tản ra. Cá lớn đổi hướng chậm hơn. Giới hạn lực lái và thời gian bám mục tiêu đã mất.
- [ ] G5.3 Phân bổ điểm tiếp cận quanh mồi. Giữ xử lý ăn và thưởng ở một nơi. Thử hai cá và rùa cùng đến viên cuối, xác nhận một viên chỉ bị tiêu thụ một lần.
- [ ] G5.4 Cập nhật rùa theo vùng nông, ếch theo điểm neo sen, bướm theo hoa. Cho phép tắt riêng hiệu ứng phụ trong bài đo, giữ số lượng đã mua.

**Qua G5** khi quay S2 trong 60 giây thấy ít cảnh chồng đầu kéo dài hơn 1 giây so với G0. Đếm các cặp cùng tầng sâu có khoảng cách đầu nhỏ hơn tổng bán kính đầu. S3 không kẹt bờ, không cộng thưởng trùng, vẫn chọn được cá sát mép. So cùng chuỗi thao tác ở 30 và 60 FPS.

## G6 • Giao diện và chế độ chụp

A5 · [TopBar](../src/components/TopBar.tsx) · [BottomDock](../src/components/BottomDock.tsx) · [PhotoModeOverlay](../src/components/PhotoModeOverlay.tsx) · [App](../src/App.tsx)

- [ ] G6.1 Giữ HUD kính tối, chữ sáng, vàng cho công cụ đang chọn. Tách trạng thái chọn bằng nền và biểu tượng. Dành vùng chạm tối thiểu 44 × 44 CSS px, tính safe area ở cả hai hướng.
- [ ] G6.2 Ở 360 px, ưu tiên Giọt Sương, số cá và Cho ăn. Thu gọn thời tiết và âm thanh nếu cần. Dùng nhãn truy cập cho nút chỉ có icon, focus bàn phím rõ, đóng bảng bằng Escape.
- [ ] G6.3 Khi ngắm cá, ẩn HUD và số nổi. Giữ cách hiện lại rõ ràng. Kiểm tra bấm nút hoặc đóng modal không tạo sóng hay thả mồi ngoài ý muốn.
- [ ] G6.4 So ảnh xem trước và PNG với natural, warm, nostalgia, jade. Kiểm tra màu chỉ áp dụng một lần. Thử chụp ngay sau xoay máy và khi đổi buổi.
- [ ] G6.5 Đo preserveDrawingBuffer bật và tắt với cơ chế đọc ngay sau render. Chỉ đổi mặc định nếu mọi PNG hợp lệ trên hai họ trình duyệt và có lợi ích đo được.

**Qua G6** khi thao tác đủ năm công cụ trên màn nhỏ, thoát chế độ ngắm bằng chuột, chạm và bàn phím. S6 xuất 10 ảnh liên tiếp không đen, không lẫn HUD và đúng tỷ lệ.

## G7 • Hiệu năng và phát hành

A1–A5 · [PondEngine](../src/engine/PondEngine.ts) · [store](../src/store/usePondStore.ts)

- [ ] G7.1 Đo tắt từng lớp ở S2 và S4. Xác định chi phí CPU do dựng hình, GPU do filter và bộ nhớ texture. Không cộng cơ học chi phí từng phép đo thành tổng.
- [ ] G7.2 Áp dụng ba mức dưới đây như giả thuyết ban đầu. Tự động hạ một bậc khi p95 vượt mục tiêu trong ba cửa sổ 5 giây. Chỉ tăng lại sau 30 giây ổn định dưới 80% ngân sách, bỏ mẫu lúc tab ẩn, resize và tải asset.
- [ ] G7.3 Cho phép khóa preset. Lưu tùy chọn máy riêng khỏi save v1. Không thay đổi số cá, hành vi, thời gian lớn hoặc phần thưởng theo mức đồ họa.
- [ ] G7.4 Thử mất WebGL context, tải texture lỗi, tắt shader, chuyển tab 60 giây, resize 20 lần và thay chủ đề lặp lại khi G8 có mặt. Hủy listener, ticker, filter và texture đúng chủ sở hữu.
- [ ] G7.5 Chạy build, S1–S6, đối chiếu save và phiên 10 phút. Kiểm tra số texture còn sống sau mỗi vòng, tìm mức tăng lặp lại. Báo riêng phần chưa đo được trên thiết bị thật.

| Mức | DPR tối đa đề xuất | Nước và hệ sinh thái |
|---|---:|---|
| Tiết kiệm | 1 | Bỏ khúc xạ, sáng nền tĩnh, ít hạt, giữ sóng chạm |
| Cân bằng | 1,5 | Filter nước nửa độ phân giải, vệt theo độ sâu |
| Cao | 2 | Chi tiết bờ cao, khúc xạ và phản chiếu đầy đủ |

**Qua G7** khi đạt ngân sách G0 ở mức đã công bố cho từng máy, không tăng đều tài nguyên qua các vòng lặp, save và PNG hợp lệ. Nếu không đạt, ghi rõ cảnh và cấu hình, hạ lớp gây chậm rồi đo lại. Không công bố số FPS suy từ cấu hình.

**Quay lui** — Tách cờ renderer cá, nước và bờ mới. Khi shader lỗi, tắt riêng filter. Khi Mesh lỗi, dùng Graphics với cùng genome. Khi asset lỗi, dùng nền thủ tục có sẵn. Nếu dữ liệu cũ thay đổi ngoài dự kiến, dừng phát hành, quay lại bản đã kiểm chứng và kiểm tra trên bản sao save.

## G8 • Mở rộng chủ đề có kiểm soát

- [ ] G8.1 Tạo manifest gồm id, phiên bản, đường dẫn atlas, vùng nông, điểm neo, bảng màu bốn buổi, biến thể mưa và fallback. Chỉ tải chủ đề đang dùng. Giữ cảnh hiện tại đến khi tài nguyên mới sẵn sàng.
- [ ] G8.2 Làm Lotus Sanctuary trước để thử cách tái sử dụng sen và vùng nước. Đổi Zen Garden → Lotus → Zen Garden 10 lần. Không nhân đôi texture, mất cá hoặc đặt lại trang trí.
- [ ] G8.3 Mở rộng lần lượt Bamboo Forest với bóng trúc, Moonlight Pond với đom đóm, Autumn Serenity với lá phong, Snow Garden với băng ven bờ, Celestial Pond với điểm sáng huyền ảo. Mỗi chủ đề phải qua S2, S4 và S6.
- [ ] G8.4 Nếu thêm hoa văn di truyền, cập nhật kiểu dữ liệu, sinh giống, lai, bộ sưu tập và đọc save cũ trong cùng đợt. Chỉ mở khóa sau khi xác nhận cá cũ giữ nguyên màu và phả hệ.

### Ngân sách mỹ thuật dài hạn

| Nhóm | Mục tiêu | Cách tái sử dụng |
|---|---:|---|
| Mẫu Koi | 16 | Ưu tiên 7 hoa văn hiện có, duyệt mẫu mới riêng |
| Mặt nạ hoa văn | 48 | Phối màu theo genome |
| Vây và đuôi | 12 | Dùng chung xương và UV |
| Đá | 24 | Ghép thành cụm theo chủ đề |
| Hoa sen | 12 | Nụ, hé, nở |
| Lá sen | 16 | Kích thước, gân, mép khuyết |
| Cây bờ | 20 | Tách lớp bóng |
| Rong | 12 | Giảm chi tiết theo độ sâu |
| Sinh vật phụ | 12 | Tái sử dụng hành vi |
| Hiệu ứng nước | 16 | Bao gồm cấu hình shader và hạt |
| **Tổng** | **188** | Gồm mẫu và biến thể, không yêu cầu 188 PNG |

Mỗi tài nguyên có mã định danh, kích thước gốc, điểm neo, quyền sử dụng, mức chất lượng và nơi dùng. Kiểm tra viền alpha trên nền sáng lẫn tối. Chia atlas theo vòng đời tải. Không đưa cả bộ chủ đề vào lần mở hồ đầu tiên.

## Phiếu nghiệm thu dùng cho từng thay đổi

| Trường | Nội dung cần ghi |
|---|---|
| Phạm vi | Mã G, mã A, commit trước và sau, cờ bật thử |
| Môi trường | Thiết bị, GPU, hệ điều hành, trình duyệt, DPR, preset |
| Bằng chứng | Cảnh, seed, ảnh cùng thời điểm, video khi đánh giá chuyển động |
| Hiệu năng | p95 trước/sau, lần xấu nhất, số texture, thời lượng |
| Hồi quy | Build, save v1, nhận diện cá, cho ăn, PNG, xoay màn hình |
| Kết luận | Đạt, cần sửa hoặc chưa đo. Ghi lỗi còn lại và cách quay lui |
