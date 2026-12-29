const API_ADMIN_URL = "https://dss-backend-pink.vercel.app/api/pengajuan";

function safeJSON(key, fallback){
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (e) {
    localStorage.removeItem(key);
    return fallback;
  }
}

async function apiFetch(url, options = {}) {
  const token = localStorage.getItem("desa_token");

  const headers = {
    ...options.headers
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(url, {
    ...options,
    headers
  });

  // Jika token tidak valid atau sudah kedaluwarsa
  if (response.status === 401 && token) {
    localStorage.removeItem("desa_token");
    localStorage.removeItem("desa_current_user");
    localStorage.removeItem("desa_user_role");

    window.location.href = "login.html";
  }

  return response;
}

async function loadAccountPeople() {
  try {
    const [pegawaiResponse, lainnyaResponse] = await Promise.all([
      apiFetch(`${API_ADMIN_URL}/people/employees`),
      apiFetch(`${API_ADMIN_URL}/people/others`)
    ]);

    const pegawaiResult = await pegawaiResponse.json();
    const lainnyaResult = await lainnyaResponse.json();

    if (!pegawaiResponse.ok) {
      throw new Error(pegawaiResult.message || "Gagal mengambil data pegawai");
    }

    if (!lainnyaResponse.ok) {
      throw new Error(lainnyaResult.message || "Gagal mengambil data pengguna lainnya");
    }

    state.dataPegawai = (pegawaiResult.data || []).map(x => ({
      ...x,
      id: String(x.id)
    }));

    state.dataPenggunaLainnya = (lainnyaResult.data || []).map(x => ({
      ...x,
      id: String(x.id)
    }));

    return true;

  } catch (error) {
    toast(error.message || "Gagal mengambil data orang");
    return false;
  }
}

console.log("SCRIPT3 BERHASIL DIMUAT");
console.log("API FETCH:", typeof apiFetch);

const state = {
  page: "dashboard",
  suratMasuk: safeJSON("surat_masuk", []),
  suratKeluar: safeJSON("surat_keluar", []),
  klasifikasi: safeJSON("klasifikasi_surat", []),
  globalQuery: "",
  dataPegawai: safeJSON("data_pegawai", []),
  dataPenggunaLainnya: safeJSON("data_pengguna_lainnya", []),
  kelolaPengguna: safeJSON("kelola_pengguna", []),
  pengajuanSurat: safeJSON("pengajuan_surat", []),
  dataPegawaiFilter: "active",
  dataPenggunaLainnyaFilter: "active",
  kelolaPenggunaFilter: "active"
};

const seededKlasifikasi = [
  {kode:"001", nama:"Permohonan", uraian:"Surat yang berisi permintaan atau pengajuan dari warga."},
  {kode:"002", nama:"Undangan", uraian:"Surat yang berisi undangan untuk menghadiri kegiatan."},
  {kode:"003", nama:"Pemberitahuan", uraian:"Surat yang berisi informasi atau pemberitahuan resmi."},
  {kode:"004", nama:"Keterangan", uraian:"Surat yang digunakan untuk memberikan keterangan tertentu."}
];
const klasifikasiAwal = state.klasifikasi.length;

state.klasifikasi = state.klasifikasi.filter(item => !seededKlasifikasi.some(seed =>
  String(item.kode || "") === seed.kode && item.nama === seed.nama && (item.uraian || "") === seed.uraian
));

if (state.klasifikasi.length !== klasifikasiAwal) {
  localStorage.setItem("klasifikasi_surat", JSON.stringify(state.klasifikasi));
}

function normalizeSuratMasukDates(){
  if(Array.isArray(state.suratMasuk)){
    state.suratMasuk.forEach(x=>{ if(!x.tanggalDiterima) x.tanggalDiterima=x.tanggal||""; });
  }
}
normalizeSuratMasukDates();

const content = document.getElementById("content");
const globalSearchWrap = document.getElementById("globalSearchWrap");
const globalSearch = document.getElementById("globalSearch");
const globalSearchBtn = document.getElementById("globalSearchBtn");
const pages = {
  dashboard: renderDashboard,
  "surat-masuk": () => renderLetterPage("masuk"),
  "surat-keluar": () => renderLetterPage("keluar"),
  "pengajuan-surat": renderPengajuanSurat,
  arsip: renderArchive,
  "nomor-surat": renderNumbers,
  klasifikasi: renderClassification,
  "data-pegawai": renderDataPegawai,
  "data-pengguna-lainnya": renderDataPenggunaLainnya,
  pengguna: renderUsers,
  pengaturan: renderSettings
};

function save(){
  localStorage.setItem("surat_masuk", JSON.stringify(state.suratMasuk));
  localStorage.setItem("surat_keluar", JSON.stringify(state.suratKeluar));
  localStorage.setItem("klasifikasi_surat", JSON.stringify(state.klasifikasi));
  localStorage.setItem("data_pegawai", JSON.stringify(state.dataPegawai));
  localStorage.setItem("data_pengguna_lainnya", JSON.stringify(state.dataPenggunaLainnya));
  localStorage.setItem("kelola_pengguna", JSON.stringify(state.kelolaPengguna));
  localStorage.setItem("pengajuan_surat", JSON.stringify(state.pengajuanSurat));
}
function today(){
  return new Intl.DateTimeFormat("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(new Date());
}
function timeGreeting(){
  const h = new Date().getHours();
  if(h>=4 && h<11) return "Selamat Pagi";
  if(h>=11 && h<15) return "Selamat Siang";
  if(h>=15 && h<18) return "Selamat Sore";
  return "Selamat Malam";
}
function statusClass(status){
  const s=String(status||"").toLowerCase();
  if(s.includes("proses")) return "status-processed";
  if(s.includes("selesai")) return "status-done";
  if(s.includes("tolak")) return "status-rejected";
  return "";
}
function toast(msg){
  const el=document.getElementById("toast"); el.textContent=msg; el.classList.add("show");
  setTimeout(()=>el.classList.remove("show"),2200);
}
function empty(title="Belum ada data", text="Data akan muncul di sini setelah ditambahkan.", icon="inbox"){
  return `<div class="empty-state"><i data-lucide="${icon}"></i><strong>${title}</strong><span>${text}</span></div>`;
}
function pageHead(title,desc,action=""){
  return `<div class="page-head"><div><h1>${title}</h1><p>${desc}</p></div>${action}</div>`;
}

function getKlasifikasi(item){
  const found=state.klasifikasi.find(k=>k.kode===item.kodeKlasifikasi || k.nama===item.kategori);
  return found || {kode:item.kodeKlasifikasi||"—",nama:item.kategori||"—",uraian:""};
}

function classificationOptions(selectedCode=""){
  return state.klasifikasi.map(k=>`<option value="${k.kode}" ${selectedCode===k.kode?"selected":""}>${k.kode} — ${k.nama}</option>`).join("");
}
async function loadPengajuan(){
  try {
    const response = await apiFetch(API_ADMIN_URL);
    const hasil = await response.json();
    if (response.ok) {
      state.pengajuanSurat = (hasil.data || []).map(x => ({
        ...x,
        id: x.nomorPengajuan,
        kodeResi: x.nomorPengajuan,
        namaPemohon: x.nama,
        tanggalPengajuan: x.tanggalPengajuan?.slice(0, 10) || ""
      }));
    }
  } catch (error) {
    console.error("Gagal mengambil data pengajuan:", error);
  }
}
async function loadKlasifikasi(){
  try {
    const response = await apiFetch(`${API_ADMIN_URL}/klasifikasi`);
    const hasil = await response.json();
    if (response.ok) state.klasifikasi = hasil.data || [];
  } catch (error) {
    console.error("Gagal mengambil data klasifikasi:", error);
  }
}
function escapeHtml(v=""){
  return String(v).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[m]));
}
function fileLink(item, mode="view"){
  if(!item.fileName) return "—";
  if(!item.fileData) return `<span class="file-name">${escapeHtml(item.fileName)}</span>`;
  const cls=mode==="download"?"file-action download":"file-action";
  const text=mode==="download"?"Download":"Lihat";
  return `<a class="${cls}" href="${item.fileData}" target="_blank" rel="noopener" ${mode==="download"?`download="${escapeHtml(item.fileName)}"`:""}>${text}</a>`;
}
function exportFilteredLetters(type, rows){const isIn=type==="masuk";const headers=["No. Surat","Kode Klasifikasi","Jenis Surat","Tanggal",isIn?"Pengirim":"Tujuan","Perihal",...(isIn?["Status"]:[]),"Dokumen"];const csv=[headers,...rows.map(x=>{const k=getKlasifikasi(x),date=isIn?(x.tanggalDiterima||x.tanggal||""):(x.tanggal||"");return [x.nomor,k.kode,k.nama,date,x.pihak||"",x.perihal||"",...(isIn?[x.status||""]:[]),x.fileName||""];})].map(row=>row.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\r\n");const blob=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`${isIn?"surat-masuk":"surat-keluar"}-${new Date().toISOString().slice(0,10)}.csv`;a.click();URL.revokeObjectURL(url)}
function printFilteredLetters(type, rows){const isIn=type==="masuk",title=isIn?"Laporan Surat Masuk":"Laporan Surat Keluar",from=document.getElementById("dateFrom")?.value||"",to=document.getElementById("dateTo")?.value||"",period=from||to?`${from?formatDate(from):"—"} sampai ${to?formatDate(to):"—"}`:"Semua tanggal";const body=rows.map(x=>{const k=getKlasifikasi(x),date=isIn?(x.tanggalDiterima||x.tanggal||""):(x.tanggal||"");return `<tr><td>${escapeHtml(x.nomor)}</td><td>${escapeHtml(k.kode)} — ${escapeHtml(k.nama)}</td><td>${formatDate(date)}</td><td>${escapeHtml(x.pihak)}</td><td>${escapeHtml(x.perihal)}</td>${isIn?`<td>${escapeHtml(x.status||"—")}</td>`:""}</tr>`}).join("");const w=window.open("","_blank","width=1100,height=700");if(!w){toast("Izinkan pop-up untuk mencetak laporan.");return}w.document.write(`<html><head><title>${title}</title><style>body{font-family:Arial,sans-serif;padding:28px;color:#222}.printed-date{font-size:10px;color:#777;margin:0 0 18px}h1{margin:0 0 6px}p{color:#666}.period{margin:0;font-size:12px;color:#333}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ddd;padding:9px;text-align:left;font-size:12px}th{background:#f5f5f8}</style></head><body><p class="printed-date">Tanggal tercetak: ${today()}</p><h1>${title}</h1><p class="period">Periode: ${escapeHtml(period)}</p><table><thead><tr><th>No. Surat</th><th>Klasifikasi</th><th>Tanggal</th><th>${isIn?"Pengirim":"Tujuan"}</th><th>Perihal</th>${isIn?"<th>Status</th>":""}</tr></thead><tbody>${body||`<tr><td colspan="${isIn?6:5}">Tidak ada data sesuai filter.</td></tr>`}</tbody></table><script>window.onload=()=>window.print()</script></body></html>`);w.document.close()}
function renderIcons(){
  if(window.lucide && typeof window.lucide.createIcons === "function"){
    try{ window.lucide.createIcons(); }catch(err){ console.warn("Icon library unavailable:", err); }
  }
}

function render(){
  if(pages[state.page]) pages[state.page]();
  updateNav();
  renderIcons();
  globalSearchWrap.style.display = state.page === "kalender" ? "none" : "flex";
  if(globalSearch){
    globalSearch.value = state.globalQuery || "";
    const searchPlaceholders={
      "pengajuan-surat":"Cari kode resi, nama pemohon, jenis surat, atau status...",
      "surat-masuk":"Cari nomor surat, pengirim, klasifikasi, atau perihal...",
      "surat-keluar":"Cari nomor surat, tujuan, klasifikasi, atau perihal...",
      "arsip":"Cari nomor surat, dokumen, klasifikasi, atau perihal...",
      "nomor-surat":"Cari nomor surat, klasifikasi, atau tujuan...",
      "klasifikasi":"Cari kode, jenis surat, atau uraian...",
      "data-pegawai":"Cari nama, NIP/NIK, jabatan, atau nomor HP...",
      "data-pengguna-lainnya":"Cari nama, keterangan, atau nomor HP...",
      "pengguna":"Cari nama, username, atau role..."
    };
    globalSearch.placeholder=searchPlaceholders[state.page]||"Cari surat, dokumen, atau nomor surat...";
  }
  window.scrollTo({top:0,behavior:"smooth"});
}

function updateNav(){
  const { role } = getCurrentAccount();
  const isAdmin = role === "Admin";

  // Tampilkan menu khusus Admin
  document.querySelectorAll(".admin-only-nav").forEach(b => {
    b.style.display = isAdmin ? "" : "none";
  });

  // Halaman yang hanya boleh dibuka Admin
  const adminOnlyPages = [
    "data-pegawai",
    "data-pengguna-lainnya",
    "pengguna"
  ];

  if (!isAdmin && adminOnlyPages.includes(state.page)) {
    state.page = "dashboard";
  }

  // Tandai menu yang sedang aktif
  document.querySelectorAll("[data-page]").forEach(b => {
    b.classList.toggle("active", b.dataset.page === state.page);
  });

  const parentMap = {
    "surat-masuk": "transaksi",
    "surat-keluar": "transaksi",
    "pengajuan-surat": null,
    arsip: "arsip",
    "nomor-surat": "arsip",
    riwayat: "arsip",
    klasifikasi: "pendukung",
    "data-pegawai": "pendukung",
    "data-pengguna-lainnya": "pendukung",
    pengguna: "pendukung"
  };

  const activeParent = parentMap[state.page] || null;

  document.querySelectorAll(".nav-parent").forEach(btn => {
    const id = btn.dataset.toggle;
    const box = document.getElementById("children-" + id);
    const shouldOpen = id === activeParent;

    btn.classList.toggle("parent-open", shouldOpen);
    box?.classList.toggle("open", shouldOpen);
  });
}

function go(page){state.page=page; render(); closeMobile();}
function closeMobile(){document.getElementById("sidebar").classList.remove("open")}

function renderDashboard(){
  const counts=[
    state.suratMasuk.length,
    state.suratKeluar.length,
    state.suratMasuk.length+state.suratKeluar.length,
    [...state.suratMasuk,...state.suratKeluar].filter(x=>x.tanggal?.slice(0,7)===new Date().toISOString().slice(0,7)).length
  ];
  content.innerHTML=`
    <div class="page-head">
      <div><h1>Welcome, Admin!</h1></div>
      <div class="dashboard-date"><strong id="todayDate">${today()}</strong><span>Hari Ini</span></div>
    </div>
    <section class="dashboard-overview">
      <div class="card hero">
        <div class="hero-copy">
          <h2 id="greeting">${timeGreeting()}</h2>
          <p id="heroClock">--:--:--</p>
        </div>
      </div>
      <section class="stats-grid">
        ${statCard("mail","Surat Masuk",counts[0],"yellow","surat-masuk")}
        ${statCard("send","Surat Keluar",counts[1],"pink","surat-keluar")}
        ${statCard("folder","Total Arsip",counts[2],"blue","arsip")}
        ${statCard("file-text","Surat Bulan Ini",counts[3],"purple","surat-masuk")}
      </section>
    </section>
    <section class="dashboard-grid">
      <div class="card chart-card">
        <div class="card-title"><div><h3>Aktivitas Surat</h3><p id="chartDescription">Jumlah surat masuk dan surat keluar dalam 7 hari terakhir.</p></div><select class="select" id="chartPeriod"><option value="7days">7 Hari Terakhir</option><option value="today">Hari Ini</option></select></div>
        <div id="chartContainer">${chart("7days")}</div>
      </div>
    </section>`;
  startClock();
  const chartPeriod=document.getElementById("chartPeriod");
  const chartDescription=document.getElementById("chartDescription");
  const chartContainer=document.getElementById("chartContainer");
  if(chartPeriod){
    chartPeriod.addEventListener("change",()=>{
      const period=chartPeriod.value;
      chartDescription.textContent=period==="today"
        ?"Ringkasan surat masuk dan surat keluar pada hari ini."
        :"Jumlah surat masuk dan surat keluar dalam 7 hari terakhir.";
      chartContainer.innerHTML=chart(period);
    });
  }
}
function statCard(icon,label,num,color,page){
  return `<div class="card stat-card"><div class="stat-icon ${color}"><i data-lucide="${icon}"></i></div><div><strong>${num}</strong><span>${label}</span></div><button class="card-menu" data-menu="${label}"><i data-lucide="more-vertical"></i></button><div class="kebab-menu" id="menu-${label.replaceAll(" ","-")}"><button data-stat-page="${page}">Lihat detail</button></div></div>`;
}
function chart(period="7days"){
  const all=[...state.suratMasuk,...state.suratKeluar];
  const dateKey=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  const todayKey=dateKey(new Date());

  if(period==="today"){
    const inn=state.suratMasuk.filter(x=>x.tanggal===todayKey).length;
    const out=state.suratKeluar.filter(x=>x.tanggal===todayKey).length;
    const total=inn+out;
    const max=Math.max(1,inn,out);
    return `<div class="chart chart-today">
      <div class="today-total"><strong>${total}</strong><span>Total surat hari ini</span></div>
      <div class="today-bars">
        <div class="today-bar-item">
          <div class="today-bar-value">${inn}</div>
          <div class="today-bar-track"><div class="today-bar-fill incoming" style="height:${Math.max(0,inn/max*100)}%"></div></div>
          <strong>Surat Masuk</strong>
        </div>
        <div class="today-bar-item">
          <div class="today-bar-value">${out}</div>
          <div class="today-bar-track"><div class="today-bar-fill outgoing" style="height:${Math.max(0,out/max*100)}%"></div></div>
          <strong>Surat Keluar</strong>
        </div>
      </div>
    </div>`;
  }

  const days=[];
  const now=new Date();
  for(let i=6;i>=0;i--){
    const d=new Date(now);
    d.setDate(now.getDate()-i);
    days.push(d);
  }
  const counts=days.map(d=>{
    const k=dateKey(d);
    return {
      d,
      inn:state.suratMasuk.filter(x=>x.tanggal===k).length,
      out:state.suratKeluar.filter(x=>x.tanggal===k).length
    };
  });
  const maxVal=Math.max(0,...counts.flatMap(c=>[c.inn,c.out]));
  // Skala sumbu Y: minimal sampai 20 (0, 5, 10, 15, 20). Kalau ada data > 20, skala naik otomatis.
  const step=[5,10,20,50,100,200,500,1000].find(s=>Math.ceil(Math.max(maxVal,20)/s)<=4)||1000;
  const top=Math.max(20,Math.ceil(maxVal/step)*step);
  const ticks=[];
  for(let v=0;v<=top;v+=step) ticks.push(v);
  const pct=v=>v/top*100;
  const bar=(v,cls,label)=>`<div class="bar-col" title="${label}: ${v}">
          <span class="bar-val">${v||""}</span>
          <div class="bar ${cls}" style="height:${pct(v)}%"></div>
        </div>`;
  return `<div class="chart chart-seven">
    <div class="chart-legend"><span><i class="legend-dot incoming"></i>Surat Masuk</span><span><i class="legend-dot outgoing"></i>Surat Keluar</span></div>
    <div class="cs-body">
      <div class="cs-yaxis" aria-hidden="true">${ticks.map(v=>`<span style="bottom:${pct(v)}%">${v}</span>`).join("")}</div>
      <div class="cs-area">
        ${ticks.map(v=>`<div class="cs-line" style="bottom:${pct(v)}%"></div>`).join("")}
        <div class="cs-bars">${counts.map(c=>`<div class="bar-group" title="${c.inn} surat masuk, ${c.out} surat keluar">
          <div class="bar-pair">
            ${bar(c.inn,"in","Surat Masuk")}
            ${bar(c.out,"out","Surat Keluar")}
          </div>
          <span class="bar-label">${c.d.toLocaleDateString("id-ID",{day:"2-digit",month:"short"})}</span>
        </div>`).join("")}</div>
      </div>
    </div>
  </div>`;
}

async function renderLetterPage(type){
  const isIn = type === "masuk";
  const title = isIn ? "Surat Masuk" : "Surat Keluar";

  // Ambil data surat masuk atau surat keluar dari backend
  try {
    const endpoint = isIn ? "surat-masuk" : "surat-keluar";
    const response = await apiFetch(`${API_ADMIN_URL}/${endpoint}`);
    const hasil = await response.json();

    if (!response.ok) {
      throw new Error(hasil.message || `Gagal mengambil data ${title}`);
    }

    if (isIn) {
      state.suratMasuk = hasil.data;
    } else {
      state.suratKeluar = hasil.data;
    }

  } catch (error) {
    toast(error.message || "Tidak dapat terhubung ke server");
    return;
  }

  await loadKlasifikasi();
  if (!isIn) await loadPengajuan();

  content.innerHTML = pageHead(
    title,
    isIn ? "Kelola surat yang diterima" : "Kelola surat yang diterbitkan",
    `<div class="page-actions">
      <button class="btn btn-primary" id="addLetter">
        <i data-lucide="plus"></i>Tambah Surat
      </button>
    </div>`
  ) +
  `<div class="card table-card">
    <div class="table-toolbar letter-toolbar">
      <div class="filter-control">
        <label for="dateFrom">DARI TANGGAL</label>
        <input id="dateFrom" type="date" title="Tanggal mulai">
      </div>
      <div class="filter-control">
        <label for="dateTo">SAMPAI TANGGAL</label>
        <input id="dateTo" type="date" title="Tanggal akhir">
      </div>
      <div class="filter-control filter-category">
        <label for="categoryFilter">FILTER BERDASARKAN</label>
        <select id="categoryFilter">
          <option value="">Semua Jenis Surat</option>
          ${classificationOptions()}
        </select>
      </div>
      <div class="filter-actions">
        <span>AKSI</span>
        <div>
          <button class="btn btn-soft-blue" id="resetFilter">
            <i data-lucide="rotate-ccw"></i>Reset
          </button>
          <button class="btn btn-soft-blue" id="printLetters">
            <i data-lucide="printer"></i>Cetak
          </button>
        </div>
      </div>
    </div>
    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>NO. SURAT</th>
            <th>NO. KLASIFIKASI</th>
            <th>TANGGAL</th>
            <th>${isIn ? "PENGIRIM" : "TUJUAN"}</th>
            <th>PERIHAL</th>
            ${isIn ? "<th>STATUS</th>" : ""}
            <th>AKSI</th>
          </tr>
        </thead>
        <tbody id="letterRows"></tbody>
      </table>
    </div>
  </div>`;

  document.getElementById("addLetter").onclick = () => renderLetterForm(type);

  const filter = () => renderRows(type);

  ["categoryFilter", "dateFrom", "dateTo"].forEach(id => {
    const el = document.getElementById(id);
    el.addEventListener(el.tagName === "SELECT" ? "change" : "input", filter);
  });

  document.getElementById("resetFilter").onclick = () => {
    ["dateFrom", "dateTo"].forEach(id => {
      document.getElementById(id).value = "";
    });

    document.getElementById("categoryFilter").value = "";
    filter();
  };

  document.getElementById("printLetters").onclick = () => {
    printFilteredLetters(type, getFilteredRows(type));
  };

  renderRows(type);
}

function getFilteredRows(type){
  const isIn=type==="masuk", arr=isIn?state.suratMasuk:state.suratKeluar,q=(state.globalQuery||"").toLowerCase().trim(),code=document.getElementById("categoryFilter")?.value||"",from=document.getElementById("dateFrom")?.value||"",to=document.getElementById("dateTo")?.value||"";
  return arr.filter(x=>{const k=getKlasifikasi(x),text=`${x.nomor} ${k.kode} ${k.nama} ${x.pihak} ${x.perihal}`.toLowerCase(),date=isIn?(x.tanggalDiterima||x.tanggal||""):(x.tanggal||"");return text.includes(q)&&(!code||k.kode===code)&&(!from||date>=from)&&(!to||date<=to)});
}

function renderRows(type){
  const rows=getFilteredRows(type), tbody=document.getElementById("letterRows"), isIn=type==="masuk";
  tbody.innerHTML=rows.length?rows.map(x=>{const arr=isIn?state.suratMasuk:state.suratKeluar,index=arr.indexOf(x),k=getKlasifikasi(x);return `<tr>
    <td><span class="letter-number-text">${escapeHtml(x.nomor||"—")}</span></td><td><span class="highlight-classification"><strong>${escapeHtml(k.kode)}</strong><small>${escapeHtml(k.nama)}</small></span></td>
    <td>${formatDate(isIn?(x.tanggalDiterima||x.tanggal):x.tanggal)}</td><td>${escapeHtml(x.pihak||"—")}</td><td>${escapeHtml(x.perihal||"—")}</td>
    ${isIn?`<td><span class="status-badge ${statusClass(x.status||"Diterima")}">${escapeHtml(x.status||"Diterima")}</span></td>`:""}
    <td><div class="row-actions"><button class="small-btn view-action" onclick="viewLetter('${type}',${index})"><i data-lucide="eye"></i>Lihat</button><button class="small-btn edit-action" onclick="editLetter('${type}',${index})"><i data-lucide="pencil"></i>Edit</button><button class="small-btn delete-action" onclick="deleteLetter('${type}',${index})"><i data-lucide="trash-2"></i>Hapus</button></div></td></tr>`}).join(""):empty("Belum ada surat","Tambahkan data surat untuk mulai mengelola arsip.","mail");renderIcons();
}

async function renderLetterForm(type, editIndex=null, applicationId=null){
  if(!state.klasifikasi.length) await loadKlasifikasi();
  if(type!=="masuk") await loadPengajuan();
  const isIn=type==="masuk"; const arr=isIn?state.suratMasuk:state.suratKeluar; const old=editIndex!==null?arr[editIndex]:null;
  const linkedApplication = (!isIn && (applicationId || old?.permohonanId)) ? state.pengajuanSurat.find(x=>String(x.id)===String(applicationId || old?.permohonanId) || x.kodeResi===(applicationId || old?.permohonanId) || x.id===old?.permohonanId) : null;
  const fromApplication = editIndex!==null ? Boolean(old?.kodeResiPengajuan) : Boolean(linkedApplication);
  content.innerHTML=pageHead(editIndex!==null?"Edit Surat":`Tambah ${isIn?"Surat Masuk":"Surat Keluar"}`,isIn?"Catat surat yang diterima dan simpan":"Catat surat yang diterbitkan dan simpan",
    `<div class="page-actions"><button class="btn" id="backLetters"><i data-lucide="arrow-left"></i>Kembali</button></div>`) +
    `<div class="card form-card" style="margin-top:14px"><form id="letterForm">
      <div class="form-section"><h3>Informasi Surat</h3><p>Isi data surat</p>
        ${!isIn ? `<div class="form-grid outgoing-application-grid">
          <div class="form-group full">
            <label>Asal Surat Keluar</label>
            <div class="source-options" style="display:flex;gap:24px;flex-wrap:wrap;padding:6px 0">
              <label style="display:flex;align-items:center;gap:8px;font-weight:500;cursor:pointer"><input type="radio" name="asalSurat" value="pengajuan" ${fromApplication?"checked":""} ${editIndex!==null?"disabled":""}> Dari pengajuan warga</label>
              <label style="display:flex;align-items:center;gap:8px;font-weight:500;cursor:pointer"><input type="radio" name="asalSurat" value="desa" ${!fromApplication?"checked":""} ${editIndex!==null?"disabled":""}> Surat desa (tanpa pengajuan)</label>
            </div>
          </div>
          <div class="form-group full" id="applicationSelectWrap">
            <label>Nomor Resi Pengajuan</label>
            <select
              class="form-control"
              name="permohonanId"
              id="applicationSelect"
              ${editIndex!==null?"disabled":""}
            >
              <option value="">Pilih nomor resi</option>
              ${getAvailableApplicationOptions(linkedApplication?.id || linkedApplication?.kodeResi || "")}
            </select>
            <small class="field-help">Pilih pengajuan masyarakat yang sudah berstatus Diproses.</small>
          </div>
        </div>` : ""}
        <div class="form-grid ${isIn?'incoming-info-grid':'outgoing-info-grid'}">
        <div class="form-group">
          <label>Nomor Surat</label>
          <input
            class="form-control"
            id="nomorSuratInput"
            name="nomor"
            required
            value="${old?.nomor||""}"
            placeholder="Contoh: 001/DS/IX/2026"
          >
          <small
            id="nomorSuratWarning"
            class="field-help"
            style="display:none;color:#dc2626;"
          >
            Nomor surat sudah digunakan. Silakan gunakan nomor lain.
          </small>
        </div>          <div class="form-group"><label>Tanggal Surat</label><input class="form-control" name="tanggal" type="date" required value="${(old?.tanggal||"").slice(0,10)||new Date().toISOString().slice(0,10)}"></div>
          ${isIn?`<div class="form-group"><label>Tanggal Diterima</label><input class="form-control" name="tanggalDiterima" type="date" required value="${(old?.tanggalDiterima||"").slice(0,10)||new Date().toISOString().slice(0,10)}"></div>`:""}
          <div class="form-group"><label>${isIn?"Asal / Pengirim":"Tujuan Surat"}</label><input class="form-control" name="pihak" required value="${escapeHtml(old?.pihak || linkedApplication?.namaPemohon || "")}" placeholder="${isIn?"Nama instansi / pengirim":"Nama instansi / tujuan"}"></div>
          <div class="form-group">
            <label>Jenis / Klasifikasi Surat</label>
            <select class="form-control" name="kodeKlasifikasi">
              <option value="">Pilih jenis surat</option>
              ${classificationOptions(old?.kodeKlasifikasi || linkedApplication?.kodeKlasifikasi || "")}
            </select>
            ${!isIn ? `<small class="field-help">Jika dari pengajuan, terisi otomatis dan masih bisa diganti.</small>` : ""}
          </div>
          <div class="form-group"><label>Perihal</label><input class="form-control" name="perihal" required value="${old?.perihal||""}" placeholder="Masukkan perihal surat"></div>
        </div>
      </div>
      ${isIn?`<div class="form-section incoming-archive-section"><div class="incoming-archive-grid">
          <div class="incoming-archive-main"><h3>Detail Pengarsipan</h3><p>Informasi tambahan</p>
            <div class="incoming-archive-fields"><div class="form-group"><label>Status Surat</label><select class="form-control" name="status">${["Diterima","Diproses","Selesai"].map(s=>`<option ${old?.status===s?"selected":""}>${s}</option>`).join("")}</select></div>
            <div class="form-group"><label>Keterangan</label><textarea class="form-control textarea incoming-notes" name="keterangan" placeholder="Tambahkan keterangan jika diperlukan">${old?.keterangan||""}</textarea></div></div>
          </div>
          <div class="incoming-document"><h3>Dokumen Surat</h3><p>Unggah file surat</p><input class="compact-file-input" type="file" id="fileInput" accept=".pdf,.jpg,.jpeg,.png" aria-label="Unggah dokumen surat"></div>
        </div>
      </div>`:`<div class="form-section outgoing-archive-section"><div class="incoming-archive-grid outgoing-archive-grid">
          <div class="incoming-archive-main"><h3>Detail Pengarsipan</h3><p>Informasi tambahan</p>
            <div class="form-group"><label>Keterangan</label><textarea class="form-control textarea incoming-notes" name="keterangan" placeholder="Tambahkan keterangan jika diperlukan">${old?.keterangan||""}</textarea></div>
          </div>
          <div class="incoming-document"><h3>Dokumen Surat</h3><p>Unggah file surat</p><input class="compact-file-input" type="file" id="fileInput" accept=".pdf,.jpg,.jpeg,.png" aria-label="Unggah dokumen surat"></div>
        </div>
      </div>`}
      <div class="form-actions"><button type="button" class="btn" id="cancelForm">Batal</button><button type="submit" class="btn btn-primary"><i data-lucide="save"></i>Simpan Surat</button></div>
    </form></div>`;
  renderIcons();


  const nomorInput = document.getElementById("nomorSuratInput");
  const nomorWarning = document.getElementById("nomorSuratWarning");

  let usedNumbers = [];

  const normalizeLetterNumber = value =>
    String(value || "").trim().toLowerCase();

  const validateLetterNumber = () => {
    const currentNumber = normalizeLetterNumber(nomorInput?.value);

    // Nomor lama boleh dipertahankan ketika mengedit surat.
    const unchangedNumber =
      editIndex !== null &&
      currentNumber === normalizeLetterNumber(old?.nomor);

    const duplicate = currentNumber !== "" &&
      !unchangedNumber &&
      usedNumbers.some(
        x => normalizeLetterNumber(x.nomor) === currentNumber
      );

    if (nomorWarning) {
      nomorWarning.style.display = duplicate ? "block" : "none";
    }

    nomorInput?.setCustomValidity(
      duplicate
        ? "Nomor surat sudah digunakan. Silakan gunakan nomor lain."
        : ""
    );

    return !duplicate;
  };

  // Ambil semua nomor yang sudah tercatat di Arsip.
  const usedNumbersPromise = (async () => {
    try {
      const response = await apiFetch(`${API_ADMIN_URL}/nomor-surat`);
      const hasil = await response.json();

      if (!response.ok) {
        throw new Error(hasil.message || "Gagal memeriksa nomor surat");
      }

      usedNumbers = Array.isArray(hasil.data) ? hasil.data : [];

      // Periksa kembali jika pengguna sudah mengetik.
      validateLetterNumber();

    } catch (error) {
      console.warn("Gagal memuat daftar nomor surat:", error);
    }
  })();

  nomorInput?.addEventListener("input", validateLetterNumber);

  document.getElementById("backLetters").onclick=()=>renderLetterPage(type); document.getElementById("cancelForm").onclick=()=>renderLetterPage(type);
  if(!isIn){
    const form=document.getElementById("letterForm");
    const select=document.getElementById("applicationSelect");
    const wrap=document.getElementById("applicationSelectWrap");
    const klasSelect=form.querySelector('select[name="kodeKlasifikasi"]');
    const tujuanInput=form.querySelector('input[name="pihak"]');
    const isFromApplication=()=>form.querySelector('input[name="asalSurat"]:checked')?.value==="pengajuan";
    const toggleSource=()=>{
      const yes=isFromApplication();
      if(wrap) wrap.style.display=yes?"":"none";
      if(select && editIndex===null){ select.required=yes; if(!yes) select.value=""; }
    };
    // Pilih pengajuan -> jenis surat dan tujuan terisi otomatis (jenis surat tetap bisa diganti).
    const fillFromApplication=()=>{
      const app=state.pengajuanSurat.find(x=>String(x.id)===String(select.value) || x.kodeResi===select.value);
      if(!app) return;
      if(klasSelect && app.kodeKlasifikasi) klasSelect.value=app.kodeKlasifikasi;
      if(tujuanInput && !tujuanInput.value) tujuanInput.value=app.namaPemohon || "";
    };
    form.querySelectorAll('input[name="asalSurat"]').forEach(r=>r.addEventListener("change",toggleSource));
    if(select) select.addEventListener("change",fillFromApplication);
    toggleSource();
  }

  document.getElementById("letterForm").onsubmit = async e => {
    e.preventDefault();

    await usedNumbersPromise; // Pastikan daftar nomor sudah dimuat sebelum validasi.

    if(!validateLetterNumber()){
      toast("Nomor surat sudah digunakan. Silakan gunakan nomor lain.");
      nomorInput?.focus();
      return;
    }

    const fd = new FormData(e.target),
    file=document.getElementById("fileInput").files[0];
    const item = Object.fromEntries(fd.entries());

    const klas = state.klasifikasi.find(
      k => k.kode === item.kodeKlasifikasi
    );

    item.kategori = klas?.nama || old?.kategori || "";
    item.fileName = file ? file.name : (old?.fileName || "");
    item.fileData = old?.fileData || "";
    if (isIn) {
      item.id = old?.id || Date.now();
    }
    if(!isIn){
      const fromApp = editIndex !== null
        ? Boolean(old.kodeResiPengajuan)
        : item.asalSurat === "pengajuan";

      if (fromApp) {
        const nomorRegistrasi = editIndex !== null ? old.kodeResiPengajuan : item.permohonanId;
        const linked = state.pengajuanSurat.find(
          x =>
            String(x.id) === String(nomorRegistrasi) ||
            x.kodeResi === nomorRegistrasi
        );

        if (!linked && editIndex === null) {
          toast("Pilih nomor resi pengajuan terlebih dahulu.");
          return;
        }

        item.permohonanId = linked ? (linked.id || linked.kodeResi) : nomorRegistrasi;
        item.kodeResiPengajuan = linked ? (linked.kodeResi || linked.id) : nomorRegistrasi;
      } else {
        delete item.permohonanId;
        item.kodeResiPengajuan = null;
      }

      if (!state.klasifikasi.length) await loadKlasifikasi();
      item.kategori = state.klasifikasi.find(k => k.kode === item.kodeKlasifikasi)?.nama || "";

      delete item.asalSurat;
      delete item.untukPengajuan;
      delete item.status;
    }

    const finish = async () => {
      try {
        if (!isIn) {
          const url = editIndex !== null
            ? `${API_ADMIN_URL}/surat-keluar/${encodeURIComponent(old.kodeResiPengajuan || old.id)}`
            : `${API_ADMIN_URL}/surat-keluar`;

          const response = await apiFetch(url, {
            method: editIndex !== null ? "PUT" : "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify(item)
          });

          const hasil = await response.json();

          if (!response.ok) {
            throw new Error(hasil.message || "Gagal menyimpan surat keluar");
          }

          // Perbarui status pengajuan setelah surat berhasil disimpan.
          if (editIndex === null && item.permohonanId) {
            const statusResponse = await apiFetch(
              `${API_ADMIN_URL}/admin/${encodeURIComponent(item.permohonanId)}/status`,
              {
                method: "PATCH",
                headers: {
                  "Content-Type": "application/json"
                },
                body: JSON.stringify({
                  status: "Selesai"
                })
              }
            );

            const statusHasil = await statusResponse.json();

            if (!statusResponse.ok) {
              throw new Error(
                statusHasil.message || "Surat tersimpan, tetapi status pengajuan gagal diperbarui"
              );
            }
          }

          await renderLetterPage("keluar");

        } else {
          const url = editIndex !== null
            ? `${API_ADMIN_URL}/surat-masuk/${encodeURIComponent(old.id)}`
            : `${API_ADMIN_URL}/surat-masuk`;

          const response = await apiFetch(url, {
            method: editIndex !== null ? "PUT" : "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify(item)
          });

          const hasil = await response.json();

          if (!response.ok) {
            throw new Error(
              hasil.message || "Gagal menyimpan surat masuk"
            );
          }

          await renderLetterPage("masuk");
        }

        toast(
          editIndex !== null
            ? "Surat berhasil diperbarui"
            : "Surat berhasil disimpan"
        );

      } catch (error) {
        toast(error.message || "Tidak dapat terhubung ke server");
      }
    };
    if(file){const reader=new FileReader();reader.onload=()=>{item.fileData=reader.result;finish()};reader.readAsDataURL(file)}else finish();
  };
}

function formatDate(v) {
  if (!v) return "—";

  let date;

  if (v instanceof Date) {
    date = v;
  } else {
    // Ambil bagian tanggal saja jika backend mengirim timestamp
    const datePart = String(v).slice(0, 10);
    const match = datePart.match(/^(\d{4})-(\d{2})-(\d{2})$/);

    if (!match) return "—";

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    date = new Date(year, month - 1, day);

    // Pastikan tanggal benar-benar valid
    if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return "—";
    }
  }

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(date);
}

// Backend mengirim tanggal sebagai "2026-12-20T00:00:00.000Z", jadi ambil 10 karakter pertama saja.
function toLocalDate(v){
  const d=new Date(String(v).slice(0,10)+"T00:00:00");
  return isNaN(d) ? null : d;
}
function formatDetailDateLong(v){
  const d=v?toLocalDate(v):null;
  return d?new Intl.DateTimeFormat("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(d):"—";
}
function formatDateSlash(v){
  const d=v?toLocalDate(v):null;
  if(!d) return "—";
  return [String(d.getDate()).padStart(2,"0"),String(d.getMonth()+1).padStart(2,"0"),d.getFullYear()].join("/");
}

window.deleteLetter = async (type, i) => {
  const arr = type === "masuk"
    ? state.suratMasuk
    : state.suratKeluar;

  if (!confirm("Hapus data surat ini?")) return;

  const item = arr[i];
  if (!item) return;

  // Surat masuk dan surat keluar sama-sama dihapus di server, bukan hanya di tampilan.
  const url = type === "keluar"
    ? `${API_ADMIN_URL}/surat-keluar/${encodeURIComponent(item.kodeResiPengajuan || item.id)}`
    : `${API_ADMIN_URL}/surat-masuk/${encodeURIComponent(item.id)}`;

  try {
    const response = await apiFetch(url, { method: "DELETE" });
    const hasil = await response.json();

    if (!response.ok) {
      throw new Error(hasil.message || `Gagal menghapus surat ${type}`);
    }

    await renderLetterPage(type);
    toast("Data surat berhasil dihapus");

  } catch (error) {
    toast(error.message || "Tidak dapat terhubung ke server");
  }
};

window.editLetter=(type,i)=>renderLetterForm(type,i);

window.viewLetter=(type,i)=>{
  const isIn=type==="masuk",x=(isIn?state.suratMasuk:state.suratKeluar)[i],k=getKlasifikasi(x);
  content.innerHTML=pageHead("Detail Surat",`Informasi lengkap ${isIn?"surat masuk":"surat keluar"}`,`<div class="page-actions"><button class="btn" id="backDetail"><i data-lucide="arrow-left"></i>Kembali</button><button class="btn btn-primary" id="editDetail"><i data-lucide="pencil"></i>Edit Surat</button></div>`) +
  `<div class="detail-grid"><div class="card detail-card"><div class="detail-header"><span class="highlight-number letter-number-detail">${escapeHtml(x.nomor)}</span>${isIn?`<span class="status-badge ${statusClass(x.status||"Diterima")}">${escapeHtml(x.status||"Diterima")}</span>`:""}</div><div class="detail-list">
  <div><span>Jenis / Klasifikasi</span><strong>${escapeHtml(k.kode)} ${escapeHtml(k.nama)}</strong></div>
  <div><span>Tanggal Surat</span><strong class="detail-date"><span>${formatDetailDateLong(x.tanggal)}</span><small>${formatDateSlash(x.tanggal)}</small></strong></div>
  ${isIn?`<div><span>Tanggal Diterima</span><strong class="detail-date"><span>${formatDetailDateLong(x.tanggalDiterima||x.tanggal)}</span><small>${formatDateSlash(x.tanggalDiterima||x.tanggal)}</small></strong></div>`:""}
  <div><span>${isIn?"Asal / Pengirim":"Tujuan Surat"}</span><strong>${escapeHtml(x.pihak)}</strong></div><div><span>Perihal</span><strong>${escapeHtml(x.perihal)}</strong></div><div><span>Keterangan</span><strong>${escapeHtml(x.keterangan||"—")}</strong></div></div></div><div class="card detail-card document-preview"><h3>Dokumen Surat</h3>${x.fileData?`<iframe src="${x.fileData}" title="Preview dokumen"></iframe><a class="btn btn-primary" href="${x.fileData}" download="${escapeHtml(x.fileName||"dokumen")}"><i data-lucide="download"></i>Download Dokumen</a>`:empty("Dokumen belum tersedia","Belum ada file yang diunggah.","file-text")}</div></div>`;
  document.getElementById("backDetail").onclick=()=>renderLetterPage(type);document.getElementById("editDetail").onclick=()=>renderLetterForm(type,i);renderIcons();
}


function getArchiveRows(){
  return (state.arsip || []).map(x => ({
    ...x,
    jenis: x.jenis || (x.sumber === "Masuk" ? "Surat Masuk" : "Surat Keluar"),
    sumber: x.sumber,
    archiveDate: x.tanggalArsip
      ? String(x.tanggalArsip).slice(0, 10)
      : (x.tanggal || ""),
    archiveType: x.sumber === "Masuk" ? "masuk" : "keluar",
    archiveIndex: x.idArsip || x.id
  }));
}

function getAvailableApplications(selectedId=""){
  return state.pengajuanSurat.filter(x =>
    x.status === "Diproses" ||
    String(x.id) === String(selectedId) ||
    String(x.kodeResi) === String(selectedId)
  );
}

function getAvailableApplicationOptions(selectedId=""){
  return getAvailableApplications(selectedId).map(x=>{
    const id = String(x.id);

    return `<option value="${escapeHtml(id)}" ${String(selectedId)===id || String(selectedId)===String(x.kodeResi)?"selected":""}>
      ${escapeHtml(x.kodeResi)} — ${escapeHtml(x.namaPemohon)} — ${escapeHtml(x.jenisSurat||"")}
    </option>`;
  }).join("");
}
function applicationStatusClass(status){
  return ({'Menunggu Verifikasi':'status-waiting','Diproses':'status-processing','Selesai':'status-success','Ditolak':'status-rejected'})[status] || 'status-waiting';
}

async function renderPengajuanSurat(){
  content.innerHTML=pageHead("Daftar Pengajuan Surat","Kelola permohonan surat ",
    `<div class="page-actions"><span class="module-note"><i data-lucide="info"></i>Status pengajuan berubah berdasarkan proses verifikasi dan pembuatan Surat Keluar.</span></div>`) +
    `<div class="card table-card">
      <div class="table-toolbar application-toolbar">
        <div class="filter-control"><label>FILTER STATUS</label>
          <select id="applicationStatusFilter"><option value="">Semua Status</option><option>Menunggu Verifikasi</option><option>Diproses</option><option>Selesai</option><option>Ditolak</option></select>
        </div>
        <div class="filter-control"><label>DARI TANGGAL</label><input id="applicationDateFrom" type="date" title="Tanggal pengajuan mulai"></div>
        <div class="filter-control"><label>SAMPAI TANGGAL</label><input id="applicationDateTo" type="date" title="Tanggal pengajuan sampai"></div>
        <div class="filter-actions"><span>AKSI</span><div><button class="btn btn-soft-blue" id="resetApplicationFilter"><i data-lucide="rotate-ccw"></i>Reset</button></div></div>
      </div>
      <div class="table-wrap"><table class="data-table"><thead><tr>
        <th>KODE RESI</th><th>PEMOHON</th><th>JENIS SURAT</th><th>TANGGAL PENGAJUAN</th><th>STATUS</th><th>AKSI</th>
      </tr></thead><tbody id="applicationRows"></tbody></table></div>
    </div>`;

  const tbody = document.getElementById("applicationRows");

  try {
    const response = await apiFetch(API_ADMIN_URL);
    const hasil = await response.json();

    if (!response.ok) {
      throw new Error(hasil.message || "Gagal mengambil data pengajuan");
    }

    state.pengajuanSurat = hasil.data.map(x => ({
      ...x,
      id: x.nomorPengajuan,
      kodeResi: x.nomorPengajuan,
      namaPemohon: x.nama,
      tanggalPengajuan: x.tanggalPengajuan?.slice(0, 10) || ""
    }));

  } catch (error) {
    tbody.innerHTML = `<tr><td colspan="6">${escapeHtml(error.message || "Gagal mengambil data dari server")}</td></tr>`;
    renderIcons();
    return;
  }

  const filter=()=>{
    const status=document.getElementById("applicationStatusFilter")?.value||"";
    const from=document.getElementById("applicationDateFrom")?.value||"";
    const to=document.getElementById("applicationDateTo")?.value||"";
    const q=(state.globalQuery||"").toLowerCase().trim();

    const filtered=state.pengajuanSurat.filter(x=>{
      const text=`${x.kodeResi||""} ${x.namaPemohon||""} ${x.nik||""} ${x.noHp||""} ${x.jenisSurat||""} ${x.status||""}`.toLowerCase();
      const date=x.tanggalPengajuan||"";
      return text.includes(q)&&(!status||x.status===status)&&(!from||date>=from)&&(!to||date<=to);
    });

    tbody.innerHTML=filtered.length?filtered.map(x=>{
      const i=state.pengajuanSurat.indexOf(x);
      return `<tr>
        <td><span class="highlight-number">${escapeHtml(x.kodeResi||"—")}</span></td>
        <td><strong>${escapeHtml(x.namaPemohon||"—")}</strong><small class="table-subtext">${escapeHtml(x.noHp||"")}</small></td>
        <td>${escapeHtml(x.jenisSurat||"—")}</td>
        <td>${formatDate(x.tanggalPengajuan||"")}</td>
        <td><span class="status-badge ${applicationStatusClass(x.status)}">${escapeHtml(x.status||"—")}</span></td>
        <td><div class="row-actions">${applicationActions(x,i)}</div></td>
      </tr>`;
    }).join(""):empty("Belum ada pengajuan","Pengajuan surat dari warga akan tampil di halaman ini.","file-check-2");

    renderIcons();
  };

  ["applicationStatusFilter","applicationDateFrom","applicationDateTo"].forEach(id=>{
    const el=document.getElementById(id);
    if(el) el.addEventListener(el.tagName==="SELECT"?"change":"input",filter);
  });

  document.getElementById("resetApplicationFilter").onclick=()=>{
    document.getElementById("applicationStatusFilter").value="";
    document.getElementById("applicationDateFrom").value="";
    document.getElementById("applicationDateTo").value="";
    filter();
  };

  filter();
}

function applicationActions(x,i){
  const view=`<button class="small-btn view-action" onclick="viewPengajuan(${i})"><i data-lucide="eye"></i>Lihat</button>`;
  if(x.status==="Menunggu Verifikasi"){
    return `${view}<button class="small-btn edit-action" onclick="verifyPengajuan(${i})"><i data-lucide="badge-check"></i>Verifikasi</button><button class="small-btn delete-action" onclick="rejectPengajuan(${i})"><i data-lucide="x-circle"></i>Tolak</button>`;
  }
  if(x.status==="Diproses"){
    return `${view}<button class="small-btn edit-action" onclick="goToSuratKeluarForPengajuan(${i})"><i data-lucide="file-output"></i>Buat Surat Keluar</button><button class="small-btn delete-action" onclick="cancelPengajuan(${i})"><i data-lucide="undo-2"></i>Batalkan</button>`;
  }
  return view;
}


window.verifyPengajuan = async (i) => {
  const x = state.pengajuanSurat[i];
  if (!x) return;

  try {
    const response = await apiFetch(
      `${API_ADMIN_URL}/admin/${encodeURIComponent(x.nomorPengajuan)}/status`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          status: "Diproses"
        })
      }
    );

    const hasil = await response.json();

    if (!response.ok) {
      throw new Error(hasil.message || "Gagal memperbarui status");
    }

    await renderPengajuanSurat();
    toast("Pengajuan berhasil diverifikasi dan masuk ke proses");
  } catch (error) {
    toast(error.message || "Tidak dapat terhubung ke server");
  }
};


