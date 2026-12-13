
import { Printer } from "@capgo/capacitor-printer";

/* =====================================================
   KWITANSIKU - SCRIPT ANDROID
   Penyimpanan lama tetap dipertahankan
===================================================== */

"use strict";

const KEY_KWITANSI = "kwitansiku_data_v2";
const KEY_PERUSAHAAN = "kwitansiku_perusahaan_v2";

const $ = id => document.getElementById(id);

function bacaData(key, cadangan) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? cadangan;
  } catch (error) {
    console.error("Data tidak dapat dibaca:", error);
    return cadangan;
  }
}

let daftarKwitansi = bacaData(KEY_KWITANSI, []);
let pengaturan = bacaData(KEY_PERUSAHAAN, {});
let logoPerusahaan = pengaturan.logo || "";
let kwitansiAktifId = null;

if (!Array.isArray(daftarKwitansi)) daftarKwitansi = [];
if (!pengaturan || typeof pengaturan !== "object") pengaturan = {};

function simpanData() {
  try {
    localStorage.setItem(KEY_KWITANSI, JSON.stringify(daftarKwitansi));
    return true;
  } catch (error) {
    alert("Penyimpanan gagal. Ruang penyimpanan mungkin penuh.");
    console.error(error);
    return false;
  }
}

function simpanPengaturan() {
  try {
    localStorage.setItem(KEY_PERUSAHAAN, JSON.stringify(pengaturan));
    return true;
  } catch (error) {
    alert("Pengaturan gagal disimpan. Coba gunakan logo lebih kecil.");
    console.error(error);
    return false;
  }
}

/* =====================================================
   FUNGSI UMUM
===================================================== */

function rupiah(nilai) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(Number(nilai) || 0);
}

function aman(teks) {
  return String(teks ?? "").replace(/[&<>"']/g, karakter => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[karakter]);
}

function tanggalHariIni() {
  const sekarang = new Date();
  const lokal = new Date(
    sekarang.getTime() - sekarang.getTimezoneOffset() * 60000
  );
  return lokal.toISOString().slice(0, 10);
}

function tanggalIndonesia(tanggal) {
  if (!tanggal) return "-";

  const valid = new Date(tanggal + "T00:00:00");
  if (Number.isNaN(valid.getTime())) return "-";

  return valid.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  });
}

function terbilang(nilai) {
  const n = Math.floor(Number(nilai));

  const kata = [
    "", "satu", "dua", "tiga", "empat", "lima",
    "enam", "tujuh", "delapan", "sembilan",
    "sepuluh", "sebelas"
  ];

  function baca(x) {
    if (x < 12) return kata[x];
    if (x < 20) return baca(x - 10) + " belas";
    if (x < 100)
      return baca(Math.floor(x / 10)) + " puluh " + baca(x % 10);
    if (x < 200) return "seratus " + baca(x - 100);
    if (x < 1000)
      return baca(Math.floor(x / 100)) + " ratus " + baca(x % 100);
    if (x < 2000) return "seribu " + baca(x - 1000);
    if (x < 1000000)
      return baca(Math.floor(x / 1000)) + " ribu " + baca(x % 1000);
    if (x < 1000000000)
      return baca(Math.floor(x / 1000000)) + " juta " + baca(x % 1000000);
    if (x < 1000000000000)
      return baca(Math.floor(x / 1000000000)) + " miliar " + baca(x % 1000000000);
    return "angka terlalu besar";
  }

  if (!Number.isFinite(n) || n <= 0) return "-";
  return baca(n).replace(/\s+/g, " ").trim() + " rupiah";
}

function nomorBaru() {
  const hari = tanggalHariIni().replaceAll("-", "");
  const jumlah = daftarKwitansi.filter(k =>
    String(k.nomor || "").includes(hari)
  ).length + 1;

  return "KW-" + hari + "-" + String(jumlah).padStart(4, "0");
}

function warnaValid(warna, cadangan) {
  return /^#[0-9a-fA-F]{6}$/.test(String(warna || ""))
    ? warna
    : cadangan;
}

function angkaDalamRentang(nilai, minimum, maksimum, cadangan) {
  const angka = Number(nilai);
  if (!Number.isFinite(angka)) return cadangan;
  return Math.min(maksimum, Math.max(minimum, angka));
}

/* =====================================================
   NAVIGASI
===================================================== */

function bukaHalaman(nama) {
  document.querySelectorAll(".page").forEach(el =>
    el.classList.remove("active")
  );

  document.querySelectorAll(".nav").forEach(el =>
    el.classList.remove("active")
  );

  const halaman = $(nama);
  if (!halaman) return;

  halaman.classList.add("active");

  document.querySelectorAll('.nav[data-page="' + nama + '"]').forEach(el =>
    el.classList.add("active")
  );

  const judul = {
    dashboard: "Dashboard",
    buat: "Buat Kwitansi",
    konsumen: "Data Konsumen",
    riwayat: "Riwayat Kwitansi",
    pengaturan: "Pengaturan"
  };

  $("pageTitle").textContent = judul[nama] || "KWITANSIKU";

  if (nama === "buat") {
    if (!kwitansiAktifId) {
      $("nomor").value = nomorBaru();
      $("tanggal").value = tanggalHariIni();
    }
    isiPilihanKonsumen();
  }

  if (nama === "konsumen") tampilkanKonsumen();
  if (nama === "riwayat") tampilkanRiwayat();
  if (nama === "dashboard") perbaruiDashboard();
}

