import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MessageService, TreeNode } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { TreeModule } from 'primeng/tree';
import { catchError, forkJoin, of, Subject, takeUntil } from 'rxjs';
import { TABLE_SETTING_ENDPOINTS } from '@/apiEndPoint';
import { ApiClientService } from '@/core/api/api-client.service';
import { ConfigService } from '../../services/config.service';

@Component({
  selector: 'app-change-log-configuration',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, SelectModule, TreeModule, ButtonModule],
  templateUrl: './change-log-configuration.component.html',
  styleUrl: './change-log-configuration.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangeLogConfigurationComponent implements OnInit, OnDestroy {
  private readonly configService = inject(ConfigService);
  private readonly apiClient = inject(ApiClientService);
  private readonly messageService = inject(MessageService);
  private readonly fb = inject(FormBuilder);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();

  settingsTree: TreeNode[] = [];
  selectedSettings: TreeNode[] = [];
  tableOptions: Array<{ label: string; value: string }> = [];
  isLoadingTables = false;
  isLoadingTree = false;
  isSaving = false;

  form!: FormGroup;

  ngOnInit(): void {
    this.form = this.fb.group({
      table: [null, Validators.required],
    });

    this.loadTableOptions();

    this.form
      .get('table')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((tableName: string | null) => {
        if (tableName) {
          this.onTableSettingChange(tableName);
        } else {
          this.onReset();
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadTableOptions(): void {
    this.isLoadingTables = true;
    this.apiClient
      .post<any>(TABLE_SETTING_ENDPOINTS.SEARCH, {
        page: 1,
        limit: 1000,
        select: { tableName: true },
        sortBy: 'tableName',
        sortOrder: 'asc',
      })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.isLoadingTables = false;
          const data = res?.data?.data || [];
          const uniqueTables = Array.from(new Set(data.map((item: any) => item.tableName))).filter(
            Boolean,
          ) as string[];
          this.tableOptions = uniqueTables.map((t) => ({ label: t, value: t }));
          this.cdr.markForCheck();
        },
        error: () => {
          this.isLoadingTables = false;
          this.tableOptions = [];
          this.cdr.markForCheck();
        },
      });
  }

  onReset(): void {
    this.settingsTree = [];
    this.selectedSettings = [];
    this.cdr.markForCheck();
  }

  onTableSettingChange(tableName: string): void {
    if (!tableName) {
      this.onReset();
      return;
    }

    this.isLoadingTree = true;
    const effectivePayload = { tableName };
    const configPayload = { filters: { tableName } };

    forkJoin([
      this.configService.getEffectiveTableSettings(effectivePayload),
      this.configService.getConfig(configPayload),
    ])
      .pipe(
        catchError(() => {
          this.isLoadingTree = false;
          this.onReset();
          return of([null, null]);
        }),
        takeUntil(this.destroy$),
      )
      .subscribe(([eff, conf]: any) => {
        this.isLoadingTree = false;
        const settings = eff?.data?.settings ?? [];
        const logFields = this.extractLogFields(conf?.data);
        this.settingsTree = this.buildSettingsTree(settings);
        this.selectedSettings = this.mapLogFieldsToTree(this.settingsTree, logFields);
        this.cdr.markForCheck();
      });
  }

  private extractLogFields(data: any): any[] {
    if (!data) return [];
    if (Array.isArray(data)) return data[0]?.logFields || [];
    if (Array.isArray(data?.data)) return data.data[0]?.logFields || [];
    if (Array.isArray(data?.items)) return data.items[0]?.logFields || [];
    if (Array.isArray(data?.logFields)) return data.logFields;
    return [];
  }

  private buildSettingsTree(settings: any[]): TreeNode[] {
    return settings.map((item) => ({
      label: item.headerName,
      key: item.field,
      data: item,
      children:
        item.isNested && item.nestedHeaders?.length
          ? this.buildSettingsTree(item.nestedHeaders)
          : [],
    }));
  }

  private mapLogFieldsToTree(tree: TreeNode[], logFields: any[]): TreeNode[] {
    const selected: TreeNode[] = [];
    const logFieldMap = logFields.reduce((acc: any, f: any) => {
      acc[f.field] = f;
      return acc;
    }, {});

    const traverse = (node: TreeNode) => {
      const saved = logFieldMap[node.data.field];
      if (saved && !node.children?.length) {
        selected.push(node);
      }
      if (node.children?.length) {
        const savedChildren = saved?.nestedHeaders?.map((c: any) => c.field) || [];
        node.children.forEach((child) => {
          if (savedChildren.includes(child.data.field)) selected.push(child);
        });
        const allChildrenSelected = node.children.every((child) => selected.includes(child));
        if (allChildrenSelected && savedChildren.length > 0) {
          selected.push(node);
        }
      }
      node.children?.forEach((child) => traverse(child));
    };

    tree.forEach((n) => traverse(n));
    return selected;
  }

  onNodeSelect(event: any): void {
    this.toggleChildNodes(event.node, true);
    this.cdr.markForCheck();
  }

  onNodeUnselect(event: any): void {
    this.toggleChildNodes(event.node, false);
    this.cdr.markForCheck();
  }

  private toggleChildNodes(node: TreeNode, state: boolean): void {
    node.children?.forEach((child) => {
      const exists = this.selectedSettings.includes(child);
      if (state && !exists) this.selectedSettings = [...this.selectedSettings, child];
      if (!state && exists) this.selectedSettings = this.selectedSettings.filter((n) => n !== child);
      this.toggleChildNodes(child, state);
    });
  }

  private buildLogFields(nodes: TreeNode[]): any[] {
    return nodes.flatMap((node) => {
      const isTicked = this.selectedSettings.includes(node);

      if (node.children?.length) {
        const selectedChildren = node.children.filter((c) => this.selectedSettings.includes(c));
        if (!selectedChildren.length) return [];

        return {
          field: node.data.field,
          headerName: node.data.headerName,
          isNested: true,
          nestedHeaders: selectedChildren.map((c) => ({
            field: c.data.field,
            headerName: c.data.headerName,
          })),
        };
      }
      return isTicked
        ? { field: node.data.field, headerName: node.data.headerName, isNested: false }
        : [];
    });
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const tableName = this.form.get('table')?.value;
    const logFields = this.buildLogFields(this.settingsTree);
    const payload = { tableName, logFields };

    this.isSaving = true;
    this.configService
      .addConfig(payload)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.isSaving = false;
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: res?.message || 'Change log configuration saved successfully',
          });
          this.form.reset();
          this.onReset();
          this.cdr.markForCheck();
        },
        error: (err: any) => {
          this.isSaving = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.message || 'Failed to save change log configuration',
          });
          this.cdr.markForCheck();
        },
      });
  }
}
