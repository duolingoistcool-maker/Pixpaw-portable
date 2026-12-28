// The frame and the paw that show what is happening during a task.
const $ = (id) => document.getElementById(id);
$('label').textContent = new URLSearchParams(location.search).get('text') || 'Pixpaw';
const PAW = ['00kk000kk00', '0kbbk0kbbk0', '0kbbk0kbbk0', 'k0kkk0kkk0k', 'bkk00000kkb', 'kk0kkkkk0kk', '00kbbbbbk00', '0kbbpppbbk0', '0kbpppppbk0', '0kbbpppbbk0', '00kkkkkkk00'];
const c = $('paw').getContext('2d'); const COLOR = { k: '#2a2233', b: '#f5a04c', p: '#ffd9c0' };
PAW.forEach((row, y) => [...row].forEach((x, i) => { if (COLOR[x]) { c.fillStyle = COLOR[x]; c.fillRect(i * 4, y * 4, 4, 4); } }));
const go = (x, y) => { $('paw').style.transform = `translate(${x - 22}px, ${y - 12}px)`; };
go(innerWidth / 2, innerHeight / 2);
let timer = 0;
pet.on('aim', ({ x, y, w, h }) => {
  go(x, y); $('paw').classList.remove('press'); void $('paw').offsetWidth; $('paw').classList.add('press');
  clearTimeout(timer); const m = $('mark'); m.classList.remove('on');
  if (w > 4 && h > 4) { Object.assign(m.style, { left: `${x - w / 2 - 4}px`, top: `${y - h / 2 - 4}px`, width: `${w + 2}px`, height: `${h + 2}px` }); m.classList.add('on'); }
  timer = setTimeout(() => m.classList.remove('on'), 1100);
});