document.querySelectorAll(".nav[data-page]").forEach(tombol => {
  tombol.addEventListener("click", () =>
    bukaHalaman(tombol.dataset.page)
  );
});

document.querySelectorAll("[data-goto]").forEach(tombol => {
  tombol.addEventListener("click", () =>
    bukaHalaman(tombol.dataset.goto)
  );
});

/* =====================================================
   DATA KONSUMEN
===================================================== */

function daftarKonsumen() {
  const hasil = new Map();

  daftarKwitansi.forEach(k => {
    const nama = String(k.nama || "").trim();
    if (!nama) return;

    const hp = String(k.hp || "").trim();
    const kunci = hp
      ? "hp:" + hp.replace(/\D/g, "")
      : "nama:" + nama.toLowerCase();

    const lama = hasil.get(kunci);

    if (!lama || String(k.tanggal) > String(lama.tanggal)) {
      hasil.set(kunci, {
        nama,
        hp,
        alamat: k.alamat || "",
        tanggal: k.tanggal
      });
    }
  });

  return [...hasil.values()].sort((a, b) =>
    a.nama.localeCompare(b.nama)
  );
}

function isiPilihanKonsumen() {
  const pilihan = $("pilihKonsumen");
  const sebelumnya = pilihan.value;
  const konsumen = daftarKonsumen();

  pilihan.innerHTML =
    '<option value="baru">＋ Konsumen Baru</option>';

  konsumen.forEach((k, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = k.nama + (k.hp ? " - " + k.hp : "");
    pilihan.appendChild(option);
  });

  if (sebelumnya !== "baru" &&
      Number(sebelumnya) < konsumen.length) {
    pilihan.value = sebelumnya;
  } else {
    pilihan.value = "baru";
  }
}

$("pilihKonsumen").addEventListener("change", () => {
  const nilai = $("pilihKonsumen").value;

  if (nilai === "baru") {
    $("nama").value = "";
    $("hp").value = "";
    $("alamat").value = "";
    return;
  }

  const konsumen = daftarKonsumen()[Number(nilai)];
  if (!konsumen) return;

  $("nama").value = konsumen.nama;
  $("hp").value = konsumen.hp;
  $("alamat").value = konsumen.alamat;
});

/* =====================================================
   SIMPAN KWITANSI
===================================================== */

function simpanKwitansi(diam = false) {
  const nama = $("nama").value.trim();
  const nominal = Number($("nominal").value);

  if (!pengaturan.nama) {
    alert("Isi identitas perusahaan terlebih dahulu di Pengaturan.");
    bukaHalaman("pengaturan");
    $("perusahaan").focus();
    return null;
  }

  if (!nama) {
    alert("Nama konsumen wajib diisi.");
    $("nama").focus();
    return null;
  }

  if (!Number.isFinite(nominal) || nominal <= 0) {
    alert("Jumlah uang harus lebih dari nol.");
    $("nominal").focus();
    return null;
  }

  if (!$("keterangan").value.trim()) {
    alert("Keterangan pembayaran wajib diisi.");
    $("keterangan").focus();
    return null;
  }

  const lama = kwitansiAktifId
    ? daftarKwitansi.find(item => item.id === kwitansiAktifId)
    : null;

  const data = {
    ...(lama || {}),
    id: lama ? lama.id : String(Date.now()),
    nomor: lama ? lama.nomor : ($("nomor").value || nomorBaru()),
    tanggal: lama ? ($("tanggal").value || tanggalHariIni()) : tanggalHariIni(),
    tempat: pengaturan.tempat || "Bandung",
    penerima: pengaturan.penerima || pengaturan.nama,
    nama,
    hp: $("hp").value.trim(),
    alamat: $("alamat").value.trim(),
    nominal,
    metode: $("metode").value,
    keterangan: $("keterangan").value.trim(),
    perusahaan: { ...pengaturan },
    dibuat: lama ? lama.dibuat : new Date().toISOString(),
    diperbarui: new Date().toISOString()
  };

  const sebelumnya = [...daftarKwitansi];
  const indexLama = daftarKwitansi.findIndex(item => item.id === data.id);

  if (indexLama >= 0) daftarKwitansi[indexLama] = data;
  else daftarKwitansi.push(data);

  if (!simpanData()) {
    daftarKwitansi = sebelumnya;
    return null;
  }

  kwitansiAktifId = data.id;
  $("nomor").value = data.nomor;
  $("tanggal").value = data.tanggal;
  $("btnSimpan").textContent = "Simpan Perubahan";
  $("statusForm").textContent =
    "Tersimpan: " + data.nomor + ". Kwitansi siap diedit atau dicetak.";

  perbaruiDashboard();
  tampilkanRiwayat();
  tampilkanKonsumen();

  if (!diam) {
    alert(lama
      ? "Perubahan kwitansi berhasil disimpan."
      : "Kwitansi berhasil disimpan. Data konsumen otomatis tersimpan."
    );
  }

  return data;
}

