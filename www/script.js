
"use strict";

import { Printer } from "@capgo/capacitor-printer";
import { Capacitor } from "@capacitor/core";

/* =====================================================
   KWITANSIKU
   SCRIPT FINAL - BAGIAN 1/3
   DATA, NOMOR, UTILITAS, NAVIGASI, TEMA
===================================================== */

const KEY_KWITANSI = "kwitansiku_data_v2";
const KEY_PERUSAHAAN = "kwitansiku_perusahaan_v2";
const KEY_TEMA = "kwitansiku_tema_v1";

const $ = id => document.getElementById(id);

let daftarKwitansi = [];
let pengaturan = {};
let kwitansiAktifId = null;
let dokumenCetakAktif = null;
let ukuranZoom = 0.75;

const TEMA_DEFAULT = "light";

/* =====================================================
   1. MEMBACA DAN MENYIMPAN DATA
===================================================== */

function bacaData(kunci, nilaiDefault) {
  try {
    const data = localStorage.getItem(kunci);
    return data ? JSON.parse(data) : nilaiDefault;
  } catch (error) {
    console.error("Gagal membaca data:", error);
    return nilaiDefault;
  }
}

function simpanData() {
  try {
    localStorage.setItem(
      KEY_KWITANSI,
      JSON.stringify(daftarKwitansi)
    );
    return true;
  } catch (error) {
    console.error("Gagal menyimpan kwitansi:", error);
    alert("Penyimpanan gagal. Periksa ruang penyimpanan perangkat.");
    return false;
  }
}

function simpanPengaturan() {
  try {
    localStorage.setItem(
      KEY_PERUSAHAAN,
      JSON.stringify(pengaturan)
    );
    return true;
  } catch (error) {
    console.error("Gagal menyimpan pengaturan:", error);
    alert("Pengaturan gagal disimpan.");
    return false;
  }
}

daftarKwitansi = bacaData(KEY_KWITANSI, []);
pengaturan = bacaData(KEY_PERUSAHAAN, {});

if (!Array.isArray(daftarKwitansi)) {
  daftarKwitansi = [];
}

if (!pengaturan || typeof pengaturan !== "object") {
  pengaturan = {};
}

/* =====================================================
   2. UTILITAS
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
  const tahun = sekarang.getFullYear();
  const bulan = String(sekarang.getMonth() + 1).padStart(2, "0");
  const hari = String(sekarang.getDate()).padStart(2, "0");

  return `${tahun}-${bulan}-${hari}`;
}

function tanggalIndonesia(tanggal) {
  if (!tanggal) return "-";

  const bagian = String(tanggal).split("-");
  if (bagian.length !== 3) return tanggal;

  const bulan = [
    "Januari", "Februari", "Maret", "April",
    "Mei", "Juni", "Juli", "Agustus",
    "September", "Oktober", "November", "Desember"
  ];

  return `${Number(bagian[2])} ${bulan[Number(bagian[1]) - 1]} ${bagian[0]}`;
}

function warnaValid(warna, cadangan) {
  return /^#[0-9a-f]{6}$/i.test(String(warna || ""))
    ? warna
    : cadangan;
}

function angkaDalamRentang(nilai, minimum, maksimum) {
  return Math.min(
    maksimum,
    Math.max(minimum, Number(nilai) || minimum)
  );
}

/* =====================================================
   3. TERBILANG RUPIAH
===================================================== */

function terbilang(nilai) {
  const angka = Math.floor(Math.abs(Number(nilai) || 0));

  const kata = [
    "", "satu", "dua", "tiga", "empat", "lima",
    "enam", "tujuh", "delapan", "sembilan",
    "sepuluh", "sebelas"
  ];

  function baca(n) {
    if (n < 12) return kata[n];
    if (n < 20) return baca(n - 10) + " belas";
    if (n < 100) {
      return baca(Math.floor(n / 10)) + " puluh " + baca(n % 10);
    }
    if (n < 200) return "seratus " + baca(n - 100);
    if (n < 1000) {
      return baca(Math.floor(n / 100)) + " ratus " + baca(n % 100);
    }
    if (n < 2000) return "seribu " + baca(n - 1000);
    if (n < 1000000) {
      return baca(Math.floor(n / 1000)) + " ribu " + baca(n % 1000);
    }
    if (n < 1000000000) {
      return baca(Math.floor(n / 1000000)) + " juta " + baca(n % 1000000);
    }
    if (n < 1000000000000) {
      return baca(Math.floor(n / 1000000000)) + " miliar " + baca(n % 1000000000);
    }

    return baca(Math.floor(n / 1000000000000)) +
      " triliun " + baca(n % 1000000000000);
  }

  return (baca(angka).trim() || "nol") + " rupiah";
}

/* =====================================================
   4. NOMOR KWITANSI TAHUNAN
   KW-001, KW-002, DAN SETERUSNYA
===================================================== */

function nomorBaru() {
  const tahun = String(new Date().getFullYear());

  const nomorTahunIni = daftarKwitansi
    .filter(k => {
      const tanggal = k.dibuat || k.tanggal || "";
      return String(tanggal).startsWith(tahun);
    })
    .map(k => {
      const cocok = String(k.nomor || "").match(/^KW-(\d+)$/i);
      return cocok ? Number(cocok[1]) : 0;
    });

  const berikutnya = Math.max(0, ...nomorTahunIni) + 1;

  return "KW-" + String(berikutnya).padStart(3, "0");
}