window.rejectPengajuan = (i) => {
  const x = state.pengajuanSurat[i];
  if (!x) return;

  showApplicationModal(
    "Tolak Pengajuan Surat",
    `Tolak pengajuan ${escapeHtml(x.nomorPengajuan)}?`,
    true,
    async (reason) => {
      try {
        const response = await apiFetch(
          `${API_ADMIN_URL}/admin/${encodeURIComponent(x.nomorPengajuan)}/status`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              status: "Ditolak",
              alasanPenolakan: reason
            })
          }
        );

        const hasil = await response.json();

        if (!response.ok) {
          throw new Error(hasil.message || "Gagal menolak pengajuan");
        }

        await renderPengajuanSurat();
        toast("Pengajuan berhasil ditolak");
      } catch (error) {
        toast(error.message || "Tidak dapat terhubung ke server");
      }
    }
  );
};


window.cancelPengajuan = (i) => {
  const x = state.pengajuanSurat[i];
  if (!x) return;

  showApplicationModal(
    "Batalkan proses pengajuan?",
    "Pengajuan akan dikembalikan ke status Menunggu Verifikasi.",
    false,
    async () => {
      try {
        const response = await apiFetch(
          `${API_ADMIN_URL}/admin/${encodeURIComponent(x.nomorPengajuan)}/status`,
          {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              status: "Menunggu Verifikasi"
            })
          }
        );

        const hasil = await response.json();

        if (!response.ok) {
          throw new Error(hasil.message || "Gagal membatalkan proses");
        }

        await renderPengajuanSurat();
        toast("Pengajuan dikembalikan ke Menunggu Verifikasi");
      } catch (error) {
        toast(error.message || "Tidak dapat terhubung ke server");
      }
    }
  );
};


