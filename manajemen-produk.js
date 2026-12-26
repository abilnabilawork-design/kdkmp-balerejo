
const SUPABASE_URL = "https://weohfwnhtunabcjhrtpg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_hHDL5Pge5kc7MYHgfTokRA_vuS-goDt";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const formProduk = document.getElementById("formProduk");
const formTambahProduk = document.getElementById("formTambahProduk");
const daftarProduk = document.getElementById("daftarProduk");

const tombolTambahProduk = document.getElementById("tombolTambahProduk");
const tombolBatalProduk = document.getElementById("tombolBatalProduk");

const fotoProduk = document.getElementById("fotoProduk");
const previewFotoProduk = document.getElementById("previewFotoProduk");

let fotoUrlSaatIni = null;

// Preview foto sebelum diunggah
fotoProduk.addEventListener("change", () => {
  const file = fotoProduk.files[0];

  if (!file) {
    previewFotoProduk.style.display = "none";
    return;
  }

  if (!file.type.startsWith("image/")) {
    alert("File harus berupa gambar.");
    fotoProduk.value = "";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    alert("Ukuran foto maksimal 5 MB.");
    fotoProduk.value = "";
    return;
  }

  previewFotoProduk.src = URL.createObjectURL(file);
  previewFotoProduk.style.display = "block";
});


