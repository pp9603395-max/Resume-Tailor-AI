import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from 'docx';
import type {
  ApprovedResumePayload,
  ResumeFormatOptions,
} from '../types/resume.ts';

export const DEFAULT_FORMAT_OPTIONS: ResumeFormatOptions = {
  template: 'modern',
  fontSize: 'medium',
  spacing: 'normal',
};

const MONTH_ABBREV: Record<string, string> = {
  january: 'Jan',
  february: 'Feb',
  march: 'Mar',
  april: 'Apr',
  may: 'May',
  june: 'Jun',
  july: 'Jul',
  august: 'Aug',
  september: 'Sep',
  october: 'Oct',
  november: 'Nov',
  december: 'Dec',
};

/**
 * Normalizes resume date strings to a consistent ATS-friendly format (e.g., "Jun 2024 – Present").
 */
export function normalizeAtsDate(raw: string): string {
  if (!raw) return '';
  let out = raw.trim();
  for (const [full, abbr] of Object.entries(MONTH_ABBREV)) {
    out = out.replace(new RegExp(`\\b${full}\\b`, 'gi'), abbr);
  }
  out = out.replace(/\bSept\b\.?/gi, 'Sep');
  out = out.replace(/\s*(?:--|—|–|-|to)\s*/gi, ' \u2013 ');
  out = out.replace(/\bcurrent\b/gi, 'Present');
  return out.replace(/\s{2,}/g, ' ').trim();
}

/**
 * Keeps text strictly safe for WinAnsi StandardFonts in pdf-lib while preserving • (\u2022) and – (\u2013).
 */
function sanitizePdfText(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, '\u2013')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\xA1-\xFF\u2013\u2022]/g, '');
}

