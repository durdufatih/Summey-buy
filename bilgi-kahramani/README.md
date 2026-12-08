# 🦸 Bilgi Kahramanı Zıpzıp

1. sınıf öğrencileri için genel yetenek oyunu. Sorular **sesli okunur**, çocuk
cevabı seçer; her doğru cevapta kahraman **Zıpzıp yeni bir süper güç** kazanır
ve bu güç animasyonla gösterilir (zıplama, uçma, süper hız, kalkan, ateş topu,
buz, görünmezlik, dev olma, gökkuşağı, ışınlanma, şimşek, yıldız kral).
12 gücün hepsi açılınca Zıpzıp seviye atlar ve pelerininin rengi değişir.

**Soru türleri:** sayma, toplama, çıkarma, büyük-küçük, sayı örüntüleri,
önce/sonra gelen sayı, şekil örüntüleri, farklı olanı bulma, renkler,
hayvanlar, şekiller, günler, mevsimler, zıt anlamlılar, meslekler, günlük hayat.

## 📱 Telefona kurma (Android)

1. Telefondan şu bağlantıyı açın, **Zipzip.apk** inecek:
   https://github.com/durdufatih/Summey-buy/raw/ccr-9edda5d6-4zp5dz/bilgi-kahramani/indir/Zipzip.apk
2. İnen dosyaya dokunun → **Yükle**.
3. İlk seferde "Bilinmeyen kaynaklardan yüklemeye izin ver" demeniz gerekebilir.

APK, `bilgi-kahramani/` klasörüne yapılan her push'ta GitHub Actions
(`.github/workflows/build-apk.yml`) tarafından otomatik derlenir.
Uygulama internetsiz çalışır; sesli okuma telefonun kendi Türkçe sesini kullanır
(ses gelmezse: Ayarlar → Metin okuma (TTS) → Google Konuşma Hizmetleri, dil Türkçe).

## 💻 Tarayıcıda / iPhone'da

`www/index.html` dosyası tek başına çalışır. HTTPS üzerinden açıp tarayıcı
menüsünden **"Ana ekrana ekle"** derseniz uygulama gibi kurulur (PWA).