// Memeriksa akses Owner dan Admin
async function periksaAksesOwner() {
  const { data: { session }, error: sessionError } =
    await supabaseClient.auth.getSession();

  if (sessionError || !session) {
    window.location.href = "login.html";
    return false;
  }

  const { data: akun, error } = await supabaseClient
    .from("akun_pengelola")
    .select("role, status")
    .eq("auth_user_id", session.user.id)
    .maybeSingle();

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

// Mengosongkan formulir
function resetFormProduk() {
  formTambahProduk.reset();
  document.getElementById("produkId").value = "";
  fotoUrlSaatIni = null;
  previewFotoProduk.removeAttribute("src");
  previewFotoProduk.style.display = "none";
}

// Menampilkan formulir tambah produk
tombolTambahProduk.addEventListener("click", () => {
  resetFormProduk();
  document.getElementById("judulFormProduk").textContent = "Tambah Produk Baru";
  formProduk.style.display = "block";
});

// Membatalkan formulir
tombolBatalProduk.addEventListener("click", () => {
  formProduk.style.display = "none";
  resetFormProduk();
});

// Upload foto ke Supabase Storage
async function uploadFotoProduk(file) {
  const ekstensi = file.name.split(".").pop().toLowerCase();
  const namaFile = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ekstensi}`;
  const lokasiFile = `produk/${namaFile}`;

  const { error } = await supabaseClient.storage
    .from("foto-produk")
    .upload(lokasiFile, file, {
      cacheControl: "3600",
      upsert: false
    });

  if (error) {
    throw error;
  }

  const { data } = supabaseClient.storage
    .from("foto-produk")
    .getPublicUrl(lokasiFile);

  return data.publicUrl;
}

// Mengambil dan menampilkan produk

async function muatProduk() {
  const { data, error } = await supabaseClient
    .from("produk")
    .select("*")
    .order("nama_produk", { ascending: true });

  if (error) {
    daftarProduk.innerHTML =
      `<tr><td colspan="9">Gagal memuat produk: ${error.message}</td></tr>`;
    return;
  }

  if (!data || data.length === 0) {
    daftarProduk.innerHTML =
      `<tr><td colspan="9">Belum ada produk. Silakan tambah produk.</td></tr>`;
    return;
  }

  daftarProduk.innerHTML = data.map((produk, index) => `
    <tr>
      <td>${index + 1}</td>
      <td>
        ${
          produk.foto_url
            ? `<img src="${produk.foto_url}" alt="${produk.nama_produk}" style="width:60px;height:60px;object-fit:cover;border-radius:8px;">`
            : `<span>-</span>`
        }
      </td>
      <td>${produk.nama_produk}</td>
      <td>${produk.kategori}</td>
      <td>Rp ${Number(produk.harga_jual).toLocaleString("id-ID")}</td>
      <td>${produk.stok}</td>
      <td>${produk.satuan}</td>
      <td>${produk.status}</td>
      <td>
        <button class="btn-edit" onclick="editProduk(${produk.id})">Edit</button>
        <button class="btn-delete" onclick="hapusProduk(${produk.id})">Hapus</button>
      </td>
    </tr>
  `).join("");
}

// Menyimpan produk baru atau perubahan produk
formTambahProduk.addEventListener("submit", async (event) => {
  event.preventDefault();

  const tombolSimpan = formTambahProduk.querySelector('[type="submit"]');
  tombolSimpan.disabled = true;
  tombolSimpan.textContent = "Menyimpan...";

  try {
    const id = document.getElementById("produkId").value;
    const file = fotoProduk.files[0];

    let fotoUrl = fotoUrlSaatIni;

    if (file) {
      fotoUrl = await uploadFotoProduk(file);
    }

    const produk = {
      nama_produk: document.getElementById("namaProduk").value.trim(),
      kategori: document.getElementById("kategoriProduk").value,
      harga_jual: Number(document.getElementById("hargaProduk").value),
      stok: Number(document.getElementById("stokProduk").value),
      satuan: document.getElementById("satuanProduk").value,
      status: document.getElementById("statusProduk").value,
      foto_url: fotoUrl
    };

    let hasil;

    if (id) {
      hasil = await supabaseClient
        .from("produk")
        .update(produk)
        .eq("id", id);
    } else {
      hasil = await supabaseClient
        .from("produk")
        .insert([produk]);
    }

    if (hasil.error) {
      throw hasil.error;
    }

    alert("Produk berhasil disimpan!");
    formProduk.style.display = "none";
    resetFormProduk();
    await muatProduk();

  } catch (error) {
    alert("Gagal menyimpan produk: " + error.message);

  } finally {
    tombolSimpan.disabled = false;
    tombolSimpan.textContent = "Simpan Produk";
  }
});

// Mengisi formulir untuk edit produk
async function editProduk(id) {
  const { data, error } = await supabaseClient
    .from("produk")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    alert("Gagal mengambil data produk: " + error.message);
    return;
  }

  resetFormProduk();

  document.getElementById("produkId").value = data.id;
  document.getElementById("namaProduk").value = data.nama_produk;
  document.getElementById("kategoriProduk").value = data.kategori;
  document.getElementById("hargaProduk").value = data.harga_jual;
  document.getElementById("stokProduk").value = data.stok;
  document.getElementById("satuanProduk").value = data.satuan;
  document.getElementById("statusProduk").value = data.status;

  fotoUrlSaatIni = data.foto_url;

  if (data.foto_url) {
    previewFotoProduk.src = data.foto_url;
    previewFotoProduk.style.display = "block";
  }

  document.getElementById("judulFormProduk").textContent = "Edit Produk";
  formProduk.style.display = "block";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Menghapus produk
async function hapusProduk(id) {
  const yakin = confirm("Apakah kamu yakin ingin menghapus produk ini?");

  if (!yakin) return;

  const { error } = await supabaseClient
    .from("produk")
    .delete()
    .eq("id", id);

  if (error) {
    alert("Gagal menghapus produk: " + error.message);
    return;
  }

  alert("Produk berhasil dihapus!");
  await muatProduk();
}


// =====================================
// MANAJEMEN KATEGORI PRODUK
// =====================================

const formKategori = document.getElementById("formKategori");
const formTambahKategori = document.getElementById("formTambahKategori");
const daftarKategori = document.getElementById("daftarKategori");

const tombolTambahKategori = document.getElementById("tombolTambahKategori");
const tombolBatalKategori = document.getElementById("tombolBatalKategori");

const kategoriProduk = document.getElementById("kategoriProduk");

// Mengamankan teks sebelum ditampilkan di HTML
function amanTeks(teks) {
  return String(teks).replace(/[&<>"']/g, karakter => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[karakter]);
}

// Memuat kategori dari Supabase
async function muatKategori() {
  const { data, error } = await supabaseClient
    .from("kategori_produk")
    .select("*")
    .order("nama_kategori", { ascending: true });

  if (error) {
    daftarKategori.innerHTML =
      `<tr><td colspan="4">Gagal memuat kategori: ${amanTeks(error.message)}</td></tr>`;
    return;
  }

  if (!data || data.length === 0) {
    daftarKategori.innerHTML =
      `<tr><td colspan="4">Belum ada kategori.</td></tr>`;
    return;
  }

  daftarKategori.innerHTML = data.map((kategori, index) => `
    <tr>
      <td>${index + 1}</td>
      <td>${amanTeks(kategori.nama_kategori)}</td>
      <td>${amanTeks(kategori.status)}</td>
      <td>
        <button class="btn-edit"
          onclick="editKategori(${kategori.id})">
          Edit
        </button>

        <button class="btn-delete"
          onclick="ubahStatusKategori(${kategori.id}, '${kategori.status === "Aktif" ? "Tidak Aktif" : "Aktif"}')">
          ${kategori.status === "Aktif" ? "Nonaktifkan" : "Aktifkan"}
        </button>
      </td>
    </tr>
  `).join("");

  // Memperbarui pilihan kategori pada formulir produk
  kategoriProduk.innerHTML = '<option value="">Pilih kategori</option>';

  data.forEach(kategori => {
    const option = document.createElement("option");
    option.value = kategori.nama_kategori;
    option.textContent = kategori.nama_kategori;

    if (kategori.status !== "Aktif") {
      option.textContent += " (Tidak Aktif)";
      option.disabled = true;
    }

    kategoriProduk.appendChild(option);
  });
}

// Membuka formulir tambah kategori
tombolTambahKategori.addEventListener("click", () => {
  formTambahKategori.reset();
  document.getElementById("kategoriId").value = "";
  document.getElementById("judulFormKategori").textContent = "Tambah Kategori Baru";
  formKategori.style.display = "block";
});

// Membatalkan formulir kategori
tombolBatalKategori.addEventListener("click", () => {
  formTambahKategori.reset();
  document.getElementById("kategoriId").value = "";
  formKategori.style.display = "none";
});

// Menyimpan kategori baru atau mengubah nama kategori
formTambahKategori.addEventListener("submit", async (event) => {
  event.preventDefault();

  const tombolSimpan = formTambahKategori.querySelector('[type="submit"]');
  tombolSimpan.disabled = true;
  tombolSimpan.textContent = "Menyimpan...";

  try {
    const id = document.getElementById("kategoriId").value;
    const nama = document.getElementById("namaKategori").value.trim();

    if (!nama) {
      alert("Nama kategori tidak boleh kosong.");
      return;
    }

    let hasil;

    if (id) {
      hasil = await supabaseClient
        .from("kategori_produk")
        .update({ nama_kategori: nama })
        .eq("id", id);
    } else {
      hasil = await supabaseClient
        .from("kategori_produk")
        .insert([{ nama_kategori: nama }]);
    }

    if (hasil.error) throw hasil.error;

    alert("Kategori berhasil disimpan!");
    formKategori.style.display = "none";
    formTambahKategori.reset();
    document.getElementById("kategoriId").value = "";

    await muatKategori();
    await muatProduk();

  } catch (error) {
    alert("Gagal menyimpan kategori: " + error.message);

  } finally {
    tombolSimpan.disabled = false;
    tombolSimpan.textContent = "Simpan Kategori";
  }
});

// Mengedit nama kategori
async function editKategori(id) {
  const { data, error } = await supabaseClient
    .from("kategori_produk")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    alert("Gagal mengambil kategori: " + error.message);
    return;
  }

  document.getElementById("kategoriId").value = data.id;
  document.getElementById("namaKategori").value = data.nama_kategori;
  document.getElementById("judulFormKategori").textContent = "Edit Kategori";

  formKategori.style.display = "block";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Mengaktifkan atau menonaktifkan kategori
async function ubahStatusKategori(id, statusBaru) {
  const pesan = statusBaru === "Aktif"
    ? "Aktifkan kembali kategori ini?"
    : "Nonaktifkan kategori ini?";

  if (!confirm(pesan)) return;

  const { error } = await supabaseClient
    .from("kategori_produk")
    .update({ status: statusBaru })
    .eq("id", id);

  if (error) {
    alert("Gagal mengubah status kategori: " + error.message);
    return;
  }

  alert("Status kategori berhasil diperbarui!");
  await muatKategori();
}

// =====================================
// MENJALANKAN HALAMAN
// =====================================

async function mulaiHalamanProduk() {
  const bolehMasuk = await periksaAksesOwner();

  if (bolehMasuk) {
    await muatKategori();
    await muatProduk();
  }
}

mulaiHalamanProduk();
