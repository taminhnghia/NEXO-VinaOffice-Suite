/**
 * Shared Brand Kit Storage & Presets (VinaDoc · VinaSlide · VinaPDF · VinaAutomate)
 */

export interface VinaBrandKitProfile {
  id: string;
  name: string;
  companyName: string;
  taxCode: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  representative: string;
  representativeTitle: string;
  primaryColor: string;
  accentColor: string;
  surfaceColor: string;
  fontFamily: string;
  headerText: string;
  footerText: string;
  sealLineTop: string;
  sealLineBottom: string;
  logoDataUrl?: string;
  updatedAt: number;
}

const BRAND_KITS_STORAGE_KEY = 'vinaoffice_brand_kits_v1';
const ACTIVE_BRAND_KIT_KEY = 'vinaoffice_active_brand_kit_id_v1';

export const DEFAULT_BRAND_KIT: VinaBrandKitProfile = {
  id: 'default_vn_corp',
  name: 'Doanh nghiệp Chuẩn VN',
  companyName: 'CÔNG TY TNHH GIẢI PHÁP CÔNG NGHỆ VIỆT NAM',
  taxCode: '0109876543',
  address: 'Tầng 12, Tòa nhà Trung tâm, Quận Cầu Giấy, TP. Hà Nội',
  phone: '024 3999 8888',
  email: 'lienhe@doanhnghiep.vn',
  website: 'www.doanhnghiep.vn',
  representative: 'Nguyễn Minh Quân',
  representativeTitle: 'Giám đốc Điều hành',
  primaryColor: '#1d4ed8',
  accentColor: '#059669',
  surfaceColor: '#f8fafc',
  fontFamily: 'Be Vietnam Pro',
  headerText: 'CÔNG TY TNHH GIẢI PHÁP CÔNG NGHỆ VIỆT NAM · MST: 0109876543',
  footerText: 'Tài liệu nội bộ & đối tác · Bảo mật thông tin',
  sealLineTop: 'CÔNG TY TNHH GIẢI PHÁP CÔNG NGHỆ VN',
  sealLineBottom: 'MST: 0109876543 · TP. HÀ NỘI',
  updatedAt: Date.now(),
};

export function loadBrandKits(): VinaBrandKitProfile[] {
  try {
    const raw = localStorage.getItem(BRAND_KITS_STORAGE_KEY);
    if (!raw) return [DEFAULT_BRAND_KIT];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return [DEFAULT_BRAND_KIT];
    return parsed as VinaBrandKitProfile[];
  } catch {
    return [DEFAULT_BRAND_KIT];
  }
}

export function saveBrandKits(kits: VinaBrandKitProfile[]): void {
  try {
    localStorage.setItem(BRAND_KITS_STORAGE_KEY, JSON.stringify(kits));
  } catch {
    // ignore storage quota errors
  }
}

export function getActiveBrandKitId(): string {
  try {
    return localStorage.getItem(ACTIVE_BRAND_KIT_KEY) || DEFAULT_BRAND_KIT.id;
  } catch {
    return DEFAULT_BRAND_KIT.id;
  }
}

export function setActiveBrandKitId(id: string): void {
  try {
    localStorage.setItem(ACTIVE_BRAND_KIT_KEY, id);
  } catch {
    // ignore
  }
}

export function getActiveBrandKit(): VinaBrandKitProfile {
  const kits = loadBrandKits();
  const activeId = getActiveBrandKitId();
  return kits.find((k) => k.id === activeId) || kits[0] || DEFAULT_BRAND_KIT;
}
