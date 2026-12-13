
"use strict";

/* =====================================================
   PENYIMPANAN DATA
   KUNCI LAMA DIPERTAHANKAN AGAR DATA TIDAK HILANG
===================================================== */

const KEY_KWITANSI = "kwitansiku_data_v2";
const KEY_PERUSAHAAN = "kwitansiku_perusahaan_v2";

const $ = id => document.getElementById(id);

function bacaData(key, cadangan) {
  try {
    const hasil = JSON.parse(localStorage.getItem(key));
    return hasil ?? cadangan;
  } catch (error) {
    console.error("Data tidak dapat dibaca:", error);
    return cadangan;
  }
}

let daftarKwitansi = bacaData(KEY_KWITANSI, []);
let pengaturan = bacaData(KEY_PERUSAHAAN, {});
let logoPerusahaan = pengaturan.logo || "";
let kwitansiAktifId = null;

function simpanData() {
  try {
    localStorage.setItem(KEY_KWITANSI, JSON.stringify(daftarKwitansi));
    return true;
  } catch (error) {
    alert("Penyimpanan gagal. Ruang penyimpanan browser mungkin penuh.");
    console.error(error);
    return false;
  }
}

function simpanPengaturan() {
  try {
    localStorage.setItem(KEY_PERUSAHAAN, JSON.stringify(pengaturan));
    return true;
  } catch (error) {
    alert("Pengaturan gagal disimpan. Coba gunakan logo dengan ukuran file lebih kecil.");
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

  const tanggalValid = new Date(tanggal + "T00:00:00");
  if (Number.isNaN(tanggalValid.getTime())) return "-";

  return tanggalValid.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  });
}