$("receiptForm").addEventListener("submit", event => {
  event.preventDefault();
  simpanKwitansi(false);
});

/* =====================================================
   TABEL KONSUMEN
===================================================== */

function tampilkanKonsumen() {
  const kata = ($("cariKonsumen").value || "").toLowerCase();

  const hasil = daftarKonsumen().filter(k =>
    k.nama.toLowerCase().includes(kata) ||
    k.hp.toLowerCase().includes(kata) ||
    k.alamat.toLowerCase().includes(kata)
  );

  $("tabelKonsumen").innerHTML = hasil.length
    ? hasil.map(k => `
      <tr>
        <td><strong>${aman(k.nama)}</strong></td>
        <td>${aman(k.hp || "-")}</td>
        <td>${aman(k.alamat || "-")}</td>
        <td>${tanggalIndonesia(k.tanggal)}</td>
      </tr>
    `).join("")
    : '<tr><td colspan="4">Belum ada data konsumen.</td></tr>';
}

$("cariKonsumen").addEventListener("input", tampilkanKonsumen);

/* =====================================================
   RIWAYAT KWITANSI
===================================================== */

function tampilkanRiwayat() {
  const kata = ($("cariKwitansi").value || "").toLowerCase();

  const hasil = [...daftarKwitansi].reverse().filter(k =>
    String(k.nomor || "").toLowerCase().includes(kata) ||
    String(k.nama || "").toLowerCase().includes(kata)
  );

  $("tabelKwitansi").innerHTML = hasil.length
    ? hasil.map(k => `
      <tr>
        <td><strong>${aman(k.nomor)}</strong></td>
        <td>${tanggalIndonesia(k.tanggal)}</td>
        <td>${aman(k.nama)}</td>
        <td>${rupiah(k.nominal)}</td>
        <td>
          <button class="small-btn" onclick="cetakKwitansi('${aman(k.id)}')">
            Cetak / PDF
          </button>
          <button class="small-btn danger" onclick="hapusKwitansi('${aman(k.id)}')">
            Hapus
          </button>
        </td>
      </tr>
    `).join("")
    : '<tr><td colspan="5">Belum ada kwitansi.</td></tr>';
}

$("cariKwitansi").addEventListener("input", tampilkanRiwayat);

/* =====================================================
   CETAK KWITANSI - ANDROID NATIVE PRINTER
===================================================== */

