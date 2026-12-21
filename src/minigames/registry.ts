import { MinigameDescriptor } from '../core/types/lesson';

export const MINIGAME_REGISTRY: MinigameDescriptor[] = [
  {
    id: 'word-defense',
    title: 'Word Defense',
    subtitle:
      'Thủ thành kiểu Plants vs. Zombies: nhìn đồ vật trên đầu zombie, chọn mục tiêu và gõ từ để bắn!',
    badge: 'Đang mở',
    available: true,
  },
  {
    id: 'listen-pick',
    title: 'Lost Kitty',
    subtitle:
      'Giúp chú mèo đi lạc qua từng ngã ba: nghe hoặc đọc từ vựng, chọn đúng 1 trong 3 flashcard để nhận chỉ dẫn rẽ trái/rẽ phải về nhà!',
    badge: 'Đang mở',
    available: true,
  },
  {
    id: 'mystery-tiles',
    title: 'Mystery Tiles',
    subtitle:
      'Ảnh flashcard bị che bởi 64 ô bí ẩn mở dần theo thời gian: đoán càng nhanh điểm càng cao, mở hết ô sẽ hiện gợi ý chữ cái!',
    badge: 'Đang mở',
    available: true,
  },
  {
    id: 'silly-catch',
    title: 'Silly Catch (Yes / No)',
    subtitle:
      'Phản xạ Đúng / Sai cực vui: nhìn flashcard lớn, nghe Mèo Con nói xem khớp hay nói nhầm rồi bấm thật nhanh YES hoặc NO!',
    badge: 'Mới',
    available: true,
  },
  {
    id: 'word-race',
    title: 'Word Race',
    subtitle:
      'Đua ngựa đối kháng 2 đội trên đường đua chung với Mèo Con cầm cờ vẫy: trả lời đúng tiến +1 bước, sai đứng im và đổi lượt!',
    badge: 'Mới',
    available: true,
  },
];
