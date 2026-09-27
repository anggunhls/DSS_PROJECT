function safeJSON(key, fallback){
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (e) {
    localStorage.removeItem(key);
    return fallback;
  }
}

const defaultKlasifikasi = [
    {id:"001", kode:"001", nama:"Permohonan", uraian:"Surat yang berisi permintaan atau pengajuan dari warga."},
    {id:"002", kode:"002", nama:"Undangan", uraian:"Surat yang berisi undangan untuk menghadiri kegiatan."},
    {id:"003", kode:"003", nama:"Pemberitahuan", uraian:"Surat yang berisi informasi atau pemberitahuan resmi."},
    {id:"004", kode:"004", nama:"Keterangan", uraian:"Surat yang digunakan untuk memberikan keterangan tertentu."}
  ];

const state = {
  page: "dashboard",
  suratMasuk: safeJSON("surat_masuk", []),
  suratKeluar: safeJSON("surat_keluar", []),
  klasifikasi: safeJSON("klasifikasi_surat", null) || defaultKlasifikasi,
  globalQuery: "",
  dataPegawai: safeJSON("data_pegawai", []),
  dataPenggunaLainnya: safeJSON("data_pengguna_lainnya", []),
  kelolaPengguna: safeJSON("kelola_pengguna", []),
  pengajuanSurat: safeJSON("pengajuan_surat", []),
  dataPegawaiFilter: "active",
  dataPenggunaLainnyaFilter: "active",
  kelolaPenggunaFilter: "active"
};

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
const themeToggle = document.getElementById("themeToggle");

function applyTheme(mode){
  const dark = mode === "dark";
  document.body.classList.toggle("dark", dark);
  if(themeToggle){
    themeToggle.innerHTML = `<i data-lucide="${dark ? "sun" : "moon"}"></i>`;
    themeToggle.setAttribute("aria-label", dark ? "Aktifkan mode terang" : "Aktifkan mode gelap");
    themeToggle.title = dark ? "Mode terang" : "Mode gelap";
    if(window.lucide) lucide.createIcons();
  }
  localStorage.setItem("desa_theme", dark ? "dark" : "light");
}

function initTheme(){
  const saved = localStorage.getItem("desa_theme");
  applyTheme(saved === "dark" ? "dark" : "light");
}

