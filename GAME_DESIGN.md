# Game Design Document (GDD) — Language Learning Minigame Hub

> **Mục đích file:** Tài liệu sống (living document) lưu lại toàn bộ ý tưởng, quyết định thiết kế và kiến trúc kỹ thuật để team (User + AI) tiếp tục phát triển mà không bị mất ngữ cảnh.
> **Trạng thái:** Đã chốt thiết kế cốt lõi (GDD v1.0) — Sẵn sàng sang giai đoạn dựng khung Web App trên `localhost` khi người dùng xác nhận.

---

## 1. Tầm nhìn & Mục tiêu
- **Đối tượng mục tiêu:** Trẻ em học ngoại ngữ (tiếng Anh và có thể mở rộng sang nhiều ngôn ngữ khác).
- **Giá trị cốt lõi:** Biến việc học từ vựng/chính tả thành trò chơi vui nhộn, trực quan (hình ảnh + chữ + phát âm), giảm áp lực sai sót nhờ cơ chế phản hồi thân thiện, không áp lực thời gian thực.
- **Chiến lược phát triển:** Xây dựng theo hướng **nền tảng gồm nhiều Minigame tích hợp**, dùng chung một lõi dữ liệu bài học (Lesson Pack) và linh vật (Mascot) đại diện.
- **Nền tảng thử nghiệm (MVP):** **Web App chạy trên `localhost`** (React + TypeScript + Vite) để giáo viên/developer dễ thử nghiệm, nạp CSV và mở rộng nhiều minigame.

---

## 2. Kiến trúc hướng Minigame Hub & Công nghệ Web

### 2.1. Stack công nghệ (đã chốt)
- **Frontend:** React + TypeScript + Vite (chạy trên `localhost`, dễ tách module minigame, dễ làm UI chọn CSV/thư mục, animation mượt trên HTML/CSS/SVG).
- **Cấu trúc thư mục dự kiến:**
  ```text
  src/
  ├── core/
  │   ├── csv/           # Bộ đọc & Converter CSV -> LessonPack chuẩn
  │   ├── matching/      # Exact & Near Match (Damerau-Levenshtein >= 4 ký tự)
  │   ├── audio/         # Phát file audio hoặc fallback Text-to-Speech (TTS)
  │   ├── mascot/        # Cây Signature Mascot (dùng chung toàn Hub)
  │   └── types/         # Interface chung: LessonPack, MinigameProps, DifficultyConfig
  ├── hub/               # Màn hình chính chọn Minigame, nạp CSV, chọn số lượng từ
  └── minigames/
      ├── word-defense/  # Minigame 1: PvZ gõ từ (MVP)
      └── listen-pick/   # Minigame 2 (sắp tới): Nghe âm chọn hình
  ```

### 2.2. Các Minigame trong lộ trình
- **Minigame 1 (MVP): *Word Defense*** — Lấy cảm hứng từ *Plants vs. Zombies*, nhìn hình trên đầu zombie -> gõ từ/cụm từ để bắn.
- **Minigame 2 (Giai đoạn tiếp theo): *Nghe âm chọn hình (Listen & Pick)*** — Dùng chung `LessonPack`, phát âm thanh (audio/TTS) để trẻ nghe và chọn đúng hình ảnh tương ứng.

---

## 3. Thiết kế chi tiết Minigame 1: Word Defense (Lấy cảm hứng PvZ)

### 3.1. Bố cục sân chơi (Map PvZ trực quan)
- **Map sân vườn phong cách Plants vs. Zombies:** Ngôi nhà & bậc thềm cửa gỗ bên trái, hàng rào trắng + bụi cây phía trên, vỉa hè bên phải nơi zombie đi vào.
- **Tổng thể 5 hàng ngang** trên sân:
  - **2 hàng ngoài cùng (hàng trên cùng & hàng dưới cùng):** Là **đất** (chưa trồng cỏ, mang tính trang trí/giữ bản sắc PvZ).
  - **3 hàng cỏ ở giữa (3 × 8 ô):** Thảm cỏ caro hoạt động chính nơi zombie xuất hiện và tiến về phía ngôi nhà/cây.
- **Vị trí cây:** 1 cây duy nhất (kích thước gọn vừa ô) đứng ở **ô chính giữa gần nhà nhất** (hàng cỏ giữa, sát cửa nhà) và ném đạn bắp cải theo quỹ đạo vòng cung tới đúng zombie đang target ở bất kỳ hàng nào trong 3 hàng cỏ.
- **Hướng dẫn mở màn dạng nhiều slide song ngữ:** Khi bắt đầu ván chơi, hiển thị lần lượt nhiều slide ngắn kèm ví dụ minh họa (**tiếng Anh chữ lớn** ở trên, **tiếng Việt chữ nhỏ** ở dưới); đến slide cuối cùng mới hiện nút **Play!** để học viên dễ đọc hiểu trước khi vào chơi.

