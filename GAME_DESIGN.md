# Game Design Document (GDD) — Language Learning Minigame Hub

> **Mục đích file:** Tài liệu sống (living document) lưu lại toàn bộ ý tưởng, quyết định thiết kế và kiến trúc kỹ thuật để team (User + AI) tiếp tục phát triển mà không bị mất ngữ cảnh.
> **Trạng thái:** Đã hoàn thiện Hub + 5 Minigame (*Word Defense*, *Lost Kitty*, *Mystery Tiles*, *Silly Catch*, *Word Race*) hỗ trợ cấu trúc Single-CSV (`vocab` & `phrase`) trên `localhost` (**GDD v1.5**).

---

## 1. Tầm nhìn & Mục tiêu
- **Đối tượng mục tiêu:** Trẻ em học ngoại ngữ (tiếng Anh và có thể mở rộng sang nhiều ngôn ngữ khác).
- **Giá trị cốt lõi:** Biến việc học từ vựng/chính tả thành trò chơi vui nhộn, trực quan (hình ảnh + chữ + phát âm), giảm áp lực sai sót nhờ cơ chế phản hồi thân thiện, không áp lực thời gian thực.
- **Chiến lược phát triển:** Xây dựng theo hướng **nền tảng gồm nhiều Minigame tích hợp**, dùng chung một lõi dữ liệu bài học (Lesson Pack) và linh vật (Mascot) đại diện.
- **Nền tảng thử nghiệm (MVP):** **Web App chạy trên `localhost`** (React + TypeScript + Vite) để giáo viên/developer dễ thử nghiệm, nạp CSV và mở rộng nhiều minigame.

---

## 2. Kiến trúc hướng Minigame Hub & Công nghệ Web

### 2.1. Stack công nghệ (đã chốt)
- **Frontend:** React + TypeScript + Vite (chạy trên `localhost`, dễ tách module minigame, hỗ trợ nạp 1 file CSV duy nhất, animation mượt trên HTML/CSS/SVG).
- **Cấu trúc thư mục dự kiến:**
  ```text
  src/
  ├── core/
  │   ├── csv/           # Bộ đọc & Converter CSV -> LessonPack chuẩn
  │   ├── matching/      # Exact & Near Match (Damerau-Levenshtein >= 4 ký tự)
  │   ├── audio/         # Phát file audio hoặc fallback Text-to-Speech (TTS)
  │   ├── mascot/        # Cây Signature Mascot (dùng chung toàn Hub)
  │   └── types/         # Interface chung: LessonPack, MinigameProps, DifficultyConfig
  ├── hub/               # HubScreen (thẻ minigame có ảnh minh họa, nạp CSV, số từ, âm thanh) & ResultModal
  └── minigames/
      ├── registry.ts    # Đăng ký danh sách minigame trên Hub
      ├── word-defense/  # Minigame 1: Word Defense (PvZ gõ từ, mặc định mức Dễ)
      ├── listen-pick/   # Minigame 2: Lost Kitty (Flashcard tìm đường về nhà)
      ├── mystery-tiles/ # Minigame 3: Mystery Tiles (64 ô che ảnh mở dần đoán từ)
      ├── silly-catch/   # Minigame 4: Silly Catch (Phản xạ Đúng / Sai Yes / No)
      └── word-race/     # Minigame 5: Word Race (Đua ngựa đối kháng 2 đội)
  ```