function showApplicationModal(title,body,withReason,onConfirm){
  const old=document.getElementById("applicationModal"); if(old)old.remove();
  const modal=document.createElement("div"); modal.className="modal-backdrop"; modal.id="applicationModal";
  modal.innerHTML=`<div class="modal-card">
    <button class="modal-close" id="closeApplicationModal"><i data-lucide="x"></i></button>
    <h3>${title}</h3><p>${body}</p>
    ${withReason?`<div class="form-group"><label>Alasan Penolakan</label><textarea id="applicationRejectReason" class="form-control textarea" placeholder="Masukkan alasan penolakan" required></textarea></div>`:""}
    <div class="modal-actions"><button class="btn" id="cancelApplicationModal">Batal</button><button class="btn btn-primary" id="confirmApplicationModal">${withReason?"Tolak Pengajuan":"Batalkan Proses"}</button></div>
  </div>`;
  document.body.appendChild(modal); renderIcons();
  const close=()=>modal.remove();
  document.getElementById("closeApplicationModal").onclick=close; document.getElementById("cancelApplicationModal").onclick=close;
  document.getElementById("confirmApplicationModal").onclick=()=>{
    const reason=document.getElementById("applicationRejectReason")?.value.trim()||"";
    if(withReason&&!reason){toast("Alasan penolakan wajib diisi");return}
    close(); onConfirm(reason);
  };
}
window.goToSuratKeluarForPengajuan=(i)=>{
  const x=state.pengajuanSurat[i]; if(!x)return;
  state.globalQuery=""; if(globalSearch)globalSearch.value="";
  state.page="surat-keluar"; renderLetterForm("keluar",null,x.id); updateNav(); renderIcons();
};
// Dokumen pendukung pengajuan warga: isi file diambil dari detail pengajuan saat dibutuhkan,
// supaya daftar pengajuan tetap ringan.
async function getDokumenPengajuan(x){
  if(x.fileData) return x.fileData;
  const response=await apiFetch(`${API_ADMIN_URL}/admin/${encodeURIComponent(x.nomorPengajuan)}`);
  const hasil=await response.json();
  if(!response.ok) throw new Error(hasil.message||"Dokumen gagal diambil");
  x.fileData=hasil.data?.fileData||"";
  if(!x.fileData) throw new Error("Dokumen pendukung tidak ditemukan");
  return x.fileData;
}
function dataUrlToBlobUrl(dataUrl){
  const [head,body]=dataUrl.split(",");
  const type=(head.match(/^data:([^;]+)/)||[])[1]||"application/octet-stream";
  const bin=atob(body),bytes=new Uint8Array(bin.length);
  for(let k=0;k<bin.length;k++) bytes[k]=bin.charCodeAt(k);
  return URL.createObjectURL(new Blob([bytes],{type}));
}
window.viewPengajuan=(i)=>{
  const x=state.pengajuanSurat[i]; if(!x)return;
  const klas=state.klasifikasi.find(k=>k.kode===x.kodeKlasifikasi);
  content.innerHTML=pageHead("Detail Pengajuan Surat","Informasi lengkap permohonan surat warga.",
    `<div class="page-actions"><button class="btn" id="backApplications"><i data-lucide="arrow-left"></i>Kembali</button></div>`) +
    `<div class="detail-grid">
      <div class="card detail-card"><div class="detail-header"><span class="highlight-number">${escapeHtml(x.kodeResi||"—")}</span><span class="status-badge ${applicationStatusClass(x.status)}">${escapeHtml(x.status||"—")}</span></div>
      <div class="detail-list">
        <div><span>Nama Pemohon</span><strong>${escapeHtml(x.namaPemohon||"—")}</strong></div>
        <div><span>NIK</span><strong>${escapeHtml(x.nik||"—")}</strong></div>
        <div><span>No. HP/WhatsApp</span><strong>${escapeHtml(x.noHp||"—")}</strong></div>
        <div><span>Jenis Surat</span><strong>${escapeHtml(x.jenisSurat||klas?.nama||"—")}</strong></div>
        <div><span>Tanggal Pengajuan</span><strong>${formatDetailDateLong(x.tanggalPengajuan||"")}</strong></div>
        <div><span>Keperluan / Keterangan</span><strong>${escapeHtml(x.keperluan||"—")}</strong></div>
        ${x.alasanPenolakan?`<div><span>Alasan Penolakan</span><strong class="danger-text">${escapeHtml(x.alasanPenolakan)}</strong></div>`:""}
      </div></div>
      <div style="display:grid;gap:14px;align-content:start">
        <div class="card detail-card document-preview" id="dokumenPengajuanCard">
          <h3>Dokumen Pendukung</h3>
          ${x.fileName
            ? `<p class="file-name">Memuat dokumen ${escapeHtml(x.fileName)}...</p>`
            : empty("Tidak ada dokumen pendukung","Warga tidak mengunggah dokumen pada pengajuan ini.","file-text")}
        </div>
        <div class="card detail-card"><div class="card-title"><div><h3>Riwayat Proses</h3><p>Perubahan status pengajuan.</p></div></div>
          <div class="timeline">${applicationTimeline(x)}</div>
        </div>
      </div>
    </div>`;
  document.getElementById("backApplications").onclick=renderPengajuanSurat; renderIcons();
  if(x.fileName) tampilkanDokumenPengajuan(x);
};
// Pratinjau dan tombol download dokumen pendukung, sama seperti kartu Dokumen Surat di detail surat masuk/keluar.
async function tampilkanDokumenPengajuan(x){
  try{
    const dataUrl=await getDokumenPengajuan(x);
    if(!x.fileUrl) x.fileUrl=dataUrlToBlobUrl(dataUrl);
    const card=document.getElementById("dokumenPengajuanCard"); if(!card) return;
    card.innerHTML=`<h3>Dokumen Pendukung</h3>
      <p style="margin:-6px 0 12px;font-size:13px;color:var(--muted,#6b7280);word-break:break-all">${escapeHtml(x.fileName)}</p>
      <iframe src="${x.fileUrl}" title="Preview dokumen pendukung"></iframe>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
        <a class="btn" href="${x.fileUrl}" target="_blank" rel="noopener"><i data-lucide="eye"></i>Lihat</a>
        <a class="btn btn-primary" href="${x.fileUrl}" download="${escapeHtml(x.fileName||"dokumen-pendukung")}">
          <i data-lucide="download"></i>Download Dokumen
        </a>
      </div>`;
    renderIcons();
  }catch(error){
    const card=document.getElementById("dokumenPengajuanCard"); if(!card) return;
    card.innerHTML=`<h3>Dokumen Pendukung</h3>`+empty("Dokumen gagal dimuat",escapeHtml(error.message||"Coba buka ulang halaman ini."),"file-text");
    renderIcons();
  }
}
function applicationTimeline(x){
  const steps=[["Menunggu Verifikasi",x.tanggalPengajuan],["Diproses",x.tanggalVerifikasi],["Selesai",x.tanggalSelesai],["Ditolak",x.tanggalDitolak]];
  return steps.filter((s,i)=>s[1] || s[0]==="Menunggu Verifikasi").map(s=>`<div class="timeline-item ${s[0]===x.status?"current":""}"><span></span><div><strong>${s[0]}</strong><small>${s[1]?formatDate(s[1]):"Belum tercatat"}</small></div></div>`).join("");
}

