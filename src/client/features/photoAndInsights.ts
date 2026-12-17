export interface PostcardArgs {
  state: any;
  art: Record<string, any>;
  crops: { id: number; name: string; img: string }[];
  animals: { id: number; name: string; img: string }[];
  houses: { name: string; img: string }[];
  isDark: boolean;
  liveEventName?: string;
  capture3dSnapshot?: () => string;
  openDialog: (title: string, nodes: HTMLElement[]) => void;
  closeDialog: () => void;
  toast: (msg: string) => void;
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
}

export async function openPhotoPostcardDialog(args: PostcardArgs) {
  const wrap = document.createElement('div');
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 460;
  canvas.className = 'postcard-canvas';

  const captionInput = document.createElement('input');
  captionInput.type = 'text';
  captionInput.className = 'name-input';
  captionInput.maxLength = 42;
  captionInput.value = `ฟาร์ม 3D ของฉัน · เลเวล ${args.state.level}`;
  captionInput.placeholder = 'ข้อความบนโปสการ์ด…';

  const snapUrl = args.capture3dSnapshot ? args.capture3dSnapshot() : '';

  const renderCard = async () => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    if (snapUrl) {
      const snapImg = await loadImg(snapUrl);
      if (snapImg) {
        const scale = Math.max(w / snapImg.width, (h - 54) / snapImg.height);
        const dw = snapImg.width * scale;
        const dh = snapImg.height * scale;
        ctx.drawImage(snapImg, (w - dw) / 2, ((h - 54) - dh) / 2, dw, dh);
      }
    } else {
      ctx.imageSmoothingEnabled = false;
      const grad = ctx.createLinearGradient(0, 0, 0, 260);
      if (args.isDark) {
        grad.addColorStop(0, '#0d1736');
        grad.addColorStop(1, '#31466f');
      } else if (args.state.weather?.k === 'rain' || args.state.weather?.k === 'storm') {
        grad.addColorStop(0, '#6e8aa6');
        grad.addColorStop(1, '#b5c4d2');
      } else {
        grad.addColorStop(0, '#74c6fb');
        grad.addColorStop(1, '#d6f2ff');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, 240);
    }

    // Banner Footer
    ctx.fillStyle = 'rgba(59, 40, 19, 0.88)';
    ctx.fillRect(0, h - 54, w, 54);
    ctx.fillStyle = '#fff1d2';
    ctx.font = 'bold 20px "Mitr", sans-serif';
    ctx.fillText(captionInput.value || 'สวนผักพิกเซล', 20, h - 22);
    ctx.fillStyle = '#ffe08a';
    ctx.font = '15px "Mitr", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(
      `ผลผลิต ${Number(args.state.stats?.harvest || 0).toLocaleString()} · สัตว์เลี้ยง ${Object.keys(args.state.pets || {}).length} ตัว${
        args.liveEventName ? ` · ${args.liveEventName}` : ''
      }`,
      w - 20,
      h - 22,
    );
    ctx.textAlign = 'left';
  };

  captionInput.addEventListener('input', () => {
    renderCard();
  });

  const btnRow = document.createElement('div');
  btnRow.className = 'row';
  const dlBtn = document.createElement('button');
  dlBtn.type = 'button';
  dlBtn.className = 'btn';
  dlBtn.textContent = 'บันทึกรูปภาพ PNG';
  dlBtn.addEventListener('click', () => {
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `pixel-farm-lv${args.state.level}.png`;
    document.body.append(a);
    a.click();
    a.remove();
    args.toast('บันทึกโปสการ์ดฟาร์มแล้ว!');
  });

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn alt';
  closeBtn.textContent = 'ปิด';
  closeBtn.addEventListener('click', args.closeDialog);

  btnRow.append(dlBtn, closeBtn);
  wrap.append(canvas, captionInput, btnRow);

  args.openDialog('ถ่ายรูปโปสการ์ดฟาร์ม', [wrap]);
  await renderCard();
}

export function openFarmInsightsDialog(
  S: any,
  crops: { id: number; name: string; img: string; grow: number; cost: number; sell: number; lvl: number }[],
  animals: { id: number; name: string; img: string; drop: number; period: number }[],
  openDialog: (title: string, nodes: HTMLElement[]) => void,
  closeDialog: () => void,
) {
  const wrap = document.createElement('div');

  const unlocked = crops
    .filter((c) => c.lvl <= (S.level || 1))
    .map((c) => {
      const netProfit = c.sell - c.cost;
      const cpm = (netProfit / Math.max(1, c.grow)) * 60;
      return { ...c, netProfit, cpm };
    })
    .sort((a, b) => b.cpm - a.cpm);

  const summary = document.createElement('div');
  summary.className = 'coop-card';
  const sumTitle = document.createElement('div');
  sumTitle.className = 'title';
  sumTitle.textContent = 'สรุปสถิติและประสิทธิภาพฟาร์ม';
  const sumMeta = document.createElement('div');
  sumMeta.className = 'meta';
  sumMeta.textContent =
    `เก็บเกี่ยวรวม ${Number(S.stats?.harvest || 0).toLocaleString()} ชิ้น · ออเดอร์สำเร็จ ${Number(
      S.stats?.orders || 0,
    ).toLocaleString()} · แปลงเพาะปลูก ${S.plots?.length || 6} แปลง`;
  summary.append(sumTitle, sumMeta);
  wrap.append(summary);

  const h1 = document.createElement('h3');
  h1.textContent = '5 อันดับผักทำกำไรเร็วสุด (เหรียญ/นาที)';
  wrap.append(h1);

  const list = document.createElement('div');
  list.className = 'list';
  for (const c of unlocked.slice(0, 5)) {
    const row = document.createElement('div');
    row.className = 'insight-row';
    const left = document.createElement('div');
    left.className = 'row';
    const im = document.createElement('img');
    im.src = c.img;
    im.style.width = '28px';
    im.style.height = '28px';
    const nm = document.createElement('span');
    nm.textContent = `${c.name} (สุก ${c.grow} วิ)`;
    left.append(im, nm);

    const right = document.createElement('b');
    right.textContent = `+${c.cpm.toFixed(1)}/นาที`;
    row.append(left, right);
    list.append(row);
  }
  wrap.append(list);

  const ownedAnimals = Object.keys(S.pets || {})
    .map((id) => animals[Number(id)])
    .filter(Boolean)
    .map((a) => ({ ...a, perMin: (a.drop / a.period) * 60 }))
    .sort((a, b) => b.perMin - a.perMin);

  if (ownedAnimals.length) {
    const h2 = document.createElement('h3');
    h2.style.marginTop = '12px';
    h2.textContent = 'รายได้จากสัตว์เลี้ยงของคุณ';
    wrap.append(h2);
    const totalPetMin = ownedAnimals.reduce((acc, a) => acc + a.perMin, 0);
    const p = document.createElement('p');
    p.className = 'sub';
    p.textContent = `รวมทั้งหมด ~${totalPetMin.toFixed(1)} เหรียญ/นาที (อันดับ 1: ${ownedAnimals[0].name})`;
    wrap.append(p);
  }

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'btn';
  close.textContent = 'ปิด';
  close.style.marginTop = '12px';
  close.addEventListener('click', closeDialog);

  openDialog('วิเคราะห์ฟาร์ม (Farm Insights)', [wrap, close]);
}
