import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  OnDestroy,
  OnInit,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TabsModule } from 'primeng/tabs';
import { Subject, takeUntil } from 'rxjs';
import { TranslationService } from '@/core/i18n/translation.service';
import { AccessManagementTableComponent } from '../tabs/access-management/access-management-table.component';
import { AutoMailConfigComponent } from '../tabs/auto-mail-config/auto-mail-config.component';
import { ChangeLogConfigurationComponent } from '../tabs/change-log-configuration/change-log-configuration.component';
import { ChargeHierarchyComponent } from '../tabs/charge-hierarchy/charge-hierarchy.component';
import { ConfigFormListComponent } from '../tabs/config-form/config-form-list.component';
import { FinancialYearComponent } from '../tabs/financial-year/financial-year.component';
import { FormulaMasterListComponent } from '../tabs/formula-master/formula-master-list.component';
import { LanguageComponent } from '../tabs/language/language.component';
import { ProcessLevelComponent } from '../tabs/process-level/process-level.component';
import { RoleBasedDataSecurityComponent } from '../tabs/role-based-data-security/role-based-data-security.component';
import { SlaMasterComponent } from '../tabs/sla-master/sla-master.component';
import { StatusManagementComponent } from '../tabs/status-management/status-management.component';
import { SystemLevelComponent } from '../tabs/system-level/system-level.component';
import { TransactionComponent } from '../tabs/transaction/transaction.component';
import { WorkEngineComponent } from '../tabs/work-engine/work-engine.component';

export interface MasterTab {
  title: string;
  titleKey: string;
  selector: string;
  component: any;
  loaded?: boolean;
}

@Component({
  selector: 'app-master-configs',
  standalone: true,
  imports: [
    CommonModule,
    TabsModule,
    SystemLevelComponent,
    ConfigFormListComponent,
    LanguageComponent,
    ProcessLevelComponent,
    FinancialYearComponent,
    ChargeHierarchyComponent,
    StatusManagementComponent,
    RoleBasedDataSecurityComponent,
    TransactionComponent,
    WorkEngineComponent,
    ChangeLogConfigurationComponent,
    AccessManagementTableComponent,
    FormulaMasterListComponent,
    AutoMailConfigComponent,
    SlaMasterComponent,
  ],
  templateUrl: './master-configs.component.html',
  styleUrl: './master-configs.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MasterConfigsComponent implements OnInit, OnDestroy {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private readonly route = inject(ActivatedRoute);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroy$ = new Subject<void>();

  activeTab: string = 'system-level';
  moduleName = '';
  componentName = '';

  masterTabs: MasterTab[] = [
    {
      title: 'System Parameters',
      titleKey: 'tabs.systemParameters',
      selector: 'system-level',
      component: SystemLevelComponent,
      loaded: false,
    },
    {
      title: 'Form Visibility Rules',
      titleKey: 'tabs.formConfigs',
      selector: 'config-form',
      component: ConfigFormListComponent,
      loaded: false,
    },
    {
      title: 'Language',
      titleKey: 'tabs.language',
      selector: 'language',
      component: LanguageComponent,
      loaded: false,
    },
    {
      title: 'Module Parameters',
      titleKey: 'tabs.processParameters',
      selector: 'process-level',
      component: ProcessLevelComponent,
      loaded: false,
    },
    {
      title: 'Financial Year',
      titleKey: 'tabs.financialYear',
      selector: 'financial-year',
      component: FinancialYearComponent,
      loaded: false,
    },
    {
      title: 'Charge Hierarchy',
      titleKey: 'tabs.chargeHierarchy',
      selector: 'charge-hierarchy',
      component: ChargeHierarchyComponent,
      loaded: false,
    },
    {
      title: 'Status Management',
      titleKey: 'tabs.statusManagement',
      selector: 'status-management',
      component: StatusManagementComponent,
      loaded: false,
    },
    {
      title: 'Role Based Data Security',
      titleKey: 'tabs.roleBasedDataSecurity',
      selector: 'role-based-data-security',
      component: RoleBasedDataSecurityComponent,
      loaded: false,
    },
    {
      title: 'Transaction',
      titleKey: 'tabs.transaction',
      selector: 'transaction',
      component: TransactionComponent,
      loaded: false,
    },
    {
      title: 'Work Engine',
      titleKey: 'tabs.workEngine',
      selector: 'work-engine',
      component: WorkEngineComponent,
      loaded: false,
    },
    {
      title: 'Change Log Configuration',
      titleKey: 'tabs.changeLogConfiguration',
      selector: 'change-log-configuration',
      component: ChangeLogConfigurationComponent,
      loaded: false,
    },
    {
      title: 'Access',
      titleKey: 'tabs.access',
      selector: 'access-management-table',
      component: AccessManagementTableComponent,
      loaded: false,
    },
    {
      title: 'Formula Master',
      titleKey: 'tabs.formulaMaster',
      selector: 'formula-master-list',
      component: FormulaMasterListComponent,
      loaded: false,
    },
    {
      title: 'Auto Mail Config',
      titleKey: 'tabs.autoMailConfig',
      selector: 'auto-mail-config',
      component: AutoMailConfigComponent,
      loaded: false,
    },
    {
      title: 'SLA Master',
      titleKey: 'tabs.slaMaster',
      selector: 'sla-master',
      component: SlaMasterComponent,
      loaded: false,
    },
  ];

  ngOnInit(): void {
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || 'Master';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }

      if (params['tab']) {
        const found = this.masterTabs.find((t) => t.selector === params['tab']);
        if (found) {
          this.activeTab = found.selector;
          found.loaded = true;
          localStorage.setItem('masterConfigActiveTab', found.selector);
          this.cdr.markForCheck();
        }
      }
    });

    const savedTab = localStorage.getItem('masterConfigActiveTab');
    if (!this.route.snapshot.queryParams['tab'] && savedTab) {
      const found = this.masterTabs.find((t) => t.selector === savedTab);
      if (found) {
        this.activeTab = found.selector;
      }
    }

    const currentTab = this.masterTabs.find((t) => t.selector === this.activeTab);
    if (currentTab) {
      currentTab.loaded = true;
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onTabChange(tabSelector: any): void {
    const selector = typeof tabSelector === 'string' ? tabSelector : tabSelector?.value;
    const tab = this.masterTabs.find((t) => t.selector === selector);
    if (tab) {
      tab.loaded = true;
      localStorage.setItem('masterConfigActiveTab', selector);
      this.activeTab = selector;
      this.cdr.markForCheck();
    }
  }
}
