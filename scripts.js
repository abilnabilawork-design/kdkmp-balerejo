
const menuToggle = document.getElementById("menuToggle");
const sidebar = document.getElementById("sidebar");

menuToggle.addEventListener("click", () => {
  sidebar.classList.toggle("open");
});
// KONEKSI DATABASE SUPABASE

const SUPABASE_URL = "https://weohfwnhtunabcjhrtpg.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_hHDL5Pge5kc7MYHgfTokRA_vuS-goDt";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);
