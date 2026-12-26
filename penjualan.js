
const SUPABASE_URL = "https://weohfwnhtunabcjhrtpg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_hHDL5Pge5kc7MYHgfTokRA_vuS-goDt";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

let daftarProduk = [];
let keranjang = [];

const el = id => document.getElementById(id);

function rupiah(angka) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(angka || 0);
}

function aman(teks) {
  return String(teks ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[c]);
}

// CEK AKSES OWNER
// CEK AKSES OWNER DAN ADMIN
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
el("tombolLogout").addEventListener("click", async () => {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    alert("Gagal keluar.");
    return;
  }

  window.location.href = "login.html";
});

// PRODUK SESUAI JENIS PENJUALAN
async function muatProduk() {
  const { data, error } = await supabaseClient
    .from("produk")
    .select("id,nama_produk,harga_jual,stok,satuan,status")
    .eq("status", "Aktif")
    .order("nama_produk");

  if (error) throw error;

  daftarProduk = data || [];
  filterProduk();
}


function filterProduk() {
  const jenis = el("jenisPenjualan").value;
  const select = el("pilihProduk");

  const produkTersedia = daftarProduk.filter(p => {
    const nama = p.nama_produk.trim().toLowerCase();

    const subsidi =
      nama === "lpg 3 kg" ||
      nama.startsWith("minyakita");

    return jenis === "Subsidi" ? subsidi : !subsidi;
  });

  select.innerHTML = '<option value="">Pilih produk</option>';

  produkTersedia.forEach(p => {
    const option = document.createElement("option");
    option.value = p.id;
    option.textContent =
      `${p.nama_produk} — ${rupiah(p.harga_jual)} — Stok ${p.stok} ${p.satuan}`;
    option.disabled = Number(p.stok) <= 0;
    select.appendChild(option);
  });

  if (!produkTersedia.length) {
    select.innerHTML =
      '<option value="">Belum ada produk untuk jenis ini</option>';
  }
}

// GANTI JENIS PENJUALAN
el("jenisPenjualan").addEventListener("change", () => {
  const subsidi = el("jenisPenjualan").value === "Subsidi";

  el("kolomNamaPembeli").hidden = !subsidi;
  el("namaPembeli").required = subsidi;

  keranjang = [];
  tampilkanKeranjang();
  filterProduk();
});

// TAMBAH PRODUK
el("tombolTambah").addEventListener("click", () => {
  const id = Number(el("pilihProduk").value);
  const jumlah = Number(el("jumlahProduk").value);

  const produk = daftarProduk.find(p => Number(p.id) === id);

  if (!produk) {
    el("pesanPenjualan").textContent = "Pilih produk terlebih dahulu.";
    return;
  }

  if (!Number.isInteger(jumlah) || jumlah <= 0) {
    el("pesanPenjualan").textContent = "Jumlah produk tidak valid.";
    return;
  }

  const sudahAda = keranjang.find(p => Number(p.id) === id);
  const jumlahBaru = jumlah + (sudahAda ? sudahAda.jumlah : 0);

  if (jumlahBaru > Number(produk.stok)) {
    el("pesanPenjualan").textContent = "Jumlah melebihi stok tersedia.";
    return;
  }

  if (sudahAda) {
    sudahAda.jumlah = jumlahBaru;
  } else {
    keranjang.push({
      id: produk.id,
      nama: produk.nama_produk,
      harga: Number(produk.harga_jual),
      stok: Number(produk.stok),
      satuan: produk.satuan,
      jumlah
    });
  }

  el("pesanPenjualan").textContent = "";
  el("jumlahProduk").value = 1;
  tampilkanKeranjang();
});

// TAMPILKAN KERANJANG
function tampilkanKeranjang() {
  const tbody = el("isiKeranjang");
  tbody.innerHTML = "";

  if (!keranjang.length) {
    tbody.innerHTML = '<tr><td colspan="5">Keranjang masih kosong.</td></tr>';
  }

  keranjang.forEach((item, index) => {
    const tr = document.createElement("tr");

    tr.innerHTML = `
      <td>${aman(item.nama)}</td>
      <td>${rupiah(item.harga)}</td>
      <td>${item.jumlah} ${aman(item.satuan)}</td>
      <td>${rupiah(item.harga * item.jumlah)}</td>
      <td>
        <button type="button" class="btn-hapus-item" data-index="${index}">
          Hapus
        </button>
      </td>
    `;

    tbody.appendChild(tr);
  });

  const total = keranjang.reduce(
    (sum, item) => sum + item.harga * item.jumlah, 0
  );

  el("totalPembayaran").textContent = rupiah(total);
}