### 3.2. Nhân vật chính (1 Cây duy nhất — Cây Bắp Cải Signature)
- **Tạo hình (Giai đoạn đầu):** **Cây Bắp Cải (phong cách Cabbage-pult)** dễ thương đeo kính tri thức, có cuống lá máy bắn đá ném bắp cải nhỏ bay vòng cung vào zombie (về sau có thể mở rộng thêm trang phục/skin hoặc nâng cấp cây).
- **Phản hồi bằng hiệu ứng chữ (Floating Feedback Text):**
  - Khi bắn trúng / kết liễu zombie: Hiện chữ khen thưởng tích cực như `"Great!"`, `"Good job!"`, ...
  - Khi bắn gần đúng: Hiện chữ khích lệ như `"Try it!"`, `"Almost!"`, ...
- **Hành vi khi thua:** Khi zombie tiến vào vùng nguy hiểm gần cây (vạch giới hạn trước nhà), **cây đạp cửa chạy thẳng vào nhà** và chuyển sang màn hình tính điểm (hài hước, thân thiện với trẻ em).

### 3.3. Kẻ địch & Nhịp Spawn theo giai đoạn (Pacing)
- **Tạo hình (Giai đoạn đầu):** Sử dụng **Zombie cơ bản cấp thấp nhất** (phong cách Browncoat áo vest nâu + cà vạt đỏ hoạt hình thân thiện, hài hước cho trẻ em).
- **Hiển thị & Quy tắc mỗi hàng 1 zombie:** Zombie xuất hiện trên 3 hàng cỏ (3×8), mỗi zombie có **1 loại đồ vật ở trên đầu** tương ứng với từ/cụm từ trong danh sách đã random của ván. **Mỗi hàng cỏ chỉ được tối đa 1 zombie đứng tại cùng một thời điểm** (không đứng chung hàng để tránh che khuất tầm nhìn của người chơi).
- **Nhịp Spawn tăng dần (1 -> 2 -> 3):**
  - **Đầu ván:** Có **1 zombie** trên sân (giúp trẻ làm quen nhẹ nhàng).
  - **Giữa ván:** Tăng lên **2 zombie** cùng lúc trên sân.
  - **Gần cuối ván:** Tăng lên **3 zombie** cùng lúc trên sân (tạo cao trào).
  - **Quy tắc duy trì:** Cứ hạ gục 1 zombie thì sinh thêm zombie mới từ hàng đợi từ vựng còn lại (cho tới khi đạt giới hạn của giai đoạn hiện tại và hết danh sách từ của ván).
  - **Mở rộng tương lai:** Thiết kế thông số qua `DifficultyConfig` để dễ bổ sung các chế độ **Dễ / Trung bình / Khó** (điều chỉnh số zombie tối đa mỗi giai đoạn, số lần trượt tối đa, độ dài từ...).
- **Cơ chế di chuyển theo lượt hành động (Turn/Shot-based Movement):**
  - Zombie **không tự trôi liên tục** theo thời gian thực.
  - Khi người chơi xác nhận (bắn) 1 từ hoặc cụm từ đi:
    - Nếu bắn **trượt** hoặc **gần đúng**: Tất cả zombie trên sân **tiến lên 1 ô**.
    - Nếu bắn **trúng (100%)**: Tất cả zombie còn lại **dừng lại** (không tiến lên ở lượt này).
- **Hành vi khi bị hạ gục:** Zombie **chạy lùi nhanh về phía sau** (rút lui khỏi màn hình).

### 3.4. Nhắm mục tiêu (Targeting), Phát âm mặc định & Hiệu ứng
- **Cơ chế chính:** Người chơi **click chuột trực tiếp vào zombie** (hoặc dùng phím tắt `Tab` / `↑ ↓`) để đổi mục tiêu nhanh mà không cần nhấc tay khỏi bàn phím.
- **Tự động phát âm tiếng Anh (mặc định):** Khi bắt đầu target vào zombie (vào trận, vừa tiêu diệt xong mục tiêu cũ hoặc click/chuyển zombie), hệ thống **tự động phát âm từ tiếng Anh** của zombie mới; **không hiển thị gợi ý nghĩa tiếng Việt** trong lúc đang chơi.
- **Cảnh báo nguy hiểm & SFX:** Khi zombie tiến tới ô sát vạch đỏ (`col = 1`), hiện cảnh báo `"Watch out! ⚠️"` và nhấp nháy vạch đỏ; toàn bộ thao tác ném, trúng, combo, trượt, thắng, chạy vô nhà đều có âm thanh SFX (Web Audio API).
- Hiển thị vòng tròn/tia ngắm rõ nét ở zombie đang được target; tự động chuyển target sang zombie khác sau khi zombie hiện tại bị hạ.

