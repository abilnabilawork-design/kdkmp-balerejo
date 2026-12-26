
// KONEKSI DATABASE SUPABASE
const SUPABASE_URL = "https://weohfwnhtunabcjhrtpg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_hHDL5Pge5kc7MYHgfTokRA_vuS-goDt";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

// MENGAMANKAN TEKS YANG DITAMPILKAN
function amanTeks(teks) {
  return String(teks ?? "").replace(/[&<>"']/g, karakter => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[karakter]);
}

// MEMUAT KATEGORI DAN PRODUK DARI SUPABASE
async function muatKatalogProduk() {
  try {
    const [hasilKategori, hasilProduk] = await Promise.all([
      supabaseClient
        .from("kategori_produk")
        .select("id, nama_kategori, status")
        .eq("status", "Aktif")
        .order("nama_kategori"),

      supabaseClient
        .from("produk")
        .select("*")
        .eq("status", "Aktif")
        .order("nama_produk")
    ]);

    if (hasilKategori.error) throw hasilKategori.error;
    if (hasilProduk.error) throw hasilProduk.error;

    semuaKategori = hasilKategori.data || [];
    semuaProduk = hasilProduk.data || [];

    const filterKategori = document.getElementById("filterKategori");

    filterKategori.innerHTML = '<option value="">Semua Kategori</option>';

    semuaKategori.forEach(kat => {
      const pilihan = document.createElement("option");
      pilihan.value = kat.nama_kategori;
      pilihan.textContent = kat.nama_kategori;
      filterKategori.appendChild(pilihan);
    });

    tampilkanKatalog();

  } catch (error) {
    console.error("Gagal memuat katalog:", error);

    document.getElementById("daftarKategoriKatalog").innerHTML =
      "<p>Katalog belum dapat dimuat. Silakan coba lagi.</p>";
  }
}
// PENCARIAN DAN FILTER KATALOG
let semuaProduk = [];
let semuaKategori = [];

function tampilkanKatalog() {
  const wadah = document.getElementById("daftarKategoriKatalog");
  const kataKunci = document.getElementById("cariProduk").value
    .toLowerCase()
    .trim();
  const kategoriDipilih = document.getElementById("filterKategori").value;
const urutan = document.getElementById("urutkanProduk").value;
wadah.innerHTML = "";

  const kategoriTampil = semuaKategori.filter(kat =>
    !kategoriDipilih || kat.nama_kategori === kategoriDipilih
  );

  let jumlahProdukTampil = 0;

  kategoriTampil.forEach((kat, index) => {
 const produkKategori = semuaProduk
  .filter(item =>
    item.kategori === kat.nama_kategori &&
    item.nama_produk.toLowerCase().includes(kataKunci)
  )
  .sort((a, b) => {
    if (urutan === "termurah") {
      return Number(a.harga_jual) - Number(b.harga_jual);
    }

    if (urutan === "termahal") {
      return Number(b.harga_jual) - Number(a.harga_jual);
    }

    return a.nama_produk.localeCompare(b.nama_produk, "id");
  });


    jumlahProdukTampil += produkKategori.length;

    const section = document.createElement("section");
    section.className = "category-section";

    const heading = document.createElement("div");
    heading.className = "category-heading";
    heading.innerHTML = `
      <h2>${amanTeks(kat.nama_kategori)}</h2>
      <span>${String(index + 1).padStart(2, "0")}</span>
    `;

    const grid = document.createElement("div");
    grid.className = "product-grid";

    produkKategori.forEach(item => {
      const kartu = document.createElement("div");
      kartu.className = "product-card";

      const foto = item.foto_url
        ? `<img src="${amanTeks(item.foto_url)}" alt="${amanTeks(item.nama_produk)}">`
        : `<div class="product-no-image">Tidak ada foto</div>`;

      kartu.innerHTML = `
        ${foto}
        <div class="product-info">
  ${
    kat.nama_kategori.toLowerCase().includes("subsidi")
      ? '<span class="label-produk-subsidi">Produk Subsidi</span>'
      : ""
  }
  <h3>${amanTeks(item.nama_produk)}</h3>
          <p>Rp ${Number(item.harga_jual).toLocaleString("id-ID")}</p>
          <span class="status-stok ${
  Number(item.stok) === 0
    ? "stok-habis"
    : Number(item.stok) <= 10
      ? "stok-terbatas"
      : "stok-tersedia"
}">
  ${
    Number(item.stok) === 0
      ? "Stok Habis"
      : Number(item.stok) <= 10
        ? "Stok Terbatas"
        : "Tersedia"
  }
</span>
        </div>
      `;
kartu.addEventListener("click", () => {
  bukaDetailProduk(item, kat.nama_kategori);
});
      grid.appendChild(kartu);
    });

    section.appendChild(heading);
    section.appendChild(grid);
    wadah.appendChild(section);
  });

if (jumlahProdukTampil === 0 && kataKunci !== "") {
  wadah.innerHTML = "<p>Produk tidak ditemukan.</p>";
}
}

// MEMBUKA DETAIL PRODUK
function bukaDetailProduk(item, namaKategori) {
  const modal = document.getElementById("modalDetailProduk");
  const isiDetail = document.getElementById("isiDetailProduk");

  const foto = item.foto_url
    ? `<img src="${amanTeks(item.foto_url)}" class="detail-foto-produk" alt="${amanTeks(item.nama_produk)}">`
    : `<div class="product-no-image">Tidak ada foto</div>`;

  isiDetail.innerHTML = `
    ${foto}
    <h2 class="detail-nama-produk">${amanTeks(item.nama_produk)}</h2>
    <p class="detail-kategori-produk">${amanTeks(namaKategori)}</p>
    <p class="detail-harga-produk">
      Rp ${Number(item.harga_jual).toLocaleString("id-ID")}
    </p>
<span class="status-stok ${
  Number(item.stok) === 0
    ? "stok-habis"
    : Number(item.stok) <= 10
      ? "stok-terbatas"
      : "stok-tersedia"
}">
  ${
    Number(item.stok) === 0
      ? "Stok Habis"
      : Number(item.stok) <= 10
        ? "Stok Terbatas (" + Number(item.stok) + " " + amanTeks(item.satuan) + ")"
        : "Tersedia (" + Number(item.stok) + " " + amanTeks(item.satuan) + ")"
  }
</span>
  `;

  modal.classList.add("aktif");
}

// MENU SIDEBAR DAN PEMUATAN KATALOG
document.addEventListener("DOMContentLoaded", () => {
  const menuToggle = document.getElementById("menuToggle");
  const sidebar = document.getElementById("sidebar");

  if (menuToggle && sidebar) {
    menuToggle.addEventListener("click", () => {
      sidebar.classList.toggle("open");
    });
  }

  const cariProduk = document.getElementById("cariProduk");
  const filterKategori = document.getElementById("filterKategori");
  const resetFilter = document.getElementById("resetFilter");

  cariProduk.addEventListener("input", tampilkanKatalog);
  filterKategori.addEventListener("change", tampilkanKatalog);
document.getElementById("urutkanProduk")
  .addEventListener("change", tampilkanKatalog);
  resetFilter.addEventListener("click", () => {
    cariProduk.value = "";
    filterKategori.value = "";
    tampilkanKatalog();
  });
const modal = document.getElementById("modalDetailProduk");
const tombolTutup = document.getElementById("tutupDetailProduk");

tombolTutup.addEventListener("click", () => {
  modal.classList.remove("aktif");
});

modal.addEventListener("click", (event) => {
  if (event.target === modal) {
    modal.classList.remove("aktif");
  }
});
  muatKatalogProduk().then(() => {
    // Data katalog akan dimuat dari Supabase
  });
});