### 2.2. Các Minigame trong lộ trình
- **Minigame 1: *Word Defense*** — Lấy cảm hứng từ *Plants vs. Zombies*, nhìn hình trên đầu zombie -> gõ từ/cụm từ để bắn (tích hợp sẵn mức độ **Dễ** để phù hợp cho trẻ).
- **Minigame 2: *Lost Kitty*** — Dùng chung `LessonPack`, giúp chú mèo con đi lạc vượt qua từng ngã ba bằng cách nghe/đọc từ vựng và chọn đúng 1 trong 3 flashcard để nhận chỉ dẫn rẽ Trái/Phải về nhà.
- **Minigame 3: *Mystery Tiles*** — Dùng chung `LessonPack`, ảnh flashcard bị che bởi 64 ô vuông (`8×8`) mở dần theo thời gian; người chơi gõ đoán từ càng nhanh điểm càng cao.
- **Minigame 4: *Silly Catch (Yes / No)*** — Dùng chung `LessonPack`, bé quan sát flashcard lớn và nghe/đọc từ Mèo Con nói để phản xạ bấm **✓ YES** (đúng) hoặc **✗ NO** (nói nhầm).
- **Minigame 5: *Word Race*** — Game đối kháng 2 đội dùng chung `LessonPack`: 2 con ngựa đua trên đường đua chung hướng về vạch đích có Mèo Con cầm cờ vẫy; trả lời đúng tiến +1 bước, sai đứng im và đổi lượt.

### 2.3. Thiết kế Minigame Hub
- **Hero Banner:** Hiển thị cả 2 linh vật (*Cây Bắp Cải* & *Mèo Con*) cùng thẻ tóm tắt nhanh số từ đang nạp, số từ mỗi ván và nút bật/tắt âm thanh nhanh.
- **Thẻ chọn Minigame dạng 1 hàng ngang (Carousel):** Đặt nổi bật ngay dưới Hero với ảnh minh họa thật, nhãn kỹ năng, linh vật và nút **Chơi ngay**; cố định hiển thị gọn trên **1 hàng ngang** kèm **2 nút qua/lại (`◀` / `▶` và phím `←` / `→`)** để tìm và chuyển đổi nhanh giữa các minigame.
- **Cấu hình ván chơi tinh gọn:** Bỏ phần chọn mức độ khó trên Hub (Word Defense tự dùng mức **Dễ**); giáo viên/người chơi chỉ cần nạp **1 file CSV** (chọn file hoặc kéo thả, kèm tải CSV mẫu), chọn **số từ random** và bật/tắt **tự động phát âm (Audio/TTS)**.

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

### 3.4. Nhắm mục tiêu (Targeting), Phóng to Flashcard & Phát âm
- **Cơ chế chính:** Người chơi **click chuột trực tiếp vào zombie** (hoặc dùng phím tắt `Tab` / `↑ ↓`) để đổi mục tiêu nhanh mà không cần nhấc tay khỏi bàn phím.
- **Phóng to Flashcard giữa sân PvZ:**
  - Khi target vào zombie (hoặc click thẻ xem trước `Target Zombie 🔍`), ảnh flashcard tự phóng to chính giữa vùng sân PvZ và làm mờ toàn bộ cảnh vật/zombie phía sau trong vùng đó (chỉ hiện duy nhất ảnh flashcard, không che khuất thanh nhập từ phía dưới).
  - Khi **auto-target** sang zombie mới (lúc bắt đầu ván hoặc sau khi hạ zombie cũ), flashcard sẽ tự động phóng to sau **2 giây**.
  - Thoát khỏi chế độ phóng to bằng cách **click chuột ra ngoài flashcard** (vào vùng mờ xung quanh), nhấn `Esc`, hoặc **trả lời đúng**.
- **Phát âm mặc định:** Khi target vào mục từ vựng (`type = 0`), hệ thống **tự động phát âm từ tiếng Anh**; **không phát âm thanh TTS** với các mục `type = 1` (*phrase* / câu đục lỗ) và **không hiển thị gợi ý nghĩa tiếng Việt** trong lúc đang chơi.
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

## 3B. Thiết kế chi tiết Minigame 2: Lost Kitty (Flashcard Path)

