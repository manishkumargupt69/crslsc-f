import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MarkdownComponent } from 'ngx-markdown';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { finalize } from 'rxjs/operators';
import { primeNgModules } from '@/importPrimeNg';
import { TranslationService } from '@/core/i18n/translation.service';
import { UtilityService } from '@/layout/service/utility.service';
import { AiUtilityService, ApiDocsPayload } from '@/pages/utility/aiUtility.service';

export interface DocSection {
  id: string;
  slug: string;
  title: string;
  level: number;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | null;
  path?: string;
}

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
  imports: [CommonModule, FormsModule, primeNgModules, MarkdownComponent],
  templateUrl: './api-docs.component.html',
  styleUrl: './api-docs.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ApiDocsComponent implements OnInit, OnDestroy {
  private readonly aiUtilityService = inject(AiUtilityService);
  private readonly utilityService = inject(UtilityService);
  private readonly translationService = inject(TranslationService);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly t = this.translationService.translate.bind(this.translationService);

  @ViewChild('viewerContainer') viewerContainer?: ElementRef<HTMLElement>;

  isLoading = false;
  isDownloading = false;
  apiDocs: ApiDocsPayload | null = null;
  docTitle = '';

  sections: DocSection[] = [];
  filteredSections: DocSection[] = [];
  searchQuery = '';
  activeSectionId = '';
  isSidebarCollapsed = false;
  isMobileTocOpen = false;

  wordCount = 0;
  estimatedMinutes = 1;
  totalEndpoints = 0;

  private scrollObserver?: IntersectionObserver;
  private markdownBlocks: MarkdownBlock[] = [];
  private attachedContentElement?: HTMLElement | null;

  ngOnInit(): void {
    this.loadApiDocs();
  }

  ngOnDestroy(): void {
    this.disconnectScrollSpy();
    if (this.attachedContentElement) {
      this.attachedContentElement.removeEventListener('click', this.handleContentClick);
      this.attachedContentElement = null;
    }
  }

  loadApiDocs(): void {
    this.isLoading = true;
    this.disconnectScrollSpy();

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
          const content = this.apiDocs?.content ?? '';

          this.sections = this.extractSections(content);
          this.filteredSections = [...this.sections];
          this.activeSectionId = this.sections[0]?.slug ?? '';
          this.markdownBlocks = this.parseMarkdown(content);

          this.calculateStats(content);
          this.cdr.markForCheck();

          setTimeout(() => {
            this.onMarkdownReady();
          }, 150);
        },
        error: (error) => {
          this.apiDocs = null;
          this.sections = [];
          this.filteredSections = [];
          this.markdownBlocks = [];
          this.utilityService.showError(
            error?.error?.message || this.t('info.noDocsAvailable', 'Failed to fetch API documentation')
          );
          this.cdr.markForCheck();
        }
      });
  }

  onMarkdownReady(): void {
    const viewer = this.viewerContainer?.nativeElement;
    if (!viewer) {
      return;
    }

    const contentElement = viewer.querySelector('.markdown-body') || viewer;
    const headings = contentElement.querySelectorAll<HTMLElement>('h1, h2, h3, h4');
    const domSections: DocSection[] = [];
    const existingSlugs = new Set<string>();
    const methodRegex = /^(GET|POST|PUT|DELETE|PATCH|OPTIONS)\s+(.*)$/i;

    headings.forEach((heading, index) => {
      const text = heading.textContent?.trim() || '';
      const cleanText = text.replace(/^#+\s*/, '').replace(/#$/, '').trim();

      let method: DocSection['method'] = null;
      let path: string | undefined;

      const mMatch = cleanText.match(methodRegex);
      if (mMatch) {
        method = mMatch[1].toUpperCase() as DocSection['method'];
        path = mMatch[2].trim();
      }

      const cleanSlug = this.slugify(cleanText);
      const slug =
        this.sections[index]?.slug ||
        this.generateUniqueSlug(`doc-sec-${index}-${cleanSlug}`, existingSlugs);

      const originalId = heading.id;
      heading.id = slug;
      heading.setAttribute('data-doc-slug', slug);
      heading.setAttribute('data-doc-clean-slug', cleanSlug);
      if (originalId) {
        heading.setAttribute('data-doc-original-id', originalId);
      }

      const level = parseInt(heading.tagName.substring(1), 10) || 2;

      domSections.push({
        id: slug,
        slug,
        title: cleanText,
        level,
        method,
        path
      });

      // Enhance HTTP method in heading if present
      if (method && path && !heading.querySelector('.http-method-pill')) {
        heading.innerHTML = `<span class="http-method-pill http-method-${method.toLowerCase()}">${method}</span> <span class="endpoint-path">${this.escapeHtml(path)}</span>`;
      }

      // Add hover anchor copy button if not present
      if (!heading.querySelector('.heading-anchor-btn')) {
        const anchor = document.createElement('button');
        anchor.type = 'button';
        anchor.className = 'heading-anchor-btn';
        anchor.setAttribute('aria-label', this.t('tooltips.copySectionLink', 'Copy link to this section'));
        anchor.setAttribute('title', this.t('tooltips.copySectionLink', 'Copy link to this section'));
        anchor.innerHTML = '<i class="pi pi-hashtag"></i>';
        anchor.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.copySectionLink(slug);
        };
        heading.appendChild(anchor);
      }
    });

    if (domSections.length > 0) {
      this.sections = domSections;
      if (!this.activeSectionId) {
        this.activeSectionId = domSections[0]?.slug ?? '';
      }
    }

    // Intercept in-page markdown links (Table of Contents and cross-references)
    const anchors = contentElement.querySelectorAll<HTMLAnchorElement>('a');
    anchors.forEach((anchor) => {
      const href = anchor.getAttribute('href');
      if (!href) {
        return;
      }

      if (href.startsWith('#') || href.startsWith('./#') || href.startsWith('/#')) {
        anchor.onclick = (e: MouseEvent) => {
          e.preventDefault();
          e.stopPropagation();
          const targetSlug = href.replace(/^(\.\/|\/)?#/, '');
          if (targetSlug) {
            this.scrollToSection(decodeURIComponent(targetSlug));
          }
        };
      } else if (href.startsWith('http://') || href.startsWith('https://')) {
        anchor.setAttribute('target', '_blank');
        anchor.setAttribute('rel', 'noopener noreferrer');
      }
    });

    // Event delegation on contentElement to ensure dynamically inserted links are also intercepted
    if (this.attachedContentElement) {
      this.attachedContentElement.removeEventListener('click', this.handleContentClick);
    }
    this.attachedContentElement = contentElement as HTMLElement;
    this.attachedContentElement.addEventListener('click', this.handleContentClick);

    // Enhance pre code blocks with modern header and copy button
    const preElements = contentElement.querySelectorAll<HTMLElement>('pre');
    preElements.forEach((pre) => {
      if (pre.parentElement?.classList.contains('doc-code-block-wrapper')) {
        return;
      }

      const code = pre.querySelector('code');
      const codeText = code?.textContent || pre.textContent || '';
      const classList = code?.className || pre.className || '';
      const langMatch = classList.match(/language-([a-zA-Z0-9_-]+)/);
      const lang = langMatch ? langMatch[1].toUpperCase() : 'CODE';

      const wrapper = document.createElement('div');
      wrapper.className = 'doc-code-block-wrapper';

      const header = document.createElement('div');
      header.className = 'doc-code-block-header';

      const langBadge = document.createElement('span');
      langBadge.className = 'code-lang-badge';
      langBadge.textContent = lang;

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'code-copy-btn';
      copyBtn.innerHTML = '<i class="pi pi-copy"></i> <span>' + this.t('buttons.copy', 'Copy') + '</span>';
      copyBtn.setAttribute('title', this.t('tooltips.copyCode', 'Copy code snippet'));
      copyBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.copyText(
          codeText,
          this.t('info.codeCopied', 'Code snippet copied to clipboard'),
          'Failed to copy code'
        );
        copyBtn.innerHTML = '<i class="pi pi-check text-green-400"></i> <span class="text-green-400">' + this.t('buttons.copied', 'Copied!') + '</span>';
        setTimeout(() => {
          copyBtn.innerHTML = '<i class="pi pi-copy"></i> <span>' + this.t('buttons.copy', 'Copy') + '</span>';
        }, 2000);
      };

      header.appendChild(langBadge);
      header.appendChild(copyBtn);

      pre.parentNode?.insertBefore(wrapper, pre);
      wrapper.appendChild(header);
      wrapper.appendChild(pre);
    });

    // Wrap tables in responsive overflow wrappers
    const tables = contentElement.querySelectorAll<HTMLElement>('table');
    tables.forEach((table) => {
      if (table.parentElement?.classList.contains('docs-table-wrapper')) {
        return;
      }
      const wrapper = document.createElement('div');
      wrapper.className = 'docs-table-wrapper';
      table.parentNode?.insertBefore(wrapper, table);
      wrapper.appendChild(table);
    });

    this.setupScrollSpy();
    this.cdr.markForCheck();
  }

  private handleContentClick = (event: MouseEvent): void => {
    const target = event.target as HTMLElement | null;
    const anchor = target?.closest('a') as HTMLAnchorElement | null;
    if (!anchor) {
      return;
    }

    const href = anchor.getAttribute('href');
    if (!href) {
      return;
    }

    if (href.startsWith('#') || href.startsWith('./#') || href.startsWith('/#') || href.includes('#')) {
      if (href.startsWith('http://') || href.startsWith('https://')) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      const hash = href.includes('#') ? href.split('#')[1] : '';
      if (hash) {
        this.scrollToSection(decodeURIComponent(hash));
      }
    }
  };

  private findTargetHeading(targetSlug: string): HTMLElement | null {
    if (!targetSlug) {
      return null;
    }

    const viewer = this.viewerContainer?.nativeElement;
    const root = viewer || document;
    const raw = targetSlug.trim();
    const clean = this.slugify(raw);

    // 1. Direct ID match
    let el = document.getElementById(raw) || document.getElementById(clean);
    if (el) return el;

    // 2. Exact data-doc-slug match
    el = root.querySelector(`[data-doc-slug="${raw}"]`) as HTMLElement | null;
    if (el) return el;

    // 3. Exact clean slug match
    el = root.querySelector(`[data-doc-clean-slug="${clean}"]`) as HTMLElement | null;
    if (el) return el;

    // 4. Original id match
    el = root.querySelector(`[data-doc-original-id="${raw}"]`) as HTMLElement | null;
    if (el) return el;

    // 5. Partial / suffix match on id (e.g. "authentication" in "doc-sec-3-authentication")
    el = root.querySelector(`[id$="-${clean}"]`) as HTMLElement | null;
    if (el) return el;

    // 6. Partial / suffix match on data-doc-slug
    el = root.querySelector(`[data-doc-slug$="-${clean}"]`) as HTMLElement | null;
    if (el) return el;

    // 7. Check headings text content
    const headings = root.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6');
    for (let i = 0; i < headings.length; i++) {
      const h = headings[i];
      const hText = h.textContent?.replace(/^#+\s*/, '').replace(/#$/, '').trim() || '';
      const hSlug = this.slugify(hText);
      if (hSlug === clean || hSlug.includes(clean) || clean.includes(hSlug)) {
        return h;
      }
    }

    // 8. Strip leading numeric prefixes (e.g., "1-authentication" -> "authentication")
    const withoutLeadingNum = clean.replace(/^\d+[-_.]*/, '');
    if (withoutLeadingNum && withoutLeadingNum !== clean) {
      for (let i = 0; i < headings.length; i++) {
        const h = headings[i];
        const hText = h.textContent?.replace(/^#+\s*/, '').replace(/#$/, '').trim() || '';
        const hSlug = this.slugify(hText);
        if (hSlug === withoutLeadingNum || hSlug.endsWith(`-${withoutLeadingNum}`)) {
          return h;
        }
      }
    }

    return null;
  }

  scrollToSection(slug: string): void {
    if (!slug) {
      return;
    }

    this.isMobileTocOpen = false;

    const target = this.findTargetHeading(slug);
    if (!target) {
      return;
    }

    const docSlug = target.getAttribute('data-doc-slug') || target.id || slug;
    this.activeSectionId = docSlug;

    const viewer = this.viewerContainer?.nativeElement;
    if (viewer && viewer.scrollHeight > viewer.clientHeight + 10) {
      const viewerRect = viewer.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const offset = targetRect.top - viewerRect.top + viewer.scrollTop - 14;

      viewer.scrollTo({ top: Math.max(0, offset), behavior: 'smooth' });
    } else {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    if (window.history && window.history.replaceState) {
      const currentUrl = window.location.pathname + window.location.search;
      window.history.replaceState(null, '', `${currentUrl}#${encodeURIComponent(slug)}`);
    }

    this.cdr.markForCheck();
  }

  scrollToTop(): void {
    const viewer = this.viewerContainer?.nativeElement;
    if (viewer && viewer.scrollHeight > viewer.clientHeight + 10) {
      viewer.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const main = document.querySelector('.layout-content');
      if (main) {
        main.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
    this.cdr.markForCheck();
  }

  toggleSidebar(): void {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
    this.cdr.markForCheck();
  }

  onSearchChange(query: string): void {
    const q = (query || '').trim().toLowerCase();
    this.searchQuery = query;

    if (!q) {
      this.filteredSections = [...this.sections];
    } else {
      this.filteredSections = this.sections.filter(
        (section) =>
          section.title.toLowerCase().includes(q) ||
          (section.path && section.path.toLowerCase().includes(q)) ||
          (section.method && section.method.toLowerCase().includes(q))
      );
    }
    this.cdr.markForCheck();
  }

  clearSearch(): void {
    this.searchQuery = '';
    this.filteredSections = [...this.sections];
    this.cdr.markForCheck();
  }

  copyDocs(): void {
    const content = this.apiDocs?.content?.trim();
    if (!content) {
      this.utilityService.showWarn(this.t('info.noContentToCopy', 'No API documentation is available to copy'));
      return;
    }

    this.copyText(
      content,
      this.t('info.docsCopied', 'API documentation copied to clipboard'),
      'Failed to copy API documentation'
    );
  }

  copySectionLink(slug: string): void {
    const url = `${window.location.origin}${window.location.pathname}#${slug}`;
    this.copyText(
      url,
      this.t('info.linkCopied', 'Section link copied to clipboard'),
      'Failed to copy link'
    );
  }

  downloadMarkdown(): void {
    const content = this.apiDocs?.content;
    if (!content?.trim()) {
      this.utilityService.showWarn(
        this.t('info.noDocsToDownload', 'No API documentation is available to download')
      );
      return;
    }

    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const rawFileName = this.apiDocs?.fileName || 'api-docs.md';
    const fileName = rawFileName.endsWith('.md') ? rawFileName : `${rawFileName}.md`;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    this.utilityService.showSuccess(
      this.t('info.mdDownloadSuccess', 'Markdown file downloaded successfully')
    );
  }

  downloadDocs(): void {
    if (!this.apiDocs?.content?.trim()) {
      this.utilityService.showWarn(
        this.t('info.noDocsToDownload', 'No API documentation is available to download')
      );
      return;
    }

    this.isDownloading = true;
    this.cdr.markForCheck();

    try {
      const blocks = this.markdownBlocks.length
        ? this.markdownBlocks
        : this.parseMarkdown(this.apiDocs.content);
      this.downloadPdf(blocks);
      this.utilityService.showSuccess(
        this.t('info.pdfSuccess', 'API documentation PDF downloaded successfully')
      );
    } catch {
      this.utilityService.showError(
        this.t('info.pdfError', 'Failed to generate API documentation PDF')
      );
    } finally {
      this.isDownloading = false;
      this.cdr.markForCheck();
    }
  }

  printDocs(): void {
    window.print();
  }

  private calculateStats(content: string): void {
    if (!content?.trim()) {
      this.wordCount = 0;
      this.estimatedMinutes = 1;
      this.totalEndpoints = 0;
      this.docTitle = '';
      return;
    }

    const words = content.trim().split(/\s+/).filter(Boolean);
    this.wordCount = words.length;
    this.estimatedMinutes = Math.max(1, Math.ceil(this.wordCount / 220));
    this.totalEndpoints = this.sections.filter((s) => !!s.method).length;

    const firstH1 = this.sections.find((s) => s.level === 1);
    this.docTitle = firstH1?.title || this.apiDocs?.fileName?.replace(/\.[^.]+$/, '') || 'API Documentation';
  }

  private extractSections(markdown: string): DocSection[] {
    if (!markdown?.trim()) {
      return [];
    }

    const lines = markdown.replace(/\r\n/g, '\n').split('\n');
    const sections: DocSection[] = [];
    const existingSlugs = new Set<string>();
    const methodRegex = /^(GET|POST|PUT|DELETE|PATCH|OPTIONS)\s+(.*)$/i;

    let inCodeBlock = false;

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();

      if (trimmed.startsWith('```')) {
        inCodeBlock = !inCodeBlock;
        continue;
      }
      if (inCodeBlock) {
        continue;
      }

      const headingMatch = trimmed.match(/^(#{1,4})\s+(.*)$/);
      if (!headingMatch) {
        continue;
      }

      const level = headingMatch[1].length;
      const rawTitle = headingMatch[2].trim();
      const cleanTitle = rawTitle.replace(/`([^`]+)`/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1');

      let method: DocSection['method'] = null;
      let path: string | undefined;

      const mMatch = cleanTitle.match(methodRegex);
      if (mMatch) {
        method = mMatch[1].toUpperCase() as DocSection['method'];
        path = mMatch[2].trim();
      }

      const baseSlug = `doc-sec-${sections.length}-${this.slugify(cleanTitle)}`;
      const slug = this.generateUniqueSlug(baseSlug, existingSlugs);

      sections.push({
        id: slug,
        slug,
        title: cleanTitle,
        level,
        method,
        path
      });
    }

    return sections;
  }

  private setupScrollSpy(): void {
    this.disconnectScrollSpy();

    const viewer = this.viewerContainer?.nativeElement;
    if (!viewer) {
      return;
    }

    const headings = viewer.querySelectorAll('h1[id], h2[id], h3[id], h4[id]');
    if (!headings.length) {
      return;
    }

    this.scrollObserver = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length > 0) {
          const top = visible.sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top
          )[0];
          if (top?.target?.id) {
            this.activeSectionId = top.target.id;
            this.cdr.markForCheck();
          }
        }
      },
      {
        root: viewer.scrollHeight > viewer.clientHeight + 10 ? viewer : null,
        rootMargin: '0px 0px -65% 0px',
        threshold: [0, 1]
      }
    );

    headings.forEach((h) => this.scrollObserver?.observe(h));
  }

  private disconnectScrollSpy(): void {
    if (this.scrollObserver) {
      this.scrollObserver.disconnect();
      this.scrollObserver = undefined;
    }
  }

  private slugify(text: string): string {
    const clean = text
      .toLowerCase()
      .replace(/<[^>]*>/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    return clean || 'item';
  }

  private generateUniqueSlug(base: string, existing: Set<string>): string {
    let slug = base;
    let counter = 1;
    while (existing.has(slug)) {
      slug = `${base}-${counter++}`;
    }
    existing.add(slug);
    return slug;
  }

  private copyText(text: string, successMessage: string, errorMessage: string): void {
    if (!text?.trim()) {
      this.utilityService.showWarn(
        this.t('info.noContentToCopy', 'No content is available to copy')
      );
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

  private parseMarkdown(markdown: string): MarkdownBlock[] {
    if (!markdown?.trim()) {
      return [];
    }

    const lines = markdown.replace(/\r\n/g, '\n').split('\n');
    const blocks: MarkdownBlock[] = [];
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
        blocks.push({ type: 'code', language, text: codeText, copyIndex: blocks.length });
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

    const renderTextLines = (
      lines: string[],
      lineHeight: number,
      fontStyle: 'normal' | 'bold' = 'normal'
    ) => {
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

  private stripInlineMarkdown(value: string): string {
    return value
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1 ($2)')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1');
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
