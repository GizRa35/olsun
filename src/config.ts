import { Platform } from 'react-native';

// Pro ürünleri (App Store Connect ve Play Console'da aynı kimlikle oluşturulur)
export const SKU_MONTH = 'olsun_aylik';
export const SKU_YEAR = 'olsun_yillik';
export const SUB_SKUS = [SKU_MONTH, SKU_YEAR];

// Google AdMob ödüllü reklam birimleri. Mağaza sürümü dışında (TestFlight, deneme) Google'ın deneme reklamı gösterilir:
// kendi reklamını izlemek AdMob hesabını riske atar.
const REWARDED = { ios: 'ca-app-pub-3152735988964853/8805620226', android: 'ca-app-pub-3152735988964853/8614048536' };
const TEST = { ios: 'ca-app-pub-3940256099942544/1712485313', android: 'ca-app-pub-3940256099942544/5224354917' };
const os = Platform.OS === 'ios' ? 'ios' : 'android';
export const REWARDED_ID = __DEV__ || process.env.EXPO_PUBLIC_REKLAM !== 'gercek' ? TEST[os] : REWARDED[os];

export const FREE_BOARDS = 1;
export const REWARD_HOURS = 24;

/** Stok fotoğraf arama aracısı (Pixabay anahtarı sunucuda gizli kalır). Boşsa arama gizlenir. */
export const STOCK_URL = 'https://hpmyvxntziwwdbnlthgk.supabase.co/functions/v1/stok-foto';
/** Herkese açık (anon) anahtar: yalnızca bu fonksiyonu çağırmaya yarar */
export const STOCK_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhwbXl2eG50eml3d2Ribmx0aGdrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMjYxOTMsImV4cCI6MjExMTcwMjE5M30.b6WmPUsWc6zCAYHehRnGrkUMSAhkaHr001kJ4VB_qBU';

export const SUPPORT_EMAIL = 'gizem_kiraz35@hotmail.com';
export const PRIVACY_URL = 'https://gizra35.github.io/foodlens-legal/olsun-gizlilik.html';
export const TERMS_URL = os === 'ios' ? 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/' : 'https://play.google.com/about/play-terms/';