async function renderArchive(){
  try {
    const response = await apiFetch(`${API_ADMIN_URL}/arsip`);
    const hasil = await response.json();

    if (!response.ok) {
      throw new Error(hasil.message || "Gagal mengambil data arsip");
    }

    state.arsip = hasil.data || [];
    await loadKlasifikasi();

  } catch (error) {
    toast(error.message || "Tidak dapat mengambil data arsip");
    return;
  }

  content.innerHTML=pageHead("Arsip Dokumen","Gabungan arsip Surat Masuk dan Surat Keluar. Data hanya untuk melihat dan mengunduh dokumen.",
    `<div class="page-actions"><button class="btn btn-soft-blue" id="resetArchive"><i data-lucide="rotate-ccw"></i>Reset Filter</button></div>`) +
    `<div class="card table-card">
      <div class="table-toolbar letter-toolbar archive-toolbar">
        <div class="filter-control">
          <label for="archiveDateFrom">DARI TANGGAL</label>
          <input id="archiveDateFrom" type="date" title="Tanggal mulai">
        </div>
        <div class="filter-control">
          <label for="archiveDateTo">SAMPAI TANGGAL</label>
          <input id="archiveDateTo" type="date" title="Tanggal akhir">
        </div>
        <div class="filter-control">
          <label for="archiveJenis">JENIS SURAT</label>
          <select id="archiveJenis">
            <option value="">Semua Jenis Surat</option>
            ${classificationOptions()}
          </select>
        </div>
        <div class="filter-control">
          <label for="archiveSumber">SUMBER</label>
          <select id="archiveSumber">
            <option value="">Semua Sumber</option>
            <option value="Masuk">Surat Masuk</option>
            <option value="Keluar">Surat Keluar</option>
          </select>
        </div>
      </div>
      <div class="archive-note"><i data-lucide="info"></i><span>Untuk mengubah data, kembali ke halaman <strong>Surat Masuk</strong> atau <strong>Surat Keluar</strong>.</span></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr>
            <th>NO. SURAT</th><th>JENIS</th><th>TANGGAL</th><th>PIHAK</th><th>PERIHAL</th><th>NO. KLASIFIKASI</th><th>AKSI</th>
          </tr></thead>
          <tbody id="archiveRows"></tbody>
        </table>
      </div>
    </div>`;

  const filter=()=>renderArchiveRows();
  ["archiveDateFrom","archiveDateTo","archiveJenis","archiveSumber"].forEach(id=>{
    const el=document.getElementById(id);
    el.addEventListener(el.tagName==="SELECT"?"change":"input",filter);
  });

  document.getElementById("resetArchive").onclick=()=>{
    document.getElementById("archiveDateFrom").value="";
    document.getElementById("archiveDateTo").value="";
    document.getElementById("archiveJenis").value="";
    document.getElementById("archiveSumber").value="";
    state.globalQuery="";
    if(globalSearch) globalSearch.value="";
    renderArchiveRows();
  };

  renderArchiveRows();
}

