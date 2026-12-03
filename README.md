# Kiki Belajar v2.6

Aplikasi pembelajaran Pra-Sekolah dan Sekolah Rendah (SRK dan SRA). Berjalan dalam pelayar pada `http://localhost:<port>` dan boleh dikongsi dengan peranti lain pada WiFi yang sama.

## Struktur
| Folder | Isi |
|---|---|
| `app/index.html` | Aplikasi (satu fail, sumber utama) |
| `server-node/` | Pelayan Node.js (`server.js`, tiada pakej luar) |
| `server-python/` | Pelayan Python (`server.py`, tiada pakej luar) |
| `desktop/` | Aplikasi desktop Electron dengan pelayan terbenam (.exe dan .dmg) |
| `scripts/sync.js` | Menyalin `index.html` dan `server.js` ke folder binaan |
| `.github/workflows/build.yml` | Binaan automatik di GitHub Actions |

## Menjalankan tanpa memasang apa-apa binaan
- Windows: klik dua kali `mulakan.bat`
- Mac: klik dua kali `mulakan.command` (kali pertama: klik kanan, Open)
- Terminal: `node server-node/server.js` atau `python3 server-python/server.py`
  (pilihan: `--port 8080`, `--local` untuk komputer ini sahaja)

Buka alamat yang dipaparkan. Pelayan juga memaparkan alamat `http://192.168.x.x:port` untuk peranti lain.

Jika Node.js memberi ralat `Symbol not found ... libc++` pada macOS lama, gunakan Python (`mulakan.command` memilih Python secara automatik jika Node tidak boleh dijalankan).

## Tetapan perkongsian (dalam aplikasi)
Buka **⚙️ Tetapan perkongsian** pada skrin utama (dilindungi PIN ibu bapa atau guru) atau pada skrin log masuk.
- **Alamat dan kod QR:** semua alamat rangkaian pelayan dan kod QR untuk diimbas oleh telefon atau tablet.
- **Rangkaian dan port:** pilih semua rangkaian, komputer ini sahaja, atau satu IP tertentu, serta port. Berkuat kuasa serta-merta tanpa memulakan semula.
- **Kata laluan pelayan:** peranti lain perlu memasukkan kata laluan sebelum membuka aplikasi.
- **Sambung ke pelayan lain:** untuk peranti yang membuka `index.html` terus, masukkan alamat pelayan untuk berkongsi data.

Tetapan rangkaian, port dan kata laluan hanya boleh diubah daripada komputer yang menjalankan pelayan (bukan daripada peranti lain). Aplikasi tidak boleh menukar alamat IP komputer; ia hanya memilih rangkaian yang didengar pelayan. Tetapan disimpan dalam `data/config.json`.

## Membina .exe dan .dmg menggunakan git (GitHub Actions)
1. Cipta repositori GitHub, kemudian dalam folder ini:
   ```
   git init
   git add .
   git commit -m "Kiki Belajar v2.6"
   git branch -M main
   git remote add origin https://github.com/<akaun>/<repositori>.git
   git push -u origin main
   ```
2. Pada GitHub: tab **Actions**, pilih **Bina Kiki Belajar**, tekan **Run workflow**. Selepas selesai, muat turun fail daripada bahagian **Artifacts**.
3. Atau tolak tag untuk membuat Release automatik: `git tag v2.6.0 && git push --tags`.

Hasil binaan:
- `desktop`: Kiki Belajar Setup (.exe pemasang dan versi portable) dan .dmg (Intel dan Apple Silicon). Aplikasi desktop menjalankan pelayan di dalamnya, jadi perkongsian terus berfungsi.
- `server-node`: `kiki-server-node-win-x64.exe`, `kiki-server-node-mac-arm64`, `kiki-server-node-mac-x64`.
- `server-python`: `kiki-server-python.exe` (Windows) dan binaan Mac.

Binaan di atas **belum ditandatangani**. Windows SmartScreen: tekan More info, kemudian Run anyway. Mac: klik kanan, Open; jika mesej "rosak" muncul, jalankan `xattr -cr "/Applications/Kiki Belajar.app"`. Fail binaan pelayan menyimpan data dalam folder `data` di sebelah fail .exe.

Skrip aliran kerja belum diuji pada GitHub. Jika ada langkah yang gagal, salin mesej ralat daripada log Actions.

## Keserasian
- Pelayar komputer: Chrome, Edge, Firefox dan Safari pada Windows dan Mac.
- iPhone dan iPad: buka alamat pelayan dalam Safari (atau imbas kod QR). Tekan Kongsi, kemudian Tambah ke Skrin Utama untuk ikon aplikasi. iOS tidak boleh menjalankan pelayan.
- Pada alamat `http://192.168.x.x`, pelayar menyekat mikrofon, jadi Latihan Pertuturan menggunakan penilaian orang dewasa. Mikrofon hanya berfungsi pada `localhost` atau HTTPS (Chrome dan Edge).
- Suara komputer bergantung pada suara yang dipasang pada setiap peranti. Gunakan butang 🔈 Uji untuk menyemaknya.
- Windows Firewall akan bertanya sekali; benarkan akses pada rangkaian peribadi (Private) supaya peranti lain boleh menyambung.

## Keselamatan
Sambungan menggunakan HTTP biasa pada rangkaian setempat. Kata laluan pelayan menghalang pengguna biasa tetapi tidak disulitkan semasa penghantaran. Gunakan rangkaian rumah atau sekolah yang dipercayai.
