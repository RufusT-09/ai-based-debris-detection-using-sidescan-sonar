import { jsPDF } from 'jspdf';
import { SonarAnalysisResult } from '../types/sonar';

export const SCIENTIFIC_DISCLAIMER =
  'This prototype uses AI-based visual interpretation of exported Side-Scan Sonar imagery. Classification results are preliminary and may contain false positives or false negatives. Confidence scores represent model-generated estimates and are not validated probabilities. The system does not provide definitive material identification or replace expert sonar interpretation.';

export function exportAnalysisToCSV(analysis: SonarAnalysisResult): void {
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

export function exportAnalysisToPDF(analysis: SonarAnalysisResult): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 18;

  // Header Banner
  doc.setFillColor(7, 14, 27); // Dark navy
  doc.rect(0, 0, pageWidth, 28, 'F');

  doc.setTextColor(0, 240, 255); // Cyan
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('SONAR AI', 14, 12);

  doc.setTextColor(203, 213, 225); // Slate 300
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

  y += 3;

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