### 3B.1. Cốt truyện & Màn hình mở đầu (trước khi vào ván)
- **Màn hình cốt truyện 3 bước** hiển thị độc lập trước khi vào sân chơi:
  1. *Cốt truyện:* Chú mèo cam mải đuổi theo bươm bướm nên bị đi lạc trong rừng (`kitty-lost-story.jpg`), xa xa là ngôi nhà cần tìm đường về.
  2. *Luật chơi tại ngã ba:* Minh họa bằng cảnh ngã ba (`kitty-crossroads-map.jpg`) + mèo con (`cute-lost-cat.png`). Có nút **Bỏ qua cốt truyện** để nhảy nhanh sang chọn chế độ.
  3. *Chọn kiểu câu hỏi:* Người chơi chọn 1 trong 3 kiểu trước khi bấm **Bắt đầu hành trình!**:
     - **Nghe & Đọc chữ:** Hiện từ vựng + tự động phát âm.
     - **Chỉ nghe (Audio):** Ẩn chữ, chỉ nghe phát âm để luyện phản xạ nghe.
     - **Chỉ đọc chữ:** Hiện từ vựng trên biển nhắc (có nút loa hỗ trợ khi cần).

### 3B.2. Sân chơi & Nhịp chuyển cảnh tại mỗi ngã ba
- **Khung hiển thị chính (`16:9`):** Kích thước đồng bộ bằng với sân chơi của *Word Defense*.
- **Ngã ba đầu tiên:** Sau khi kết thúc hướng dẫn, hiện rõ cảnh ngã ba và mèo con kèm bong bóng thoại; **chờ người dùng bấm `"Mở câu hỏi ngay →"`** (hoặc `Enter`/`Space`) mới chuyển sang câu hỏi. Từ các ngã ba tiếp theo sẽ mở thẳng flashcard luôn.
- **Nhúng Flashcard trên nền mờ & Đồng nhất loại thẻ:** Khi câu hỏi đang mở, bộ 3 flashcard (1 đáp án đúng + 2 thẻ nhiễu không trùng lặp, **tuyệt đối cùng loại**: câu hỏi `vocab` chỉ ghép thẻ `vocab` ảnh; câu hỏi `phrase` chỉ ghép thẻ `phrase` chữ đáp án) và phần câu hỏi nằm trực tiếp trên sân chơi, đồng thời ảnh ngã ba & chú mèo phía sau được **làm mờ**. Với mục `phrase` (`type = 1`), tự hiển thị câu hỏi dạng chữ ngay cả ở chế độ *Chỉ nghe* và tắt nút loa.
- **Kết thúc lượt & Rẽ đường:**
  - **Chọn sai:** Ẩn flashcard vừa chọn và trừ **1 ❤️** (tổng **3 mạng** cho cả hành trình). Nếu hết 3 ❤️ → tắt lớp flashcard để hiện rõ mèo con bị lạc (`😿`) và chuyển sang bảng kết quả thua.
  - **Chọn đúng:** Tắt lớp flashcard để nền ngã ba hiện **rõ nét** trở lại; biển chỉ đường bật sáng hướng **Rẽ Trái ⬅️** hoặc **Rẽ Phải ➡️** kèm nút mũi tên để người chơi bấm cho mèo chạy sang ngã ba tiếp theo (hỗ trợ phím `1`/`2`/`3`, `R`, `←`/`→`).
- **Chiến thắng (Về tới nhà):** Sau khi trả lời đúng và rẽ ở ngã ba cuối cùng, sân chơi chuyển sang hình ngôi nhà gỗ ấm áp (`kitty-home-cottage.jpg`) với mèo con đứng vui vẻ trước cửa nhà (`🏠`) trước khi mở bảng tổng kết điểm.

---

## 3C. Thiết kế chi tiết Minigame 3: Mystery Tiles (64-Tile Reveal)

