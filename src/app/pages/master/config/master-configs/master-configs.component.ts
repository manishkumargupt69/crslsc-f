import { TranslationService } from '@/core/i18n/translation.service';
// master/config/master-configs.component.ts
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TabViewModule } from 'primeng/tabview';
import { ActivatedRoute } from '@angular/router';

import { SystemLevelComponent } from '../system-level/system-level.component';
import { ConfigFormListComponent } from '../../../operations/config-form-list/config-form-list.component';
import { LanguageComponent } from '../language/language.component';
import { ProcessLevelComponent } from '../process-level/process-level.component';
import { FinancialYearComponent } from "../financial-year/financial-year.component";
import { ChargeHierarchyComponent } from '../charge-hierarchy/charge-hierarchy.component';
import { StatusManagementComponent } from '@/pages/masterData/configuration/status-management/status-management.component';
import { RoleBasedDataSecurityComponent } from '../role-based-data-security/role-based-data-security.component';
import { TransactionComponent } from '../transaction/transaction.component';
import { WorkEngineComponent } from '@/pages/masterData/configuration/work-engine/work-engine.component';
import { ChangeLogConfigurationComponent } from '../change-log-configuration/change-log-configuration.component';
import { AccessManagementTableComponent } from '../acess-management/access-management-table/access-management-table.component';
import { FormulaMasterListComponent } from '@/pages/masterData/configuration/formula-master/formula-master-list/formula-master-list.component';
import { AutoMailConfigComponent } from '../auto-mail-config/auto-mail-config.component';
import { SlaMasterComponent } from '../sla-master/sla-master.component';


interface MasterTab {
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
    TabViewModule,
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
    AutoMailConfigComponent,
    FormulaMasterListComponent,
    SlaMasterComponent
  ],
  templateUrl: './master-configs.component.html',
  styleUrl: './master-configs.component.scss'
})

export class MasterConfigsComponent {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  private route = inject(ActivatedRoute);

  activeTabIndex: number = 0;
  moduleName = '';
  componentName = '';

  // Define tabs array with translation keys for localized tab headers.
  masterTabs: MasterTab[] = [
    {
      title: 'System Parameters',
      titleKey: 'tabs.systemParameters',
      selector: 'system-level',
      component: SystemLevelComponent,
      loaded: false
    },
    {
      title: 'Form Visibility Rules',
      titleKey: 'tabs.formConfigs',
      selector: 'config-form',
      component: ConfigFormListComponent,
      loaded: false
    },
    {
      title: 'Language',
      titleKey: 'tabs.language',
      selector: 'language',
      component: LanguageComponent,
      loaded: false
    },
    {
      title: 'Module Parameters',
      titleKey: 'tabs.processParameters',
      selector: 'process-level',
      component: ProcessLevelComponent,
      loaded: false
    },
    {
      title: 'Financial Year',
      titleKey: 'tabs.financialYear',
      selector: 'financial-year',
      component: FinancialYearComponent,
      loaded: false
    },
    {
      title: 'Charge Hierarchy',
      titleKey: 'tabs.chargeHierarchy',
      selector: 'charge-hierarchy',
      component: ChargeHierarchyComponent,
      loaded: false
    },
    {
      title: 'Status Management',
      titleKey: 'tabs.statusManagement',
      selector: 'status-management',
      component: StatusManagementComponent,
      loaded: false
    },
    {
      title: 'Role Based Data Security',
      titleKey: 'tabs.roleBasedDataSecurity',
      selector: 'role-based-data-security',
      component: RoleBasedDataSecurityComponent,
      loaded: false
    },
    {
      title: 'Transaction',
      titleKey: 'tabs.transaction',
      selector: 'transaction',
      component: TransactionComponent,
      loaded: false
    },
    {
      title: 'Work Engine',
      titleKey: 'tabs.workEngine',
      selector: 'work-engine',
      component: WorkEngineComponent,
      loaded: false
    },
    {
      title: 'Change Log Configuration',
      titleKey: 'tabs.changeLogConfiguration',
      selector: 'change-log-configuration',
      component: ChangeLogConfigurationComponent,
      loaded: false
    },
    {
      title: 'Access',
      titleKey: 'tabs.access',
      selector: 'access-management-table',
      component: AccessManagementTableComponent,
      loaded: false
    },
    {
      title: 'Formula Master',
      titleKey: 'tabs.formulaMaster',
      selector: 'formula-master-list',
      component: FormulaMasterListComponent,
      loaded: false
    },
    {
      title: 'Auto Mail Config',
      titleKey: 'tabs.autoMailConfig',
      selector: 'auto-mail-config',
      component: AutoMailConfigComponent,
      loaded: false
    },
    {
      title: 'SLA Master',
      titleKey: 'tabs.slaMaster',
      selector: 'sla-master',
      component: SlaMasterComponent,
      loaded: false
    }
  ];

  ngOnInit(): void {
    this.route.queryParams.subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        this.moduleName = sessionStorage.getItem('currentModule') || 'Master';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
    });

    // Load saved tab index from localStorage or default to 0
    const savedTabIndex = localStorage.getItem('masterConfigActiveTab');
    this.activeTabIndex = savedTabIndex ? parseInt(savedTabIndex, 10) : 0;

    // Ensure index is valid
    if (this.activeTabIndex < 0 || this.activeTabIndex >= this.masterTabs.length) {
      this.activeTabIndex = 0;
    }

    // Load the active tab
    if (this.masterTabs.length > 0) {
      this.masterTabs[this.activeTabIndex].loaded = true;
    }
  }

  onTabChange(event: any) {

    const index = event.index;
    if (index >= 0 && index < this.masterTabs.length) {
      this.masterTabs[index].loaded = true;
      // Save active tab index to localStorage
      localStorage.setItem('masterConfigActiveTab', index.toString());
      this.activeTabIndex = index;
    }
  }
}




