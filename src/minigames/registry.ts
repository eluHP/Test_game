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
];