- **Nguồn câu hỏi (Chỉ Vocab có ảnh):** Minigame này **chỉ sử dụng các mục `vocab` (`type = 0`) có hình ảnh hợp lệ** (`rawImage` hợp lệ), tự động loại bỏ các mục `phrase` (`type = 1`) và từ vựng không có ảnh (để ô che không bị thay bằng thẻ chữ làm lộ đáp án).
- **Bố cục sân chơi (`16:9`):** Đồng bộ kích thước với Minigame 1 & 2 trên nền đồng cỏ hoa cúc (`mystery-tiles-bg.jpg`), gồm khung gỗ đựng ảnh flashcard bên trái được che kín tuyệt đối bởi mặt phẳng **64 ô (`8×8`)** đồng màu liền mạch (không khoảng hở, không chuyển mờ ngược khi bắt đầu hay đổi thẻ để tránh lộ ảnh ban đầu), bảng điểm tốc độ + linh vật bên phải, và thanh nhập từ toàn chiều ngang ở dưới (`Enter` / nút **Đoán!** hỗ trợ Telex/VNI/IME).
- **Cơ chế mở ô theo thời gian:** Cứ mỗi `0.5s`, hệ thống tự động xóa ngẫu nhiên 1 ô che để hé lộ dần bức ảnh bên dưới.
- **Tính điểm theo tốc độ:** Điểm tối đa mỗi từ là `300` điểm; mỗi ô đã mở ra bị trừ `5` điểm (`max(0, 300 - 5 × số ô đã mở)`). Nếu gõ gần đúng (`near`) mở thêm 2 ô hỗ trợ.
- **Gợi ý khi mở hết 64 ô:** Nếu tất cả 64 ô đã được xóa hết mà người chơi vẫn chưa đoán được, game tự động mở **gợi ý 1–2 chữ cái đầu** (VD: `a p _ _ _`), kèm nút **🔊 Nghe phát âm** và **Bỏ qua từ này →** để tránh bị kẹt.

---

## 3D. Thiết kế chi tiết Minigame 4: Silly Catch (Yes / No Reflex)

- **Bố cục sân chơi (`16:9`):** Đồng bộ kích thước với các minigame trước, lấy bối cảnh sân khấu ngoài trời tươi sáng cho lứa tuổi Mẫu giáo & Tiểu học (`silly-catch-cover.svg`).
- **Màn hình mở màn & 2 chế độ chơi:** Hướng dẫn 2 slide song ngữ Anh/Việt và cho phép chọn **Nghe & Nhìn chữ** (hiện từ trong bong bóng thoại) hoặc **Chỉ Nghe** (ẩn chữ để luyện phản xạ nghe).
- **Cơ chế Đúng / Sai (~50% khớp / ~50% nói nhầm):** Hiển thị flashcard ảnh lớn (`280×280px`) kèm phát âm từ trong `LessonPack` và linh vật **Mèo Con**; bé bấm 2 nút gọn **✓ YES** hoặc **✗ NO** (không hiện chữ phím tắt gây rối mắt).
- **Thân thiện trẻ nhỏ (Speed Bonus không ép thua):** Thanh thưởng tốc độ `6s` đếm ngược cộng tối đa `+60` điểm thưởng (cộng `+100` điểm cơ bản và `+50` điểm khi đạt Combo x3); khi thanh hết thời gian bé vẫn trả lời bình thường mà không bị xử thua. Sai mất `1 ❤️` (tổng `3 ❤️`), trừ nhẹ `20` điểm (sàn `0`), hiện & đọc lại từ đúng để bé ghi nhớ.
- **Màn hình kết thúc:** Chỉ hiển thị tiêu đề **`Tổng kết`** gọn nhẹ cùng điểm số, số câu đúng/sai và danh sách từ cần ôn lại kèm nút nghe lại.

---

## 3E. Thiết kế chi tiết Minigame 5: Word Race (Đua ngựa đối kháng 2 đội)

