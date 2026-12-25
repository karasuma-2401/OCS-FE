/** In riêng tờ hợp đồng để các lớp popup và thanh công cụ không lọt vào bản in. */
export async function printContractSheet(printableId: string, contractNumber?: string | null) {
  const sheet = document.getElementById(printableId);
  if (!sheet) return;
  // Lề, phông và số trang do UnifiedContractSheet ghi theo mẫu của hợp đồng.
  const { pageMargin = '20mm 15mm 20mm 30mm', pageFont = '"Times New Roman", serif', pageNumber } = sheet.dataset;

  const images = Array.from(sheet.querySelectorAll<HTMLImageElement>('img'));
  await Promise.race([
    Promise.all(images.map(image => image.decode().catch(() => {}))),
    new Promise(resolve => setTimeout(resolve, 800)),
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
      ${styleSheets}
      <style>
        @page { size: A4 portrait; margin: ${pageMargin};
          ${pageNumber ? `@top-center { content: counter(page); font: ${pageNumber} ${pageFont}; color: black; }` : ''} }
        @page :first { @top-center { content: none; } }
        *, *::before, *::after { box-sizing: border-box; }
        html, body { margin: 0 !important; padding: 0 !important; background: white !important; color: black !important; }
        body > div { position: static !important; width: 100% !important; max-width: 100% !important;
          margin: 0 !important; padding: 0 !important; border: 0 !important;
          border-radius: 0 !important; box-shadow: none !important; overflow: visible !important; }
        table { width: 100% !important; border-collapse: collapse !important; page-break-inside: auto; }
        p, li { orphans: 2; widows: 2; }
        p:has(> strong:only-child) { break-after: avoid; }
        tr, .signature-block { break-inside: avoid !important; page-break-inside: avoid !important; }
      </style></head><body>${sheet.outerHTML}</body></html>`);
    frameDoc.close();
    frameDoc.title = `Hợp đồng ký gửi - #${contractNumber || 'OCS'}`;
    await new Promise(resolve => setTimeout(resolve, 300));
    frame.focus();
    frame.print();
  } finally {
    // Trình duyệt có thể giữ hộp thoại in mở lâu hơn lời gọi print().
    setTimeout(() => iframe.remove(), 60_000);
  }
}
