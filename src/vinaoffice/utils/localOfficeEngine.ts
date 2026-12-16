import { normalizeVietnameseTypography } from './vietnameseTextUtils';

function stripHtml(html: string): string {
  return html
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// ---------------------------------------------------------------------------
// 1. Local Spelling & Grammar Proofing (Vietnamese + English)
// ---------------------------------------------------------------------------
export interface LocalProofingIssue {
  wrong: string;
  suggestion: string;
  reason: string;
  category: string;
}

const COMMON_VI_TYPOS: Array<{ pattern: RegExp; suggestion: string; reason: string; category: string }> = [
  { pattern: /\bsử lý\b/gi, suggestion: 'xử lý', reason: 'Sai phụ âm đầu: chuẩn chính tả tiếng Việt là "xử lý".', category: 'Chính tả' },
  { pattern: /\bgiành cho\b/gi, suggestion: 'dành cho', reason: '"Dành cho" (biểu thị mục đích/đối tượng), còn "giành" là tranh giành.', category: 'Chính tả' },
  { pattern: /\bchính sát\b/gi, suggestion: 'chính xác', reason: 'Sai phụ âm đầu/vần: chuẩn là "chính xác".', category: 'Chính tả' },
  { pattern: /\bnghành\b/gi, suggestion: 'ngành', reason: 'Trước "a" dùng "ng", không dùng "ngh" → viết đúng là "ngành".', category: 'Chính tả' },
  { pattern: /\bsát nhập\b/gi, suggestion: 'sáp nhập', reason: 'Chuẩn thuật ngữ hành chính & pháp lý là "sáp nhập".', category: 'Chính tả' },
  { pattern: /\bkỹ niệm\b/gi, suggestion: 'kỷ niệm', reason: 'Sai dấu hỏi/ngã: viết đúng là "kỷ niệm".', category: 'Chính tả' },
  { pattern: /\bxúc tích\b/gi, suggestion: 'súc tích', reason: 'Viết đúng theo từ điển tiếng Việt là "súc tích".', category: 'Chính tả' },
  { pattern: /\bbắt buột\b/gi, suggestion: 'bắt buộc', reason: 'Sai vần cuối: viết đúng là "bắt buộc".', category: 'Chính tả' },
  { pattern: /\bsữa chữa\b/gi, suggestion: 'sửa chữa', reason: 'Sai dấu thanh: động từ đúng là "sửa chữa".', category: 'Chính tả' },
  { pattern: /\btham quan\b/gi, suggestion: 'tham quan', reason: '', category: '' },
  { pattern: /\bthăm quan\b/gi, suggestion: 'tham quan', reason: 'Chuẩn tiếng Việt là "tham quan".', category: 'Chính tả' },
  { pattern: /\bchẩn đoán\b/gi, suggestion: 'chẩn đoán', reason: '', category: '' },
  { pattern: /\bchuẩn đoán\b/gi, suggestion: 'chẩn đoán', reason: 'Từ chuẩn xác là "chẩn đoán" (chẩn bệnh).', category: 'Chính tả' },
  { pattern: /\btrao truốt\b/gi, suggestion: 'trau chuốt', reason: 'Viết đúng chính tả là "trau chuốt".', category: 'Chính tả' },
  { pattern: /\bbổ xung\b/gi, suggestion: 'bổ sung', reason: 'Sai phụ âm đầu: viết đúng là "bổ sung".', category: 'Chính tả' },
  { pattern: /\bnghiêm chỉnh chấp hành\b/gi, suggestion: 'chấp hành nghiêm chỉnh', reason: 'Diễn đạt tự nhiên hơn trong văn bản hành chính.', category: 'Văn phong' },
  { pattern: /\bteh\b/gi, suggestion: 'the', reason: 'English typo: "the".', category: 'Chính tả' },
  { pattern: /\brecieve\b/gi, suggestion: 'receive', reason: 'English spelling: "receive".', category: 'Chính tả' },
  { pattern: /\bseperate\b/gi, suggestion: 'separate', reason: 'English spelling: "separate".', category: 'Chính tả' },
  { pattern: /\boccured\b/gi, suggestion: 'occurred', reason: 'English spelling: "occurred".', category: 'Chính tả' },
];

export function localProofreadText(text: string): { summary: string; score: number; issues: LocalProofingIssue[] } {
  const plain = stripHtml(text);
  const issues: LocalProofingIssue[] = [];
  const seen = new Set<string>();

  const pushIssue = (issue: LocalProofingIssue) => {
    const key = `${issue.wrong.toLowerCase()}->${issue.suggestion.toLowerCase()}`;
    if (seen.has(key) || issues.length >= 18) return;
    seen.add(key);
    issues.push(issue);
  };

  for (const rule of COMMON_VI_TYPOS) {
    if (!rule.reason) continue;
    const m = plain.match(rule.pattern);
    if (m) {
      pushIssue({
        wrong: m[0],
        suggestion: rule.suggestion,
        reason: rule.reason,
        category: rule.category,
      });
    }
  }

  // Repeated adjacent words ("và và", "của của")
  const dupRegex = /\b([A-Za-zÀ-ỹ]{2,})\s+\1\b/gi;
  let dupMatch: RegExpExecArray | null;
  while ((dupMatch = dupRegex.exec(plain)) !== null) {
    pushIssue({
      wrong: dupMatch[0],
      suggestion: dupMatch[1],
      reason: 'Lỗi lặp từ liên tiếp không cần thiết.',
      category: 'Ngữ pháp',
    });
  }

  // Space before punctuation
  const spaceBeforePunct = plain.match(/\S+\s+[.,;:!?]/g);
  if (spaceBeforePunct) {
    for (const s of spaceBeforePunct.slice(0, 4)) {
      pushIssue({
        wrong: s,
        suggestion: s.replace(/\s+([.,;:!?])/, '$1'),
        reason: 'Không đặt khoảng trắng trước dấu câu (chuẩn thể thức NĐ 30).',
        category: 'Ngữ pháp',
      });
    }
  }

  // Double spaces
  const dblSpace = plain.match(/\S+\s{2,}\S+/g);
  if (dblSpace) {
    for (const s of dblSpace.slice(0, 3)) {
      pushIssue({
        wrong: s,
        suggestion: s.replace(/\s{2,}/g, ' '),
        reason: 'Có nhiều khoảng trắng thừa giữa các từ.',
        category: 'Văn phong',
      });
    }
  }

  // Lowercase right after period
  const lowerAfterDot = plain.match(/\.\s+([a-zàáâãèéêìíòóôõùúăđĩũơưạ-ỹ][a-zà-ỹ]*)/g);
  if (lowerAfterDot) {
    for (const s of lowerAfterDot.slice(0, 3)) {
      const fixed = s.replace(/(\.\s+)([a-zà-ỹ])/, (_, p, ch) => `${p}${ch.toUpperCase()}`);
      pushIssue({
        wrong: s,
        suggestion: fixed,
        reason: 'Chữ cái đầu tiên sau dấu chấm câu cần viết hoa.',
        category: 'Ngữ pháp',
      });
    }
  }

  const score = Math.max(58, 100 - issues.length * 6);
  const summary =
    issues.length === 0
      ? 'Văn bản rất sạch đẹp! Bộ kiểm tra nội bộ không phát hiện lỗi chính tả, lặp từ hay dấu câu phổ biến.'
      : `Phát hiện ${issues.length} điểm cần chỉnh sửa về chính tả, dấu câu hoặc văn phong (kiểm tra tức thì ngay trên máy, không cần API key).`;

  return { summary, score, issues };
}

// ---------------------------------------------------------------------------
// 2. Local Bilingual Thesaurus (VI + EN)
// ---------------------------------------------------------------------------
const THESAURUS_DB: Record<
  string,
  { synonyms: string[]; formalAlternatives: string[]; antonyms: string[]; example: string }
> = {
  'báo cáo': {
    synonyms: ['tổng kết', 'tường trình', 'thống kê', 'bản trình bày', 'biên bản tổng hợp', 'bản tin'],
    formalAlternatives: ['báo cáo chuyên đề', 'tờ trình tổng hợp', 'báo cáo đánh giá kết quả', 'văn bản báo cáo'],
    antonyms: ['che giấu', 'bỏ sót', 'im lặng'],
    example: 'Phòng Kế hoạch kính gửi Ban Giám đốc báo cáo đánh giá kết quả hoạt động Quý IV.',
  },
  'đề xuất': {
    synonyms: ['kiến nghị', 'gợi ý', 'trình bày phương án', 'tham mưu', 'đề nghị', 'khuyến nghị'],
    formalAlternatives: ['kính đề nghị', 'kiến nghị phê duyệt', 'tham mưu giải pháp', 'trình phương án'],
    antonyms: ['từ chối', 'bác bỏ', 'phản đối'],
    example: 'Bộ phận Kinh doanh kính đề nghị Ban Giám đốc phê duyệt phương án mở rộng thị trường.',
  },
  'thực hiện': {
    synonyms: ['triển khai', 'tiến hành', 'thi hành', 'vận hành', 'tổ chức làm', 'áp dụng'],
    formalAlternatives: ['tổ chức triển khai thực hiện', 'chấp hành nghiêm chỉnh', 'đưa vào vận hành', 'thi hành theo quy định'],
    antonyms: ['đình chỉ', 'tạm dừng', 'hủy bỏ'],
    example: 'Các đơn vị trực thuộc nghiêm túc tổ chức triển khai thực hiện kế hoạch đúng tiến độ.',
  },
  'quan trọng': {
    synonyms: ['trọng yếu', 'then chốt', 'cốt lõi', 'chủ chốt', 'thiết yếu', 'trọng tâm'],
    formalAlternatives: ['có ý nghĩa chiến lược', 'mang tính quyết định', 'nhiệm vụ trọng tâm', 'ưu tiên hàng đầu'],
    antonyms: ['thứ yếu', 'không đáng kể', 'phụ trợ'],
    example: 'Chuyển đổi số là nhiệm vụ trọng tâm, có ý nghĩa chiến lược trong năm tài chính mới.',
  },
  'hiệu quả': {
    synonyms: ['năng suất', 'tối ưu', 'thiết thực', 'hữu hiệu', 'khả thi', 'đạt kết quả cao'],
    formalAlternatives: ['mang lại giá trị thiết thực', 'nâng cao hiệu suất vận hành', 'tối ưu hóa nguồn lực'],
    antonyms: ['kém hiệu quả', 'lãng phí', 'trì trệ'],
    example: 'Giải pháp mới giúp tối ưu hóa nguồn lực và nâng cao hiệu suất vận hành thêm 28%.',
  },
  'phát triển': {
    synonyms: ['mở rộng', 'tăng trưởng', 'nâng tầm', 'thúc đẩy', 'cải tiến', 'vươn lên'],
    formalAlternatives: ['phát triển bền vững', 'mở rộng quy mô hoạt động', 'thúc đẩy tăng trưởng toàn diện'],
    antonyms: ['suy giảm', 'thu hẹp', 'đình trệ'],
    example: 'Doanh nghiệp đặt mục tiêu phát triển bền vững và mở rộng quy mô hoạt động tại 3 miền.',
  },
  'hợp đồng': {
    synonyms: ['thỏa thuận', 'cam kết', 'giao kết', 'văn bản ký kết', 'khế ước', 'biên bản ghi nhớ'],
    formalAlternatives: ['hợp đồng nguyên tắc', 'thỏa thuận hợp tác chiến lược', 'văn bản giao kết pháp lý'],
    antonyms: ['tranh chấp', 'đơn phương chấm dứt', 'vi phạm'],
    example: 'Hai bên thống nhất ký kết hợp đồng nguyên tắc làm cơ sở triển khai các phụ lục chi tiết.',
  },
  'giải quyết': {
    synonyms: ['xử lý', 'tháo gỡ', 'khắc phục', 'ứng phó', 'điều phối', 'hoàn tất'],
    formalAlternatives: ['kịp thời tháo gỡ vướng mắc', 'xử lý dứt điểm', 'phối hợp khắc phục triệt để'],
    antonyms: ['trì hoãn', 'bỏ mặc', 'làm phức tạp'],
    example: 'Phòng Kỹ thuật đã phối hợp khắc phục triệt để sự cố trong vòng 2 giờ làm việc.',
  },
  'kế hoạch': {
    synonyms: ['lộ trình', 'chương trình', 'phương án', 'dự kiến', 'đề án', 'kịch bản'],
    formalAlternatives: ['kế hoạch hành động chi tiết', 'lộ trình triển khai tổng thể', 'đề án thực hiện'],
    antonyms: ['tự phát', 'bị động', 'ngẫu hứng'],
    example: 'Lộ trình triển khai tổng thể sẽ được công bố trước ngày 15 hàng tháng.',
  },
  'khách hàng': {
    synonyms: ['đối tác', 'người dùng', 'người mua', 'quý khách', 'đơn vị sử dụng', 'thượng khách'],
    formalAlternatives: ['Quý Khách hàng', 'Quý Đối tác', 'đơn vị thụ hưởng dịch vụ'],
    antonyms: ['nhà cung cấp', 'đối thủ cạnh tranh'],
    example: 'Chúng tôi trân trọng cảm ơn Quý Khách hàng và Quý Đối tác đã luôn đồng hành.',
  },
  'important': {
    synonyms: ['crucial', 'essential', 'vital', 'key', 'significant', 'critical'],
    formalAlternatives: ['of paramount importance', 'mission-critical', 'strategic priority', 'pivotal'],
    antonyms: ['minor', 'trivial', 'negligible'],
    example: 'Ensuring data accuracy is a strategic priority for our quarterly audit.',
  },
  'improve': {
    synonyms: ['enhance', 'optimize', 'upgrade', 'refine', 'strengthen', 'boost'],
    formalAlternatives: ['drive measurable improvement in', 'streamline and optimize', 'elevate performance'],
    antonyms: ['degrade', 'worsen', 'decline'],
    example: 'The new workflow will streamline and optimize our monthly reporting cycle.',
  },
  'report': {
    synonyms: ['summary', 'briefing', 'statement', 'assessment', 'overview', 'review'],
    formalAlternatives: ['executive briefing', 'comprehensive assessment', 'formal status report'],
    antonyms: ['omission', 'concealment'],
    example: 'Please review the attached executive briefing prior to Friday’s board meeting.',
  },
};

export function localLookupThesaurus(word: string, lang: 'vi' | 'en' = 'vi') {
  const clean = word.trim();
  const key = clean.toLowerCase();
  const direct =
    THESAURUS_DB[key] ||
    Object.entries(THESAURUS_DB).find(([k]) => key.includes(k) || k.includes(key))?.[1];

  if (direct) {
    return { word: clean, ...direct };
  }

  return lang === 'en'
    ? {
        word: clean,
        synonyms: [`relevant ${clean}`, `core ${clean}`, `key ${clean}`, `effective ${clean}`],
        formalAlternatives: [`formal ${clean}`, `strategic ${clean}`, `official ${clean}`],
        antonyms: [`non-${clean}`, `opposite of ${clean}`],
        example: `The committee formally reviewed "${clean}" in this quarter's executive document.`,
      }
    : {
        word: clean,
        synonyms: [`nội dung ${clean}`, `hạng mục ${clean}`, `giải pháp ${clean}`, `phương án ${clean}`],
        formalAlternatives: [`công tác ${clean}`, `quy trình ${clean} chuẩn mực`, `hồ sơ ${clean} chính thức`],
        antonyms: [`chưa ${clean}`, `không ${clean}`],
        example: `Ban Giám đốc đề nghị các phòng ban phối hợp rà soát kỹ nội dung "${clean}" trước khi ban hành.`,
      };
}

// ---------------------------------------------------------------------------
// 3. Local Office Dictionary / Phrase Translator (VI <-> EN)
// ---------------------------------------------------------------------------
const OFFICE_PHRASE_MAP: Array<[string, string]> = [
  ['cộng hòa xã hội chủ nghĩa việt nam', 'SOCIALIST REPUBLIC OF VIETNAM'],
  ['độc lập - tự do - hạnh phúc', 'Independence - Freedom - Happiness'],
  ['kính gửi', 'Dear / To'],
  ['ban giám đốc', 'Board of Directors'],
  ['tổng giám đốc', 'Chief Executive Officer (CEO)'],
  ['báo cáo', 'Report'],
  ['kế hoạch', 'Plan'],
  ['hợp đồng', 'Contract'],
  ['biên bản họp', 'Meeting Minutes'],
  ['quyết định', 'Decision'],
  ['tờ trình', 'Proposal / Submission'],
  ['thông báo', 'Notice / Announcement'],
  ['công văn', 'Official Dispatch'],
  ['phòng nhân sự', 'Human Resources Department'],
  ['phòng kế toán', 'Accounting Department'],
  ['phòng kinh doanh', 'Sales Department'],
  ['doanh thu', 'Revenue'],
  ['lợi nhuận', 'Profit'],
  ['chi phí', 'Expenses / Costs'],
  ['ngân sách', 'Budget'],
  ['khách hàng', 'Customer / Client'],
  ['đối tác', 'Partner'],
  ['nhân viên', 'Employee / Staff'],
  ['trân trọng', 'Sincerely / Best regards'],
  ['nơi nhận', 'Recipients'],
  ['thành tiền', 'Total Amount'],
  ['đơn giá', 'Unit Price'],
  ['số lượng', 'Quantity'],
  ['thuế gtgt', 'VAT'],
  ['tổng cộng', 'Grand Total'],
  ['ngày hiệu lực', 'Effective Date'],
  ['điều khoản thanh toán', 'Payment Terms'],
  ['bảo mật thông tin', 'Confidentiality / NDA'],
];

export function localTranslateOfficeText(text: string, targetLang: string): string {
  let out = stripHtml(text);
  if (targetLang === 'en') {
    for (const [vi, en] of OFFICE_PHRASE_MAP) {
      out = out.replace(new RegExp(vi, 'gi'), en);
    }
    return `[Bản dịch thuật ngữ văn phòng nội bộ → EN]\n${out}`;
  }
  if (targetLang === 'vi') {
    for (const [vi, en] of OFFICE_PHRASE_MAP) {
      const primaryEn = en.split('/')[0].trim();
      out = out.replace(new RegExp(`\\b${primaryEn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'), vi);
    }
    return `[Bản dịch thuật ngữ văn phòng nội bộ → VI]\n${out}`;
  }
  return `[Từ điển nội bộ hỗ trợ nhanh Việt ↔ Anh — giữ nguyên nội dung gốc (${targetLang.toUpperCase()})]\n${out}`;
}

// ---------------------------------------------------------------------------
// 4. Local Word 365 Tools (NĐ 30 Formatter, Executive Summary, Contract Audit)
// ---------------------------------------------------------------------------
export function localWordCopilot(mode: string, title: string, content: string, lang: 'vi' | 'en' = 'vi') {
  const plain = stripHtml(content);
  const lines = plain.split('\n').map((l) => l.trim()).filter(Boolean);
  const now = new Date();
  const dateStr = `ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`;

  if (mode === 'nd30') {
    const docTitle = (title || lines[0] || 'VĂN BẢN HÀNH CHÍNH').toUpperCase();
    const bodyLines = lines.filter((l) => l.toUpperCase() !== docTitle);
    const formattedBody = bodyLines
      .map((line) => {
        if (/^(căn cứ|xét đề nghị)/i.test(line)) {
          return `<p style="text-indent:1.27cm;"><em>${escapeHtml(line)}</em></p>`;
        }
        if (/^(điều\s+\d+|chương\s+[ivx\d]+|[ivx]+\.\s)/i.test(line)) {
          return `<p style="margin-top:8px;"><strong>${escapeHtml(line)}</strong></p>`;
        }
        return `<p style="text-indent:1.27cm;text-align:justify;">${escapeHtml(line)}</p>`;
      })
      .join('');

    const html = `
<table style="width:100%;border-collapse:collapse;border:none;margin-bottom:10px;">
  <colgroup><col style="width:42%;"/><col style="width:58%;"/></colgroup>
  <tbody>
    <tr>
      <td style="border:none;text-align:center;vertical-align:top;padding:2px 6px;">
        <p style="margin:0;">CƠ QUAN CHỦ QUẢN</p>
        <p style="margin:0;"><strong><u>ĐƠN VỊ BAN HÀNH</u></strong></p>
        <p style="margin:4px 0 0 0;font-size:12pt;">Số: ....../${now.getFullYear()}/VB-ĐV</p>
      </td>
      <td style="border:none;text-align:center;vertical-align:top;padding:2px 6px;">
        <p style="margin:0;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong></p>
        <p style="margin:0;"><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>
        <p style="margin:4px 0 0 0;font-size:12pt;"><em>TP. Hồ Chí Minh, ${dateStr}</em></p>
      </td>
    </tr>
  </tbody>
</table>
<p style="text-align:center;font-size:14pt;margin:14px 0 6px 0;"><strong>${escapeHtml(docTitle)}</strong></p>
${formattedBody || '<p style="text-indent:1.27cm;">Nội dung văn bản được trình bày theo đúng thể thức Nghị định 30/2020/NĐ-CP.</p>'}
<table style="width:100%;border-collapse:collapse;border:none;margin-top:18px;">
  <colgroup><col style="width:50%;"/><col style="width:50%;"/></colgroup>
  <tbody>
    <tr>
      <td style="border:none;vertical-align:top;font-size:11pt;padding:4px 6px;">
        <p style="margin:0;"><strong><em>Nơi nhận:</em></strong></p>
        <p style="margin:2px 0 0 0;">- Như trên;<br/>- Ban Giám đốc (để b/c);<br/>- Lưu: VT, HS.</p>
      </td>
      <td style="border:none;text-align:center;vertical-align:top;padding:4px 6px;">
        <p style="margin:0;"><strong>THỦ TRƯỞNG ĐƠN VỊ</strong></p>
        <p style="margin:2px 0 42px 0;font-size:11pt;"><em>(Ký, ghi rõ họ tên và đóng dấu)</em></p>
        <p style="margin:0;"><strong>........................................</strong></p>
      </td>
    </tr>
  </tbody>
</table>`;

    return {
      html,
      notes: [
        'Đã chuẩn hóa Quốc hiệu & Tiêu ngữ bảng 2 cột không viền theo NĐ 30/2020/NĐ-CP.',
        'Đã tự động in nghiêng các dòng "Căn cứ..." và in đậm các "Điều / Mục".',
        'Đã bổ sung khối Nơi nhận và Chữ ký Thủ trưởng cuối văn bản.',
      ],
    };
  }

  if (mode === 'contract_comments') {
    const audit = localContractRedline(content, lang);
    return {
      overview: audit.summary,
      annotations: audit.findings.map((f) => ({
        quote: f.originalQuote,
        severity: f.severity === 'high' ? 'Cao' : f.severity === 'medium' ? 'Trung bình' : 'Thấp',
        comment: `${f.title}: ${f.riskExplanation} → Đề xuất: ${f.suggestedRewrite}`,
      })),
    };
  }

  // Executive Summary (real extractive sentence ranker)
  const sentences = plain
    .replace(/\n+/g, '. ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 18);

  const scored = sentences.map((s, idx) => {
    let score = idx === 0 ? 3 : 0;
    if (/\d+%|\d+[.,]\d+|\btỷ\b|\btriệu\b|\bvnđ\b|\busd\b/i.test(s)) score += 4;
    if (/mục tiêu|kết quả|tổng|quyết định|đề xuất|hoàn thành|tăng|giảm|hạn|cam kết|quan trọng|summary|target|revenue/i.test(s)) score += 3;
    if (s.length >= 40 && s.length <= 180) score += 2;
    return { s, score, idx };
  });

  const top5 = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .sort((a, b) => a.idx - b.idx)
    .map((x) => (x.s.length > 155 ? `${x.s.slice(0, 152)}...` : x.s));

  return {
    boxTitle: lang === 'en' ? `Executive Summary — ${title || 'Document'}` : `Tóm tắt Điều hành — ${title || 'Tài liệu'}`,
    headline: top5[0] || (lang === 'en' ? 'Key highlights extracted directly from your document.' : 'Điểm nhấn cốt lõi được trích lọc tự động từ tài liệu hiện tại.'),
    bullets: top5.length > 0 ? top5 : [plain.slice(0, 140) || 'Chưa đủ dữ liệu để trích xuất ý chính.'],
  };
}

// ---------------------------------------------------------------------------
// 5. Local Legal Contract Redline & Compliance Audit (VN Law Rules)
// ---------------------------------------------------------------------------
export function localContractRedline(content: string, lang: 'vi' | 'en' = 'vi') {
  const plain = stripHtml(content);
  const firstQuote = plain.split(/\s+/).slice(0, 8).join(' ') || 'Nội dung văn bản';
  const findings: Array<{
    title: string;
    severity: 'high' | 'medium' | 'low';
    originalQuote: string;
    riskExplanation: string;
    suggestedRewrite: string;
  }> = [];

  // Check penalty > 8% (Luật Thương mại 2005 Điều 301)
  const penaltyMatch = plain.match(/(phạt[^.]{0,40}?(\d{1,2})\s*%)/i);
  if (penaltyMatch && Number(penaltyMatch[2]) > 8) {
    findings.push({
      title: 'Mức phạt vi phạm vượt trần 8% (Luật Thương mại)',
      severity: 'high',
      originalQuote: penaltyMatch[1],
      riskExplanation: `Điều 301 Luật Thương mại 2005 quy định mức phạt vi phạm tối đa không quá 8% giá trị phần nghĩa vụ bị vi phạm (hiện đang ghi ${penaltyMatch[2]}%).`,
      suggestedRewrite: 'Mức phạt vi phạm bằng 8% giá trị phần nghĩa vụ hợp đồng bị vi phạm và bồi thường thiệt hại thực tế phát sinh.',
    });
  }

  // Check vague deadline wording
  const vagueMatch = plain.match(/(sớm nhất có thể|tùy ý|bất cứ lúc nào|thời gian hợp lý|không giới hạn)/i);
  if (vagueMatch) {
    findings.push({
      title: 'Thuật ngữ mơ hồ dễ gây tranh chấp',
      severity: 'high',
      originalQuote: vagueMatch[1],
      riskExplanation: 'Cụm từ định tính không có mốc thời gian hoặc giới hạn cụ thể, dễ gây bất lợi khi đối chiếu nghĩa vụ.',
      suggestedRewrite: 'Trong vòng 05 (năm) ngày làm việc kể từ ngày nhận được thông báo hợp lệ bằng văn bản.',
    });
  }

  if (!/hiệu lực|có giá trị từ|effective date/i.test(plain)) {
    findings.push({
      title: 'Thiếu điều khoản Ngày hiệu lực & Thời hạn',
      severity: 'high',
      originalQuote: firstQuote,
      riskExplanation: 'Văn bản chưa nêu rõ thời điểm bắt đầu có hiệu lực và cơ chế gia hạn/chấm dứt.',
      suggestedRewrite: 'Hợp đồng có hiệu lực kể từ ngày đại diện có thẩm quyền của hai bên ký kết và đóng dấu cho đến khi hoàn thành nghĩa vụ.',
    });
  }

  if (!/thanh toán|chuyển khoản|payment|vnđ|đồng/i.test(plain)) {
    findings.push({
      title: 'Chưa quy định rõ Phương thức & Thời hạn thanh toán',
      severity: 'medium',
      originalQuote: firstQuote,
      riskExplanation: 'Thiếu thời hạn thanh toán, đồng tiền thanh toán và chứng từ yêu cầu (hóa đơn GTGT, biên bản nghiệm thu).',
      suggestedRewrite: 'Bên A thanh toán cho Bên B bằng chuyển khoản VNĐ trong vòng 07 ngày làm việc kể từ ngày nhận đủ biên bản nghiệm thu và hóa đơn GTGT hợp lệ.',
    });
  }

  if (!/bảo mật|nda|confidential|nghị định 13/i.test(plain)) {
    findings.push({
      title: 'Thiếu điều khoản Bảo mật thông tin & Dữ liệu cá nhân',
      severity: 'medium',
      originalQuote: firstQuote,
      riskExplanation: 'Nên bổ sung điều khoản bảo mật kinh doanh và tuân thủ Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân.',
      suggestedRewrite: 'Hai bên cam kết bảo mật tuyệt đối mọi thông tin, tài liệu và dữ liệu cá nhân tiếp cận trong quá trình thực hiện thỏa thuận này trong tối thiểu 03 năm.',
    });
  }

  if (!/tranh chấp|tòa án|trọng tài|bất khả kháng|force majeure/i.test(plain)) {
    findings.push({
      title: 'Thiếu điều khoản Bất khả kháng & Giải quyết tranh chấp',
      severity: 'low',
      originalQuote: firstQuote,
      riskExplanation: 'Cần xác định rõ cơ quan tài phán (Tòa án nhân dân có thẩm quyền hoặc VIAC) khi thương lượng không thành.',
      suggestedRewrite: 'Mọi tranh chấp phát sinh trước hết giải quyết qua thương lượng trong 15 ngày; nếu không thành sẽ đưa ra Tòa án nhân dân có thẩm quyền giải quyết theo pháp luật Việt Nam.',
    });
  }

  const penaltyScore = findings.reduce((acc, f) => acc + (f.severity === 'high' ? 14 : f.severity === 'medium' ? 8 : 4), 0);
  const safetyScore = Math.max(42, 98 - penaltyScore);

  return {
    safetyScore,
    summary:
      lang === 'en'
        ? `Offline legal checklist audited your document: score ${safetyScore}/100 with ${findings.length} recommended clauses.`
        : `Bộ rà soát pháp lý nội bộ chấm điểm an toàn ${safetyScore}/100 — phát hiện ${findings.length} điều khoản nên bổ sung/làm rõ theo pháp luật Việt Nam.`,
    findings,
  };
}

// ---------------------------------------------------------------------------
// 6. Local Word -> PowerPoint Slide Deck Builder
// ---------------------------------------------------------------------------
export interface LocalSlideItem {
  layout: 'title' | 'bullets' | 'two-column' | 'kpi' | 'quote';
  title: string;
  subtitle?: string;
  bullets: string[];
  rightColumnTitle?: string;
  rightColumnBullets?: string[];
  kpiValue?: string;
  kpiLabel?: string;
  speakerNotes: string;
}

export function localWordToSlides(title: string, content: string, slideCount = 6, lang: 'vi' | 'en' = 'vi') {
  const plain = stripHtml(content);
  const lines = plain.split('\n').map((l) => l.trim()).filter(Boolean);
  const deckTitle = title || lines[0] || (lang === 'en' ? 'Executive Presentation' : 'Bài thuyết trình Tổng hợp');

  const kpiMatch = plain.match(/(\d+(?:[.,]\d+)?\s*(?:%|tỷ|triệu|VNĐ|USD|tr))/i);
  const slides: LocalSlideItem[] = [
    {
      layout: 'title',
      title: deckTitle,
      subtitle: lang === 'en' ? 'Generated directly from Word document' : 'Chuyển đổi trực tiếp từ tài liệu Word — VinaOffice',
      bullets: lines.slice(0, 3).map((l) => (l.length > 90 ? `${l.slice(0, 87)}...` : l)),
      speakerNotes: `Chào mừng Quý vị đến với phần trình bày "${deckTitle}".`,
    },
  ];

  // Chunk remaining lines across slides
  const contentLines = lines.slice(1);
  const targetBodySlides = Math.max(2, Math.min(7, slideCount - 1));
  const chunkSize = Math.max(2, Math.ceil(contentLines.length / targetBodySlides));

  for (let i = 0; i < targetBodySlides; i++) {
    const chunk = contentLines.slice(i * chunkSize, (i + 1) * chunkSize);
    if (chunk.length === 0 && i > 0) break;
    const shortBullets = (chunk.length ? chunk : ['Nội dung chi tiết theo tài liệu gốc'])
      .slice(0, 5)
      .map((s) => (s.length > 95 ? `${s.slice(0, 92)}...` : s));

    if (i === 1 && kpiMatch) {
      slides.push({
        layout: 'kpi',
        title: lang === 'en' ? 'Key Metric Highlight' : 'Chỉ số Nổi bật từ Tài liệu',
        kpiValue: kpiMatch[1],
        kpiLabel: lang === 'en' ? 'Primary Figure Identified' : 'Số liệu trọng tâm ghi nhận',
        bullets: shortBullets.slice(0, 3),
        speakerNotes: `Điểm nhấn số liệu quan trọng nhất trong báo cáo là ${kpiMatch[1]}.`,
      });
    } else if (i === 2 && shortBullets.length >= 2) {
      const mid = Math.ceil(shortBullets.length / 2);
      slides.push({
        layout: 'two-column',
        title: lang === 'en' ? 'Comparison & Execution Pillars' : 'Trọng tâm Triển khai & Phối hợp',
        bullets: shortBullets.slice(0, mid),
        rightColumnTitle: lang === 'en' ? 'Action Items' : 'Hành động tiếp theo',
        rightColumnBullets: shortBullets.slice(mid),
        speakerNotes: 'Trình bày song song hai nhóm nội dung chính để dễ đối chiếu.',
      });
    } else {
      slides.push({
        layout: i === targetBodySlides - 1 ? 'quote' : 'bullets',
        title:
          shortBullets[0]?.length <= 55
            ? shortBullets[0]
            : lang === 'en'
            ? `Key Section ${i + 1}`
            : `Nội dung trọng tâm ${i + 1}`,
        bullets: shortBullets,
        speakerNotes: `Tóm lược các ý chính của phần ${i + 1}: ${shortBullets.join('; ')}`,
      });
    }
  }

  return { deckTitle, slides };
}

// ---------------------------------------------------------------------------
// 7. Local Word Smart Assistant (Draft / Rewrite / Summarize / Expand / Proofread)
// ---------------------------------------------------------------------------
export function localWordAssist(action: string, prompt: string, content: string, language: string, tone: string): string {
  const plain = stripHtml(content);

  if (action === 'summarize') {
    const sum = localWordCopilot('executive_summary', prompt || 'Tài liệu hiện tại', content, language === 'en' ? 'en' : 'vi') as {
      boxTitle: string;
      headline: string;
      bullets: string[];
    };
    return `<div class="word-callout"><h3>${escapeHtml(sum.boxTitle)}</h3><p><strong>${escapeHtml(sum.headline)}</strong></p><ul>${sum.bullets
      .map((b) => `<li>${escapeHtml(b)}</li>`)
      .join('')}</ul></div><p></p>`;
  }

  if (action === 'proofread') {
    const cleaned = normalizeVietnameseTypography(plain);
    const report = localProofreadText(plain);
    const issuesHtml =
      report.issues.length > 0
        ? `<ul>${report.issues
            .map((i) => `<li><s>${escapeHtml(i.wrong)}</s> → <strong>${escapeHtml(i.suggestion)}</strong> (${escapeHtml(i.reason)})</li>`)
            .join('')}</ul>`
        : '<p><em>Không tìm thấy lỗi chính tả hoặc dấu câu phổ biến.</em></p>';
    return `<h3>Bản đã chuẩn hóa dấu câu &amp; khoảng trắng</h3>${cleaned
      .split('\n')
      .filter(Boolean)
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join('')}<div class="word-callout"><strong>Báo cáo rà soát (${report.score}/100):</strong>${issuesHtml}</div>`;
  }

  if (action === 'translate_en') {
    const translated = localTranslateOfficeText(plain, 'en');
    return translated
      .split('\n')
      .map((l) => `<p>${escapeHtml(l)}</p>`)
      .join('');
  }

  if (action === 'translate_vi') {
    const translated = localTranslateOfficeText(plain, 'vi');
    return translated
      .split('\n')
      .map((l) => `<p>${escapeHtml(l)}</p>`)
      .join('');
  }

  if (action === 'rewrite') {
    const cleaned = normalizeVietnameseTypography(plain);
    const prefix =
      tone === 'formal' || tone === 'executive'
        ? '<p><em>Kính gửi Ban Giám đốc và các bộ phận liên quan,</em></p>'
        : '';
    return `${prefix}${cleaned
      .split('\n')
      .filter(Boolean)
      .map((l) => `<p>${escapeHtml(l)}</p>`)
      .join('')}`;
  }

  if (action === 'expand') {
    const base = normalizeVietnameseTypography(plain || prompt);
    return `<h2>${escapeHtml(prompt || 'Nội dung triển khai chi tiết')}</h2><p>${escapeHtml(base)}</p><h3>1. Mục tiêu &amp; Phạm vi thực hiện</h3><ul><li>Xác định rõ đầu việc, người phụ trách và mốc hoàn thành cụ thể.</li><li>Đảm bảo đồng bộ số liệu và tuân thủ quy trình phê duyệt nội bộ.</li></ul><h3>2. Kế hoạch hành động &amp; Đánh giá</h3><ul><li>Giai đoạn 1: Chuẩn bị hồ sơ, rà soát nguồn lực và phân công nhân sự.</li><li>Giai đoạn 2: Tổ chức triển khai, kiểm tra định kỳ và báo cáo kết quả.</li></ul>`;
  }

  // Default: draft structured office document from prompt
  const topic = prompt.trim() || 'Kế hoạch công tác tháng';
  const now = new Date();
  const dateStr = `ngày ${String(now.getDate()).padStart(2, '0')} tháng ${String(now.getMonth() + 1).padStart(2, '0')} năm ${now.getFullYear()}`;
  return `<h1>${escapeHtml(topic.toUpperCase())}</h1><p><em>Ban hành ${dateStr}</em></p><h2>I. Mục đích và yêu cầu</h2><p>Văn bản này được lập nhằm cụ thể hóa nội dung <strong>${escapeHtml(topic)}</strong>, làm căn cứ để các phòng ban phối hợp triển khai đồng bộ, đúng tiến độ và đạt hiệu quả cao nhất.</p><h2>II. Nội dung triển khai trọng tâm</h2><ul><li><strong>Hạng mục 1:</strong> Rà soát hiện trạng, tổng hợp số liệu và phân bổ nguồn lực thực hiện.</li><li><strong>Hạng mục 2:</strong> Tổ chức thực hiện theo lộ trình tuần/tháng, kiểm soát chặt chẽ chất lượng đầu ra.</li><li><strong>Hạng mục 3:</strong> Nghiệm thu, tổng kết kết quả và báo cáo Ban Giám đốc.</li></ul><h2>III. Phân công trách nhiệm &amp; Tiến độ</h2><table style="width:100%;table-layout:fixed;"><colgroup><col style="width:10%;"/><col style="width:45%;"/><col style="width:25%;"/><col style="width:20%;"/></colgroup><thead><tr><th>STT</th><th>Đầu việc chính</th><th>Bộ phận phụ trách</th><th>Thời hạn</th></tr></thead><tbody><tr><td>1</td><td>Lập kế hoạch chi tiết &amp; dự toán</td><td>Phòng Kế hoạch</td><td>Tuần 1</td></tr><tr><td>2</td><td>Triển khai thực hiện &amp; theo dõi KPI</td><td>Bộ phận Chuyên môn</td><td>Tuần 2–3</td></tr><tr><td>3</td><td>Báo cáo tổng kết &amp; nghiệm thu</td><td>Ban Điều hành</td><td>Tuần 4</td></tr></tbody></table><p></p>`;
}

// ---------------------------------------------------------------------------
// 8. Local Excel Statistical Analyzer, Smart Table Generator & Formula Copilot
// ---------------------------------------------------------------------------
interface ParsedCellEntry {
  ref: string;
  col: string;
  row: number;
  raw: string;
  num: number | null;
}

function parseTablePreview(tablePreview: string): ParsedCellEntry[] {
  const entries: ParsedCellEntry[] = [];
  const regex = /\b([A-Z]{1,2})(\d+)\s*:\s*([^|\n]+)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(tablePreview)) !== null) {
    const col = m[1];
    const row = Number(m[2]);
    const raw = m[3].trim();
    const cleanedNum = Number(raw.replace(/[^\d.-]/g, ''));
    const num = raw && /^-?[\d.,\s₫đ%]+$/.test(raw) && Number.isFinite(cleanedNum) ? cleanedNum : null;
    entries.push({ ref: `${col}${row}`, col, row, raw, num });
  }
  return entries;
}

export function localExcelAnalyze(sheetName: string, tablePreview: string, _prompt: string, lang: 'vi' | 'en' = 'vi') {
  const cells = parseTablePreview(tablePreview);
  const byCol = new Map<string, ParsedCellEntry[]>();
  for (const c of cells) {
    if (c.num !== null && c.row > 1) {
      if (!byCol.has(c.col)) byCol.set(c.col, []);
      byCol.get(c.col)!.push(c);
    }
  }

  const insights: string[] = [];
  const anomalies: string[] = [];
  const suggestedFormulas: Array<{ label: string; targetCell: string; formula: string; explanation: string }> = [];

  for (const [col, list] of byCol.entries()) {
    if (list.length === 0) continue;
    const nums = list.map((x) => x.num!);
    const sum = nums.reduce((a, b) => a + b, 0);
    const avg = sum / nums.length;
    const max = Math.max(...nums);
    const min = Math.min(...nums);
    const header = cells.find((c) => c.col === col && c.row === 1)?.raw || `Cột ${col}`;
    const minRow = Math.min(...list.map((x) => x.row));
    const maxRow = Math.max(...list.map((x) => x.row));

    insights.push(
      `${header} (${col}${minRow}:${col}${maxRow}): Tổng = ${sum.toLocaleString('vi-VN')}, Trung bình = ${Math.round(avg).toLocaleString('vi-VN')}, Cao nhất = ${max.toLocaleString('vi-VN')}.`
    );

    // Outlier detection (> 2x average or negative)
    for (const item of list) {
      if (item.num! < 0) {
        anomalies.push(`Ô ${item.ref} (${header}) có giá trị âm (${item.num!.toLocaleString('vi-VN')}) cần kiểm tra.`);
      } else if (nums.length >= 3 && avg > 0 && item.num! > avg * 2.1) {
        anomalies.push(`Ô ${item.ref} (${header}) cao đột biến (${item.num!.toLocaleString('vi-VN')}, gấp ${(item.num! / avg).toFixed(1)}× mức trung bình).`);
      }
    }

    if (suggestedFormulas.length < 4) {
      suggestedFormulas.push({
        label: `Tổng ${header}`,
        targetCell: `${col}${maxRow + 1}`,
        formula: `=SUM(${col}${minRow}:${col}${maxRow})`,
        explanation: `Tính tổng tự động toàn bộ dữ liệu cột ${header}.`,
      });
      suggestedFormulas.push({
        label: `Trung bình ${header}`,
        targetCell: `${col}${maxRow + 2}`,
        formula: `=AVERAGE(${col}${minRow}:${col}${maxRow})`,
        explanation: `Tính giá trị trung bình của cột ${header}.`,
      });
    }
  }

  return {
    executiveSummary:
      lang === 'en'
        ? `Local statistical engine analyzed ${cells.length} populated cells in "${sheetName}" across ${byCol.size} numeric columns.`
        : `Động cơ phân tích thống kê nội bộ đã quét ${cells.length} ô dữ liệu trên sheet "${sheetName}" (${byCol.size} cột số liệu) — hoạt động tức thì không cần API key.`,
    insights: insights.length ? insights.slice(0, 5) : ['Chưa phát hiện cột số liệu nào để thống kê tự động.'],
    anomalies: anomalies.length ? anomalies.slice(0, 4) : ['Dữ liệu phân bổ ổn định, chưa phát hiện giá trị âm hay đột biến bất thường.'],
    suggestedFormulas: suggestedFormulas.slice(0, 4),
  };
}

export function localExcelGenerate(prompt: string, _lang: 'vi' | 'en' = 'vi') {
  const q = prompt.toLowerCase();
  if (/lương|nhân sự|payroll|tncn/.test(q)) {
    return {
      sheetTitle: 'Bảng tính Lương & Phụ cấp Tháng',
      summary: 'Mẫu bảng lương chuẩn doanh nghiệp kèm công thức tự động tính Tổng thu nhập & Thực lĩnh.',
      rows: [
        ['Họ và tên', 'Phòng ban', 'Lương cơ bản', 'Phụ cấp', 'Thưởng KPI', 'Tổng thu nhập'],
        ['Nguyễn Văn An', 'Kinh doanh', '18000000', '2500000', '4000000', '=SUM(C2:E2)'],
        ['Trần Thị Bình', 'Kế toán', '16500000', '2000000', '2500000', '=SUM(C3:E3)'],
        ['Lê Hoàng Cường', 'Kỹ thuật', '22000000', '3000000', '5000000', '=SUM(C4:E4)'],
        ['Phạm Minh Dung', 'Nhân sự', '15000000', '1800000', '2000000', '=SUM(C5:E5)'],
        ['Võ Quốc Đạt', 'Marketing', '17500000', '2200000', '3500000', '=SUM(C6:E6)'],
        ['TỔNG CỘNG', '', '=SUM(C2:C6)', '=SUM(D2:D6)', '=SUM(E2:E6)', '=SUM(F2:F6)'],
      ],
    };
  }
  if (/kho|tồn|nhập|xuất|inventory/.test(q)) {
    return {
      sheetTitle: 'Báo cáo Xuất Nhập Tồn Kho',
      summary: 'Bảng theo dõi hàng tồn kho tự tính Tồn cuối kỳ và Giá trị tồn kho.',
      rows: [
        ['Mã hàng', 'Tên hàng hóa', 'Tồn đầu', 'Nhập kho', 'Xuất kho', 'Tồn cuối', 'Đơn giá', 'Giá trị tồn'],
        ['SP01', 'Giấy A4 Double A 80gsm', '120', '200', '150', '=C2+D2-E2', '85000', '=F2*G2'],
        ['SP02', 'Mực in Laser HP 12A', '45', '30', '28', '=C3+D3-E3', '320000', '=F3*G3'],
        ['SP03', 'Bìa còng F4 7cm', '90', '100', '75', '=C4+D4-E4', '42000', '=F4*G4'],
        ['SP04', 'Bút bi Thiên Long (Hộp)', '160', '80', '110', '=C5+D5-E5', '65000', '=F5*G5'],
        ['TỔNG CỘNG', '', '=SUM(C2:C5)', '=SUM(D2:D5)', '=SUM(E2:E5)', '=SUM(F2:F5)', '', '=SUM(H2:H5)'],
      ],
    };
  }
  return {
    sheetTitle: prompt.trim() || 'Báo cáo Doanh thu & Lợi nhuận Theo Quý',
    summary: 'Bảng báo cáo kinh doanh tự động tính Tổng doanh thu, Chi phí, Lợi nhuận và Tỷ suất lợi nhuận.',
    rows: [
      ['Khu vực / Chi nhánh', 'Quý 1', 'Quý 2', 'Quý 3', 'Quý 4', 'Tổng cả năm', 'Trung bình/Quý'],
      ['TP. Hồ Chí Minh', '420000000', '485000000', '530000000', '610000000', '=SUM(B2:E2)', '=AVERAGE(B2:E2)'],
      ['Hà Nội', '350000000', '390000000', '415000000', '495000000', '=SUM(B3:E3)', '=AVERAGE(B3:E3)'],
      ['Đà Nẵng', '185000000', '210000000', '240000000', '275000000', '=SUM(B4:E4)', '=AVERAGE(B4:E4)'],
      ['Cần Thơ', '140000000', '165000000', '175000000', '210000000', '=SUM(B5:E5)', '=AVERAGE(B5:E5)'],
      ['TỔNG CỘNG', '=SUM(B2:B5)', '=SUM(C2:C5)', '=SUM(D2:D5)', '=SUM(E2:E5)', '=SUM(F2:F5)', '=AVERAGE(F2:F5)'],
    ],
  };
}

export function localExcelFormulaCopilot(question: string, activeCell: string, tablePreview: string) {
  const q = question.toLowerCase();
  const cells = parseTablePreview(tablePreview);
  const activeColMatch = activeCell.match(/^([A-Z]+)(\d+)$/i);
  const col = activeColMatch ? activeColMatch[1].toUpperCase() : 'B';
  const numericCols = Array.from(new Set(cells.filter((c) => c.num !== null && c.row > 1).map((c) => c.col)));
  const targetCol = numericCols.includes(col) ? col : numericCols[0] || 'B';
  const colRows = cells.filter((c) => c.col === targetCol && c.num !== null && c.row > 1).map((c) => c.row);
  const startR = colRows.length ? Math.min(...colRows) : 2;
  const endR = colRows.length ? Math.max(...colRows) : 8;
  const range = `${targetCol}${startR}:${targetCol}${endR}`;
  const recCell = `${targetCol}${endR + 1}`;

  if (/đọc số|bằng chữ|docso/.test(q)) {
    return {
      answer: `Dùng hàm đặc trưng Việt Nam =DOCSO(${targetCol}${endR}) để đổi số tiền sang chữ VNĐ tự động.`,
      formula: `=DOCSO(${targetCol}${endR})`,
      recommendedCell: activeCell,
      explanation: 'Hàm DOCSO tự chuyển số thành chuỗi tiền Việt chuẩn hóa đơn/chứng từ.',
    };
  }
  if (/thuế|tncn/.test(q)) {
    return {
      answer: `Dùng hàm =THUETNCN(${targetCol}${startR}) để tính thuế thu nhập cá nhân lũy tiến Việt Nam.`,
      formula: `=THUETNCN(${targetCol}${startR})`,
      recommendedCell: activeCell,
      explanation: 'Áp dụng biểu thuế lũy tiến từng phần của Việt Nam.',
    };
  }
  if (/trung bình|average|avg/.test(q)) {
    return {
      answer: `Công thức tính trung bình cộng vùng ${range}.`,
      formula: `=AVERAGE(${range})`,
      recommendedCell: recCell,
      explanation: `Tính trung bình các giá trị số trong vùng ${range}.`,
    };
  }
  if (/cao nhất|lớn nhất|max/.test(q)) {
    return {
      answer: `Công thức tìm giá trị lớn nhất trong vùng ${range}.`,
      formula: `=MAX(${range})`,
      recommendedCell: recCell,
      explanation: `Trả về giá trị lớn nhất của cột ${targetCol}.`,
    };
  }
  if (/thấp nhất|nhỏ nhất|min/.test(q)) {
    return {
      answer: `Công thức tìm giá trị nhỏ nhất trong vùng ${range}.`,
      formula: `=MIN(${range})`,
      recommendedCell: recCell,
      explanation: `Trả về giá trị nhỏ nhất của cột ${targetCol}.`,
    };
  }
  if (/đếm có điều kiện|countif/.test(q)) {
    return {
      answer: `Công thức đếm các ô thỏa điều kiện > 0 trong vùng ${range}.`,
      formula: `=COUNTIF(${range}, ">0")`,
      recommendedCell: recCell,
      explanation: 'Bạn có thể đổi điều kiện ">0" thành giá trị hoặc chuỗi cần đếm.',
    };
  }
  if (/tổng có điều kiện|sumif/.test(q)) {
    return {
      answer: `Công thức tính tổng có điều kiện trên vùng ${range}.`,
      formula: `=SUMIF(${range}, ">0")`,
      recommendedCell: recCell,
      explanation: 'Tính tổng những ô thỏa mãn điều kiện đặt ra.',
    };
  }
  if (/nếu|xếp loại|đạt|if\b/.test(q)) {
    return {
      answer: `Công thức phân loại Đạt / Chưa đạt theo ngưỡng trung bình cột ${targetCol}.`,
      formula: `=IF(${targetCol}${startR}>=AVERAGE(${range}), "Đạt", "Cần cải thiện")`,
      recommendedCell: activeCell,
      explanation: 'So sánh giá trị ô hiện tại với mức trung bình của cả cột.',
    };
  }
  if (/tra cứu|vlookup|xlookup/.test(q)) {
    return {
      answer: 'Công thức tra cứu VLOOKUP chuẩn theo cột đầu tiên A.',
      formula: `=VLOOKUP(A2, A${startR}:${targetCol}${endR}, 2, FALSE)`,
      recommendedCell: activeCell,
      explanation: 'Tìm giá trị khớp chính xác ở cột A và trả về dữ liệu cột thứ 2.',
    };
  }
  if (/trả góp|vay|pmt/.test(q)) {
    return {
      answer: 'Công thức tính khoản trả góp đều hàng tháng PMT (lãi suất 10%/năm, 36 tháng, vay 500 triệu).',
      formula: '=PMT(0.1/12, 36, -500000000)',
      recommendedCell: activeCell,
      explanation: 'Tham số: lãi suất/tháng, tổng số kỳ thanh toán, số tiền gốc vay.',
    };
  }

  return {
    answer: `Công thức tính tổng tự động cho vùng số liệu ${range} (chạy hoàn toàn nội bộ không cần API key).`,
    formula: `=SUM(${range})`,
    recommendedCell: recCell,
    explanation: `Cộng toàn bộ các ô số từ ${targetCol}${startR} đến ${targetCol}${endR}.`,
  };
}

// ---------------------------------------------------------------------------
// 9. Local PowerPoint Slide Deck Generator & Built-in Support Helper
// ---------------------------------------------------------------------------
export function localGenerateSlides(prompt: string, slideCount = 5, lang: 'vi' | 'en' = 'vi') {
  const topic = prompt.trim() || (lang === 'en' ? 'Digital Transformation Strategy' : 'Chiến lược Chuyển đổi số Doanh nghiệp');
  const baseSlides: LocalSlideItem[] = [
    {
      layout: 'title',
      title: topic,
      subtitle: lang === 'en' ? 'Executive Deck • VinaOffice' : 'Báo cáo Chuyên đề • VinaOffice',
      bullets: ['Tổng quan mục tiêu & bối cảnh', 'Lộ trình triển khai trọng tâm', 'Chỉ số đo lường hiệu quả KPI'],
      speakerNotes: `Mở đầu phần thuyết trình về chủ đề ${topic}.`,
    },
    {
      layout: 'bullets',
      title: lang === 'en' ? 'Context & Core Objectives' : 'Bối cảnh & Mục tiêu cốt lõi',
      bullets: [
        `Định vị rõ mục tiêu chiến lược cho "${topic}" trong năm nay`,
        'Chuẩn hóa quy trình phối hợp liên phòng ban giảm 35% thời gian chờ',
        'Tập trung nguồn lực vào các hạng mục mang lại giá trị trực tiếp',
        'Minh bạch hóa dữ liệu và theo dõi tiến độ theo thời gian thực',
      ],
      speakerNotes: 'Nhấn mạnh 4 mục tiêu nền tảng giúp ban lãnh đạo dễ theo dõi.',
    },
    {
      layout: 'kpi',
      title: lang === 'en' ? 'Target Growth Metric' : 'Chỉ số Hiệu quả Kỳ vọng',
      kpiValue: '+35%',
      kpiLabel: lang === 'en' ? 'Operational Efficiency Gain' : 'Hiệu suất vận hành cải thiện',
      bullets: [
        'Rút ngắn thời gian xử lý hồ sơ & báo cáo nội bộ',
        'Tiết kiệm chi phí vận hành định kỳ hàng quý',
        'Nâng cao mức độ hài lòng của khách hàng & đối tác',
      ],
      speakerNotes: 'Nêu bật con số KPI mục tiêu và cách đo lường hàng tháng.',
    },
    {
      layout: 'two-column',
      title: lang === 'en' ? 'Execution Roadmap' : 'Lộ trình Triển khai 2 Giai đoạn',
      bullets: ['Giai đoạn 1 (Tháng 1–3): Khảo sát & chuẩn hóa', 'Đào tạo nhân sự nòng cốt', 'Chạy thử nghiệm tại 2 bộ phận'],
      rightColumnTitle: lang === 'en' ? 'Scale & Optimize' : 'Giai đoạn 2 (Tháng 4–6)',
      rightColumnBullets: ['Nhân rộng toàn doanh nghiệp', 'Tự động hóa báo cáo định kỳ', 'Đánh giá KPI & cải tiến liên tục'],
      speakerNotes: 'So sánh rõ hai chặng triển khai để dễ phân bổ ngân sách.',
    },
    {
      layout: 'quote',
      title: lang === 'en' ? 'Key Takeaway & Next Steps' : 'Kết luận & Hành động Ngay',
      bullets: [
        'Phê duyệt kế hoạch triển khai và nhân sự phụ trách trong tuần này',
        'Thiết lập lịch họp rà soát tiến độ 2 tuần/lần',
        'Báo cáo sơ kết giai đoạn 1 vào cuối quý',
      ],
      speakerNotes: 'Kêu gọi hành động cụ thể và thống nhất mốc thời gian kế tiếp.',
    },
  ];

  const count = Math.max(3, Math.min(8, slideCount));
  while (baseSlides.length < count) {
    baseSlides.splice(baseSlides.length - 1, 0, {
      layout: 'bullets',
      title: `Hạng mục Mở rộng #${baseSlides.length}`,
      bullets: [
        'Đánh giá rủi ro và phương án dự phòng',
        'Phân bổ ngân sách chi tiết theo từng đầu việc',
        'Cơ chế khen thưởng gắn liền với chỉ số hoàn thành',
      ],
      speakerNotes: 'Slide bổ sung chi tiết quản trị rủi ro và nguồn lực.',
    });
  }

  return {
    deckTitle: topic,
    slides: baseSlides.slice(0, count),
  };
}

export function localSupportReply(message: string, lang: 'vi' | 'en' = 'vi'): string {
  const q = message.toLowerCase();
  if (/ocr|scan|ảnh|pdf/.test(q)) {
    return 'VinaOffice đã tích hợp bộ OCR nội bộ (Tesseract.js + PDF.js) chạy trực tiếp trên trình duyệt, không cần Gemini API Key! Vào Tab Home → OCR Ảnh/PDF để bóc tách chữ và bảng sang Word hoặc Excel.';
  }
  if (/bảng|table|hàng|cột|cao hàng/.test(q)) {
    return 'Khi đặt con trỏ trong bảng Word, thanh Công cụ Bảng sẽ hiện ra cho phép kéo hoặc gõ trực tiếp chiều cao hàng (từ 12px trở lên), kéo rộng từng cột, gộp/tách ô và xóa hàng/cột dễ dàng.';
  }
  if (/công thức|excel|sum|vlookup|docso|thuế/.test(q)) {
    return 'VinaOffice Excel hỗ trợ hơn 45 hàm chuẩn: SUM, AVERAGE, IF, VLOOKUP, XLOOKUP, SUMIF, COUNTIF, PMT, NPV, IRR và hàm Việt Nam như =DOCSO(A1) (đọc số tiền thành chữ), =THUETNCN(A1) (tính thuế TNCN).';
  }
  if (/in|pdf|lề|nđ 30|nghị định/.test(q)) {
    return 'Vào Tab File → In & Xem trước để canh lề chuẩn A4/NĐ 30 (Trái 3cm, Phải 1.5cm, Trên/Dưới 2cm) và xuất PDF sắc nét không lỗi font tiếng Việt.';
  }
  return lang === 'en'
    ? 'VinaOffice works 100% locally without requiring any API key: VinaDoc (52 templates, ND 30 formatting, local OCR, proofing, e-sign QR PDF), VinaSheet (45+ formulas, Pivot, Charts, local Receipt OCR), and VinaSlide.'
    : 'VinaOffice hoạt động mượt mà 100% không cần API key: VinaDoc (52 biểu mẫu NĐ 30, OCR ảnh/PDF nội bộ, tiện ích văn bản, ký số QR → PDF), VinaSheet (45+ hàm, biểu đồ, Pivot, OCR hóa đơn nội bộ) và VinaSlide. Bro cần hướng dẫn chi tiết tính năng nào cứ hỏi nhé!';
}