- **Bố cục sân chơi (`16:9` chia 2 bên):** Bên trái là **đường đua uốn lượn** trên đồng cỏ (`word-race-meadow.jpg`) chia ô đều nhau giúp đủ khoảng cách cho mọi số bước, với **2 chú ngựa** (`horse-red.png`, `horse-blue.png`) và **Mèo Con cầm cờ vẫy** ở vạch đích; bên phải là nhãn lượt gọn (`Lượt của: [Tên đội]`) cùng thẻ flashcard / khung nghe lớn; bên dưới là thanh nhập từ.
- **Thiết lập trước ván (Công bằng cho lớp học):**
  - Nhập tên **Đội 1** và **Đội 2**.
  - Giáo viên chọn trực tiếp **Đội 1 hoặc Đội 2 đi trước** (dựa trên kết quả bốc thăm / oẳn-tù-tì thực tế).
  - Chọn **số bước về đích** (có các mức gợi ý nhanh `5 / 8 / 10` và ô tùy chỉnh theo ý giáo viên).
  - Chọn 1 trong 2 chế độ:
    1. **Flashcard:** Hiện ảnh flashcard để đội tới lượt nhập từ.
    2. **Nghe (Audio only):** Không hiện ảnh flashcard khi hỏi, chỉ phát âm thanh; **sau khi xác nhận gửi đáp án** mới hiển thị cả chữ và ảnh flashcard.
- **Luật đua thuần túy (Không xúc xắc, không ô đặc biệt):**
  - Mỗi lượt chỉ có **1 lần nhập và gửi duy nhất** (`Enter` hoặc nút Gửi).
  - **Đúng 100%:** Ngựa của đội đang chơi tiến **+1 bước**; chuyển lượt sang đội còn lại (hoặc thắng ngay nếu chạm vạch đích).
  - **Sai:** Ngựa đứng im, lưu từ vào danh sách từ sai, hiển thị nhanh đáp án đúng và chuyển lượt sang đội kia.
  - **Hết danh sách từ giữa chừng:** Nếu hết hàng đợi từ ban đầu mà chưa có ngựa về đích, hệ thống **chỉ lặp lại các từ đã trả lời sai** trong phiên đó (nếu chưa có từ sai nào mới lấy tiếp từ file CSV).

---

## 4. Công cụ Dữ liệu cho Giáo viên & Developer (CSV Pipeline)

- **Đầu vào cho giáo viên:**
  - Sử dụng **1 file CSV duy nhất** (tạo/chỉnh sửa bằng Excel hoặc Google Sheets; hỗ trợ cả dấu phẩy `,` và chấm phẩy `;`).
  - Giao diện Minigame Hub hỗ trợ **chọn file CSV**, **kéo thả file CSV** trực tiếp và nút **Tải CSV mẫu** để chỉnh sửa nhanh.
  - Không còn phụ thuộc thư mục ảnh nội bộ; nếu muốn dùng ảnh riêng cho từ vựng, giáo viên dán trực tiếp URL ảnh (`https://...`) vào cột `image`.
  - Kèm sẵn bộ bài học mẫu mặc định (trộn cả từ vựng `type = 0` và cụm từ/đục lỗ `type = 1`) để chơi thử ngay trên `localhost`.
- **Lớp trung gian (Converter / Pre-processor):**
  - Khi nạp CSV, **Converter** đọc file, kiểm tra các cột bắt buộc (`word`, `language`, `accepted_answers`, `type`), kiểm tra giá trị `type`, tạo thẻ chữ fallback cho `type = 0` thiếu ảnh hoặc toàn bộ `type = 1`, và chuyển sang cấu trúc `LessonPack` chuẩn dùng chung cho toàn bộ 5 minigame.
  - **Quy tắc hiển thị theo `type`:**
    - `type = 0` (*Vocab / Flashcard*): hiển thị **ảnh (`image`)**; nếu ô `image` trống hoặc link lỗi, tự động thay bằng thẻ chữ hiển thị `word`.
    - `type = 1` (*Phrase / Điền chỗ trống / Hỏi đáp*): luôn hiển thị **chữ (`word`)** (không phụ thuộc cột `image`).
  - **Quy tắc chấm đáp án & phát âm:**
    - Logic chấm đáp án ở tất cả minigame chỉ so sánh trên danh sách **`accepted_answers`** (phân cách bởi `|`).
    - Các mục **`type = 1` (Phrase / Câu hỏi / Đục lỗ)** **không phát âm thanh (bỏ TTS)** trên toàn bộ 5 minigame; chỉ phát âm với các mục từ vựng (`type = 0`). Nếu minigame đang ở chế độ *Chỉ Nghe*, gặp câu `type = 1` sẽ tự hiển thị thẻ chữ/câu hỏi thay cho âm thanh.