function terbilang(nilai) {
  const n = Math.floor(Number(nilai));

  const kata = [
    "", "satu", "dua", "tiga", "empat", "lima",
    "enam", "tujuh", "delapan", "sembilan", "sepuluh", "sebelas"
  ];

  function baca(x) {
    if (x < 12) return kata[x];
    if (x < 20) return baca(x - 10) + " belas";
    if (x < 100) return baca(Math.floor(x / 10)) + " puluh " + baca(x % 10);
    if (x < 200) return "seratus " + baca(x - 100);
    if (x < 1000) return baca(Math.floor(x / 100)) + " ratus " + baca(x % 100);
    if (x < 2000) return "seribu " + baca(x - 1000);
    if (x < 1000000) return baca(Math.floor(x / 1000)) + " ribu " + baca(x % 1000);
    if (x < 1000000000) return baca(Math.floor(x / 1000000)) + " juta " + baca(x % 1000000);
    if (x < 1000000000000) return baca(Math.floor(x / 1000000000)) + " miliar " + baca(x % 1000000000);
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

  document.querySelectorAll('.nav[data-page="' + nama + '"]').forEach(el => {
    el.classList.add("active");
  });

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
   DATA KONSUMEN OTOMATIS DARI KWITANSI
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

  if (sebelumnya !== "baru" && Number(sebelumnya) < konsumen.length) {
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
   SIMPAN / PERBARUI KWITANSI
===================================================== */

function simpanKwitansi(diam = false) {
  const nama = $("nama").value.trim();
  const nominal = Number($("nominal").value);

  if (!pengaturan.nama) {
    alert("Silakan isi identitas perusahaan terlebih dahulu di menu Pengaturan.");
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
   TABEL DATA KONSUMEN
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
          <button class="small-btn" onclick="cetakKwitansi('${aman(k.id)}')">Cetak / PDF</button>
          <button class="small-btn danger" onclick="hapusKwitansi('${aman(k.id)}')">Hapus</button>
        </td>
      </tr>
    `).join("")
    : '<tr><td colspan="5">Belum ada kwitansi.</td></tr>';
}

$("cariKwitansi").addEventListener("input", tampilkanRiwayat);

/* =====================================================
   CETAK / SIMPAN SEBAGAI PDF
===================================================== */

function cetakKwitansi(id) {
  const k = daftarKwitansi.find(item => String(item.id) === String(id));

  if (!k) {
    alert("Data kwitansi tidak ditemukan.");
    return;
  }

  // Gunakan pengaturan terbaru agar perubahan tampilan
  // berlaku juga pada kwitansi yang sudah tersimpan.
  const p = pengaturan;

  const logo = p.logo || k.perusahaan?.logo || "";
  const tandaTangan = p.signature || k.perusahaan?.signature || "";
  const tempat = p.tempat || k.tempat || "Bandung";
  const penerima = p.penerima || p.nama || k.penerima || "";

  const logoUkuran = angkaDalamRentang(
    p.logoUkuran, 60, 180, 100
  );

  const warnaJudul = warnaValid(
    p.warnaJudul, "#102544"
  );

  const warnaIsi = warnaValid(
    p.warnaIsi, "#334155"
  );

  const warnaNominal = warnaValid(
    p.warnaNominal, "#102544"
  );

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

  $("printArea").innerHTML = `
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

  window.print();
}

/* CETAK DARI FORM: SIMPAN DAHULU, BARU CETAK */

$("btnCetak").addEventListener("click", () => {
  const form = $("receiptForm");

  if (!form.reportValidity()) return;

  const data = simpanKwitansi(true);
  if (!data) return;

  cetakKwitansi(data.id);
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
  const k = daftarKwitansi.find(item => String(item.id) === String(id));

  if (!k) {
    alert("Kwitansi tidak ditemukan. Silakan perbarui daftar pilihan.");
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
    ". Perubahan akan memperbarui data ini, bukan membuat duplikat.";

  $("pilihEditWrap").hidden = true;
  bukaHalaman("buat");
}

$("btnEdit").addEventListener("click", () => {
  if (!daftarKwitansi.length) {
    alert("Belum ada kwitansi yang tersimpan untuk diedit.");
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
  const data = daftarKwitansi.find(k => String(k.id) === String(id));
  if (!data) return;

  if (!confirm("Yakin ingin menghapus kwitansi " + data.nomor + "?")) {
    return;
  }

  const sebelumnya = [...daftarKwitansi];

  daftarKwitansi = daftarKwitansi.filter(
    k => String(k.id) !== String(id)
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

  // Watermark
  $("watermarkAktif").checked =
    pengaturan.watermarkAktif !== false;

  $("watermarkTeks").value =
    pengaturan.watermarkTeks || "LUNAS";

  $("watermarkUkuran").value =
    angkaDalamRentang(pengaturan.watermarkUkuran, 20, 150, 64);

  $("watermarkWarna").value =
    warnaValid(pengaturan.watermarkWarna, "#16803c");

  // Ukuran logo
  $("logoUkuran").value =
    angkaDalamRentang(pengaturan.logoUkuran, 60, 180, 100);

  perbaruiLabelUkuranLogo();

  // Warna kwitansi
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
   PENGATURAN UKURAN LOGO
===================================================== */

function perbaruiLabelUkuranLogo() {
  const ukuran = angkaDalamRentang(
    $("logoUkuran").value, 60, 180, 100
  );

  $("logoUkuranValue").textContent = ukuran + " px";
}

$("logoUkuran").addEventListener("input", perbaruiLabelUkuranLogo);

/* =====================================================
   LOGO PERUSAHAAN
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
    alert("Ukuran logo maksimal 2 MB agar penyimpanan tetap ringan.");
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
   SIMPAN PENGATURAN PERUSAHAAN
===================================================== */

$("companyForm").addEventListener("submit", event => {
  event.preventDefault();

  const ukuranWatermark = angkaDalamRentang(
    $("watermarkUkuran").value, 20, 150, 64
  );

  const ukuranLogo = angkaDalamRentang(
    $("logoUkuran").value, 60, 180, 100
  );

  const warnaWatermark = warnaValid(
    $("watermarkWarna").value, "#16803c"
  );

  const warnaJudul = warnaValid(
    $("warnaJudul").value, "#102544"
  );

  const warnaIsi = warnaValid(
    $("warnaIsi").value, "#334155"
  );

  const warnaNominal = warnaValid(
    $("warnaNominal").value, "#102544"
  );

  const dataBaru = {
    ...pengaturan,

    nama: $("perusahaan").value.trim(),
    alamat: $("alamatPerusahaan").value.trim(),
    telepon: $("teleponPerusahaan").value.trim(),
    tempat: $("tempatPerusahaan").value.trim() || "Bandung",
    penerima: $("namaPenerima").value.trim(),

    logo: logoPerusahaan,
    logoUkuran: ukuranLogo,

    warnaJudul,
    warnaIsi,
    warnaNominal,

    watermarkAktif: $("watermarkAktif").checked,
    watermarkTeks: $("watermarkTeks").value.trim() || "LUNAS",
    watermarkUkuran,
    watermarkWarna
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

  $("watermarkUkuran").value = ukuranWatermark;
  $("watermarkWarna").value = warnaWatermark;
  $("logoUkuran").value = ukuranLogo;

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
    alert("Tanda tangan gagal disimpan. Coba bersihkan area lalu gambar ulang.");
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
