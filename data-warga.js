
const SUPABASE_URL = "https://weohfwnhtunabcjhrtpg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_hHDL5Pge5kc7MYHgfTokRA_vuS-goDt";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const $ = id => document.getElementById(id);

let halamanSekarang = 1;
const BATAS_DATA = 50;
let totalData = 0;
let waktuCari;
let dataWargaSaatIni = [];

// CEK AKSES OWNER
async function cekOwner() {
  const {
    data: { session },
    error: sessionError
  } = await supabaseClient.auth.getSession();

  if (sessionError || !session) {
    window.location.href = "login.html";
    return false;
  }

  const { data: akun, error } = await supabaseClient
    .from("akun_pengelola")
    .select("nama_lengkap, role, status")
    .eq("auth_user_id", session.user.id)
    .single();

  if (
    error ||
    !akun ||
    akun.role !== "Owner" ||
    akun.status !== "Aktif"
  ) {
    alert("Akses hanya untuk Owner yang aktif.");
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
    return false;
  }

  return true;
}

// FORMAT TANGGAL
function formatTanggal(tanggal) {
  if (!tanggal) return "-";

  const [tahun, bulan, hari] = tanggal.split("-");
  return `${hari}-${bulan}-${tahun}`;
}

// MEMBUAT SEL TABEL
function buatSel(baris, isi) {
  const td = document.createElement("td");
  td.textContent = isi ?? "-";
  baris.appendChild(td);
}

// MEMBUAT TOMBOL AKSI
function buatTombolAksi(teks, aksi, id, kelas) {
  const tombol = document.createElement("button");

  tombol.type = "button";
  tombol.textContent = teks;
  tombol.dataset.aksi = aksi;
  tombol.dataset.id = id;
  tombol.className = kelas;

  return tombol;
}

// MEMUAT DATA WARGA
async function muatDataWarga() {
  const pencarian = $("cariWarga").value.trim();
  const status = $("filterStatus").value;

  $("pesanWarga").textContent = "Memuat data warga...";
  $("isiDataWarga").replaceChildren();

  const { data, error } = await supabaseClient.rpc(
    "daftar_data_warga_owner",
    {
      p_cari: pencarian,
      p_status: status,
      p_limit: BATAS_DATA,
      p_offset: (halamanSekarang - 1) * BATAS_DATA
    }
  );

  if (error) {
    console.error(error);

    $("pesanWarga").textContent =
      "Gagal mengambil data warga. Silakan coba lagi.";

    $("jumlahWarga").textContent = "Data tidak tersedia";
    $("tombolSebelumnya").disabled = true;
    $("tombolBerikutnya").disabled = true;
    return;
  }

  dataWargaSaatIni = data || [];
  totalData = Number(dataWargaSaatIni[0]?.total_data || 0);

  $("jumlahWarga").textContent =
    `Total ${totalData.toLocaleString("id-ID")} warga`;

  $("pesanWarga").textContent = "";

  if (dataWargaSaatIni.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");

    td.colSpan = 7;
    td.textContent = "Data warga tidak ditemukan.";

    tr.appendChild(td);
    $("isiDataWarga").appendChild(tr);
  } else {
    dataWargaSaatIni.forEach((item, index) => {
      const tr = document.createElement("tr");

      buatSel(
        tr,
        (halamanSekarang - 1) * BATAS_DATA + index + 1
      );

      buatSel(tr, item.nik);
      buatSel(tr, item.nama_lengkap);
      buatSel(tr, item.status || "-");
      buatSel(tr, formatTanggal(item.tanggal_daftar));
      buatSel(tr, item.keterangan || "-");

      const tdAksi = document.createElement("td");
      const wadahAksi = document.createElement("div");

      wadahAksi.className = "aksi-warga";

      wadahAksi.appendChild(
        buatTombolAksi(
          "Edit",
          "edit",
          item.id,
          "btn-edit-warga"
        )
      );

      if (item.status === "Aktif") {
        wadahAksi.appendChild(
          buatTombolAksi(
            "Nonaktifkan",
            "nonaktif",
            item.id,
            "btn-status-warga"
          )
        );
      } else {
        wadahAksi.appendChild(
          buatTombolAksi(
            "Aktifkan",
            "aktifkan",
            item.id,
            "btn-status-warga"
          )
        );
      }

      tdAksi.appendChild(wadahAksi);
      tr.appendChild(tdAksi);

      $("isiDataWarga").appendChild(tr);
    });
  }

  const jumlahHalaman = Math.max(
    1,
    Math.ceil(totalData / BATAS_DATA)
  );

  $("infoHalaman").textContent =
    `Halaman ${halamanSekarang} dari ${jumlahHalaman}`;

  $("tombolSebelumnya").disabled = halamanSekarang <= 1;
  $("tombolBerikutnya").disabled =
    halamanSekarang >= jumlahHalaman;
}