### Cấu trúc 6 cột chuẩn của file CSV
| Cột | Bắt buộc | Ví dụ | Ghi chú |
| :--- | :---: | :--- | :--- |
| `word` | Có | `apple` hoặc `I ___ a student.` | Từ vựng, cụm từ hoặc câu đục lỗ / câu hỏi |
| `image` | Không | `https://.../apple.png` | URL ảnh (`http`/`https`); nếu trống khi `type = 0` sẽ hiển thị `word` thay thế |
| `language` | Có | `en` / `vi` / `ja` | Ngôn ngữ để đọc TTS & xử lý chuẩn hóa |
| `accepted_answers` | Có | `apple\|an apple` hoặc `am` | Các đáp án đúng dùng để chấm điểm (phân cách bởi `\|`) |
| `hint` | Không | `quả táo` | Nghĩa tiếng Việt hoặc gợi ý |
| `type` | Có | `0` hoặc `1` | `0` = vocab (hiện ảnh), `1` = phrase (hiện `word`); dạng số để mở rộng về sau |

---

## 5. Hỗ trợ Đa ngôn ngữ (English & Other Languages)
- Hỗ trợ UTF-8 toàn diện cho file CSV và thanh nhập từ.
- Sử dụng nút xác nhận bắn (`Enter` / nút Bắn) để tương thích hoàn toàn với các bộ gõ tiếng Việt (Telex/VNI) và ngôn ngữ khác (IME) mà không bắt lỗi khi trẻ đang gõ dở dấu.

---

## 6. Nhật ký Quyết định (Decision Log — GDD v1.0 → v1.5)