async function cetakKwitansi(id) {
  const k = daftarKwitansi.find(item =>
    String(item.id) === String(id)
  );

  if (!k) {
    alert("Data kwitansi tidak ditemukan.");
    return;
  }

  const p = pengaturan;

  const logo = p.logo || k.perusahaan?.logo || "";
  const tandaTangan = p.signature || k.perusahaan?.signature || "";
  const tempat = p.tempat || k.tempat || "Bandung";
  const penerima = p.penerima || p.nama || k.penerima || "";

  const logoUkuran = angkaDalamRentang(p.logoUkuran, 60, 180, 100);
  const warnaJudul = warnaValid(p.warnaJudul, "#102544");
  const warnaIsi = warnaValid(p.warnaIsi, "#334155");
  const warnaNominal = warnaValid(p.warnaNominal, "#102544");

  const watermarkAktif = p.watermarkAktif !== false;
  const watermarkTeks = String(p.watermarkTeks || "LUNAS").trim();
  const watermarkUkuran = angkaDalamRentang(
    p.watermarkUkuran, 20, 150, 64
  );
  const watermarkWarna = warnaValid(
    p.watermarkWarna, "#16803c"
  );

  const elemenLogo = logo
    ? `<img src="${logo}" alt="Logo perusahaan">`
    : "";

  const elemenTandaTangan = tandaTangan
    ? `<img class="kw-sign-img" src="${tandaTangan}" alt="Tanda tangan">`
    : "";

  const elemenWatermark = watermarkAktif && watermarkTeks
    ? `<div class="kw-watermark" style="font-size:${watermarkUkuran}px;color:${watermarkWarna}">${aman(watermarkTeks)}</div>`
    : "";

  const isiKwitansi = `
    <div class="kwitansi-print"
      style="
        --kw-logo-size:${logoUkuran}px;
        --kw-title-color:${warnaJudul};
        --kw-text-color:${warnaIsi};
        --kw-amount-color:${warnaNominal};
      ">

      ${elemenWatermark}

      <div class="kw-content">
        <div class="kw-header">
          <div class="kw-logo">${elemenLogo}</div>

          <div class="kw-company">
            <h2>${aman(p.nama || "")}</h2>
            <p>${aman(p.alamat || "")}</p>
            <p>${aman(p.telepon || "")}</p>
          </div>

          <div class="kw-header-label">BUKTI PEMBAYARAN</div>
        </div>

        <div class="kw-divider"></div>

        <h1 class="kw-title">KWITANSI</h1>

        <div class="kw-meta">
          <div>
            <strong>Nomor Kwitansi</strong><br>
            ${aman(k.nomor || "-")}
          </div>
          <div>
            <strong>Status Pembayaran</strong><br>
            LUNAS
          </div>
        </div>

        <div class="kw-recipient">
          <div class="kw-label">TELAH DITERIMA DARI</div>
          <div class="kw-name">${aman(k.nama || "-")}</div>
          ${k.alamat ? `<p>${aman(k.alamat)}</p>` : ""}
          ${k.hp ? `<p>${aman(k.hp)}</p>` : ""}
        </div>

        <div class="kw-payment">
          <div>
            <strong>JUMLAH UANG YANG DITERIMA</strong>
            <div class="kw-amount">${rupiah(k.nominal)}</div>
          </div>

          <div>
            <strong>TERBILANG</strong>
            <div class="kw-terbilang">${aman(terbilang(k.nominal))}</div>
          </div>

          <div class="kw-detail">
            <strong>KETERANGAN PEMBAYARAN</strong>
            <p>${aman(k.keterangan || "-")}</p>
          </div>

          <div class="kw-method">
            <strong>Metode Pembayaran:</strong>
            ${aman(k.metode || "-")}
          </div>
        </div>

        <div class="kw-footer">
          <div class="kw-signature">
            <p class="kw-place-date">
              ${aman(tempat)}, ${tanggalIndonesia(k.tanggal)}
            </p>
            <p>Penerima,</p>
            ${elemenTandaTangan}
            <div class="kw-sign-space"></div>
            <strong>${aman(penerima)}</strong>
          </div>
        </div>

        <div class="kw-note">
          Terima kasih atas kepercayaan Anda.
        </div>
      </div>
    </div>
  `;

  $("printArea").innerHTML = isiKwitansi;

  try {
    // Tunggu gambar logo dan tanda tangan selesai dimuat.
    const gambar = [...$("printArea").querySelectorAll("img")];

    await Promise.all(gambar.map(img => {
      if (img.complete) return Promise.resolve();

      return new Promise(resolve => {
        img.onload = resolve;
        img.onerror = resolve;
      });
    }));

    await Printer.printHtml({
      name: `Kwitansi ${k.nomor || ""}`.trim(),
      html: `
        <!DOCTYPE html>
        <html lang="id">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>Kwitansi ${aman(k.nomor)}</title>
          <style>
            @page {
              size: A4;
              margin: 12mm;
            }

            * {
              box-sizing: border-box;
            }

            body {
              margin: 0;
              padding: 0;
              font-family: Arial, sans-serif;
              color: var(--kw-text-color, #334155);
              background: #fff;
            }

            .kwitansi-print {
              position: relative;
              width: 100%;
              min-height: 260mm;
              padding: 12mm;
              overflow: hidden;
              background: white;
              color: var(--kw-text-color);
            }

            .kw-watermark {
              position: absolute;
              z-index: 0;
              top: 50%;
              left: 50%;
              width: 100%;
              text-align: center;
              font-weight: 900;
              opacity: .12;
              transform: translate(-50%, -50%) rotate(-30deg);
              pointer-events: none;
              white-space: nowrap;
            }

            .kw-content {
              position: relative;
              z-index: 1;
            }

            .kw-header {
              display: flex;
              align-items: center;
              gap: 15px;
            }

            .kw-logo img {
              display: block;
              max-width: var(--kw-logo-size);
              max-height: var(--kw-logo-size);
              object-fit: contain;
            }

            .kw-company {
              flex: 1;
            }

            .kw-company h2 {
              margin: 0 0 5px;
              color: var(--kw-title-color);
              font-size: 22px;
            }

            .kw-company p {
              margin: 3px 0;
              font-size: 11px;
            }

            .kw-header-label {
              font-size: 10px;
              font-weight: bold;
              color: var(--kw-title-color);
            }

            .kw-divider {
              height: 3px;
              margin: 18px 0;
              background: var(--kw-title-color);
            }

            .kw-title {
              margin: 15px 0;
              color: var(--kw-title-color);
              font-size: 27px;
              text-align: center;
              letter-spacing: 3px;
            }

            .kw-meta {
              display: flex;
              justify-content: space-between;
              gap: 20px;
              margin: 20px 0;
              padding: 12px;
              background: #f3f5f8;
              font-size: 12px;
            }

            .kw-recipient {
              margin: 25px 0;
            }

            .kw-label {
              margin-bottom: 8px;
              font-size: 11px;
              font-weight: bold;
            }

            .kw-name {
              font-size: 19px;
              font-weight: bold;
              color: var(--kw-title-color);
            }

            .kw-recipient p {
              margin: 4px 0;
              font-size: 12px;
            }

            .kw-payment {
              display: grid;
              gap: 17px;
              margin-top: 25px;
            }

            .kw-payment strong {
              font-size: 11px;
            }

            .kw-amount {
              margin-top: 7px;
              padding: 13px;
              border: 1px solid #d9e0e9;
              color: var(--kw-amount-color);
              font-size: 24px;
              font-weight: bold;
            }

            .kw-terbilang {
              margin-top: 7px;
              font-size: 13px;
              font-style: italic;
            }

            .kw-detail p {
              margin-top: 7px;
              font-size: 13px;
              line-height: 1.6;
            }

            .kw-method {
              font-size: 12px;
            }

            .kw-footer {
              display: flex;
              justify-content: flex-end;
              margin-top: 35px;
            }

            .kw-signature {
              width: 190px;
              text-align: center;
              font-size: 12px;
            }

            .kw-place-date {
              margin-bottom: 15px;
            }

            .kw-sign-img {
              display: block;
              width: 150px;
              height: 65px;
              margin: 5px auto;
              object-fit: contain;
            }

            .kw-sign-space {
              height: 12px;
            }

            .kw-note {
              margin-top: 30px;
              padding-top: 10px;
              border-top: 1px solid #d9e0e9;
              font-size: 10px;
              text-align: center;
            }

            @media print {
              body {
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }
            }
          </style>
        </head>
        <body>
          ${isiKwitansi}
        </body>
        </html>
      `
    });

  } catch (error) {
    console.error("Gagal membuka menu cetak:", error);
    alert(
      "Menu cetak gagal dibuka. Pastikan plugin printer sudah terpasang dan APK sudah diperbarui."
    );
  }
}

