// Kaos Arena — oyun verileri (karakterler, modlar, günlük değiştiriciler)
'use strict';

const CHARACTERS = [
  {
    id: 'volt', name: 'Volt', emoji: '⚡', color: '#f5c518', role: 'Şimşek Nişancı',
    hp: 4200, speed: 235, reload: 1.3, superCost: 4200, price: 0,
    attack: { type: 'bullet', count: 1, spread: 0, speed: 950, range: 540, dmg: 900, r: 9, color: '#fff36b', chain: true, cd: 0.35 },
    attackName: 'Şimşek Topu', attackDesc: 'Hızlı bir şimşek fırlatır; isabet ettiği düşmanın yanındakine sıçrar.',
    superName: 'Fırtına', superDesc: 'En yakın 3 düşmana yıldırım düşürür ve onları sersemletir.', superRange: 460,
  },
  {
    id: 'granit', name: 'Granit', emoji: '🪨', color: '#8d8fa3', role: 'Taş Tank',
    hp: 8100, speed: 205, reload: 1.5, superCost: 5200, price: 0,
    attack: { type: 'bullet', count: 5, spread: 0.55, speed: 780, range: 320, dmg: 400, r: 8, color: '#c9c3b5', cd: 0.45 },
    attackName: 'Çakıl Saçması', attackDesc: 'Yakın mesafede yelpaze şeklinde 5 taş fırlatır.',
    superName: 'Deprem', superDesc: 'Yere vurur; çevresindeki herkesi savurup sersemletir, kutuları kırar.', superRange: 170,
  },
  {
    id: 'lumi', name: 'Lumi', emoji: '🧚', color: '#7de3d6', role: 'Işık Şifacısı',
    hp: 3400, speed: 228, reload: 1.6, superCost: 4000, price: 150,
    attack: { type: 'bullet', count: 1, spread: 0, speed: 1350, range: 760, dmg: 1050, r: 7, color: '#c8fff8', pierce: true, cd: 0.45 },
    attackName: 'Işık Hüzmesi', attackDesc: 'Çok uzağa giden, düşmanların içinden geçen bir ışık hüzmesi.',
    superName: 'Işık Bahçesi', superDesc: 'Seçtiği yere dostları iyileştiren, düşmanları yakan bir ışık alanı kurar.', superRange: 420,
  },
  {
    id: 'zipzip', name: 'Zıpzıp', emoji: '🐸', color: '#5fcf52', role: 'Bomba Kurbağa',
    hp: 3600, speed: 222, reload: 1.5, superCost: 4300, price: 0,
    attack: { type: 'lob', speed: 0, range: 480, dmg: 1200, r: 75, color: '#3a7d2c', cd: 0.4 },
    attackName: 'Balçık Bombası', attackDesc: 'Duvarların üzerinden aşan, düştüğü yerde patlayan bomba atar.',
    superName: 'Mega Zıplama', superDesc: 'Duvarların üstünden zıplar, indiği yerde büyük hasar verir.', superRange: 520,
  },
  {
    id: 'kor', name: 'Kor', emoji: '🔥', color: '#ff6b35', role: 'Alev Suikastçı',
    hp: 4700, speed: 258, reload: 1.1, superCost: 3600, price: 200,
    attack: { type: 'slash', speed: 720, range: 125, dmg: 1250, r: 44, color: '#ffb347', cd: 0.32 },
    attackName: 'Kor Pençe', attackDesc: 'Önündeki geniş alanı alevli pençeyle keser.',
    superName: 'Alev Atılışı', superDesc: 'Hedef yönüne ışık hızında atılır, yolundakileri yakar.', superRange: 380,
  },
  {
    id: 'pengo', name: 'Pengo', emoji: '🐧', color: '#6fb7ff', role: 'Buz Kontrolcü',
    hp: 4800, speed: 215, reload: 1.4, superCost: 4600, price: 200,
    attack: { type: 'bullet', count: 2, spread: 0.12, speed: 820, range: 480, dmg: 620, r: 9, color: '#d9f1ff', slow: true, cd: 0.4 },
    attackName: 'Buz Kristali', attackDesc: 'İki buz kristali atar; vurduğu düşmanı yavaşlatır.',
    superName: 'Buz Fırtınası', superDesc: 'Çevresindeki tüm düşmanları dondurur.', superRange: 230,
  },
  {
    id: 'sporik', name: 'Sporik', emoji: '🍄', color: '#d65db1', role: 'Mantar Mühendis',
    hp: 3900, speed: 220, reload: 1.4, superCost: 4000, price: 250,
    attack: { type: 'bullet', count: 3, spread: 0.3, speed: 620, range: 440, dmg: 430, r: 10, color: '#f7a8e0', pierce: true, cd: 0.4 },
    attackName: 'Spor Bulutu', attackDesc: 'Düşmanların içinden geçen 3 spor topu üfler.',
    superName: 'Mantar Kule', superDesc: 'Düşmanlara otomatik ateş eden bir mantar kule diker.', superRange: 320,
  },
  {
    id: 'rexo', name: 'Rexo', emoji: '🦖', color: '#2fbf71', role: 'Ateş Dinozoru',
    hp: 6400, speed: 225, reload: 1.2, superCost: 4800, price: 300,
    attack: { type: 'flame', count: 7, spread: 0.55, speed: 640, range: 270, dmg: 175, r: 13, color: '#ff8c1a', pierce: true, cd: 0.38 },
    attackName: 'Alev Nefesi', attackDesc: 'Kısa mesafeye yelpaze şeklinde alev püskürtür.',
    superName: 'Öfke Modu', superDesc: '6 saniye boyunca daha hızlı koşar, daha hızlı ve sert vurur; canı dolar.', superRange: 9999,
  },
];