function renderArchiveRows(){
  const rows= getArchiveRows();
  const q=(state.globalQuery || "").toLowerCase().trim();
  const from=document.getElementById("archiveDateFrom")?.value||"";
  const to=document.getElementById("archiveDateTo")?.value||"";
  const jenis=document.getElementById("archiveJenis")?.value||"";
  const sumber=document.getElementById("archiveSumber")?.value||"";

  const filtered=rows.filter(x=>{
    const k=getKlasifikasi(x);
    const text=`${x.nomor||""} ${x.pihak||""} ${x.perihal||""} ${x.kategori||""} ${x.fileName||""} ${k.kode||""} ${k.nama||""} ${x.jenis||""}`.toLowerCase();
    return (!q||text.includes(q)) &&
      (!from||x.archiveDate>=from) &&
      (!to||x.archiveDate<=to) &&
      (!jenis||k.kode===jenis) &&
      (!sumber||x.sumber===sumber);
  }).sort((a,b)=>(b.archiveDate||"").localeCompare(a.archiveDate||""));

  const tbody=document.getElementById("archiveRows");
  if(!tbody)return;
  tbody.innerHTML=filtered.length ? filtered.map(x=>{
    const k=getKlasifikasi(x);
    return `<tr>
      <td><strong>${escapeHtml(x.nomor||"—")}</strong></td>
      <td><span class="archive-source ${x.sumber==="Masuk"?"incoming":"outgoing"}">${escapeHtml(x.jenis)}</span></td>
      <td>${formatDate(x.archiveDate)}</td>
      <td>${escapeHtml(x.pihak||"—")}</td>
      <td>${escapeHtml(x.perihal||"—")}</td>
      <td><span class="highlight-classification"><strong>${escapeHtml(k.kode||"—")}</strong><small>${escapeHtml(k.nama||"—")}</small></span></td>
      <td><div class="row-actions"><button class="small-btn view-action" onclick="viewArchiveLetter('${x.archiveType}',${x.archiveIndex})"><i data-lucide="eye"></i>Lihat Detail</button></div></td>
    </tr>`;
  }).join("") : `<tr><td colspan="7">${empty("Arsip tidak ditemukan","Coba ubah kata pencarian atau filter yang digunakan.","folder-search")}</td></tr>`;
  renderIcons();
}

function renderArchiveDetail(type, id){
  const x = (state.arsip || []).find(
    item => String(item.idArsip || item.id) === String(id)
  );

  if (!x) {
    toast("Data arsip tidak ditemukan");
    return renderArchive();
  }

  const isIn = x.sumber === "Masuk";
  const k = getKlasifikasi(x);
  const archiveDate = String(
    x.tanggal || x.tanggalArsip || ""
  ).slice(0, 10);

  const validArchiveDate =
    /^\d{4}-\d{2}-\d{2}$/.test(archiveDate) &&
    !Number.isNaN(Date.parse(archiveDate));

  const safeArchiveDate = validArchiveDate ? archiveDate : "";

  content.innerHTML = pageHead(
    "Detail Arsip",
    `Informasi lengkap ${isIn ? "surat masuk" : "surat keluar"}.`,
    `<div class="page-actions"><button class="btn" id="backArchive"><i data-lucide="arrow-left"></i>Kembali ke Arsip</button></div>`
  ) +
  `<div class="detail-grid">
    <div class="card detail-card">
      <div class="detail-header">
        <span class="highlight-number letter-number-detail">${escapeHtml(x.nomor || "—")}</span>
      </div>
      <div class="detail-list">
        <div><span>Sumber Arsip</span><strong>${isIn ? "Surat Masuk" : "Surat Keluar"}</strong></div>
        <div><span>Jenis / Klasifikasi</span><strong>${escapeHtml(k.kode || "—")} ${escapeHtml(k.nama || "—")}</strong></div>
        <div>
          <span>Tanggal Surat</span>
          <strong class="detail-date">
            <span>${formatDetailDateLong(safeArchiveDate)}</span>
            <small>${safeArchiveDate ? formatDateSlash(safeArchiveDate) : ""}</small>
          </strong>
        </div>
        <div><span>${isIn ? "Asal / Pengirim" : "Tujuan Surat"}</span><strong>${escapeHtml(x.pihak || "—")}</strong></div>
        <div><span>Perihal</span><strong>${escapeHtml(x.perihal || "—")}</strong></div>
        <div><span>Keterangan</span><strong>${escapeHtml(x.keterangan || "—")}</strong></div>
      </div>
    </div>

    <div class="card detail-card document-preview">
      <h3>Dokumen Surat</h3>
      ${x.fileData
        ? `<iframe src="${x.fileData}" title="Preview dokumen"></iframe>
           <a class="btn btn-primary" href="${x.fileData}" download="${escapeHtml(x.fileName || "dokumen")}">
             <i data-lucide="download"></i>Download Dokumen
           </a>`
        : empty("Dokumen belum tersedia", x.fileName ? `Nama file: ${escapeHtml(x.fileName)}` : "Belum ada file yang diunggah.", "file-text")}
    </div>
  </div>
  <div class="archive-edit-note">
    <i data-lucide="info"></i>
    <span>Tidak ada Edit/Hapus di halaman Arsip. Jika data perlu diubah, kembali ke halaman Surat ${isIn ? "Masuk" : "Keluar"}.</span>
  </div>`;

  document.getElementById("backArchive").onclick = () => go("arsip");
  renderIcons();
}

function viewArchiveLetter(type,index){ renderArchiveDetail(type,index); }

async function renderNumbers() {
  try {
    const response = await apiFetch(`${API_ADMIN_URL}/nomor-surat`);
    const hasil = await response.json();

    if (!response.ok) {
      throw new Error(hasil.message || "Gagal mengambil daftar nomor surat");
    }

    const q = (state.globalQuery || "").toLowerCase().trim();

    const rows = hasil.data
      .filter(x =>
        !q ||
        `${x.nomor || ""} ${x.perihal || ""} ${x.pihak || ""}`
          .toLowerCase()
          .includes(q)
      )
      .sort((a, b) =>
        (b.tanggalDigunakan || "").localeCompare(a.tanggalDigunakan || "")
      );

    content.innerHTML = pageHead(
      "Nomor Surat",
      "Daftar nomor surat keluar yang sudah pernah digunakan"
    ) +
      `<div class="card table-card">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>NO. SURAT</th>
                <th>TANGGAL DIGUNAKAN</th>
              </tr>
            </thead>
            <tbody>
              ${rows.length ? rows.map(x => `
                <tr>
                  <td><span class="letter-number-text">${escapeHtml(x.nomor || "—")}</span></td>
                  <td>${formatDate(x.tanggalDigunakan?.slice(0, 10))}</td>
                </tr>
              `).join("") :
              `<tr><td colspan="2">${empty(
                q ? "Nomor surat tidak ditemukan" : "Belum ada nomor surat",
                q ? "Coba ubah kata pencarian." : "Data akan muncul otomatis setelah Surat Keluar diinput.",
                "hash"
              )}</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;

    renderIcons();

  } catch (error) {
    toast(error.message || "Tidak dapat terhubung ke server");
  }
}