/* =====================================================
   CETAK DARI FORM
===================================================== */

$("btnCetak").addEventListener("click", async () => {
  const form = $("receiptForm");
  if (!form.reportValidity()) return;

  const data = simpanKwitansi(true);
  if (!data) return;

  await cetakKwitansi(data.id);
});

/* =====================================================
   PILIH / EDIT KWITANSI
===================================================== */

function isiPilihanEdit() {
  const pilih = $("pilihEdit");
  pilih.innerHTML = "";

  if (!daftarKwitansi.length) {
    pilih.innerHTML =
      '<option value="">Belum ada kwitansi tersimpan</option>';
    return;
  }

  [...daftarKwitansi].reverse().forEach(k => {
    const opsi = document.createElement("option");
    opsi.value = k.id;
    opsi.textContent =
      `${k.nomor || "Tanpa nomor"} — ${k.nama || "Tanpa nama"} — ${rupiah(k.nominal)}`;
    pilih.appendChild(opsi);
  });

  if (kwitansiAktifId &&
      daftarKwitansi.some(k => k.id === kwitansiAktifId)) {
    pilih.value = kwitansiAktifId;
  }
}

function muatKwitansiKeForm(id) {
  const k = daftarKwitansi.find(item =>
    String(item.id) === String(id)
  );

  if (!k) {
    alert("Kwitansi tidak ditemukan.");
    return;
  }

  kwitansiAktifId = k.id;

  $("nomor").value = k.nomor || "";
  $("tanggal").value = k.tanggal || tanggalHariIni();
  $("penerima").value = k.penerima || "";
  $("nama").value = k.nama || "";
  $("hp").value = k.hp || "";
  $("alamat").value = k.alamat || "";
  $("nominal").value = Number(k.nominal) || "";
  $("metode").value = k.metode || "Tunai";
  $("keterangan").value = k.keterangan || "";

  $("btnSimpan").textContent = "Simpan Perubahan";
  $("statusForm").textContent =
    "Mode edit: " + (k.nomor || "kwitansi") +
    ". Perubahan akan memperbarui data ini.";

  $("pilihEditWrap").hidden = true;
  bukaHalaman("buat");
}

$("btnEdit").addEventListener("click", () => {
  if (!daftarKwitansi.length) {
    alert("Belum ada kwitansi tersimpan untuk diedit.");
    return;
  }

  isiPilihanEdit();
  $("pilihEditWrap").hidden = false;
});

$("btnMuatEdit").addEventListener("click", () => {
  const id = $("pilihEdit").value;

  if (!id) {
    alert("Pilih kwitansi yang ingin diedit.");
    return;
  }

  muatKwitansiKeForm(id);
});

/* =====================================================
   HAPUS KWITANSI
===================================================== */

function hapusKwitansi(id) {
  const data = daftarKwitansi.find(k =>
    String(k.id) === String(id)
  );

  if (!data) return;

  if (!confirm("Yakin ingin menghapus kwitansi " + data.nomor + "?")) {
    return;
  }

  const sebelumnya = [...daftarKwitansi];

  daftarKwitansi = daftarKwitansi.filter(k =>
    String(k.id) !== String(id)
  );

  if (!simpanData()) {
    daftarKwitansi = sebelumnya;
    return;
  }

  if (String(kwitansiAktifId) === String(id)) {
    kwitansiAktifId = null;
  }

  tampilkanRiwayat();
  tampilkanKonsumen();
  perbaruiDashboard();
}

/* =====================================================
   DASHBOARD
===================================================== */

function perbaruiDashboard() {
  $("totalKwitansi").textContent = daftarKwitansi.length;

  $("totalNominal").textContent = rupiah(
    daftarKwitansi.reduce(
      (total, k) => total + Number(k.nominal || 0), 0
    )
  );

  $("totalKonsumen").textContent = daftarKonsumen().length;
}

/* =====================================================
   PENGATURAN PERUSAHAAN
===================================================== */

