import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Globe,
  Languages,
  Loader2,
  MessageSquareText,
  Presentation,
  Printer,
  SearchCheck,
  ShieldAlert,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelPayload,
  PptPayload,
  SlideItem,
  WordPayload,
} from '../types';
import { numberToVietnameseWords, removeVietnameseDiacritics } from '../utils/vietnameseTextUtils';
import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';

export type VinaDocApexTab = 'cross_check' | 'redaction' | 'doc_to_multi' | 'card_qa' | 'translate';

interface VinaDocApexModalProps {
  open: boolean;
  initialTab?: VinaDocApexTab;
  title: string;
  payload: WordPayload;
  lang: AppLanguage;
  onClose: () => void;
  onUpdateHtml: (nextHtml: string, note?: string) => void;
  onJumpToText?: (snippet: string) => void;
  onCreatePptDoc?: (deckTitle: string, pptPayload: PptPayload) => void;
  onCreateExcelDoc?: (sheetTitle: string, excelPayload: ExcelPayload) => void;
  onCreateWordDoc?: (docTitle: string, wordPayload: WordPayload, folder?: string) => void;
}

interface CrossCheckIssue {
  id: string;
  category: 'number_word' | 'table_sum' | 'id_format' | 'date_logic';
  severity: 'high' | 'medium';
  title: string;
  foundText: string;
  expectedText: string;
  detail: string;
  autoFixable: boolean;
  replaceFrom?: string;
  replaceTo?: string;
}

interface RedactionRule {
  id: 'cccd' | 'phone' | 'email' | 'bank' | 'tax' | 'money';
  label: string;
  enabled: boolean;
  regex: RegExp;
  placeholder: string;
}

interface ClauseCard {
  id: string;
  category: string;
  label: string;
  excerpt: string;
  found: boolean;
}

interface QaAnswerResult {
  answer: string;
  quotedExcerpt: string;
  riskLevel: 'low' | 'medium' | 'high';
  recommendation: string;
}

function stripHtmlToText(html: string): string {
  if (typeof window === 'undefined') return html.replace(/<[^>]+>/g, ' ');
  const div = document.createElement('div');
  div.innerHTML = html;
  return (div.innerText || div.textContent || '').replace(/\r\n/g, '\n');
}

function normalizeViWordsForCompare(raw: string): string {
  return removeVietnameseDiacritics(raw.toLowerCase())
    .replace(/bang chu\s*:?/g, '')
    .replace(/\b(viet nam|vn|chan|dong|vnd|d)\b/g, '')
    .replace(/\ble\b/g, 'linh')
    .replace(/\bngan\b/g, 'nghin')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseVnNumberStrict(raw: string): number | null {
  const cleaned = raw.replace(/[^0-9.,]/g, '').trim();
  if (!cleaned) return null;
  let intStr = cleaned;
  if (cleaned.includes('.') && cleaned.includes(',')) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      intStr = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      intStr = cleaned.replace(/,/g, '');
    }
  } else if (cleaned.includes('.')) {
    const parts = cleaned.split('.');
    intStr = parts.length > 2 || (parts.length === 2 && parts[1].length === 3) ? parts.join('') : cleaned;
  } else if (cleaned.includes(',')) {
    const parts = cleaned.split(',');
    intStr = parts.length > 2 || (parts.length === 2 && parts[1].length === 3) ? parts.join('') : cleaned.replace(',', '.');
  }
  const n = Number(intStr);
  return Number.isFinite(n) ? n : null;
}

