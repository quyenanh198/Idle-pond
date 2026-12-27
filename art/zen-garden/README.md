# Idle Pond • Zen Garden 1.0

**Bàn giao mỹ thuật ART-01–10 cho Antigravity** · [Roadmap](../../docs/GRAPHICS_ROADMAP.md) · [Manifest](manifest.json)

![Bản ghép tĩnh desktop](desktop.webp)

[Điện thoại 390 × 844](mobile.webp) · [Sáu bảng giao diện](panels.webp) · [Nền trống để ghép lớp](bed.webp)

Ảnh trên là bản ghép từ tài nguyên trong thư mục này. Mục tiêu là làm rõ từng cá thể trên nền nước trầm. Các ảnh minh họa chưa đi qua renderer trong game. Trạng thái tích hợp, hiệu năng, dao động vây và kiểm thử thiết bị còn mở.

## Chọn cách dựng hồ

- Hồ có trang trí thay đổi theo save dùng **bed.webp** làm đáy. Đặt rong dưới nước, ánh sáng vùng nông, bóng cá, cá, gợn nước, lá và hoa, sinh vật nổi, bờ, bướm, cuối cùng HUD. Tách bóng mềm khỏi lớp cá để thay độ sâu. Hạn chế dùng khúc xạ trên phần đá khô.
- Bảy cảnh ART-10 là ảnh nền tĩnh đã có bờ và ánh sáng. Dùng làm mẫu màu, xem trước chủ đề hoặc nền đơn giản. Không chồng thêm cụm sen mặc định đúng chỗ sen có sẵn. Không dùng desktop.webp, mobile.webp hay panels.webp làm texture hồ.
- Màn ngang dành hai góc trên trái và dưới phải cho cụm sen. Thử rock-03, rock-08, rock-15, rock-21, pad-02, pad-06, pad-10, lotus-04, lotus-11, fern-01 và fern-03 trước. Chừa khoảng thoáng cho đàn cá. Màn dọc bố trí lại cụm theo cạnh ngắn. Bản mẫu dọc đảo trục ảnh nền để giữ hai góc. Với cảnh có đèn hoặc trăng nên đặt lại từng lớp để giữ hướng sáng.

## Đọc atlas

Tất cả đường dẫn trong manifest tính từ thư mục này. Mỗi sheet có kích thước pixel gốc, SHA-256 và danh sách frames. Cắt theo frame [x, y, rộng, cao] từ góc trên trái. Điểm neo [u, v] trong miền 0–1 tính trên phần đã cắt. Không chia đều atlas vì ô đã được thu theo nội dung. Dùng alpha thẳng từ file, chỉ nhân alpha một lần khi đưa lên GPU. Các khung WebP có viền đệm. Mặt nạ và icon dùng alpha của PNG. Chỉ tải atlas cần cho cảnh hiện tại.

| Mã | Tài nguyên | Số mẫu | Cách sử dụng |
|---|---|---:|---|
| ART-01 | [Đá](rock.webp) | 24 | 01–06 đá phiến, 07–12 đá ướt, 13–18 rêu khe, 19–24 rêu dày |
| ART-02 | [Sen](lotus.webp) | 28 | 12 hoa theo 3 màu × 4 độ nở, 16 lá. Đặt hoa độc lập trên lá |
| ART-03 | [Cây bờ](plants.webp) và [rong](weed.webp) | 32 | 4 mẫu mỗi loại dương xỉ, phong, trúc, cỏ, rêu và 12 cụm chìm |
| ART-04 | [Koi](koi.webp) | 16 | Hình toàn thân hướng lên, dùng làm mẫu và ảnh bộ sưu tập |
| ART-05 | [Mặt nạ](masks.png) | 48 | 3 biến thể mỗi mẫu Koi, 256 × 96 px, đầu trái |
| ART-06 | [Vây](fins.webp) | 12 | 4 đuôi ngọc, 4 vây ngực phải, 4 đuôi vàng. Lật vây ngực cho bên trái |
| ART-07 | [Sinh vật](life.webp) | 12 | 4 rùa, 4 ếch, 4 bướm. Mai trang trí là phong cách chủ ý |
| ART-08 | [Nước](water.png) | 16 | Mỗi loại 4 mẫu gồm vòng sóng, đuôi sóng, đốm sáng, giọt mưa |
| ART-09 | [Biểu tượng](icons.png) | 20 | Trắng đơn sắc 96 px, nhuộm theo trạng thái |
| ART-10 | Bảng chủ đề bên dưới | 7 | Từng nền riêng, không chứa HUD hoặc đàn cá |

