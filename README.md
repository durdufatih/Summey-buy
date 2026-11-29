# 🌐 Anlık Çeviri — Türkçe → İngilizce

Türkçe konuşmayı **anlık olarak dinleyip İngilizceye çeviren**, sesli ve yazılı
çalışan, seviye seviye pratik paragrafları içeren bir web uygulaması.
Kurulum ve sunucu gerektirmez; tamamen tarayıcıda çalışır.

## Özellikler

- 🎤 **Sesli Çeviri:** Mikrofonla Türkçe dinler (Web Speech API, `tr-TR`),
  kesinleşen her cümleyi anında İngilizceye çevirir ve isterseniz sesli okur.
- ✍️ **Yazılı Çeviri:** Türkçe metni yazarken otomatik (veya butonla) çevirir,
  İngilizcesini dinletebilir ve panoya kopyalayabilirsiniz.
- 📚 **Seviyeli Pratik:** A1'den B2+'ya kadar seviyelendirilmiş paragraflar.
  Her paragraf cümle cümle çalışılır.
- 🛟 **Destek Modu:** Cümleler ve çevirileri gizli başlar; önce dinleyip kendiniz
  çevirmeyi denersiniz, takılınca **“Cümleyi Göster”** ve **“Çeviriyi Göster”**
  butonlarıyla destek alırsınız.

## Çalıştırma

Herhangi bir statik sunucuyla açmanız yeterli:

```bash
# Python ile
python3 -m http.server 8000
# sonra tarayıcıda: http://localhost:8000
```

> **Not:** Mikrofon erişimi için sayfanın `localhost` veya HTTPS üzerinden
> açılması gerekir. Konuşma tanıma en iyi Chrome / Edge tarayıcılarında çalışır.

## Teknik Detaylar

| Bileşen | Teknoloji |
|---|---|
| Konuşma tanıma | Web Speech API (`SpeechRecognition`, dil `tr-TR`) |
| Seslendirme | Web Speech API (`speechSynthesis`) |
| Çeviri | Google translate ücretsiz ucu, yedek olarak MyMemory API (anahtar gerekmez) |
| Pratik içeriği | `js/paragraphs-data.js` içinde gömülü (çevrimdışı çalışır) |

## Dosya Yapısı

```
index.html              Uygulama iskeleti (3 sekme)
css/style.css           Arayüz stilleri
js/app.js               Sekmeler ve tüm arayüz mantığı
js/speech.js            Konuşma tanıma + seslendirme sarmalayıcısı
js/translator.js        Çeviri servisi (önbellekli, yedekli)
js/paragraphs-data.js   Seviye seviye pratik paragrafları
```

## Yeni Paragraf Ekleme

`js/paragraphs-data.js` dosyasındaki ilgili seviyenin `paragraphs` dizisine
yeni bir nesne ekleyin; her cümle için `tr` ve `en` alanlarını doldurmanız
yeterlidir.

---

# 💥 Kaos Arena — Android Oyunu

Özgün karakterlerle hızlı, yukarıdan görünümlü arena savaş oyunu. **Her gün gece yarısı
yeni bir "Günün Mini'si"** gelir: farklı mod + özel kural + yeni harita + günün kahramanı.

## 📱 Telefona indirme (APK)

1. Telefonda GitHub'da **`apk/KaosArena.apk`** dosyasını aç ve **İndir** (⬇) düğmesine bas.
2. İnen dosyayı aç. Android "bilinmeyen kaynaklar" izni sorarsa izin ver ve **Yükle**'ye bas.
3. "Play Protect" uyarısı çıkarsa **Yine de yükle**'yi seç (uygulama Play Store dışından geldiği için).

APK'yı yeniden derlemek için (Gradle gerekmez):

```bash
sudo apt-get install aapt apksigner dalvik-exchange zipalign android-sdk-platform-23 default-jdk
android/build-apk.sh        # çıktı: apk/KaosArena.apk
```

GitHub Actions açıksa aynı betik her değişiklikte çalışıp APK'yı Releases sayfasına da koyar.
Yeni sürüm eskisinin üzerine kurulur, kayıtlar korunur.

> `android/kaos-arena.keystore` yalnızca kişisel kurulumlar içindir (şifresi açıkta);
> Google Play'e yüklemek için kendi gizli anahtarınızla imzalayın.

## Karakterler

| | Karakter | Rol | Süper |
|---|---|---|---|
| ⚡ | Volt | Şimşek Nişancı | Fırtına — 3 düşmana yıldırım |
| 🪨 | Granit | Taş Tank | Deprem — savurup sersemletir |
| 🧚 | Lumi | Işık Şifacısı | Işık Bahçesi — iyileştirme alanı |
| 🐸 | Zıpzıp | Bomba Kurbağa | Mega Zıplama — duvar üstünden atlar |
| 🔥 | Kor | Alev Suikastçı | Alev Atılışı — ileri atılır |
| 🐧 | Pengo | Buz Kontrolcü | Buz Fırtınası — çevresini dondurur |
| 🍄 | Sporik | Mantar Mühendis | Mantar Kule — otomatik kule diker |
| 🦖 | Rexo | Ateş Dinozoru | Öfke Modu — hız + güç |

## Modlar

💎 Kristal Avı · ☠️ Son Kalan · 👹 Dev Avı (boss) · 🧟 Dalga Savunması · 🥊 Tek Can · 🪙 Altın Yağmuru

Günlük kurallar: Turbo, Dev Mermiler, Süper Yağmuru, Cam Toplar, Karanlık Gece,
Şifa Kaynakları, Sınırsız Cephane, Patlayan Veda.

## Tarayıcıda deneme

```bash
cd oyun && python3 -m http.server 8000   # http://localhost:8000
```
