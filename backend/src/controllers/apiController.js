const pool = require('../config/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const sendError = (res, status, message) => res.status(status).json({ message });
const appRow = (r) => ({ id: r.id, nomorPengajuan: r.nomor_pengajuan, nama: r.nama, nik: r.nik, noHp: r.no_hp, jenisSurat: r.jenis_surat, kodeKlasifikasi: r.kode_klasifikasi, keperluan: r.keperluan, status: r.status, alasanPenolakan: r.alasan_penolakan, tanggalPengajuan: r.tanggal_pengajuan, tanggalVerifikasi: r.tanggal_verifikasi, tanggalSelesai: r.tanggal_selesai, tanggalDitolak: r.tanggal_ditolak, fileName: r.file_name || '' });
const letterRow = (r) => ({ id: r.id, nomor: r.nomor, tanggal: r.tanggal, tanggalDiterima: r.tanggal_diterima, pihak: r.pihak, kodeKlasifikasi: r.kode_klasifikasi, kategori: r.kategori, perihal: r.perihal, status: r.status, keterangan: r.keterangan, fileName: r.file_name, fileData: r.file_data, kodeResiPengajuan: r.kode_resi_pengajuan, permohonanId: r.kode_resi_pengajuan });

// Dokumen pendukung dari Portal Warga dikirim sebagai data URL (base64), sama seperti file surat masuk/keluar.
const MAX_DOKUMEN_BYTES = 2 * 1024 * 1024; // 2 MB, supaya tetap di bawah batas request Vercel (4,5 MB)
const DOKUMEN_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const checkDokumen = (fileName, fileData) => {
  if (!fileData) return null;
  const match = /^data:([^;,]+);base64,/.exec(fileData);
  if (!match || !DOKUMEN_TYPES.includes(match[1])) return 'Format dokumen pendukung harus PDF, JPG, atau PNG';
  const bytes = Math.floor((fileData.length - match[0].length) * 3 / 4);
  if (bytes > MAX_DOKUMEN_BYTES) return 'Ukuran dokumen pendukung maksimal 2 MB';
  if (!fileName) return 'Nama file dokumen pendukung tidak boleh kosong';
  return null;
};

exports.createApplication = asyncHandler(async (req, res) => {
  const { nama, nik, noHp = '', kodeKlasifikasi = '', keperluan, fileName = '', fileData = '' } = req.body;
  let { jenisSurat } = req.body;
  if (kodeKlasifikasi) {
    const klas = await pool.query('SELECT nama, bisa_diajukan FROM classifications WHERE kode=$1', [kodeKlasifikasi]);
    if (!klas.rows.length || !klas.rows[0].bisa_diajukan) return sendError(res, 400, 'Jenis surat tersebut tidak dapat diajukan secara online');
    jenisSurat = klas.rows[0].nama;
  }
  if (!nama || !nik || !jenisSurat || !keperluan) return sendError(res, 400, 'Nama, NIK, jenis surat, dan keperluan wajib diisi');
  const dokumenError = checkDokumen(fileName, fileData);
  if (dokumenError) return sendError(res, 400, dokumenError);
  const nomor = `REG-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const { rows } = await pool.query(`INSERT INTO applications (nomor_pengajuan,nama,nik,no_hp,jenis_surat,kode_klasifikasi,keperluan,file_name,file_data) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`, [nomor,nama.trim(),nik.trim(),noHp,jenisSurat,kodeKlasifikasi || null,keperluan.trim(),fileData ? String(fileName).slice(0,255) : '',fileData]);
  res.status(201).json({ message: 'Pengajuan surat berhasil dikirim', data: appRow(rows[0]) });
});

exports.getApplications = asyncHandler(async (_req,res) => { const { rows } = await pool.query('SELECT id,nomor_pengajuan,nama,nik,no_hp,jenis_surat,kode_klasifikasi,keperluan,file_name,status,alasan_penolakan,tanggal_pengajuan,tanggal_verifikasi,tanggal_selesai,tanggal_ditolak FROM applications ORDER BY tanggal_pengajuan DESC'); res.json({ message:'Data pengajuan berhasil diambil', data:rows.map(appRow) }); });
exports.trackApplication = asyncHandler(async (req,res) => { const { nik } = req.query; if (!nik) return sendError(res,400,'NIK harus diisi'); const { rows } = await pool.query('SELECT * FROM applications WHERE nomor_pengajuan=$1 AND nik=$2',[req.params.nomor,nik]); if (!rows.length) return sendError(res,404,'Data pengajuan tidak ditemukan. Periksa nomor registrasi dan NIK.'); const x=appRow(rows[0]); res.json({message:'Data pengajuan berhasil ditemukan',data:{nomorPengajuan:x.nomorPengajuan,nama:x.nama,jenisSurat:x.jenisSurat,status:x.status,tanggalPengajuan:x.tanggalPengajuan,alasanPenolakan:x.alasanPenolakan}}); });
exports.getApplication = asyncHandler(async(req,res)=>{const {rows}=await pool.query('SELECT * FROM applications WHERE nomor_pengajuan=$1',[req.params.nomor]); if(!rows.length)return sendError(res,404,'Pengajuan tidak ditemukan');res.json({message:'Detail pengajuan berhasil diambil',data:{...appRow(rows[0]),fileData:rows[0].file_data||''}});});

exports.updateApplicationStatus = asyncHandler(async (req, res) => {
  const { status, alasanPenolakan = '' } = req.body;

  const valid = [
    'Menunggu Verifikasi',
    'Diproses',
    'Selesai',
    'Ditolak'
  ];

  if (!valid.includes(status)) {
    return sendError(res, 400, 'Status pengajuan tidak valid');
  }

  const { rows } = await pool.query(
    `UPDATE applications
     SET
       status = $1::varchar,
       alasan_penolakan = CASE
         WHEN $1::varchar = 'Ditolak' THEN $2::text
         ELSE alasan_penolakan
       END,
       tanggal_verifikasi = CASE
         WHEN $1::varchar = 'Diproses' THEN NOW()
         ELSE tanggal_verifikasi
       END,
       tanggal_selesai = CASE
         WHEN $1::varchar = 'Selesai' THEN NOW()
         ELSE tanggal_selesai
       END,
       tanggal_ditolak = CASE
         WHEN $1::varchar = 'Ditolak' THEN NOW()
         ELSE tanggal_ditolak
       END,
       updated_at = NOW()
     WHERE nomor_pengajuan = $3::varchar
     RETURNING *`,
    [status, alasanPenolakan, req.params.nomor]
  );

  if (!rows.length) {
    return sendError(res, 404, 'Pengajuan tidak ditemukan');
  }

  res.json({
    message: 'Status pengajuan berhasil diperbarui',
    data: appRow(rows[0])
  });
});

const toBisa=(v)=>!(v===false||v==='false'||v===0||v==='0'||v==='Tidak');
exports.getClassifications=asyncHandler(async(_req,res)=>{const {rows}=await pool.query('SELECT * FROM classifications ORDER BY kode');res.json({message:'Data klasifikasi berhasil diambil',data:rows.map(x=>({kode:x.kode,nama:x.nama,uraian:x.uraian,bisaDiajukan:x.bisa_diajukan}))});});
exports.getPublicClassifications=asyncHandler(async(_req,res)=>{const {rows}=await pool.query('SELECT kode,nama FROM classifications WHERE bisa_diajukan ORDER BY kode');res.json({message:'Jenis surat berhasil diambil',data:rows});});
exports.createClassification=asyncHandler(async(req,res)=>{const {kode,nama,uraian='',bisaDiajukan=true}=req.body;if(!kode||!nama)return sendError(res,400,'Kode dan nama klasifikasi harus diisi');try{const {rows}=await pool.query('INSERT INTO classifications(kode,nama,uraian,bisa_diajukan) VALUES($1,$2,$3,$4) RETURNING *',[kode,nama,uraian,toBisa(bisaDiajukan)]);res.status(201).json({message:'Klasifikasi berhasil ditambahkan',data:rows[0]});}catch(e){if(e.code==='23505')return sendError(res,409,'Kode klasifikasi sudah digunakan');throw e;}});
exports.updateClassification=asyncHandler(async(req,res)=>{const {nama,uraian='',bisaDiajukan}=req.body;if(!nama)return sendError(res,400,'Nama klasifikasi harus diisi');const {rows}=await pool.query('UPDATE classifications SET nama=$1,uraian=$2,bisa_diajukan=COALESCE($4,bisa_diajukan),updated_at=NOW() WHERE kode=$3 RETURNING *',[nama,uraian,req.params.kode,bisaDiajukan===undefined?null:toBisa(bisaDiajukan)]);if(!rows.length)return sendError(res,404,'Klasifikasi tidak ditemukan');res.json({message:'Klasifikasi berhasil diperbarui',data:rows[0]});});
exports.deleteClassification=asyncHandler(async(req,res)=>{const {rows}=await pool.query('DELETE FROM classifications WHERE kode=$1 RETURNING *',[req.params.kode]);if(!rows.length)return sendError(res,404,'Klasifikasi tidak ditemukan');res.json({message:'Klasifikasi berhasil dihapus',data:rows[0]});});

exports.getIncoming=asyncHandler(async(_req,res)=>{const {rows}=await pool.query('SELECT * FROM incoming_letters ORDER BY tanggal DESC,id DESC');res.json({message:'Data surat masuk berhasil diambil',data:rows.map(letterRow)});});

exports.createIncoming = asyncHandler(async (req, res) => {
  const x = req.body;

  if (!x.nomor || !x.tanggal || !x.tanggalDiterima || !x.pihak || !x.perihal) {
    return sendError(
      res,
      400,
      'Nomor, tanggal, tanggal diterima, pengirim, dan perihal wajib diisi'
    );
  }

  const nomor = x.nomor.trim();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Periksa nomor pada Surat Masuk, Surat Keluar, dan Arsip.
    const duplicate = await client.query(
      `SELECT 1
       WHERE
         EXISTS (
           SELECT 1 FROM incoming_letters
           WHERE LOWER(TRIM(nomor)) = LOWER(TRIM($1))
         )
         OR EXISTS (
           SELECT 1 FROM outgoing_letters
           WHERE LOWER(TRIM(nomor)) = LOWER(TRIM($1))
         )
         OR EXISTS (
           SELECT 1 FROM archives
           WHERE LOWER(TRIM(nomor)) = LOWER(TRIM($1))
         )
       LIMIT 1`,
      [nomor]
    );

    if (duplicate.rows.length) {
      await client.query('ROLLBACK');
      return sendError(
        res,
        409,
        'Nomor surat sudah digunakan. Silakan gunakan nomor lain.'
      );
    }

    const { rows } = await client.query(
      `INSERT INTO incoming_letters
       (nomor, tanggal, tanggal_diterima, pihak, kode_klasifikasi,
        kategori, perihal, status, keterangan, file_name, file_data)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [
        nomor,
        x.tanggal,
        x.tanggalDiterima,
        x.pihak,
        x.kodeKlasifikasi || null,
        x.kategori || '',
        x.perihal,
        x.status || 'Diterima',
        x.keterangan || '',
        x.fileName || '',
        x.fileData || ''
      ]
    );

    const r = rows[0];

    await client.query(
      `INSERT INTO archives
       (surat_masuk_id, nomor, tanggal, tanggal_arsip, pihak,
        perihal, kode_klasifikasi, kategori, keterangan,
        file_name, file_data, sumber, jenis)
       VALUES ($1,$2,$3,NOW(),$4,$5,$6,$7,$8,$9,$10,'Masuk','Surat Masuk')`,
      [
        r.id,
        r.nomor,
        r.tanggal,
        r.pihak,
        r.perihal,
        r.kode_klasifikasi,
        r.kategori,
        r.keterangan,
        r.file_name,
        r.file_data
      ]
    );

    await client.query('COMMIT');

    res.status(201).json({
      message: 'Surat masuk berhasil disimpan',
      data: letterRow(r)
    });

  } catch (e) {
    await client.query('ROLLBACK');

    if (e.code === '23505') {
      return sendError(
        res,
        409,
        'Nomor surat sudah digunakan. Silakan gunakan nomor lain.'
      );
    }

    throw e;
  } finally {
    client.release();
  }
});

