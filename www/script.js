
"use strict";

import { Printer } from "@capgo/capacitor-printer";
import { Capacitor } from "@capacitor/core";

/* =====================================================
   KWITANSIKU
   SCRIPT UTAMA - BAGIAN 1/3
===================================================== */

/* 01. KUNCI PENYIMPANAN */

const KEY_KWITANSI = "kwitansiku_data_v2";
const KEY_PERUSAHAAN = "kwitansiku_perusahaan_v2";
const KEY_TEMA = "kwitansiku_tema_v1";
const KEY_FORMAT_CETAK = "kwitansiku_print_format_v1";

/* 02. ELEMEN HTML */

const $ = id => document.getElementById(id);

const rupiah = angka =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(Number(angka) || 0);

const tanggalHariIni = () => {
  const sekarang = new Date();
  const tahun = sekarang.getFullYear();
  const bulan = String(sekarang.getMonth() + 1).padStart(2, "0");
  const tanggal = String(sekarang.getDate()).padStart(2, "0");
  return `${tahun}-${bulan}-${tanggal}`;
};

const formatTanggal = tanggal => {
  if (!tanggal) return "-";

  const bagian = String(tanggal).split("-");
  if (bagian.length !== 3) return tanggal;

  const [tahun, bulan, hari] = bagian;
  const namaBulan = [
    "Januari", "Februari", "Maret", "April",
    "Mei", "Juni", "Juli", "Agustus",
    "September", "Oktober", "November", "Desember"
  ];

  return `${Number(hari)} ${namaBulan[Number(bulan) - 1]} ${tahun}`;
};