const pages = {
  dashboard: renderDashboard,
  "surat-masuk": () => renderLetterPage("masuk"),
  "surat-keluar": () => renderLetterPage("keluar"),
  "pengajuan-surat": renderPengajuanSurat,
  arsip: renderArchive,
  "nomor-surat": renderNumbers,
  klasifikasi: renderClassification,
  kalender: renderCalendar,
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
function printFilteredLetters(type, rows){const isIn=type==="masuk",title=isIn?"Laporan Surat Masuk":"Laporan Surat Keluar";const body=rows.map(x=>{const k=getKlasifikasi(x),date=isIn?(x.tanggalDiterima||x.tanggal||""):(x.tanggal||"");return `<tr><td>${escapeHtml(x.nomor)}</td><td>${escapeHtml(k.kode)} — ${escapeHtml(k.nama)}</td><td>${formatDate(date)}</td><td>${escapeHtml(x.pihak)}</td><td>${escapeHtml(x.perihal)}</td>${isIn?`<td>${escapeHtml(x.status||"—")}</td>`:""}</tr>`}).join("");const w=window.open("","_blank","width=1100,height=700");if(!w){toast("Izinkan pop-up untuk mencetak laporan.");return}w.document.write(`<html><head><title>${title}</title><style>body{font-family:Arial,sans-serif;padding:28px;color:#222}h1{margin:0 0 6px}p{color:#666}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border:1px solid #ddd;padding:9px;text-align:left;font-size:12px}th{background:#f5f5f8}</style></head><body><h1>${title}</h1><p>Dicetak ${today()}</p><table><thead><tr><th>No. Surat</th><th>Klasifikasi</th><th>Tanggal</th><th>${isIn?"Pengirim":"Tujuan"}</th><th>Perihal</th>${isIn?"<th>Status</th>":""}</tr></thead><tbody>${body||`<tr><td colspan="${isIn?6:5}">Tidak ada data sesuai filter.</td></tr>`}</tbody></table><script>window.onload=()=>window.print()</script></body></html>`);w.document.close()}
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
      "nomor-surat":"Cari nomor surat, klasifikasi, atau tujuan..."
    };
    globalSearch.placeholder=searchPlaceholders[state.page]||"Cari surat, dokumen, atau nomor surat...";
  }
  window.scrollTo({top:0,behavior:"smooth"});
}
function updateNav(){
  const role = localStorage.getItem("desa_user_role") || "Admin";
  document.querySelectorAll(".admin-only-nav").forEach(b=>{ b.style.display = role === "Admin" ? "" : "none"; });
  if(role !== "Admin" && ["data-pegawai","data-pengguna-lainnya","pengguna"].includes(state.page)){ state.page="dashboard"; }
  document.querySelectorAll("[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===state.page));
  const parentMap={
    "surat-masuk":"transaksi",
    "surat-keluar":"transaksi",
    "pengajuan-surat":null,
    arsip:"arsip",
    "nomor-surat":"arsip",
    riwayat:"arsip",
    klasifikasi:"pendukung",
  };
  const activeParent=parentMap[state.page]||null;
  document.querySelectorAll(".nav-parent").forEach(btn=>{
    const id=btn.dataset.toggle;
    const box=document.getElementById("children-"+id);
    const shouldOpen=id===activeParent;
    btn.classList.toggle("parent-open",shouldOpen);
    box?.classList.toggle("open",shouldOpen);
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
      <div><h1>Welcome, Admin!</h1><p>Kelola surat dan arsip desa dengan lebih mudah dan terorganisir.</p></div>
      <div class="dashboard-date"><strong id="todayDate">${today()}</strong><span>Hari Ini</span></div>
    </div>
    <section class="card hero">
      <div class="hero-copy">
        <h2 id="greeting">${timeGreeting()}</h2>
        <p id="heroClock">--:--:--</p>
      </div>
    </section>
    <section class="stats-grid">
      ${statCard("mail","Surat Masuk",counts[0],"yellow","surat-masuk")}
      ${statCard("send","Surat Keluar",counts[1],"pink","surat-keluar")}
      ${statCard("folder","Total Arsip",counts[2],"blue","arsip")}
      ${statCard("file-text","Surat Bulan Ini",counts[3],"purple","surat-masuk")}
    </section>
    <section class="dashboard-grid">
      <div class="card chart-card">
        <div class="card-title"><div><h3>Aktivitas Surat</h3><p id="chartDescription">Jumlah surat masuk dan surat keluar dalam 7 hari terakhir.</p></div><select class="select" id="chartPeriod"><option value="7days">7 Hari Terakhir</option><option value="today">Hari Ini</option></select></div>
        <div id="chartContainer">${chart("7days")}</div>
      </div>
      <div class="card activity-card"><div class="card-title"><div><h3>Aktivitas Terbaru</h3><p>Aktivitas sistem akan tampil di sini.</p></div></div>
        <div class="activity-empty"><div><i data-lucide="history"></i><div>Belum ada aktivitas.</div><span>Aktivitas pengelolaan surat akan muncul di sini.</span></div></div>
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
  const values=days.flatMap(d=>{
    const k=dateKey(d);
    return [
      state.suratMasuk.filter(x=>x.tanggal===k).length,
      state.suratKeluar.filter(x=>x.tanggal===k).length
    ];
  });
  const max=Math.max(3,...values);
  return `<div class="chart chart-seven">
    <div class="chart-grid"></div>
    <div class="bars">${days.map(d=>{
      const key=dateKey(d);
      const inn=state.suratMasuk.filter(x=>x.tanggal===key).length;
      const out=state.suratKeluar.filter(x=>x.tanggal===key).length;
      return `<div class="bar-group" title="${inn} surat masuk, ${out} surat keluar">
        <div class="bar-pair">
          <div class="bar in" style="height:${inn ? Math.max(8,inn/max*150) : 0}px"></div>
          <div class="bar out" style="height:${out ? Math.max(8,out/max*150) : 0}px"></div>
        </div>
        <span class="bar-label">${d.toLocaleDateString("id-ID",{day:"2-digit",month:"short"})}</span>
      </div>`;
    }).join("")}</div>
    <div class="chart-legend"><span><i class="legend-dot incoming"></i>Surat Masuk</span><span><i class="legend-dot outgoing"></i>Surat Keluar</span></div>
  </div>`;
}
function renderLetterPage(type){
  const isIn=type==="masuk", title=isIn?"Surat Masuk":"Surat Keluar";
  content.innerHTML=pageHead(title,isIn?"Kelola surat yang diterima oleh desa.":"Kelola surat yang diterbitkan oleh desa.",
    `<div class="page-actions"><button class="btn btn-primary" id="addLetter"><i data-lucide="plus"></i>Tambah Surat</button></div>`) +
    `<div class="card table-card"><div class="table-toolbar letter-toolbar">
      <div class="filter-control"><label for="dateFrom">DARI TANGGAL</label><input id="dateFrom" type="date" title="Tanggal mulai"></div>
      <div class="filter-control"><label for="dateTo">SAMPAI TANGGAL</label><input id="dateTo" type="date" title="Tanggal akhir"></div>
      <div class="filter-control filter-category"><label for="categoryFilter">FILTER BERDASARKAN</label><select id="categoryFilter"><option value="">Semua Jenis Surat</option>${classificationOptions()}</select></div>
      <div class="filter-actions"><span>AKSI</span><div><button class="btn" id="resetFilter"><i data-lucide="rotate-ccw"></i>Reset</button><button class="btn" id="printLetters"><i data-lucide="printer"></i>Cetak</button><button class="btn" id="exportLetters"><i data-lucide="download"></i>Export CSV</button></div></div>
    </div><div class="table-wrap"><table class="data-table"><thead><tr>
      <th>NO. SURAT</th><th>NO. KLASIFIKASI</th><th>TANGGAL</th><th>${isIn?"PENGIRIM":"TUJUAN"}</th><th>PERIHAL</th>${isIn?"<th>STATUS</th>":""}<th>DOKUMEN</th><th>AKSI</th>
    </tr></thead><tbody id="letterRows"></tbody></table></div></div>`;
  document.getElementById("addLetter").onclick=()=>renderLetterForm(type);
  const filter=()=>renderRows(type);
  ["categoryFilter","dateFrom","dateTo"].forEach(id=>{const el=document.getElementById(id);el.addEventListener(el.tagName==="SELECT"?"change":"input",filter);});
  document.getElementById("resetFilter").onclick=()=>{["dateFrom","dateTo"].forEach(id=>document.getElementById(id).value="");document.getElementById("categoryFilter").value="";filter();};
  document.getElementById("printLetters").onclick=()=>printFilteredLetters(type,getFilteredRows(type));
  document.getElementById("exportLetters").onclick=()=>exportFilteredLetters(type,getFilteredRows(type));
  renderRows(type);
}
function getFilteredRows(type){
  const isIn=type==="masuk", arr=isIn?state.suratMasuk:state.suratKeluar,q=(state.globalQuery||"").toLowerCase().trim(),code=document.getElementById("categoryFilter")?.value||"",from=document.getElementById("dateFrom")?.value||"",to=document.getElementById("dateTo")?.value||"";
  return arr.filter(x=>{const k=getKlasifikasi(x),text=`${x.nomor} ${k.kode} ${k.nama} ${x.pihak} ${x.perihal}`.toLowerCase(),date=isIn?(x.tanggalDiterima||x.tanggal||""):(x.tanggal||"");return text.includes(q)&&(!code||k.kode===code)&&(!from||date>=from)&&(!to||date<=to)});
}
function renderRows(type){
  const rows=getFilteredRows(type), tbody=document.getElementById("letterRows"), isIn=type==="masuk";
  tbody.innerHTML=rows.length?rows.map(x=>{const arr=isIn?state.suratMasuk:state.suratKeluar,index=arr.indexOf(x),k=getKlasifikasi(x);return `<tr>
    <td><span class="highlight-number">${escapeHtml(x.nomor||"—")}</span></td><td><span class="highlight-classification"><strong>${escapeHtml(k.kode)}</strong><small>${escapeHtml(k.nama)}</small></span></td>
    <td>${formatDate(isIn?(x.tanggalDiterima||x.tanggal):x.tanggal)}</td><td>${escapeHtml(x.pihak||"—")}</td><td>${escapeHtml(x.perihal||"—")}</td>
    ${isIn?`<td><span class="status-badge ${statusClass(x.status||"Diterima")}">${escapeHtml(x.status||"Diterima")}</span></td>`:""}
    <td>${x.fileName?`<div class="document-actions">${fileLink(x,"view")}${x.fileData?fileLink(x,"download"):""}</div>`:"—"}</td><td><div class="row-actions"><button class="small-btn view-action" onclick="viewLetter('${type}',${index})"><i data-lucide="eye"></i>Lihat</button><button class="small-btn edit-action" onclick="editLetter('${type}',${index})"><i data-lucide="pencil"></i>Edit</button><button class="small-btn delete-action" onclick="deleteLetter('${type}',${index})"><i data-lucide="trash-2"></i>Hapus</button></div></td></tr>`}).join(""):empty("Belum ada surat","Tambahkan data surat untuk mulai mengelola arsip.","mail");renderIcons();
}
function renderLetterForm(type, editIndex=null, applicationId=null){
  const isIn=type==="masuk"; const arr=isIn?state.suratMasuk:state.suratKeluar; const old=editIndex!==null?arr[editIndex]:null;
  const linkedApplication = (!isIn && (applicationId || old?.permohonanId)) ? state.pengajuanSurat.find(x=>String(x.id)===String(applicationId || old?.permohonanId) || x.kodeResi===(applicationId || old?.permohonanId) || x.id===old?.permohonanId) : null;
  content.innerHTML=pageHead(editIndex!==null?"Edit Surat":`Tambah ${isIn?"Surat Masuk":"Surat Keluar"}`,isIn?"Catat surat yang diterima dan simpan dokumennya secara terstruktur.":"Catat surat yang diterbitkan dan simpan dokumennya secara terstruktur.",
    `<div class="page-actions"><button class="btn" id="backLetters"><i data-lucide="arrow-left"></i>Kembali</button></div>`) +
    `<div class="card form-card" style="margin-top:14px"><form id="letterForm">
      <div class="form-section"><h3>Informasi Surat</h3><p>Isi data utama surat yang akan dicatat ke dalam sistem.</p>
        ${!isIn ? `<div class="form-grid">
          <div class="form-group full"><label>Surat untuk Pengajuan Surat?</label>
            <div class="radio-row">
              <label class="radio-option"><input type="radio" name="untukPengajuan" value="tidak" ${linkedApplication ? "" : "checked"}> Tidak</label>
              <label class="radio-option"><input type="radio" name="untukPengajuan" value="ya" ${linkedApplication ? "checked" : ""}> Ya</label>
            </div>
          </div>
          <div class="form-group full" id="applicationSelectWrap" style="${linkedApplication ? "" : "display:none"}">
            <label>Nomor Resi Pengajuan <span>*</span></label>
            <select class="form-control" name="permohonanId" id="applicationSelect" ${linkedApplication ? "required" : ""}>
              <option value="">Pilih nomor resi</option>
              ${getAvailableApplicationOptions(linkedApplication?.id || linkedApplication?.kodeResi || "")}
            </select>
            <small class="field-help">Hanya pengajuan dengan status Diproses yang ditampilkan.</small>
          </div>
        </div>` : ""}
        <div class="form-grid">
          <div class="form-group"><label>Nomor Surat <span>*</span></label><input class="form-control" name="nomor" required value="${old?.nomor||""}" placeholder="Contoh: 001/DS/IX/2026"></div>
          <div class="form-group"><label>Tanggal Surat <span>*</span></label><input class="form-control" name="tanggal" type="date" required value="${old?.tanggal||new Date().toISOString().slice(0,10)}"></div>
          ${isIn?`<div class="form-group"><label>Tanggal Diterima <span>*</span></label><input class="form-control" name="tanggalDiterima" type="date" required value="${old?.tanggalDiterima||new Date().toISOString().slice(0,10)}"></div>`:""}
          <div class="form-group"><label>${isIn?"Asal / Pengirim":"Tujuan Surat"} <span>*</span></label><input class="form-control" name="pihak" required value="${escapeHtml(old?.pihak || linkedApplication?.namaPemohon || "")}" placeholder="${isIn?"Nama instansi / pengirim":"Nama instansi / tujuan"}"></div>
          <div class="form-group"><label>Jenis / Klasifikasi Surat <span>*</span></label><select class="form-control" name="kodeKlasifikasi" required><option value="">Pilih jenis surat</option>${classificationOptions(old?.kodeKlasifikasi || linkedApplication?.kodeKlasifikasi || state.klasifikasi.find(k=>k.nama===old?.kategori)?.kode || "")}</select></div>
          <div class="form-group full"><label>Perihal <span>*</span></label><input class="form-control" name="perihal" required value="${old?.perihal||""}" placeholder="Masukkan perihal surat"></div>
        </div>
      </div>
      <div class="form-section"><h3>Detail Pengarsipan</h3><p>Informasi tambahan untuk memudahkan pencarian dan pelacakan dokumen.</p>
        <div class="form-grid">
          ${isIn?`<div class="form-group"><label>Status Surat</label><select class="form-control" name="status">${["Diterima","Diproses","Selesai"].map(s=>`<option ${old?.status===s?"selected":""}>${s}</option>`).join("")}</select></div>`:""}
          <div class="form-group full"><label>Keterangan</label><textarea class="form-control textarea" name="keterangan" placeholder="Tambahkan keterangan jika diperlukan">${old?.keterangan||""}</textarea></div>
        </div>
      </div>
      <div class="form-section"><h3>Dokumen Surat</h3><p>Unggah file surat untuk disimpan sebagai arsip digital.</p>
        <div class="file-drop"><i data-lucide="upload"></i><strong>Pilih dokumen surat</strong><span>PDF, JPG, atau PNG. Frontend sementara hanya menyimpan nama file.</span><input type="file" id="fileInput" accept=".pdf,.jpg,.jpeg,.png" style="margin-top:12px;font-size:10px"></div>
      </div>
      <div class="form-actions"><button type="button" class="btn" id="cancelForm">Batal</button><button type="submit" class="btn btn-primary"><i data-lucide="save"></i>Simpan Surat</button></div>
    </form></div>`;
  document.getElementById("backLetters").onclick=()=>renderLetterPage(type); document.getElementById("cancelForm").onclick=()=>renderLetterPage(type);
  if(!isIn){
    const radios=[...document.querySelectorAll('input[name="untukPengajuan"]')];
    const wrap=document.getElementById("applicationSelectWrap"), select=document.getElementById("applicationSelect");
    const toggleApplication=()=>{
      const yes=document.querySelector('input[name="untukPengajuan"]:checked')?.value==="ya";
      if(wrap) wrap.style.display=yes?"":"none";
      if(select){ select.required=yes; if(!yes) select.value=""; }
    };
    radios.forEach(r=>r.addEventListener("change",toggleApplication));
    toggleApplication();
  }
  document.getElementById("letterForm").onsubmit=e=>{e.preventDefault();const fd=new FormData(e.target),file=document.getElementById("fileInput").files[0];const item=Object.fromEntries(fd.entries());const klas=state.klasifikasi.find(k=>k.kode===item.kodeKlasifikasi);item.kategori=klas?.nama||"";item.fileName=file?file.name:(old?.fileName||"");item.fileData=old?.fileData||"";item.id=old?.id||Date.now();
    if(!isIn){
      const linked = item.untukPengajuan==="ya" ? state.pengajuanSurat.find(x=>String(x.id)===String(item.permohonanId) || x.kodeResi===item.permohonanId) : null;
      item.permohonanId = linked?.id || "";
      item.kodeResiPengajuan = linked?.kodeResi || "";
      delete item.untukPengajuan;
      delete item.status;
    }
    if(!isIn){
      const normalizedNomor=String(item.nomor||"").trim().toLowerCase();
      const duplicateIndex=state.suratKeluar.findIndex((x,index)=>index!==editIndex && String(x.nomor||"").trim().toLowerCase()===normalizedNomor);
      if(duplicateIndex!==-1){
        toast("Nomor surat sudah digunakan. Silakan gunakan nomor lain.");
        const nomorInput=document.querySelector('#letterForm [name="nomor"]');
        nomorInput?.focus();
        return;
      }
    }
    const finish=()=>{
      if(editIndex!==null) arr[editIndex]=item; else arr.unshift(item);
      if(!isIn && item.permohonanId){
        const app=state.pengajuanSurat.find(x=>String(x.id)===String(item.permohonanId));
        if(app && app.status==="Diproses"){ app.status="Selesai"; app.suratKeluarId=item.id; app.tanggalSelesai=item.tanggal||""; }
      }
      save(); go(isIn?"surat-masuk":"surat-keluar"); toast(editIndex!==null?"Surat diperbarui":"Surat berhasil disimpan");
    };
    if(file){const reader=new FileReader();reader.onload=()=>{item.fileData=reader.result;finish()};reader.readAsDataURL(file)}else finish();
  };
}
function formatDate(v){return v?new Intl.DateTimeFormat("id-ID",{day:"2-digit",month:"short",year:"numeric"}).format(new Date(v+"T00:00:00")):"—"}
function formatDetailDateLong(v){return v?new Intl.DateTimeFormat("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(new Date(v+"T00:00:00")):"—"}
function formatDateSlash(v){
  if(!v) return "—";
  const d=new Date(v+"T00:00:00");
  return [String(d.getDate()).padStart(2,"0"),String(d.getMonth()+1).padStart(2,"0"),d.getFullYear()].join("/");
}
window.deleteLetter=(type,i)=>{
  const arr=type==="masuk"?state.suratMasuk:state.suratKeluar;
  if(confirm("Hapus data surat ini?")){arr.splice(i,1);save();renderLetterPage(type);toast("Data surat dihapus")}
}
window.editLetter=(type,i)=>renderLetterForm(type,i);
window.viewLetter=(type,i)=>{
  const isIn=type==="masuk",x=(isIn?state.suratMasuk:state.suratKeluar)[i],k=getKlasifikasi(x);
  content.innerHTML=pageHead("Detail Surat",`Informasi lengkap ${isIn?"surat masuk":"surat keluar"}.`,`<div class="page-actions"><button class="btn" id="backDetail"><i data-lucide="arrow-left"></i>Kembali</button><button class="btn btn-primary" id="editDetail"><i data-lucide="pencil"></i>Edit Surat</button></div>`) +
  `<div class="detail-grid"><div class="card detail-card"><div class="detail-header"><span class="highlight-number">${escapeHtml(x.nomor)}</span>${isIn?`<span class="status-badge ${statusClass(x.status||"Diterima")}">${escapeHtml(x.status||"Diterima")}</span>`:""}</div><div class="detail-list">
  <div><span>Jenis / Klasifikasi</span><strong><span class="highlight-classification inline"><b>${escapeHtml(k.kode)}</b><span>—</span><em>${escapeHtml(k.nama)}</em></span></strong></div>
  <div><span>Tanggal Surat</span><strong class="detail-date"><span>${formatDetailDateLong(x.tanggal)}</span><small>${formatDateSlash(x.tanggal)}</small></strong></div>
  ${isIn?`<div><span>Tanggal Diterima</span><strong class="detail-date"><span>${formatDetailDateLong(x.tanggalDiterima||x.tanggal)}</span><small>${formatDateSlash(x.tanggalDiterima||x.tanggal)}</small></strong></div>`:""}
  <div><span>${isIn?"Asal / Pengirim":"Tujuan Surat"}</span><strong>${escapeHtml(x.pihak)}</strong></div><div><span>Perihal</span><strong>${escapeHtml(x.perihal)}</strong></div><div><span>Keterangan</span><strong>${escapeHtml(x.keterangan||"—")}</strong></div></div></div><div class="card detail-card document-preview"><h3>Dokumen Surat</h3>${x.fileData?`<iframe src="${x.fileData}" title="Preview dokumen"></iframe><a class="btn btn-primary" href="${x.fileData}" download="${escapeHtml(x.fileName||"dokumen")}"><i data-lucide="download"></i>Download Dokumen</a>`:empty("Dokumen belum tersedia","Belum ada file yang diunggah.","file-text")}</div></div>`;
  document.getElementById("backDetail").onclick=()=>renderLetterPage(type);document.getElementById("editDetail").onclick=()=>renderLetterForm(type,i);renderIcons();
}
function getArchiveRows(){
  return [
    ...state.suratMasuk.map((x,index)=>({...x,jenis:"Surat Masuk",sumber:"Masuk",archiveType:"masuk",archiveIndex:index,archiveDate:x.tanggalDiterima||x.tanggal||""})),
    ...state.suratKeluar.map((x,index)=>({...x,jenis:"Surat Keluar",sumber:"Keluar",archiveType:"keluar",archiveIndex:index,archiveDate:x.tanggal||""}))
  ];
}


function getAvailableApplications(){
  return state.pengajuanSurat.filter(x=>x.status==="Diproses");
}
function getAvailableApplicationOptions(selectedId=""){
  return getAvailableApplications().map(x=>{
    const id=String(x.id);
    return `<option value="${escapeHtml(id)}" ${String(selectedId)===id?"selected":""}>${escapeHtml(x.kodeResi)} — ${escapeHtml(x.namaPemohon)} — ${escapeHtml(x.jenisSurat||"")}</option>`;
  }).join("");
}
function applicationStatusClass(status){
  return ({'Menunggu Verifikasi':'status-waiting','Diproses':'status-processing','Selesai':'status-success','Ditolak':'status-rejected'})[status] || 'status-waiting';
}
function renderPengajuanSurat(){
  content.innerHTML=pageHead("Daftar Pengajuan Surat","Kelola permohonan surat yang diajukan oleh warga melalui portal pengajuan surat.",
    `<div class="page-actions"><span class="module-note"><i data-lucide="info"></i>Status pengajuan berubah berdasarkan proses verifikasi dan pembuatan Surat Keluar.</span></div>`) +
    `<div class="card table-card">
      <div class="table-toolbar application-toolbar">
        <div class="filter-control"><label>FILTER STATUS</label>
          <select id="applicationStatusFilter"><option value="">Semua Status</option><option>Menunggu Verifikasi</option><option>Diproses</option><option>Selesai</option><option>Ditolak</option></select>
        </div>
        <div class="filter-control"><label>DARI TANGGAL</label><input id="applicationDateFrom" type="date" title="Tanggal pengajuan mulai"></div>
        <div class="filter-control"><label>SAMPAI TANGGAL</label><input id="applicationDateTo" type="date" title="Tanggal pengajuan sampai"></div>
        <div class="filter-actions"><span>AKSI</span><div><button class="btn" id="resetApplicationFilter"><i data-lucide="rotate-ccw"></i>Reset</button></div></div>
      </div>
      <div class="table-wrap"><table class="data-table"><thead><tr>
        <th>KODE RESI</th><th>PEMOHON</th><th>JENIS SURAT</th><th>TANGGAL PENGAJUAN</th><th>STATUS</th><th>DOKUMEN</th><th>AKSI</th>
      </tr></thead><tbody id="applicationRows"></tbody></table></div>
    </div>`;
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
    const tbody=document.getElementById("applicationRows");
    tbody.innerHTML=filtered.length?filtered.map(x=>{
      const i=state.pengajuanSurat.indexOf(x);
      const docs=x.dokumen?.length || (x.fileName?1:0);
      return `<tr>
        <td><span class="highlight-number">${escapeHtml(x.kodeResi||"—")}</span></td>
        <td><strong>${escapeHtml(x.namaPemohon||"—")}</strong><small class="table-subtext">${escapeHtml(x.noHp||"")}</small></td>
        <td>${escapeHtml(x.jenisSurat||"—")}</td>
        <td>${formatDate(x.tanggalPengajuan||"")}</td>
        <td><span class="status-badge ${applicationStatusClass(x.status)}">${escapeHtml(x.status||"—")}</span></td>
        <td>${docs?`<span class="document-count"><i data-lucide="paperclip"></i>${docs} file</span>`:"—"}</td>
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
window.verifyPengajuan=(i)=>{
  const x=state.pengajuanSurat[i]; if(!x)return;
  x.status="Diproses"; x.tanggalVerifikasi=new Date().toISOString().slice(0,10);
  save(); renderPengajuanSurat(); toast("Pengajuan diverifikasi dan masuk ke proses");
};
window.rejectPengajuan=(i)=>{
  const x=state.pengajuanSurat[i]; if(!x)return;
  showApplicationModal("Tolak Pengajuan Surat",`Tolak pengajuan ${escapeHtml(x.kodeResi)}?`,true,(reason)=>{
    x.status="Ditolak"; x.alasanPenolakan=reason; x.tanggalDitolak=new Date().toISOString().slice(0,10);
    save(); renderPengajuanSurat(); toast("Pengajuan ditolak");
  });
};
window.cancelPengajuan=(i)=>{
  const x=state.pengajuanSurat[i]; if(!x)return;
  showApplicationModal("Batalkan proses pengajuan?","Pengajuan akan dikembalikan ke status Menunggu Verifikasi.",false,()=>{
    x.status="Menunggu Verifikasi"; x.tanggalVerifikasi=""; x.suratKeluarId=""; x.tanggalSelesai="";
    save(); renderPengajuanSurat(); toast("Pengajuan dikembalikan ke Menunggu Verifikasi");
  });
};
function showApplicationModal(title,body,withReason,onConfirm){
  const old=document.getElementById("applicationModal"); if(old)old.remove();
  const modal=document.createElement("div"); modal.className="modal-backdrop"; modal.id="applicationModal";
  modal.innerHTML=`<div class="modal-card">
    <button class="modal-close" id="closeApplicationModal"><i data-lucide="x"></i></button>
    <h3>${title}</h3><p>${body}</p>
    ${withReason?`<div class="form-group"><label>Alasan Penolakan <span>*</span></label><textarea id="applicationRejectReason" class="form-control textarea" placeholder="Masukkan alasan penolakan" required></textarea></div>`:""}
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
        <div><span>Dokumen Pendukung</span><strong>${x.fileName?fileLink(x,"view"):"Tidak ada dokumen yang diunggah."}</strong></div>
      </div></div>
      <div class="card detail-card"><div class="card-title"><div><h3>Riwayat Proses</h3><p>Perubahan status pengajuan.</p></div></div>
        <div class="timeline">${applicationTimeline(x)}</div>
      </div>
    </div>`;
  document.getElementById("backApplications").onclick=renderPengajuanSurat; renderIcons();
};
function applicationTimeline(x){
  const steps=[["Menunggu Verifikasi",x.tanggalPengajuan],["Diproses",x.tanggalVerifikasi],["Selesai",x.tanggalSelesai],["Ditolak",x.tanggalDitolak]];
  return steps.filter((s,i)=>s[1] || s[0]==="Menunggu Verifikasi").map(s=>`<div class="timeline-item ${s[0]===x.status?"current":""}"><span></span><div><strong>${s[0]}</strong><small>${s[1]?formatDate(s[1]):"Belum tercatat"}</small></div></div>`).join("");
}

function renderArchive(){
  content.innerHTML=pageHead("Arsip Dokumen","Gabungan arsip Surat Masuk dan Surat Keluar. Data hanya untuk melihat dan mengunduh dokumen.",
    `<div class="page-actions"><button class="btn" id="resetArchive"><i data-lucide="rotate-ccw"></i>Reset Filter</button></div>`) +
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
            <th>NO. SURAT</th><th>JENIS</th><th>TANGGAL</th><th>PIHAK</th><th>PERIHAL</th><th>KATEGORI</th><th>DOKUMEN</th><th>AKSI</th>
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
    const doc=x.fileData
      ? `<div class="document-actions">${fileLink(x,"view")}${fileLink(x,"download")}</div>`
      : (x.fileName?`<span class="file-name">${escapeHtml(x.fileName)}</span>`:"—");
    return `<tr>
      <td><strong>${escapeHtml(x.nomor||"—")}</strong></td>
      <td><span class="archive-source ${x.sumber==="Masuk"?"incoming":"outgoing"}">${escapeHtml(x.jenis)}</span></td>
      <td>${formatDate(x.archiveDate)}</td>
      <td>${escapeHtml(x.pihak||"—")}</td>
      <td>${escapeHtml(x.perihal||"—")}</td>
      <td><span class="highlight-classification"><strong>${escapeHtml(k.kode||"—")}</strong><small>${escapeHtml(k.nama||"—")}</small></span></td>
      <td>${doc}</td>
      <td><div class="row-actions"><button class="small-btn view-action" onclick="viewArchiveLetter('${x.archiveType}',${x.archiveIndex})"><i data-lucide="eye"></i>Lihat Detail</button></div></td>
    </tr>`;
  }).join("") : `<tr><td colspan="8">${empty("Arsip tidak ditemukan","Coba ubah kata pencarian atau filter yang digunakan.","folder-search")}</td></tr>`;
  renderIcons();
}

function renderArchiveDetail(type,index){
  const isIn=type==="masuk";
  const arr=isIn?state.suratMasuk:state.suratKeluar;
  const x=arr[index];
  if(!x){ toast("Data arsip tidak ditemukan"); return renderArchive(); }
  const k=getKlasifikasi(x);
  const archiveDate=isIn?(x.tanggalDiterima||x.tanggal):x.tanggal;

  content.innerHTML=pageHead("Detail Arsip",`Informasi lengkap ${isIn?"surat masuk":"surat keluar"}.`,
    `<div class="page-actions"><button class="btn" id="backArchive"><i data-lucide="arrow-left"></i>Kembali ke Arsip</button></div>`) +
    `<div class="detail-grid">
      <div class="card detail-card">
        <div class="detail-header"><span class="highlight-number">${escapeHtml(x.nomor||"—")}</span>${isIn?`<span class="status-badge ${statusClass(x.status||"Diterima")}">${escapeHtml(x.status||"Diterima")}</span>`:""}</div>
        <div class="detail-list">
          <div><span>Sumber Arsip</span><strong>${isIn?"Surat Masuk":"Surat Keluar"}</strong></div>
          <div><span>Jenis / Klasifikasi</span><strong><span class="highlight-classification inline"><b>${escapeHtml(k.kode||"—")}</b><span>—</span><em>${escapeHtml(k.nama||"—")}</em></span></strong></div>
          <div><span>Tanggal</span><strong class="detail-date"><span>${formatDetailDateLong(archiveDate)}</span><small>${formatDateSlash(archiveDate)}</small></strong></div>
          ${isIn?`<div><span>Tanggal Surat</span><strong>${formatDetailDateLong(x.tanggal)}</strong></div>`:""}
          ${isIn?`<div><span>Tanggal Diterima</span><strong>${formatDetailDateLong(x.tanggalDiterima||x.tanggal)}</strong></div>`:""}
          <div><span>${isIn?"Asal / Pengirim":"Tujuan Surat"}</span><strong>${escapeHtml(x.pihak||"—")}</strong></div>
          <div><span>Perihal</span><strong>${escapeHtml(x.perihal||"—")}</strong></div>
          <div><span>Keterangan</span><strong>${escapeHtml(x.keterangan||"—")}</strong></div>
        </div>
      </div>
      <div class="card detail-card document-preview">
        <h3>Dokumen Surat</h3>
        ${x.fileData
          ? `<iframe src="${x.fileData}" title="Preview dokumen"></iframe><a class="btn btn-primary" href="${x.fileData}" download="${escapeHtml(x.fileName||"dokumen")}"><i data-lucide="download"></i>Download Dokumen</a>`
          : empty("Dokumen belum tersedia",x.fileName?`Nama file: ${escapeHtml(x.fileName)}`:"Belum ada file yang diunggah.","file-text")}
      </div>
    </div>
    <div class="archive-edit-note"><i data-lucide="info"></i><span>Tidak ada Edit/Hapus di halaman Arsip. Jika data perlu diubah, kembali ke halaman Surat ${isIn?"Masuk":"Keluar"}.</span></div>`;
  document.getElementById("backArchive").onclick=()=>renderArchive();
  renderIcons();
}

function viewArchiveLetter(type,index){ renderArchiveDetail(type,index); }

function renderNumbers(){
  const q=(state.globalQuery||"").toLowerCase().trim();
  const rows=state.suratKeluar
    .filter(x=>!q||`${x.nomor||""} ${x.perihal||""} ${x.pihak||""}`.toLowerCase().includes(q))
    .sort((a,b)=>(b.tanggal||"").localeCompare(a.tanggal||""));
  content.innerHTML=pageHead("Nomor Surat","Daftar nomor surat keluar yang sudah pernah digunakan, untuk membantu mencegah nomor surat tumpang tindih. Nomor surat masuk tidak termasuk di sini karena bukan nomor terbitan desa.")+
    `<div class="card table-card"><div class="table-wrap"><table class="data-table"><thead><tr><th>NO. SURAT</th><th>TANGGAL SURAT</th><th>KLASIFIKASI</th><th>TUJUAN</th><th>PERIHAL</th></tr></thead><tbody>
    ${rows.length?rows.map(x=>{
      const k=getKlasifikasi(x);
      return `<tr><td><span class="highlight-number">${escapeHtml(x.nomor||"—")}</span></td><td>${formatDate(x.tanggal)}</td><td><span class="highlight-classification"><strong>${escapeHtml(k.kode||"—")}</strong><small>${escapeHtml(k.nama||"—")}</small></span></td><td>${escapeHtml(x.pihak||"—")}</td><td>${escapeHtml(x.perihal||"—")}</td></tr>`;
    }).join(""):`<tr><td colspan="5">${empty(q?"Nomor surat tidak ditemukan":"Belum ada nomor surat",q?"Coba ubah kata pencarian.":"Data akan muncul otomatis setelah Surat Keluar diinput.","hash")}</td></tr>`}
    </tbody></table></div></div>`;
}
function renderHistory(){renderSimple("Riwayat Arsip","Riwayat data surat dan dokumen yang pernah dikelola.","history")}
function renderSimple(title,desc,icon){
  const q=(state.globalQuery||"").toLowerCase().trim();
  const all=[...state.suratMasuk,...state.suratKeluar]
    .sort((a,b)=>(b.tanggal||"").localeCompare(a.tanggal||""))
    .filter(x=>!q || `${x.nomor||""} ${x.perihal||""} ${x.pihak||""}`.toLowerCase().includes(q));
  content.innerHTML=pageHead(title,desc)+`<div class="simple-list">${all.length?all.map(x=>`<div class="list-row"><div><strong>${escapeHtml(x.nomor)}</strong><span>${escapeHtml(x.perihal)} · ${escapeHtml(x.pihak)}</span></div><span>${formatDate(x.tanggal)}</span></div>`).join(""):`<div class="card">${empty(q?"Nomor surat tidak ditemukan":"Belum ada data",q?"Coba ubah kata pencarian.":"Data akan muncul setelah surat ditambahkan.",icon)}</div>`}</div>`;
}
function renderClassification(){
  const q=(state.globalQuery||"").toLowerCase().trim();
  const rows=q?state.klasifikasi.filter(k=>`${k.kode||""} ${k.nama||""} ${k.uraian||""}`.toLowerCase().includes(q)):state.klasifikasi;
  content.innerHTML=pageHead("Klasifikasi / Jenis Surat","Kelola data referensi jenis surat yang akan digunakan pada form Surat Masuk dan Surat Keluar.",
    `<div class="page-actions"><button class="btn btn-primary" id="addClass"><i data-lucide="plus"></i>Tambah Jenis Surat</button></div>`) +
    `<div class="card table-card"><div class="table-toolbar"><div><strong>Master Data Jenis Surat</strong><p class="toolbar-note">Data di sini otomatis menjadi pilihan pada form pencatatan surat.</p></div></div>
    <div class="table-wrap"><table class="data-table"><thead><tr><th>KODE</th><th>NAMA JENIS SURAT</th><th>URAIAN / KETERANGAN</th><th>AKSI</th></tr></thead><tbody>
    ${rows.map(k=>{const i=state.klasifikasi.indexOf(k);return `<tr><td><span class="highlight-classification code-only"><strong>${escapeHtml(k.kode)}</strong></span></td><td><strong>${escapeHtml(k.nama)}</strong></td><td>${escapeHtml(k.uraian||"—")}</td><td><div class="row-actions"><button class="small-btn edit-action" onclick="editClassification(${i})"><i data-lucide="pencil"></i>Edit</button><button class="small-btn delete-action" onclick="deleteClassification(${i})"><i data-lucide="trash-2"></i>Hapus</button></div></td></tr>`}).join("") || `<tr><td colspan="4">${empty(q?"Jenis surat tidak ditemukan":"Belum ada jenis surat",q?"Coba ubah kata pencarian.":"Tambahkan master data jenis surat.","tags")}</td></tr>`}
    </tbody></table></div></div>`;
  document.getElementById("addClass").onclick=()=>showClassificationForm();
  lucide.createIcons();
}
function showClassificationForm(index=null){
  const old=index!==null?state.klasifikasi[index]:null;
  const modal=document.createElement("div"); modal.className="modal-backdrop";
  modal.innerHTML=`<div class="modal-card"><div class="modal-head"><div><h3>${index!==null?"Edit":"Tambah"} Jenis Surat</h3><p>Data ini akan muncul sebagai pilihan pada form surat.</p></div><button type="button" class="modal-close" id="closeClass" aria-label="Tutup"><i data-lucide="x"></i></button></div>
  <form id="classForm" novalidate><div class="form-grid"><div class="form-group"><label>Kode Jenis Surat <span>*</span></label><input class="form-control" name="kode" required value="${escapeHtml(old?.kode||"")}" placeholder="Contoh: 001"></div>
  <div class="form-group"><label>Nama Jenis Surat <span>*</span></label><input class="form-control" name="nama" required value="${escapeHtml(old?.nama||"")}" placeholder="Contoh: Surat Permohonan"></div>
  <div class="form-group full"><label>Uraian / Keterangan</label><textarea class="form-control textarea" name="uraian" placeholder="Penjelasan singkat mengenai jenis surat">${escapeHtml(old?.uraian||"")}</textarea></div></div>
  <div class="form-actions"><button type="button" class="btn" id="cancelClass">Batal</button><button type="submit" class="btn btn-primary" id="saveClass"><i data-lucide="save"></i>Simpan</button></div></form></div>`;
  document.body.appendChild(modal); lucide.createIcons();
  const close=()=>modal.remove();
  modal.querySelector("#closeClass").onclick=close; modal.querySelector("#cancelClass").onclick=close;
  modal.querySelector("#classForm").onsubmit=e=>{
    e.preventDefault();
    const form=e.currentTarget;
    const kode=form.elements.kode.value.trim();
    const nama=form.elements.nama.value.trim();
    const uraian=form.elements.uraian.value.trim();

    if(!kode || !nama){
      if(!kode) form.elements.kode.focus();
      else form.elements.nama.focus();
      toast("Kode dan nama jenis surat wajib diisi");
      return;
    }

    const duplicate=state.klasifikasi.some((k,i)=>k.kode.toLowerCase()===kode.toLowerCase() && i!==index);
    if(duplicate){
      form.elements.kode.focus();
      toast("Kode jenis surat sudah digunakan");
      return;
    }

    const data={kode,nama,uraian};
    if(index!==null) state.klasifikasi[index]={...state.klasifikasi[index],...data};
    else state.klasifikasi.push({...data,id:kode});

    save();
    close();
    renderClassification();
    toast(index!==null ? "Jenis surat berhasil diperbarui" : "Jenis surat berhasil disimpan");
  };
}
window.editClassification=i=>showClassificationForm(i);
window.deleteClassification=i=>{
  if(confirm("Hapus jenis surat ini? Surat yang sudah tersimpan tidak ikut terhapus.")){state.klasifikasi.splice(i,1);save();renderClassification();toast("Jenis surat dihapus")}
}
const officialHolidays = {
  2026: {
    "2026-01-01": {name:"Tahun Baru 2026 Masehi", type:"Libur Nasional"},
    "2026-01-16": {name:"Isra Mikraj Nabi Muhammad SAW", type:"Libur Nasional"},
    "2026-02-16": {name:"Tahun Baru Imlek 2577 Kongzili", type:"Cuti Bersama"},
    "2026-02-17": {name:"Tahun Baru Imlek 2577 Kongzili", type:"Libur Nasional"},
    "2026-03-18": {name:"Hari Suci Nyepi (Tahun Baru Saka 1948)", type:"Cuti Bersama"},
    "2026-03-19": {name:"Hari Suci Nyepi (Tahun Baru Saka 1948)", type:"Libur Nasional"},
    "2026-03-20": {name:"Hari Raya Idulfitri 1447 H", type:"Cuti Bersama"},
    "2026-03-21": {name:"Hari Raya Idulfitri 1447 H", type:"Libur Nasional"},
    "2026-03-22": {name:"Hari Raya Idulfitri 1447 H", type:"Libur Nasional"},
    "2026-03-23": {name:"Hari Raya Idulfitri 1447 H", type:"Cuti Bersama"},
    "2026-03-24": {name:"Hari Raya Idulfitri 1447 H", type:"Cuti Bersama"},
    "2026-04-03": {name:"Wafat Yesus Kristus", type:"Libur Nasional"},
    "2026-04-05": {name:"Kebangkitan Yesus Kristus (Paskah)", type:"Libur Nasional"},
    "2026-05-01": {name:"Hari Buruh Internasional", type:"Libur Nasional"},
    "2026-05-14": {name:"Kenaikan Yesus Kristus", type:"Libur Nasional"},
    "2026-05-15": {name:"Kenaikan Yesus Kristus", type:"Cuti Bersama"},
    "2026-05-27": {name:"Hari Raya Iduladha 1447 H", type:"Libur Nasional"},
    "2026-05-28": {name:"Hari Raya Iduladha 1447 H", type:"Cuti Bersama"},
    "2026-05-31": {name:"Hari Raya Waisak 2570 BE", type:"Libur Nasional"},
    "2026-06-01": {name:"Hari Lahir Pancasila", type:"Libur Nasional"},
    "2026-06-16": {name:"1 Muharam 1448 H (Tahun Baru Islam)", type:"Libur Nasional"},
    "2026-08-17": {name:"Proklamasi Kemerdekaan", type:"Libur Nasional"},
    "2026-08-25": {name:"Maulid Nabi Muhammad SAW", type:"Libur Nasional"},
    "2026-12-24": {name:"Kelahiran Yesus Kristus", type:"Cuti Bersama"},
    "2026-12-25": {name:"Kelahiran Yesus Kristus (Natal)", type:"Libur Nasional"}
  },
  2027: {
    "2027-01-01": {name:"Tahun Baru 2027 Masehi", type:"Libur Nasional"},
    "2027-01-05": {name:"Isra Mikraj Nabi Muhammad SAW", type:"Libur Nasional"},
    "2027-02-05": {name:"Tahun Baru Imlek 2578 Kongzili", type:"Cuti Bersama"},
    "2027-02-06": {name:"Tahun Baru Imlek 2578 Kongzili", type:"Libur Nasional"},
    "2027-03-08": {name:"Hari Suci Nyepi (Tahun Baru Saka 1949)", type:"Libur Nasional"},
    "2027-03-09": {name:"Hari Raya Idulfitri 1448 H", type:"Cuti Bersama"},
    "2027-03-10": {name:"Hari Raya Idulfitri 1448 H", type:"Libur Nasional"},
    "2027-03-11": {name:"Hari Raya Idulfitri 1448 H", type:"Libur Nasional"},
    "2027-03-12": {name:"Hari Raya Idulfitri 1448 H", type:"Cuti Bersama"},
    "2027-03-15": {name:"Hari Raya Idulfitri 1448 H", type:"Cuti Bersama"},
    "2027-03-25": {name:"Wafat Yesus Kristus", type:"Cuti Bersama"},
    "2027-03-26": {name:"Wafat Yesus Kristus", type:"Libur Nasional"},
    "2027-03-28": {name:"Hari Kebangkitan Yesus Kristus (Paskah)", type:"Libur Nasional"},
    "2027-05-01": {name:"Hari Buruh Internasional", type:"Libur Nasional"},
    "2027-05-06": {name:"Kenaikan Yesus Kristus", type:"Libur Nasional"},
    "2027-05-17": {name:"Hari Raya Iduladha 1448 H", type:"Libur Nasional"},
    "2027-05-18": {name:"Hari Raya Iduladha 1448 H", type:"Cuti Bersama"},
    "2027-05-19": {name:"Hari Raya Waisak 2571 BE", type:"Cuti Bersama"},
    "2027-05-20": {name:"Hari Raya Waisak 2571 BE", type:"Libur Nasional"},
    "2027-06-01": {name:"Hari Lahir Pancasila", type:"Libur Nasional"},
    "2027-06-06": {name:"1 Muharam Tahun Baru Islam 1449 H", type:"Libur Nasional"},
    "2027-08-15": {name:"Maulid Nabi Muhammad SAW", type:"Libur Nasional"},
    "2027-08-17": {name:"Proklamasi Kemerdekaan", type:"Libur Nasional"},
    "2027-12-24": {name:"Kelahiran Yesus Kristus (Natal)", type:"Cuti Bersama"},
    "2027-12-25": {name:"Kelahiran Yesus Kristus (Natal)", type:"Libur Nasional"}
  }
};

let calendarCursor = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let calendarSelected = new Date();

function calendarKey(d){
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
function renderCalendar(){
  const year=calendarCursor.getFullYear(), month=calendarCursor.getMonth();
  const monthName=new Intl.DateTimeFormat("id-ID",{month:"long",year:"numeric"}).format(calendarCursor);
  const first=new Date(year,month,1), start=(first.getDay()+6)%7;
  const daysInMonth=new Date(year,month+1,0).getDate();
  const prevDays=new Date(year,month,0).getDate();
  const holidays=officialHolidays[year]||{};
  const selectedKey=calendarKey(calendarSelected);
  const todayKey=calendarKey(new Date());
  const names=["Sen","Sel","Rab","Kam","Jum","Sab","Min"];
  let cells="";
  for(let i=0;i<42;i++){
    const day=i-start+1;
    let d, muted=false;
    if(day<1){d=new Date(year,month-1,prevDays+day);muted=true;}
    else if(day>daysInMonth){d=new Date(year,month+1,day-daysInMonth);muted=true;}
    else d=new Date(year,month,day);
    const key=calendarKey(d), holiday=officialHolidays[d.getFullYear()]?.[key];
    const classes=["calendar-day",muted?"muted":"",key===todayKey?"today":"",key===selectedKey?"selected":"",holiday?(holiday.type==="Cuti Bersama"?"joint-leave":"holiday"):""] .filter(Boolean).join(" ");
    cells+=`<button class="${classes}" data-calendar-date="${key}"><span>${d.getDate()}</span>${holiday?`<i class="calendar-dot ${holiday.type==="Cuti Bersama"?"joint":"national"}"></i>`:""}</button>`;
  }
  const selectedHoliday=officialHolidays[calendarSelected.getFullYear()]?.[selectedKey];
  const selectedDateText=new Intl.DateTimeFormat("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(calendarSelected);
  const eventHtml=selectedHoliday
    ? `<div class="calendar-event"><span class="calendar-event-type ${selectedHoliday.type==="Cuti Bersama"?"joint":"national"}">${selectedHoliday.type}</span><strong>${escapeHtml(selectedHoliday.name)}</strong><span>${selectedDateText}</span></div>`
    : `<div class="calendar-no-event"><i data-lucide="calendar-check"></i><strong>Tidak ada hari libur</strong><span>${selectedDateText}</span></div>`;
  content.innerHTML=pageHead("Kalender","Lihat tanggal, hari libur nasional, dan cuti bersama Indonesia.",
    `<div class="page-actions"><button class="btn" id="calendarToday"><i data-lucide="calendar-days"></i>Hari Ini</button></div>`)+
    `<div class="calendar-layout"><div class="card calendar-card"><div class="calendar-toolbar"><button class="calendar-nav" id="calendarPrev" aria-label="Bulan sebelumnya"><i data-lucide="chevron-left"></i></button><h2>${monthName}</h2><button class="calendar-nav" id="calendarNext" aria-label="Bulan berikutnya"><i data-lucide="chevron-right"></i></button></div><div class="calendar-weekdays">${names.map(n=>`<span>${n}</span>`).join("")}</div><div class="calendar-grid">${cells}</div><div class="calendar-legend"><span><i class="legend-dot national"></i>Libur Nasional</span><span><i class="legend-dot joint"></i>Cuti Bersama</span><span><i class="legend-dot today"></i>Hari Ini</span></div></div><div class="card calendar-detail"><h3>Detail Tanggal</h3>${eventHtml}<div class="calendar-note"><i data-lucide="info"></i><span>Data hari libur mengikuti ketetapan pemerintah untuk tahun yang tersedia pada kalender.</span></div></div></div>`;
  document.getElementById("calendarPrev").onclick=()=>{calendarCursor=new Date(year,month-1,1);renderCalendar()};
  document.getElementById("calendarNext").onclick=()=>{calendarCursor=new Date(year,month+1,1);renderCalendar()};
  document.getElementById("calendarToday").onclick=()=>{const n=new Date();calendarCursor=new Date(n.getFullYear(),n.getMonth(),1);calendarSelected=n;renderCalendar()};
  document.querySelectorAll("[data-calendar-date]").forEach(btn=>btn.onclick=()=>{const [y,m,d]=btn.dataset.calendarDate.split("-").map(Number);calendarSelected=new Date(y,m-1,d);if(y!==year||m-1!==month)calendarCursor=new Date(y,m-1,1);renderCalendar()});
  lucide.createIcons();
}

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

function renderDataPegawai(){
  const q=(state.globalQuery||"").toLowerCase().trim();
  const rows=state.dataPegawai.filter(x=>(state.dataPegawaiFilter==='all'||x.status==='Aktif') && (!q || `${x.nama||""} ${x.nipnik||""} ${x.jabatan||""} ${x.hp||""}`.toLowerCase().includes(q)));
  content.innerHTML=pageHead("Data Pegawai","Kelola data dasar pegawai desa.",`<div class="page-actions"><button class="btn btn-primary" id="addPegawai"><i data-lucide="plus"></i>Tambah Data</button></div>`)+
  `<div class="card table-card"><div class="table-toolbar"><div><strong>Data Pegawai</strong><p class="toolbar-note">Data dasar pegawai yang dapat dipilih saat membuat akun pengguna.</p></div>${userMgmtFilter("STATUS DATA",state.dataPegawaiFilter,"setPegawaiFilter")}</div>
  <div class="table-wrap"><table class="data-table"><thead><tr><th>NAMA</th><th>NIP/NIK</th><th>JABATAN</th><th>NO. HP</th><th>STATUS</th><th>AKSI</th></tr></thead><tbody>
  ${rows.length?rows.map(x=>`<tr><td><strong>${escapeHtml(x.nama)}</strong></td><td>${escapeHtml(x.nipnik||"—")}</td><td>${escapeHtml(x.jabatan)}</td><td>${escapeHtml(x.hp||"—")}</td><td>${userStatusBadge(x.status)}</td><td><div class="row-actions"><button class="small-btn edit-action" onclick="editPegawai('${x.id}')"><i data-lucide="pencil"></i>Edit</button>${x.status==='Aktif'?`<button class="small-btn delete-action" onclick="nonaktifkanPegawai('${x.id}')"><i data-lucide="user-round-x"></i>Nonaktifkan</button>`:`<button class="small-btn edit-action" onclick="aktifkanPegawai('${x.id}')"><i data-lucide="user-round-check"></i>Aktifkan</button>`}</div></td></tr>`).join(""):`<tr><td colspan="6">${empty(q?"Data pegawai tidak ditemukan":"Belum ada data pegawai",q?"Coba ubah kata pencarian.":"Tambahkan data pegawai terlebih dahulu.","contact-round")}</td></tr>`}
  </tbody></table></div></div>`;
  document.getElementById("addPegawai").onclick=()=>showPegawaiForm();
}
function setPegawaiFilter(v){state.dataPegawaiFilter=v;renderDataPegawai();renderIcons();}
function showPegawaiForm(id=null){
  const old=id?state.dataPegawai.find(x=>x.id===id):null;
  const modal=document.createElement("div");modal.className="modal-backdrop";
  modal.innerHTML=`<div class="modal-card"><div class="modal-head"><div><h3>${old?'Edit':'Tambah'} Data Pegawai</h3><p>Data dasar pegawai desa.</p></div><button class="modal-close" id="closeUserModal"><i data-lucide="x"></i></button></div><form id="pegawaiForm"><div class="form-grid"><div class="form-group full"><label>Nama <span>*</span></label><input class="form-control" name="nama" required value="${escapeHtml(old?.nama||"")}"></div><div class="form-group"><label>NIP/NIK</label><input class="form-control" name="nipnik" value="${escapeHtml(old?.nipnik||"")}"></div><div class="form-group"><label>Jabatan <span>*</span></label><input class="form-control" name="jabatan" required value="${escapeHtml(old?.jabatan||"")}"></div><div class="form-group"><label>No. HP</label><input class="form-control" name="hp" value="${escapeHtml(old?.hp||"")}"></div><div class="form-group"><label>Status</label><select class="form-control" name="status"><option ${(!old||old.status==='Aktif')?'selected':''}>Aktif</option><option ${old?.status==='Nonaktif'?'selected':''}>Nonaktif</option></select></div></div><div class="form-actions"><button type="button" class="btn" id="cancelUserModal">Batal</button><button type="submit" class="btn btn-primary"><i data-lucide="save"></i>Simpan</button></div></form></div>`;
  document.body.appendChild(modal);renderIcons();const close=()=>modal.remove();modal.querySelector("#closeUserModal").onclick=close;modal.querySelector("#cancelUserModal").onclick=close;
  modal.querySelector("#pegawaiForm").onsubmit=e=>{e.preventDefault();const f=e.currentTarget;const data={id:old?.id||`pg-${Date.now()}`,nama:f.nama.value.trim(),nipnik:f.nipnik.value.trim(),jabatan:f.jabatan.value.trim(),hp:f.hp.value.trim(),status:f.status.value};if(!data.nama||!data.jabatan){toast("Nama dan jabatan wajib diisi");return;}const i=state.dataPegawai.findIndex(x=>x.id===data.id);if(i>=0)state.dataPegawai[i]=data;else state.dataPegawai.push(data);save();close();renderDataPegawai();renderIcons();toast(old?"Data pegawai diperbarui":"Data pegawai berhasil disimpan");};
}
function editPegawai(id){showPegawaiForm(id)}
function nonaktifkanPegawai(id){const x=state.dataPegawai.find(x=>x.id===id);if(!x)return;if(confirm(`Nonaktifkan data ${x.nama}?`)){x.status="Nonaktif";const akun=state.kelolaPengguna.find(a=>a.source==="Pegawai"&&a.personId===id);if(akun)akun.status="Nonaktif";save();renderDataPegawai();renderIcons();toast("Data pegawai dinonaktifkan")}}
function aktifkanPegawai(id){const x=state.dataPegawai.find(x=>x.id===id);if(x){x.status="Aktif";save();renderDataPegawai();renderIcons();toast("Data pegawai diaktifkan")}}

function renderDataPenggunaLainnya(){
  const q=(state.globalQuery||"").toLowerCase().trim();
  const rows=state.dataPenggunaLainnya.filter(x=>(state.dataPenggunaLainnyaFilter==='all'||x.status==='Aktif') && (!q || `${x.nama||""} ${x.keterangan||""} ${x.hp||""}`.toLowerCase().includes(q)));
  content.innerHTML=pageHead("Data Pengguna Lainnya","Kelola data pengguna non-pegawai yang membutuhkan akses sistem.",`<div class="page-actions"><button class="btn btn-primary" id="addLainnya"><i data-lucide="plus"></i>Tambah Data</button></div>`)+
  `<div class="card table-card"><div class="table-toolbar"><div><strong>Data Pengguna Lainnya</strong><p class="toolbar-note">Digunakan untuk orang non-pegawai yang perlu memiliki akun sistem.</p></div>${userMgmtFilter("STATUS DATA",state.dataPenggunaLainnyaFilter,"setLainnyaFilter")}</div><div class="table-wrap"><table class="data-table"><thead><tr><th>NAMA</th><th>KETERANGAN / ALASAN</th><th>NO. HP</th><th>STATUS</th><th>AKSI</th></tr></thead><tbody>
  ${rows.length?rows.map(x=>`<tr><td><strong>${escapeHtml(x.nama)}</strong></td><td>${escapeHtml(x.keterangan)}</td><td>${escapeHtml(x.hp||"—")}</td><td>${userStatusBadge(x.status)}</td><td><div class="row-actions"><button class="small-btn edit-action" onclick="editLainnya('${x.id}')"><i data-lucide="pencil"></i>Edit</button>${x.status==='Aktif'?`<button class="small-btn delete-action" onclick="nonaktifkanLainnya('${x.id}')"><i data-lucide="user-round-x"></i>Nonaktifkan</button>`:`<button class="small-btn edit-action" onclick="aktifkanLainnya('${x.id}')"><i data-lucide="user-round-check"></i>Aktifkan</button>`}</div></td></tr>`).join(""):`<tr><td colspan="5">${empty(q?"Data pengguna tidak ditemukan":"Belum ada data pengguna lainnya",q?"Coba ubah kata pencarian.":"Tambahkan data non-pegawai terlebih dahulu.","users-round")}</td></tr>`}
  </tbody></table></div></div>`;
  document.getElementById("addLainnya").onclick=()=>showLainnyaForm();
}
function setLainnyaFilter(v){state.dataPenggunaLainnyaFilter=v;renderDataPenggunaLainnya();renderIcons();}
function showLainnyaForm(id=null){
  const old=id?state.dataPenggunaLainnya.find(x=>x.id===id):null;const modal=document.createElement("div");modal.className="modal-backdrop";
  modal.innerHTML=`<div class="modal-card"><div class="modal-head"><div><h3>${old?'Edit':'Tambah'} Data Pengguna Lainnya</h3><p>Data dasar pengguna non-pegawai.</p></div><button class="modal-close" id="closeOtherModal"><i data-lucide="x"></i></button></div><form id="otherForm"><div class="form-grid"><div class="form-group full"><label>Nama <span>*</span></label><input class="form-control" name="nama" required value="${escapeHtml(old?.nama||"")}"></div><div class="form-group full"><label>Keterangan/Alasan <span>*</span></label><input class="form-control" name="keterangan" required value="${escapeHtml(old?.keterangan||"")}" placeholder="Contoh: IT Support"></div><div class="form-group"><label>No. HP</label><input class="form-control" name="hp" value="${escapeHtml(old?.hp||"")}"></div><div class="form-group"><label>Status</label><select class="form-control" name="status"><option ${(!old||old.status==='Aktif')?'selected':''}>Aktif</option><option ${old?.status==='Nonaktif'?'selected':''}>Nonaktif</option></select></div></div><div class="form-actions"><button type="button" class="btn" id="cancelOtherModal">Batal</button><button type="submit" class="btn btn-primary"><i data-lucide="save"></i>Simpan</button></div></form></div>`;
  document.body.appendChild(modal);renderIcons();const close=()=>modal.remove();modal.querySelector("#closeOtherModal").onclick=close;modal.querySelector("#cancelOtherModal").onclick=close;
  modal.querySelector("#otherForm").onsubmit=e=>{e.preventDefault();const f=e.currentTarget;const data={id:old?.id||`ln-${Date.now()}`,nama:f.nama.value.trim(),keterangan:f.keterangan.value.trim(),hp:f.hp.value.trim(),status:f.status.value};if(!data.nama||!data.keterangan){toast("Nama dan keterangan wajib diisi");return;}const i=state.dataPenggunaLainnya.findIndex(x=>x.id===data.id);if(i>=0)state.dataPenggunaLainnya[i]=data;else state.dataPenggunaLainnya.push(data);save();close();renderDataPenggunaLainnya();renderIcons();toast(old?"Data diperbarui":"Data pengguna lainnya berhasil disimpan");};
}
function editLainnya(id){showLainnyaForm(id)}
function nonaktifkanLainnya(id){const x=state.dataPenggunaLainnya.find(x=>x.id===id);if(!x)return;if(confirm(`Nonaktifkan data ${x.nama}?`)){x.status="Nonaktif";const akun=state.kelolaPengguna.find(a=>a.source==="Lainnya"&&a.personId===id);if(akun)akun.status="Nonaktif";save();renderDataPenggunaLainnya();renderIcons();toast("Data pengguna dinonaktifkan")}}
function aktifkanLainnya(id){const x=state.dataPenggunaLainnya.find(x=>x.id===id);if(x){x.status="Aktif";save();renderDataPenggunaLainnya();renderIcons();toast("Data pengguna diaktifkan")}}

function getAccountPeople(){
  const used=new Set(state.kelolaPengguna.filter(x=>x.status!=='Nonaktif').map(x=>`${x.source}:${x.personId}`));
  return {pegawai:state.dataPegawai.filter(x=>x.status==='Aktif'&&!used.has(`Pegawai:${x.id}`)),lainnya:state.dataPenggunaLainnya.filter(x=>x.status==='Aktif'&&!used.has(`Lainnya:${x.id}`))};
}
function renderUsers(){
  const q=(state.globalQuery||"").toLowerCase().trim();
  const rows=state.kelolaPengguna.filter(x=>(state.kelolaPenggunaFilter==='all'||x.status==='Aktif') && (!q || `${x.nama||""} ${x.username||""} ${x.role||""}`.toLowerCase().includes(q)));
  content.innerHTML=pageHead("Kelola Pengguna","Kelola akun dan peran pengguna sistem.",`<div class="page-actions"><button class="btn btn-primary" id="addAccount"><i data-lucide="plus"></i>Tambah Akun</button></div>`)+
  `<div class="card table-card"><div class="table-toolbar"><div><strong>Akun Pengguna</strong><p class="toolbar-note">Akun login terhubung dengan Data Pegawai atau Data Pengguna Lainnya.</p></div>${userMgmtFilter("STATUS AKUN",state.kelolaPenggunaFilter,"setAkunFilter")}</div><div class="table-wrap"><table class="data-table"><thead><tr><th>NAMA</th><th>SUMBER</th><th>USERNAME</th><th>ROLE</th><th>STATUS AKUN</th><th>AKSI</th></tr></thead><tbody>
  ${rows.length?rows.map(x=>`<tr><td><strong>${escapeHtml(x.nama)}</strong></td><td>${sourceBadge(x.source)}</td><td>${escapeHtml(x.username)}</td><td>${roleBadge(x.role)}</td><td>${userStatusBadge(x.status)}</td><td><div class="row-actions"><button class="small-btn edit-action" onclick="editAkun('${x.id}')"><i data-lucide="pencil"></i>Edit</button><button class="small-btn edit-action" onclick="resetPasswordAkun('${x.id}')"><i data-lucide="key-round"></i>Reset Password</button>${x.status==='Aktif'?`<button class="small-btn delete-action" onclick="nonaktifkanAkun('${x.id}')"><i data-lucide="user-round-x"></i>Nonaktifkan</button>`:`<button class="small-btn edit-action" onclick="aktifkanAkun('${x.id}')"><i data-lucide="user-round-check"></i>Aktifkan</button>`}</div></td></tr>`).join(""):`<tr><td colspan="6">${empty(q?"Akun tidak ditemukan":"Belum ada akun pengguna",q?"Coba ubah kata pencarian.":"Tambahkan data pegawai atau pengguna lainnya terlebih dahulu.","users")}</td></tr>`}
  </tbody></table></div></div>`;
  document.getElementById("addAccount").onclick=()=>showAccountForm();
}
function setAkunFilter(v){state.kelolaPenggunaFilter=v;renderUsers();renderIcons();}
function accountName(source,id){const list=source==='Pegawai'?state.dataPegawai:state.dataPenggunaLainnya;return list.find(x=>x.id===id)?.nama||""}
function showAccountForm(id=null){
  const old=id?state.kelolaPengguna.find(x=>x.id===id):null;const people=getAccountPeople();
  let options='<option value="">Pilih Nama</option>';
  if(old){options=`<option value="${escapeHtml(old.source+':'+old.personId)}" selected>${escapeHtml(old.nama)}</option>`}
  else{if(people.pegawai.length)options+=`<optgroup label="Pegawai">${people.pegawai.map(x=>`<option value="Pegawai:${x.id}">${escapeHtml(x.nama)}</option>`).join("")}</optgroup>`;if(people.lainnya.length)options+=`<optgroup label="Pengguna Lainnya">${people.lainnya.map(x=>`<option value="Lainnya:${x.id}">${escapeHtml(x.nama)}</option>`).join("")}</optgroup>`;}
  const modal=document.createElement("div");modal.className="modal-backdrop";
  modal.innerHTML=`<div class="modal-card"><div class="modal-head"><div><h3>${old?'Edit':'Tambah'} Akun Pengguna</h3><p>${old?'Perbarui data akun tanpa menampilkan password.':'Buat akun login dari data orang yang sudah tercatat.'}</p></div><button class="modal-close" id="closeAccountModal"><i data-lucide="x"></i></button></div><form id="accountForm"><div class="form-grid"><div class="form-group full"><label>Pilih Nama <span>*</span></label><select class="form-control" name="person" required ${old?'disabled':''}>${options}</select></div><div class="form-group"><label>Username <span>*</span></label><input class="form-control" name="username" required value="${escapeHtml(old?.username||"")}"></div>${old?'':`<div class="form-group"><label>Password <span>*</span></label><input class="form-control" name="password" type="password" autocomplete="new-password" required></div>`}<div class="form-group"><label>Role <span>*</span></label><select class="form-control" name="role"><option ${(!old||old.role==='Admin')?'selected':''}>Admin</option><option ${old?.role==='Operator'?'selected':''}>Operator</option></select></div><div class="form-group"><label>Status Akun</label><select class="form-control" name="status"><option ${(!old||old.status==='Aktif')?'selected':''}>Aktif</option><option ${old?.status==='Nonaktif'?'selected':''}>Nonaktif</option></select></div><div class="form-group full"><p class="password-helper">Password hanya diinput saat membuat akun dan tidak ditampilkan kembali. Jika lupa, gunakan Reset Password.</p></div></div><div class="form-actions"><button type="button" class="btn" id="cancelAccountModal">Batal</button><button type="submit" class="btn btn-primary"><i data-lucide="save"></i>Simpan</button></div></form></div>`;
  document.body.appendChild(modal);renderIcons();const close=()=>modal.remove();modal.querySelector("#closeAccountModal").onclick=close;modal.querySelector("#cancelAccountModal").onclick=close;
  modal.querySelector("#accountForm").onsubmit=e=>{e.preventDefault();const f=e.currentTarget;const key=f.person.value;const [source,personId]=key.split(":");const nama=accountName(source,personId);const username=f.username.value.trim();if(!old&&!key){toast("Pilih nama terlebih dahulu");return;}if(!username){toast("Username wajib diisi");return;}if(!old){const password=f.password.value;if(!password){toast("Password wajib diisi");return;}if(state.kelolaPengguna.some(a=>a.username.toLowerCase()===username.toLowerCase())){toast("Username sudah digunakan");return;}state.kelolaPengguna.push({id:`akun-${Date.now()}`,personId,source,nama,username,password,role:f.role.value,status:f.status.value});}else{old.username=username;old.role=f.role.value;old.status=f.status.value;}save();close();renderUsers();renderIcons();toast(old?"Akun diperbarui":"Akun berhasil dibuat");};
}
function editAkun(id){showAccountForm(id)}
function resetPasswordAkun(id){const a=state.kelolaPengguna.find(x=>x.id===id);if(!a)return;const modal=document.createElement("div");modal.className="modal-backdrop";modal.innerHTML=`<div class="modal-card"><div class="modal-head"><div><h3>Reset Password</h3><p>Password lama tidak ditampilkan.</p></div><button class="modal-close" id="closeReset"><i data-lucide="x"></i></button></div><form id="resetForm"><div class="form-group"><label>Password Baru <span>*</span></label><input class="form-control" name="password" type="password" autocomplete="new-password" required></div><div class="form-actions"><button type="button" class="btn" id="cancelReset">Batal</button><button type="submit" class="btn btn-primary"><i data-lucide="key-round"></i>Simpan Password Baru</button></div></form></div>`;document.body.appendChild(modal);renderIcons();const close=()=>modal.remove();modal.querySelector("#closeReset").onclick=close;modal.querySelector("#cancelReset").onclick=close;modal.querySelector("#resetForm").onsubmit=e=>{e.preventDefault();const pass=e.currentTarget.password.value;if(!pass){toast("Password baru wajib diisi");return;}a.password=pass;save();close();toast("Password berhasil direset")}}
function nonaktifkanAkun(id){const a=state.kelolaPengguna.find(x=>x.id===id);if(!a)return;if(confirm(`Nonaktifkan akun ${a.nama}?`)){a.status="Nonaktif";save();renderUsers();renderIcons();toast("Akun dinonaktifkan")}}
function aktifkanAkun(id){const a=state.kelolaPengguna.find(x=>x.id===id);if(a){const person=a.source==='Pegawai'?state.dataPegawai.find(x=>x.id===a.personId):state.dataPenggunaLainnya.find(x=>x.id===a.personId);if(!person||person.status!=='Aktif'){toast("Aktifkan data orang terlebih dahulu");return;}a.status="Aktif";save();renderUsers();renderIcons();toast("Akun diaktifkan")}}

function renderSettings(){content.innerHTML=pageHead("Pengaturan","Pengaturan dasar aplikasi.")+`<div class="card form-card"><div class="info-banner"><i data-lucide="info"></i><span>Gatau mau di isi apa</span></div></div>`}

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
if(themeToggle){
  themeToggle.addEventListener("click",()=>{
    applyTheme(document.body.classList.contains("dark") ? "light" : "dark");
  });
}
document.getElementById("mobileMenu").onclick=()=>document.getElementById("sidebar").classList.toggle("open");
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
initTheme();
if(!localStorage.getItem("desa_user_role")){ localStorage.setItem("desa_user_role","Admin"); }

if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", render); else render();