exports.updateIncoming=asyncHandler(async(req,res)=>{const x=req.body;const {rows}=await pool.query(`UPDATE incoming_letters SET nomor=$1,tanggal=$2,tanggal_diterima=$3,pihak=$4,kode_klasifikasi=$5,kategori=$6,perihal=$7,status=$8,keterangan=$9,file_name=$10,file_data=$11,updated_at=NOW() WHERE id=$12 RETURNING *`,[x.nomor,x.tanggal,x.tanggalDiterima,x.pihak,x.kodeKlasifikasi||null,x.kategori||'',x.perihal,x.status||'Diterima',x.keterangan||'',x.fileName||'',x.fileData||'',req.params.id]);if(!rows.length)return sendError(res,404,'Surat masuk tidak ditemukan');const saved=letterRow(rows[0]);await pool.query(`INSERT INTO archives(surat_masuk_id,nomor,tanggal,tanggal_arsip,pihak,perihal,kode_klasifikasi,kategori,keterangan,file_name,file_data,sumber,jenis) VALUES($1,$2,$3,NOW(),$4,$5,$6,$7,$8,$9,$10,'Masuk','Surat Masuk')`,[saved.id,saved.nomor,saved.tanggal,saved.pihak,saved.perihal,saved.kodeKlasifikasi,saved.kategori,saved.keterangan,saved.fileName,saved.fileData]);res.json({message:'Surat masuk berhasil diperbarui',data:saved});});
exports.deleteIncoming=asyncHandler(async(req,res)=>{const {rows}=await pool.query('DELETE FROM incoming_letters WHERE id=$1 RETURNING *',[req.params.id]);if(!rows.length)return sendError(res,404,'Surat masuk tidak ditemukan');res.json({message:'Surat masuk berhasil dihapus',data:letterRow(rows[0])});});

