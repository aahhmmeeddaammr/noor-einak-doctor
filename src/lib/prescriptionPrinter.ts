import { formatTime } from './utils';

export interface PrintPrescriptionData {
  rx: any;
  patient: any;
  doctor: any;
}

const medicationTypes: Record<string, string> = {
  eyedrop: 'Eye Drops',
  tablet: 'Tablet',
  capsule: 'Capsule',
  ointment: 'Ointment',
  injection: 'Injection',
  other: 'Other',
};

// Prescription values are text, never markup in the separate print document.
function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]!);
}

export function buildPrescriptionHtml({ rx, patient }: PrintPrescriptionData) {
  const patientName = patient?.user?.name || patient?.name || 'Patient';
  const issuedDate = new Date(rx?.createdAt || Date.now()).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
  const medicationsRows = (rx?.medications || []).map((med: any, index: number) => `
    <article class="med-card">
      <div class="med-heading">
        <span class="number">${String(index + 1).padStart(2, '0')}</span>
        <strong class="med-name" dir="auto">${escapeHtml(med.name)}</strong>
        <span class="type-badge">${escapeHtml(medicationTypes[med.type] || med.type || 'Not specified')}</span>
        ${med.eyeSide ? `<span class="eye-badge">${escapeHtml(({ both: 'Both eyes', right: 'Right eye', left: 'Left eye' } as Record<string, string>)[med.eyeSide] || med.eyeSide)}</span>` : ''}
      </div>
      <div class="regimen">
        <div><span class="label">Dose</span><strong dir="auto">${escapeHtml(med.dosage || 'Not specified')}</strong></div>
        <div><span class="label">Frequency</span><strong>${escapeHtml(med.frequency || 1)}x ${escapeHtml(med.frequencyUnit || 'daily')}</strong></div>
        <div><span class="label">Duration</span><strong>${med.duration ? `${escapeHtml(med.duration)} Days` : 'As Directed'}</strong></div>
        ${med.scheduleTimes?.length ? `<div><span class="label">Times</span><strong>${med.scheduleTimes.map((time: string) => `<span style="white-space: nowrap">${escapeHtml(formatTime(time))}</span>`).join(', ')}</strong></div>` : ''}
      </div>
      ${med.instructions ? `<div class="instructions" dir="auto">${escapeHtml(med.instructions)}</div>` : ''}
    </article>
  `).join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Prescription - ${escapeHtml(patientName)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&amp;display=swap" rel="stylesheet">
  <style>
    /* A5 is 148 x 210 mm. Reserve 70 mm at both ends on EVERY page,
       including continuation pages; never shrink or clip prescription text. */
    @page { size: A5 portrait; margin: 70mm 8mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body {
      margin: 0; color: #0f172a; background: #fff;
      font-family: "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif;
      font-size: 8pt; line-height: 1.3;
    }
    .patient-banner {
      display: grid; grid-template-columns: 2fr 0.7fr 0.9fr 1.25fr;
      gap: 3mm; padding: 1.5mm 3mm; margin-bottom: 2mm;
      background: #eef1fa; border: 0.2mm solid #dbe2f5;
      border-left: 1mm solid #3e4998; border-radius: 2.5mm; break-inside: avoid;
    }
    .label { display: block; font-size: 6.5pt; font-weight: 600; color: #64748b; margin-bottom: 0.5mm; }
    .value { font-weight: 800; color: #293164; }
    .patient-banner > div, .med-card, .notes { overflow-wrap: anywhere; }
    .med-card { border: 0.2mm solid #dbe2f5; border-radius: 2.5mm;
      padding: 1.4mm 2.8mm; margin-bottom: 1.5mm; break-inside: avoid;
      box-decoration-break: clone; -webkit-box-decoration-break: clone; }
    .med-heading { display: flex; align-items: center; flex-wrap: wrap; gap: 2mm; }
    .number { display: inline-flex; align-items: center; justify-content: center;
      min-width: 4mm; height: 4mm; border-radius: 1.5mm; background: #eef1fa;
      color: #3e4998; font-size: 7pt; font-weight: 800; }
    .med-name { font-size: 9pt; font-weight: 800; flex: 1; min-width: 25mm; }
    .type-badge, .eye-badge { font-size: 6.5pt; font-weight: 700; padding: 0.6mm 1.5mm;
      border-radius: 1.2mm; border: 0.2mm solid #dbe2f5; color: #3e4998; background: #eef1fa; }
    .eye-badge { color: #92400e; border-color: #fed7aa; background: #fff7ed; }
    .regimen { display: grid; grid-template-columns: 1fr 1fr 0.9fr 1.4fr;
      gap: 3mm; padding-top: 0.8mm; margin-top: 0.8mm; border-top: 0.2mm solid #eef1fa; }
    .regimen strong { display: block; font-size: 7.5pt; font-weight: 700; }
    .regimen .label { font-size: 6pt; margin-bottom: 0.5mm; }
    .instructions { margin-top: 1mm; padding: 0.6mm 1.8mm; border-radius: 1mm;
      background: #f0fdf4; border-left: 0.5mm solid #a7d9bd; color: #166534;
      font-size: 7pt; white-space: pre-wrap; }
    .notes { break-inside: avoid; margin-top: 1.5mm; border-left: 0.7mm solid #ef7d00;
      background: #fffaf4; padding: 1.2mm 2mm; border-radius: 1mm; }
    .notes strong { font-size: 6.5pt; font-weight: 600; color: #92400e; }
    .notes p { margin: 0.5mm 0 0; font-size: 7.5pt; white-space: pre-wrap; orphans: 2; widows: 2; }
    @media screen {
      body { width: 148mm; min-height: 210mm; padding: 70mm 8mm; margin: auto; }
    }
  </style>
</head>
<body>
  <div class="patient-banner">
    <div><div class="label">Patient name</div><div class="value" dir="auto">${escapeHtml(patientName)}</div></div>
    <div><div class="label">Age</div><div class="value">${escapeHtml(patient?.age != null ? `${patient.age} Years` : 'N/A')}</div></div>
    <div><div class="label">Gender</div><div class="value">${escapeHtml(patient?.gender ? String(patient.gender).charAt(0).toUpperCase() + String(patient.gender).slice(1).toLowerCase() : 'N/A')}</div></div>
    <div><div class="label">Date issued</div><div class="value">${escapeHtml(issuedDate)}</div></div>
  </div>
  ${medicationsRows}
  ${rx?.notes ? `<div class="notes"><strong>Clinical advice</strong><p dir="auto">${escapeHtml(rx.notes)}</p></div>` : ''}
  <script>
    window.onload = async function() {
      await document.fonts.ready;
      window.onafterprint = function() { window.close(); };
      window.print();
    };
  </script>
</body>
</html>`;
}

export function printPrescription(data: PrintPrescriptionData) {
  const printWindow = window.open('', '_blank', 'width=650,height=900');
  if (printWindow) {
    printWindow.document.open();
    printWindow.document.write(buildPrescriptionHtml(data));
    printWindow.document.close();
  }
}