function runCrossCheckEngine(html: string, isEn: boolean): CrossCheckIssue[] {
  const issues: CrossCheckIssue[] = [];
  const plainText = stripHtmlToText(html);

  // 1. Check Number vs Vietnamese Words pairs: e.g. "150.000.000 đ (Bằng chữ: Một trăm năm triệu đồng)"
  const numWordRegex =
    /(\d{1,3}(?:[.,]\d{3})+|\d{5,})\s*(?:đồng|VNĐ|VND|đ)?\s*\(\s*(?:(?:Bằng chữ|bằng chữ)\s*:\s*)?([^()]{4,140})\)/gi;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = numWordRegex.exec(plainText)) !== null) {
    idx += 1;
    const rawNum = match[1];
    const rawWords = match[2].trim();
    // Skip non-currency parenthetical explanations (must contain Vietnamese number words or đồng)
    const normWords = normalizeViWordsForCompare(rawWords);
    const looksLikeMoneyWords =
      /(dong|nghin|trieu|ty|tram|muoi|mot|hai|ba|bon|nam|sau|bay|tam|chin)/.test(
        removeVietnameseDiacritics(rawWords.toLowerCase())
      );
    if (!looksLikeMoneyWords) continue;

    const numericVal = parseVnNumberStrict(rawNum);
    if (numericVal === null || numericVal <= 0) continue;

    const expectedWords = numberToVietnameseWords(numericVal, 'vnd');
    const normExpected = normalizeViWordsForCompare(expectedWords);

    if (normWords && normExpected && normWords !== normExpected) {
      issues.push({
        id: `nw_${idx}`,
        category: 'number_word',
        severity: 'high',
        title: isEn
          ? `Number-to-words mismatch (${rawNum})`
          : `Lệch giữa số tiền (${rawNum}) và phần viết bằng chữ`,
        foundText: rawWords,
        expectedText: expectedWords,
        detail: isEn
          ? `Numeric value ${numericVal.toLocaleString('en-US')} reads as "${expectedWords}", not "${rawWords}".`
          : `Số tiền ${numericVal.toLocaleString('vi-VN')} đ đọc chuẩn phải là "${expectedWords}", hiện đang ghi "${rawWords}".`,
        autoFixable: true,
        replaceFrom: rawWords,
        replaceTo: expectedWords,
      });
    }
  }

  // 2. Check HTML Table Totals ("Tổng cộng", "Tổng", "Total")
  if (typeof window !== 'undefined') {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const tables = Array.from(doc.querySelectorAll('table'));
    tables.forEach((table, tIdx) => {
      const rows = Array.from(table.querySelectorAll('tr'));
      if (rows.length < 3) return;
      rows.forEach((row, rIdx) => {
        if (rIdx === 0) return;
        const cells = Array.from(row.querySelectorAll('td, th'));
        const rowText = removeVietnameseDiacritics((row.textContent || '').toLowerCase());
        if (!/(tong cong|tong tien|tong gia tri|cong cong|grand total|total)/.test(rowText)) return;

        cells.forEach((cell, cIdx) => {
          const cellText = (cell.textContent || '').trim();
          const recordedVal = parseVnNumberStrict(cellText);
          if (recordedVal === null || recordedVal < 10) return;

          // Sum numeric values directly above in the same column (skipping header row 0)
          let sumAbove = 0;
          let numericCount = 0;
          for (let prev = 1; prev < rIdx; prev += 1) {
            const prevCells = Array.from(rows[prev].querySelectorAll('td, th'));
            const targetCell = prevCells[cIdx];
            if (!targetCell) continue;
            const prevRowText = removeVietnameseDiacritics((rows[prev].textContent || '').toLowerCase());
            if (/(tong cong|tong tien|tam tinh|thue|vat)/.test(prevRowText)) continue;
            const v = parseVnNumberStrict((targetCell.textContent || '').trim());
            if (v !== null) {
              sumAbove += v;
              numericCount += 1;
            }
          }

          if (numericCount >= 2 && Math.abs(sumAbove - recordedVal) >= 1) {
            const formattedSum = Math.round(sumAbove).toLocaleString('vi-VN');
            issues.push({
              id: `tbl_${tIdx}_${rIdx}_${cIdx}`,
              category: 'table_sum',
              severity: 'high',
              title: isEn
                ? `Table #${tIdx + 1} total row mismatch`
                : `Sai tổng cộng ở Bảng #${tIdx + 1} (dòng ${rIdx + 1}, cột ${cIdx + 1})`,
              foundText: cellText,
              expectedText: formattedSum,
              detail: isEn
                ? `Column sum above is ${formattedSum}, but total cell shows "${cellText}".`
                : `Tổng các dòng phía trên bằng ${formattedSum}, nhưng ô Tổng cộng đang ghi "${cellText}".`,
              autoFixable: true,
              replaceFrom: cellText,
              replaceTo: formattedSum,
            });
          }
        });
      });
    });
  }

  // 3. Check CCCD (must be 12 digits) & MST (10 or 10-3 digits)
  const cccdRegex = /(?:CCCD|Căn cước công dân|CMND)\s*(?:số|:)?\s*(\d{7,15})/gi;
  let cMatch: RegExpExecArray | null;
  let cIdx = 0;
  while ((cMatch = cccdRegex.exec(plainText)) !== null) {
    cIdx += 1;
    const digits = cMatch[1];
    if (digits.length !== 12 && digits.length !== 9) {
      issues.push({
        id: `cccd_${cIdx}`,
        category: 'id_format',
        severity: 'medium',
        title: isEn ? `Invalid ID/CCCD length (${digits.length} digits)` : `Số CCCD sai độ dài (${digits.length} chữ số)`,
        foundText: digits,
        expectedText: isEn ? '12 digits (CCCD) or 9 digits (legacy CMND)' : 'Chuẩn CCCD gồm đúng 12 chữ số',
        detail: isEn
          ? `Found "${cMatch[0]}" — Vietnamese citizen IDs must be exactly 12 digits.`
          : `Phát hiện "${cMatch[0]}" — số CCCD chuẩn Việt Nam phải có đúng 12 chữ số.`,
        autoFixable: false,
      });
    }
  }

  const mstRegex = /(?:Mã số thuế|MST)\s*(?:số|:)?\s*([0-9-]{7,16})/gi;
  let mMatch: RegExpExecArray | null;
  let mIdx = 0;
  while ((mMatch = mstRegex.exec(plainText)) !== null) {
    mIdx += 1;
    const rawMst = mMatch[1].trim();
    const valid = /^\d{10}(?:-\d{3})?$/.test(rawMst);
    if (!valid) {
      issues.push({
        id: `mst_${mIdx}`,
        category: 'id_format',
        severity: 'medium',
        title: isEn ? `Invalid Tax Code format (${rawMst})` : `Mã số thuế sai định dạng (${rawMst})`,
        foundText: rawMst,
        expectedText: '10 chữ số hoặc 10-3 chữ số',
        detail: isEn
          ? `Found "${mMatch[0]}". Vietnamese Tax IDs use 10 digits or 10-3 digits.`
          : `Phát hiện "${mMatch[0]}". Mã số thuế doanh nghiệp chuẩn gồm 10 số hoặc dạng 10-3 số.`,
        autoFixable: false,
      });
    }
  }

  // 4. Check Invalid Calendar Dates (e.g. 31/02/2026)
  const dateRegex = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g;
  let dMatch: RegExpExecArray | null;
  let dIdx = 0;
  while ((dMatch = dateRegex.exec(plainText)) !== null) {
    dIdx += 1;
    const day = Number(dMatch[1]);
    const month = Number(dMatch[2]);
    const year = Number(dMatch[3]);
    const test = new Date(year, month - 1, day);
    const valid =
      month >= 1 &&
      month <= 12 &&
      day >= 1 &&
      day <= 31 &&
      test.getFullYear() === year &&
      test.getMonth() === month - 1 &&
      test.getDate() === day;
    if (!valid) {
      issues.push({
        id: `date_${dIdx}`,
        category: 'date_logic',
        severity: 'high',
        title: isEn ? `Non-existent date (${dMatch[0]})` : `Ngày tháng không tồn tại (${dMatch[0]})`,
        foundText: dMatch[0],
        expectedText: isEn ? 'Valid DD/MM/YYYY date' : 'Ngày hợp lệ theo lịch dương',
        detail: isEn
          ? `"${dMatch[0]}" is not a real calendar date.`
          : `Ngày "${dMatch[0]}" không tồn tại trên lịch — cần kiểm tra lại trước khi ban hành.`,
        autoFixable: false,
      });
    }
  }

  return issues;
}