### 3.5. Thanh nhập từ & Logic Sát thương (Đúng / Gần đúng / Sai)

Người chơi gõ từ hoặc cụm từ vào thanh nhập từ và xác nhận bắn vào zombie đang được target:

| Trạng thái | Điều kiện | Sát thương, Hiệu ứng & Di chuyển |
| :--- | :--- | :--- |
| **Đúng (100% Exact Match)** | Khớp hoàn toàn với đáp án của zombie đang target | - Đạn bắn trúng -> **Hạ gục zombie** (zombie chạy lùi nhanh về sau).<br>- Hiện chữ `"Great!"`, `"Good job!"`...<br>- Các zombie còn lại **dừng lại** (không tiến). |
| **Gần đúng (Near Match)** | **Chỉ áp dụng với từ hoặc cụm từ có từ 4 chữ cái trở lên**:<br>- 4–6 chữ cái: sai tối đa **1 ký tự**.<br>- ≥ 7 chữ cái: sai tối đa **2 ký tự**. | - Lần 1: **Trừ 50% máu** của zombie + hiện chữ khích lệ (`"Try it!"`...).<br>- Lần 2 liên tiếp (gần đúng): **Để lại 1 chút máu**, **zombie nhấp nháy** và mở khóa gợi ý mặt chữ tiếng Anh (VD: `a _ _ _ e`) để trẻ tự sửa đúng ở phát cuối.<br>- Tất cả zombie **tiến lên 1 ô**. |
| **Sai (Miss)** | Không khớp (hoặc từ ≤ 3 chữ cái nhưng gõ sai) | - Đạn **bắn trượt**, zombie không mất máu.<br>- Tất cả zombie **tiến lên 1 ô**. |

> *Ghi chú thuật toán Near Match:* Dùng khoảng cách chỉnh sửa (Damerau-Levenshtein) trên chuỗi đã chuẩn hóa (bỏ khoảng trắng thừa đầu/cuối, gom khoảng trắng giữa các từ trong cụm từ), xử lý tốt cả thiếu chữ, thừa chữ, sai chữ và gõ đảo 2 chữ cái liền kề.

### 3.6. Điều kiện Thắng, Chọn số lượng từ & Tính điểm
- **Chọn số lượng từ mỗi ván:**
  - File CSV của giáo viên có thể chứa ngân hàng từ lớn (ví dụ 40 từ).
  - Trước khi bắt đầu ván, giáo viên/người chơi chọn **số lượng từ cho ván đó** (ví dụ 10 từ) -> Minigame tự động **random không trùng lặp** số từ tương ứng từ Lesson Pack.
- **Điều kiện Thắng (Victory):** Hạ gục hết toàn bộ danh sách từ đã random cho ván đó trước khi có zombie nào đi tới vạch làm cây đạp cửa chạy vào nhà.
- **Tính điểm, Combo & Độ khó:**
  - **Đúng 100%:** `+120` điểm (lần đầu) hoặc `+80` điểm (nếu zombie đã bị bắn gần đúng trước đó).
  - **Combo đẩy lùi (Streak Bonus):** Đúng 100% liên tiếp đủ ngưỡng (`3` lần ở Dễ/Tiêu chuẩn, `4` lần ở Thử thách) -> thưởng `+60` điểm và **đẩy toàn bộ zombie trên sân lùi lại 1 ô**.
  - **Trừ điểm theo độ khó:** Gần đúng (`0` ở Dễ, `-15` ở Tiêu chuẩn, `-25` ở Thử thách); Sai (`-10` ở Dễ, `-30` ở Tiêu chuẩn, `-50` ở Thử thách). Điểm tổng tối thiểu giữ ở `0`.
  - Hiển thị tổng kết điểm & danh sách từ cần ôn lại kèm nút `🔊 Listen` ngay trên bảng kết quả.

---

## 4. Công cụ Dữ liệu cho Giáo viên & Developer (CSV Pipeline)

- **Đầu vào cho giáo viên:**
  - Sử dụng file **CSV** (tạo/chỉnh sửa bằng Excel hoặc Google Sheets).
  - Giao diện hỗ trợ **nút chọn thư mục bài học / file CSV** (phối hợp **Cách A + Cách C**):
    - **Chọn thư mục bài học (Cách A):** Thư mục gồm 1 file `.csv` + các file ảnh nội bộ (`apple.png`, `cat.png`...).
    - **Hỗ trợ URL ảnh trong CSV (Cách C):** Cột `image` chấp nhận cả tên file ảnh nội bộ lẫn link URL ảnh trực tiếp.
  - Kèm sẵn bộ bài học mẫu mặc định để vào chơi thử ngay trên `localhost`.