function muatPengaturan() {
  $("perusahaan").value = pengaturan.nama || "";
  $("alamatPerusahaan").value = pengaturan.alamat || "";
  $("teleponPerusahaan").value = pengaturan.telepon || "";
  $("tempatPerusahaan").value = pengaturan.tempat || "Bandung";
  $("namaPenerima").value = pengaturan.penerima || "";

  $("watermarkAktif").checked =
    pengaturan.watermarkAktif !== false;

  $("watermarkTeks").value =
    pengaturan.watermarkTeks || "LUNAS";

  $("watermarkUkuran").value =
    angkaDalamRentang(pengaturan.watermarkUkuran, 20, 150, 64);

  $("watermarkWarna").value =
    warnaValid(pengaturan.watermarkWarna, "#16803c");

  $("logoUkuran").value =
    angkaDalamRentang(pengaturan.logoUkuran, 60, 180, 100);

  perbaruiLabelUkuranLogo();

  $("warnaJudul").value =
    warnaValid(pengaturan.warnaJudul, "#102544");

  $("warnaIsi").value =
    warnaValid(pengaturan.warnaIsi, "#334155");

  $("warnaNominal").value =
    warnaValid(pengaturan.warnaNominal, "#102544");

  logoPerusahaan = pengaturan.logo || "";

  tampilkanLogo();
  tampilkanTandaTanganTersimpan();
}

/* =====================================================
   UKURAN LOGO
===================================================== */

function perbaruiLabelUkuranLogo() {
  const ukuran = angkaDalamRentang(
    $("logoUkuran").value, 60, 180, 100
  );

  $("logoUkuranValue").textContent = ukuran + " px";
}

$("logoUkuran").addEventListener("input", perbaruiLabelUkuranLogo);

/* =====================================================
   LOGO
===================================================== */

function tampilkanLogo() {
  $("logoPreview").src = logoPerusahaan || "";
  $("logoPreview").style.display = logoPerusahaan ? "block" : "none";
}

$("logoInput").addEventListener("change", event => {
  const file = event.target.files[0];
  if (!file) return;

  if (!file.type.startsWith("image/")) {
    alert("Silakan pilih file gambar.");
    event.target.value = "";
    return;
  }

  if (file.size > 2 * 1024 * 1024) {
    alert("Ukuran logo maksimal 2 MB.");
    event.target.value = "";
    return;
  }

  const reader = new FileReader();

  reader.onload = () => {
    logoPerusahaan = reader.result;
    tampilkanLogo();
  };

  reader.onerror = () => alert("Logo gagal dibaca.");
  reader.readAsDataURL(file);
});

$("hapusLogo").addEventListener("click", () => {
  logoPerusahaan = "";
  $("logoInput").value = "";
  tampilkanLogo();
});

/* =====================================================
   SIMPAN PENGATURAN
===================================================== */

$("companyForm").addEventListener("submit", event => {
  event.preventDefault();

  const dataBaru = {
    ...pengaturan,

    nama: $("perusahaan").value.trim(),
    alamat: $("alamatPerusahaan").value.trim(),
    telepon: $("teleponPerusahaan").value.trim(),
    tempat: $("tempatPerusahaan").value.trim() || "Bandung",
    penerima: $("namaPenerima").value.trim(),

    logo: logoPerusahaan,

    logoUkuran: angkaDalamRentang(
      $("logoUkuran").value, 60, 180, 100
    ),

    warnaJudul: warnaValid($("warnaJudul").value, "#102544"),
    warnaIsi: warnaValid($("warnaIsi").value, "#334155"),
    warnaNominal: warnaValid($("warnaNominal").value, "#102544"),

    watermarkAktif: $("watermarkAktif").checked,
    watermarkTeks: $("watermarkTeks").value.trim() || "LUNAS",
    watermarkUkuran: angkaDalamRentang(
      $("watermarkUkuran").value, 20, 150, 64
    ),
    watermarkWarna: warnaValid(
      $("watermarkWarna").value, "#16803c"
    )
  };

  if (!dataBaru.nama) {
    alert("Nama perusahaan wajib diisi.");
    $("perusahaan").focus();
    return;
  }

  const sebelumnya = pengaturan;
  pengaturan = dataBaru;

  if (!simpanPengaturan()) {
    pengaturan = sebelumnya;
    return;
  }

  perbaruiLabelUkuranLogo();
  alert("Pengaturan perusahaan berhasil disimpan.");
});

/* =====================================================
   TANDA TANGAN DIGITAL
===================================================== */

const signatureCanvas = $("signatureCanvas");
const signatureCtx = signatureCanvas.getContext("2d");

let sedangMenggambar = false;
let adaCoretan = false;

signatureCtx.strokeStyle = "#172b4d";
signatureCtx.lineWidth = 4;
signatureCtx.lineCap = "round";
signatureCtx.lineJoin = "round";

function posisiPointer(event) {
  const r = signatureCanvas.getBoundingClientRect();

  return {
    x: (event.clientX - r.left) *
      signatureCanvas.width / r.width,
    y: (event.clientY - r.top) *
      signatureCanvas.height / r.height
  };
}

signatureCanvas.addEventListener("pointerdown", event => {
  sedangMenggambar = true;
  adaCoretan = true;
  signatureCanvas.setPointerCapture(event.pointerId);

  const p = posisiPointer(event);
  signatureCtx.beginPath();
  signatureCtx.moveTo(p.x, p.y);
});

signatureCanvas.addEventListener("pointermove", event => {
  if (!sedangMenggambar) return;

  const p = posisiPointer(event);
  signatureCtx.lineTo(p.x, p.y);
  signatureCtx.stroke();
});