function renderHistory(){renderSimple("Riwayat Arsip","Riwayat data surat dan dokumen yang pernah dikelola.","history")}
function renderSimple(title,desc,icon){
  const q=(state.globalQuery||"").toLowerCase().trim();
  const all=[...state.suratMasuk,...state.suratKeluar]
    .sort((a,b)=>(b.tanggal||"").localeCompare(a.tanggal||""))
    .filter(x=>!q || `${x.nomor||""} ${x.perihal||""} ${x.pihak||""}`.toLowerCase().includes(q));
  content.innerHTML=pageHead(title,desc)+`<div class="simple-list">${all.length?all.map(x=>`<div class="list-row"><div><strong>${escapeHtml(x.nomor)}</strong><span>${escapeHtml(x.perihal)} · ${escapeHtml(x.pihak)}</span></div><span>${formatDate(x.tanggal)}</span></div>`).join(""):`<div class="card">${empty(q?"Nomor surat tidak ditemukan":"Belum ada data",q?"Coba ubah kata pencarian.":"Data akan muncul setelah surat ditambahkan.",icon)}</div>`}</div>`;
}
async function renderClassification(){
  try {
    const response = await apiFetch(`${API_ADMIN_URL}/klasifikasi`);
    const hasil = await response.json();

    if (!response.ok) {
      throw new Error(hasil.message || "Gagal mengambil data klasifikasi");
    }

    state.klasifikasi = hasil.data;

    const q = (state.globalQuery || "").toLowerCase().trim();
    const rows = q
      ? state.klasifikasi.filter(k =>
          `${k.kode || ""} ${k.nama || ""} ${k.uraian || ""}`
            .toLowerCase()
            .includes(q)
        )
      : state.klasifikasi;

    content.innerHTML =
      pageHead(
        "Klasifikasi / Jenis Surat",
        "Kelola data referensi jenis surat yang akan digunakan pada form Surat Masuk dan Surat Keluar.",
        `<div class="page-actions"><button class="btn btn-primary" id="addClass"><i data-lucide="plus"></i>Tambah Jenis Surat</button></div>`
      ) +
      `<div class="card table-card">
        <div class="table-toolbar">
          <div>
            <strong>Master Data Jenis Surat</strong>
            <p class="toolbar-note">Masukkan jenis surat sesuai kebutuhan</p>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>KODE</th>
                <th>NAMA JENIS SURAT</th>
                <th>URAIAN / KETERANGAN</th>
                <th>BISA DIAJUKAN WARGA</th>
                <th>AKSI</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map(k => {
                const i = state.klasifikasi.indexOf(k);
                return `<tr>
                  <td><span class="highlight-classification code-only"><strong>${escapeHtml(k.kode)}</strong></span></td>
                  <td><strong>${escapeHtml(k.nama)}</strong></td>
                  <td>${escapeHtml(k.uraian || "—")}</td>
                  <td><span class="status-badge ${k.bisaDiajukan === false ? "status-rejected" : "status-done"}">${k.bisaDiajukan === false ? "Tidak" : "Ya"}</span></td>
                  <td>
                    <div class="row-actions">
                      <button class="small-btn edit-action" onclick="editClassification(${i})">
                        <i data-lucide="pencil"></i>Edit
                      </button>
                      <button class="small-btn delete-action" onclick="deleteClassification(${i})">
                        <i data-lucide="trash-2"></i>Hapus
                      </button>
                    </div>
                  </td>
                </tr>`;
              }).join("") || `<tr><td colspan="5">
                ${empty(
                  q ? "Jenis surat tidak ditemukan" : "Belum ada jenis surat",
                  q ? "Coba ubah kata pencarian." : "Tambahkan master data jenis surat.",
                  "tags"
                )}
              </td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;

    document.getElementById("addClass").onclick = () => showClassificationForm();
    lucide.createIcons();

  } catch (error) {
    toast(error.message || "Tidak dapat mengambil data klasifikasi");
  }
}
function showClassificationForm(index=null){
  const old = index !== null ? state.klasifikasi[index] : null;

  const modal = document.createElement("div");
  modal.className = "modal-backdrop";

  modal.innerHTML = `
    <div class="modal-card">
      <div class="modal-head">
        <div>
          <h3>${index !== null ? "Edit" : "Tambah"} Jenis Surat</h3>
          <p>Data ini akan muncul sebagai pilihan pada form surat.</p>
        </div>
        <button type="button" class="modal-close" id="closeClass" aria-label="Tutup">
          <i data-lucide="x"></i>
        </button>
      </div>

      <form id="classForm" novalidate>
        <div class="form-grid">
          <div class="form-group">
            <label>Kode Jenis Surat</label>
            <input
              class="form-control"
              name="kode"
              required
              value="${escapeHtml(old?.kode || "")}"
              placeholder="Contoh: 001"
              ${index !== null ? "readonly" : ""}
            >
          </div>

          <div class="form-group">
            <label>Nama Jenis Surat</label>
            <input
              class="form-control"
              name="nama"
              required
              value="${escapeHtml(old?.nama || "")}"
              placeholder="Contoh: Surat Permohonan"
            >
          </div>

          <div class="form-group full">
            <label>Bisa diajukan warga lewat Portal Layanan Warga?</label>
            <select class="form-control" name="bisaDiajukan">
              <option value="true" ${old?.bisaDiajukan === false ? "" : "selected"}>Ya, tampilkan di Portal Warga</option>
              <option value="false" ${old?.bisaDiajukan === false ? "selected" : ""}>Tidak, hanya untuk surat internal desa</option>
            </select>
          </div>

          <div class="form-group full">
            <label>Uraian / Keterangan</label>
            <textarea
              class="form-control textarea"
              name="uraian"
              placeholder="Penjelasan singkat mengenai jenis surat"
            >${escapeHtml(old?.uraian || "")}</textarea>
          </div>
        </div>

        <div class="form-actions">
          <button type="button" class="btn" id="cancelClass">Batal</button>
          <button type="submit" class="btn btn-primary" id="saveClass">
            <i data-lucide="save"></i>Simpan
          </button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(modal);
  lucide.createIcons();

  const close = () => modal.remove();

  modal.querySelector("#closeClass").onclick = close;
  modal.querySelector("#cancelClass").onclick = close;

  modal.querySelector("#classForm").onsubmit = async e => {
    e.preventDefault();

    const form = e.currentTarget;
    const kode = form.elements.kode.value.trim();
    const nama = form.elements.nama.value.trim();
    const uraian = form.elements.uraian.value.trim();

    if (!kode || !nama) {
      if (!kode) form.elements.kode.focus();
      else form.elements.nama.focus();

      toast("Kode dan nama jenis surat wajib diisi");
      return;
    }

    const duplicate = state.klasifikasi.some(
      (k, i) =>
        k.kode.toLowerCase() === kode.toLowerCase() &&
        i !== index
    );

    if (duplicate) {
      form.elements.kode.focus();
      toast("Kode jenis surat sudah digunakan");
      return;
    }

    const bisaDiajukan = form.elements.bisaDiajukan.value === "true";
    const data = { kode, nama, uraian, bisaDiajukan };
    const tombolSimpan = modal.querySelector("#saveClass");

    tombolSimpan.disabled = true;

    try {
      const url = index !== null
        ? `${API_ADMIN_URL}/klasifikasi/${encodeURIComponent(old.kode)}`
        : `${API_ADMIN_URL}/klasifikasi`;

      const response = await apiFetch(url, {
        method: index !== null ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
      });

      const hasil = await response.json();

      if (!response.ok) {
        throw new Error(hasil.message || "Gagal menyimpan klasifikasi");
      }

      close();
      await renderClassification();

      toast(
        index !== null
          ? "Jenis surat berhasil diperbarui"
          : "Jenis surat berhasil disimpan"
      );

    } catch (error) {
      toast(error.message || "Tidak dapat terhubung ke server");
      tombolSimpan.disabled = false;
    }
  };
}

window.editClassification=i=>showClassificationForm(i);
window.deleteClassification = async i => {
  const klasifikasi = state.klasifikasi[i];

  if (!klasifikasi) return;

  if (!confirm("Hapus jenis surat ini? Surat yang sudah tersimpan tidak ikut terhapus.")) {
    return;
  }

  try {
    const response = await apiFetch(
      `${API_ADMIN_URL}/klasifikasi/${encodeURIComponent(klasifikasi.kode)}`,
      {
        method: "DELETE"
      }
    );

    const hasil = await response.json();

    if (!response.ok) {
      throw new Error(hasil.message || "Gagal menghapus jenis surat");
    }

    await renderClassification();

    toast("Jenis surat berhasil dihapus");

  } catch (error) {
    toast(error.message || "Tidak dapat terhubung ke server");
  }
};

function userStatusBadge(status){
  return `<span class="status-badge ${status==='Aktif'?'status-done':'status-rejected'}">${escapeHtml(status)}</span>`;
}
function sourceBadge(source){
  return `<span class="source-badge ${source==='Pegawai'?'source-pegawai':'source-lainnya'}">${escapeHtml(source)}</span>`;
}
function roleBadge(role){
  return `<span class="role-badge">${escapeHtml(role)}</span>`;
}
function userMgmtFilter(label, current, setter){
  return `<div class="user-filter"><span>STATUS DATA</span><button class="${current==='active'?'active':''}" onclick="${setter}('active')">Aktif</button><button class="${current==='all'?'active':''}" onclick="${setter}('all')">Semua</button></div>`;
}

async function renderDataPegawai() {
  try {
    const response = await apiFetch(`${API_ADMIN_URL}/people/employees`);
    const hasil = await response.json();

    if (!response.ok) {
      throw new Error(hasil.message || "Gagal mengambil data pegawai");
    }

    state.dataPegawai = (hasil.data || []).map(x => ({
      ...x,
      id: String(x.id)
    }));

    console.log("DATA PEGAWAI DARI API:", hasil.data);
console.log("DATA PEGAWAI STATE:", state.dataPegawai);

    const q = (state.globalQuery || "").toLowerCase().trim();

    const rows = state.dataPegawai.filter(x =>
      (state.dataPegawaiFilter === "all" || x.status === "Aktif") &&
      (!q || `${x.nama || ""} ${x.nipnik || ""} ${x.jabatan || ""} ${x.hp || ""}`.toLowerCase().includes(q))
    );

    content.innerHTML =
      pageHead("Data Pegawai", "Kelola data dasar pegawai.",
        `<div class="page-actions">
          <button class="btn btn-primary" id="addPegawai">
            <i data-lucide="plus"></i>Tambah Data
          </button>
        </div>`) +
      `<div class="card table-card">
        <div class="table-toolbar">
          <div>
            <strong>Data Pegawai</strong>
            <p class="toolbar-note">Data dasar pegawai yang dapat dipilih saat membuat akun pengguna.</p>
          </div>
          ${userMgmtFilter("STATUS DATA", state.dataPegawaiFilter, "setPegawaiFilter")}
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>NAMA</th><th>NIP/NIK</th><th>JABATAN</th>
                <th>NO. HP</th><th>STATUS</th><th>AKSI</th>
              </tr>
            </thead>
            <tbody>
              ${rows.length ? rows.map(x => `
                <tr>
                  <td><strong>${escapeHtml(x.nama)}</strong></td>
                  <td>${escapeHtml(x.nipnik || "—")}</td>
                  <td>${escapeHtml(x.jabatan)}</td>
                  <td>${escapeHtml(x.hp || "—")}</td>
                  <td>${userStatusBadge(x.status)}</td>
                  <td>
                    <div class="row-actions">
                      <button class="small-btn edit-action" onclick="editPegawai('${x.id}')">
                        <i data-lucide="pencil"></i>Edit
                      </button>
                      ${x.status === "Aktif"
                        ? `<button class="small-btn delete-action" onclick="nonaktifkanPegawai('${x.id}')">
                            <i data-lucide="user-round-x"></i>Nonaktifkan
                          </button>`
                        : `<button class="small-btn edit-action" onclick="aktifkanPegawai('${x.id}')">
                            <i data-lucide="user-round-check"></i>Aktifkan
                          </button>`
                      }
                    </div>
                  </td>
                </tr>
              `).join("") : `
                <tr><td colspan="6">
                  ${empty("Belum ada data pegawai", "Tambahkan data pegawai terlebih dahulu.", "contact-round")}
                </td></tr>
              `}
            </tbody>
          </table>
        </div>
      </div>`;

    document.getElementById("addPegawai").onclick = () => showPegawaiForm();
    renderIcons();

  } catch (error) {
    toast(error.message || "Gagal mengambil data pegawai");
  }
}

function setPegawaiFilter(v){state.dataPegawaiFilter=v;renderDataPegawai();renderIcons();}

async function showPegawaiForm(id = null) {
  const old = id
    ? state.dataPegawai.find(x => String(x.id) === String(id))
    : null;

  const modal = document.createElement("div");
  modal.className = "modal-backdrop";

  modal.innerHTML = `
    <div class="modal-card">
      <div class="modal-head">
        <div>
          <h3>${old ? "Edit" : "Tambah"} Data Pegawai</h3>
          <p>Data dasar pegawai desa.</p>
        </div>
        <button class="modal-close" id="closeUserModal">
          <i data-lucide="x"></i>
        </button>
      </div>

      <form id="pegawaiForm">
        <div class="form-grid">
          <div class="form-group full">
            <label>Nama</label>
            <input class="form-control" name="nama" required
              value="${escapeHtml(old?.nama || "")}">
          </div>

          <div class="form-group">
            <label>NIP/NIK</label>
            <input class="form-control" name="nipnik"
              value="${escapeHtml(old?.nipnik || "")}">
          </div>

          <div class="form-group">
            <label>Jabatan</label>
            <input class="form-control" name="jabatan" required
              value="${escapeHtml(old?.jabatan || "")}">
          </div>

          <div class="form-group">
            <label>No. HP</label>
            <input class="form-control" name="hp"
              value="${escapeHtml(old?.hp || "")}">
          </div>

          <div class="form-group">
            <label>Status</label>
            <select class="form-control" name="status">
              <option value="Aktif" ${(!old || old.status === "Aktif") ? "selected" : ""}>Aktif</option>
              <option value="Nonaktif" ${old?.status === "Nonaktif" ? "selected" : ""}>Nonaktif</option>
            </select>
          </div>
        </div>

        <div class="form-actions">
          <button type="button" class="btn" id="cancelUserModal">
            Batal
          </button>
          <button type="submit" class="btn btn-primary" id="savePegawaiBtn">
            <i data-lucide="save"></i>Simpan
          </button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(modal);
  renderIcons();

  const close = () => modal.remove();

  modal.querySelector("#closeUserModal").onclick = close;
  modal.querySelector("#cancelUserModal").onclick = close;

  modal.querySelector("#pegawaiForm").onsubmit = async e => {
    e.preventDefault();

    const f = e.currentTarget;
    const button = modal.querySelector("#savePegawaiBtn");

    const data = {
      nama: f.nama.value.trim(),
      nipnik: f.nipnik.value.trim(),
      jabatan: f.jabatan.value.trim(),
      hp: f.hp.value.trim(),
      status: f.status.value
    };

    if (!data.nama || !data.jabatan) {
      toast("Nama dan jabatan wajib diisi");
      return;
    }

    try {
      button.disabled = true;

      const response = await apiFetch(
        old
          ? `${API_ADMIN_URL}/people/employees/${old.id}`
          : `${API_ADMIN_URL}/people/employees`,
        {
          method: old ? "PUT" : "POST",
          body: JSON.stringify(data)
        }
      );

      const hasil = await response.json();

      if (!response.ok) {
        throw new Error(hasil.message || "Gagal menyimpan data pegawai");
      }

      close();
      await renderDataPegawai();

      toast(old
        ? "Data pegawai berhasil diperbarui"
        : "Data pegawai berhasil disimpan");

    } catch (error) {
      button.disabled = false;
      toast(error.message || "Gagal menyimpan data pegawai");
    }
  };
}


function editPegawai(id) {
  showPegawaiForm(id);
}


async function nonaktifkanPegawai(id) {
  await ubahStatusPegawai(id, "Nonaktif");
}

async function aktifkanPegawai(id) {
  await ubahStatusPegawai(id, "Aktif");
}


