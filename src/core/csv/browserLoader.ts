import { convertCsvToLessonPack } from './converter';
import { LessonPack } from '../types/lesson';

export interface LoadedLessonResult {
  lessonPack: LessonPack;
  revokeUrls: () => void;
}

/**
 * Loads either a standalone CSV file (Way C: URLs or placeholders)
 * or a full folder containing 1 CSV + local image/audio files (Way A).
 */
export async function loadFilesToLessonPack(
  fileList: FileList | File[]
): Promise<LoadedLessonResult> {
  const files = Array.from(fileList);
  const csvFile = files.find((f) => f.name.toLowerCase().endsWith('.csv'));

  if (!csvFile) {
    return {
      lessonPack: {
        id: `lesson-err-${Date.now()}`,
        title: 'Chưa tìm thấy file CSV',
        language: 'en',
        items: [],
        source: 'folder',
        warnings: ['Thư mục hoặc tệp đã chọn không có file .csv nào.'],
      },
      revokeUrls: () => {},
    };
  }

  const createdUrls: string[] = [];
  const fileMap = new Map<string, string>();

  for (const file of files) {
    if (file === csvFile) continue;
    const objectUrl = URL.createObjectURL(file);
    createdUrls.push(objectUrl);

    const baseName = file.name.toLowerCase();
    fileMap.set(baseName, objectUrl);

    const relPath = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
    if (relPath) {
      const normalizedRel = relPath.replace(/\\/g, '/').toLowerCase();
      fileMap.set(normalizedRel, objectUrl);
      // Also map path without top-level folder prefix (e.g. "lesson1/images/apple.png" -> "images/apple.png")
      const slashIdx = normalizedRel.indexOf('/');
      if (slashIdx !== -1) {
        fileMap.set(normalizedRel.slice(slashIdx + 1), objectUrl);
      }
    }
  }

  const csvText = await csvFile.text();
  const isFolder = files.length > 1;
  const lessonPack = convertCsvToLessonPack(csvText, {
    title: csvFile.name.replace(/\.csv$/i, ''),
    source: isFolder ? 'folder' : 'csv',
    fileMap,
  });

  return {
    lessonPack,
    revokeUrls: () => {
      for (const url of createdUrls) {
        URL.revokeObjectURL(url);
      }
    },
  };
}
