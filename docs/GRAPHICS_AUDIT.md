# Idle Pond • Audit đồ họa

Ngày 26/12/2026 · [Mốc mã nguồn bba5b76](https://github.com/quyenanh198/Idle-pond/tree/bba5b762f1f0816b33fd52db553800fc7df1ea22) · [Kế hoạch G0–G8](GRAPHICS_ROADMAP.md)

## Quyết định mỹ thuật

Chọn **Zen Garden 2.5D bán hiện thực**, nhìn thẳng từ trên xuống. Người chơi cần nhận ra cá mình nuôi, kể cả khi đàn 18 con cùng bơi. Giữ khoảng 70–80% diện tích hồ thoáng. Nước sâu xanh ngọc sẫm, vùng nông sáng hơn, cá trắng đỏ và vàng tạo điểm nhìn. Gom sen hồng, đá rêu và dương xỉ thành hai cụm lệch nhau. Dành hai góc còn lại cho ánh nắng và sỏi ngập nước.

Mẫu đối chiếu là ảnh gốc 1280 × 760 và concept *Tranquil koi pond garden.png* trong cuộc trao đổi. Ảnh concept thể hiện hướng mỹ thuật. Khi đối chiếu gameplay, phải giữ cá, rùa, ếch, bướm và đồ trang trí người chơi đã mua. Không dùng ảnh có sẵn cá hoặc giao diện làm nền.

## Phạm vi và độ tin cậy

Lần đầu đánh giá ảnh gốc và mã nguồn. Lần cập nhật kiểm tra tĩnh bản bba5b76. Bản này đã thay đổi chín tệp đồ họa. Chưa có ảnh chạy thật, kết quả build, FPS hoặc bộ nhớ của bản mới. Điểm dưới đây là nhận xét thẩm mỹ ban đầu và đích tham khảo. Dùng ma trận G0 để đánh giá lại trước khi quyết định đầu tư.

| Hạng mục | Điểm ban đầu /10 | Đích /10 | Dấu hiệu cần kiểm tra |
|---|---:|---:|---|
| Tổng thể | 5,5 | 9 | Mắt nhìn đàn cá trước khi thấy hiệu ứng nước |
| Koi | 5 | 9,5 | Nhận ra giống, dáng vây, mảng màu khi bơi |
| Nước | 6 | 9,5 | Ánh sáng đứt đoạn ở bờ, giữa hồ yên |
| Đáy hồ | 5 | 9 | Đọc được độ sâu, đá không lặp đều |
| Thực vật | 4 | 9 | Hoa có lớp cánh, cụm lá có khoảng hở |
| Ánh sáng | 6 | 9,5 | Giữ màu đặc trưng của cá qua bốn buổi |
| Chuyển động | 6 | 9 | Ước tính từ thuật toán, cần xem video |
| Giao diện | 7 | 9 | Dễ thao tác một tay, ảnh xuất sạch |

## Kết quả theo mức ưu tiên

### A1 · P0 · Làm rõ đàn cá

Ảnh gốc có nhiều cá chồng thân. Đuôi trắng và mảng màu phẳng khiến cá nhỏ khó phân biệt. [KoiEntity](../src/engine/koi/KoiEntity.ts) đã tăng từ 12 lên 14 đoạn, thêm chi tiết vây. Mỗi lượt render vẫn xóa và dựng lại bốn nhóm Graphics gồm thân, vây, điểm sáng và bóng. Đây là chi phí cần đo trước khi thay renderer.

- Thử trước Kohaku, Tancho và Ogon. Kiểm tra biên mảng đỏ, đốm trán và ánh kim khi thân cong.
- Giữ chuyển động theo xương. Sinh bề mặt từ genome và spotSeed, uốn bề mặt theo Mesh. Tránh dùng ảnh cá nguyên con cố định vì làm mất đặc điểm lai.
- So cùng cá, cùng góc và cùng ánh sáng. Nếu Mesh không cải thiện độ rõ hoặc vượt ngân sách, giữ Graphics và chỉ thay vật liệu vây.

### A2 · P0 · Kiểm soát ánh sáng dưới nước

Ảnh cũ có lưới sáng nổi khắp hồ. [CausticsLayer](../src/engine/layers/CausticsLayer.ts) hiện tăng sáng góc trên phải và dưới trái. Hệ số trưa 0,68 được nhân với cường độ theo vùng 0,14–1,12. Đề xuất cũ giảm 0,44 xuống 0,12–0,18 đã hết phù hợp.

Hai lệnh smoothstep đang truyền ngưỡng cao trước ngưỡng thấp. Chuẩn hóa thành `1.0 - smoothstep(0.06, 0.56, dTR)` và `1.0 - smoothstep(0.05, 0.52, dBL)`. Chụp đối chiếu trên hai GPU trước khi chỉnh cường độ. Khi đổi bố cục bờ, mặt nạ sáng phải đi theo vùng nông.

[PondEngine](../src/engine/PondEngine.ts) đã gom nền, caustics, bóng và cá vào nhóm khúc xạ. [WaterSurfaceLayer](../src/engine/layers/WaterSurfaceLayer.ts) đã có sóng đuôi, lá trôi và mây. Kiểm tra mép vây khi ăn, vệt sóng khi lặn và độ khớp giữa vị trí chạm với cá sau khúc xạ.

### A3 · P0 · Bố cục và độ sắc nét

[RiverbedLayer](../src/engine/layers/RiverbedLayer.ts) hiện giới hạn cạnh dài texture ở 1.600 px, trước đây là 1.440 px. Đá rêu và bóng cây đã có. [ShorelineLayer](../src/engine/ecosystem/ShorelineLayer.ts) có dương xỉ và lá phong. [LotusLayer](../src/engine/ecosystem/LotusLayer.ts) dùng cụm tọa độ định sẵn.

- Kiểm tra nền trên màn hình lớn ở tỷ lệ thật. Ưu tiên chi tiết cục bộ cho đá gần bờ thay vì tăng toàn bộ texture lên 4K.
- Kiểm tra hồ dọc với trang trí tối đa. Gom cụm, thay kích thước và hướng lá, giữ điểm đậu của ếch khi xoay màn hình.

### A4 · P1 · Chuyển động và chiều sâu

[KoiManager](../src/engine/koi/KoiManager.ts) tách đàn dưới 88 px và căn hướng dưới 190 px. Khoảng cách cố định không phản ánh khác biệt giữa cá con, cá trưởng thành và vây dài. Thử khoảng tránh theo chiều dài thân, nhường đường khi cùng tầng sâu và giảm lực hút khi nhiều cá đến cùng viên thức ăn. Theo dõi cả số lần ăn thành công để tránh thay đổi kinh tế game.

### A5 · P1 · Giao diện, ảnh chụp và hiệu năng

- [TopBar](../src/components/TopBar.tsx) và [BottomDock](../src/components/BottomDock.tsx) đã thu gọn nhãn trên màn hình nhỏ. Kiểm tra vùng chạm, độ tương phản trên nền sáng và khả năng tìm nút hiện lại HUD.
- [PhotoModeOverlay](../src/components/PhotoModeOverlay.tsx) xuất PNG qua canvas và bộ lọc màu. Engine bật preserveDrawingBuffer và giới hạn DPR ở 2. Thử chụp theo yêu cầu trước khi đổi cờ này. Kiểm tra ảnh đen, lệch màu và lọt HUD.
- [Store](../src/store/usePondStore.ts) lưu idle-pond-save-v1, tối đa 18 cá. [Kiểu dữ liệu](../src/engine/types.ts) có 7 hoa văn, 3 giai đoạn lớn, 4 buổi, 2 thời tiết và 4 bộ lọc ảnh. Đây là phạm vi hồi quy tối thiểu.

## Chọn công nghệ

| Phương án | Lợi thế | Đánh đổi | Quyết định |
|---|---|---|---|
| Graphics hiện tại | Có sẵn, dễ duy trì | Dựng lại hình từng khung | Giữ làm đối chứng và dự phòng |
| Sprite tĩnh | Dễ kiểm soát nét vẽ | Khó giữ độ uốn và biến thể di truyền | Dùng cho đá, lá và vật trang trí |
| Texture + Mesh + shader | Giữ chuyển động, tùy biến vật liệu | Cần kiểm tra UV và bộ nhớ | Thử nghiệm G2 |
| 3D toàn cảnh | Linh hoạt góc máy | Tăng chi phí art và chuyển đổi | Hoãn khi camera còn cố định |

Giữ PixiJS 8, React 19 và Zustand 5. Ưu tiên đo bản mới, sửa mặt nạ sáng, thử ba cá mẫu rồi mới sản xuất hàng loạt. Chỉ công nhận cải thiện khi có ảnh trước/sau và số đo cùng thiết bị.