exports.getOutgoing=asyncHandler(async(_req,res)=>{const {rows}=await pool.query('SELECT * FROM outgoing_letters ORDER BY tanggal DESC,id DESC');res.json({message:'Data surat keluar berhasil diambil',data:rows.map(letterRow)});});


exports.createOutgoing = asyncHandler(async (req, res) => {
  const x = req.body;
  // Kosong = surat keluar desa yang tidak berasal dari pengajuan warga.
  const ref = String(x.kodeResiPengajuan || x.permohonanId || '').trim() || null;

  if (!x.nomor || !x.tanggal || !x.pihak || !x.perihal) {
    return sendError(
      res,
      400,
      'Nomor surat, tanggal, tujuan, dan perihal wajib diisi'
    );
  }

  const nomor = x.nomor.trim();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Periksa nomor pada Surat Masuk, Surat Keluar, dan Arsip.
    const duplicate = await client.query(
      `SELECT 1
       WHERE
         EXISTS (
           SELECT 1 FROM incoming_letters
           WHERE LOWER(TRIM(nomor)) = LOWER(TRIM($1))
         )
         OR EXISTS (
           SELECT 1 FROM outgoing_letters
           WHERE LOWER(TRIM(nomor)) = LOWER(TRIM($1))
         )
         OR EXISTS (
           SELECT 1 FROM archives
           WHERE LOWER(TRIM(nomor)) = LOWER(TRIM($1))
         )
       LIMIT 1`,
      [nomor]
    );

    if (duplicate.rows.length) {
      await client.query('ROLLBACK');
      return sendError(
        res,
        409,
        'Nomor surat sudah digunakan. Silakan gunakan nomor lain.'
      );
    }

    const { rows } = await client.query(
      `INSERT INTO outgoing_letters
       (kode_resi_pengajuan, nomor, tanggal, pihak, perihal,
        kode_klasifikasi, kategori, keterangan, file_name, file_data)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [
        ref,
        nomor,
        x.tanggal,
        x.pihak,
        x.perihal,
        x.kodeKlasifikasi || null,
        x.kategori || '',
        x.keterangan || '',
        x.fileName || '',
        x.fileData || ''
      ]
    );

    const r = rows[0];

    await client.query(
      'INSERT INTO letter_numbers(nomor,kode_resi_pengajuan) VALUES($1,$2)',
      [r.nomor, ref]
    );

    await client.query(
      `INSERT INTO archives
       (surat_keluar_id, kode_resi_pengajuan, nomor, tanggal,
        tanggal_arsip, pihak, perihal, kode_klasifikasi,
        kategori, keterangan, file_name, file_data, sumber, jenis, versi)
       VALUES ($1,$2,$3,$4,NOW(),$5,$6,$7,$8,$9,$10,$11,'Keluar','Surat Keluar',1)`,
      [
        r.id, ref, r.nomor, r.tanggal, r.pihak, r.perihal,
        r.kode_klasifikasi, r.kategori, r.keterangan,
        r.file_name, r.file_data
      ]
    );

    await client.query('COMMIT');

    res.status(201).json({
      message: 'Surat keluar berhasil disimpan',
      data: letterRow(r)
    });

  } catch (e) {
    await client.query('ROLLBACK');

    if (e.code === '23505') {
      return sendError(
        res,
        409,
        'Nomor surat sudah digunakan. Silakan gunakan nomor lain.'
      );
    }

    if (e.code === '23503') {
      return sendError(
        res,
        404,
        'Pengajuan dengan nomor registrasi tersebut tidak ditemukan'
      );
    }

    throw e;
  } finally {
    client.release();
  }
});

exports.updateOutgoing = asyncHandler(async (req, res) => {
  const x = req.body;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // :id boleh berisi id surat keluar atau nomor resi pengajuan
    const old = await client.query(
      'SELECT * FROM outgoing_letters WHERE id::text=$1 OR kode_resi_pengajuan=$1 FOR UPDATE',
      [req.params.id]
    );

    if (!old.rows.length) {
      await client.query('ROLLBACK');
      return sendError(res, 404, 'Surat keluar tidak ditemukan');
    }
    const suratId = old.rows[0].id;
    const ref = old.rows[0].kode_resi_pengajuan;

    // Periksa nomor surat milik surat lain
    const duplicate = await client.query(
      `SELECT 1
       FROM outgoing_letters
       WHERE LOWER(TRIM(nomor)) = LOWER(TRIM($1))
       AND id <> $2
       LIMIT 1`,
      [x.nomor, old.rows[0].id]
    );

    if (duplicate.rows.length) {
      await client.query('ROLLBACK');
      return sendError(
        res,
        409,
        'Nomor surat sudah digunakan. Silakan gunakan nomor lain.'
      );
    }

    const { rows } = await client.query(
      `UPDATE outgoing_letters
       SET nomor=$1, tanggal=$2, pihak=$3, perihal=$4,
           kode_klasifikasi=$5, kategori=$6, keterangan=$7,
           file_name=$8, file_data=$9, updated_at=NOW()
       WHERE id=$10
       RETURNING *`,
      [
        x.nomor.trim(),
        x.tanggal,
        x.pihak,
        x.perihal,
        x.kodeKlasifikasi || null,
        x.kategori || '',
        x.keterangan || '',
        x.fileName || '',
        x.fileData || '',
        suratId
      ]
    );

    const r = rows[0];

    if (r.nomor !== old.rows[0].nomor) {
      await client.query(
        'INSERT INTO letter_numbers(nomor,kode_resi_pengajuan) VALUES($1,$2)',
        [r.nomor, ref]
      );
    }

    const ver = await client.query(
      `SELECT COALESCE(MAX(versi),0)+1 AS versi
       FROM archives
       WHERE surat_keluar_id=$1 AND sumber='Keluar'`,
      [suratId]
    );

    await client.query(
      `INSERT INTO archives
       (surat_keluar_id, kode_resi_pengajuan, nomor, tanggal,
        tanggal_arsip, pihak, perihal, kode_klasifikasi,
        kategori, keterangan, file_name, file_data, sumber, jenis, versi)
       VALUES ($1,$2,$3,$4,NOW(),$5,$6,$7,$8,$9,$10,$11,'Keluar','Surat Keluar',$12)`,
      [
        r.id, ref, r.nomor, r.tanggal,
        r.pihak, r.perihal, r.kode_klasifikasi,
        r.kategori, r.keterangan, r.file_name,
        r.file_data, ver.rows[0].versi
      ]
    );

    await client.query('COMMIT');

    res.json({
      message: 'Surat keluar berhasil diperbarui',
      data: letterRow(r)
    });

  } catch (e) {
    await client.query('ROLLBACK');

    if (e.code === '23505') {
      return sendError(res, 409, 'Nomor surat sudah digunakan');
    }

    throw e;
  } finally {
    client.release();
  }
});

exports.deleteOutgoing=asyncHandler(async(req,res)=>{const {rows}=await pool.query('DELETE FROM outgoing_letters WHERE id::text=$1 OR kode_resi_pengajuan=$1 RETURNING *',[req.params.id]);if(!rows.length)return sendError(res,404,'Surat keluar tidak ditemukan');res.json({message:'Surat keluar berhasil dihapus',data:letterRow(rows[0])});});

exports.getNumbers = asyncHandler(async (_req, res) => {
  const { rows } = await pool.query(`
    SELECT
      nomor,
      kode_resi_pengajuan AS "kodeResiPengajuan",
      tanggal AS "tanggalDigunakan",
      sumber,
      jenis
    FROM archives
    ORDER BY tanggal_arsip DESC, id DESC
  `);

  res.json({
    message: 'Daftar nomor surat berhasil diambil',
    data: rows
  });
});

exports.getArchives=asyncHandler(async(_req,res)=>{const {rows}=await pool.query(`SELECT a.*,a.kode_resi_pengajuan AS "kodeResiPengajuan",a.kode_klasifikasi AS "kodeKlasifikasi",a.file_name AS "fileName",a.file_data AS "fileData",a.tanggal_arsip AS "tanggalArsip" FROM archives a ORDER BY tanggal_arsip DESC,id DESC`);res.json({message:'Data arsip berhasil diambil',data:rows.map(x=>({...x,idArsip:x.id,sumber:x.sumber,jenis:x.jenis,versi:x.versi}))});});

const peopleConfig={employees:{table:'employees',fields:['nama','nipnik','jabatan','hp','status'],map:r=>({...r,id:String(r.id),nipnik:r.nipnik})},others:{table:'other_people',fields:['nama','keterangan','hp','status'],map:r=>({...r,id:String(r.id)})}};
exports.listPeople=asyncHandler(async(req,res)=>{const c=peopleConfig[req.params.kind];if(!c)return sendError(res,404,'Jenis data tidak ditemukan');const {rows}=await pool.query(`SELECT * FROM ${c.table} ORDER BY id DESC`);res.json({data:rows.map(c.map)});});
exports.createPerson=asyncHandler(async(req,res)=>{const c=peopleConfig[req.params.kind];if(!c)return sendError(res,404,'Jenis data tidak ditemukan');const vals=c.fields.map(f=>req.body[f]??'');if(!vals[0]||(req.params.kind==='employees'&&!vals[2])||(req.params.kind==='others'&&!vals[1]))return sendError(res,400,'Nama dan data utama wajib diisi');const cols=c.fields.join(',');const params=vals.map((_,i)=>`$${i+1}`).join(',');const {rows}=await pool.query(`INSERT INTO ${c.table}(${cols}) VALUES(${params}) RETURNING *`,vals);res.status(201).json({data:c.map(rows[0])});});
exports.updatePerson=asyncHandler(async(req,res)=>{const c=peopleConfig[req.params.kind];if(!c)return sendError(res,404,'Jenis data tidak ditemukan');const sets=c.fields.map((f,i)=>`${f}=$${i+1}`).join(',');const vals=c.fields.map(f=>req.body[f]??'');const {rows}=await pool.query(`UPDATE ${c.table} SET ${sets},updated_at=NOW() WHERE id=$${c.fields.length+1} RETURNING *`,[...vals,req.params.id]);if(!rows.length)return sendError(res,404,'Data tidak ditemukan');res.json({data:c.map(rows[0])});});
exports.setPersonStatus=asyncHandler(async(req,res)=>{const c=peopleConfig[req.params.kind];if(!c)return sendError(res,404,'Jenis data tidak ditemukan');const client=await pool.connect();try{await client.query('BEGIN');const {rows}=await client.query(`UPDATE ${c.table} SET status=$1,updated_at=NOW() WHERE id=$2 RETURNING *`,[req.body.status,req.params.id]);if(!rows.length){await client.query('ROLLBACK');return sendError(res,404,'Data tidak ditemukan');}if(req.params.kind==='employees')await client.query('UPDATE accounts SET status=$1,updated_at=NOW() WHERE employee_id=$2',[req.body.status,req.params.id]);else await client.query('UPDATE accounts SET status=$1,updated_at=NOW() WHERE other_person_id=$2',[req.body.status,req.params.id]);await client.query('COMMIT');res.json({data:c.map(rows[0])});}catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}});
exports.listAccounts=asyncHandler(async(_req,res)=>{const {rows}=await pool.query(`SELECT a.id,a.username,a.role,a.status,a.employee_id,a.other_person_id,COALESCE(e.nama,o.nama) AS nama,CASE WHEN a.employee_id IS NOT NULL THEN 'Pegawai' ELSE 'Lainnya' END AS source,COALESCE(a.employee_id,a.other_person_id) AS person_id FROM accounts a LEFT JOIN employees e ON e.id=a.employee_id LEFT JOIN other_people o ON o.id=a.other_person_id ORDER BY a.id DESC`);res.json({data:rows.map(x=>({...x,id:String(x.id),personId:String(x.person_id),source:x.source}))});});

exports.createAccount = asyncHandler(async (req, res) => {
  const {
    source,
    personId,
    username,
    password,
    role = 'Pegawai',
    status = 'Aktif'
  } = req.body;

  const cleanUsername = String(username || '').trim();
  const cleanPersonId = String(personId || '').trim();

  if (!source || !cleanPersonId || !cleanUsername || !password) {
    return sendError(res, 400, 'Nama, username, dan password wajib diisi');
  }

  if (!/^\d+$/.test(cleanPersonId)) {
    return sendError(res, 400, 'ID orang tidak valid. Silakan pilih nama kembali.');
  }

  if (!['Admin', 'Pegawai'].includes(role)) {
    return sendError(res, 400, 'Role akun tidak valid');
  }

  if (!['Aktif', 'Nonaktif'].includes(status)) {
    return sendError(res, 400, 'Status akun tidak valid');
  }

  const col = source === 'Pegawai'
    ? 'employee_id'
    : source === 'Lainnya'
      ? 'other_person_id'
      : null;

  if (!col) {
    return sendError(res, 400, 'Sumber akun tidak valid');
  }

  const hash = await bcrypt.hash(password, 10);

  try {
    const { rows } = await pool.query(
      `INSERT INTO accounts
        (${col}, username, password_hash, role, status)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, username, role, status, ${col}`,
      [cleanPersonId, cleanUsername, hash, role, status]
    );

    res.status(201).json({
      message: 'Akun pengguna berhasil dibuat',
      data: rows[0]
    });

  } catch (e) {
    if (e.code === '23505') {
      return sendError(
        res,
        409,
        'Username atau data orang sudah memiliki akun'
      );
    }

    if (e.code === '23503') {
      return sendError(res, 404, 'Data orang tidak ditemukan');
    }

    throw e;
  }
});

exports.updateAccount = asyncHandler(async (req, res) => {
  const { username, role, status } = req.body;
  const cleanUsername = String(username || '').trim();

  if (!cleanUsername) {
    return sendError(res, 400, 'Username wajib diisi');
  }

  if (!['Admin', 'Pegawai'].includes(role)) {
    return sendError(res, 400, 'Role akun tidak valid');
  }

  if (!['Aktif', 'Nonaktif'].includes(status)) {
    return sendError(res, 400, 'Status akun tidak valid');
  }

  try {
    const { rows } = await pool.query(
      `UPDATE accounts
       SET username = $1,
           role = $2,
           status = $3,
           updated_at = NOW()
       WHERE id = $4
       RETURNING id, username, role, status`,
      [cleanUsername, role, status, req.params.id]
    );

    if (!rows.length) {
      return sendError(res, 404, 'Akun tidak ditemukan');
    }

    res.json({
      message: 'Akun berhasil diperbarui',
      data: rows[0]
    });

  } catch (e) {
    if (e.code === '23505') {
      return sendError(res, 409, 'Username sudah digunakan');
    }

    throw e;
  }
});

exports.setAccountStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;

  if (!['Aktif', 'Nonaktif'].includes(status)) {
    return sendError(res, 400, 'Status akun tidak valid');
  }

  if (status === 'Aktif') {
    const { rows } = await pool.query(
      `SELECT COALESCE(e.status, o.status) AS person_status
       FROM accounts a
       LEFT JOIN employees e ON e.id = a.employee_id
       LEFT JOIN other_people o ON o.id = a.other_person_id
       WHERE a.id = $1`,
      [req.params.id]
    );

    if (!rows.length) {
      return sendError(res, 404, 'Akun tidak ditemukan');
    }

    if (rows[0].person_status !== 'Aktif') {
      return sendError(
        res,
        400,
        'Aktifkan data orang terlebih dahulu'
      );
    }
  }

  const { rows } = await pool.query(
    `UPDATE accounts
     SET status = $1,
         updated_at = NOW()
     WHERE id = $2
     RETURNING id, username, role, status`,
    [status, req.params.id]
  );

  if (!rows.length) {
    return sendError(res, 404, 'Akun tidak ditemukan');
  }

  res.json({
    message: status === 'Aktif'
      ? 'Akun berhasil diaktifkan'
      : 'Akun berhasil dinonaktifkan',
    data: rows[0]
  });
});


exports.resetAccountPassword = asyncHandler(async (req, res) => {
  const { password } = req.body;

  if (!password) {
    return sendError(res, 400, 'Password baru wajib diisi');
  }

  const hash = await bcrypt.hash(password, 10);

  const { rowCount } = await pool.query(
    `UPDATE accounts
     SET password_hash = $1,
         updated_at = NOW()
     WHERE id = $2`,
    [hash, req.params.id]
  );

  if (!rowCount) {
    return sendError(res, 404, 'Akun tidak ditemukan');
  }

  res.json({
    message: 'Password berhasil diperbarui'
  });
});

exports.login = asyncHandler(async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return sendError(res, 400, 'Username dan password wajib diisi');
  }

  const { rows } = await pool.query(
    `SELECT
      a.id,
      a.username,
      a.password_hash,
      a.role,
      a.status,
      COALESCE(e.nama, o.nama) AS nama,
      CASE
        WHEN a.employee_id IS NOT NULL THEN 'Pegawai'
        ELSE 'Lainnya'
      END AS source,
      COALESCE(a.employee_id, a.other_person_id) AS person_id
    FROM accounts a
    LEFT JOIN employees e ON e.id = a.employee_id
    LEFT JOIN other_people o ON o.id = a.other_person_id
    WHERE a.username = $1`,
    [username]
  );

  if (
    !rows.length ||
    rows[0].status !== 'Aktif' ||
    !(await bcrypt.compare(password, rows[0].password_hash))
  ) {
    return sendError(res, 401, 'Username atau password salah');
  }

  const { password_hash, ...account } = rows[0];

  const token = jwt.sign(
    {
      id: String(account.id),
      role: account.role
    },
    process.env.JWT_SECRET,
    { expiresIn: '8h' }
  );

  res.json({
    message: 'Login berhasil',
    token,
    data: {
      ...account,
      id: String(account.id),
      personId: String(account.person_id)
    }
  });
});

exports.getMyProfile = asyncHandler(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT
      a.id,
      a.username,
      a.role,
      a.status,
      COALESCE(e.nama, o.nama) AS nama,
      CASE
        WHEN a.employee_id IS NOT NULL THEN 'Pegawai'
        ELSE 'Lainnya'
      END AS source,
      COALESCE(e.nipnik, '') AS nipnik,
      COALESCE(e.jabatan, o.keterangan, '') AS jabatan,
      COALESCE(e.hp, o.hp, '') AS hp
    FROM accounts a
    LEFT JOIN employees e ON e.id = a.employee_id
    LEFT JOIN other_people o ON o.id = a.other_person_id
    WHERE a.id = $1`,
    [req.user.id]
  );

  if (!rows.length) {
    return sendError(res, 404, 'Data akun tidak ditemukan');
  }

  res.json({
    message: 'Profil berhasil diambil',
    data: {
      ...rows[0],
      id: String(rows[0].id)
    }
  });
});