function extractClauseCards(plainText: string, isEn: boolean): ClauseCard[] {
  const lines = plainText
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 6);

  const specs = [
    {
      id: 'value',
      category: isEn ? 'Contract Value & Payment' : 'Giá trị & Thanh toán',
      patterns: /(giá trị|tổng giá trị|thanh toán|đợt \d|chuyển khoản|tạm ứng|payment|contract value)/i,
    },
    {
      id: 'term',
      category: isEn ? 'Term & Effective Date' : 'Thời hạn & Hiệu lực',
      patterns: /(hiệu lực|thời hạn|ngày bắt đầu|kết thúc|gia hạn|effective|duration|term)/i,
    },
    {
      id: 'penalty',
      category: isEn ? 'Penalties & Damages' : 'Phạt vi phạm & Bồi thường',
      patterns: /(phạt vi phạm|bồi thường|chậm thanh toán|lãi phạt|penalty|liquidated damages)/i,
    },
    {
      id: 'nda',
      category: isEn ? 'Confidentiality (NDA)' : 'Bảo mật Thông tin (NDA)',
      patterns: /(bảo mật|thông tin mật|không tiết lộ|nda|confidential)/i,
    },
    {
      id: 'termination',
      category: isEn ? 'Termination & Force Majeure' : 'Chấm dứt & Bất khả kháng',
      patterns: /(chấm dứt|đơn phương|bất khả kháng|hủy hợp đồng|termination|force majeure)/i,
    },
    {
      id: 'dispute',
      category: isEn ? 'Dispute Resolution' : 'Giải quyết Tranh chấp',
      patterns: /(tranh chấp|trọng tài|viac|tòa án|luật áp dụng|dispute|arbitration|governing law)/i,
    },
  ];

  return specs.map((spec) => {
    const matchedIdx = lines.findIndex((line) => spec.patterns.test(line));
    if (matchedIdx >= 0) {
      const snippet = [lines[matchedIdx], lines[matchedIdx + 1]]
        .filter(Boolean)
        .join(' — ')
        .slice(0, 220);
      return {
        id: spec.id,
        category: spec.category,
        label: isEn ? 'Clause detected' : 'Đã tìm thấy điều khoản',
        excerpt: snippet,
        found: true,
      };
    }
    return {
      id: spec.id,
      category: spec.category,
      label: isEn ? 'Not explicitly detected' : 'Chưa phát hiện rõ trong văn bản',
      excerpt: isEn
        ? 'Consider reviewing or adding this clause if applicable.'
        : 'Nên kiểm tra bổ sung mục này nếu đây là hợp đồng / thỏa thuận chính thức.',
      found: false,
    };
  });
}

function buildPptFromWord(title: string, html: string, isEn: boolean): PptPayload {
  const plain = stripHtmlToText(html);
  const rawLines = plain
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 2);

  // Group into sections based on headings or short uppercase/numbered lines
  const sections: Array<{ heading: string; bullets: string[] }> = [];
  let currentHeading = isEn ? 'Executive Summary' : 'Tổng quan nội dung';
  let currentBullets: string[] = [];

  for (const line of rawLines) {
    const isHeading =
      line.length < 75 &&
      (/^(\d+\.|[IVX]+\.|Điều\s+\d+|Phần\s+\d+|Mục\s+\d+|CHƯƠNG\s+)/i.test(line) ||
        line === line.toUpperCase());
    if (isHeading) {
      if (currentBullets.length > 0) {
        sections.push({ heading: currentHeading, bullets: currentBullets.slice(0, 5) });
      }
      currentHeading = line.replace(/^[-•*]\s*/, '');
      currentBullets = [];
    } else {
      currentBullets.push(line.replace(/^[-•*]\s*/, '').slice(0, 140));
    }
  }
  if (currentBullets.length > 0) {
    sections.push({ heading: currentHeading, bullets: currentBullets.slice(0, 5) });
  }
  if (sections.length === 0) {
    sections.push({
      heading: isEn ? 'Key Highlights' : 'Nội dung trọng tâm',
      bullets: rawLines.slice(0, 5).length > 0 ? rawLines.slice(0, 5) : [title],
    });
  }

  // Extract up to 3 numeric highlights for KPI slide
  const kpiMatches = plain.match(/\d{1,3}(?:[.,]\d{3})+\s*(?:đồng|VNĐ|VND|đ|%)|\d+\s*%/g) || [];
  const uniqueKpis = Array.from(new Set(kpiMatches)).slice(0, 3);

  const slides: SlideItem[] = [
    {
      id: `sl_doc_cover_${Date.now()}`,
      title,
      layout: 'title',
      speakerNotes: isEn
        ? `Opening presentation generated automatically from VinaDoc "${title}".`
        : `Slide mở đầu được chuyển đổi tự động từ tài liệu VinaDoc "${title}".`,
      elements: [
        {
          id: 'el_cov_tag',
          type: 'text',
          x: 8,
          y: 22,
          w: 84,
          h: 8,
          content: isEn ? 'EXECUTIVE BRIEFING · GENERATED FROM VINADOC' : 'BÁO CÁO ĐIỀU HÀNH · CHUYỂN TỪ VINADOC',
          fontSize: 13,
          bold: true,
          color: '#93c5fd',
        },
        {
          id: 'el_cov_title',
          type: 'heading',
          x: 8,
          y: 34,
          w: 84,
          h: 28,
          content: title,
          fontSize: 34,
          bold: true,
          color: '#ffffff',
        },
        {
          id: 'el_cov_sub',
          type: 'text',
          x: 8,
          y: 66,
          w: 84,
          h: 12,
          content: `${sections.length} ${isEn ? 'key sections distilled for leadership review' : 'mục trọng tâm được chắt lọc trình bày lãnh đạo'}`,
          fontSize: 16,
          color: '#cbd5e1',
        },
      ],
    },
  ];

  sections.slice(0, 6).forEach((sec, idx) => {
    slides.push({
      id: `sl_doc_sec_${idx}_${Date.now()}`,
      title: sec.heading,
      layout: 'bullets',
      speakerNotes: sec.bullets.join('\n'),
      elements: [
        {
          id: `el_sec_h_${idx}`,
          type: 'heading',
          x: 7,
          y: 10,
          w: 86,
          h: 14,
          content: `${String(idx + 1).padStart(2, '0')}. ${sec.heading}`,
          fontSize: 24,
          bold: true,
          color: '#0f172a',
        },
        {
          id: `el_sec_b_${idx}`,
          type: 'bullets',
          x: 7,
          y: 28,
          w: 86,
          h: 62,
          content: sec.bullets.map((b) => `• ${b}`).join('\n'),
          fontSize: 16,
          color: '#334155',
        },
      ],
    });
  });

  if (uniqueKpis.length > 0) {
    slides.push({
      id: `sl_doc_kpi_${Date.now()}`,
      title: isEn ? 'Key Figures Extracted' : 'Các chỉ số & số liệu nổi bật',
      layout: 'kpi',
      speakerNotes: isEn
        ? 'Highlighted figures extracted directly from the source document.'
        : 'Các con số trọng yếu trích xuất trực tiếp từ văn bản gốc.',
      elements: [
        {
          id: 'el_kpi_title',
          type: 'heading',
          x: 7,
          y: 10,
          w: 86,
          h: 14,
          content: isEn ? 'Key Figures & Budget Highlights' : 'Số liệu & Ngân sách Trọng yếu',
          fontSize: 24,
          bold: true,
          color: '#0f172a',
        },
        ...uniqueKpis.map((val, kIdx) => ({
          id: `el_kpi_${kIdx}`,
          type: 'kpi' as const,
          x: 7 + kIdx * 29,
          y: 34,
          w: 27,
          h: 36,
          content: val,
          subContent: isEn ? `Document Figure #${kIdx + 1}` : `Số liệu trọng yếu #${kIdx + 1}`,
          fontSize: 26,
          bold: true,
          color: '#1d4ed8',
          bg: '#eff6ff',
          borderRadius: 14,
        })),
      ],
    });
  }

  return {
    theme: 'navy',
    transition: 'fade',
    slides,
    activeSlideIndex: 0,
    master: {
      brandName: 'VinaOffice AI',
      footerText: title,
      showSlideNumbers: true,
    },
  };
}