- **Lớp trung gian (Converter / Pre-processor):**
  - Khi khởi tạo game hoặc nạp CSV, **Converter** đọc CSV, kiểm tra lỗi (thiếu ảnh, dòng trống, định dạng UTF-8), chuẩn hóa dữ liệu và chuyển sang cấu trúc dữ liệu chuẩn (`LessonPack`) cho toàn bộ Minigame Hub dùng chung.

### Cấu trúc cột chuẩn đề xuất cho file CSV
| Cột | Bắt buộc | Ví dụ | Ghi chú |
| :--- | :---: | :--- | :--- |
| `word` | Có | `apple` hoặc `ice cream` | Từ hoặc cụm từ cần học |
| `image` | Có | `apple.png` hoặc `https://...` | Tên file ảnh trong thư mục hoặc link URL |
| `language` | Tùy chọn | `en` / `vi` / `ja` | Ngôn ngữ để đọc TTS & xử lý chuẩn hóa |
| `accepted_answers` | Tùy chọn | `an apple\|red apple` | Các đáp án đúng khác (phân cách bởi `\|`) |
| `audio` | Tùy chọn | `apple.mp3` | File ghi âm riêng (nếu trống sẽ dùng TTS) |
| `hint` | Tùy chọn | `quả táo` | Nghĩa tiếng Việt hoặc gợi ý |

---

## 5. Hỗ trợ Đa ngôn ngữ (English & Other Languages)
- Hỗ trợ UTF-8 toàn diện cho file CSV và thanh nhập từ.
- Sử dụng nút xác nhận bắn (`Enter` / nút Bắn) để tương thích hoàn toàn với các bộ gõ tiếng Việt (Telex/VNI) và ngôn ngữ khác (IME) mà không bắt lỗi khi trẻ đang gõ dở dấu.

---

## 6. Nhật ký Quyết định (Decision Log — GDD v1.0)

- [x] Cảm hứng PvZ, 1 cây duy nhất (Kiểu 1: Cây mầm/hoa hướng dương đeo kính tri thức, miệng loa thổi hạt ánh sáng) + nhiều zombie mang đồ vật trên đầu.
- [x] **Bố cục sân PvZ:** Tổng 5 hàng — **3 hàng cỏ giữa (3 × 8 ô)** hoạt động, **2 hàng ngoài cùng là đất**.
- [x] **Nhịp Spawn theo giai đoạn:** Đầu ván 1 zombie -> giữa ván 2 -> gần cuối 3; hạ 1 ra 1; cấu trúc sẵn `DifficultyConfig` để mở rộng mức Dễ/Trung bình/Khó.
- [x] Phản hồi cây bằng chữ khen/khích lệ (`"Great!"`, `"Good job!"`, `"Try it!"`...).
- [x] Zombie bị hạ thì **chạy lùi nhanh về sau**.
- [x] **Di chuyển theo lượt bắn:** Bắn trượt hoặc gần đúng -> tất cả zombie tiến 1 ô; bắn trúng (100%) -> tất cả zombie dừng lại.
- [x] **Thua cuộc:** Zombie tới vạch gần cây -> **cây đạp cửa chạy thẳng vào nhà** và tính điểm.
- [x] **Thắng cuộc & Random từ:** Chọn số từ mỗi ván (VD: random 10 từ từ CSV 40 từ) -> thắng khi hạ hết list từ đã random.
- [x] **Target:** Click chuột vào zombie để chọn mục tiêu.
- [x] **Logic gần đúng:** Chỉ áp dụng cho từ/cụm từ **≥ 4 chữ cái** (4–6 ký tự: sai tối đa 1; ≥ 7 ký tự: sai tối đa 2). Lần 1 trừ 50% máu; lần 2 liên tiếp giữ lại 1 chút máu và **zombie nhấp nháy** để báo hiệu.
- [x] **Dữ liệu giáo viên:** Nạp qua giao diện (chọn thư mục CSV + ảnh nội bộ, hoặc chọn file CSV kèm link URL ảnh), qua bộ **Converter trung gian** chuyển sang `LessonPack` chuẩn.
- [x] **Kiến trúc & Công nghệ:** Web App chạy `localhost` (**React + TypeScript + Vite**) theo mô hình **Minigame Hub**; Minigame 1 là *Word Defense*, Minigame 2 dự kiến là *Nghe âm chọn hình*.