async function ubahStatusPegawai(id, status) {
  const pegawai = state.dataPegawai.find(
    x => String(x.id) === String(id)
  );

  if (!pegawai) return;

  const aksi = status === "Nonaktif" ? "menonaktifkan" : "mengaktifkan";

  if (!confirm(`Yakin ingin ${aksi} pegawai ${pegawai.nama}?`)) {
    return;
  }

  try {
    const response = await apiFetch(
      `${API_ADMIN_URL}/people/employees/${id}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status })
      }
    );

    const hasil = await response.json();

    if (!response.ok) {
      throw new Error(hasil.message || "Gagal mengubah status pegawai");
    }

    await renderDataPegawai();
    toast("Status pegawai berhasil diperbarui");

  } catch (error) {
    toast(error.message || "Gagal mengubah status pegawai");
  }
}

// Data Pengguna Lainnya diambil dari dan disimpan ke server (sama seperti Data Pegawai),
// supaya bisa dipilih saat membuat akun dan tidak hilang ketika pindah perangkat.
async function renderDataPenggunaLainnya(){
  try{
    const response=await apiFetch(`${API_ADMIN_URL}/people/others`);
    const hasil=await response.json();
    if(!response.ok) throw new Error(hasil.message||"Gagal mengambil data pengguna lainnya");
    state.dataPenggunaLainnya=(hasil.data||[]).map(x=>({...x,id:String(x.id)}));
  }catch(error){
    toast(error.message||"Tidak dapat terhubung ke server");
  }
  drawDataPenggunaLainnya();
  renderIcons();
}
function drawDataPenggunaLainnya(){
  const q=(state.globalQuery||"").toLowerCase().trim();
  const rows=state.dataPenggunaLainnya.filter(x=>(state.dataPenggunaLainnyaFilter==='all'||x.status==='Aktif') && (!q || `${x.nama||""} ${x.keterangan||""} ${x.hp||""}`.toLowerCase().includes(q)));
  content.innerHTML=pageHead("Data Pengguna Lainnya","Kelola data pengguna non-pegawai yang membutuhkan akses sistem.",`<div class="page-actions"><button class="btn btn-primary" id="addLainnya"><i data-lucide="plus"></i>Tambah Data</button></div>`)+
  `<div class="card table-card"><div class="table-toolbar"><div><strong>Data Pengguna Lainnya</strong><p class="toolbar-note">Digunakan untuk orang non-pegawai yang perlu memiliki akun sistem.</p></div>${userMgmtFilter("STATUS DATA",state.dataPenggunaLainnyaFilter,"setLainnyaFilter")}</div><div class="table-wrap"><table class="data-table"><thead><tr><th>NAMA</th><th>KETERANGAN / ALASAN</th><th>NO. HP</th><th>STATUS</th><th>AKSI</th></tr></thead><tbody>
  ${rows.length?rows.map(x=>`<tr><td><strong>${escapeHtml(x.nama)}</strong></td><td>${escapeHtml(x.keterangan)}</td><td>${escapeHtml(x.hp||"—")}</td><td>${userStatusBadge(x.status)}</td><td><div class="row-actions"><button class="small-btn edit-action" onclick="editLainnya('${x.id}')"><i data-lucide="pencil"></i>Edit</button>${x.status==='Aktif'?`<button class="small-btn delete-action" onclick="nonaktifkanLainnya('${x.id}')"><i data-lucide="user-round-x"></i>Nonaktifkan</button>`:`<button class="small-btn edit-action" onclick="aktifkanLainnya('${x.id}')"><i data-lucide="user-round-check"></i>Aktifkan</button>`}</div></td></tr>`).join(""):`<tr><td colspan="5">${empty(q?"Data pengguna tidak ditemukan":"Belum ada data pengguna lainnya",q?"Coba ubah kata pencarian.":"Tambahkan data non-pegawai terlebih dahulu.","users-round")}</td></tr>`}
  </tbody></table></div></div>`;
  document.getElementById("addLainnya").onclick=()=>showLainnyaForm();
}
function setLainnyaFilter(v){state.dataPenggunaLainnyaFilter=v;drawDataPenggunaLainnya();renderIcons();}
function showLainnyaForm(id=null){
  const old=id?state.dataPenggunaLainnya.find(x=>x.id===id):null;const modal=document.createElement("div");modal.className="modal-backdrop";
  modal.innerHTML=`<div class="modal-card"><div class="modal-head"><div><h3>${old?'Edit':'Tambah'} Data Pengguna Lainnya</h3><p>Data dasar pengguna non-pegawai.</p></div><button class="modal-close" id="closeOtherModal"><i data-lucide="x"></i></button></div><form id="otherForm"><div class="form-grid"><div class="form-group full"><label>Nama</label><input class="form-control" name="nama" required value="${escapeHtml(old?.nama||"")}"></div><div class="form-group full"><label>Keterangan/Alasan</label><input class="form-control" name="keterangan" required value="${escapeHtml(old?.keterangan||"")}" placeholder="Contoh: IT Support"></div><div class="form-group"><label>No. HP</label><input class="form-control" name="hp" value="${escapeHtml(old?.hp||"")}"></div><div class="form-group"><label>Status</label><select class="form-control" name="status"><option ${(!old||old.status==='Aktif')?'selected':''}>Aktif</option><option ${old?.status==='Nonaktif'?'selected':''}>Nonaktif</option></select></div></div><div class="form-actions"><button type="button" class="btn" id="cancelOtherModal">Batal</button><button type="submit" class="btn btn-primary"><i data-lucide="save"></i>Simpan</button></div></form></div>`;
  document.body.appendChild(modal);renderIcons();const close=()=>modal.remove();modal.querySelector("#closeOtherModal").onclick=close;modal.querySelector("#cancelOtherModal").onclick=close;
  modal.querySelector("#otherForm").onsubmit=async e=>{
    e.preventDefault();
    const f=e.currentTarget;
    const data={nama:f.nama.value.trim(),keterangan:f.keterangan.value.trim(),hp:f.hp.value.trim(),status:f.status.value};
    if(!data.nama||!data.keterangan){toast("Nama dan keterangan wajib diisi");return;}
    try{
      const response=await apiFetch(old?`${API_ADMIN_URL}/people/others/${old.id}`:`${API_ADMIN_URL}/people/others`,{method:old?"PUT":"POST",body:JSON.stringify(data)});
      const hasil=await response.json();
      if(!response.ok) throw new Error(hasil.message||"Gagal menyimpan data pengguna lainnya");
      close();
      await renderDataPenggunaLainnya();
      toast(old?"Data diperbarui":"Data pengguna lainnya berhasil disimpan");
    }catch(error){
      toast(error.message||"Tidak dapat terhubung ke server");
    }
  };
}
function editLainnya(id){showLainnyaForm(id)}
async function ubahStatusLainnya(id,status){
  const x=state.dataPenggunaLainnya.find(x=>x.id===id); if(!x) return;
  if(status==="Nonaktif"&&!confirm(`Nonaktifkan data ${x.nama}? Akun miliknya juga ikut dinonaktifkan.`)) return;
  try{
    const response=await apiFetch(`${API_ADMIN_URL}/people/others/${id}/status`,{method:"PATCH",body:JSON.stringify({status})});
    const hasil=await response.json();
    if(!response.ok) throw new Error(hasil.message||"Gagal mengubah status data");
    await renderDataPenggunaLainnya();
    toast(status==="Nonaktif"?"Data pengguna dinonaktifkan":"Data pengguna diaktifkan");
  }catch(error){
    toast(error.message||"Tidak dapat terhubung ke server");
  }
}
function nonaktifkanLainnya(id){ubahStatusLainnya(id,"Nonaktif")}
function aktifkanLainnya(id){ubahStatusLainnya(id,"Aktif")}

function getAccountPeople(){
  const used=new Set(state.kelolaPengguna.filter(x=>x.status!=='Nonaktif').map(x=>`${x.source}:${x.personId}`));
  return {pegawai:state.dataPegawai.filter(x=>x.status==='Aktif'&&!used.has(`Pegawai:${x.id}`)),lainnya:state.dataPenggunaLainnya.filter(x=>x.status==='Aktif'&&!used.has(`Lainnya:${x.id}`))};
}

async function renderUsers() {
  try {
    const response = await apiFetch(`${API_ADMIN_URL}/accounts`);
    const hasil = await response.json();

    if (!response.ok) {
      throw new Error(hasil.message || "Gagal mengambil data akun");
    }

    state.kelolaPengguna = (hasil.data || []).map(x => ({
      ...x,
      id: String(x.id),
      personId: String(x.personId),
      source: x.source
    }));

    const q = (state.globalQuery || "").toLowerCase().trim();

    const rows = state.kelolaPengguna.filter(x =>
      (state.kelolaPenggunaFilter === "all" || x.status === "Aktif") &&
      (!q || `${x.nama || ""} ${x.username || ""} ${x.role || ""}`
        .toLowerCase().includes(q))
    );

    content.innerHTML =
      pageHead(
        "Kelola Pengguna",
        "Kelola akun dan peran pengguna sistem.",
        `<div class="page-actions">
          <button class="btn btn-primary" id="addAccount">
            <i data-lucide="plus"></i>Tambah Akun
          </button>
        </div>`
      ) +
      `<div class="card table-card">
        <div class="table-toolbar">
          <div>
            <strong>Akun Pengguna</strong>
            <p class="toolbar-note">
              Akun login terhubung dengan Data Pegawai atau Data Pengguna Lainnya.
            </p>
          </div>
          ${userMgmtFilter("STATUS AKUN", state.kelolaPenggunaFilter, "setAkunFilter")}
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>NAMA</th>
                <th>SUMBER</th>
                <th>USERNAME</th>
                <th>ROLE</th>
                <th>STATUS AKUN</th>
                <th>AKSI</th>
              </tr>
            </thead>
            <tbody>
              ${rows.length ? rows.map(x => `
                <tr>
                  <td><strong>${escapeHtml(x.nama)}</strong></td>
                  <td>${sourceBadge(x.source)}</td>
                  <td>${escapeHtml(x.username)}</td>
                  <td>${roleBadge(x.role)}</td>
                  <td>${userStatusBadge(x.status)}</td>
                  <td>
                    <div class="row-actions">
                      <button class="small-btn edit-action" onclick="editAkun('${x.id}')">
                        <i data-lucide="pencil"></i>Edit
                      </button>
                      <button class="small-btn edit-action" onclick="resetPasswordAkun('${x.id}')">
                        <i data-lucide="key-round"></i>Reset Password
                      </button>
                      ${x.status === "Aktif"
                        ? `<button class="small-btn delete-action" onclick="nonaktifkanAkun('${x.id}')">
                            <i data-lucide="user-round-x"></i>Nonaktifkan
                          </button>`
                        : `<button class="small-btn edit-action" onclick="aktifkanAkun('${x.id}')">
                            <i data-lucide="user-round-check"></i>Aktifkan
                          </button>`
                      }
                    </div>
                  </td>
                </tr>
              `).join("") : `
                <tr>
                  <td colspan="6">
                    ${empty(
                      q ? "Akun tidak ditemukan" : "Belum ada akun pengguna",
                      q ? "Coba ubah kata pencarian." : "Tambahkan data pegawai atau pengguna lainnya terlebih dahulu.",
                      "users"
                    )}
                  </td>
                </tr>
              `}
            </tbody>
          </table>
        </div>
      </div>`;

    document.getElementById("addAccount").onclick = () => showAccountForm();

    renderIcons();

  } catch (error) {
    toast(error.message || "Gagal mengambil data akun");
  }
}

function setAkunFilter(v){state.kelolaPenggunaFilter=v;renderUsers();renderIcons();}
function accountName(source,id){const list=source==='Pegawai'?state.dataPegawai:state.dataPenggunaLainnya;return list.find(x=>x.id===id)?.nama||""}

async function showAccountForm(id = null) {
  const loaded = await loadAccountPeople();

  if (!loaded) return;

  const old = id
    ? state.kelolaPengguna.find(x => String(x.id) === String(id))
    : null;

  const people = getAccountPeople();

  let options = '<option value="">Pilih Nama</option>';

  if (old) {
    options = `
      <option value="${escapeHtml(old.source + ':' + old.personId)}" selected>
        ${escapeHtml(old.nama)}
      </option>
    `;
  } else {
    if (people.pegawai.length) {
      options += `
        <optgroup label="Pegawai">
          ${people.pegawai.map(x => `
            <option value="Pegawai:${x.id}">
              ${escapeHtml(x.nama)}
            </option>
          `).join("")}
        </optgroup>
      `;
    }

    if (people.lainnya.length) {
      options += `
        <optgroup label="Pengguna Lainnya">
          ${people.lainnya.map(x => `
            <option value="Lainnya:${x.id}">
              ${escapeHtml(x.nama)}
            </option>
          `).join("")}
        </optgroup>
      `;
    }
  }

  const modal = document.createElement("div");
  modal.className = "modal-backdrop";

  modal.innerHTML = `
    <div class="modal-card">
      <div class="modal-head">
        <div>
          <h3>${old ? 'Edit' : 'Tambah'} Akun Pengguna</h3>
          <p>
            ${old
              ? 'Perbarui data akun tanpa menampilkan password.'
              : 'Buat akun login dari data orang yang sudah tercatat.'}
          </p>
        </div>
        <button class="modal-close" id="closeAccountModal">
          <i data-lucide="x"></i>
        </button>
      </div>

      <form id="accountForm">
        <div class="form-grid">
          <div class="form-group full">
            <label>Pilih Nama</label>
            <select class="form-control" name="person" required ${old ? 'disabled' : ''}>
              ${options}
            </select>
          </div>

          <div class="form-group">
            <label>Username</label>
            <input
              class="form-control"
              name="username"
              required
              value="${escapeHtml(old?.username || '')}"
            >
          </div>

          ${old ? '' : `
            <div class="form-group">
              <label>Password</label>
              <input
                class="form-control"
                name="password"
                type="password"
                autocomplete="new-password"
                required
              >
            </div>
          `}

          <div class="form-group">
            <label>Role</label>
            <select class="form-control" name="role">
              <option value="Admin" ${(!old || old.role === 'Admin') ? 'selected' : ''}>
                Admin
              </option>
              <option value="Pegawai" ${old?.role === 'Pegawai' ? 'selected' : ''}>
                Pegawai
              </option>
            </select>
          </div>

          <div class="form-group">
            <label>Status Akun</label>
            <select class="form-control" name="status">
              <option value="Aktif" ${(!old || old.status === 'Aktif') ? 'selected' : ''}>
                Aktif
              </option>
              <option value="Nonaktif" ${old?.status === 'Nonaktif' ? 'selected' : ''}>
                Nonaktif
              </option>
            </select>
          </div>

          <div class="form-group full">
            <p class="password-helper">
              Password hanya diinput saat membuat akun dan tidak ditampilkan kembali.
              Jika lupa, gunakan Reset Password.
            </p>
          </div>
        </div>

        <div class="form-actions">
          <button type="button" class="btn" id="cancelAccountModal">
            Batal
          </button>
          <button type="submit" class="btn btn-primary" id="saveAccountBtn">
            <i data-lucide="save"></i>Simpan
          </button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(modal);
  renderIcons();

  const close = () => modal.remove();

  modal.querySelector("#closeAccountModal").onclick = close;
  modal.querySelector("#cancelAccountModal").onclick = close;

  modal.querySelector("#accountForm").onsubmit = async e => {
    e.preventDefault();

    const f = e.currentTarget;
    const button = modal.querySelector("#saveAccountBtn");

    const key = f.person.value;
    const [source, personId] = key.split(":");

    const username = f.username.value.trim();
    const password = old ? null : f.password.value;
    const role = f.role.value;
    const status = f.status.value;

    if (!old && !key) {
      toast("Pilih nama terlebih dahulu");
      return;
    }

    if (!username) {
      toast("Username wajib diisi");
      return;
    }

    if (!old && !password) {
      toast("Password wajib diisi");
      return;
    }

    const payload = old
      ? { username, role, status }
      : { source, personId, username, password, role, status };

    try {
      button.disabled = true;

      const response = await apiFetch(
        old
          ? `${API_ADMIN_URL}/accounts/${old.id}`
          : `${API_ADMIN_URL}/accounts`,
        {
          method: old ? "PUT" : "POST",
          body: JSON.stringify(payload)
        }
      );

      const hasil = await response.json();

      if (!response.ok) {
        throw new Error(hasil.message || "Gagal menyimpan akun");
      }

      close();

      await renderUsers();

      toast(hasil.message || (old
        ? "Akun berhasil diperbarui"
        : "Akun berhasil dibuat"));

    } catch (error) {
      button.disabled = false;
      toast(error.message || "Tidak dapat menyimpan akun");
    }
  };
}

function editAkun(id){showAccountForm(id)}

function resetPasswordAkun(id) {
  const a = state.kelolaPengguna.find(
    x => String(x.id) === String(id)
  );

  if (!a) return;

  const modal = document.createElement("div");
  modal.className = "modal-backdrop";

  modal.innerHTML = `
    <div class="modal-card">
      <div class="modal-head">
        <div>
          <h3>Reset Password</h3>
          <p>Password lama tidak ditampilkan.</p>
        </div>
        <button class="modal-close" id="closeReset">
          <i data-lucide="x"></i>
        </button>
      </div>

      <form id="resetForm">
        <div class="form-group">
          <label>Password Baru</label>
          <input
            class="form-control"
            name="password"
            type="password"
            autocomplete="new-password"
            required
          >
        </div>

        <div class="form-actions">
          <button type="button" class="btn" id="cancelReset">
            Batal
          </button>
          <button type="submit" class="btn btn-primary" id="saveReset">
            <i data-lucide="key-round"></i>
            Simpan Password Baru
          </button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(modal);
  renderIcons();

  const close = () => modal.remove();

  modal.querySelector("#closeReset").onclick = close;
  modal.querySelector("#cancelReset").onclick = close;

  modal.querySelector("#resetForm").onsubmit = async e => {
    e.preventDefault();

    const password = e.currentTarget.password.value;
    const button = modal.querySelector("#saveReset");

    if (!password) {
      toast("Password baru wajib diisi");
      return;
    }

    try {
      button.disabled = true;

      const response = await apiFetch(
        `${API_ADMIN_URL}/accounts/${id}/password`,
        {
          method: "PATCH",
          body: JSON.stringify({ password })
        }
      );

      const hasil = await response.json();

      if (!response.ok) {
        throw new Error(hasil.message || "Gagal mereset password");
      }

      close();
      toast(hasil.message || "Password berhasil direset");

    } catch (error) {
      button.disabled = false;
      toast(error.message || "Gagal mereset password");
    }
  };
}


async function nonaktifkanAkun(id) {
  const a = state.kelolaPengguna.find(
    x => String(x.id) === String(id)
  );

  if (!a) return;

  if (!confirm(`Nonaktifkan akun ${a.nama}?`)) return;

  try {
    const response = await apiFetch(
      `${API_ADMIN_URL}/accounts/${id}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status: "Nonaktif" })
      }
    );

    const hasil = await response.json();

    if (!response.ok) {
      throw new Error(hasil.message || "Gagal menonaktifkan akun");
    }

    await renderUsers();
    toast(hasil.message || "Akun berhasil dinonaktifkan");

  } catch (error) {
    toast(error.message || "Gagal menonaktifkan akun");
  }
}

