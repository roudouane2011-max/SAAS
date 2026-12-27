// Wave 12C — school types, split verbatim from the former types.ts monolith (ADR-046).
export interface SchoolGradeItem {
  subjectAr: string;
  subjectEn: string;
  score: number;
  coeff: number;
}

export interface SchoolClass {
  id: string;
  nameAr: string;
  nameEn: string;
  teacherAr: string;
  teacherEn: string;
  room: string;
  monthlyFeeUsd: number;
  monthlyFeeDzd?: number;
}

export interface SchoolStudent {
  id: string;
  name: string;
  nameEn: string;
  classId: string;
  classNameAr: string;
  classNameEn: string;
  guardianName: string;
  guardianPhone: string;
  feeTotalUsd: number;
  feeTotalDzd?: number;
  feePaidUsd: number;
  feePaidDzd?: number;
  attendance: 'present' | 'absent' | 'late';
  enrolledAt: string;
  academicYear?: string;
  termAr?: string;
  termEn?: string;
  grades: SchoolGradeItem[];
}