- [x] Cảm hứng PvZ, 1 cây duy nhất (Cây Bắp Cải đeo kính tri thức bắn đạn vòng cung) + nhiều zombie mang đồ vật trên đầu.
- [x] **Bố cục sân PvZ:** Tổng 5 hàng — **3 hàng cỏ giữa (3 × 8 ô)** hoạt động, **2 hàng ngoài cùng là đất**.
- [x] **Nhịp Spawn theo giai đoạn:** Đầu ván 1 zombie -> giữa ván 2 -> gần cuối 3; hạ 1 ra 1; cấu trúc sẵn `DifficultyConfig` và mặc định tích hợp mức **Dễ** trực tiếp cho *Word Defense* (bỏ chọn mức độ trên Hub).
- [x] Phản hồi cây bằng chữ khen/khích lệ (`"Great!"`, `"Good job!"`, `"Try it!"`...).
- [x] Zombie bị hạ thì **chạy lùi nhanh về sau**.
- [x] **Di chuyển theo lượt bắn:** Bắn trượt hoặc gần đúng -> tất cả zombie tiến 1 ô; bắn trúng (100%) -> tất cả zombie dừng lại.
- [x] **Thua cuộc:** Zombie tới vạch gần cây -> **cây đạp cửa chạy thẳng vào nhà** và tính điểm.
- [x] **Thắng cuộc & Random từ:** Chọn số từ mỗi ván (VD: random 10 từ từ CSV 40 từ) -> thắng khi hạ hết list từ đã random.
- [x] **Target:** Click chuột vào zombie để chọn mục tiêu (hoặc `Tab` / `↑ ↓`).
- [x] **Logic gần đúng:** Chỉ áp dụng cho từ/cụm từ **≥ 4 chữ cái** (4–6 ký tự: sai tối đa 1; ≥ 7 ký tự: sai tối đa 2). Lần 1 trừ 50% máu; lần 2 liên tiếp giữ lại 1 chút máu và **zombie nhấp nháy** để báo hiệu.
- [x] **Target & Phóng to Flashcard (*Word Defense*):** Click chuột vào zombie (hoặc `Tab` / `↑ ↓`) sẽ phóng to duy nhất ảnh flashcard ra giữa vùng sân PvZ và làm mờ cảnh vật phía sau; khi auto-target zombie mới, flashcard tự phóng to sau **2 giây**. Thoát bằng cách click ra ngoài flashcard hoặc trả lời đúng.
- [x] **Dữ liệu giáo viên (v1.5 Single CSV):** Nạp **1 file CSV duy nhất** (chọn file hoặc kéo thả + tải CSV mẫu) với 6 cột chuẩn (`word`, `language`, `accepted_answers`, `type` bắt buộc; `image` URL và `hint` tùy chọn). `type = 0` hiện ảnh (trống dùng `word`), `type = 1` hiện `word` và **không phát âm TTS**; chấm điểm chỉ dựa trên `accepted_answers`.
- [x] **Minigame Hub v2 (Carousel 1 hàng):** Hiển thị 2 linh vật ở Hero, thẻ chọn minigame cố định **1 hàng ngang** kèm 2 nút qua/lại (`◀` / `▶` và phím `←` / `→`), khu vực nạp CSV và cấu hình ván chơi tinh gọn.
- [x] **Minigame 2 (*Lost Kitty*):** Game flashcard theo cốt truyện mèo con đi lạc tìm đường về nhà; có màn hình cốt truyện + chọn 3 kiểu câu hỏi trước khi chơi; đợi bấm `"Mở câu hỏi ngay"` ở ngã ba đầu tiên; nhúng 3 flashcard trên nền ngã ba làm mờ và chỉ hiện rõ lại khi kết thúc lượt; **không trộn lẫn đáp án `vocab` và `phrase`**; dùng 3 mạng ❤️ (sai ẩn thẻ & mất 1 ❤️); thắng khi mèo đứng trước cửa ngôi nhà (`kitty-home-cottage.jpg`); khung sân chơi `16:9` đồng kích thước với *Word Defense*.
- [x] **Minigame 3 (*Mystery Tiles*):** Hiển thị 1 flashcard bị che kín tức thì bởi **64 ô (`8×8`)** (không lộ ảnh lúc vào ván hoặc chuyển thẻ) tự động mở dần theo thời gian; **chỉ sử dụng mục từ vựng (`type = 0`) có hình ảnh hợp lệ** (loại bỏ `phrase` và mục không có ảnh); gõ đoán nhanh để đạt điểm cao; khi mở hết 64 ô vẫn chưa đoán ra sẽ hiện **gợi ý 1–2 chữ cái**.
- [x] **Minigame 4 (*Silly Catch — Yes / No*):** Phản xạ Đúng / Sai thân thiện cho mẫu giáo & tiểu học với linh vật Mèo Con và flashcard phóng lớn (`280×280px`); 2 chế độ (*Nghe & Nhìn chữ* / *Chỉ Nghe*); 2 nút gọn `YES` / `NO`; thanh thưởng tốc độ không ép thua, 3 mạng ❤️, Combo x3 và màn hình kết thúc chỉ ghi **`Tổng kết`**.
- [x] **Minigame 5 (*Word Race*):** Đua ngựa đối kháng 2 đội trên đường đua uốn lượn chia 2 bên với flashcard đối diện, ngựa Đỏ/Xanh (`horse-red.png`, `horse-blue.png`) trên đồng cỏ (`word-race-meadow.jpg`) và Mèo Con cầm cờ vẫy ở đích; nhãn lượt gọn `Lượt của: [Tên đội]`; đúng 100% tiến +1 bước, sai đứng im và chỉ lặp lại từ sai nếu hết hàng đợi.
- [x] **Kiến trúc & Công nghệ:** Web App chạy `localhost` (**React + TypeScript + Vite**) theo mô hình **Minigame Hub**; đã hoàn thiện 5 minigame: *Word Defense*, *Lost Kitty*, *Mystery Tiles*, *Silly Catch* và *Word Race*.