## Ghép cá và ánh nước

1. Duyệt Kohaku, Tancho, Ogon trước. Giữ bảy kiểu hiện có gồm kohaku, tancho, ogon, sanke, showa, asagi, utsuri. Chín kiểu còn lại là mẫu thẩm mỹ. Không chuyển chúng thành kiểu gene mới. Hình toàn thân có sẵn vây, không ghép thêm vây lên hình này.
2. Với Mesh, dùng thân và bảng màu hiện có. Chọn hậu tố 1–3 ổn định theo spotSeed. Mặt nạ là lớp độc lập trong không gian thân, không phải bản sao pixel của ảnh toàn thân. Ánh xạ mõm sang trái và cuống đuôi sang phải. Cắt theo biên thân trước khi phối. usage pigment điều khiển màu phụ, giữ màu nhấn của genome cho mẫu đa sắc. usage sheen chỉ điều khiển ánh kim. Duy trì dấu tròn của Tancho.
3. Neo vây dưới thân, xoay theo tiếp tuyến xương. Ép nhẹ độ trong về đầu mút, giữ vệt tia ở gốc. Bóng thử màu #031D26 ở 20–30%, lệch 6 × 10 px và mờ 4–8 px với thân 100 px. Duyệt lại khi cá lặn.
4. Sóng đuôi đặt ở cuống đuôi, kéo về sau. Chọn một mẫu theo cường độ, không phát bốn mẫu như bốn frame liên tiếp. Thử alpha 0,18–0,35 trên nền tối. Đốm sáng dùng lớp cộng sáng tiết chế, tránh mắt và trán cá. Tắt vệt khi cá dừng hoặc lặn sâu.

## Giao diện

![Mẫu bảng điều khiển](panels.webp)

HUD nền #062C30 khoảng 91%, chữ #FBFAF2, nhấn #FFDA88, Giọt Sương #83EFDB. Dùng biểu tượng cỡ 20–24 px trong vùng chạm tối thiểu 44 × 44 CSS px. Giữ nhãn tiếng Việt thật và thông số động từ game. Bảng mẫu chỉ thể hiện bố cục, không đặt lại giá, trạng thái hay quy tắc mua. Tách nút ẩn và hiện HUD. Kiểm tra tương phản trên cả bờ tuyết và vùng đêm.

## Bảy nền chủ đề

| Nền | Điểm nhấn |
|---|---|
| [Zen Garden](bg0.webp) | Phong đỏ, ngọc bích, sen hồng |
| [Lotus Sanctuary](bg1.webp) | Sen, sương sớm và nước xanh bạc hà |
| [Bamboo Forest](bg2.webp) | Lá trúc, bóng râm và nắng chéo |
| [Moonlight Pond](bg3.webp) | Trăng, đèn đá và đom đóm |
| [Autumn Serenity](bg4.webp) | Phong cam và đồng |
| [Snow Garden](bg5.webp) | Băng mỏng, tuyết và hoa mận |
| [Celestial Pond](bg6.webp) | Tử đằng, sen lam và ánh sao |

## Phiếu bàn giao

Đã đối chiếu 188 khung ART-01–08 và 20 icon theo ID, giới hạn atlas, alpha, nội dung trùng và giao nhau giữa khung. Đã xem bản ghép tĩnh ngang 8 cá và dọc 5 cá. Nguồn hình là minh họa tạo cho Idle Pond theo mẫu Zen Garden, kết hợp các bản vẽ mặt nạ, hiệu ứng và icon dành riêng cho bộ này.

Antigravity tiếp tục từ G0–G3. Đề nghị gửi cùng commit ảnh S1 ba cá, S2 đủ 18 cá và trang trí tối đa trên hai hướng, S3 lúc ăn, S4 mưa đêm, video quay đầu và p95. Kiểm tra viền sáng trên nền tối, dấu trán, râu, gốc vây, phân bố đàn và vị trí bóng. Chỉ cập nhật trạng thái duyệt trong game sau khi có bằng chứng.