function buildActionSheetFromWord(title: string, html: string, isEn: boolean): ExcelPayload {
  const plain = stripHtmlToText(html);
  const lines = plain
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 8);

  const cells: Record<string, string> = {
    A1: 'STT',
    B1: isEn ? 'Task / Deliverable' : 'Hạng mục / Đầu việc',
    C1: isEn ? 'Owner' : 'Người phụ trách',
    D1: isEn ? 'Deadline' : 'Hạn hoàn thành',
    E1: isEn ? 'Budget (VND)' : 'Ngân sách (VNĐ)',
    F1: isEn ? 'Status' : 'Trạng thái',
    G1: isEn ? 'Source Note' : 'Ghi chú nguồn',
  };

  const styles: Record<string, { bold?: boolean; bg?: string; color?: string; align?: 'left' | 'center' | 'right' }> = {
    A1: { bold: true, bg: '#1e3a8a', color: '#ffffff', align: 'center' },
    B1: { bold: true, bg: '#1e3a8a', color: '#ffffff' },
    C1: { bold: true, bg: '#1e3a8a', color: '#ffffff' },
    D1: { bold: true, bg: '#1e3a8a', color: '#ffffff', align: 'center' },
    E1: { bold: true, bg: '#1e3a8a', color: '#ffffff', align: 'right' },
    F1: { bold: true, bg: '#1e3a8a', color: '#ffffff', align: 'center' },
    G1: { bold: true, bg: '#1e3a8a', color: '#ffffff' },
  };

  const validations: Record<string, string[]> = {};
  const statusOptions = isEn
    ? ['Not Started', 'In Progress', 'Review', 'Done']
    : ['Chưa bắt đầu', 'Đang thực hiện', 'Chờ duyệt', 'Hoàn thành'];

  const actionCandidates = lines.filter(
    (l) =>
      /^([-•*\d]+[.)]?|Điều|Mục|Bước|Giai đoạn|Phòng|Ban|Giao|Thực hiện|Hoàn thành|Triển khai)/i.test(l) ||
      /\d{1,2}\/\d{1,2}\/\d{4}/.test(l)
  );
  const picked = (actionCandidates.length >= 3 ? actionCandidates : lines).slice(0, 15);

  const today = new Date();
  picked.forEach((line, idx) => {
    const r = idx + 2;
    const dateMatch = line.match(/\b(\d{1,2}\/\d{1,2}\/\d{4})\b/);
    const moneyMatch = line.match(/(\d{1,3}(?:[.,]\d{3})+)/);
    const parsedMoney = moneyMatch ? parseVnNumberStrict(moneyMatch[1]) : null;
    const dueDate = new Date(today.getTime() + (idx + 3) * 86400000);
    const fallbackDate = `${String(dueDate.getDate()).padStart(2, '0')}/${String(dueDate.getMonth() + 1).padStart(2, '0')}/${dueDate.getFullYear()}`;

    cells[`A${r}`] = String(idx + 1);
    cells[`B${r}`] = line.replace(/^[-•*]\s*/, '').slice(0, 120);
    cells[`C${r}`] = isEn ? 'Team Lead' : 'Phụ trách chuyên môn';
    cells[`D${r}`] = dateMatch ? dateMatch[1] : fallbackDate;
    cells[`E${r}`] = parsedMoney && parsedMoney > 1000 ? String(Math.round(parsedMoney)) : '0';
    cells[`F${r}`] = statusOptions[idx === 0 ? 1 : 0];
    cells[`G${r}`] = title.slice(0, 40);

    styles[`A${r}`] = { align: 'center' };
    styles[`D${r}`] = { align: 'center' };
    styles[`E${r}`] = { align: 'right' };
    styles[`F${r}`] = { align: 'center' };
    validations[`F${r}`] = statusOptions;
  });

  const totalRow = picked.length + 2;
  cells[`B${totalRow}`] = isEn ? 'TOTAL BUDGET' : 'TỔNG NGÂN SÁCH DỰ KIẾN';
  cells[`E${totalRow}`] = `=SUM(E2:E${totalRow - 1})`;
  styles[`B${totalRow}`] = { bold: true, bg: '#eff6ff', color: '#1e3a8a' };
  styles[`E${totalRow}`] = { bold: true, bg: '#eff6ff', color: '#1e3a8a', align: 'right' };

  return {
    activeSheetId: 'sh_action_plan',
    sheets: [
      {
        id: 'sh_action_plan',
        name: isEn ? 'Action Plan' : 'Kế hoạch Đầu việc',
        cells,
        styles,
        validations,
        freezeRow1: true,
        colWidths: { A: 55, B: 340, C: 160, D: 120, E: 145, F: 140, G: 170 },
      },
    ],
  };
}

