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
    title: 'Nghe âm chọn hình',
    subtitle:
      'Nghe phát âm từ vựng và chọn đúng bức tranh tương ứng (sử dụng chung file CSV bài học).',
    badge: 'Sắp ra mắt',
    available: false,
  },
];
