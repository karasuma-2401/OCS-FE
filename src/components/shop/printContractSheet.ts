/** In riêng tờ hợp đồng để các lớp popup và thanh công cụ không lọt vào bản in. */
export async function printContractSheet(printableId: string, contractNumber?: string | null) {
  const sheet = document.getElementById(printableId);
  if (!sheet) return;

  const images = Array.from(sheet.querySelectorAll<HTMLImageElement>('img'));
  await Promise.race([
    Promise.all(images.map(image => image.decode().catch(() => {}))),
    new Promise(resolve => setTimeout(resolve, 800)),
  ]);
  await Promise.race([
    document.fonts.ready.catch(() => {}),
    new Promise(resolve => setTimeout(resolve, 500)),
  ]);

  const iframe = document.createElement('iframe');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  try {
    const frame = iframe.contentWindow;
    const frameDoc = frame?.document;
    if (!frame || !frameDoc) throw new Error('Không thể chuẩn bị bản in hợp đồng.');

    const styleSheets = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map(element => element.outerHTML)
      .join('\n');
    frameDoc.open();
    frameDoc.write(`<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8" />
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
      <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      ${styleSheets}
      <style>
        @page { size: A4 portrait; margin: 8mm 10mm; }
        *, *::before, *::after { box-sizing: border-box; }
        html, body { margin: 0 !important; padding: 0 !important; background: var(--color-surface-default, white) !important;
          color: black !important; font-family: var(--font-sans, "Be Vietnam Pro", system-ui, sans-serif) !important;
          -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        body > div { position: static !important; width: 100% !important; max-width: 100% !important;
          margin: 0 !important; padding: 0 !important; border: 0 !important;
          border-radius: 0 !important; box-shadow: none !important; overflow: visible !important; }
        table { width: 100% !important; border-collapse: collapse !important; page-break-inside: auto; }
        tr, .signature-block { break-inside: avoid !important; page-break-inside: avoid !important; }
      </style></head><body>${sheet.outerHTML}</body></html>`);
    frameDoc.close();
    frameDoc.title = `Hợp đồng ký gửi - #${contractNumber || 'OCS'}`;
    await new Promise(resolve => setTimeout(resolve, 300));
    await Promise.race([
      frameDoc.fonts.ready.catch(() => {}),
      new Promise(resolve => setTimeout(resolve, 800)),
    ]);
    frame.focus();
    frame.print();
  } finally {
    // Trình duyệt có thể giữ hộp thoại in mở lâu hơn lời gọi print().
    setTimeout(() => iframe.remove(), 60_000);
  }
}
