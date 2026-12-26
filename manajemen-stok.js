
const SUPABASE_URL = "https://weohfwnhtunabcjhrtpg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_hHDL5Pge5kc7MYHgfTokRA_vuS-goDt";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const form = document.getElementById("formStok");
const pilihProduk = document.getElementById("produkStok");
const jenisPerubahan = document.getElementById("jenisPerubahan");
const jumlahStok = document.getElementById("jumlahStok");
const keteranganStok = document.getElementById("keteranganStok");
const pesanStok = document.getElementById("pesanStok");
const tombolSimpan = document.getElementById("tombolSimpanStok");

let daftarProduk = [];

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function formatTanggal(value) {
  return new Date(value).toLocaleString("id-ID", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

// CEK OWNER DAN ADMIN
// CEK OWNER DAN ADMIN
async function periksaOwner() {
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
    .select("role,status")
    .eq("auth_user_id", session.user.id)
    .single();

  if (
    error ||
    !akun ||
    !["Owner", "Admin"].includes(akun.role) ||
    akun.status !== "Aktif"
  ) {
    alert("Akses hanya untuk Owner atau Admin aktif.");
    await supabaseClient.auth.signOut();
    window.location.href = "login.html";
    return false;
  }

  return true;
}

// LOGOUT
document.getElementById("tombolLogout").addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert("Gagal keluar.");
    return;
  }

  window.location.href = "login.html";
});

// MEMUAT PRODUK
async function muatProduk() {
  const { data, error } = await supabaseClient
    .from("produk")
    .select("id,nama_produk,kategori,stok,satuan,status")
    .order("nama_produk");

  if (error) throw error;

  daftarProduk = data || [];

  pilihProduk.innerHTML = '<option value="">Pilih produk</option>';

  daftarProduk.forEach(produk => {
    const option = document.createElement("option");
    option.value = produk.id;
    option.textContent = `${produk.nama_produk} (Stok: ${produk.stok} ${produk.satuan})`;
    pilihProduk.appendChild(option);
  });

  tampilkanDaftarStok();
  tampilkanRingkasanStok();
}

// RINGKASAN STOK
function tampilkanRingkasanStok() {
  const aktif = daftarProduk.filter(p => p.status === "Aktif");

  document.getElementById("jumlahProduk").textContent = aktif.length;

  document.getElementById("jumlahStokMenipis").textContent =
    aktif.filter(p => Number(p.stok) > 0 && Number(p.stok) <= 5).length;

  document.getElementById("jumlahStokHabis").textContent =
    aktif.filter(p => Number(p.stok) <= 0).length;
}

// TABEL PERSEDIAAN
function tampilkanDaftarStok() {
  const tbody = document.getElementById("daftarStok");
  tbody.innerHTML = "";

  if (!daftarProduk.length) {
    tbody.innerHTML = '<tr><td colspan="5">Belum ada produk.</td></tr>';
    return;
  }

  daftarProduk.forEach(produk => {
    const stok = Number(produk.stok);
    let status = "Tersedia";
    let kelas = "tersedia";

    if (stok <= 0) {
      status = "Habis";
      kelas = "habis";
    } else if (stok <= 5) {
      status = "Menipis";
      kelas = "menipis";
    }

    const tr = document.createElement("tr");

    tr.innerHTML = `
      <td>${escapeHTML(produk.nama_produk)}</td>
      <td>${escapeHTML(produk.kategori)}</td>
      <td>${stok}</td>
      <td>${escapeHTML(produk.satuan)}</td>
      <td><span class="stok-badge ${kelas}">${status}</span></td>
    `;

    tbody.appendChild(tr);
  });
}