const escapeHTML = teks =>
  String(teks ?? "").replace(/[&<>"']/g, karakter => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[karakter]);

const buatID = () =>
  `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

/* 03. DATA DEFAULT */

const defaultPerusahaan = {
  nama: "",
  alamat: "",
  telepon: "",
  tempat: "Bandung",
  penerima: "",
  logo: "",
  logoUkuran: 100,
  warnaJudul: "#102544",
  warnaIsi: "#334155",
  warnaNominal: "#102544",
  watermarkAktif: true,
  watermarkTeks: "LUNAS",
  watermarkUkuran: 64,
  watermarkWarna: "#16803c",
  signature: ""
};

/* 04. MEMUAT DATA */

function bacaJSON(kunci, nilaiDefault) {
  try {
    const data = localStorage.getItem(kunci);
    return data ? JSON.parse(data) : nilaiDefault;
  } catch (error) {
    console.error("Gagal membaca penyimpanan:", kunci, error);
    return nilaiDefault;
  }
}

let daftarKwitansi = bacaJSON(KEY_KWITANSI, []);
let pengaturan = {
  ...defaultPerusahaan,
  ...bacaJSON(KEY_PERUSAHAAN, {})
};

let temaAktif = localStorage.getItem(KEY_TEMA) || "light";
let formatCetakAktif =
  localStorage.getItem(KEY_FORMAT_CETAK) || "a4";

let idSedangDiedit = null;
let dokumenCetakAktif = null;
let dataPreviewAktif = null;
let zoomPreview = 1;
let tandaTanganDiubah = false;

/* 05. SIMPAN DATA */

function simpanKwitansi() {
  localStorage.setItem(KEY_KWITANSI, JSON.stringify(daftarKwitansi));
}

function simpanPengaturan() {
  localStorage.setItem(KEY_PERUSAHAAN, JSON.stringify(pengaturan));
}

/* 06. NOMOR KWITANSI OTOMATIS */

function buatNomorKwitansi() {
  const tahunSekarang = new Date().getFullYear();

  const nomorTahunIni = daftarKwitansi
    .filter(item => {
      const tahunNomor = String(item.nomor || "").match(/(\d{4})$/);
      return tahunNomor && Number(tahunNomor[1]) === tahunSekarang;
    })
    .map(item => {
      const cocok = String(item.nomor || "").match(/^KW-(\d+)-\d{4}$/);
      return cocok ? Number(cocok[1]) : 0;
    });

  const nomorBerikutnya =
    Math.max(0, ...nomorTahunIni) + 1;

  return `KW-${String(nomorBerikutnya).padStart(3, "0")}-${tahunSekarang}`;
}

/* 07. NOTIFIKASI */

function tampilkanStatus(pesan, jenis = "normal") {
  const elemen = $("statusForm");
  if (!elemen) return;

  elemen.textContent = pesan;
  elemen.dataset.type = jenis;
}

function konfirmasi(pesan) {
  return window.confirm(pesan);
}

/* 08. TEMA APLIKASI */

function terapkanTema() {
  document.documentElement.dataset.theme = temaAktif;
  document.body.classList.toggle("dark-mode", temaAktif === "dark");

  const ikon = $("themeIcon");
  if (ikon) ikon.textContent = temaAktif === "dark" ? "☀" : "☾";

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.content = temaAktif === "dark" ? "#101827" : "#102544";
  }
}

function gantiTema() {
  temaAktif = temaAktif === "dark" ? "light" : "dark";
  localStorage.setItem(KEY_TEMA, temaAktif);
  terapkanTema();
}

/* 09. NAVIGASI HALAMAN */

const judulHalaman = {
  dashboard: "Dashboard",
  buat: "Buat Kwitansi",
  konsumen: "Data Konsumen",
  riwayat: "Riwayat Kwitansi",
  pengaturan: "Pengaturan"
};

function bukaHalaman(namaHalaman) {
  const halaman = $(namaHalaman);
  if (!halaman) return;

  document.querySelectorAll(".page").forEach(item => {
    item.classList.remove("active");
  });

  halaman.classList.add("active");

  document.querySelectorAll(".bottom-nav-item").forEach(item => {
    item.classList.toggle(
      "active",
      item.dataset.page === namaHalaman
    );
  });

  if ($("pageTitle")) {
    $("pageTitle").textContent =
      judulHalaman[namaHalaman] || "KWITANSIKU";
  }

  if (namaHalaman === "dashboard") perbaruiDashboard();
  if (namaHalaman === "konsumen") tampilkanKonsumen();
  if (namaHalaman === "riwayat") tampilkanRiwayat();

  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* 10. DASHBOARD */

function perbaruiDashboard() {
  const total = daftarKwitansi.length;

  const pemasukan = daftarKwitansi.reduce(
    (jumlah, item) => jumlah + (Number(item.nominal) || 0),
    0
  );

  const konsumen = new Set(
    daftarKwitansi
      .map(item => String(item.nama || "").trim().toLowerCase())
      .filter(Boolean)
  );

  if ($("totalKwitansi")) {
    $("totalKwitansi").textContent = total;
  }

  if ($("totalNominal")) {
    $("totalNominal").textContent = rupiah(pemasukan);
  }

  if ($("totalKonsumen")) {
    $("totalKonsumen").textContent = konsumen.size;
  }
}

/* 11. DATA KONSUMEN */

function ambilDaftarKonsumen() {
  const hasil = new Map();

  daftarKwitansi
    .slice()
    .sort((a, b) =>
      String(b.diperbarui || b.dibuat || "")
        .localeCompare(String(a.diperbarui || a.dibuat || ""))
    )
    .forEach(item => {
      const nama = String(item.nama || "").trim();
      if (!nama) return;

      const kunci = nama.toLowerCase();

      if (!hasil.has(kunci)) {
        hasil.set(kunci, {
          nama,
          hp: item.hp || "",
          alamat: item.alamat || "",
          tanggal: item.tanggal || ""
        });
      }
    });

  return [...hasil.values()];
}

function tampilkanKonsumen() {
  const tbody = $("tabelKonsumen");
  if (!tbody) return;

  const kataKunci = ($("cariKonsumen")?.value || "")
    .trim()
    .toLowerCase();

  const daftar = ambilDaftarKonsumen().filter(item =>
    `${item.nama} ${item.hp} ${item.alamat}`
      .toLowerCase()
      .includes(kataKunci)
  );

  if (!daftar.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="4">Belum ada data konsumen.</td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = daftar.map(item => `
    <tr>
      <td>${escapeHTML(item.nama)}</td>
      <td>${escapeHTML(item.hp || "-")}</td>
      <td>${escapeHTML(item.alamat || "-")}</td>
      <td>${escapeHTML(formatTanggal(item.tanggal))}</td>
    </tr>
  `).join("");
}

function perbaruiPilihanKonsumen() {
  const select = $("pilihKonsumen");
  if (!select) return;

  const namaTerpilih = select.value;

  select.innerHTML = `
    <option value="baru">＋ Konsumen Baru</option>
    ${ambilDaftarKonsumen().map(item => `
      <option value="${escapeHTML(item.nama)}">
        ${escapeHTML(item.nama)}
      </option>
    `).join("")}
  `;

  if ([...select.options].some(option => option.value === namaTerpilih)) {
    select.value = namaTerpilih;
  }
}

/* 12. RIWAYAT KWITANSI */

function tampilkanRiwayat() {
  const tbody = $("tabelKwitansi");
  if (!tbody) return;

  const kataKunci = ($("cariKwitansi")?.value || "")
    .trim()
    .toLowerCase();

  const daftar = daftarKwitansi
    .filter(item =>
      `${item.nomor} ${item.nama} ${item.keterangan}`
        .toLowerCase()
        .includes(kataKunci)
    )
    .slice()
    .sort((a, b) =>
      String(b.dibuat || "").localeCompare(String(a.dibuat || ""))
    );

  if (!daftar.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5">Belum ada kwitansi tersimpan.</td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = daftar.map(item => `
    <tr>
      <td>${escapeHTML(item.nomor)}</td>
      <td>${escapeHTML(formatTanggal(item.tanggal))}</td>
      <td>${escapeHTML(item.nama)}</td>
      <td>${escapeHTML(rupiah(item.nominal))}</td>
      <td>
        <button
          type="button"
          class="small-btn"
          onclick="lihatKwitansi('${escapeHTML(item.id)}')">
          Lihat
        </button>
        <button
          type="button"
          class="small-btn"
          onclick="editKwitansi('${escapeHTML(item.id)}')">
          Edit
        </button>
        <button
          type="button"
          class="small-btn danger"
          onclick="hapusKwitansi('${escapeHTML(item.id)}')">
          Hapus
        </button>
      </td>
    </tr>
  `).join("");
}

/* =====================================================
   KWITANSIKU
   SCRIPT UTAMA - BAGIAN 2/3
===================================================== */

/* 13. FORM KWITANSI */

function resetFormKwitansi() {
  $("receiptForm")?.reset();

  idSedangDiedit = null;

  if ($("nomor")) {
    $("nomor").value = buatNomorKwitansi();
  }

  if ($("tanggal")) {
    $("tanggal").value = tanggalHariIni();
  }

  if ($("penerima")) {
    $("penerima").value = pengaturan.penerima || "";
  }

  if ($("pilihKonsumen")) {
    $("pilihKonsumen").value = "baru";
  }

  if ($("pilihEditWrap")) {
    $("pilihEditWrap").hidden = true;
  }

  if ($("btnSimpan")) {
    $("btnSimpan").textContent = "Simpan Kwitansi";
  }

  tampilkanStatus("Mode: membuat kwitansi baru.");
  perbaruiPilihanKonsumen();
}

function isiFormKwitansi(item) {
  if (!item) return;

  $("nomor").value = item.nomor || "";
  $("nama").value = item.nama || "";
  $("hp").value = item.hp || "";
  $("alamat").value = item.alamat || "";
  $("nominal").value = item.nominal || "";
  $("metode").value = item.metode || "Tunai";
  $("keterangan").value = item.keterangan || "";
  $("tanggal").value = item.tanggal || tanggalHariIni();
  $("penerima").value = item.penerima || pengaturan.penerima || "";

  if ($("pilihKonsumen")) {
    $("pilihKonsumen").value = "baru";
  }

  idSedangDiedit = item.id;

  if ($("btnSimpan")) {
    $("btnSimpan").textContent = "Perbarui Kwitansi";
  }

  tampilkanStatus(`Mode: mengedit ${item.nomor}.`, "edit");
}

/* 14. SIMPAN KWITANSI */

function ambilDataForm() {
  return {
    nomor: $("nomor").value.trim(),
    tanggal: $("tanggal").value || tanggalHariIni(),
    tempat: pengaturan.tempat || "Bandung",
    penerima: $("penerima").value.trim() || pengaturan.penerima || "",
    nama: $("nama").value.trim(),
    hp: $("hp").value.trim(),
    alamat: $("alamat").value.trim(),
    nominal: Number($("nominal").value),
    metode: $("metode").value,
    keterangan: $("keterangan").value.trim()
  };
}

function simpanFormKwitansi(event) {
  event.preventDefault();

  const data = ambilDataForm();

  if (!data.nama) {
    alert("Nama konsumen wajib diisi.");
    $("nama").focus();
    return;
  }

  if (!data.nominal || data.nominal <= 0) {
    alert("Jumlah uang harus lebih dari nol.");
    $("nominal").focus();
    return;
  }

  if (!data.keterangan) {
    alert("Keterangan pembayaran wajib diisi.");
    $("keterangan").focus();
    return;
  }

  const sekarang = new Date().toISOString();

  if (idSedangDiedit) {
    const index = daftarKwitansi.findIndex(
      item => item.id === idSedangDiedit
    );

    if (index === -1) {
      alert("Data kwitansi tidak ditemukan.");
      resetFormKwitansi();
      return;
    }

    daftarKwitansi[index] = {
      ...daftarKwitansi[index],
      ...data,
      diperbarui: sekarang
    };

    tampilkanStatus("Kwitansi berhasil diperbarui.", "success");
  } else {
    daftarKwitansi.push({
      id: buatID(),
      ...data,
      dibuat: sekarang,
      diperbarui: sekarang
    });

    tampilkanStatus("Kwitansi berhasil disimpan.", "success");
  }

  simpanKwitansi();
  perbaruiDashboard();
  tampilkanRiwayat();
  tampilkanKonsumen();
  perbaruiPilihanKonsumen();

  if (!idSedangDiedit) {
    $("receiptForm").reset();
    $("nomor").value = buatNomorKwitansi();
    $("tanggal").value = tanggalHariIni();
    $("penerima").value = pengaturan.penerima || "";
    $("btnSimpan").textContent = "Simpan Kwitansi";
  } else {
    idSedangDiedit = null;
    $("receiptForm").reset();
    $("nomor").value = buatNomorKwitansi();
    $("tanggal").value = tanggalHariIni();
    $("penerima").value = pengaturan.penerima || "";
    $("btnSimpan").textContent = "Simpan Kwitansi";
  }

  $("pilihKonsumen").value = "baru";
}

/* 15. PILIH / EDIT KWITANSI */

function tampilkanPilihanEdit() {
  const bungkus = $("pilihEditWrap");
  const select = $("pilihEdit");

  if (!bungkus || !select) return;

  const daftar = daftarKwitansi
    .slice()
    .sort((a, b) =>
      String(b.dibuat || "").localeCompare(String(a.dibuat || ""))
    );

  select.innerHTML = daftar.map(item => `
    <option value="${escapeHTML(item.id)}">
      ${escapeHTML(item.nomor)} - ${escapeHTML(item.nama)}
    </option>
  `).join("");

  if (!daftar.length) {
    alert("Belum ada kwitansi yang tersimpan.");
    return;
  }

  bungkus.hidden = false;
}

function muatKwitansiUntukEdit() {
  const id = $("pilihEdit")?.value;
  const item = daftarKwitansi.find(data => data.id === id);

  if (!item) {
    alert("Kwitansi tidak ditemukan.");
    return;
  }

  isiFormKwitansi(item);
  bukaHalaman("buat");

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function editKwitansi(id) {
  const item = daftarKwitansi.find(data => data.id === id);
  if (!item) return;

  isiFormKwitansi(item);
  bukaHalaman("buat");
}

function hapusKwitansi(id) {
  const item = daftarKwitansi.find(data => data.id === id);
  if (!item) return;

  if (!konfirmasi(`Hapus kwitansi ${item.nomor}? Data yang dihapus tidak dapat dikembalikan.`)) {
    return;
  }

  daftarKwitansi = daftarKwitansi.filter(data => data.id !== id);

  simpanKwitansi();
  perbaruiDashboard();
  tampilkanRiwayat();
  tampilkanKonsumen();
  perbaruiPilihanKonsumen();

  if (idSedangDiedit === id) {
    resetFormKwitansi();
  }

  alert("Kwitansi berhasil dihapus.");
}

/* 16. PILIH KONSUMEN */

function pilihDataKonsumen() {
  const nama = $("pilihKonsumen")?.value;

  if (!nama || nama === "baru") {
    $("nama").value = "";
    $("hp").value = "";
    $("alamat").value = "";
    return;
  }

  const item = ambilDaftarKonsumen().find(
    data => data.nama.toLowerCase() === nama.toLowerCase()
  );

  if (!item) return;

  $("nama").value = item.nama;
  $("hp").value = item.hp;
  $("alamat").value = item.alamat;
}

/* 17. PENGATURAN PERUSAHAAN */

function isiFormPengaturan() {
  $("perusahaan").value = pengaturan.nama || "";
  $("alamatPerusahaan").value = pengaturan.alamat || "";
  $("teleponPerusahaan").value = pengaturan.telepon || "";
  $("tempatPerusahaan").value = pengaturan.tempat || "";
  $("namaPenerima").value = pengaturan.penerima || "";

  $("logoUkuran").value = pengaturan.logoUkuran || 100;
  $("logoUkuranValue").textContent = `${pengaturan.logoUkuran || 100} px`;

  $("warnaJudul").value = pengaturan.warnaJudul || "#102544";
  $("warnaIsi").value = pengaturan.warnaIsi || "#334155";
  $("warnaNominal").value = pengaturan.warnaNominal || "#102544";

  $("watermarkAktif").checked = pengaturan.watermarkAktif !== false;
  $("watermarkTeks").value = pengaturan.watermarkTeks || "LUNAS";
  $("watermarkUkuran").value = pengaturan.watermarkUkuran || 64;
  $("watermarkWarna").value = pengaturan.watermarkWarna || "#16803c";

  perbaruiPreviewLogo();
  perbaruiPreviewTandaTangan();
}

function simpanFormPengaturan(event) {
  event.preventDefault();

  pengaturan.nama = $("perusahaan").value.trim();
  pengaturan.alamat = $("alamatPerusahaan").value.trim();
  pengaturan.telepon = $("teleponPerusahaan").value.trim();
  pengaturan.tempat = $("tempatPerusahaan").value.trim();
  pengaturan.penerima = $("namaPenerima").value.trim();

  pengaturan.logoUkuran = Number($("logoUkuran").value) || 100;

  pengaturan.warnaJudul = $("warnaJudul").value;
  pengaturan.warnaIsi = $("warnaIsi").value;
  pengaturan.warnaNominal = $("warnaNominal").value;

  pengaturan.watermarkAktif = $("watermarkAktif").checked;
  pengaturan.watermarkTeks = $("watermarkTeks").value.trim() || "LUNAS";
  pengaturan.watermarkUkuran = Number($("watermarkUkuran").value) || 64;
  pengaturan.watermarkWarna = $("watermarkWarna").value;

  simpanPengaturan();
  perbaruiDashboard();

  alert("Pengaturan perusahaan berhasil disimpan.");
}

/* 18. LOGO PERUSAHAAN */

function perbaruiPreviewLogo() {
  const gambar = $("logoPreview");
  if (!gambar) return;

  if (pengaturan.logo) {
    gambar.src = pengaturan.logo;
    gambar.style.display = "block";
  } else {
    gambar.removeAttribute("src");
    gambar.style.display = "none";
  }
}

function bacaLogo(event) {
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
    perbaruiPreviewLogo();
    alert("Logo berhasil dimuat.");
  };

  reader.onerror = () => {
    alert("Gagal membaca file logo.");
  };

  reader.readAsDataURL(file);
}

function hapusLogoPerusahaan() {
  if (!pengaturan.logo) {
    alert("Belum ada logo yang tersimpan.");
    return;
  }

  if (!konfirmasi("Hapus logo perusahaan?")) return;

  pengaturan.logo = "";
  simpanPengaturan();
  perbaruiPreviewLogo();

  if ($("logoInput")) $("logoInput").value = "";

  alert("Logo berhasil dihapus.");
}

/* 19. TANDA TANGAN DIGITAL */

function siapkanCanvasTandaTangan() {
  const canvas = $("signatureCanvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");

  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = "#17243a";

  let sedangMenggambar = false;
  let coretanAda = false;

  function posisi(event) {
    const rect = canvas.getBoundingClientRect();

    const titik = event.touches
      ? event.touches[0]
      : event;

    return {
      x: (titik.clientX - rect.left) * (canvas.width / rect.width),
      y: (titik.clientY - rect.top) * (canvas.height / rect.height)
    };
  }

  function mulai(event) {
    event.preventDefault();

    sedangMenggambar = true;

    const titik = posisi(event);

    ctx.beginPath();
    ctx.moveTo(titik.x, titik.y);
  }

  function gambar(event) {
    if (!sedangMenggambar) return;

    event.preventDefault();

    const titik = posisi(event);

    ctx.lineTo(titik.x, titik.y);
    ctx.stroke();

    coretanAda = true;
    tandaTanganDiubah = true;
  }

  function selesai() {
    sedangMenggambar = false;
  }

  canvas.addEventListener("pointerdown", mulai);
  canvas.addEventListener("pointermove", gambar);
  canvas.addEventListener("pointerup", selesai);
  canvas.addEventListener("pointerleave", selesai);
  canvas.addEventListener("pointercancel", selesai);

  $("hapusCoretan")?.addEventListener("click", () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    coretanAda = false;
    tandaTanganDiubah = false;
  });

  $("simpanTandaTangan")?.addEventListener("click", () => {
    if (!coretanAda) {
      alert("Silakan buat tanda tangan terlebih dahulu.");
      return;
    }

    pengaturan.signature = canvas.toDataURL("image/png");

    simpanPengaturan();
    perbaruiPreviewTandaTangan();

    tandaTanganDiubah = false;

    alert("Tanda tangan berhasil disimpan.");
  });

  $("hapusTandaTanganTersimpan")?.addEventListener("click", () => {
    if (!pengaturan.signature) {
      alert("Belum ada tanda tangan tersimpan.");
      return;
    }

    if (!konfirmasi("Hapus tanda tangan yang tersimpan?")) return;

    pengaturan.signature = "";
    simpanPengaturan();

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    coretanAda = false;
    tandaTanganDiubah = false;

    perbaruiPreviewTandaTangan();

    alert("Tanda tangan tersimpan berhasil dihapus.");
  });
}

function perbaruiPreviewTandaTangan() {
  const gambar = $("signaturePreview");
  if (!gambar) return;

  if (pengaturan.signature) {
    gambar.src = pengaturan.signature;
    gambar.style.display = "block";
  } else {
    gambar.removeAttribute("src");
    gambar.style.display = "none";
  }
}

function muatCanvasTandaTangan() {
  const canvas = $("signatureCanvas");
  if (!canvas || !pengaturan.signature) return;

  const gambar = new Image();

  gambar.onload = () => {
    const ctx = canvas.getContext("2d");

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(gambar, 0, 0, canvas.width, canvas.height);
  };

  gambar.src = pengaturan.signature;
}

/* =====================================================
   KWITANSIKU
   SCRIPT UTAMA - BAGIAN 3/3
===================================================== */

/* 20. FORMAT KERTAS CETAK */

const FORMAT_CETAK = {
  a4: {
    nama: "A4",
    lebar: 210,
    tinggi: 297,
    lebarPx: 794,
    tinggiPx: 1123,
    padding: 17,
    mode: "a4"
  },

  thermal100: {
    nama: "Thermal 10 × 14 cm",
    lebar: 100,
    tinggi: 140,
    lebarPx: 378,
    tinggiPx: 529,
    padding: 5,
    mode: "thermal100"
  },

  thermal80: {
    nama: "Thermal 80 mm",
    lebar: 80,
    tinggi: 200,
    lebarPx: 302,
    tinggiPx: 756,
    padding: 3,
    mode: "thermal"
  },

  thermal58: {
    nama: "Thermal 58 mm",
    lebar: 58,
    tinggi: 200,
    lebarPx: 219,
    tinggiPx: 756,
    padding: 2,
    mode: "thermal"
  }
};

function ambilFormatCetak() {
  return FORMAT_CETAK[formatCetakAktif]
    ? FORMAT_CETAK[formatCetakAktif]
    : FORMAT_CETAK.a4;
}

/* 21. DESAIN KWITANSI */

function buatIsiKwitansi(k, formatId = formatCetakAktif) {
  const format = FORMAT_CETAK[formatId] || FORMAT_CETAK.a4;

  const thermal = format.mode === "thermal";
  const thermal100 = format.mode === "thermal100";

  const logo = pengaturan.logo
    ? `<img class="receipt-logo" src="${pengaturan.logo}" alt="Logo">`
    : "";

  const watermark = pengaturan.watermarkAktif
    ? `
      <div class="receipt-watermark">
        ${escapeHTML(pengaturan.watermarkTeks || "LUNAS")}
      </div>
    `
    : "";

  const namaPerusahaan = escapeHTML(
    pengaturan.nama || "NAMA PERUSAHAAN"
  );

  const alamatPerusahaan = escapeHTML(pengaturan.alamat || "");
  const telepon = escapeHTML(pengaturan.telepon || "");
  const tempat = escapeHTML(k.tempat || pengaturan.tempat || "Bandung");
  const penerima = escapeHTML(k.penerima || pengaturan.penerima || "");

  const nama = escapeHTML(k.nama || "");
  const hp = escapeHTML(k.hp || "");
  const alamat = escapeHTML(k.alamat || "");
  const nomor = escapeHTML(k.nomor || "");
  const tanggal = escapeHTML(formatTanggal(k.tanggal));
  const keterangan = escapeHTML(k.keterangan || "");
  const metode = escapeHTML(k.metode || "Tunai");

  const nominal = rupiah(k.nominal);
  const nominalTerbilang = terbilang(k.nominal);

  const ukuranLogo = Number(pengaturan.logoUkuran) || 100;
  const ukuranWatermark = Number(pengaturan.watermarkUkuran) || 64;

  const warnaJudul = pengaturan.warnaJudul || "#102544";
  const warnaIsi = pengaturan.warnaIsi || "#334155";
  const warnaNominal = pengaturan.warnaNominal || "#102544";
  const warnaWatermark = pengaturan.watermarkWarna || "#16803c";

  const gayaKertas = `
    @page {
      size: ${format.lebar}mm ${format.tinggi}mm;
      margin: 0;
    }

    * {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: ${warnaIsi};
      font-family: Arial, Helvetica, sans-serif;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .receipt-paper {
      position: relative;
      overflow: hidden;
      isolation: isolate;
      width: ${format.lebar}mm;
      min-height: ${format.tinggi}mm;
      padding: ${format.padding}mm;
      margin: 0 auto;
      background: #ffffff;
      color: ${warnaIsi};
    }

    .receipt-watermark {
      position: absolute;
      z-index: 0;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-32deg);
      color: ${warnaWatermark};
      opacity: .13;
      font-size: ${ukuranWatermark}px;
      font-weight: 900;
      white-space: nowrap;
      pointer-events: none;
    }

    .receipt-inner {
      position: relative;
      z-index: 1;
    }

    .receipt-header {
      display: flex;
      align-items: center;
      gap: 12px;
      border-bottom: 2px solid ${warnaJudul};
      padding-bottom: 12px;
      margin-bottom: 18px;
    }

    .receipt-logo {
      display: block;
      width: ${ukuranLogo}px;
      max-width: 30%;
      max-height: 100px;
      object-fit: contain;
    }

    .receipt-company {
      flex: 1;
      min-width: 0;
    }

    .receipt-company h2 {
      color: ${warnaJudul};
      font-size: 20px;
      line-height: 1.2;
      margin: 0 0 5px;
      overflow-wrap: anywhere;
    }

    .receipt-company p {
      font-size: 11px;
      line-height: 1.45;
      margin: 2px 0;
    }

    .receipt-title {
      text-align: center;
      color: ${warnaJudul};
      font-size: 22px;
      font-weight: 800;
      letter-spacing: 3px;
      margin: 18px 0;
    }

    .receipt-number {
      text-align: center;
      font-size: 12px;
      margin-top: -10px;
      margin-bottom: 20px;
    }

    .receipt-intro {
      font-size: 13px;
      line-height: 1.6;
      margin-bottom: 12px;
    }

    .receipt-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
      position: relative;
    }

    .receipt-table td {
      border: 1px solid #b8c2ce;
      padding: 9px 10px;
      vertical-align: top;
      overflow-wrap: anywhere;
    }

    .receipt-table td:first-child {
      width: 31%;
      font-weight: 700;
      background: #f4f6f9;
    }

    .receipt-nominal {
      color: ${warnaNominal};
      font-size: 18px;
      font-weight: 800;
    }

    .receipt-terbilang {
      margin: 13px 0;
      padding: 10px;
      background: #f4f6f9;
      border-left: 3px solid ${warnaJudul};
      font-size: 12px;
      font-style: italic;
      line-height: 1.5;
    }

    .receipt-footer {
      display: flex;
      justify-content: flex-end;
      margin-top: 28px;
    }

    .receipt-signature {
      width: 190px;
      text-align: center;
      font-size: 12px;
      line-height: 1.5;
    }

    .receipt-signature img {
      display: block;
      width: 150px;
      height: 65px;
      object-fit: contain;
      margin: 5px auto;
    }

    .receipt-signature strong {
      display: block;
      margin-top: 5px;
      text-decoration: underline;
    }

    .receipt-place-date {
      text-align: center;
      line-height: 1.5;
    }

    .receipt-note {
      margin-top: 18px;
      padding-top: 9px;
      border-top: 1px dashed #aab4c0;
      font-size: 10px;
      text-align: center;
    }

    .receipt-thermal100 .receipt-header {
      gap: 7px;
      margin-bottom: 10px;
      padding-bottom: 8px;
    }

    .receipt-thermal100 .receipt-company h2 {
      font-size: 14px;
    }

    .receipt-thermal100 .receipt-company p {
      font-size: 9px;
    }

    .receipt-thermal100 .receipt-title {
      font-size: 18px;
      margin: 12px 0;
    }

    .receipt-thermal100 .receipt-table {
      font-size: 10px;
    }

    .receipt-thermal100 .receipt-table td {
      padding: 6px;
    }

    .receipt-thermal100 .receipt-nominal {
      font-size: 15px;
    }

    .receipt-thermal100 .receipt-footer {
      margin-top: 18px;
    }

    .receipt-thermal100 .receipt-signature {
      font-size: 10px;
    }

    .receipt-thermal100 .receipt-signature img {
      width: 115px;
      height: 50px;
    }

    .receipt-thermal .receipt-header {
      display: block;
      text-align: center;
      padding-bottom: 8px;
      margin-bottom: 10px;
    }

    .receipt-thermal .receipt-logo {
      width: 65px;
      max-width: 100%;
      max-height: 55px;
      margin: 0 auto 6px;
    }

    .receipt-thermal .receipt-company h2 {
      font-size: 12px;
      overflow-wrap: anywhere;
    }

    .receipt-thermal .receipt-company p {
      font-size: 8px;
    }

    .receipt-thermal .receipt-title {
      font-size: 15px;
      letter-spacing: 1px;
      margin: 10px 0;
    }

    .receipt-thermal .receipt-number {
      font-size: 9px;
      margin-bottom: 12px;
    }

    .receipt-thermal .receipt-intro {
      font-size: 9px;
      margin-bottom: 8px;
    }

    .receipt-thermal .receipt-table {
      font-size: 9px;
    }

    .receipt-thermal .receipt-table tr {
      display: block;
      margin-bottom: 6px;
    }

    .receipt-thermal .receipt-table td {
      display: block;
      width: 100% !important;
      border: 0;
      padding: 3px 2px;
    }

    .receipt-thermal .receipt-table td:first-child {
      background: transparent;
      border-bottom: 1px dotted #aab4c0;
      font-weight: 700;
    }

    .receipt-thermal .receipt-nominal {
      font-size: 13px;
    }

    .receipt-thermal .receipt-terbilang {
      font-size: 9px;
      padding: 6px;
      margin: 8px 0;
    }

    .receipt-thermal .receipt-footer {
      margin-top: 14px;
    }

    .receipt-thermal .receipt-signature {
      width: 100%;
      font-size: 9px;
    }

    .receipt-thermal .receipt-signature img {
      width: 100px;
      height: 45px;
    }

    .receipt-thermal .receipt-note {
      font-size: 8px;
    }

    @media print {
      html, body {
        width: ${format.lebar}mm;
        margin: 0 !important;
        padding: 0 !important;
      }

      .receipt-paper {
        margin: 0 !important;
        box-shadow: none !important;
        page-break-after: always;
      }
    }
  `;

  const kelasMode = thermal
    ? "receipt-thermal"
    : thermal100
      ? "receipt-thermal100"
      : "receipt-a4";

  return `
    <style>${gayaKertas}</style>

    <div class="receipt-paper ${kelasMode}">
      ${watermark}

      <div class="receipt-inner">

        <header class="receipt-header">
          ${logo}

          <div class="receipt-company">
            <h2>${namaPerusahaan}</h2>
            ${alamatPerusahaan ? `<p>${alamatPerusahaan}</p>` : ""}
            ${telepon ? `<p>Telp: ${telepon}</p>` : ""}
          </div>
        </header>

        <h1 class="receipt-title">KWITANSI</h1>

        <div class="receipt-number">
          Nomor: <strong>${nomor}</strong>
        </div>

        <p class="receipt-intro">
          Telah diterima pembayaran dari:
          <strong>${nama}</strong>
        </p>

        <table class="receipt-table">
          <tbody>
            <tr>
              <td>Nama</td>
              <td>${nama}</td>
            </tr>

            ${hp ? `
              <tr>
                <td>No. HP</td>
                <td>${hp}</td>
              </tr>
            ` : ""}

            ${alamat ? `
              <tr>
                <td>Alamat</td>
                <td>${alamat}</td>
              </tr>
            ` : ""}

            <tr>
              <td>Jumlah Uang</td>
              <td class="receipt-nominal">${escapeHTML(nominal)}</td>
            </tr>

            <tr>
              <td>Untuk Pembayaran</td>
              <td>${keterangan}</td>
            </tr>

            <tr>
              <td>Metode</td>
              <td>${metode}</td>
            </tr>
          </tbody>
        </table>

        <div class="receipt-terbilang">
          Terbilang: ${escapeHTML(nominalTerbilang)} rupiah.
        </div>

        <div class="receipt-footer">
          <div class="receipt-signature">
            <div class="receipt-place-date">
              ${tempat}, ${tanggal}
            </div>

            <div>Penerima,</div>

            ${
              pengaturan.signature
                ? `<img src="${pengaturan.signature}" alt="Tanda tangan">`
                : `<div style="height:65px"></div>`
            }

            <strong>${penerima || namaPerusahaan}</strong>
          </div>
        </div>

        <div class="receipt-note">
          Terima kasih atas pembayaran Anda.
        </div>

      </div>
    </div>
  `;
}

/* 22. TERBILANG */

function terbilang(nilai) {
  const angka = Math.floor(Math.abs(Number(nilai) || 0));

  if (angka === 0) return "Nol";

  const satuan = [
    "",
    "Satu",
    "Dua",
    "Tiga",
    "Empat",
    "Lima",
    "Enam",
    "Tujuh",
    "Delapan",
    "Sembilan",
    "Sepuluh",
    "Sebelas"
  ];

  function ubah(n) {
    if (n < 12) return satuan[n];

    if (n < 20) {
      return `${ubah(n - 10)} Belas`;
    }

    if (n < 100) {
      return `${ubah(Math.floor(n / 10))} Puluh ${ubah(n % 10)}`.trim();
    }

    if (n < 200) {
      return `Seratus ${ubah(n - 100)}`.trim();
    }

    if (n < 1000) {
      return `${ubah(Math.floor(n / 100))} Ratus ${ubah(n % 100)}`.trim();
    }

    if (n < 2000) {
      return `Seribu ${ubah(n - 1000)}`.trim();
    }

    if (n < 1000000) {
      return `${ubah(Math.floor(n / 1000))} Ribu ${ubah(n % 1000)}`.trim();
    }

    if (n < 1000000000) {
      return `${ubah(Math.floor(n / 1000000))} Juta ${ubah(n % 1000000)}`.trim();
    }

    if (n < 1000000000000) {
      return `${ubah(Math.floor(n / 1000000000))} Miliar ${ubah(n % 1000000000)}`.trim();
    }

    return `${ubah(Math.floor(n / 1000000000000))} Triliun ${ubah(n % 1000000000000)}`.trim();
  }

  return ubah(angka).replace(/\s+/g, " ").trim();
}

/* 23. MEMBUAT DOKUMEN CETAK */

function buatDokumenCetak(k, formatId = formatCetakAktif) {
  const format = FORMAT_CETAK[formatId] || FORMAT_CETAK.a4;

  return {
    formatId,
    nama: format.nama,
    lebarPx: format.lebarPx,
    tinggiPx: format.tinggiPx,
    data: k,
    html: buatIsiKwitansi(k, formatId)
  };
}

/* 24. PREVIEW KWITANSI */

function tampilkanDokumenPreview() {
  if (!dokumenCetakAktif) return;

  const konten = $("previewContent");
  if (!konten) return;

  konten.innerHTML = dokumenCetakAktif.html;

  konten.style.width = `${dokumenCetakAktif.lebarPx}px`;
  konten.style.minHeight = `${dokumenCetakAktif.tinggiPx}px`;

  const kertas = konten.querySelector(".receipt-paper");

  if (kertas) {
    kertas.style.margin = "0";
    kertas.style.boxShadow = "0 3px 18px rgba(0,0,0,.16)";
  }

  if ($("previewNomor")) {
    $("previewNomor").textContent =
      dokumenCetakAktif.data.nomor || "Dokumen";
  }

  perbaruiZoomPreview();
}

function bukaPreview(k) {
  if (!k) return;

  dataPreviewAktif = k;
  dokumenCetakAktif = buatDokumenCetak(k, formatCetakAktif);

  if ($("printFormat")) {
    $("printFormat").value = formatCetakAktif;
  }

  if ($("previewModal")) {
    $("previewModal").hidden = false;
  }

  zoomPreview = 1;

  tampilkanDokumenPreview();

  setTimeout(sesuaikanPreview, 100);
}

function tutupPreview() {
  if ($("previewModal")) {
    $("previewModal").hidden = true;
  }

  if ($("previewContent")) {
    $("previewContent").innerHTML = "";
  }

  dokumenCetakAktif = null;
  dataPreviewAktif = null;
}

/* 25. ZOOM PREVIEW */

function perbaruiZoomPreview() {
  const scale = $("previewScale");
  if (!scale) return;

  scale.style.transform = `scale(${zoomPreview})`;
  scale.style.transformOrigin = "top center";

  if ($("zoomValue")) {
    $("zoomValue").textContent =
      `${Math.round(zoomPreview * 100)}%`;
  }
}

function sesuaikanPreview() {
  if (!dokumenCetakAktif) return;

  const viewport = $("previewViewport");
  if (!viewport) return;

  const lebarTersedia = viewport.clientWidth - 30;
  const lebarDokumen = dokumenCetakAktif.lebarPx;

  zoomPreview = Math.min(
    1,
    lebarTersedia / lebarDokumen
  );

  zoomPreview = Math.max(0.25, zoomPreview);

  perbaruiZoomPreview();
}

/* 26. PROSES CETAK / PDF */

async function cetakKwitansi() {
  if (!dokumenCetakAktif) {
    alert("Dokumen kwitansi belum tersedia.");
    return;
  }

  const area = $("printArea");
  if (!area) {
    alert("Area cetak tidak ditemukan.");
    return;
  }

  area.innerHTML = dokumenCetakAktif.html;

  const htmlCetak = `
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${escapeHTML(dokumenCetakAktif.data.nomor)}</title>
    </head>
    <body>
      ${dokumenCetakAktif.html}
    </body>
    </html>
  `;

  try {
    if (Capacitor.isNativePlatform()) {
      await Printer.printHtml({
        name: `Kwitansi-${dokumenCetakAktif.data.nomor}`,
        html: htmlCetak
      });
    } else {
      window.print();
    }
  } catch (error) {
    console.error("Gagal mencetak:", error);
    alert("Gagal membuka layanan cetak. Silakan coba kembali.");
  }
}

/* 27. TUTUP MODAL DAN GANTI FORMAT */

function gantiFormatCetak() {
  const select = $("printFormat");
  if (!select) return;

  const formatBaru = select.value;

  if (!FORMAT_CETAK[formatBaru]) return;

  formatCetakAktif = formatBaru;

  localStorage.setItem(KEY_FORMAT_CETAK, formatCetakAktif);

  if (dataPreviewAktif) {
    dokumenCetakAktif = buatDokumenCetak(
      dataPreviewAktif,
      formatCetakAktif
    );

    zoomPreview = 1;
    tampilkanDokumenPreview();
    setTimeout(sesuaikanPreview, 50);
  }
}

function bukaPreviewKwitansiTerakhir() {
  const item = idSedangDiedit
    ? daftarKwitansi.find(data => data.id === idSedangDiedit)
    : null;

  if (item) {
    bukaPreview(item);
    return;
  }

  alert("Simpan kwitansi terlebih dahulu sebelum mencetak.");
}

function lihatKwitansi(id) {
  const item = daftarKwitansi.find(data => data.id === id);

  if (!item) {
    alert("Kwitansi tidak ditemukan.");
    return;
  }

  bukaPreview(item);
}

/* 28. FUNGSI GLOBAL */

window.lihatKwitansi = lihatKwitansi;
window.editKwitansi = editKwitansi;
window.hapusKwitansi = hapusKwitansi;

window.bukaHalaman = bukaHalaman;
window.bukaPreview = bukaPreview;

/* 29. INISIALISASI APLIKASI */

function inisialisasiAplikasi() {

  /* TEMA */

  terapkanTema();

  $("btnTheme")?.addEventListener("click", gantiTema);

  /* NAVIGASI */

  document.querySelectorAll("[data-page]").forEach(tombol => {
    tombol.addEventListener("click", () => {
      bukaHalaman(tombol.dataset.page);
    });
  });

  document.querySelectorAll("[data-goto]").forEach(tombol => {
    tombol.addEventListener("click", () => {
      bukaHalaman(tombol.dataset.goto);
    });
  });

  /* FORM KWITANSI */

  $("receiptForm")?.addEventListener(
    "submit",
    simpanFormKwitansi
  );

  $("receiptForm")?.addEventListener("reset", () => {
    setTimeout(resetFormKwitansi, 0);
  });

  $("btnEdit")?.addEventListener(
    "click",
    tampilkanPilihanEdit
  );

  $("btnMuatEdit")?.addEventListener(
    "click",
    muatKwitansiUntukEdit
  );

  $("pilihKonsumen")?.addEventListener(
    "change",
    pilihDataKonsumen
  );

  /* PENCARIAN */

  $("cariKwitansi")?.addEventListener(
    "input",
    tampilkanRiwayat
  );

  $("cariKonsumen")?.addEventListener(
    "input",
    tampilkanKonsumen
  );

  /* PENGATURAN PERUSAHAAN */

  $("companyForm")?.addEventListener(
    "submit",
    simpanFormPengaturan
  );

  $("logoInput")?.addEventListener(
    "change",
    bacaLogo
  );

  $("hapusLogo")?.addEventListener(
    "click",
    hapusLogoPerusahaan
  );

  $("logoUkuran")?.addEventListener("input", event => {
    $("logoUkuranValue").textContent =
      `${event.target.value} px`;

    pengaturan.logoUkuran = Number(event.target.value);
    simpanPengaturan();
  });

  /* TANDA TANGAN */

  siapkanCanvasTandaTangan();

  /* PREVIEW DAN CETAK */

  $("btnCetak")?.addEventListener(
    "click",
    bukaPreviewKwitansiTerakhir
  );

  $("btnTutupPreview")?.addEventListener(
    "click",
    tutupPreview
  );

  $("btnCetakPreview")?.addEventListener(
    "click",
    cetakKwitansi
  );

  $("printFormat")?.addEventListener(
    "change",
    gantiFormatCetak
  );

  $("btnZoomIn")?.addEventListener("click", () => {
    zoomPreview = Math.min(2, zoomPreview + 0.1);
    perbaruiZoomPreview();
  });

  $("btnZoomOut")?.addEventListener("click", () => {
    zoomPreview = Math.max(0.25, zoomPreview - 0.1);
    perbaruiZoomPreview();
  });

  $("btnFitPreview")?.addEventListener(
    "click",
    sesuaikanPreview
  );

  window.addEventListener("resize", () => {
    if ($("previewModal") && !$("previewModal").hidden) {
      sesuaikanPreview();
    }
  });

  /* MUAT DATA PENGATURAN */

  isiFormPengaturan();
  muatCanvasTandaTangan();

  /* SIAPKAN FORM BARU */

  $("nomor").value = buatNomorKwitansi();
  $("tanggal").value = tanggalHariIni();
  $("penerima").value = pengaturan.penerima || "";

  /* FORMAT CETAK TERSIMPAN */

  if (!FORMAT_CETAK[formatCetakAktif]) {
    formatCetakAktif = "a4";
  }

  if ($("printFormat")) {
    $("printFormat").value = formatCetakAktif;
  }

  /* PERBARUI TAMPILAN */

  perbaruiDashboard();
  perbaruiPilihanKonsumen();
  tampilkanRiwayat();
  tampilkanKonsumen();

  console.log("KWITANSIKU berhasil dijalankan.");
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    inisialisasiAplikasi,
    { once: true }
  );
} else {
  inisialisasiAplikasi();
}
