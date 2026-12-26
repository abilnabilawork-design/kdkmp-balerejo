
const SUPABASE_URL = "https://weohfwnhtunabcjhrtpg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_hHDL5Pge5kc7MYHgfTokRA_vuS-goDt";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const BATAS_STOK_MENIPIS = 5;

// ELEMEN DASHBOARD
const elemen = {
  nama: document.getElementById("namaOwner"),
  omzet: document.getElementById("omzetHariIni"),
  transaksi: document.getElementById("transaksiHariIni"),
  produk: document.getElementById("totalProduk"),
  stok: document.getElementById("stokMenipis"),
  aktivitas: document.getElementById("daftarAktivitas")
};

// FORMAT RUPIAH
function formatRupiah(angka) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(angka || 0);
}

// FORMAT TANGGAL
function tanggalHariIni() {
  const sekarang = new Date();
  const tahun = sekarang.getFullYear();
  const bulan = String(sekarang.getMonth() + 1).padStart(2, "0");
  const tanggal = String(sekarang.getDate()).padStart(2, "0");

  return `${tahun}-${bulan}-${tanggal}`;
}

// CEK AKSES OWNER
async function periksaAksesOwner() {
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

  if (elemen.nama) {
    elemen.nama.textContent = akun.nama_lengkap;
  }

  return true;
}

// MEMUAT RINGKASAN DASHBOARD
async function muatDashboard() {
  try {
    const hariIni = tanggalHariIni();

    const [hasilProduk, hasilTransaksi] = await Promise.all([
      supabaseClient
        .from("produk")
        .select("id, nama_produk, harga_jual, stok, status"),

      supabaseClient
        .from("riwayat_pembelian")
        .select("id, tanggal, nama_warga, jenis_produk, jumlah, satuan, status_transaksi")
        .eq("tanggal", hariIni)
        .eq("status_transaksi", "Berhasil")
        .order("tanggal", { ascending: false })
    ]);

    if (hasilProduk.error) throw hasilProduk.error;
    if (hasilTransaksi.error) throw hasilTransaksi.error;

    const produk = hasilProduk.data || [];
    const transaksi = hasilTransaksi.data || [];

    // TOTAL PRODUK AKTIF
    const produkAktif = produk.filter(
      item => item.status === "Aktif"
    );

    // STOK MENIPIS: 5 ATAU KURANG
    const stokMenipis = produkAktif.filter(
      item => Number(item.stok) <= BATAS_STOK_MENIPIS
    );

    // TOTAL OMZET PERKIRAAN BERDASARKAN HARGA PRODUK SAAT INI
    const omzet = transaksi.reduce((total, item) => {
      const produkDitemukan = produk.find(
        p => p.nama_produk === item.jenis_produk
      );

      const harga = Number(produkDitemukan?.harga_jual || 0);
      return total + (Number(item.jumlah) * harga);
    }, 0);

    if (elemen.omzet) {
      elemen.omzet.textContent = formatRupiah(omzet);
    }

    if (elemen.transaksi) {
      elemen.transaksi.textContent = transaksi.length;
    }

    if (elemen.produk) {
      elemen.produk.textContent = produkAktif.length;
    }

    if (elemen.stok) {
      elemen.stok.textContent = stokMenipis.length;
    }

    tampilkanAktivitas(transaksi);

  } catch (error) {
    console.error("Gagal memuat dashboard:", error);

    if (elemen.aktivitas) {
      elemen.aktivitas.textContent =
        "Gagal memuat data. Periksa koneksi database dan izin akses.";
    }
  }
}

// AKTIVITAS TRANSAKSI
function tampilkanAktivitas(data) {
  if (!elemen.aktivitas) return;

  elemen.aktivitas.replaceChildren();

  if (!data.length) {
    elemen.aktivitas.textContent =
      "Belum ada transaksi hari ini.";
    return;
  }

  data.slice(0, 10).forEach(item => {
    const baris = document.createElement("div");
    baris.className = "aktivitas-item";

    const informasi = document.createElement("div");
    informasi.className = "aktivitas-info";

    const nama = document.createElement("strong");
    nama.textContent = item.nama_warga;

    const detail = document.createElement("p");
    detail.textContent =
      `${item.jenis_produk} • ${item.jumlah} ${item.satuan}`;

    const status = document.createElement("span");
    status.className = "aktivitas-status";
    status.textContent = item.status_transaksi;

    informasi.append(nama, detail);
    baris.append(informasi, status);
    elemen.aktivitas.appendChild(baris);
  });
}

// LOGOUT
const tombolLogout = document.getElementById("tombolLogout");

if (tombolLogout) {
  tombolLogout.addEventListener("click", async () => {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
      alert("Gagal keluar. Silakan coba lagi.");
      return;
    }

    window.location.href = "login.html";
  });
}

// JALANKAN DASHBOARD
async function mulaiDashboard() {
  const bolehMasuk = await periksaAksesOwner();

  if (!bolehMasuk) return;

  await muatDashboard();
}

mulaiDashboard();