// LABEL FORM
jenisPerubahan.addEventListener("change", () => {
  const jenis = jenisPerubahan.value;
  const label = document.getElementById("labelJumlah");
  const catatan = document.getElementById("catatanStok");

  if (jenis === "Masuk") {
    label.textContent = "Jumlah Stok Masuk";
    jumlahStok.min = 1;
    catatan.textContent = "Jumlah akan ditambahkan ke stok saat ini.";
  } else if (jenis === "Keluar") {
    label.textContent = "Jumlah Stok Keluar";
    jumlahStok.min = 1;
    catatan.textContent = "Jumlah akan dikurangi dari stok saat ini.";
  } else {
    label.textContent = "Jumlah Stok Akhir";
    jumlahStok.min = 0;
    catatan.textContent = "Masukkan jumlah stok fisik yang sebenarnya. Stok akan disesuaikan ke angka tersebut.";
  }
});

// SIMPAN PERUBAHAN
form.addEventListener("submit", async event => {
  event.preventDefault();

  const produkId = Number(pilihProduk.value);
  const jenis = jenisPerubahan.value;
  const jumlah = Number(jumlahStok.value);
  const keterangan = keteranganStok.value.trim();

  if (!produkId || !Number.isInteger(jumlah) || jumlah < 0) {
    pesanStok.textContent = "Periksa kembali produk dan jumlah stok.";
    return;
  }

  if (jenis !== "Penyesuaian" && jumlah <= 0) {
    pesanStok.textContent = "Jumlah harus lebih dari nol.";
    return;
  }

  const produk = daftarProduk.find(p => Number(p.id) === produkId);

  if (!produk) {
    pesanStok.textContent = "Produk tidak ditemukan.";
    return;
  }

  const konfirmasi = confirm(
    `Simpan ${jenis.toLowerCase()} untuk ${produk.nama_produk} sebanyak ${jumlah} ${produk.satuan}?`
  );

  if (!konfirmasi) return;

  tombolSimpan.disabled = true;
  tombolSimpan.textContent = "Menyimpan...";
  pesanStok.textContent = "";

  try {
    const { error } = await supabaseClient.rpc(
      "catat_perubahan_stok",
      {
        p_produk_id: produkId,
        p_jenis: jenis,
        p_jumlah: jumlah,
        p_keterangan: keterangan || null
      }
    );

    if (error) throw error;

    pesanStok.textContent = "Perubahan stok berhasil disimpan.";

    form.reset();
    jenisPerubahan.dispatchEvent(new Event("change"));

    await muatProduk();
    await muatRiwayat();

  } catch (error) {
    pesanStok.textContent = "Gagal menyimpan: " + error.message;
  } finally {
    tombolSimpan.disabled = false;
    tombolSimpan.textContent = "Simpan Perubahan Stok";
  }
});

// RIWAYAT STOK
async function muatRiwayat() {
  const tbody = document.getElementById("riwayatStok");

  const { data, error } = await supabaseClient
    .from("riwayat_stok")
    .select(`
      id,
      jenis_perubahan,
      jumlah,
      stok_sebelum,
      stok_sesudah,
      keterangan,
      created_at,
      produk (nama_produk, satuan)
    `)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) throw error;

  tbody.innerHTML = "";

  if (!data || data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7">Belum ada riwayat perubahan stok.</td></tr>';
    return;
  }

  data.forEach(item => {
    const tr = document.createElement("tr");

    const produk = item.produk?.nama_produk || "Produk tidak ditemukan";
    const satuan = item.produk?.satuan || "";

    tr.innerHTML = `
      <td>${escapeHTML(formatTanggal(item.created_at))}</td>
      <td>${escapeHTML(produk)}</td>
      <td>${escapeHTML(item.jenis_perubahan)}</td>
      <td>${item.jumlah} ${escapeHTML(satuan)}</td>
      <td>${item.stok_sebelum}</td>
      <td>${item.stok_sesudah}</td>
      <td>${escapeHTML(item.keterangan || "-")}</td>
    `;

    tbody.appendChild(tr);
  });
}

// JALANKAN HALAMAN
async function mulaiHalamanStok() {
  const bolehMasuk = await periksaOwner();
  if (!bolehMasuk) return;

  try {
    await muatProduk();
    await muatRiwayat();
  } catch (error) {
    pesanStok.textContent = "Gagal memuat data: " + error.message;
  }
}

mulaiHalamanStok();