export const VinaDocApexModal: React.FC<VinaDocApexModalProps> = ({
  open,
  initialTab = 'cross_check',
  title,
  payload,
  lang,
  onClose,
  onUpdateHtml,
  onJumpToText,
  onCreatePptDoc,
  onCreateExcelDoc,
  onCreateWordDoc,
}) => {
  const isEn = lang === 'en';
  const [activeTab, setActiveTab] = useState<VinaDocApexTab>(initialTab);
  const [toastMsg, setToastMsg] = useState('');

  // Redaction state
  const [redactionEnabled, setRedactionEnabled] = useState<Record<RedactionRule['id'], boolean>>({
    cccd: true,
    phone: true,
    email: true,
    bank: true,
    tax: true,
    money: false,
  });
  const [customKeywords, setCustomKeywords] = useState('');

  // Card Q&A state
  const [qaQuestion, setQaQuestion] = useState('');
  const [qaLoading, setQaLoading] = useState(false);
  const [qaError, setQaError] = useState('');
  const [qaHistory, setQaHistory] = useState<Array<{ q: string; res: QaAnswerResult }>>([]);

  // Bilingual Translate state
  const [targetLang, setTargetLang] = useState<'en' | 'vi' | 'ja' | 'ko' | 'zh'>('en');
  const [translating, setTranslating] = useState(false);
  const [translateError, setTranslateError] = useState('');
  const [translatedHtml, setTranslatedHtml] = useState('');

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 2800);
  };

  const plainText = useMemo(() => stripHtmlToText(payload.html || ''), [payload.html]);
  const crossCheckIssues = useMemo(
    () => runCrossCheckEngine(payload.html || '', isEn),
    [payload.html, isEn]
  );
  const clauseCards = useMemo(() => extractClauseCards(plainText, isEn), [plainText, isEn]);

  const redactionRules: RedactionRule[] = useMemo(
    () => [
      {
        id: 'cccd',
        label: isEn ? 'Citizen ID / CCCD (9-12 digits)' : 'Số CCCD / CMND (9–12 số)',
        enabled: redactionEnabled.cccd,
        regex: /\b\d{12}\b/g,
        placeholder: '████████████',
      },
      {
        id: 'phone',
        label: isEn ? 'Phone Numbers (VN)' : 'Số điện thoại (09x / 08x / +84)',
        enabled: redactionEnabled.phone,
        regex: /(?:\+84|0)(?:3|5|7|8|9)\d{1,2}[\s.-]?\d{3}[\s.-]?\d{3,4}\b/g,
        placeholder: '████ ███ ███',
      },
      {
        id: 'email',
        label: isEn ? 'Email Addresses' : 'Địa chỉ Email',
        enabled: redactionEnabled.email,
        regex: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g,
        placeholder: '██████@████.██',
      },
      {
        id: 'bank',
        label: isEn ? 'Bank Account Numbers' : 'Số tài khoản Ngân hàng',
        enabled: redactionEnabled.bank,
        regex: /(?<=tài khoản\s*(?:số)?\s*:?\s*|STK\s*:?\s*)\d{8,16}/gi,
        placeholder: '████████████',
      },
      {
        id: 'tax',
        label: isEn ? 'Tax Codes (MST)' : 'Mã số thuế (MST)',
        enabled: redactionEnabled.tax,
        regex: /(?<=MST\s*:?\s*|Mã số thuế\s*:?\s*)\d{10}(?:-\d{3})?/gi,
        placeholder: '██████████',
      },
      {
        id: 'money',
        label: isEn ? 'Currency / Unit Prices' : 'Đơn giá & Số tiền (VNĐ/USD)',
        enabled: redactionEnabled.money,
        regex: /\b\d{1,3}(?:[.,]\d{3})+\s*(?:đồng|VNĐ|VND|đ|USD|\$)?/gi,
        placeholder: '███.███.███ đ',
      },
    ],
    [redactionEnabled, isEn]
  );

  const redactedResult = useMemo(() => {
    let count = 0;
    const applyMaskToText = (text: string): string => {
      let out = text;
      for (const rule of redactionRules) {
        if (!rule.enabled) continue;
        out = out.replace(rule.regex, () => {
          count += 1;
          return `[[REDACT:${rule.placeholder}]]`;
        });
      }
      const extras = customKeywords
        .split(/[,;\n]/)
        .map((k) => k.trim())
        .filter((k) => k.length >= 2);
      for (const kw of extras) {
        const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        out = out.replace(new RegExp(escaped, 'gi'), () => {
          count += 1;
          return `[[REDACT:${'█'.repeat(Math.min(14, Math.max(6, kw.length)))}]]`;
        });
      }
      return out;
    };

    if (typeof window === 'undefined') {
      return { html: payload.html || '', matchCount: 0 };
    }
    const container = document.createElement('div');
    container.innerHTML = sanitizeDocumentHtml(payload.html || '');
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    const nodes: Text[] = [];
    let current = walker.nextNode();
    while (current) {
      nodes.push(current as Text);
      current = walker.nextNode();
    }
    nodes.forEach((node) => {
      const orig = node.nodeValue || '';
      const masked = applyMaskToText(orig);
      if (masked !== orig) {
        const span = document.createElement('span');
        span.innerHTML = masked.replace(
          /\[\[REDACT:([^\]]+)\]\]/g,
          '<span style="background:#0f172a;color:#0f172a;border-radius:3px;padding:0 3px;user-select:none;">$1</span>'
        );
        node.parentNode?.replaceChild(span, node);
      }
    });
    return { html: container.innerHTML, matchCount: count };
  }, [payload.html, redactionRules, customKeywords]);

  if (!open) return null;

  const handleApplyFix = (issue: CrossCheckIssue) => {
    if (!issue.autoFixable || !issue.replaceFrom || !issue.replaceTo) return;
    if (!payload.html.includes(issue.replaceFrom)) {
      showToast(isEn ? 'Could not locate exact snippet in HTML.' : 'Không tìm thấy đoạn trùng khớp tuyệt đối để tự sửa.');
      return;
    }
    const nextHtml = payload.html.replace(issue.replaceFrom, issue.replaceTo);
    onUpdateHtml(nextHtml, issue.title);
    showToast(isEn ? 'Fixed automatically in document!' : 'Đã tự động sửa chuẩn trong văn bản!');
  };

  const handleFixAll = () => {
    let nextHtml = payload.html;
    let fixedCount = 0;
    for (const issue of crossCheckIssues) {
      if (issue.autoFixable && issue.replaceFrom && issue.replaceTo && nextHtml.includes(issue.replaceFrom)) {
        nextHtml = nextHtml.replace(issue.replaceFrom, issue.replaceTo);
        fixedCount += 1;
      }
    }
    if (fixedCount > 0) {
      onUpdateHtml(nextHtml, `Auto-fixed ${fixedCount} cross-check issues`);
      showToast(isEn ? `Auto-fixed ${fixedCount} issues!` : `Đã sửa đồng loạt ${fixedCount} sai lệch!`);
    }
  };

  const handlePrintRedactedPdf = () => {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) return;
    doc.open();
    doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title} (REDACTED)</title>
      <style>
        @page { size: A4; margin: 20mm; }
        body { font-family: "Times New Roman", serif; font-size: 13pt; line-height: 1.5; color: #0f172a; }
        table { width: 100%; border-collapse: collapse; margin: 10px 0; }
        td, th { border: 1px solid #334155; padding: 6px 8px; }
        .redact-banner { font-family: sans-serif; font-size: 10pt; border: 1px solid #0f172a; padding: 6px 10px; margin-bottom: 14px; font-weight: bold; }
      </style></head><body>
      <div class="redact-banner">BẢN ĐÃ CHE MỜ THÔNG TIN NHẠY CẢM (SMART REDACTION) · ${title}</div>
      ${redactedResult.html}
      </body></html>`);
    doc.close();
    window.setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      window.setTimeout(() => document.body.removeChild(iframe), 1200);
    }, 250);
  };

  const handleAskDocQa = async (presetQ?: string) => {
    const q = (presetQ || qaQuestion).trim();
    if (!q || qaLoading) return;
    setQaQuestion(q);
    setQaLoading(true);
    setQaError('');
    try {
      const resp = await memberAuthFetch('/api/ai/apex/doc-qa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ docText: plainText, question: q, lang }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setQaError(data.error || (isEn ? 'Failed to analyze document.' : 'Không thể phân tích tài liệu.'));
      } else {
        setQaHistory((prev) => [
          {
            q,
            res: {
              answer: data.answer || '',
              quotedExcerpt: data.quotedExcerpt || '',
              riskLevel: data.riskLevel || 'low',
              recommendation: data.recommendation || '',
            },
          },
          ...prev,
        ]);
        setQaQuestion('');
      }
    } catch {
      setQaError(isEn ? 'Network error calling AI.' : 'Lỗi kết nối máy chủ AI.');
    } finally {
      setQaLoading(false);
    }
  };

  const handleTranslateDoc = async () => {
    if (translating) return;
    setTranslating(true);
    setTranslateError('');
    try {
      const resp = await memberAuthFetch('/api/ai/apex/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'doc',
          targetLang,
          payload: payload.html || '',
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setTranslateError(data.error || (isEn ? 'Translation failed.' : 'Dịch tài liệu thất bại.'));
      } else {
        setTranslatedHtml(sanitizeDocumentHtml(data.translatedHtml || ''));
      }
    } catch {
      setTranslateError(isEn ? 'Network error calling translation API.' : 'Lỗi kết nối khi dịch.');
    } finally {
      setTranslating(false);
    }
  };

  const tabs: Array<{ id: VinaDocApexTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'cross_check', label: isEn ? 'Cross-Check' : 'Rà soát Số–Chữ', icon: SearchCheck },
    { id: 'redaction', label: isEn ? 'Smart Redact' : 'Che mờ Bảo mật', icon: EyeOff },
    { id: 'doc_to_multi', label: isEn ? 'Doc → Slide / Sheet' : 'Biến → Slide / Bảng', icon: Wand2 },
    { id: 'card_qa', label: isEn ? 'Clause Cards & Q&A' : 'Thẻ Điều khoản & Hỏi đáp', icon: MessageSquareText },
    { id: 'translate', label: isEn ? 'Bilingual Mirror' : 'Dịch Giữ Định dạng', icon: Languages },
  ];

  const langLabels: Record<string, string> = {
    en: 'Tiếng Anh (English)',
    vi: 'Tiếng Việt',
    ja: 'Tiếng Nhật (日本語)',
    ko: 'Tiếng Hàn (한국어)',
    zh: 'Tiếng Trung (中文)',
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-5xl max-h-[92vh] rounded-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-950 dark:text-white truncate">
                VinaDoc Apex Studio — {title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isEn
                  ? 'Cross-Check Engine · Smart Redaction · Doc→Slide/Sheet · Clause Q&A · Bilingual Mirror'
                  : 'Rà soát chéo Số–Chữ · Che mờ bảo mật · Biến sang Slide/Sheet · Thẻ Điều khoản & Dịch song ngữ'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toast */}
        {toastMsg && (
          <div className="px-5 py-2 bg-emerald-600 text-white text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}

        {/* Tab Bar */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto bg-white dark:bg-slate-950">
          {tabs.map((t) => {
            const IconComp = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900'
                }`}
              >
                <IconComp className="w-3.5 h-3.5 shrink-0" />
                <span>{t.label}</span>
                {t.id === 'cross_check' && crossCheckIssues.length > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[10px]">
                    {crossCheckIssues.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* TAB 1: CROSS-CHECK ENGINE */}
          {activeTab === 'cross_check' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-950 dark:text-white">
                    {crossCheckIssues.length === 0
                      ? isEn
                        ? 'Zero numeric, table sum, ID, or date discrepancies detected!'
                        : 'Chúc mừng! Không phát hiện lỗi lệch Số–Chữ, Tổng bảng, CCCD/MST hay Ngày tháng.'
                      : isEn
                      ? `Detected ${crossCheckIssues.length} consistency issue(s) across your document`
                      : `Phát hiện ${crossCheckIssues.length} điểm sai lệch cần kiểm tra trước khi ký/ban hành`}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {isEn
                      ? 'Automatically checks currency figures vs Vietnamese words, HTML table sum rows, 12-digit CCCD, Tax IDs, and calendar dates.'
                      : 'Tự động đối chiếu số tiền với phần bằng chữ trong ngoặc, cộng lại các dòng Tổng trong bảng Word, kiểm tra CCCD 12 số, MST và lịch dương.'}
                  </p>
                </div>
                {crossCheckIssues.some((i) => i.autoFixable) && (
                  <button
                    type="button"
                    onClick={handleFixAll}
                    className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Auto-Fix All' : 'Sửa đồng loạt 1 chạm'}</span>
                  </button>
                )}
              </div>

              {crossCheckIssues.length === 0 ? (
                <div className="py-12 text-center space-y-2 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
                  <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {isEn ? 'Document consistency check passed' : 'Văn bản đạt chuẩn đối chiếu chéo'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    {isEn
                      ? 'Try typing a mismatched amount like "150.000.000 đ (Một trăm năm triệu đồng)" or editing a table total to see live detection.'
                      : 'Mẹo: Khi có số tiền kèm bằng chữ như "150.000.000 đ (Một trăm năm triệu đồng)" hoặc sai dòng Tổng cộng trong bảng, hệ thống sẽ bắt lỗi ngay lập tức.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {crossCheckIssues.map((issue) => (
                    <div
                      key={issue.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <AlertTriangle
                            className={`w-4 h-4 shrink-0 ${
                              issue.severity === 'high' ? 'text-rose-600' : 'text-amber-500'
                            }`}
                          />
                          <span className="text-sm font-bold text-slate-950 dark:text-white">
                            {issue.title}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{issue.detail}</p>
                        <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
                          <span className="px-2 py-0.5 rounded bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 line-through">
                            {issue.foundText}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                          <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold">
                            {issue.expectedText}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {onJumpToText && (
                          <button
                            type="button"
                            onClick={() => {
                              onJumpToText(issue.foundText);
                              onClose();
                            }}
                            className="h-8 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            {isEn ? 'Locate' : 'Xem vị trí'}
                          </button>
                        )}
                        {issue.autoFixable && (
                          <button
                            type="button"
                            onClick={() => handleApplyFix(issue)}
                            className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                          >
                            {isEn ? 'Fix Now' : 'Sửa ngay'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: SMART REDACTION */}
          {activeTab === 'redaction' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 space-y-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-slate-950 dark:text-white">
                      {isEn ? 'Sensitive Data Categories' : 'Loại dữ liệu tự động che mờ'}
                    </h3>
                    <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                      {redactedResult.matchCount} {isEn ? 'masked' : 'vị trí đã che'}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {redactionRules.map((rule) => (
                      <label
                        key={rule.id}
                        className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 cursor-pointer"
                      >
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {rule.label}
                        </span>
                        <input
                          type="checkbox"
                          checked={rule.enabled}
                          onChange={(e) =>
                            setRedactionEnabled((prev) => ({ ...prev, [rule.id]: e.target.checked }))
                          }
                          className="w-4 h-4 accent-blue-600"
                        />
                      </label>
                    ))}
                  </div>
                  <div className="space-y-1.5 pt-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      {isEn ? 'Custom Keywords (comma-separated)' : 'Từ khóa mật bổ sung (cách nhau dấu phẩy)'}
                    </label>
                    <input
                      type="text"
                      value={customKeywords}
                      onChange={(e) => setCustomKeywords(e.target.value)}
                      placeholder={isEn ? 'e.g. Project Alpha, Acme Corp' : 'Ví dụ: Công ty ABC, Dự án Mật X...'}
                      className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handlePrintRedactedPdf}
                    className="w-full h-10 rounded-xl bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-2"
                  >
                    <Printer className="w-4 h-4" />
                    <span>{isEn ? 'Print / Save Redacted PDF (Original Untouched)' : 'In / Xuất PDF đã che mờ (Giữ nguyên file gốc)'}</span>
                  </button>
                  {onCreateWordDoc && (
                    <button
                      type="button"
                      onClick={() => {
                        onCreateWordDoc(
                          `${title} (Đã che mờ bảo mật)`,
                          { ...payload, html: redactedResult.html },
                          'Bảo mật'
                        );
                        showToast(isEn ? 'Created redacted copy!' : 'Đã tạo bản sao đã che mờ thành công!');
                      }}
                      className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-900 inline-flex items-center justify-center gap-2"
                    >
                      <Copy className="w-4 h-4" />
                      <span>{isEn ? 'Save as Redacted VinaDoc Copy' : 'Lưu thành 1 file VinaDoc riêng đã che mờ'}</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
                <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between text-xs font-bold">
                  <span>{isEn ? 'Live Redacted Preview' : 'Xem trước bản đã che mờ bảo mật'}</span>
                  <span className="text-slate-500">{isEn ? 'Original file is never modified' : 'File gốc luôn an toàn nguyên vẹn'}</span>
                </div>
                <div
                  className="p-5 text-sm leading-relaxed overflow-y-auto max-h-[420px] prose prose-sm dark:prose-invert max-w-none"
                  dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(redactedResult.html) }}
                />
              </div>
            </div>
          )}

          {/* TAB 3: DOC -> SLIDE & ACTION SHEET */}
          {activeTab === 'doc_to_multi' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Card A: Doc -> Slide */}
              <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                    <Presentation className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-950 dark:text-white">
                    {isEn ? 'Document → Executive VinaSlide Deck' : 'Văn bản → Bộ Slide Báo cáo Lãnh đạo'}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isEn
                      ? 'Automatically splits headings into structured executive slides, extracts key budget/percentage KPIs into highlight cards, and populates presenter notes.'
                      : 'Tự động bóc tách từng đề mục trong văn bản thành các trang slide mạch lạc, gom các con số ngân sách/chỉ tiêu thành trang KPI nổi bật và điền sẵn Ghi chú Diễn giả.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!onCreatePptDoc) return;
                    const ppt = buildPptFromWord(title, payload.html || '', isEn);
                    onCreatePptDoc(`${title} — Slide Báo cáo`, ppt);
                    onClose();
                  }}
                  className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
                >
                  <span>{isEn ? 'Generate & Open in VinaSlide' : 'Tạo & Mở ngay trong VinaSlide'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* Card B: Doc -> Action Sheet */}
              <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex flex-col justify-between gap-5">
                <div className="space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-950 dark:text-white">
                    {isEn ? 'Document → VinaSheet Action Plan' : 'Văn bản → Bảng Đầu việc & Tiến độ VinaSheet'}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isEn
                      ? 'Extracts deliverables, dates, and budgets into a structured spreadsheet with =SUM() budget totals and status dropdowns ready for Kanban view.'
                      : 'Trích xuất tự động danh sách đầu việc, mốc thời gian và ngân sách thành bảng tính VinaSheet hoàn chỉnh có công thức =SUM() và cột Trạng thái sẵn sàng chuyển Kanban.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!onCreateExcelDoc) return;
                    const sheet = buildActionSheetFromWord(title, payload.html || '', isEn);
                    onCreateExcelDoc(`${title} — Kế hoạch Đầu việc`, sheet);
                    onClose();
                  }}
                  className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
                >
                  <span>{isEn ? 'Generate & Open in VinaSheet' : 'Tạo & Mở ngay trong VinaSheet'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: EXECUTIVE CLAUSE CARDS & AI Q&A */}
          {activeTab === 'card_qa' && (
            <div className="space-y-5">
              {/* Clause Cards Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {clauseCards.map((card) => (
                  <div
                    key={card.id}
                    className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 ${
                      card.found
                        ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                        : 'bg-slate-50/60 dark:bg-slate-900/30 border-dashed border-slate-300 dark:border-slate-800'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-slate-950 dark:text-white">
                          {card.category}
                        </span>
                        {card.found ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                        ) : (
                          <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                        {card.excerpt}
                      </p>
                    </div>
                    {card.found && onJumpToText && (
                      <button
                        type="button"
                        onClick={() => {
                          onJumpToText(card.excerpt.slice(0, 38));
                          onClose();
                        }}
                        className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline text-left"
                      >
                        {isEn ? 'Jump to clause →' : 'Nhảy tới điều khoản gốc →'}
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Ask AI directly on the document */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                <h3 className="text-sm font-extrabold text-slate-950 dark:text-white">
                  {isEn ? 'Ask Directly About This Document' : 'Hỏi đáp trực tiếp trên chính văn bản này'}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {(isEn
                    ? [
                        'Are there any penalty clauses over 8%?',
                        'What is the payment schedule?',
                        'How many days notice to terminate early?',
                        'Summarize top 3 legal risks.',
                      ]
                    : [
                        'Hợp đồng này có điều khoản phạt quá 8% không?',
                        'Lịch thanh toán chia mấy đợt và điều kiện là gì?',
                        'Muốn chấm dứt trước hạn cần báo trước bao lâu?',
                        'Tóm tắt 3 rủi ro lớn nhất cần lưu ý trước khi ký.',
                      ]
                  ).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleAskDocQa(preset)}
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:border-blue-500"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={qaQuestion}
                    onChange={(e) => setQaQuestion(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleAskDocQa();
                    }}
                    placeholder={
                      isEn ? 'Ask any question about clauses, numbers, obligations...' : 'Nhập câu hỏi về điều khoản, nghĩa vụ, số tiền...'
                    }
                    className="flex-1 h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                  <button
                    type="button"
                    disabled={qaLoading || !qaQuestion.trim()}
                    onClick={() => handleAskDocQa()}
                    className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {qaLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    <span>{isEn ? 'Ask AI' : 'Hỏi ngay'}</span>
                  </button>
                </div>
                {qaError && <p className="text-xs font-medium text-rose-600">{qaError}</p>}

                {qaHistory.length > 0 && (
                  <div className="space-y-3 pt-2">
                    {qaHistory.map((item, i) => (
                      <div
                        key={i}
                        className="p-4 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-blue-700 dark:text-blue-400">
                            Q: {item.q}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                              item.res.riskLevel === 'high'
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                : item.res.riskLevel === 'medium'
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                            }`}
                          >
                            {isEn ? `Risk: ${item.res.riskLevel}` : `Rủi ro: ${item.res.riskLevel === 'high' ? 'Cao' : item.res.riskLevel === 'medium' ? 'Trung bình' : 'Thấp'}`}
                          </span>
                        </div>
                        <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                          {item.res.answer}
                        </p>
                        {item.res.quotedExcerpt && (
                          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 text-[11px] italic text-slate-600 dark:text-slate-400 flex items-center justify-between gap-2">
                            <span>“{item.res.quotedExcerpt}”</span>
                            {onJumpToText && (
                              <button
                                type="button"
                                onClick={() => {
                                  onJumpToText(item.res.quotedExcerpt.slice(0, 32));
                                  onClose();
                                }}
                                className="not-italic font-bold text-blue-600 shrink-0 hover:underline"
                              >
                                {isEn ? 'Locate' : 'Tới đoạn này'}
                              </button>
                            )}
                          </div>
                        )}
                        {item.res.recommendation && (
                          <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            💡 {item.res.recommendation}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: BILINGUAL FORMAT-PRESERVING TRANSLATION */}
          {activeTab === 'translate' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <Globe className="w-4 h-4 text-blue-600" />
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {isEn ? 'Target Language:' : 'Ngôn ngữ đích:'}
                  </span>
                  {(['en', 'vi', 'ja', 'ko', 'zh'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setTargetLang(code)}
                      className={`h-8 px-3 rounded-lg text-xs font-bold border ${
                        targetLang === code
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {langLabels[code]}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={translating}
                  onClick={handleTranslateDoc}
                  className="h-9 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {translating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Languages className="w-4 h-4" />}
                  <span>{translating ? (isEn ? 'Translating...' : 'Đang dịch giữ định dạng...') : (isEn ? 'Translate Now' : 'Dịch giữ nguyên bảng & định dạng')}</span>
                </button>
              </div>

              {translateError && <p className="text-xs font-medium text-rose-600">{translateError}</p>}

              {translatedHtml ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateHtml(translatedHtml, `Translated to ${targetLang.toUpperCase()}`);
                        showToast(isEn ? 'Applied translation to document!' : 'Đã áp dụng bản dịch vào văn bản!');
                      }}
                      className="h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      <span>{isEn ? 'Replace Current Document' : 'Áp dụng thay bản hiện tại'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const bilingualTable = `<table style="width:100%;border-collapse:collapse;"><thead><tr><th style="width:50%;border:1px solid #cbd5e1;padding:8px;background:#f8fafc;">Bản gốc (Original)</th><th style="width:50%;border:1px solid #cbd5e1;padding:8px;background:#eff6ff;">Bản dịch (${langLabels[targetLang]})</th></tr></thead><tbody><tr><td style="border:1px solid #cbd5e1;padding:10px;vertical-align:top;">${payload.html}</td><td style="border:1px solid #cbd5e1;padding:10px;vertical-align:top;">${translatedHtml}</td></tr></tbody></table>`;
                        onUpdateHtml(bilingualTable, 'Bilingual 2-column mirror');
                        showToast(isEn ? 'Converted to 2-column bilingual layout!' : 'Đã ghép thành bảng Song ngữ 2 cột!');
                      }}
                      className="h-9 px-3.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <FileText className="w-4 h-4" />
                      <span>{isEn ? 'Merge as 2-Column Bilingual' : 'Ghép thành bản Song ngữ 2 cột'}</span>
                    </button>
                    {onCreateWordDoc && (
                      <button
                        type="button"
                        onClick={() => {
                          onCreateWordDoc(
                            `${title} (${targetLang.toUpperCase()})`,
                            { ...payload, html: translatedHtml },
                            'Song ngữ'
                          );
                          showToast(isEn ? 'Created translated copy!' : 'Đã tạo bản sao ngôn ngữ mới!');
                        }}
                        className="h-9 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200"
                      >
                        {isEn ? 'Save as New Copy' : 'Lưu thành file riêng'}
                      </button>
                    )}
                  </div>

                  {/* Side-by-side Mirror Preview */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                      <div className="px-3.5 py-2 bg-slate-100 dark:bg-slate-900 text-xs font-bold border-b border-slate-200 dark:border-slate-800">
                        {isEn ? 'Original Document' : 'Văn bản gốc'}
                      </div>
                      <div
                        className="p-4 text-xs leading-relaxed max-h-[360px] overflow-y-auto prose prose-xs dark:prose-invert max-w-none"
                        dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(payload.html || '') }}
                      />
                    </div>
                    <div className="rounded-xl border border-blue-200 dark:border-blue-900 overflow-hidden">
                      <div className="px-3.5 py-2 bg-blue-50 dark:bg-blue-950/50 text-xs font-bold text-blue-700 dark:text-blue-300 border-b border-blue-200 dark:border-blue-900">
                        {langLabels[targetLang]}
                      </div>
                      <div
                        className="p-4 text-xs leading-relaxed max-h-[360px] overflow-y-auto prose prose-xs dark:prose-invert max-w-none"
                        dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(translatedHtml) }}
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 space-y-2">
                  <Languages className="w-9 h-9 text-blue-500 mx-auto" />
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {isEn ? 'Choose a language and translate with layout preserved' : 'Chọn ngôn ngữ và bấm Dịch — giữ nguyên bảng biểu, tiêu đề & số liệu'}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