el("isiKeranjang").addEventListener("click", event => {
  const tombol = event.target.closest("[data-index]");
  if (!tombol) return;

  keranjang.splice(Number(tombol.dataset.index), 1);
  tampilkanKeranjang();
});

// KOSONGKAN KERANJANG
el("tombolKosongkan").addEventListener("click", () => {
  if (!keranjang.length) return;

  if (!confirm("Kosongkan seluruh keranjang?")) return;

  keranjang = [];
  tampilkanKeranjang();
  el("pesanPenjualan").textContent = "";
});

// SIMPAN TRANSAKSI
el("tombolSimpan").addEventListener("click", async () => {
  const jenis = el("jenisPenjualan").value;
  const nama = el("namaPembeli").value.trim();
  const metode = el("metodePembayaran").value;

  if (!keranjang.length) {
    el("pesanPenjualan").textContent = "Keranjang masih kosong.";
    return;
  }

  if (jenis === "Subsidi" && !nama) {
    el("pesanPenjualan").textContent = "Nama warga wajib diisi.";
    return;
  }

  const total = keranjang.reduce(
    (sum, item) => sum + item.harga * item.jumlah, 0
  );

  const konfirmasi = confirm(
    `Simpan transaksi ${jenis} dengan total ${rupiah(total)}?`
  );

  if (!konfirmasi) return;

  const tombol = el("tombolSimpan");
  tombol.disabled = true;
  tombol.textContent = "Menyimpan...";
  el("pesanPenjualan").textContent = "";

  try {
    const items = keranjang.map(item => ({
      produk_id: item.id,
      jumlah: item.jumlah
    }));

    const { data, error } = await supabaseClient.rpc(
      "simpan_penjualan",
      {
        p_jenis: jenis,
        p_nama_pembeli: nama || null,
        p_metode: metode,
        p_items: items
      }
    );

    if (error) throw error;

    alert(
      `Transaksi berhasil disimpan!\nID: ${data.id_transaksi}\nTotal: ${rupiah(data.total)}`
    );

    keranjang = [];
    el("namaPembeli").value = "";
    tampilkanKeranjang();

    await muatProduk();
    await muatRiwayat();

  } catch (error) {
    el("pesanPenjualan").textContent =
      "Transaksi gagal: " + error.message;
  } finally {
    tombol.disabled = false;
    tombol.textContent = "Simpan Transaksi";
  }
});

// RIWAYAT PENJUALAN
async function muatRiwayat() {
  const tbody = el("riwayatPenjualan");

  const { data, error } = await supabaseClient
    .from("penjualan")
    .select("id_transaksi,tanggal,jenis_penjualan,nama_pembeli,total,metode_pembayaran")
    .order("tanggal", { ascending: false })
    .limit(50);

  if (error) throw error;

  tbody.innerHTML = "";

  if (!data || !data.length) {
    tbody.innerHTML =
      '<tr><td colspan="6">Belum ada transaksi penjualan.</td></tr>';
    return;
  }

  data.forEach(item => {
    const tr = document.createElement("tr");

    tr.innerHTML = `
      <td>${aman(new Date(item.tanggal).toLocaleString("id-ID"))}</td>
      <td>${aman(item.id_transaksi)}</td>
      <td>${aman(item.jenis_penjualan)}</td>
      <td>${aman(item.nama_pembeli || "Umum")}</td>
      <td>${rupiah(item.total)}</td>
      <td>${aman(item.metode_pembayaran)}</td>
    `;

    tbody.appendChild(tr);
  });
}

// MULAI HALAMAN
async function mulaiPenjualan() {
  const bolehMasuk = await periksaOwner();
  if (!bolehMasuk) return;

  try {
    el("kolomNamaPembeli").hidden = true;
    el("namaPembeli").required = false;

    await muatProduk();
    await muatRiwayat();
    tampilkanKeranjang();

  } catch (error) {
    el("pesanPenjualan").textContent =
      "Gagal memuat data: " + error.message;
  }
}

mulaiPenjualan();