/* =====================================================
   5. NAVIGASI HALAMAN
===================================================== */

const JUDUL_HALAMAN = {
  dashboard: "Dashboard",
  buat: "Buat Kwitansi",
  konsumen: "Data Konsumen",
  riwayat: "Riwayat Kwitansi",
  pengaturan: "Pengaturan"
};

function bukaHalaman(nama) {
  const halaman = $(nama);
  if (!halaman) return;

  document.querySelectorAll(".page").forEach(item => {
    item.classList.remove("active");
  });

  halaman.classList.add("active");

  if ($("pageTitle")) {
    $("pageTitle").textContent =
      JUDUL_HALAMAN[nama] || "KWITANSIKU";
  }

  document.querySelectorAll(".bottom-nav-item").forEach(item => {
    item.classList.toggle(
      "active",
      item.dataset.page === nama
    );
  });
}

document.querySelectorAll(".bottom-nav-item").forEach(tombol => {
  tombol.addEventListener("click", () => {
    bukaHalaman(tombol.dataset.page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

document.querySelectorAll("[data-goto]").forEach(tombol => {
  tombol.addEventListener("click", () => {
    bukaHalaman(tombol.dataset.goto);
  });
});

/* =====================================================
   6. DARK MODE DAN LIGHT MODE
===================================================== */

function terapkanTema(tema) {
  const gelap = tema === "dark";

  document.body.classList.toggle("dark-mode", gelap);

  if ($("themeIcon")) {
    $("themeIcon").textContent = gelap ? "☀" : "☾";
  }

  const meta = document.querySelector(
    'meta[name="theme-color"]'
  );

  if (meta) {
    meta.content = gelap ? "#101827" : "#102544";
  }

  try {
    localStorage.setItem(KEY_TEMA, gelap ? "dark" : "light");
  } catch (error) {
    console.warn("Tema tidak dapat disimpan:", error);
  }
}

let temaAwal = TEMA_DEFAULT;

try {
  temaAwal = localStorage.getItem(KEY_TEMA) || TEMA_DEFAULT;
} catch (error) {
  console.warn(error);
}

terapkanTema(temaAwal);

if ($("btnTheme")) {
  $("btnTheme").addEventListener("click", () => {
    terapkanTema(
      document.body.classList.contains("dark-mode")
        ? "light"
        : "dark"
    );
  });
}

/* =====================================================
   AKHIR BAGIAN 1/3
===================================================== */

/* =====================================================
   KWITANSIKU - SCRIPT
   BAGIAN 2/3
   KONSUMEN, SIMPAN, EDIT, RIWAYAT, HAPUS, DASHBOARD
===================================================== */

/* =====================================================
   10. DAFTAR KONSUMEN
   Data konsumen otomatis berasal dari kwitansi tersimpan
===================================================== */

function daftarKonsumen() {
  const hasil = new Map();

  daftarKwitansi.forEach(k => {
    const nama = String(k.nama || "").trim();
    if (!nama) return;

    const kunci = nama.toLowerCase();

    if (!hasil.has(kunci)) {
      hasil.set(kunci, {
        nama,
        hp: k.hp || "",
        alamat: k.alamat || "",
        jumlah: 0,
        total: 0
      });
    }

    const konsumen = hasil.get(kunci);
    konsumen.jumlah++;
    konsumen.total += Number(k.nominal) || 0;

    if (k.hp) konsumen.hp = k.hp;
    if (k.alamat) konsumen.alamat = k.alamat;
  });

  return Array.from(hasil.values())
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
}

function isiPilihanKonsumen() {
  const select = $("pilihKonsumen");
  if (!select) return;

  const pilihanLama = select.value;

  select.innerHTML = `
    <option value="">Pilih konsumen tersimpan</option>
    ${daftarKonsumen().map(k => `
      <option value="${aman(k.nama)}">${aman(k.nama)}</option>
    `).join("")}
  `;

  if (pilihanLama) select.value = pilihanLama;
}

function tampilkanKonsumen() {
  const tabel = $("tabelKonsumen");
  if (!tabel) return;

  const kata = String($("cariKonsumen")?.value || "")
    .trim().toLowerCase();

  const data = daftarKonsumen().filter(k =>
    k.nama.toLowerCase().includes(kata) ||
    k.hp.toLowerCase().includes(kata) ||
    k.alamat.toLowerCase().includes(kata)
  );

  if (!data.length) {
    tabel.innerHTML = `
      <tr>
        <td colspan="5">Belum ada data konsumen.</td>
      </tr>
    `;
    return;
  }

  tabel.innerHTML = data.map((k, i) => `
    <tr>
      <td>${i + 1}</td>
      <td>${aman(k.nama)}</td>
      <td>${aman(k.hp || "-")}</td>
      <td>${aman(k.alamat || "-")}</td>
      <td>${k.jumlah}</td>
    </tr>
  `).join("");
}

if ($("cariKonsumen")) {
  $("cariKonsumen").addEventListener("input", tampilkanKonsumen);
}

if ($("pilihKonsumen")) {
  $("pilihKonsumen").addEventListener("change", () => {
    const nama = $("pilihKonsumen").value;
    const konsumen = daftarKonsumen().find(
      k => k.nama.toLowerCase() === nama.toLowerCase()
    );

    if (!konsumen) return;

    if ($("nama")) $("nama").value = konsumen.nama;
    if ($("hp")) $("hp").value = konsumen.hp;
    if ($("alamat")) $("alamat").value = konsumen.alamat;
  });
}

/* =====================================================
   11. SIMPAN KWITANSI
   Bisa digunakan untuk kwitansi baru maupun edit
===================================================== */

function simpanKwitansi(diam = false) {
  const nama = String($("nama")?.value || "").trim();
  const nominal = Number($("nominal")?.value || 0);
  const keterangan = String($("keterangan")?.value || "").trim();

  if (!nama) {
    if (!diam) alert("Nama konsumen wajib diisi.");
    return null;
  }

  if (!nominal || nominal <= 0) {
    if (!diam) alert("Nominal kwitansi harus lebih dari nol.");
    return null;
  }

  if (!keterangan) {
    if (!diam) alert("Keterangan pembayaran wajib diisi.");
    return null;
  }

  if (!String(pengaturan.nama || "").trim()) {
    if (!diam) {
      alert("Isi nama perusahaan terlebih dahulu pada Pengaturan.");
    }
    return null;
  }

  const sekarang = new Date().toISOString();

  const id = kwitansiAktifId || (
    window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : "kw-" + Date.now() + "-" + Math.random().toString(16).slice(2)
  );

  const dataLama = daftarKwitansi.find(k => k.id === id);

  const data = {
    id,
    nomor: dataLama?.nomor || $("nomor")?.value || nomorBaru(),
    tanggal: $("tanggal")?.value || tanggalHariIni(),
    tempat: pengaturan.tempat || "",
    penerima: pengaturan.penerima || "",
    nama,
    hp: String($("hp")?.value || "").trim(),
    alamat: String($("alamat")?.value || "").trim(),
    nominal,
    metode: $("metode")?.value || "",
    keterangan,
    perusahaan: pengaturan.nama || "",
    dibuat: dataLama?.dibuat || sekarang,
    diperbarui: sekarang
  };

  if (dataLama) {
    daftarKwitansi = daftarKwitansi.map(k =>
      k.id === id ? data : k
    );
  } else {
    daftarKwitansi.unshift(data);
  }

  simpanData();

  kwitansiAktifId = id;

  if ($("nomor")) $("nomor").value = data.nomor;

  tampilkanRiwayat();
  tampilkanKonsumen();
  isiPilihanKonsumen();
  isiPilihanEdit();
  perbaruiDashboard();

  if ($("statusForm")) {
    $("statusForm").textContent = dataLama
      ? "Perubahan kwitansi berhasil disimpan."
      : "Kwitansi berhasil disimpan.";
  }

  if (!diam) {
    alert(dataLama
      ? "Perubahan kwitansi berhasil disimpan."
      : "Kwitansi berhasil disimpan."
    );
  }

  return data;
}

/* =====================================================
   12. SUBMIT FORM KWITANSI
   PENTING:
   Penyimpanan utama hanya melalui submit form.
===================================================== */

if ($("receiptForm")) {
  $("receiptForm").addEventListener("submit", event => {
    event.preventDefault();
    simpanKwitansi(false);
  });
}

/*
   Jika tombol Simpan BUKAN submit, baru pasang click handler.
   Kalau type="submit", jangan pasang handler click lagi.
   Ini mencegah kwitansi tersimpan dua kali.
*/

if ($("btnSimpan") && $("btnSimpan").type !== "submit") {
  $("btnSimpan").addEventListener("click", event => {
    event.preventDefault();
    simpanKwitansi(false);
  });
}

/* =====================================================
   13. RESET FORM KWITANSI
===================================================== */

function resetFormKwitansi() {
  kwitansiAktifId = null;

  if ($("receiptForm")) {
    $("receiptForm").reset();
  }

  if ($("nomor")) {
    $("nomor").value = nomorBaru();
  }

  if ($("tanggal")) {
    $("tanggal").value = tanggalHariIni();
  }

  if ($("statusForm")) {
    $("statusForm").textContent = "";
  }

  if ($("btnSimpan")) {
    $("btnSimpan").textContent = "Simpan Kwitansi";
  }

  if ($("btnEdit")) {
    $("btnEdit").textContent = "Simpan Perubahan";
  }

  if ($("pilihKonsumen")) {
    $("pilihKonsumen").value = "";
  }
}

const tombolReset = document.querySelector("[data-reset-form]");

if (tombolReset) {
  tombolReset.addEventListener("click", resetFormKwitansi);
}

/* =====================================================
   14. EDIT KWITANSI
===================================================== */

function editKwitansi(id) {
  const k = daftarKwitansi.find(item => item.id === id);
  if (!k) {
    alert("Data kwitansi tidak ditemukan.");
    return;
  }

  kwitansiAktifId = k.id;

  if ($("nomor")) $("nomor").value = k.nomor || "";
  if ($("tanggal")) $("tanggal").value = k.tanggal || "";
  if ($("nama")) $("nama").value = k.nama || "";
  if ($("hp")) $("hp").value = k.hp || "";
  if ($("alamat")) $("alamat").value = k.alamat || "";
  if ($("nominal")) $("nominal").value = k.nominal || "";
  if ($("metode")) $("metode").value = k.metode || "";
  if ($("keterangan")) $("keterangan").value = k.keterangan || "";

  if ($("pilihKonsumen")) {
    $("pilihKonsumen").value = "";
  }

  if ($("statusForm")) {
    $("statusForm").textContent =
      "Mode edit: " + k.nomor;
  }

  if ($("btnSimpan")) {
    $("btnSimpan").textContent = "Simpan Perubahan";
  }

  bukaHalaman("buat");

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

if ($("btnEdit")) {
  $("btnEdit").addEventListener("click", event => {
    event.preventDefault();

    if (!kwitansiAktifId) {
      alert("Pilih kwitansi yang ingin diedit terlebih dahulu.");
      return;
    }

    simpanKwitansi(false);
  });
}

/* =====================================================
   15. PILIH KWITANSI UNTUK DIEDIT
===================================================== */

function isiPilihanEdit() {
  const select = $("pilihEdit");
  if (!select) return;

  const pilihanLama = select.value;

  select.innerHTML = `
    <option value="">Pilih nomor kwitansi</option>
    ${daftarKwitansi.map(k => `
      <option value="${aman(k.id)}">
        ${aman(k.nomor)} - ${aman(k.nama)}
      </option>
    `).join("")}
  `;

  if (pilihanLama) select.value = pilihanLama;
}

if ($("btnMuatEdit")) {
  $("btnMuatEdit").addEventListener("click", () => {
    const id = $("pilihEdit")?.value;

    if (!id) {
      alert("Pilih kwitansi terlebih dahulu.");
      return;
    }

    editKwitansi(id);
  });
}

/* =====================================================
   16. RIWAYAT KWITANSI
===================================================== */

function tampilkanRiwayat() {
  const tabel = $("tabelKwitansi");
  if (!tabel) return;

  const kata = String($("cariKwitansi")?.value || "")
    .trim().toLowerCase();

  const data = [...daftarKwitansi]
    .filter(k =>
      String(k.nomor || "").toLowerCase().includes(kata) ||
      String(k.nama || "").toLowerCase().includes(kata) ||
      String(k.keterangan || "").toLowerCase().includes(kata)
    )
    .sort((a, b) =>
      String(b.dibuat || b.tanggal || "")
        .localeCompare(String(a.dibuat || a.tanggal || ""))
    );

  if (!data.length) {
    tabel.innerHTML = `
      <tr>
        <td colspan="5">Belum ada riwayat kwitansi.</td>
      </tr>
    `;
    return;
  }

  tabel.innerHTML = data.map(k => `
    <tr>
      <td>${aman(k.nomor)}</td>
      <td>${aman(tanggalIndonesia(k.tanggal))}</td>
      <td>${aman(k.nama)}</td>
      <td>${rupiah(k.nominal)}</td>
      <td>
        <div class="table-actions">
          <button type="button"
            onclick="cetakKwitansi('${aman(k.id)}')">
            Cetak
          </button>

          <button type="button"
            onclick="editKwitansi('${aman(k.id)}')">
            Edit
          </button>

          <button type="button"
            onclick="hapusKwitansi('${aman(k.id)}')">
            Hapus
          </button>
        </div>
      </td>
    </tr>
  `).join("");
}

if ($("cariKwitansi")) {
  $("cariKwitansi").addEventListener("input", tampilkanRiwayat);
}

/* =====================================================
   17. HAPUS KWITANSI
===================================================== */

function hapusKwitansi(id) {
  const k = daftarKwitansi.find(item => item.id === id);

  if (!k) {
    alert("Kwitansi tidak ditemukan.");
    return;
  }

  if (!confirm(`Hapus kwitansi ${k.nomor}?`)) return;

  daftarKwitansi = daftarKwitansi.filter(item => item.id !== id);

  simpanData();

  if (kwitansiAktifId === id) {
    resetFormKwitansi();
  }

  tampilkanRiwayat();
  tampilkanKonsumen();
  isiPilihanKonsumen();
  isiPilihanEdit();
  perbaruiDashboard();
}

/* =====================================================
   18. DASHBOARD
===================================================== */

function perbaruiDashboard() {
  const totalKwitansi = daftarKwitansi.length;

  const totalNominal = daftarKwitansi.reduce(
    (total, k) => total + (Number(k.nominal) || 0),
    0
  );

  const totalKonsumen = daftarKonsumen().length;

  if ($("totalKwitansi")) {
    $("totalKwitansi").textContent = totalKwitansi;
  }

  if ($("totalNominal")) {
    $("totalNominal").textContent = rupiah(totalNominal);
  }

  if ($("totalKonsumen")) {
    $("totalKonsumen").textContent = totalKonsumen;
  }
}

/* =====================================================
   AKHIR BAGIAN 2/3
===================================================== */

/* =====================================================
   KWITANSIKU - SCRIPT FINAL
   BAGIAN 3/3
   PENGATURAN, LOGO, WATERMARK, TANDA TANGAN,
   PREVIEW, ZOOM, DAN CETAK PDF ANDROID
===================================================== */


/* =====================================================
   KWITANSIKU - SCRIPT FINAL
   BAGIAN 3/3
   PENGATURAN, LOGO, WATERMARK, TANDA TANGAN,
   PREVIEW, ZOOM, DAN CETAK PDF
   VERSI PERBAIKAN TANGGAL DAN TAHUN
===================================================== */

/* =====================================================
   16. PENGATURAN PERUSAHAAN
===================================================== */

function muatPengaturan() {
  const nilai = {
    nama: "Nama Perusahaan",
    alamat: "",
    telepon: "",
    tempat: "",
    penerima: "",
    logo: "",
    logoUkuran: 100,
    warnaJudul: "#102544",
    warnaIsi: "#222222",
    warnaNominal: "#102544",
    watermarkAktif: true,
    watermarkTeks: "LUNAS",
    watermarkUkuran: 100,
    watermarkWarna: "#d5d5d5",
    signature: ""
  };

  pengaturan = { ...nilai, ...pengaturan };

  const pasangan = {
    perusahaan: "nama",
    alamatPerusahaan: "alamat",
    teleponPerusahaan: "telepon",
    tempatPerusahaan: "tempat",
    namaPenerima: "penerima",
    logoUkuran: "logoUkuran",
    warnaJudul: "warnaJudul",
    warnaIsi: "warnaIsi",
    warnaNominal: "warnaNominal",
    watermarkAktif: "watermarkAktif",
    watermarkTeks: "watermarkTeks",
    watermarkUkuran: "watermarkUkuran",
    watermarkWarna: "watermarkWarna"
  };

  Object.entries(pasangan).forEach(([id, kunci]) => {
    const elemen = $(id);
    if (!elemen) return;

    if (elemen.type === "checkbox") {
      elemen.checked = Boolean(pengaturan[kunci]);
    } else {
      elemen.value = pengaturan[kunci] ?? "";
    }
  });

  tampilkanLogo();
  perbaruiNilaiUkuranLogo();
  tampilkanPreviewTandaTangan();
}

function ambilPengaturanDariForm() {
  const pasangan = {
    perusahaan: "nama",
    alamatPerusahaan: "alamat",
    teleponPerusahaan: "telepon",
    tempatPerusahaan: "tempat",
    namaPenerima: "penerima",
    logoUkuran: "logoUkuran",
    warnaJudul: "warnaJudul",
    warnaIsi: "warnaIsi",
    warnaNominal: "warnaNominal",
    watermarkAktif: "watermarkAktif",
    watermarkTeks: "watermarkTeks",
    watermarkUkuran: "watermarkUkuran",
    watermarkWarna: "watermarkWarna"
  };

  Object.entries(pasangan).forEach(([id, kunci]) => {
    const elemen = $(id);
    if (!elemen) return;

    pengaturan[kunci] = elemen.type === "checkbox"
      ? elemen.checked
      : elemen.type === "range"
        ? Number(elemen.value)
        : elemen.value;
  });
}

if ($("companyForm")) {
  $("companyForm").addEventListener("submit", event => {
    event.preventDefault();
    ambilPengaturanDariForm();

    if (!String(pengaturan.nama || "").trim()) {
      alert("Nama perusahaan wajib diisi.");
      return;
    }

    if (simpanPengaturan()) {
      alert("Pengaturan perusahaan berhasil disimpan.");
      tampilkanLogo();
      perbaruiDashboard();
    }
  });
}

/* =====================================================
   17. LOGO PERUSAHAAN
===================================================== */

function tampilkanLogo() {
  const preview = $("logoPreview");
  if (!preview) return;

  preview.innerHTML = pengaturan.logo
    ? `<img src="${pengaturan.logo}" alt="Logo perusahaan"
        style="max-width:100%;max-height:100px;object-fit:contain">`
    : "<span>Belum ada logo</span>";
}

if ($("logoInput")) {
  $("logoInput").addEventListener("change", event => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("File harus berupa gambar.");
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
      pengaturan.logo = reader.result;
      simpanPengaturan();
      tampilkanLogo();
    };

    reader.onerror = () => alert("Gagal membaca logo.");
    reader.readAsDataURL(file);
  });
}

if ($("hapusLogo")) {
  $("hapusLogo").addEventListener("click", () => {
    if (!confirm("Hapus logo perusahaan?")) return;

    pengaturan.logo = "";
    simpanPengaturan();
    tampilkanLogo();

    if ($("logoInput")) $("logoInput").value = "";
  });
}

function perbaruiNilaiUkuranLogo() {
  const range = $("logoUkuran");
  const label = $("logoUkuranValue");

  if (range && label) {
    label.textContent = range.value + "%";
  }
}

if ($("logoUkuran")) {
  $("logoUkuran").addEventListener("input", perbaruiNilaiUkuranLogo);
}

/* =====================================================
   18. WATERMARK
===================================================== */

if ($("watermarkAktif")) {
  $("watermarkAktif").addEventListener("change", () => {
    pengaturan.watermarkAktif = $("watermarkAktif").checked;
  });
}

/* =====================================================
   19. TANDA TANGAN DIGITAL
===================================================== */

const signatureCanvas = $("signatureCanvas");
const signatureContext = signatureCanvas?.getContext("2d");

let sedangMenggambar = false;
let adaCoretan = false;

if (signatureContext) {
  signatureContext.lineWidth = 4;
  signatureContext.lineCap = "round";
  signatureContext.lineJoin = "round";
  signatureContext.strokeStyle = "#172b4d";

  function posisiPointer(event) {
    const rect = signatureCanvas.getBoundingClientRect();

    return {
      x: (event.clientX - rect.left) *
        signatureCanvas.width / rect.width,
      y: (event.clientY - rect.top) *
        signatureCanvas.height / rect.height
    };
  }

  signatureCanvas.addEventListener("pointerdown", event => {
    sedangMenggambar = true;
    adaCoretan = true;
    signatureCanvas.setPointerCapture(event.pointerId);

    const posisi = posisiPointer(event);
    signatureContext.beginPath();
    signatureContext.moveTo(posisi.x, posisi.y);
  });

  signatureCanvas.addEventListener("pointermove", event => {
    if (!sedangMenggambar) return;

    const posisi = posisiPointer(event);
    signatureContext.lineTo(posisi.x, posisi.y);
    signatureContext.stroke();
  });

  function selesaiMenggambar() {
    sedangMenggambar = false;
  }

  signatureCanvas.addEventListener("pointerup", selesaiMenggambar);
  signatureCanvas.addEventListener("pointercancel", selesaiMenggambar);
}

function hapusCoretan() {
  if (!signatureContext) return;

  signatureContext.clearRect(
    0, 0,
    signatureCanvas.width,
    signatureCanvas.height
  );

  adaCoretan = false;
}

function tampilkanPreviewTandaTangan() {
  const preview = $("signaturePreview");
  if (!preview) return;

  preview.innerHTML = pengaturan.signature
    ? `<img src="${pengaturan.signature}" alt="Tanda tangan tersimpan"
        style="max-width:180px;max-height:70px;object-fit:contain">`
    : "Belum ada tanda tangan tersimpan.";
}

if ($("hapusCoretan")) {
  $("hapusCoretan").addEventListener("click", hapusCoretan);
}

if ($("simpanTandaTangan")) {
  $("simpanTandaTangan").addEventListener("click", () => {
    if (!adaCoretan) {
      alert("Buat tanda tangan terlebih dahulu.");
      return;
    }

    pengaturan.signature = signatureCanvas.toDataURL("image/png");

    if (simpanPengaturan()) {
      tampilkanPreviewTandaTangan();
      alert("Tanda tangan berhasil disimpan.");
    }
  });
}

if ($("hapusTandaTanganTersimpan")) {
  $("hapusTandaTanganTersimpan").addEventListener("click", () => {
    if (!confirm("Hapus tanda tangan tersimpan?")) return;

    pengaturan.signature = "";
    simpanPengaturan();
    tampilkanPreviewTandaTangan();
  });
}

/* =====================================================
   20. DESAIN KWITANSI
===================================================== */

function buatIsiKwitansi(k) {
  const warnaJudul = warnaValid(pengaturan.warnaJudul, "#102544");
  const warnaIsi = warnaValid(pengaturan.warnaIsi, "#222222");
  const warnaNominal = warnaValid(pengaturan.warnaNominal, "#102544");

  const ukuranLogo = angkaDalamRentang(pengaturan.logoUkuran, 30, 200);
  const watermarkUkuran = angkaDalamRentang(
    pengaturan.watermarkUkuran, 30, 180
  );

  const watermark = pengaturan.watermarkAktif
    ? `<div class="receipt-watermark"
        style="font-size:${watermarkUkuran}px">
        ${aman(pengaturan.watermarkTeks || "LUNAS")}
      </div>`
    : "";

  const logo = pengaturan.logo
    ? `<img class="receipt-logo" src="${pengaturan.logo}"
        style="width:${ukuranLogo}px" alt="Logo">`
    : "";

  const tandaTangan = pengaturan.signature
    ? `<img class="receipt-signature"
        src="${pengaturan.signature}" alt="Tanda tangan">`
    : "";

  const namaPerusahaan = aman(k.perusahaan || pengaturan.nama || "");
  const tanggal = tanggalIndonesia(k.tanggal);

  const tempatTanggal = [
    k.tempat || pengaturan.tempat,
    tanggal
  ].filter(Boolean).join(", ");

  return `
  <style>
    .receipt-paper {
      position:relative;
      width:794px;
      min-height:1123px;
      box-sizing:border-box;
      padding:65px 65px 55px;
      background:#fff;
      color:${warnaIsi};
      font-family:Arial,sans-serif;
      overflow:hidden;
    }

    .receipt-watermark {
      position:absolute;
      top:48%;
      left:50%;
      transform:translate(-50%,-50%) rotate(-28deg);
      color:${warnaJudul};
      opacity:.09;
      font-weight:900;
      white-space:nowrap;
      z-index:0;
      pointer-events:none;
    }

    .receipt-inner {
      position:relative;
      z-index:1;
    }

    .receipt-header {
      display:flex;
      align-items:center;
      gap:22px;
      border-bottom:3px solid ${warnaJudul};
      padding-bottom:24px;
    }

    .receipt-logo {
      max-height:115px;
      object-fit:contain;
    }

    .receipt-company h1 {
      font-size:27px;
      margin:0 0 9px;
      color:${warnaJudul};
    }

    .receipt-company p {
      font-size:14px;
      margin:4px 0;
    }

    .receipt-title {
      text-align:center;
      margin:35px 0 25px;
      font-size:27px;
      letter-spacing:5px;
      color:${warnaJudul};
    }

    .receipt-number {
      text-align:center;
      font-size:16px;
      margin-bottom:45px;
    }

    .receipt-row {
      display:flex;
      margin:22px 0;
      font-size:18px;
      line-height:1.5;
    }

    .receipt-label {
      width:205px;
      flex-shrink:0;
    }

    .receipt-value {
      flex:1;
      border-bottom:1px dotted #888;
      padding-bottom:6px;
    }

    .receipt-amount {
      margin:35px 0;
      padding:22px;
      border:2px solid ${warnaNominal};
      text-align:center;
      font-size:27px;
      font-weight:bold;
      color:${warnaNominal};
    }

    .receipt-words {
      font-style:italic;
      text-align:center;
      margin:25px 0;
      font-size:16px;
    }

    /* AREA TANGGAL DAN TANDA TANGAN */
    .receipt-footer {
      display:flex;
      justify-content:flex-end;
      margin-top:65px;
      text-align:center;
      width:100%;
    }

    .receipt-sign {
      width:320px;
      max-width:100%;
      flex-shrink:0;
      font-size:14px;
      line-height:1.6;
      text-align:center;
    }

    .receipt-place-date {
      display:block;
      width:100%;
      white-space:nowrap;
      word-break:keep-all;
      overflow:visible;
      font-size:14px;
      letter-spacing:-0.3px;
      margin-bottom:5px;
      text-align:center;
    }

    .receipt-signature {
      display:block;
      max-width:190px;
      max-height:90px;
      margin:10px auto;
      object-fit:contain;
    }

    .receipt-sign-name {
      margin-top:8px;
      font-weight:bold;
      text-decoration:underline;
    }

    @page {
      size:A4;
      margin:0;
    }

    @media print {
      body {
        margin:0;
        padding:0;
      }

      .receipt-paper {
        width:210mm;
        min-height:297mm;
        page-break-after:always;
      }
    }
  </style>

  <div class="receipt-paper">
    ${watermark}

    <div class="receipt-inner">
      <div class="receipt-header">
        ${logo}

        <div class="receipt-company">
          <h1>${namaPerusahaan}</h1>
          <p>${aman(pengaturan.alamat || "")}</p>
          <p>${aman(pengaturan.telepon || "")}</p>
        </div>
      </div>

      <h2 class="receipt-title">KWITANSI</h2>

      <div class="receipt-number">
        Nomor: <strong>${aman(k.nomor)}</strong>
      </div>

      <div class="receipt-row">
        <div class="receipt-label">Telah diterima dari</div>
        <div class="receipt-value">${aman(k.nama)}</div>
      </div>

      <div class="receipt-row">
        <div class="receipt-label">Nominal uang</div>
        <div class="receipt-value">${rupiah(k.nominal)}</div>
      </div>

      <div class="receipt-row">
        <div class="receipt-label">Untuk pembayaran</div>
        <div class="receipt-value">${aman(k.keterangan)}</div>
      </div>

      <div class="receipt-amount">
        ${rupiah(k.nominal)}
      </div>

      <div class="receipt-words">
        Terbilang: ${aman(terbilang(k.nominal))}
      </div>

      <div class="receipt-row">
        <div class="receipt-label">Metode pembayaran</div>
        <div class="receipt-value">${aman(k.metode || "-")}</div>
      </div>

      <div class="receipt-footer">
        <div class="receipt-sign">

          <div class="receipt-place-date">
            ${aman(tempatTanggal)}
          </div>

          <div>Penerima,</div>

          ${tandaTangan}

          <div class="receipt-sign-name">
            ${aman(k.penerima || pengaturan.penerima || "")}
          </div>

        </div>
      </div>
    </div>
  </div>
  `;
}

/* =====================================================
   21. MEMBUAT DOKUMEN CETAK
===================================================== */

function buatDokumenCetak(k) {
  return {
    name: `Kwitansi ${k.nomor || ""}`.trim(),
    html: `
      <!DOCTYPE html>
      <html lang="id">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <title>${aman(k.nomor)}</title>
      </head>
      <body>
        ${buatIsiKwitansi(k)}
      </body>
      </html>
    `
  };
}

/* =====================================================
   22. PREVIEW KWITANSI
===================================================== */

async function cetakKwitansi(id) {
  const k = daftarKwitansi.find(item => item.id === id);

  if (!k) {
    alert("Kwitansi tidak ditemukan.");
    return;
  }

  bukaPreview(buatDokumenCetak(k));
}

function bukaPreview(dokumen) {
  dokumenCetakAktif = dokumen;

  const preview = $("previewContent");
  const modal = $("previewModal");

  if (!preview || !modal) return;

  const parser = new DOMParser();
  const parsed = parser.parseFromString(dokumen.html, "text/html");

  preview.innerHTML = "";

  const styleAsli = parsed.querySelector("style");

  if (styleAsli) {
    const styleBaru = document.createElement("style");
    styleBaru.textContent = styleAsli.textContent;
    preview.appendChild(styleBaru);
  }

  const isi = document.createElement("div");
  isi.innerHTML = parsed.body.innerHTML;
  preview.appendChild(isi);

  if ($("previewNomor")) {
    $("previewNomor").textContent = dokumen.name;
  }

  modal.hidden = false;
  requestAnimationFrame(aturZoomFit);
}

/* =====================================================
   23. CETAK DARI FORM
===================================================== */

if ($("btnCetak")) {
  $("btnCetak").addEventListener("click", event => {
    event.preventDefault();

    const data = simpanKwitansi(true);
    if (!data) return;

    bukaPreview(buatDokumenCetak(data));
  });
}

/* =====================================================
   24. ZOOM PREVIEW
===================================================== */

function perbaruiZoom() {
  const skala = $("previewScale");
  const konten = $("previewContent");

  if (!skala || !konten) return;

  skala.style.transform = "none";
  skala.style.width = `${794 * ukuranZoom}px`;
  skala.style.height = `${1123 * ukuranZoom}px`;

  konten.style.width = "794px";
  konten.style.minHeight = "1123px";
  konten.style.transform = `scale(${ukuranZoom})`;
  konten.style.transformOrigin = "top left";

  if ($("zoomValue")) {
    $("zoomValue").textContent =
      Math.round(ukuranZoom * 100) + "%";
  }
}

function aturZoomFit() {
  const viewport = $("previewViewport");
  if (!viewport) return;

  ukuranZoom = Math.min(
    1,
    Math.max(0.35, (viewport.clientWidth - 24) / 794)
  );

  perbaruiZoom();
  viewport.scrollTop = 0;
  viewport.scrollLeft = 0;
}

if ($("btnZoomIn")) {
  $("btnZoomIn").addEventListener("click", () => {
    ukuranZoom = Math.min(1.5, ukuranZoom + 0.1);
    perbaruiZoom();
  });
}

if ($("btnZoomOut")) {
  $("btnZoomOut").addEventListener("click", () => {
    ukuranZoom = Math.max(0.35, ukuranZoom - 0.1);
    perbaruiZoom();
  });
}

if ($("btnFitPreview")) {
  $("btnFitPreview").addEventListener("click", aturZoomFit);
}

window.addEventListener("resize", () => {
  if ($("previewModal") && !$("previewModal").hidden) {
    aturZoomFit();
  }
});

/* =====================================================
   25. TUTUP PREVIEW
===================================================== */

if ($("btnTutupPreview")) {
  $("btnTutupPreview").addEventListener("click", () => {
    $("previewModal").hidden = true;
    dokumenCetakAktif = null;
  });
}

/* =====================================================
   26. CETAK PDF ANDROID
===================================================== */

async function jalankanCetak() {
  if (!dokumenCetakAktif) {
    alert("Dokumen kwitansi tidak tersedia.");
    return;
  }

  const tombol = $("btnCetakPreview");

  if (tombol) {
    tombol.disabled = true;
    tombol.textContent = "Membuka printer...";
  }

  try {
    if (Capacitor.isNativePlatform()) {
      await Printer.printHtml({
        name: dokumenCetakAktif.name,
        html: dokumenCetakAktif.html
      });
    } else {
      const area = $("printArea");

      if (!area) {
        throw new Error("Area cetak tidak ditemukan.");
      }

      area.innerHTML = dokumenCetakAktif.html;
      window.print();
    }
  } catch (error) {
    console.error("Gagal mencetak:", error);
    alert("Tidak dapat membuka printer. Silakan coba lagi.");
  } finally {
    if (tombol) {
      tombol.disabled = false;
      tombol.textContent = "Cetak PDF";
    }
  }
}

if ($("btnCetakPreview")) {
  $("btnCetakPreview").addEventListener("click", jalankanCetak);
}

/* =====================================================
   27. TUTUP MODAL
===================================================== */

if ($("previewModal")) {
  $("previewModal").addEventListener("click", event => {
    if (event.target === $("previewModal")) {
      $("previewModal").hidden = true;
      dokumenCetakAktif = null;
    }
  });
}

/* =====================================================
   28. FUNGSI GLOBAL
===================================================== */

window.cetakKwitansi = cetakKwitansi;
window.editKwitansi = editKwitansi;
window.hapusKwitansi = hapusKwitansi;

/* =====================================================
   29. INISIALISASI APLIKASI
===================================================== */

muatPengaturan();

if ($("nomor")) {
  $("nomor").value = nomorBaru();
}

if ($("tanggal")) {
  $("tanggal").value = tanggalHariIni();
}

isiPilihanKonsumen();
tampilkanRiwayat();
tampilkanKonsumen();
isiPilihanEdit();
perbaruiDashboard();

bukaHalaman("dashboard");

/* =====================================================
   AKHIR SCRIPT KWITANSIKU
===================================================== */