["pointerup", "pointercancel", "pointerleave"].forEach(nama => {
  signatureCanvas.addEventListener(nama, () => {
    sedangMenggambar = false;
  });
});

function tampilkanTandaTanganTersimpan() {
  const img = $("signaturePreview");

  img.src = pengaturan.signature || "";
  img.style.display = pengaturan.signature ? "block" : "none";

  signatureCtx.clearRect(
    0, 0, signatureCanvas.width, signatureCanvas.height
  );

  adaCoretan = false;

  if (pengaturan.signature) {
    const gambar = new Image();

    gambar.onload = () => {
      signatureCtx.clearRect(
        0, 0, signatureCanvas.width, signatureCanvas.height
      );

      signatureCtx.drawImage(
        gambar,
        0,
        0,
        signatureCanvas.width,
        signatureCanvas.height
      );
    };

    gambar.src = pengaturan.signature;
  }
}

$("simpanTandaTangan").addEventListener("click", () => {
  if (!adaCoretan) {
    alert("Silakan gambar tanda tangan terlebih dahulu.");
    return;
  }

  const sebelumnya = pengaturan.signature;

  try {
    pengaturan.signature = signatureCanvas.toDataURL("image/png");

    if (!simpanPengaturan()) {
      pengaturan.signature = sebelumnya;
      return;
    }

    tampilkanTandaTanganTersimpan();
    alert("Tanda tangan digital berhasil disimpan.");
  } catch (error) {
    alert("Tanda tangan gagal disimpan. Coba gambar ulang.");
  }
});

$("hapusCoretan").addEventListener("click", () => {
  signatureCtx.clearRect(
    0, 0, signatureCanvas.width, signatureCanvas.height
  );
  adaCoretan = false;
});

$("hapusTandaTanganTersimpan").addEventListener("click", () => {
  if (!confirm("Hapus tanda tangan yang tersimpan?")) return;

  const sebelumnya = pengaturan.signature;
  delete pengaturan.signature;

  if (!simpanPengaturan()) {
    pengaturan.signature = sebelumnya;
    return;
  }

  signatureCtx.clearRect(
    0, 0, signatureCanvas.width, signatureCanvas.height
  );

  $("signaturePreview").src = "";
  $("signaturePreview").style.display = "none";
  adaCoretan = false;
});

/* =====================================================
   FORM KWITANSI BARU
===================================================== */

$("receiptForm").addEventListener("reset", () => {
  kwitansiAktifId = null;

  $("btnSimpan").textContent = "Simpan Kwitansi";
  $("statusForm").textContent = "Mode: membuat kwitansi baru.";
  $("pilihEditWrap").hidden = true;

  setTimeout(() => {
    $("tanggal").value = tanggalHariIni();
    $("nomor").value = nomorBaru();
    $("pilihKonsumen").value = "baru";
  }, 0);
});

/* =====================================================
   FUNGSI GLOBAL UNTUK TOMBOL RIWAYAT
===================================================== */

window.cetakKwitansi = cetakKwitansi;
window.hapusKwitansi = hapusKwitansi;

/* =====================================================
   MULAI APLIKASI
===================================================== */

muatPengaturan();

$("tanggal").value = tanggalHariIni();
$("nomor").value = nomorBaru();

isiPilihanKonsumen();
tampilkanKonsumen();
tampilkanRiwayat();
perbaruiDashboard();
bukaHalaman("dashboard");

/* =====================================================
   KWITANSIKU - INTEGRASI FITUR MOBILE FINAL
   NAVIGASI + DARK MODE + PREVIEW + ZOOM
   NOMOR KWITANSI TAHUNAN
===================================================== */

/* =====================================================
   1. NOMOR KWITANSI: KW-001, RESET SETIAP TAHUN
===================================================== */

function nomorBaru() {
  const tahun = String(new Date().getFullYear());

  const nomorTahunIni = daftarKwitansi
    .filter(k => String(k.tanggal || "").startsWith(tahun + "-"))
    .map(k => {
      const cocok = String(k.nomor || "").match(/^KW-(\d+)$/);
      return cocok ? Number(cocok[1]) : 0;
    });

  const berikutnya = Math.max(0, ...nomorTahunIni) + 1;

  return "KW-" + String(berikutnya).padStart(3, "0");
}

// Perbarui nomor yang tampil setelah fungsi baru aktif.
$("nomor").value = nomorBaru();


/* =====================================================
   2. NAVIGASI BAWAH
===================================================== */

