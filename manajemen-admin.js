
const SUPABASE_URL = "https://weohfwnhtunabcjhrtpg.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_hHDL5Pge5kc7MYHgfTokRA_vuS-goDt";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const $ = id => document.getElementById(id);

let daftarAdmin = [];
let adminTerpilih = null;

document.addEventListener("DOMContentLoaded", async () => {

  // CEK LOGIN OWNER
  async function cekOwner() {
    const { data: { session }, error } =
      await supabaseClient.auth.getSession();

    if (error || !session) {
      window.location.href = "login.html";
      return false;
    }

    const { data, error: profilError } = await supabaseClient
      .from("akun_pengelola")
      .select("nama_lengkap, role, status")
      .eq("auth_user_id", session.user.id)
      .maybeSingle();

    if (
      profilError ||
      !data ||
      data.role !== "Owner" ||
      data.status !== "Aktif"
    ) {
      alert("Halaman ini hanya dapat diakses oleh Owner aktif.");
      await supabaseClient.auth.signOut();
      window.location.href = "login.html";
      return false;
    }

    return true;
  }

  // AMBIL DATA PENGELOLA
  async function muatDataAdmin() {
    $("pesanAdmin").textContent = "Memuat data pengelola...";

    const { data, error } = await supabaseClient.rpc(
      "daftar_pengelola_owner"
    );

    if (error) {
      console.error(error);
      $("pesanAdmin").textContent =
        "Gagal mengambil data: " + error.message;
      $("isiDataAdmin").innerHTML = `
        <tr><td colspan="7">Data gagal dimuat.</td></tr>
      `;
      return;
    }

    daftarAdmin = data || [];

    tampilkanStatistik();
    tampilkanDaftarAdmin();
    $("pesanAdmin").textContent = "";
  }

  // STATISTIK
  function tampilkanStatistik() {
    const adminAktif = daftarAdmin.filter(
      item => item.role === "Admin" && item.status === "Aktif"
    ).length;

    const adminNonaktif = daftarAdmin.filter(
      item => item.role === "Admin" && item.status === "Tidak Aktif"
    ).length;

    $("totalPengelola").textContent = daftarAdmin.length;
    $("totalAdminAktif").textContent = adminAktif;
    $("totalAdminNonaktif").textContent = adminNonaktif;
  }

  // TAMPILKAN TABEL
  function tampilkanDaftarAdmin() {
    const kataKunci = $("cariAdmin").value.toLowerCase().trim();
    const filterRole = $("filterRoleAdmin").value;
    const filterStatus = $("filterStatusAdmin").value;

    const hasil = daftarAdmin.filter(item => {
      const cocokCari =
        (item.nama_lengkap || "").toLowerCase().includes(kataKunci) ||
        (item.email || "").toLowerCase().includes(kataKunci);

      const cocokRole = !filterRole || item.role === filterRole;
      const cocokStatus = !filterStatus || item.status === filterStatus;

      return cocokCari && cocokRole && cocokStatus;
    });

    $("jumlahPengelola").textContent =
      `Menampilkan ${hasil.length} dari ${daftarAdmin.length} pengelola`;

    const tbody = $("isiDataAdmin");
    tbody.innerHTML = "";

    if (hasil.length === 0) {
      tbody.innerHTML = `
        <tr><td colspan="7">Tidak ada data pengelola.</td></tr>
      `;
      return;
    }

    hasil.forEach((item, index) => {
      const tr = document.createElement("tr");

      const tanggal = item.created_at
        ? new Date(item.created_at).toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "long",
            year: "numeric"
          })
        : "-";

      const statusClass =
        item.status === "Aktif" ? "status-aktif" : "status-nonaktif";

      const kolom = [
        index + 1,
        item.nama_lengkap,
        item.email,
        item.role,
        item.status,
        tanggal
      ];

      kolom.forEach(nilai => {
        const td = document.createElement("td");
        td.textContent = nilai ?? "-";

        if (nilai === item.status) {
          const badge = document.createElement("span");
          badge.className = statusClass;
          badge.textContent = item.status;
          td.textContent = "";
          td.appendChild(badge);
        }

        tr.appendChild(td);
      });

      const aksi = document.createElement("td");

      if (item.role === "Admin") {
        const tombol = document.createElement("button");
        tombol.type = "button";
        tombol.textContent = "Edit";
        tombol.className = "btn-edit-admin";

        tombol.addEventListener("click", () => {
          bukaModalEdit(item);
        });

        aksi.appendChild(tombol);
      } else {
        aksi.textContent = "—";
      }

      tr.appendChild(aksi);
      tbody.appendChild(tr);
    });
  }

  // BUKA MODAL EDIT
  function bukaModalEdit(item) {
    adminTerpilih = item;

    $("adminId").value = item.id;
    $("adminNama").value = item.nama_lengkap || "";
    $("adminEmail").value = item.email || "";
    $("adminStatus").value = item.status || "Aktif";
    $("pesanEditAdmin").textContent = "";

    $("modalEditAdmin").hidden = false;
  }

  // TUTUP MODAL
  function tutupModalEdit() {
    $("modalEditAdmin").hidden = true;
    $("formEditAdmin").reset();
    adminTerpilih = null;
  }

  $("tutupEditAdmin").addEventListener("click", tutupModalEdit);
  $("batalEditAdmin").addEventListener("click", tutupModalEdit);

  // SIMPAN PERUBAHAN ADMIN
  $("formEditAdmin").addEventListener("submit", async event => {
    event.preventDefault();

    if (!adminTerpilih) return;

    const nama = $("adminNama").value.trim();
    const status = $("adminStatus").value;

    if (nama.length < 2) {
      $("pesanEditAdmin").textContent =
        "Nama lengkap minimal 2 karakter.";
      return;
    }

    const tombol = $("tombolSimpanAdmin");
    tombol.disabled = true;
    tombol.textContent = "Menyimpan...";

    const { error } = await supabaseClient.rpc(
      "ubah_admin_owner",
      {
        p_id: adminTerpilih.id,
        p_nama_lengkap: nama,
        p_status: status
      }
    );

    tombol.disabled = false;
    tombol.textContent = "Simpan Perubahan";

    if (error) {
      console.error(error);
      $("pesanEditAdmin").textContent =
        "Gagal menyimpan: " + error.message;
      return;
    }

    tutupModalEdit();
    await muatDataAdmin();

    $("pesanAdmin").textContent =
      "Perubahan data admin berhasil disimpan.";
  });

  // PENCARIAN DAN FILTER
  $("cariAdmin").addEventListener("input", tampilkanDaftarAdmin);
  $("filterRoleAdmin").addEventListener("change", tampilkanDaftarAdmin);
  $("filterStatusAdmin").addEventListener("change", tampilkanDaftarAdmin);

  // LOGOUT
  $("tombolLogout").addEventListener("click", async () => {
    const { error } = await supabaseClient.auth.signOut();

    if (error) {
      alert("Gagal keluar: " + error.message);
      return;
    }

    window.location.href = "login.html";
  });

  // MULAI
  const ownerValid = await cekOwner();

  if (ownerValid) {
    await muatDataAdmin();
  }

});