const BOSS_CHAR = {
  id: 'boss', name: 'Taş Kral', emoji: '👹', color: '#7a4b9c', role: 'Boss',
  hp: 110000, speed: 115, reload: 1, superCost: 1e9, radius: 58,
  attack: { type: 'bullet', count: 1, spread: 0, speed: 520, range: 900, dmg: 900, r: 16, color: '#c27cff', cd: 1 },
};

const ZOMBIE_CHAR = {
  id: 'zombi', name: 'Bataklık Yaratığı', emoji: '🧟', color: '#6b8f5e', role: 'Yaratık',
  hp: 1400, speed: 150, reload: 1, superCost: 1e9, radius: 21,
  attack: { type: 'melee', range: 14, dmg: 500, cd: 0.9 },
};

const BIG_ZOMBIE_CHAR = {
  id: 'devzombi', name: 'Bataklık Devi', emoji: '🐊', color: '#3f6b3a', role: 'Dev Yaratık',
  hp: 16000, speed: 120, reload: 1, superCost: 1e9, radius: 42,
  attack: { type: 'melee', range: 18, dmg: 1400, cd: 1.1 },
};

const TURRET_CHAR = {
  id: 'kule', name: 'Mantar Kule', emoji: '🍄', color: '#a8478a', role: 'Kule',
  hp: 3000, speed: 0, reload: 1, superCost: 1e9, radius: 22,
  attack: { type: 'bullet', count: 1, spread: 0, speed: 700, range: 430, dmg: 420, r: 9, color: '#f7a8e0', cd: 0.7 },
};

const MODES = [
  { id: 'gem', name: 'Kristal Avı', emoji: '💎', teams: true, time: 150,
    desc: '3v3 — Ortadaki madenden çıkan kristalleri topla. Takımın 10 kristali 10 saniye tutarsa kazanırsınız!',
    floor: ['#3d6b47', '#44754f'], wall: ['#7a5236', '#9b6a46'] },
  { id: 'showdown', name: 'Son Kalan', emoji: '☠️', teams: false, time: 0,
    desc: '6 kişi, herkes tek başına. Kutuları kır, güç kristali topla, zehirli sisten kaç. Son ayakta kalan kazanır!',
    floor: ['#8b7a4b', '#94835a'], wall: ['#5b4a32', '#76603f'] },
  { id: 'boss', name: 'Dev Avı', emoji: '👹', teams: true, time: 180,
    desc: '2 takım arkadaşınla birlikte dev Taş Kral’ı 3 dakika içinde yen!',
    floor: ['#4a4960', '#52516a'], wall: ['#2f2e40', '#43425a'] },
  { id: 'waves', name: 'Dalga Savunması', emoji: '🧟', teams: true, time: 0,
    desc: 'Bataklık yaratıklarının 5 dalgasına dayan. Son dalgada Bataklık Devi geliyor!',
    floor: ['#3b5546', '#415d4d'], wall: ['#2b3b2f', '#3c5241'] },
  { id: 'knockout', name: 'Tek Can', emoji: '🥊', teams: true, time: 120,
    desc: '3v3 — Herkesin tek canı var. Rakip takımı ilk silen kazanır!',
    floor: ['#56678a', '#5d6f93'], wall: ['#34405a', '#465577'] },
  { id: 'coins', name: 'Altın Yağmuru', emoji: '🪙', teams: true, time: 90,
    desc: '3v3 — Gökten altın yağıyor! 90 saniye sonunda en çok altını olan takım kazanır. Yenilen altınlarının yarısını düşürür.',
    floor: ['#7a6a3c', '#837246'], wall: ['#4f3f22', '#6b5730'] },
];

const MODIFIERS = [
  { id: 'speed', name: 'Hız Çılgınlığı', adj: 'Turbo', emoji: '💨', desc: 'Herkes %35 daha hızlı koşuyor.' },
  { id: 'bigshot', name: 'Dev Mermiler', adj: 'Dev', emoji: '🎯', desc: 'Bütün mermiler 2 kat büyük.' },
  { id: 'supers', name: 'Süper Yağmuru', adj: 'Süper', emoji: '🌟', desc: 'Süperler 2,5 kat hızlı doluyor.' },
  { id: 'glass', name: 'Cam Toplar', adj: 'Kırılgan', emoji: '🥚', desc: 'Herkesin canı %40 daha az.' },
  { id: 'night', name: 'Karanlık Gece', adj: 'Gece', emoji: '🌙', desc: 'Görüş alanı çok dar — çalılara dikkat!' },
  { id: 'heal', name: 'Şifa Kaynakları', adj: 'Şifalı', emoji: '💚', desc: 'Haritada sık sık can iksiri çıkıyor.' },
  { id: 'ammo', name: 'Sınırsız Cephane', adj: 'Çılgın', emoji: '🔫', desc: 'Mermiler 3 kat hızlı doluyor.' },
  { id: 'boom', name: 'Patlayan Veda', adj: 'Patlayıcı', emoji: '💥', desc: 'Yenilen herkes patlayarak etrafa hasar veriyor!' },
];

const BOT_NAMES = [
  'Bulut', 'Tarçın', 'Fındık', 'Kartal', 'Mısır', 'Pofuduk', 'Zeytin', 'Roket', 'Turşu',
  'Pamuk', 'Leblebi', 'Simit', 'Kaptan', 'Gofret', 'Çılgın', 'Yıldız', 'Duman', 'Boncuk',
  'Lokum', 'Bıcır', 'Karamel', 'Fırtına', 'Kestane', 'Ninja', 'Paşa',
];
