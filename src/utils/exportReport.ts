import { jsPDF } from 'jspdf';
import { CoordinateFormat, SonarAnalysisResult } from '../types/sonar';
import { formatGeoSource, formatLatLon, isValidGeo } from './geo';

export const SCIENTIFIC_DISCLAIMER =
  'This prototype uses AI-based visual interpretation of exported Side-Scan Sonar imagery. Classification results are preliminary and may contain false positives or false negatives. Confidence scores represent model-generated estimates and are not validated probabilities. The system does not provide definitive material identification or replace expert sonar interpretation.';

export function exportAnalysisToCSV(analysis: SonarAnalysisResult): void {
  const hasGeo = isValidGeo(analysis.geo);
  const latCell = hasGeo ? analysis.geo!.latitude : '';
  const lonCell = hasGeo ? analysis.geo!.longitude : '';
  const srcCell = hasGeo ? analysis.geo!.source : '';

  const headers = [
    'Analysis ID',
    'Image Name',
    'Analysis Timestamp',
    'AI Model',
    'Overall Classification',
    'Overall Man-Made Confidence %',
    'Human Verification Required',
    'Object ID',
    'Category',
    'AI Classification',
    'Object Confidence %',
    'Human Review Status',
    'Bounding Box (Normalized)',
    'Description',
    'Reasoning',
    'latitude',
    'longitude',
    'source',
  ];

  const rows = analysis.detections.map((det) => {
    const bbox = det.bounding_box
      ? `[${det.bounding_box.x_min.toFixed(2)}, ${det.bounding_box.y_min.toFixed(2)}, ${det.bounding_box.x_max.toFixed(2)}, ${det.bounding_box.y_max.toFixed(2)}]`
      : 'N/A';

    return [
      analysis.id,
      analysis.image_name,
      analysis.timestamp,
      analysis.model_used,
      analysis.overall_classification,
      analysis.overall_man_made_confidence,
      analysis.human_verification_required ? 'YES' : 'NO',
      det.object_id,
      det.object_category,
      det.classification,
      det.man_made_confidence,
      det.human_review || 'Pending',
      bbox,
      `"${(det.description || '').replace(/"/g, '""')}"`,
      `"${(det.reasoning || '').replace(/"/g, '""')}"`,
      latCell,
      lonCell,
      srcCell,
    ];
  });

  // If no detections, export a summary row
  if (rows.length === 0) {
    rows.push([
      analysis.id,
      analysis.image_name,
      analysis.timestamp,
      analysis.model_used,
      analysis.overall_classification,
      analysis.overall_man_made_confidence,
      analysis.human_verification_required ? 'YES' : 'NO',
      'N/A',
      'No distinct targets',
      'N/A',
      'N/A',
      'N/A',
      'N/A',
      `"${(analysis.image_summary || '').replace(/"/g, '""')}"`,
      'No localized anthropogenic debris candidate detected',
      latCell,
      lonCell,
      srcCell,
    ]);
  }

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute(
    'download',
    `SONAR_AI_Report_${analysis.image_name.replace(/[^a-zA-Z0-9_-]/g, '_')}_${Date.now()}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportAnalysisToPDF(
  analysis: SonarAnalysisResult,
  coordinateFormat: CoordinateFormat = 'dd'
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 18;

  // Header Banner
  doc.setFillColor(6, 9, 7); // Obsidian black
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setFillColor(34, 197, 94); // Emerald stripe left half
  doc.rect(0, 27, pageWidth / 2, 1.2, 'F');
  doc.setFillColor(239, 68, 68); // Crimson stripe right half
  doc.rect(pageWidth / 2, 27, pageWidth / 2, 1.2, 'F');

  doc.setTextColor(34, 197, 94); // Tactical green
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('SONAR', 14, 12);
  doc.setTextColor(239, 68, 68); // Signal red
  doc.text('AI', 38, 12);

  doc.setTextColor(212, 222, 215);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('Underwater Marine Debris Detection & Classification System', 14, 18);
  doc.text(`Acoustic Survey Report | ID: ${analysis.id}`, 14, 23);

  // Date on right
  const dateStr = new Date(analysis.timestamp).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  doc.text(dateStr, pageWidth - 14, 18, { align: 'right' });
  doc.text(`Engine: ${analysis.model_used}`, pageWidth - 14, 23, { align: 'right' });

  y = 36;

  // Section 1: Target Image Information
  doc.setTextColor(15, 23, 42); // Slate 900
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('1. Sonar Image Overview', 14, y);
  y += 6;

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);

  const fileInfo = [
    `File Name: ${analysis.image_name}`,
    `Dimensions: ${analysis.dimensions.width} x ${analysis.dimensions.height} px`,
    `File Size: ${(analysis.file_size_bytes / 1024).toFixed(1)} KB`,
    `Analysis Completed: ${dateStr}`,
  ];

  fileInfo.forEach((info) => {
    doc.text(info, 14, y);
    y += 5;
  });

  // Coordinates block when location exists
  if (isValidGeo(analysis.geo)) {
    y += 2;
    doc.setFillColor(236, 253, 245);
    doc.roundedRect(14, y, pageWidth - 28, 16, 1.5, 1.5, 'F');
    doc.setDrawColor(167, 243, 208);
    doc.roundedRect(14, y, pageWidth - 28, 16, 1.5, 1.5, 'D');
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(6, 95, 70);
    doc.text('SURVEY COORDINATES (CLIENT-SIDE)', 18, y + 5.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    const metaParts = [
      formatLatLon(analysis.geo, coordinateFormat),
      `Source: ${formatGeoSource(analysis.geo.source)}`,
      analysis.geo.depthM !== undefined ? `Depth: ${analysis.geo.depthM} m` : '',
      analysis.geo.altitudeM !== undefined ? `Alt: ${analysis.geo.altitudeM} m` : '',
    ].filter(Boolean);
    doc.text(metaParts.join('  |  '), 18, y + 11.5);
    y += 20;
  } else {
    y += 3;
  }

  // Section 2: Overall AI Assessment Box
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, y, pageWidth - 28, 26, 2, 2, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, y, pageWidth - 28, 26, 2, 2, 'D');

  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(51, 65, 85);
  doc.text('OVERALL CLASSIFICATION', 20, y + 8);
  doc.text('MAN-MADE CONFIDENCE', pageWidth / 2 + 10, y + 8);

  doc.setFontSize(14);
  const isManMade = analysis.overall_classification.toLowerCase().includes('man-made');
  doc.setTextColor(isManMade ? 185 : 30, isManMade ? 28 : 130, isManMade ? 28 : 60);
  doc.text(analysis.overall_classification, 20, y + 17);

  doc.setTextColor(15, 23, 42);
  doc.text(`${analysis.overall_man_made_confidence}%`, pageWidth / 2 + 10, y + 17);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Human Review: ${analysis.human_verification_required ? 'Required before operational action' : 'Discretionary'}`,
    20,
    y + 22
  );
  doc.text(`Total Detected Features: ${analysis.total_detected_objects}`, pageWidth / 2 + 10, y + 22);

  y += 34;

  // Section 3: AI Executive Summary
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('2. AI Acoustic Interpretation Summary', 14, y);
  y += 6;

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(51, 65, 85);
  const splitSummary = doc.splitTextToSize(analysis.image_summary || 'No summary available.', pageWidth - 28);
  doc.text(splitSummary, 14, y);
  y += splitSummary.length * 4.5 + 4;

  // Section 4: Object Detections
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`3. Detailed Object Detections (${analysis.detections.length} Features)`, 14, y);
  y += 6;

  if (analysis.detections.length === 0) {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(100, 116, 139);
    doc.text('No distinct man-made or high-contrast anomalous features localized.', 14, y);
    y += 10;
  } else {
    analysis.detections.forEach((det, idx) => {
      // Check page overflow
      if (y > 240) {
        doc.addPage();
        y = 20;
      }

      doc.setFillColor(248, 250, 252);
      doc.roundedRect(14, y, pageWidth - 28, 22, 1.5, 1.5, 'F');
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(14, y, pageWidth - 28, 22, 1.5, 1.5, 'D');

      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(`Feature #${det.object_id}: ${det.object_category}`, 18, y + 6);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(
        `AI Classification: ${det.classification} | Confidence: ${det.man_made_confidence}% | Human Review: ${det.human_review || 'Pending'}`,
        18,
        y + 11
      );

      const splitDesc = doc.splitTextToSize(`Reasoning: ${det.reasoning}`, pageWidth - 36);
      doc.text(splitDesc.slice(0, 2), 18, y + 16);

      y += 26;
    });
  }

  // Section 5: Limitations & Disclaimer
  if (y > 245) {
    doc.addPage();
    y = 20;
  } else {
    y += 4;
  }

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('4. Technical Limitations & Operational Advisory', 14, y);
  y += 5;

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);

  if (analysis.limitations && analysis.limitations.length > 0) {
    analysis.limitations.forEach((lim) => {
      doc.text(`• ${lim}`, 16, y);
      y += 4;
    });
  } else {
    doc.text('• Classification relies on visual acoustic signatures and spatial shadows.', 16, y);
    y += 4;
  }

  y += 4;
  doc.setFillColor(254, 242, 242); // Soft red notice
  doc.roundedRect(14, y, pageWidth - 28, 18, 1.5, 1.5, 'F');
  doc.setDrawColor(254, 202, 202);
  doc.roundedRect(14, y, pageWidth - 28, 18, 1.5, 1.5, 'D');

  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(153, 27, 27);
  const disclaimerLines = doc.splitTextToSize(SCIENTIFIC_DISCLAIMER, pageWidth - 34);
  doc.text(disclaimerLines, 17, y + 5);

  // Footer page numbers
  const pageCount = (doc.internal as any).getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(148, 163, 184);
    doc.text(
      `SONAR AI - Hydrographic Marine Debris Assessment Report | Page ${i} of ${pageCount}`,
      pageWidth / 2,
      290,
      { align: 'center' }
    );
  }

  doc.save(`SONAR_AI_Report_${analysis.image_name.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}

function getPeakConfidenceForExport(analysis: SonarAnalysisResult): number {
  const manMadeScores = analysis.detections
    .filter((d) => {
      const effective =
        d.human_review === 'Confirmed Man-Made'
          ? 'Man-Made'
          : d.human_review === 'Confirmed Natural'
          ? 'Natural'
          : d.human_review === 'Uncertain'
          ? 'Unknown'
          : d.classification;
      return effective === 'Man-Made';
    })
    .map((d) => d.man_made_confidence);

  return Math.max(
    0,
    Math.min(100, Math.round(Math.max(analysis.overall_man_made_confidence || 0, ...manMadeScores)))
  );
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportBatchToCSV(
  results: SonarAnalysisResult[],
  batchName = 'Sonar_Folder_Batch',
  highThreshold = 80
): void {
  const sorted = [...results].sort(
    (a, b) => getPeakConfidenceForExport(b) - getPeakConfidenceForExport(a)
  );

  const headers = [
    'Priority Rank',
    'Folder Path',
    'Image Name',
    'Analysis ID',
    'Priority Tier',
    'Peak Man-Made Confidence %',
    'Overall Man-Made Confidence %',
    'Overall Classification',
    'Total Detections',
    'Man-Made Count',
    'Natural Count',
    'Uncertain/Artifact Count',
    'Top Man-Made Category',
    'Human Verification Required',
    'AI Summary',
    'Model Used',
    'Timestamp',
    'latitude',
    'longitude',
    'source',
  ];

  const rows = sorted.map((res, idx) => {
    const peak = getPeakConfidenceForExport(res);
    const manMadeDets = res.detections.filter((d) => d.classification === 'Man-Made');
    const naturalCount = res.detections.filter((d) => d.classification === 'Natural').length;
    const uncertainCount = res.detections.filter(
      (d) => d.classification === 'Unknown' || d.classification === 'Acoustic Artifact'
    ).length;

    const topManMade = manMadeDets.sort(
      (a, b) => b.man_made_confidence - a.man_made_confidence
    )[0];

    const tier =
      peak >= highThreshold
        ? 'High-Confidence Man-Made'
        : peak >= 40
        ? 'Needs Review'
        : 'Low / Natural';

    const hasGeo = isValidGeo(res.geo);

    return [
      idx + 1,
      escapeCsvCell(res.relative_path || res.image_name),
      escapeCsvCell(res.image_name),
      escapeCsvCell(res.id),
      escapeCsvCell(tier),
      peak,
      res.overall_man_made_confidence,
      escapeCsvCell(res.overall_classification),
      res.total_detected_objects,
      manMadeDets.length,
      naturalCount,
      uncertainCount,
      escapeCsvCell(topManMade ? topManMade.object_category : 'None'),
      res.human_verification_required ? 'YES' : 'NO',
      escapeCsvCell(res.image_summary || ''),
      escapeCsvCell(res.model_used),
      escapeCsvCell(res.timestamp),
      hasGeo ? res.geo!.latitude : '',
      hasGeo ? res.geo!.longitude : '',
      hasGeo ? escapeCsvCell(res.geo!.source) : '',
    ].join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute(
    'download',
    `SONAR_AI_Batch_${batchName.replace(/[^a-zA-Z0-9_-]/g, '_')}_${Date.now()}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportBatchToPDF(
  results: SonarAnalysisResult[],
  batchName = 'Sonar Folder Batch',
  highThreshold = 80
): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const sorted = [...results].sort(
    (a, b) => getPeakConfidenceForExport(b) - getPeakConfidenceForExport(a)
  );
  const highCount = sorted.filter((r) => getPeakConfidenceForExport(r) >= highThreshold).length;
  const reviewCount = sorted.filter((r) => {
    const p = getPeakConfidenceForExport(r);
    return p >= 40 && p < highThreshold;
  }).length;
  const lowCount = sorted.length - highCount - reviewCount;

  // Header Banner
  doc.setFillColor(6, 9, 7);
  doc.rect(0, 0, pageWidth, 28, 'F');
  doc.setFillColor(34, 197, 94);
  doc.rect(0, 27, pageWidth / 2, 1.2, 'F');
  doc.setFillColor(239, 68, 68);
  doc.rect(pageWidth / 2, 27, pageWidth / 2, 1.2, 'F');
  doc.setTextColor(34, 197, 94);
  doc.setFontSize(17);
  doc.setFont('helvetica', 'bold');
  doc.text('SONAR AI — Batch Folder Triage Report', 14, 12);

  doc.setTextColor(212, 222, 215);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`Folder: ${batchName}  |  Ranked by Highest Man-Made Confidence`, 14, 19);
  doc.text(`Generated: ${new Date().toLocaleString()}  |  Images: ${sorted.length}`, 14, 24);

  let y = 36;

  // Summary Box
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(14, y, pageWidth - 28, 22, 2, 2, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(14, y, pageWidth - 28, 22, 2, 2, 'D');

  const colW = (pageWidth - 28) / 4;
  const stats = [
    { label: 'TOTAL SCANS', val: String(sorted.length), color: [15, 23, 42] as const },
    { label: `HIGH (>=${highThreshold}%)`, val: String(highCount), color: [185, 28, 28] as const },
    { label: 'MODERATE / REVIEW', val: String(reviewCount), color: [180, 83, 9] as const },
    { label: 'NATURAL / LOW', val: String(lowCount), color: [4, 120, 87] as const },
  ];

  stats.forEach((st, idx) => {
    const x = 18 + idx * colW;
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(st.label, x, y + 7);
    doc.setFontSize(14);
    doc.setTextColor(st.color[0], st.color[1], st.color[2]);
    doc.text(st.val, x, y + 16);
  });

  y += 30;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Prioritized Image Classification Index', 14, y);
  y += 6;

  sorted.forEach((res, idx) => {
    if (y > 250) {
      doc.addPage();
      y = 18;
    }

    const peak = getPeakConfidenceForExport(res);
    const isHigh = peak >= highThreshold;
    const isMod = peak >= 40 && !isHigh;

    doc.setFillColor(isHigh ? 254 : 248, isHigh ? 242 : 250, isHigh ? 242 : 252);
    doc.roundedRect(14, y, pageWidth - 28, 20, 1.5, 1.5, 'F');
    doc.setDrawColor(isHigh ? 252 : 226, isHigh ? 165 : 232, isHigh ? 165 : 240);
    doc.roundedRect(14, y, pageWidth - 28, 20, 1.5, 1.5, 'D');

    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    const title = `#${idx + 1}  ${res.relative_path || res.image_name}`;
    doc.text(title.length > 68 ? title.slice(0, 65) + '...' : title, 18, y + 6);

    doc.setTextColor(isHigh ? 185 : isMod ? 180 : 4, isHigh ? 28 : isMod ? 83 : 120, isHigh ? 28 : isMod ? 9 : 87);
    doc.text(`${peak}% Man-Made`, pageWidth - 18, y + 6, { align: 'right' });

    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    const manMadeCount = res.detections.filter((d) => d.classification === 'Man-Made').length;
    doc.text(
      `Classification: ${res.overall_classification}  |  Objects: ${res.total_detected_objects} (${manMadeCount} man-made)  |  Review: ${res.human_verification_required ? 'Required' : 'Discretionary'}`,
      18,
      y + 11
    );

    const summaryLine = doc.splitTextToSize(res.image_summary || '', pageWidth - 36)[0] || '';
    doc.text(summaryLine, 18, y + 16);

    y += 23.5;
  });

  if (y > 258) {
    doc.addPage();
    y = 20;
  } else {
    y += 4;
  }

  doc.setFillColor(254, 242, 242);
  doc.roundedRect(14, y, pageWidth - 28, 17, 1.5, 1.5, 'F');
  doc.setDrawColor(254, 202, 202);
  doc.roundedRect(14, y, pageWidth - 28, 17, 1.5, 1.5, 'D');
  doc.setFontSize(7);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(153, 27, 27);
  doc.text(doc.splitTextToSize(SCIENTIFIC_DISCLAIMER, pageWidth - 34), 17, y + 5);

  const pageCount = (doc.internal as any).getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `SONAR AI — Bulk Folder Triage Report | Page ${i} of ${pageCount}`,
      pageWidth / 2,
      290,
      { align: 'center' }
    );
  }

  doc.save(`SONAR_AI_Batch_${batchName.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}
