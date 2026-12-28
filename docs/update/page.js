const $ = id => document.getElementById(id);
const input = $('input'),
  drop = $('drop'),
  save = $('save'),
  status = $('status');
let job, release, url;
function reset() {
  job?.terminate();
  job = null;
  if (url) URL.revokeObjectURL(url);
  url = null;
  save.removeAttribute('href');
  input.value = '';
  $('file').hidden = true;
  $('from').textContent = '全バージョン';
  for (const id of ['start', 'save', 'progress', 'reset']) $(id).hidden = true;
  $('choose').hidden = $('hint').hidden = false;
  $('choose').disabled = !release;
  drop.classList.remove('error', 'done', 'over');
  status.textContent = matchMedia('(pointer:fine)').matches
    ? '遊んだワールドをここにドロップ'
    : '遊んだワールドを選んでください';
}
function error(message) {
  reset();
  drop.classList.add('error');
  status.textContent = message;
  if (!release) {
    $('choose').hidden = $('hint').hidden = true;
  }
}
function select(files) {
  if (!release || !files.length) return;
  if (files.length > 1) return error('ワールドは一つずつ選んでください。');
  const file = files[0];
  reset();
  if (!/\.(mcworld|zip)$/i.test(file.name)) return error('拡張子が .mcworld か .zip のファイルを選んでください。');
  $('file').hidden = false;
  $('file').textContent = file.name + '  ·  ' + (file.size / 1048576).toFixed(1) + ' MB';
  $('choose').hidden = $('hint').hidden = true;
  $('reset').hidden = false;
  status.textContent = 'ワールドの版を確認しています…';
  const worker = (job = new Worker('./worker.js', { type: 'module' }));
  worker.onerror = () => {
    if (job === worker) error('更新処理を開始できませんでした。ブラウザを最新版にしてください。');
  };
  worker.onmessage = ({ data }) => {
    if (job !== worker) return;
    if (data.error) return error(data.error);
    if (data.ready) {
      $('from').textContent = data.version;
      status.textContent = data.newMap
        ? data.version +
          ' の冒険記録を新しい地形に移します。祠か街から再開します。独自の建築やブロックの変更は引き継げません。'
        : data.version + ' を確認しました。冒険の記録を引き継いだコピーを作ります。';
      $('start').hidden = false;
      $('start').focus({ preventScroll: true });
    } else if (data.blob) {
      $('progress').hidden = true;
      drop.classList.add('done');
      status.textContent = '更新が完了しました。保存したファイルをMinecraftで開いてください。';
      save.download = '星灯のアステリア_' + release.to + '_更新済み.mcworld';
      save.href = url = URL.createObjectURL(data.blob);
      save.hidden = false;
      save.focus({ preventScroll: true });
    } else {
      $('progress').value = data.progress;
      status.textContent = '更新中… ' + data.progress + '%';
    }
  };
  worker.postMessage({ file, release });
}
$('choose').onclick = () => input.click();
input.onchange = () => select([...input.files]);
$('reset').onclick = () => {
  reset();
  $('choose').focus();
};
$('start').onclick = () => {
  $('start').hidden = true;
  $('progress').removeAttribute('value');
  $('progress').hidden = false;
  status.textContent = '更新データを読み込んでいます…';
  job.postMessage({ start: true });
};
for (const type of ['dragover', 'drop']) window.addEventListener(type, e => e.preventDefault());
drop.ondragover = () => drop.classList.add('over');
drop.ondragleave = e => {
  if (!drop.contains(e.relatedTarget)) drop.classList.remove('over');
};
drop.ondrop = e => {
  drop.classList.remove('over');
  select([...e.dataTransfer.files]);
};
try {
  const res = await fetch('./release.json', { cache: 'no-cache' });
  if (!res.ok) throw Error();
  const r = await res.json();
  if (![r.from, r.to].every(v => /^\d+\.\d+\.\d+$/.test(v))) throw Error();
  release = r;
  $('to').textContent = r.to;
  reset();
} catch {
  error('更新情報を取得できませんでした。ページを再読み込みしてください。');
}
