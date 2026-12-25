/**
 * Complete 58 Algerian Wilayas Directory (الولايات الجزائرية الـ 58)
 * Inspired by wassalni 58 & fashion-store (Algeria-first, bilingual AR / FR).
 * Includes capital coordinates for Haversine distance & ETA calculations.
 */
export interface AlgeriaWilaya {
  code: string;
  nameAr: string;
  nameFr: string;
  regionAr: 'الجنوب' | 'الهضاب' | 'الشمال' | 'الشرق' | 'الغرب';
  lat: number;
  lng: number;
}

export const ALGERIA_WILAYAS_58: AlgeriaWilaya[] = [
  { code: '01', nameAr: 'أدرار', nameFr: 'Adrar', regionAr: 'الجنوب', lat: 27.8743, lng: -0.2939 },
  { code: '02', nameAr: 'الشلف', nameFr: 'Chlef', regionAr: 'الغرب', lat: 36.1653, lng: 1.3345 },
  { code: '03', nameAr: 'الأغواط', nameFr: 'Laghouat', regionAr: 'الهضاب', lat: 33.8, lng: 2.8651 },
  { code: '04', nameAr: 'أم البواقي', nameFr: 'Oum El Bouaghi', regionAr: 'الشرق', lat: 35.8754, lng: 7.1135 },
  { code: '05', nameAr: 'باتنة', nameFr: 'Batna', regionAr: 'الشرق', lat: 35.5559, lng: 6.1741 },
  { code: '06', nameAr: 'بجاية', nameFr: 'Béjaïa', regionAr: 'الشمال', lat: 36.7509, lng: 5.0567 },
  { code: '07', nameAr: 'بسكرة', nameFr: 'Biskra', regionAr: 'الهضاب', lat: 34.85, lng: 5.728 },
  { code: '08', nameAr: 'بشار', nameFr: 'Béchar', regionAr: 'الجنوب', lat: 31.6167, lng: -2.2167 },
  { code: '09', nameAr: 'البليدة', nameFr: 'Blida', regionAr: 'الشمال', lat: 36.47, lng: 2.83 },
  { code: '10', nameAr: 'البويرة', nameFr: 'Bouira', regionAr: 'الشمال', lat: 36.3749, lng: 3.902 },
  { code: '11', nameAr: 'تمنراست', nameFr: 'Tamanrasset', regionAr: 'الجنوب', lat: 22.785, lng: 5.5228 },
  { code: '12', nameAr: 'تبسة', nameFr: 'Tébessa', regionAr: 'الشرق', lat: 35.4042, lng: 8.1242 },
  { code: '13', nameAr: 'تلمسان', nameFr: 'Tlemcen', regionAr: 'الغرب', lat: 34.8783, lng: -1.315 },
  { code: '14', nameAr: 'تيارت', nameFr: 'Tiaret', regionAr: 'الهضاب', lat: 35.371, lng: 1.317 },
  { code: '15', nameAr: 'تيزي وزو', nameFr: 'Tizi Ouzou', regionAr: 'الشمال', lat: 36.7118, lng: 4.0459 },
  { code: '16', nameAr: 'الجزائر العاصمة', nameFr: 'Alger', regionAr: 'الشمال', lat: 36.7538, lng: 3.0588 },
  { code: '17', nameAr: 'الجلفة', nameFr: 'Djelfa', regionAr: 'الهضاب', lat: 34.6728, lng: 3.263 },
  { code: '18', nameAr: 'جيجل', nameFr: 'Jijel', regionAr: 'الشمال', lat: 36.8206, lng: 5.7667 },
  { code: '19', nameAr: 'سطيف', nameFr: 'Sétif', regionAr: 'الشرق', lat: 36.1911, lng: 5.4137 },
  { code: '20', nameAr: 'سعيدة', nameFr: 'Saïda', regionAr: 'الهضاب', lat: 34.8303, lng: 0.1517 },
  { code: '21', nameAr: 'سكيكدة', nameFr: 'Skikda', regionAr: 'الشرق', lat: 36.8792, lng: 6.9075 },
  { code: '22', nameAr: 'سيدي بلعباس', nameFr: 'Sidi Bel Abbès', regionAr: 'الغرب', lat: 35.1899, lng: -0.6308 },
  { code: '23', nameAr: 'عنابة', nameFr: 'Annaba', regionAr: 'الشرق', lat: 36.9, lng: 7.7667 },
  { code: '24', nameAr: 'قالمة', nameFr: 'Guelma', regionAr: 'الشرق', lat: 36.4621, lng: 7.4261 },
  { code: '25', nameAr: 'قسنطينة', nameFr: 'Constantine', regionAr: 'الشرق', lat: 36.365, lng: 6.6147 },
  { code: '26', nameAr: 'المدية', nameFr: 'Médéa', regionAr: 'الشمال', lat: 36.2675, lng: 2.7539 },
  { code: '27', nameAr: 'مستغانم', nameFr: 'Mostaganem', regionAr: 'الغرب', lat: 35.9312, lng: 0.0892 },
  { code: '28', nameAr: 'المسيلة', nameFr: "M'Sila", regionAr: 'الهضاب', lat: 35.7058, lng: 4.5419 },
  { code: '29', nameAr: 'معسكر', nameFr: 'Mascara', regionAr: 'الغرب', lat: 35.3966, lng: 0.1403 },
  { code: '30', nameAr: 'ورقلة', nameFr: 'Ouargla', regionAr: 'الجنوب', lat: 31.9493, lng: 5.325 },
  { code: '31', nameAr: 'وهران', nameFr: 'Oran', regionAr: 'الغرب', lat: 35.6987, lng: -0.6349 },
  { code: '32', nameAr: 'البيض', nameFr: 'El Bayadh', regionAr: 'الهضاب', lat: 33.6832, lng: 1.0224 },
  { code: '33', nameAr: 'إليزي', nameFr: 'Illizi', regionAr: 'الجنوب', lat: 26.4833, lng: 8.4667 },
  { code: '34', nameAr: 'برج بوعريريج', nameFr: 'Bordj Bou Arréridj', regionAr: 'الشرق', lat: 36.0732, lng: 4.7611 },
  { code: '35', nameAr: 'بومرداس', nameFr: 'Boumerdès', regionAr: 'الشمال', lat: 36.7664, lng: 3.4772 },
  { code: '36', nameAr: 'الطارف', nameFr: 'El Tarf', regionAr: 'الشرق', lat: 36.7672, lng: 8.3138 },
  { code: '37', nameAr: 'تندوف', nameFr: 'Tindouf', regionAr: 'الجنوب', lat: 27.6711, lng: -8.1474 },
  { code: '38', nameAr: 'تيسمسيلت', nameFr: 'Tissemsilt', regionAr: 'الهضاب', lat: 35.6072, lng: 1.8108 },
  { code: '39', nameAr: 'الوادي', nameFr: 'El Oued', regionAr: 'الجنوب', lat: 33.3561, lng: 6.8632 },
  { code: '40', nameAr: 'خنشلة', nameFr: 'Khenchela', regionAr: 'الشرق', lat: 35.4358, lng: 7.1433 },
  { code: '41', nameAr: 'سوق أهراس', nameFr: 'Souk Ahras', regionAr: 'الشرق', lat: 36.2864, lng: 7.9501 },
  { code: '42', nameAr: 'تيبازة', nameFr: 'Tipaza', regionAr: 'الشمال', lat: 36.5897, lng: 2.4475 },
  { code: '43', nameAr: 'ميلة', nameFr: 'Mila', regionAr: 'الشرق', lat: 36.4503, lng: 6.2644 },
  { code: '44', nameAr: 'عين الدفلى', nameFr: 'Aïn Defla', regionAr: 'الغرب', lat: 36.2642, lng: 1.9679 },
  { code: '45', nameAr: 'النعامة', nameFr: 'Naâma', regionAr: 'الهضاب', lat: 33.2667, lng: -0.3167 },
  { code: '46', nameAr: 'عين تموشنت', nameFr: 'Aïn Témouchent', regionAr: 'الغرب', lat: 35.2975, lng: -1.1404 },
  { code: '47', nameAr: 'غرداية', nameFr: 'Ghardaïa', regionAr: 'الجنوب', lat: 32.4909, lng: 3.6737 },
  { code: '48', nameAr: 'غليزان', nameFr: 'Relizane', regionAr: 'الغرب', lat: 35.7373, lng: 0.5556 },
  { code: '49', nameAr: 'تيميمون', nameFr: 'Timimoun', regionAr: 'الجنوب', lat: 29.2639, lng: 0.2306 },
  { code: '50', nameAr: 'برج باجي مختار', nameFr: 'Bordj Badji Mokhtar', regionAr: 'الجنوب', lat: 21.3278, lng: 0.9542 },
  { code: '51', nameAr: 'أولاد جلال', nameFr: 'Ouled Djellal', regionAr: 'الهضاب', lat: 34.4333, lng: 5.0667 },
  { code: '52', nameAr: 'بني عباس', nameFr: 'Béni Abbès', regionAr: 'الجنوب', lat: 30.1333, lng: -2.1667 },
  { code: '53', nameAr: 'عين صالح', nameFr: 'In Salah', regionAr: 'الجنوب', lat: 27.2, lng: 2.4833 },
  { code: '54', nameAr: 'عين قزام', nameFr: 'In Guezzam', regionAr: 'الجنوب', lat: 19.5686, lng: 5.7694 },
  { code: '55', nameAr: 'تقرت', nameFr: 'Touggourt', regionAr: 'الجنوب', lat: 33.1053, lng: 6.0678 },
  { code: '56', nameAr: 'جانت', nameFr: 'Djanet', regionAr: 'الجنوب', lat: 24.5539, lng: 9.4853 },
  { code: '57', nameAr: 'المغير', nameFr: "El M'Ghair", regionAr: 'الجنوب', lat: 33.9514, lng: 5.9222 },
  { code: '58', nameAr: 'المنيعة', nameFr: 'El Menia', regionAr: 'الجنوب', lat: 30.5833, lng: 2.8833 },
];

export function findWilayaByCode(code: string): AlgeriaWilaya | undefined {
  const padded = String(code || '').trim().padStart(2, '0');
  return ALGERIA_WILAYAS_58.find((w) => w.code === padded);
}

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(s)) * 10) / 10;
}
