function escapePdfText(text) {
  let result = '';
  for (const char of String(text)) {
    const code = char.charCodeAt(0);
    if (char === '\\' || char === '(' || char === ')') {
      result += `\\${char}`;
    } else if (code >= 0x20 && code <= 0x7e) {
      result += char;
    } else if (code >= 0xa0 && code <= 0xff) {
      result += `\\${code.toString(8).padStart(3, '0')}`;
    } else {
      result += ' ' ;
    }
  }
  return result;
}

export class ReceiptDocumentTemplate {
  render(receipt) {
    this.validateReceipt(receipt);
    const header = this.buildHeader(receipt);
    const body = this.buildBody(receipt);
    const footer = this.buildFooter(receipt);
    const lines = this.assembleLines(header, body, footer);
    return this.serializePdf(lines);
  }

  validateReceipt(receipt) {
    if (!receipt || typeof receipt !== 'object') {
      throw new Error('Los datos del recibo son obligatorios');
    }
    if (typeof receipt.receiptNumber !== 'string' || receipt.receiptNumber.trim() === '') {
      throw new Error('El número de recibo es obligatorio');
    }
    if (typeof receipt.paymentId !== 'string' || receipt.paymentId.trim() === '') {
      throw new Error('El identificador de pago es obligatorio');
    }
    if (!Number.isSafeInteger(receipt.amount) || receipt.amount < 0) {
      throw new Error('El valor pagado debe ser un entero positivo');
    }
  }

  buildHeader(_receipt) {
    throw new Error('Debes implementar buildHeader en la subclase');
  }

  buildBody(_receipt) {
    throw new Error('Debes implementar buildBody en la subclase');
  }

  buildFooter(_receipt) {
    return ['Proyecto académico, no es un canal oficial de la Universidad Distrital.'];
  }

  assembleLines(header, body, footer) {
    return [...header, '', ...body, '', ...footer];
  }

  serializePdf(lines) {
    const textCommands = lines.map((line) => `(${escapePdfText(line)}) Tj\nT*`).join('\n');
    const streamContent = `BT\n/F1 12 Tf\n50 740 Td\n18 TL\n${textCommands}\nET`;
    const streamLength = Buffer.byteLength(streamContent, 'latin1');

    const objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      `<< /Length ${streamLength} >>\nstream\n${streamContent}\nendstream`,
    ];

    const parts = ['%PDF-1.4\n'];
    const offsets = [0];
    let currentOffset = Buffer.byteLength(parts[0], 'latin1');

    objects.forEach((body, index) => {
      offsets.push(currentOffset);
      const entry = `${index + 1} 0 obj\n${body}\nendobj\n`;
      parts.push(entry);
      currentOffset += Buffer.byteLength(entry, 'latin1');
    });

    const xrefOffset = currentOffset;
    parts.push(`xref\n0 ${objects.length + 1}\n`);
    parts.push('0000000000 65535 f \n');
    for (let i = 1; i <= objects.length; i += 1) {
      parts.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
    }
    parts.push(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

    return Buffer.from(parts.join(''), 'latin1');
  }
}
