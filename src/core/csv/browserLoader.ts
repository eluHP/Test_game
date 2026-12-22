import { convertCsvToLessonPack } from './converter';
import { LessonPack } from '../types/lesson';

export interface LoadedLessonResult {
  lessonPack: LessonPack;
  revokeUrls: () => void;
}

/**
 * Loads a single CSV file chosen or dropped by the teacher.
 * Images are provided via URLs inside the `image` column (or fallback to `word`).
 */
export async function loadFilesToLessonPack(
  fileList: FileList | File[]
): Promise<LoadedLessonResult> {
  const files = Array.from(fileList).filter(
    (f) => !f.name.startsWith('~$') && !f.name.startsWith('.')
  );
  const csvFile = files.find((f) => f.name.toLowerCase().endsWith('.csv'));

  if (!csvFile) {
    return {
      lessonPack: {
        id: `lesson-err-${Date.now()}`,
        title: 'Chưa tìm thấy file CSV',
        language: 'en',
        items: [],
        source: 'csv',
        warnings: ['Vui lòng chọn đúng tệp có định dạng .csv.'],
      },
      revokeUrls: () => {},
    };
  }

  const csvText = await csvFile.text();
  const lessonPack = convertCsvToLessonPack(csvText, {
    title: csvFile.name.replace(/\.csv$/i, ''),
    source: 'csv',
  });

  return {
    lessonPack,
    revokeUrls: () => {},
  };
}