// BUKA FORM TAMBAH
function bukaFormTambah() {
  $("formWarga").reset();
  $("wargaId").value = "";
  $("judulFormWarga").textContent = "Tambah Warga";
  $("tombolSimpanWarga").textContent = "Simpan Data";
  $("pesanFormWarga").textContent = "";

  $("formWargaModal").hidden = false;
  $("wargaNik").focus();
}

// BUKA FORM EDIT
function bukaFormEdit(warga) {
  $("formWarga").reset();

  $("wargaId").value = warga.id;
  $("wargaNik").value = warga.nik;
  $("wargaNama").value = warga.nama_lengkap;
  $("wargaStatus").value = warga.status || "Aktif";
  $("wargaTanggal").value = warga.tanggal_daftar || "";
  $("wargaKeterangan").value = warga.keterangan || "";

  $("judulFormWarga").textContent = "Edit Data Warga";
  $("tombolSimpanWarga").textContent = "Simpan Perubahan";
  $("pesanFormWarga").textContent = "";

  $("formWargaModal").hidden = false;
  $("wargaNik").focus();
}

// TUTUP FORM
function tutupForm() {
  $("formWargaModal").hidden = true;
  $("formWarga").reset();
  $("wargaId").value = "";
  $("pesanFormWarga").textContent = "";
}

// SIMPAN TAMBAH / EDIT
$("formWarga").addEventListener("submit", async event => {
  event.preventDefault();

  const id = $("wargaId").value;
  const nik = $("wargaNik").value.trim();
  const nama = $("wargaNama").value.trim();
  const status = $("wargaStatus").value;
  const tanggal = $("wargaTanggal").value || null;
  const keterangan = $("wargaKeterangan").value.trim() || null;

  if (!/^[0-9]{16}$/.test(nik)) {
    $("pesanFormWarga").textContent =
      "NIK harus terdiri dari tepat 16 angka.";
    $("wargaNik").focus();
    return;
  }

  if (nama.length < 2) {
    $("pesanFormWarga").textContent =
      "Nama lengkap minimal 2 karakter.";
    $("wargaNama").focus();
    return;
  }

  const tombol = $("tombolSimpanWarga");
  tombol.disabled = true;
  tombol.textContent = "Menyimpan...";

  let hasil;

  if (id) {
    hasil = await supabaseClient.rpc(
      "ubah_data_warga_owner",
      {
        p_id: Number(id),
        p_nik: nik,
        p_nama_lengkap: nama,
        p_status: status,
        p_tanggal_daftar: tanggal,
        p_keterangan: keterangan
      }
    );
  } else {
    hasil = await supabaseClient.rpc(
      "tambah_data_warga_owner",
      {
        p_nik: nik,
        p_nama_lengkap: nama,
        p_status: status,
        p_tanggal_daftar: tanggal,
        p_keterangan: keterangan
      }
    );
  }

  tombol.disabled = false;
  tombol.textContent = id ? "Simpan Perubahan" : "Simpan Data";

  if (hasil.error) {
    console.error(hasil.error);

    if (hasil.error.code === "23505") {
      $("pesanFormWarga").textContent =
        "NIK tersebut sudah terdaftar.";
    } else {
      $("pesanFormWarga").textContent =
        hasil.error.message || "Gagal menyimpan data warga.";
    }

    return;
  }

  alert(id ? "Data warga berhasil diperbarui." : "Warga berhasil ditambahkan.");

  tutupForm();
  halamanSekarang = 1;
  await muatDataWarga();
});

