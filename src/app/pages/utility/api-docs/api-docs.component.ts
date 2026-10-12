import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, SecurityContext, inject } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { finalize } from 'rxjs/operators';
import { primeNgModules } from '@/importPrimeNg';
import { UtilityService } from '@/layout/service/utility.service';
import { AiUtilityService, ApiDocsPayload } from '@/pages/utility/aiUtility.service';

type MarkdownBlock =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'code'; language: string; text: string; copyIndex: number }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'divider' };

@Component({
  selector: 'app-api-docs',
  standalone: true,
  imports: [CommonModule, primeNgModules],
  templateUrl: './api-docs.component.html',
  styleUrl: './api-docs.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ApiDocsComponent implements OnInit {
  private readonly aiUtilityService = inject(AiUtilityService);
  private readonly utilityService = inject(UtilityService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly cdr = inject(ChangeDetectorRef);

  isLoading = false;
  isDownloading = false;
  apiDocs: ApiDocsPayload | null = null;
  renderedContent: SafeHtml | '' = '';
  private markdownBlocks: MarkdownBlock[] = [];
  private codeBlockContents: string[] = [];

  ngOnInit(): void {
    this.loadApiDocs();
  }

  loadApiDocs(): void {
    this.isLoading = true;

    this.aiUtilityService
      .getApiDocs()
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: (response) => {
          this.apiDocs = response?.data ?? null;
          this.markdownBlocks = this.parseMarkdown(this.apiDocs?.content ?? '');
          this.renderedContent = this.renderMarkdown(this.markdownBlocks);
          this.cdr.markForCheck();
        },
        error: (error) => {
          this.apiDocs = null;
          this.markdownBlocks = [];
          this.renderedContent = '';
          this.utilityService.showError(error?.error?.message || 'Failed to fetch API documentation');
          this.cdr.markForCheck();
        }
      });
  }

  downloadDocs(): void {
    if (!this.apiDocs?.content?.trim()) {
      this.utilityService.showWarn('No API documentation is available to download');
      return;
    }

    this.isDownloading = true;
    this.cdr.markForCheck();

    try {
      const blocks = this.markdownBlocks.length ? this.markdownBlocks : this.parseMarkdown(this.apiDocs.content);
      this.downloadPdf(blocks);
      this.utilityService.showSuccess('API documentation PDF downloaded successfully');
    } catch {
      this.utilityService.showError('Failed to generate API documentation PDF');
    } finally {
      this.isDownloading = false;
      this.cdr.markForCheck();
    }
  }

  copyDocs(): void {
    const content = this.apiDocs?.content?.trim();
    if (!content) {
      this.utilityService.showWarn('No API documentation is available to copy');
      return;
    }

    this.copyText(
      content,
      'API documentation copied successfully',
      'Failed to copy API documentation'
    );
  }

  onViewerClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    const copyButton = target?.closest('.md-copy-button') as HTMLElement | null;

    if (!copyButton) {
      return;
    }

    const copyIndex = Number(copyButton.getAttribute('data-copy-index') ?? copyButton.id.replace('md-copy-', ''));
    const content = this.codeBlockContents[copyIndex];

    if (!content) {
      this.utilityService.showWarn('No content is available to copy');
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    this.copyText(
      content,
      'Content copied successfully',
      'Failed to copy content'
    );
  }

  private renderMarkdown(blocks: MarkdownBlock[]): SafeHtml | '' {
    if (!blocks.length) {
      return '';
    }

    const htmlParts: string[] = [];
    for (const block of blocks) {
      switch (block.type) {
        case 'heading':
          htmlParts.push(`<h${block.level}>${this.applyInlineMarkdown(block.text)}</h${block.level}>`);
          break;
        case 'paragraph':
          htmlParts.push(`<p>${this.applyInlineMarkdown(block.text)}</p>`);
          break;
        case 'list':
          htmlParts.push(
            `<${block.ordered ? 'ol' : 'ul'}>${block.items
              .map((item) => `<li>${this.applyInlineMarkdown(item)}</li>`)
              .join('')}</${block.ordered ? 'ol' : 'ul'}>`
          );
          break;
        case 'code':
          htmlParts.push(
            `<div class="md-code-block-wrapper"><button type="button" id="md-copy-${block.copyIndex}" class="md-copy-button" data-copy-index="${block.copyIndex}" aria-label="Copy code" title="Copy"><i class="pi pi-copy"></i></button><pre class="md-code-block"><code class="language-${this.escapeHtml(block.language)}">${this.escapeHtml(block.text)}</code></pre></div>`
          );
          break;
        case 'table':
          htmlParts.push(
            `<div class="md-table-wrapper"><table><thead><tr>${block.headers
              .map((header) => `<th>${this.applyInlineMarkdown(header)}</th>`)
              .join('')}</tr></thead><tbody>${block.rows
              .map((row) => `<tr>${row.map((cell) => `<td>${this.applyInlineMarkdown(cell)}</td>`).join('')}</tr>`)
              .join('')}</tbody></table></div>`
          );
          break;
        case 'divider':
          htmlParts.push('<hr />');
          break;
      }
    }

    const html = this.sanitizer.sanitize(SecurityContext.HTML, htmlParts.join('\n')) || '';
    return this.sanitizer.bypassSecurityTrustHtml(html);
  }

  private parseMarkdown(markdown: string): MarkdownBlock[] {
    if (!markdown?.trim()) {
      return [];
    }

    const lines = markdown.replace(/\r\n/g, '\n').split('\n');
    const blocks: MarkdownBlock[] = [];
    this.codeBlockContents = [];
    let paragraphBuffer: string[] = [];
    let listBuffer: string[] = [];
    let listOrdered = false;

    const flushParagraph = () => {
      const text = paragraphBuffer.join(' ').trim();
      if (text) {
        blocks.push({ type: 'paragraph', text });
      }
      paragraphBuffer = [];
    };

    const flushList = () => {
      if (listBuffer.length) {
        blocks.push({ type: 'list', ordered: listOrdered, items: [...listBuffer] });
      }
      listBuffer = [];
    };

    const isTableSeparator = (value: string) =>
      /^\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$/.test(value.trim());

    for (let index = 0; index < lines.length; index++) {
      const rawLine = lines[index];
      const line = rawLine.trim();

      if (!line) {
        flushParagraph();
        flushList();
        continue;
      }

      if (rawLine.startsWith('```')) {
        flushParagraph();
        flushList();

        const language = rawLine.replace(/```/, '').trim();
        const codeLines: string[] = [];
        index++;

        while (index < lines.length && !lines[index].startsWith('```')) {
          codeLines.push(lines[index]);
          index++;
        }

        const codeText = codeLines.join('\n').trim();
        const copyIndex = this.codeBlockContents.push(codeText) - 1;
        blocks.push({ type: 'code', language, text: codeText, copyIndex });
        continue;
      }

      if (this.isTableRow(rawLine) && index + 1 < lines.length && isTableSeparator(lines[index + 1])) {
        flushParagraph();
        flushList();

        const headers = this.parseTableRow(rawLine);
        const rows: string[][] = [];
        index += 2;

        while (index < lines.length && this.isTableRow(lines[index])) {
          rows.push(this.parseTableRow(lines[index]));
          index++;
        }

        index--;
        blocks.push({ type: 'table', headers, rows });
        continue;
      }

      if (/^---+$/.test(line)) {
        flushParagraph();
        flushList();
        blocks.push({ type: 'divider' });
        continue;
      }

      const headingMatch = line.match(/^(#{1,6})\s+(.*)$/);
      if (headingMatch) {
        flushParagraph();
        flushList();
        blocks.push({ type: 'heading', level: headingMatch[1].length, text: headingMatch[2].trim() });
        continue;
      }

      const unorderedMatch = line.match(/^-\s+(.*)$/);
      if (unorderedMatch) {
        flushParagraph();
        if (!listBuffer.length) {
          listOrdered = false;
        }
        if (listOrdered) {
          flushList();
          listOrdered = false;
        }
        listBuffer.push(unorderedMatch[1].trim());
        continue;
      }

      const orderedMatch = line.match(/^\d+\.\s+(.*)$/);
      if (orderedMatch) {
        flushParagraph();
        if (!listBuffer.length) {
          listOrdered = true;
        }
        if (!listOrdered) {
          flushList();
          listOrdered = true;
        }
        listBuffer.push(orderedMatch[1].trim());
        continue;
      }

      flushList();
      paragraphBuffer.push(line);
    }

    flushParagraph();
    flushList();

    return blocks;
  }

  private downloadPdf(blocks: MarkdownBlock[]): void {
    const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 40;
    const contentWidth = pageWidth - margin * 2;
    let y = margin;

    const ensureSpace = (requiredHeight: number) => {
      if (y + requiredHeight <= pageHeight - margin) {
        return;
      }
      pdf.addPage();
      y = margin;
    };

    const renderTextLines = (lines: string[], lineHeight: number, fontStyle: 'normal' | 'bold' = 'normal') => {
      pdf.setFont('helvetica', fontStyle);
      for (const line of lines) {
        ensureSpace(lineHeight);
        pdf.text(line, margin, y);
        y += lineHeight;
      }
    };

    for (const block of blocks) {
      switch (block.type) {
        case 'heading': {
          const fontSizeMap: Record<number, number> = { 1: 20, 2: 16, 3: 14, 4: 12, 5: 11, 6: 10 };
          const fontSize = fontSizeMap[block.level] || 10;
          pdf.setFontSize(fontSize);
          const lines = pdf.splitTextToSize(this.stripInlineMarkdown(block.text), contentWidth);
          ensureSpace(lines.length * (fontSize + 4) + 8);
          renderTextLines(lines, fontSize + 4, 'bold');
          y += 4;
          break;
        }
        case 'paragraph': {
          pdf.setFontSize(10);
          const lines = pdf.splitTextToSize(this.stripInlineMarkdown(block.text), contentWidth);
          renderTextLines(lines, 16);
          y += 6;
          break;
        }
        case 'list': {
          pdf.setFontSize(10);
          block.items.forEach((item, index) => {
            const prefix = block.ordered ? `${index + 1}. ` : '\u2022 ';
            const wrapped = pdf.splitTextToSize(`${prefix}${this.stripInlineMarkdown(item)}`, contentWidth - 10);
            renderTextLines(wrapped, 16);
          });
          y += 6;
          break;
        }
        case 'code': {
          pdf.setFontSize(9);
          const lines = pdf.splitTextToSize(block.text || ' ', contentWidth - 20);
          const blockHeight = Math.max(lines.length * 13 + 16, 34);
          ensureSpace(blockHeight);
          pdf.setFillColor(17, 24, 39);
          pdf.roundedRect(margin, y - 10, contentWidth, blockHeight, 8, 8, 'F');
          pdf.setTextColor(229, 238, 252);
          renderTextLines(lines, 13);
          pdf.setTextColor(0, 0, 0);
          y += 6;
          break;
        }
        case 'table': {
          autoTable(pdf, {
            startY: y,
            margin: { left: margin, right: margin },
            head: [block.headers.map((header) => this.stripInlineMarkdown(header))],
            body: block.rows.map((row) => row.map((cell) => this.stripInlineMarkdown(cell))),
            styles: {
              font: 'helvetica',
              fontSize: 9,
              cellPadding: 6,
              overflow: 'linebreak',
              valign: 'top'
            },
            headStyles: {
              fillColor: [235, 238, 243],
              textColor: [17, 24, 39],
              fontStyle: 'bold'
            },
            bodyStyles: {
              textColor: [31, 41, 55]
            },
            theme: 'grid'
          });
          y = (pdf as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY
            ? ((pdf as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable!.finalY || y) + 14
            : y + 14;
          break;
        }
        case 'divider':
          ensureSpace(16);
          pdf.setDrawColor(209, 213, 219);
          pdf.line(margin, y, pageWidth - margin, y);
          y += 16;
          break;
      }
    }

    pdf.save(this.toPdfFileName(this.apiDocs?.fileName));
  }

  private parseTableRow(row: string): string[] {
    return row
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cell.trim());
  }

  private isTableRow(row: string): boolean {
    const trimmed = row.trim();
    return trimmed.includes('|') && trimmed.split('|').length >= 3;
  }

  private applyInlineMarkdown(value: string): string {
    let escaped = this.escapeHtml(value);

    escaped = escaped.replace(/`([^`]+)`/g, '<code>$1</code>');
    escaped = escaped.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    escaped = escaped.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

    return escaped;
  }

  private stripInlineMarkdown(value: string): string {
    return value
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1 ($2)')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1');
  }

  private copyText(text: string, successMessage: string, errorMessage: string): void {
    if (!text?.trim()) {
      this.utilityService.showWarn('No content is available to copy');
      return;
    }

    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => {
          this.utilityService.showSuccess(successMessage);
        })
        .catch(() => {
          this.copyTextFallback(text, successMessage, errorMessage);
        });
      return;
    }

    this.copyTextFallback(text, successMessage, errorMessage);
  }

  private copyTextFallback(text: string, successMessage: string, errorMessage: string): void {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', 'true');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();

    try {
      const copied = document.execCommand('copy');
      if (copied) {
        this.utilityService.showSuccess(successMessage);
      } else {
        this.utilityService.showError(errorMessage);
      }
    } catch {
      this.utilityService.showError(errorMessage);
    } finally {
      document.body.removeChild(textarea);
    }
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  private toPdfFileName(fileName: string | undefined): string {
    const baseName = (fileName || 'api-docs').replace(/\.[^.]+$/, '');
    return `${baseName}.pdf`;
  }
}