document.querySelectorAll(".bottom-nav-item").forEach(tombol => {
  tombol.addEventListener("click", () => {
    const halaman = tombol.dataset.page;

    bukaHalaman(halaman);

    document.querySelectorAll(".bottom-nav-item").forEach(item => {
      item.classList.toggle("active", item === tombol);
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  });
});

// Sinkronkan menu aktif.
function sinkronkanNavigasi() {
  const halamanAktif = document.querySelector(".page.active");
  if (!halamanAktif) return;

  document.querySelectorAll(".bottom-nav-item").forEach(item => {
    item.classList.toggle(
      "active",
      item.dataset.page === halamanAktif.id
    );
  });
}


/* =====================================================
   3. DARK MODE DAN LIGHT MODE
===================================================== */

const KEY_TEMA = "kwitansiku_tema_v1";

function terapkanTema(tema) {
  const gelap = tema === "dark";

  document.body.classList.toggle("dark-mode", gelap);

  $("themeIcon").textContent = gelap ? "☀" : "☾";

  const metaTheme = document.querySelector('meta[name="theme-color"]');

  if (metaTheme) {
    metaTheme.content = gelap ? "#101827" : "#102544";
  }

  try {
    localStorage.setItem(KEY_TEMA, gelap ? "dark" : "light");
  } catch (error) {
    console.warn("Tema tidak dapat disimpan:", error);
  }
}

let temaTersimpan = "light";

try {
  temaTersimpan = localStorage.getItem(KEY_TEMA) || "light";
} catch (error) {
  console.warn("Tema menggunakan mode terang.");
}

terapkanTema(temaTersimpan);

$("btnTheme").addEventListener("click", () => {
  const temaBaru = document.body.classList.contains("dark-mode")
    ? "light"
    : "dark";

  terapkanTema(temaBaru);
});


/* =====================================================
   4. PREVIEW KWITANSI SEBELUM CETAK
===================================================== */

// Simpan fungsi printer asli.
const printerPrintHtmlAsli = Printer.printHtml.bind(Printer);

let dokumenCetakAktif = null;
let ukuranZoom = 0.75;

const previewModal = $("previewModal");
const previewContent = $("previewContent");
const previewScale = $("previewScale");
const previewViewport = $("previewViewport");


function perbaruiZoom() {
  previewScale.style.transform = "none";
  previewScale.style.width = `${794 * ukuranZoom}px`;
  previewScale.style.height = `${1123 * ukuranZoom}px`;

  previewContent.style.transform = `scale(${ukuranZoom})`;
  previewContent.style.transformOrigin = "top left";

  $("zoomValue").textContent =
    Math.round(ukuranZoom * 100) + "%";
}


function aturZoomFit() {
  const lebar = previewViewport.clientWidth - 24;

  ukuranZoom = Math.min(
    1,
    Math.max(0.35, lebar / 794)
  );

  perbaruiZoom();
  previewViewport.scrollTop = 0;
  previewViewport.scrollLeft = 0;
}

function tampilkanPreview(options) {
  dokumenCetakAktif = options;

  const parser = new DOMParser();
  const dokumen = parser.parseFromString(
    options.html,
    "text/html"
  );

  const gaya = dokumen.querySelector("style");
  const isi = dokumen.body.innerHTML;

  previewContent.innerHTML = "";

  if (gaya) {
    const styleBaru = document.createElement("style");
    styleBaru.textContent = gaya.textContent;
    previewContent.appendChild(styleBaru);
  }

  const areaDokumen = document.createElement("div");
  areaDokumen.innerHTML = isi;

  previewContent.appendChild(areaDokumen);

  $("previewNomor").textContent = options.name || "Dokumen kwitansi";

  previewModal.hidden = false;

  requestAnimationFrame(() => {
    aturZoomFit();
  });
}

// Alihkan pemanggilan printer lama ke layar preview.
Printer.printHtml = async function(options) {
  tampilkanPreview(options);
  return;
};


/* =====================================================
   5. TOMBOL ZOOM
===================================================== */

$("btnZoomIn").addEventListener("click", () => {
  ukuranZoom = Math.min(1.5, ukuranZoom + 0.1);
  perbaruiZoom();
});

$("btnZoomOut").addEventListener("click", () => {
  ukuranZoom = Math.max(0.35, ukuranZoom - 0.1);
  perbaruiZoom();
});

$("btnFitPreview").addEventListener("click", aturZoomFit);

window.addEventListener("resize", () => {
  if (!previewModal.hidden) {
    aturZoomFit();
  }
});


/* =====================================================
   6. TUTUP PREVIEW
===================================================== */

$("btnTutupPreview").addEventListener("click", () => {
  previewModal.hidden = true;
  dokumenCetakAktif = null;
});


/* =====================================================
   7. CETAK / SIMPAN PDF DARI PREVIEW
===================================================== */

$("btnCetakPreview").addEventListener("click", async () => {
  if (!dokumenCetakAktif) {
    alert("Dokumen preview tidak ditemukan.");
    return;
  }

  const tombol = $("btnCetakPreview");
  tombol.disabled = true;
  tombol.textContent = "Membuka printer...";

  try {
    await printerPrintHtmlAsli(dokumenCetakAktif);
  } catch (error) {
    console.error("Printer gagal:", error);
    alert("Gagal membuka menu cetak Android.");
  } finally {
    tombol.disabled = false;
    tombol.textContent = "Cetak PDF";
  }
});


/* =====================================================
   8. SINKRONISASI NAVIGASI SAAT HALAMAN DIBUKA
===================================================== */

const bukaHalamanAsli = bukaHalaman;

bukaHalaman = function(nama) {
  bukaHalamanAsli(nama);
  sinkronkanNavigasi();
};


/* =====================================================
   SELESAI - KWITANSIKU MOBILE FINAL
===================================================== */