async function aktifkanAkun(id) {
  const a = state.kelolaPengguna.find(
    x => String(x.id) === String(id)
  );

  if (!a) return;

  if (!confirm(`Aktifkan akun ${a.nama}?`)) return;

  try {
    const response = await apiFetch(
      `${API_ADMIN_URL}/accounts/${id}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status: "Aktif" })
      }
    );

    const hasil = await response.json();

    if (!response.ok) {
      throw new Error(hasil.message || "Gagal mengaktifkan akun");
    }

    await renderUsers();
    toast(hasil.message || "Akun berhasil diaktifkan");

  } catch (error) {
    toast(error.message || "Gagal mengaktifkan akun");
  }
}

function getCurrentAccount() {
  const token = localStorage.getItem("desa_token");
  const current = safeJSON("desa_current_user", null);

  // Pastikan pengguna sudah login
  if (!token || !current || !current.role) {
    window.location.href = "login.html";

    return {
      role: "",
      account: {},
      person: null
    };
  }

  const role = current.role;
  const source = current.source || "";
  const personId = String(current.personId || current.person_id || "");

  const person = source === "Pegawai"
    ? (state.dataPegawai || []).find(
        x => String(x.id) === personId
      )
    : source === "Lainnya"
      ? (state.dataPenggunaLainnya || []).find(
          x => String(x.id) === personId
        )
      : null;

  return {
    role,
    account: current,
    person
  };
}

function readOnlyField(label,value){
  return `<div class="form-group"><label>${label}</label><input class="form-control" value="${escapeHtml(value||"—")}" readonly aria-readonly="true"></div>`;
}

async function renderSettings(){
  try {
    const response = await apiFetch(`${API_ADMIN_URL}/profile`);
    const hasil = await response.json();

    if (!response.ok) {
      throw new Error(hasil.message || "Gagal mengambil profil");
    }

    const profile = hasil.data;
    const role = profile.role || "Pegawai";

    content.innerHTML = pageHead(
      "Pengaturan",
      "Informasi akun dan sistem."
    ) +
    `<div class="settings-layout">
      <section class="card settings-card">
        <div class="settings-card-head">
          <div class="settings-icon">
            <i data-lucide="user-round"></i>
          </div>
          <div>
            <h3>Informasi Profil</h3>
            <p>Informasi akun yang sedang digunakan.</p>
          </div>
        </div>

        <div class="form-grid">
          ${readOnlyField("Nama Lengkap", profile.nama || "")}
          ${readOnlyField("Username", profile.username || "")}
          ${readOnlyField("NIP/NIK", profile.nipnik || "")}
          ${readOnlyField("Jabatan", profile.jabatan || "")}
          ${readOnlyField("Nomor HP", profile.hp || "")}
          ${readOnlyField("Role", role)}
        </div>

        <div class="settings-note">
          <i data-lucide="lock-keyhole"></i>
          <span>Informasi ini hanya dapat dilihat. Perubahan data akun dilakukan oleh Admin.</span>
        </div>
      </section>

      <section class="card settings-card">
        <div class="settings-card-head">
          <div class="settings-icon">
            <i data-lucide="settings-2"></i>
          </div>
          <div>
            <h3>Informasi Sistem</h3>
            <p>Informasi umum aplikasi administrasi desa.</p>
          </div>
        </div>

        <div class="system-info-list">
          <div>
            <span>Nama aplikasi</span>
            <strong>Sistem Administrasi Desa</strong>
          </div>
          <div>
            <span>Instansi</span>
            <strong>Desa Sangatta Selatan</strong>
          </div>
          <div>
            <span>Hak akses</span>
            <strong>${escapeHtml(role)}</strong>
          </div>
        </div>
      </section>
    </div>`;

    renderIcons();

  } catch (error) {
    toast(error.message || "Gagal mengambil informasi profil");
  }
}

function renderAccountDropdown(){
  const {role,account,person}=getCurrentAccount();
  const box=document.getElementById("accountDropdown");
  if(!box)return;
  box.innerHTML=`<div class="account-summary"><strong>${escapeHtml(person?.nama||account.nama||role)}</strong><span>${escapeHtml(account.username||"Username belum tersedia")}</span><small>Role: ${escapeHtml(role)}</small></div><button type="button" class="account-dropdown-item" data-account-action="settings"><i data-lucide="user-round"></i>Informasi Akun</button><button type="button" class="account-dropdown-item" data-account-action="logout"><i data-lucide="log-out"></i>Keluar</button>`;
  renderIcons();
}

document.addEventListener("click",e=>{
  const pageBtn=e.target.closest("[data-page]"); if(pageBtn){go(pageBtn.dataset.page);return}
  const toggle=e.target.closest("[data-toggle]");
  if(toggle){const id=toggle.dataset.toggle, box=document.getElementById("children-"+id);box.classList.toggle("open");toggle.classList.toggle("parent-open");return}
  const menu=e.target.closest(".card-menu");
  if(menu){
    const target=document.getElementById("menu-"+menu.dataset.menu.replaceAll(" ","-"));
    document.querySelectorAll(".kebab-menu").forEach(x=>x.classList.remove("open"));
    target?.classList.add("open");
    return;
  }
  const stat=e.target.closest("[data-stat-page]"); if(stat){go(stat.dataset.statPage);return}
  if(!e.target.closest(".stat-card")) document.querySelectorAll(".kebab-menu").forEach(x=>x.classList.remove("open"));
});

const accountMenuButton=document.getElementById("accountMenuButton");
const accountDropdown=document.getElementById("accountDropdown");
if(accountMenuButton&&accountDropdown){
  renderAccountDropdown();
  accountMenuButton.addEventListener("click",()=>{
    const opening=accountDropdown.hidden;
    accountDropdown.hidden=!opening;
    accountMenuButton.setAttribute("aria-expanded",String(opening));
  });
  accountDropdown.addEventListener("click",e=>{
    const item=e.target.closest("[data-account-action]");
    if(!item)return;
    accountDropdown.hidden=true;
    if(item.dataset.accountAction==="settings"){go("pengaturan");}
    else if(item.dataset.accountAction==="logout"){
      localStorage.removeItem("desa_token");
      localStorage.removeItem("desa_current_user");
      localStorage.removeItem("desa_user_role");

      window.location.href = "login.html";
    }  
  });
  document.addEventListener("click",e=>{
    if(!e.target.closest(".account-menu-wrap")){accountDropdown.hidden=true;accountMenuButton.setAttribute("aria-expanded","false");}
  });
}

document.getElementById("mobileMenu").onclick=()=>document.getElementById("sidebar").classList.toggle("open");
/* Responsive: klik area gelap di luar menu untuk menutup sidebar (HP / tablet) */
document.addEventListener("click",e=>{
  const sb=document.getElementById("sidebar");
  if(sb.classList.contains("open") && !e.target.closest("#sidebar") && !e.target.closest("#mobileMenu")) sb.classList.remove("open");
});

/* Responsive: beri label kolom pada tiap sel tabel supaya tabel bisa tampil sebagai kartu di layar kecil */
function labelTableCells(){
  document.querySelectorAll("#content .data-table").forEach(table=>{
    const heads=[...table.querySelectorAll("thead th")].map(th=>th.textContent.trim());
    table.querySelectorAll("tbody tr").forEach(tr=>{
      let col=0;
      [...tr.children].forEach(td=>{
        const span=parseInt(td.getAttribute("colspan")||"1",10);
        if(span>1) td.classList.add("cell-span");
        else if(heads[col]){
          td.setAttribute("data-label",heads[col]);
          td.classList.toggle("lbl-long",heads[col].length>15);
        }
        col+=span;
      });
    });
  });
}
let labelTableRaf=0;
new MutationObserver(()=>{
  if(labelTableRaf) return;
  labelTableRaf=requestAnimationFrame(()=>{labelTableRaf=0;labelTableCells();});
}).observe(content,{childList:true,subtree:true});
labelTableCells();
const pageSearchHandlers={
  "surat-masuk":()=>renderRows("masuk"),
  "surat-keluar":()=>renderRows("keluar"),
  "pengajuan-surat":()=>renderPengajuanSurat(),
  arsip:()=>renderArchiveRows(),
  "nomor-surat":()=>renderNumbers(),
  klasifikasi:()=>renderClassification(),
  "data-pegawai":()=>renderDataPegawai(),
  "data-pengguna-lainnya":()=>renderDataPenggunaLainnya(),
  pengguna:()=>renderUsers()
};
function applyGlobalSearch(navigateIfUnsupported){
  const handler=pageSearchHandlers[state.page];
  if(handler){ handler(); renderIcons(); }
  else if(navigateIfUnsupported){ go("arsip"); }
}
globalSearch.addEventListener("input",e=>{
  state.globalQuery=e.target.value;
  applyGlobalSearch(false);
});
globalSearch.addEventListener("keydown",e=>{
  if(e.key==="Enter"){
    e.preventDefault();
    state.globalQuery=e.target.value.trim();
    applyGlobalSearch(true);
  }
});
if(globalSearchBtn){
  globalSearchBtn.addEventListener("click",()=>{
    state.globalQuery=(globalSearch?.value||"").trim();
    applyGlobalSearch(true);
  });
}
function startClock(){
  if(window.__desaClock) clearInterval(window.__desaClock);
  const tick=()=>{
    const value=new Date().toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",second:"2-digit"});
    const hero=document.getElementById("heroClock");
    if(hero) hero.textContent=value;
  };
  tick();
  window.__desaClock=setInterval(tick,1000);
}

if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", render); else render();