function wrapLines(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const safe = sanitizePdfText(text).trim();
  if (!safe) return [];
  const words = safe.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

type StandardSectionKey = 'summary' | 'skills' | 'experience' | 'projects' | 'education' | 'certifications';

/**
 * Strict ATS-safe section ordering adapted to career level, using ONLY standard ATS headings:
 * "Summary", "Skills", "Work Experience", "Projects", "Education", "Certifications".
 */
export function getCareerSectionOrder(
  careerLevel: ApprovedResumePayload['careerLevel']
): StandardSectionKey[] {
  if (careerLevel === 'student') {
    return ['education', 'skills', 'projects', 'experience', 'summary', 'certifications'];
  }
  if (careerLevel === 'fresher') {
    return ['summary', 'skills', 'projects', 'experience', 'education', 'certifications'];
  }
  return ['summary', 'skills', 'experience', 'projects', 'education', 'certifications'];
}

function buildEffectiveExperience(resume: ApprovedResumePayload) {
  const items = [...resume.experience];
  if (resume.activities.length > 0) {
    items.push({
      role: 'Leadership & Campus Activities',
      company: '',
      dates: '',
      bullets: resume.activities,
    });
  }
  return items;
}

function resolvePdfMetrics(options: ResumeFormatOptions) {
  const sizeDelta = options.fontSize === 'small' ? -0.9 : options.fontSize === 'large' ? 0.9 : 0;
  const spacingMult = options.spacing === 'compact' ? 0.8 : options.spacing === 'relaxed' ? 1.2 : 1.0;

  if (options.template === 'compact') {
    return {
      marginX: 36,
      marginY: 34,
      nameSize: 15.5 + sizeDelta,
      headingSize: 9.8 + sizeDelta,
      bodySize: 9.0 + sizeDelta,
      metaSize: 8.6 + sizeDelta,
      lineGap: 2.6 * spacingMult,
      sectionGap: 6 * spacingMult,
      bulletGap: 1.2 * spacingMult,
      centeredHeader: false,
      serif: false,
      ruleThickness: 0.6,
    };
  }

  if (options.template === 'harvard') {
    return {
      marginX: 50,
      marginY: 46,
      nameSize: 18 + sizeDelta,
      headingSize: 10.6 + sizeDelta,
      bodySize: 10.0 + sizeDelta,
      metaSize: 9.4 + sizeDelta,
      lineGap: 3.6 * spacingMult,
      sectionGap: 9 * spacingMult,
      bulletGap: 2.0 * spacingMult,
      centeredHeader: true,
      serif: true,
      ruleThickness: 0.9,
    };
  }

  // Modern Tech (default)
  return {
    marginX: 46,
    marginY: 44,
    nameSize: 17.5 + sizeDelta,
    headingSize: 10.2 + sizeDelta,
    bodySize: 9.6 + sizeDelta,
    metaSize: 9.1 + sizeDelta,
    lineGap: 3.4 * spacingMult,
    sectionGap: 8.5 * spacingMult,
    bulletGap: 1.8 * spacingMult,
    centeredHeader: false,
    serif: false,
    ruleThickness: 0.75,
  };
}

/**
 * Generates a strictly ATS-compliant, single-column, text-selectable 2D PDF.
 * Contact details are placed directly in the main document body (never in PDF headers/footers).
 */
export async function generateAtsPdf(
  resume: ApprovedResumePayload,
  formatOptions: ResumeFormatOptions = DEFAULT_FORMAT_OPTIONS
): Promise<Uint8Array> {
  const metrics = resolvePdfMetrics(formatOptions);
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${sanitizePdfText(resume.contact.name || 'Resume')} - ATS Resume`);
  pdfDoc.setCreator('ResumeTailor AI');

  const fontRegular = await pdfDoc.embedFont(
    metrics.serif ? StandardFonts.TimesRoman : StandardFonts.Helvetica
  );
  const fontBold = await pdfDoc.embedFont(
    metrics.serif ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold
  );

  const pageWidth = 612; // US Letter
  const pageHeight = 792;
  const contentWidth = pageWidth - metrics.marginX * 2;

  const colorInk = rgb(0.06, 0.08, 0.12);
  const colorMuted = rgb(0.28, 0.33, 0.4);
  const colorRule =
    formatOptions.template === 'harvard' ? rgb(0.15, 0.17, 0.22) : rgb(0.76, 0.8, 0.86);

  let page: PDFPage = pdfDoc.addPage([pageWidth, pageHeight]);
  let cursorY = pageHeight - metrics.marginY;

  const ensureSpace = (neededHeight: number) => {
    if (cursorY - neededHeight < metrics.marginY) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      cursorY = pageHeight - metrics.marginY;
    }
  };

  const drawTextLines = (
    text: string,
    opts: {
      font: PDFFont;
      size: number;
      color: ReturnType<typeof rgb>;
      indent?: number;
      center?: boolean;
      extraGap?: number;
    }
  ) => {
    const indent = opts.indent ?? 0;
    const lineHeight = opts.size + (opts.extraGap ?? metrics.lineGap);
    const wrapped = wrapLines(text, opts.font, opts.size, contentWidth - indent);
    for (const line of wrapped) {
      ensureSpace(lineHeight);
      let x = metrics.marginX + indent;
      if (opts.center) {
        const lineW = opts.font.widthOfTextAtSize(line, opts.size);
        x = Math.max(metrics.marginX, (pageWidth - lineW) / 2);
      }
      page.drawText(line, {
        x,
        y: cursorY - opts.size,
        size: opts.size,
        font: opts.font,
        color: opts.color,
      });
      cursorY -= lineHeight;
    }
  };

  const drawBullet = (text: string) => {
    const size = metrics.bodySize;
    const lineHeight = size + metrics.lineGap;
    const indent = 12;
    const wrapped = wrapLines(text, fontRegular, size, contentWidth - indent);
    wrapped.forEach((line, idx) => {
      ensureSpace(lineHeight);
      if (idx === 0) {
        page.drawText('\u2022', {
          x: metrics.marginX + 2,
          y: cursorY - size,
          size,
          font: fontBold,
          color: colorInk,
        });
      }
      page.drawText(line, {
        x: metrics.marginX + indent,
        y: cursorY - size,
        size,
        font: fontRegular,
        color: colorInk,
      });
      cursorY -= lineHeight;
    });
    cursorY -= metrics.bulletGap;
  };

  const drawSectionHeader = (title: string) => {
    ensureSpace(26);
    cursorY -= metrics.sectionGap;
    page.drawText(sanitizePdfText(title.toUpperCase()), {
      x: metrics.marginX,
      y: cursorY - metrics.headingSize,
      size: metrics.headingSize,
      font: fontBold,
      color: colorInk,
    });
    cursorY -= metrics.headingSize + 3.5;
    page.drawLine({
      start: { x: metrics.marginX, y: cursorY },
      end: { x: pageWidth - metrics.marginX, y: cursorY },
      thickness: metrics.ruleThickness,
      color: colorRule,
    });
    cursorY -= 6;
  };

  // Contact Header placed directly in the main document body (never PDF header/footer)
  drawTextLines(resume.contact.name || 'Candidate Name', {
    font: fontBold,
    size: metrics.nameSize,
    color: colorInk,
    center: metrics.centeredHeader,
    extraGap: 4,
  });

  const contactItems = [
    resume.contact.email,
    resume.contact.phone,
    resume.contact.location,
    ...resume.contact.links,
  ]
    .map((c) => sanitizePdfText(c).trim())
    .filter(Boolean);

  if (contactItems.length) {
    drawTextLines(contactItems.join('  |  '), {
      font: fontRegular,
      size: metrics.metaSize,
      color: colorMuted,
      center: metrics.centeredHeader,
      extraGap: 3,
    });
  }
  cursorY -= 3;

  const order = getCareerSectionOrder(resume.careerLevel);
  const experienceItems = buildEffectiveExperience(resume);

  for (const key of order) {
    if (key === 'summary' && resume.summary.trim()) {
      drawSectionHeader('Summary');
      drawTextLines(resume.summary, {
        font: fontRegular,
        size: metrics.bodySize,
        color: colorInk,
      });
    } else if (key === 'skills' && resume.skills.length) {
      drawSectionHeader('Skills');
      drawTextLines(resume.skills.join(', '), {
        font: fontRegular,
        size: metrics.bodySize,
        color: colorInk,
      });
    } else if (key === 'experience' && experienceItems.length) {
      drawSectionHeader('Work Experience');
      for (const exp of experienceItems) {
        ensureSpace(24);
        const header = [exp.role, exp.company].filter(Boolean).join(' \u2013 ');
        const normalizedDates = normalizeAtsDate(exp.dates);
        drawTextLines(normalizedDates ? `${header}  (${normalizedDates})` : header, {
          font: fontBold,
          size: metrics.bodySize + 0.4,
          color: colorInk,
          extraGap: 2.5,
        });
        for (const bullet of exp.bullets) {
          if (bullet.trim()) drawBullet(bullet);
        }
        cursorY -= 3;
      }
    } else if (key === 'projects' && resume.projects.length) {
      drawSectionHeader('Projects');
      for (const proj of resume.projects) {
        ensureSpace(24);
        const normalizedDates = normalizeAtsDate(proj.dates);
        const heading = [
          proj.name,
          proj.technologies ? `| ${proj.technologies}` : '',
          normalizedDates ? `(${normalizedDates})` : '',
        ]
          .filter(Boolean)
          .join(' ');
        drawTextLines(heading, {
          font: fontBold,
          size: metrics.bodySize + 0.4,
          color: colorInk,
          extraGap: 2.5,
        });
        for (const bullet of proj.bullets) {
          if (bullet.trim()) drawBullet(bullet);
        }
        cursorY -= 3;
      }
    } else if (key === 'education' && resume.education.length) {
      drawSectionHeader('Education');
      for (const edu of resume.education) {
        ensureSpace(22);
        const normalizedDates = normalizeAtsDate(edu.dates);
        const headline = [edu.degree, edu.institution].filter(Boolean).join(' \u2013 ');
        drawTextLines(normalizedDates ? `${headline} (${normalizedDates})` : headline, {
          font: fontBold,
          size: metrics.bodySize + 0.4,
          color: colorInk,
          extraGap: 2.5,
        });
        for (const detail of edu.details) {
          if (detail.trim()) drawBullet(detail);
        }
        cursorY -= 2.5;
      }
    } else if (key === 'certifications' && resume.certifications.length) {
      drawSectionHeader('Certifications');
      for (const cert of resume.certifications) {
        if (cert.trim()) drawBullet(cert);
      }
    }
  }

  return pdfDoc.save();
}

function resolveDocxMetrics(options: ResumeFormatOptions) {
  const fontDelta = options.fontSize === 'small' ? -2 : options.fontSize === 'large' ? 2 : 0; // half-points
  const spaceMult = options.spacing === 'compact' ? 0.72 : options.spacing === 'relaxed' ? 1.25 : 1;

  if (options.template === 'harvard') {
    return {
      font: 'Georgia',
      marginTwips: 760,
      nameHalfPt: 34 + fontDelta,
      headingHalfPt: 22 + fontDelta,
      bodyHalfPt: 21 + fontDelta,
      metaHalfPt: 19 + fontDelta,
      centeredHeader: true,
      borderColor: '1E293B',
      sectionBefore: Math.round(200 * spaceMult),
      sectionAfter: Math.round(75 * spaceMult),
      bulletAfter: Math.round(55 * spaceMult),
    };
  }

  if (options.template === 'compact') {
    return {
      font: 'Arial',
      marginTwips: 520,
      nameHalfPt: 30 + fontDelta,
      headingHalfPt: 20 + fontDelta,
      bodyHalfPt: 19 + fontDelta,
      metaHalfPt: 18 + fontDelta,
      centeredHeader: false,
      borderColor: '94A3B8',
      sectionBefore: Math.round(130 * spaceMult),
      sectionAfter: Math.round(45 * spaceMult),
      bulletAfter: Math.round(32 * spaceMult),
    };
  }

  return {
    font: 'Calibri',
    marginTwips: 720,
    nameHalfPt: 34 + fontDelta,
    headingHalfPt: 22 + fontDelta,
    bodyHalfPt: 21 + fontDelta,
    metaHalfPt: 19 + fontDelta,
    centeredHeader: false,
    borderColor: 'CBD5E1',
    sectionBefore: Math.round(190 * spaceMult),
    sectionAfter: Math.round(70 * spaceMult),
    bulletAfter: Math.round(50 * spaceMult),
  };
}

/**
 * Generates a strictly ATS-compliant, editable, single-column Microsoft Word (.docx) resume.
 * Places all contact info in the main body (no Word headers/footers) and uses standard headings & fonts.
 */
export async function generateAtsDocx(
  resume: ApprovedResumePayload,
  formatOptions: ResumeFormatOptions = DEFAULT_FORMAT_OPTIONS
): Promise<Buffer> {
  const m = resolveDocxMetrics(formatOptions);
  const children: Paragraph[] = [];

  // Main-body Contact Block (never inside Word header/footer)
  children.push(
    new Paragraph({
      alignment: m.centeredHeader ? AlignmentType.CENTER : AlignmentType.LEFT,
      spacing: { after: 50 },
      children: [
        new TextRun({
          text: resume.contact.name || 'Candidate Name',
          bold: true,
          size: m.nameHalfPt,
          font: m.font,
          color: '0F172A',
        }),
      ],
    })
  );

  const contactItems = [
    resume.contact.email,
    resume.contact.phone,
    resume.contact.location,
    ...resume.contact.links,
  ].filter(Boolean);

  if (contactItems.length) {
    children.push(
      new Paragraph({
        alignment: m.centeredHeader ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { after: 150 },
        children: [
          new TextRun({
            text: contactItems.join('  |  '),
            size: m.metaHalfPt,
            font: m.font,
            color: '475569',
          }),
        ],
      })
    );
  }

  const pushHeading = (title: string) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: m.sectionBefore, after: m.sectionAfter },
        border: {
          bottom: { color: m.borderColor, space: 4, style: BorderStyle.SINGLE, size: 6 },
        },
        children: [
          new TextRun({
            text: title.toUpperCase(),
            bold: true,
            size: m.headingHalfPt,
            font: m.font,
            color: '0F172A',
          }),
        ],
      })
    );
  };

  const pushBullet = (text: string) => {
    children.push(
      new Paragraph({
        indent: { left: 260, hanging: 160 },
        spacing: { after: m.bulletAfter },
        children: [
          new TextRun({
            text: `\u2022  ${text}`,
            size: m.bodyHalfPt,
            font: m.font,
            color: '1E293B',
          }),
        ],
      })
    );
  };

  const order = getCareerSectionOrder(resume.careerLevel);
  const experienceItems = buildEffectiveExperience(resume);

  for (const key of order) {
    if (key === 'summary' && resume.summary.trim()) {
      pushHeading('Summary');
      children.push(
        new Paragraph({
          spacing: { after: 90 },
          children: [new TextRun({ text: resume.summary, size: m.bodyHalfPt, font: m.font, color: '1E293B' })],
        })
      );
    } else if (key === 'skills' && resume.skills.length) {
      pushHeading('Skills');
      children.push(
        new Paragraph({
          spacing: { after: 90 },
          children: [new TextRun({ text: resume.skills.join(', '), size: m.bodyHalfPt, font: m.font, color: '1E293B' })],
        })
      );
    } else if (key === 'experience' && experienceItems.length) {
      pushHeading('Work Experience');
      for (const exp of experienceItems) {
        const normalizedDates = normalizeAtsDate(exp.dates);
        children.push(
          new Paragraph({
            spacing: { before: 90, after: 40 },
            children: [
              new TextRun({
                text: [exp.role, exp.company].filter(Boolean).join(' \u2013 '),
                bold: true,
                size: m.bodyHalfPt + 1,
                font: m.font,
                color: '0F172A',
              }),
              ...(normalizedDates
                ? [
                    new TextRun({
                      text: `  (${normalizedDates})`,
                      size: m.metaHalfPt,
                      font: m.font,
                      color: '475569',
                    }),
                  ]
                : []),
            ],
          })
        );
        for (const bullet of exp.bullets) {
          if (bullet.trim()) pushBullet(bullet);
        }
      }
    } else if (key === 'projects' && resume.projects.length) {
      pushHeading('Projects');
      for (const proj of resume.projects) {
        const normalizedDates = normalizeAtsDate(proj.dates);
        children.push(
          new Paragraph({
            spacing: { before: 90, after: 40 },
            children: [
              new TextRun({
                text: proj.name,
                bold: true,
                size: m.bodyHalfPt + 1,
                font: m.font,
                color: '0F172A',
              }),
              ...(proj.technologies
                ? [
                    new TextRun({
                      text: ` | ${proj.technologies}`,
                      size: m.metaHalfPt,
                      font: m.font,
                      color: '475569',
                    }),
                  ]
                : []),
              ...(normalizedDates
                ? [
                    new TextRun({
                      text: ` (${normalizedDates})`,
                      size: m.metaHalfPt,
                      font: m.font,
                      color: '64748B',
                    }),
                  ]
                : []),
            ],
          })
        );
        for (const bullet of proj.bullets) {
          if (bullet.trim()) pushBullet(bullet);
        }
      }
    } else if (key === 'education' && resume.education.length) {
      pushHeading('Education');
      for (const edu of resume.education) {
        const normalizedDates = normalizeAtsDate(edu.dates);
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 40 },
            children: [
              new TextRun({
                text: [edu.degree, edu.institution].filter(Boolean).join(' \u2013 '),
                bold: true,
                size: m.bodyHalfPt + 1,
                font: m.font,
                color: '0F172A',
              }),
              ...(normalizedDates
                ? [
                    new TextRun({
                      text: ` (${normalizedDates})`,
                      size: m.metaHalfPt,
                      font: m.font,
                      color: '475569',
                    }),
                  ]
                : []),
            ],
          })
        );
        for (const d of edu.details) {
          if (d.trim()) pushBullet(d);
        }
      }
    } else if (key === 'certifications' && resume.certifications.length) {
      pushHeading('Certifications');
      for (const cert of resume.certifications) {
        if (cert.trim()) pushBullet(cert);
      }
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: m.marginTwips,
              right: m.marginTwips,
              bottom: m.marginTwips,
              left: m.marginTwips,
            },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}