// AKSI EDIT / NONAKTIFKAN / AKTIFKAN
$("isiDataWarga").addEventListener("click", async event => {
  const tombol = event.target.closest("button[data-aksi]");

  if (!tombol) return;

  const id = Number(tombol.dataset.id);
  const aksi = tombol.dataset.aksi;

  const warga = dataWargaSaatIni.find(
    item => Number(item.id) === id
  );

  if (!warga) return;

  if (aksi === "edit") {
    bukaFormEdit(warga);
    return;
  }

  if (aksi === "nonaktif") {
    const yakin = confirm(
      `Nonaktifkan warga "${warga.nama_lengkap}"?`
    );

    if (!yakin) return;

    tombol.disabled = true;

    const { error } = await supabaseClient.rpc(
      "nonaktifkan_data_warga_owner",
      { p_id: id }
    );

    if (error) {
      console.error(error);
      alert("Gagal menonaktifkan warga: " + error.message);
      tombol.disabled = false;
      return;
    }

    alert("Warga berhasil dinonaktifkan.");
    await muatDataWarga();
    return;
  }

  if (aksi === "aktifkan") {
    const yakin = confirm(
      `Aktifkan kembali warga "${warga.nama_lengkap}"?`
    );

    if (!yakin) return;

    tombol.disabled = true;

    const { error } = await supabaseClient.rpc(
      "ubah_data_warga_owner",
      {
        p_id: id,
        p_nik: warga.nik,
        p_nama_lengkap: warga.nama_lengkap,
        p_status: "Aktif",
        p_tanggal_daftar: warga.tanggal_daftar,
        p_keterangan: warga.keterangan
      }
    );

    if (error) {
      console.error(error);
      alert("Gagal mengaktifkan warga: " + error.message);
      tombol.disabled = false;
      return;
    }

    alert("Warga berhasil diaktifkan kembali.");
    await muatDataWarga();
  }
});

// TOMBOL TAMBAH
$("tombolTambahWarga").addEventListener("click", bukaFormTambah);

// TOMBOL TUTUP DAN BATAL
$("tutupFormWarga").addEventListener("click", tutupForm);
$("batalFormWarga").addEventListener("click", tutupForm);

// PENCARIAN
$("tombolCariWarga").addEventListener("click", () => {
  halamanSekarang = 1;
  muatDataWarga();
});

$("cariWarga").addEventListener("input", () => {
  clearTimeout(waktuCari);

  waktuCari = setTimeout(() => {
    halamanSekarang = 1;
    muatDataWarga();
  }, 400);
});

// FILTER STATUS
$("filterStatus").addEventListener("change", () => {
  halamanSekarang = 1;
  muatDataWarga();
});

// PAGINATION
$("tombolSebelumnya").addEventListener("click", () => {
  if (halamanSekarang > 1) {
    halamanSekarang--;
    muatDataWarga();
  }
});

$("tombolBerikutnya").addEventListener("click", () => {
  if (halamanSekarang * BATAS_DATA < totalData) {
    halamanSekarang++;
    muatDataWarga();
  }
});

// LOGOUT
$("tombolLogout").addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert("Gagal keluar. Silakan coba lagi.");
    return;
  }

  window.location.href = "login.html";
});

// MULAI SETELAH HTML SELESAI DIMUAT
document.addEventListener("DOMContentLoaded", async () => {
  const bolehMasuk = await cekOwner();

  if (!bolehMasuk) return;

  // Pasang ulang tombol tambah
  $("tombolTambahWarga").addEventListener("click", () => {
    $("formWarga").reset();
    $("wargaId").value = "";
    $("judulFormWarga").textContent = "Tambah Warga";
    $("tombolSimpanWarga").textContent = "Simpan Data";
    $("pesanFormWarga").textContent = "";
    $("formWargaModal").hidden = false;
  });

  await muatDataWarga();
});