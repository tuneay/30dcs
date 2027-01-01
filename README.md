# 30Dcs⁺

30 günde bilgisayar biliminde ileri bir noktaya gelmek için çalışma saati. Birinci ekranda sayaç koşar, ikinci ekranda günün programı ve o günün konusunu elle oynatan bir deney durur.

## İndir

| | |
|---|---|
| **Windows 10 / 11** | **[30Dcs-Kurulum.exe](https://github.com/tuneay/30dcs/releases/latest/download/30Dcs-Kurulum.exe)** |
| Mac (M1 ve sonrası) | [30Dcs-Mac.zip](https://github.com/tuneay/30dcs/releases/latest/download/30Dcs-Mac.zip) |
| Tarayıcı, kurulumsuz | [30Dcs-web.html](https://github.com/tuneay/30dcs/releases/latest/download/30Dcs-web.html) |

### Windows'a kurma

1. Yukarıdaki **30Dcs-Kurulum.exe** bağlantısına tıkla.
2. Edge "yaygın olarak indirilmiyor" derse indirmenin yanındaki **…** menüsünden **Sakla**'yı, sonra **Yine de sakla**'yı seç.
3. İnen dosyaya çift tıkla. Mavi "Windows kişisel bilgisayarınızı korudu" ekranı gelirse **Ek bilgi**, sonra **Yine de çalıştır**. Uygulamanın ücretli bir yayıncı sertifikası olmadığı için çıkar.
4. Kurulum bitince uygulama kendiliğinden açılır. Kısayolu masaüstünde ve Başlat menüsünde durur. Yönetici izni istemez.

Yeni sürümü eskisinin üstüne kur. Kayıtların `%APPDATA%\30Dcs` klasöründe durur, kurulum oraya dokunmaz.

### Mac'e kurma

Zip'i aç, **30Dcs**'yi Uygulamalar klasörüne taşı ve çift tıkla. macOS engellerse Sistem Ayarları → Gizlilik ve Güvenlik → **Yine de Aç**.

## İki ekranla kullanma

![Program penceresi](docs/program.jpg)

Saatin üstündeki **Program** düğmesine (ya da **P** tuşuna) bas. Pencere öbür ekranda tam boy açılır ve bir dahaki açılışta yerine geri gelir.

- **Solda** günün dört bloğu: ne yapılacak, nasıl, hangi kaynaktan. **Başlat** deyince sayaç öbür ekranda koşar.
- **Sağda** o günün konusuna ait deney. Basılı tut, sürükle, tıkla. Adına tıklayınca istediğin başka deneye geçersin.
- **Altta** 30 günün tamamı bir sinir ağı: her gün bir katman, her blok bir nöron. Biten blok yanar.

![Saat](docs/saat.jpg)

| Tuş | |
|---|---|
| Boşluk | başlat, duraklat, sürdür |
| ← → | program penceresinde gün değiştir |
| ↑ ↓, rakamlar | süreyi ayarla |
| P, K, S, M, F | program, kayıtlar, sahne, küçük pencere, tam ekran |

## Geliştirme

```bash
npm install
npm start          # uygulamayı açar
npm test           # mantık testleri
npm run win        # dist/ içine Windows kurulumu
npm run mac        # dist/ içine Mac uygulaması
```

Programın metni `src/plan.json` içindedir. Yazı tipleri Instrument Sans ve JetBrains Mono, SIL Open Font License ile (`src/fonts`). Simgeler Lucide, ISC lisansıyla.
