import { TranslationService } from '@/core/i18n/translation.service';
import { environment } from 'src/environment/environment';

import { CommonFunctionService } from '@/shared/services/common-function.service';
import { Component, Input, Output, EventEmitter, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, AfterViewInit, OnDestroy, ElementRef, Renderer2, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormGroup, FormBuilder, Validators, FormControl, FormsModule } from '@angular/forms';
import { CommonModule, JsonPipe, NgClass, NgIf } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';

import { DropdownModule } from 'primeng/dropdown';

import { ButtonModule } from 'primeng/button';
// import { FormErrorPipe } from '../form-error.pipe';
// import { InputTransformDirective } from '../directives/input-transform.directive';

import { AbstractControl, ValidationErrors } from '@angular/forms';
import { ButtonGroupModule } from 'primeng/buttongroup';
import { TreeModule } from 'primeng/tree';
import { MultiSelectModule } from 'primeng/multiselect';
import { CheckboxModule } from 'primeng/checkbox';
import { TreeNode } from 'primeng/api';
import { UtilityService } from '@/layout/service/utility.service';
import { HttpHeaders } from '@angular/common/http';
import { GlobalService } from '../global.service';

@Component({
  selector: 'app-role-menu-mapping',
  imports: [CommonModule, ReactiveFormsModule, TreeModule, FormsModule,
    DropdownModule,
    ButtonModule
    , ButtonGroupModule,
    TreeModule,
    MultiSelectModule, CheckboxModule, NgIf],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './role-menu-mapping.component.html',
  styleUrls: ['./role-menu-mapping.component.scss']
})

export class RoleMenuMappingComponent {
  readonly translationService = inject(TranslationService);
  readonly t = this.translationService.translate.bind(this.translationService);
  @Input() embedMode: boolean = false;
  @Input() selectedRoleId: number | string | null = null;
  @Input() selectedClientId: any = null;
  @Input() selectedClient: any = null;
  @Input() isClientAddPage: boolean = false;
  @Output() payloadSelected = new EventEmitter<any>();
  @Output() cancel = new EventEmitter<void>();
  endpoints = {
    quickRole: 'role/search-role',
  };

  moduleName = '';
  componentName = '';
  roleOptions: { roleName: string; id: number; displayLabel: string }[] = [];
  treeStructure: TreeNode[] = [];  // Avoid undefined error
  selectedNodes: any[] = [];
  private selectedNodeKeySet = new Set<string | number>();
  private nodeLookup = new Map<string | number, TreeNode>();
  private actionOptionsCache = new Map<string, { label: string; value: string }[]>();
  private parentSelectedCache = new Map<string | number, boolean>();
  private layoutContentEl: HTMLElement | null = null;
  private previousLayoutOverflow: string | null = null;
  form!: FormGroup;
  clientId: any = null;
  showRoleDropdown: boolean = false;



  constructor(
    private cdr: ChangeDetectorRef,
    private commonFunctionService: CommonFunctionService,
    private route: ActivatedRoute,
    private globalService: GlobalService,
    private fb: FormBuilder,
    private router: Router,
    private utilityService: UtilityService,
    private hostElementRef: ElementRef<HTMLElement>,
    private renderer: Renderer2,
  ) { this.clientId = this.commonFunctionService.getCurrentUserClientId(); }

  ngOnInit(): void {
    // First try to get from query params
    this.route.queryParams.subscribe((params: any) => {
      if (params['moduleName'] && params['componentName']) {
        this.moduleName = params['moduleName'];
        this.componentName = params['componentName'];
        // Store in session storage for persistence
        sessionStorage.setItem('currentModule', this.moduleName);
        sessionStorage.setItem('currentComponent', this.componentName);
      } else {
        // If no query params, try to get from session storage
        this.moduleName = sessionStorage.getItem('currentModule') || '';
        this.componentName = sessionStorage.getItem('currentComponent') || '';
      }
      this.getRoles();
      if (this.clientId === 1000 || this.commonFunctionService.isCurrentUserClientAdmin()) {
        this.showRoleDropdown = true;
      } else {
        this.showRoleDropdown = false;
      }
    });

    this.form = this.fb.group({
      mapcontrole: [null, Validators.required]
    });

    this.form.get('mapcontrole')?.valueChanges.subscribe((selectedRoleId: number) => {
      if (selectedRoleId) {
        this.getRoleComponentMap(selectedRoleId);
      }
    });
  }

  ngAfterViewInit(): void {
    const layoutContent = this.hostElementRef.nativeElement.closest('.layout-content') as HTMLElement | null;
    if (!layoutContent) return;

    this.layoutContentEl = layoutContent;
    this.previousLayoutOverflow = layoutContent.style.overflow || null;
    this.renderer.setStyle(layoutContent, 'overflow', 'hidden');
  }

  ngOnDestroy(): void {
    if (!this.layoutContentEl) return;

    if (this.previousLayoutOverflow) {
      this.renderer.setStyle(this.layoutContentEl, 'overflow', this.previousLayoutOverflow);
    } else {
      this.renderer.removeStyle(this.layoutContentEl, 'overflow');
    }
  }

  getRoles(searchTerm: string = '') {
    let payload: any = {
      sortBy: 'roleName', sortOrder: 'asc', filters: {
      }, include: { company: { select: { name: true } } }
    };

    if (this.selectedRoleId) {
      payload.filters.id = this.selectedRoleId;
    } else {
      payload.filters.clientId = this.commonFunctionService.getCurrentUserClientId();
      if (this.commonFunctionService.getCurrentUserClientId() === 1000 && !this.isClientAddPage) {
        payload.filters.roleName = "Super Admin";
      } else if (this.commonFunctionService.getCurrentUserClientId() === 1000 && this.isClientAddPage) {
        payload.filters.roleName = "Client Admin";
      }
    }

    if (searchTerm) {
      payload.filters.roleName = { contains: searchTerm, mode: 'insensitive' };
    }

    let headers = new HttpHeaders();
    if (this.selectedClient?.id) {
      headers = headers.set('company', this.selectedClient.id);
    }

    this.globalService.getRole(payload, headers).subscribe((res: any) => {
      this.roleOptions = (res?.data?.data || []).map((r: any) => ({
        ...r,
        displayLabel: r.company?.name ? `${r.roleName} (${r.company.name})` : r.roleName
      }));

      if (this.embedMode && this.roleOptions.length) {
        const matchedRole = this.selectedRoleId != null
          ? this.roleOptions.find((role) => String(role.id) === String(this.selectedRoleId))
          : null;
        const prefilledRoleId = matchedRole?.id ?? this.roleOptions[0].id;
        this.form.get('mapcontrole')?.setValue(prefilledRoleId);
      }

      this.cdr.markForCheck();
    });
  }

  onRoleDropdownTypeahead(event: any) {
    const searchTerm = event?.filter ?? '';
    if (searchTerm.length >= 2) {
      this.getRoles(searchTerm);
    }
  }
  isParentSelected(node: TreeNode): boolean {
    if (node?.key !== undefined && this.parentSelectedCache.has(node.key)) {
      return this.parentSelectedCache.get(node.key) ?? false;
    }

    let current = node.parent;
    while (current) {
      if (this.isNodeSelected(current)) {
        if (node?.key !== undefined) {
          this.parentSelectedCache.set(node.key, true);
        }
        return true;
      }
      current = current.parent;
    }

    if (node?.key !== undefined) {
      this.parentSelectedCache.set(node.key, false);
    }
    return false;
  }

  hasSelectedChildren(node: TreeNode): boolean {
    if (!node.children?.length) return false;
    return node.children.some(child => this.isNodeSelected(child));
  }

  isCheckboxDisabled(node: TreeNode): boolean {
    return false;
  }
  getRoleComponentMap(selectedRoleId: number) {
    this.globalService.getRoleComponentMap(selectedRoleId).subscribe((res: any) => {
      const rawData = res?.data;
      this.nodeLookup.clear();
      this.actionOptionsCache.clear();
      this.parentSelectedCache.clear();
      this.treeStructure = this.transformToTreeNodes(rawData);
      this.selectedNodes = [];
      this.selectedNodeKeySet.clear();
      this.setSelectedNodes(this.treeStructure);
      this.cdr.detectChanges();
    });
  }
  onNodeClick(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
  }

  onCheckboxChange(node: TreeNode, checked: boolean, originalEvent?: Event): void {
    originalEvent?.preventDefault();
    originalEvent?.stopPropagation();
    this.handleCheckboxSelection(node, checked);
  }

  isNodeChecked(node: TreeNode): boolean {
    return this.isNodeSelected(node);
  }

  isAllSelected(): boolean {
    if (!this.treeStructure?.length) {
      return false;
    }

    return this.treeStructure.every(
      (node) => this.isNodeFullySelected(node) && this.areAllDescendantsFullySelected(node)
    );
  }

  onSelectAllChange(checked: boolean): void {
    for (const root of this.treeStructure) {
      this.applySelection(root, checked, true, true);
    }

    if (!checked) {
      this.selectedNodeKeySet.clear();
    }

    this.syncSelectedNodesFromSet();
  }

  // Handle checkbox selection with manual parent-child propagation
  handleCheckboxSelection(node: TreeNode, isSelected: boolean) {
    if (isSelected) {
      const forceAllActions = !!node.children?.length;
      this.applySelection(node, true, true, forceAllActions);
      this.updateAncestorsFrom(node);
    } else {
      this.applySelection(node, false, false, false);
      this.updateAncestorsFrom(node);
    }

    this.syncSelectedNodesFromSet();
  }

  transformToTreeNodes(data: any[]): TreeNode[] {
    return data.map((item) => this.mapNode(item));
  }

  mapNode(item: any, parent?: TreeNode): TreeNode {
    const rawActions = Array.isArray(item.availableActions) ? [...item.availableActions] : [];
    if (rawActions.length > 0 && !rawActions.includes('delete')) {
      rawActions.push('delete');
    }
    const node: TreeNode = {
      label: item.componentName,
      key: item.id,
      icon: item.icon,
      data: { ...item, availableActions: rawActions },
      selectable: true,
      expanded: true,
      parent,
      children: []
    };
    if (item.children?.length) {
      node.children = item.children.map((child: any) => this.mapNode(child, node));
    }
    if (node.key !== undefined) {
      this.nodeLookup.set(node.key, node);
    }
    return node;
  }
  setSelectedNodes(nodes: TreeNode[]) {
    this.selectedNodes = [];
    this.selectedNodeKeySet.clear();
    this.parentSelectedCache.clear();
    const collectSelected = (tree: TreeNode[]) => {
      for (let node of tree) {
        const currentHasAccess = node?.data?.hasAccess;
        if (currentHasAccess) {
          this.selectNode(node);
          node.data.hasAccess = true;
          node.data.assignedActions = Array.isArray(node.data.assignedActions) ? [...node.data.assignedActions] : [];
        } else if (node?.data) {
          node.data.hasAccess = false;
          node.data.assignedActions = Array.isArray(node.data.assignedActions) ? [...node.data.assignedActions] : [];
          this.deselectNode(node);
        } else {
          this.deselectNode(node);
        }
        if (node.children?.length) collectSelected(node.children);
      }
    };
    collectSelected(nodes);
    this.normalizeSelectedParentBranches(nodes);
    this.syncSelectedNodesFromSet();
  }

  private addChildrenForVisualFeedback(parentNode: TreeNode) {
    const addChildren = (node: TreeNode) => {
      this.selectNode(node);
      if (node.children?.length) {
        node.children.forEach(addChildren);
      }
    };

    if (parentNode.children?.length) {
      parentNode.children.forEach(addChildren);
    }
  }

  getActionOptions(actions: string[]): { label: string; value: string }[] {
    const cacheKey = actions.join('|');
    const cached = this.actionOptionsCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const mapped = actions.map(action => ({ label: action, value: action }));
    this.actionOptionsCache.set(cacheKey, mapped);
    return mapped;
  }
  onReset(): void {
    this.form.get('mapcontrole')?.setValue(null); // Clear dropdown
    this.treeStructure = [];                      // Clear tree
    this.selectedNodes = [];                      // Clear selection
    this.selectedNodeKeySet.clear();
    this.nodeLookup.clear();
    this.actionOptionsCache.clear();
    this.parentSelectedCache.clear();
    this.cdr.markForCheck();
  }
  submitForm() {
    const components = this.buildPayloadComponents(this.treeStructure);

    const payload = {
      roleId: this.form.get('mapcontrole')?.value,
      components
    };

    if (!payload.roleId) {
      this.utilityService.showWarn(this.t('errorMessages.pleaseSelectRole', 'Please select a role.'));
      return;
    }

    if (!components.length) {
      this.utilityService.showWarn(this.t('errorMessages.selectAtLeastOneMenuItem', 'Please select at least one menu item.'));
      return;
    }

    if (this.embedMode) {
      this.payloadSelected.emit(payload);
      return;
    }

    // Call your service here
    this.globalService.saveRoleComponentMap(payload).subscribe({
      next: () => {
        this.router.navigate(['/dashboards/analytics']);
      }
    });
  }

  onCancel(): void {
    if (this.embedMode) {
      this.cancel.emit();
    }
  }

  private isNodeSelected(node: TreeNode): boolean {
    return node?.key !== undefined && this.selectedNodeKeySet.has(node.key);
  }

  private selectNode(node: TreeNode): void {
    if (node?.key === undefined || this.selectedNodeKeySet.has(node.key)) {
      return;
    }

    this.selectedNodeKeySet.add(node.key);
    this.nodeLookup.set(node.key, node);
  }

  private deselectNode(node: TreeNode): void {
    if (node?.key === undefined || !this.selectedNodeKeySet.has(node.key)) {
      return;
    }

    this.selectedNodeKeySet.delete(node.key);
  }

  private syncSelectedNodesFromSet(): void {
    this.parentSelectedCache.clear();
    this.selectedNodes = Array.from(this.selectedNodeKeySet)
      .map((key) => this.nodeLookup.get(key))
      .filter((node): node is TreeNode => !!node);
    this.cdr.markForCheck();
  }

  private applySelection(node: TreeNode, selected: boolean, prefillFromAvailable: boolean, forceAllActions: boolean): void {
    if (selected) {
      this.selectNode(node);
      if (node.data) {
        node.data.hasAccess = true;
        if (forceAllActions) {
          this.setAllAvailableActions(node);
        } else {
          this.ensureAssignedActions(node, prefillFromAvailable);
        }
      }
    } else {
      this.deselectNode(node);
      if (node.data) {
        node.data.hasAccess = false;
        node.data.assignedActions = [];
      }
    }

    if (node.children?.length) {
      for (const child of node.children) {
        this.applySelection(child, selected, prefillFromAvailable, forceAllActions);
      }
    }
  }

  private setAllAvailableActions(node: TreeNode): void {
    if (!node.data) return;
    const availableActions = Array.isArray(node.data.availableActions) ? [...node.data.availableActions] : [];
    node.data.assignedActions = availableActions;
  }

  private ensureAssignedActions(node: TreeNode, prefillFromAvailable: boolean): void {
    if (!node.data) return;
    const currentActions = Array.isArray(node.data.assignedActions) ? [...node.data.assignedActions] : [];
    if (currentActions.length > 0 || !prefillFromAvailable) {
      node.data.assignedActions = currentActions;
      return;
    }

    const availableActions = Array.isArray(node.data.availableActions) ? [...node.data.availableActions] : [];
    node.data.assignedActions = availableActions;
  }

  onActionsChange(node: TreeNode): void {
    if (!node?.data) return;
    const available = new Set<string>(Array.isArray(node.data.availableActions) ? node.data.availableActions : []);
    const selectedActions = Array.isArray(node.data.assignedActions) ? node.data.assignedActions : [];
    node.data.assignedActions = selectedActions.filter((action: string) => available.has(action));

    if (this.isNodeSelected(node) && node.children?.length) {
      this.syncDescendantActionsToNode(node);
    }

    this.updateAncestorsFrom(node);
    this.syncSelectedNodesFromSet();
  }

  private updateAncestorsFrom(node: TreeNode): void {
    let current = node.parent;
    while (current) {
      const shouldBeSelected = this.areAllDescendantsFullySelected(current);
      if (shouldBeSelected) {
        this.selectNode(current);
        if (current.data) {
          current.data.hasAccess = true;
          this.ensureAssignedActions(current, true);
        }
      } else {
        this.deselectNode(current);
        if (current.data) {
          current.data.hasAccess = false;
          current.data.assignedActions = [];
        }
      }
      current = current.parent;
    }
  }

  private areAllDescendantsFullySelected(node: TreeNode): boolean {
    if (!node.children?.length) {
      return true;
    }

    return node.children.every((child) => this.isNodeFullySelected(child) && this.areAllDescendantsFullySelected(child));
  }

  private isNodeFullySelected(node: TreeNode): boolean {
    if (!this.isNodeSelected(node)) {
      return false;
    }

    const available = Array.isArray(node.data?.availableActions) ? node.data.availableActions : [];
    const assigned = Array.isArray(node.data?.assignedActions) ? node.data.assignedActions : [];
    if (!available.length) {
      return true;
    }

    const availableSet = new Set(available);
    const assignedSet = new Set(assigned);
    if (assignedSet.size !== availableSet.size) {
      return false;
    }

    for (const action of availableSet) {
      if (!assignedSet.has(action)) {
        return false;
      }
    }

    return true;
  }

  private buildPayloadComponents(nodes: TreeNode[]): { componentId: string | number; actions: string[] }[] {
    const components: { componentId: string | number; actions: string[] }[] = [];

    const walk = (tree: TreeNode[], hasSelectedAncestor: boolean) => {
      for (const node of tree) {
        const nodeSelected = this.isNodeSelected(node);
        const shouldEmitNode = nodeSelected && !hasSelectedAncestor && node.key !== undefined;

        if (shouldEmitNode) {
          components.push({
            componentId: node.key as string | number,
            actions: Array.isArray(node.data?.assignedActions) ? [...node.data.assignedActions] : []
          });
          continue;
        }

        if (node.children?.length) {
          walk(node.children, hasSelectedAncestor || nodeSelected);
        }
      }
    };

    walk(nodes, false);

    return components;
  }

  private normalizeSelectedParentBranches(nodes: TreeNode[]): void {
    const traverse = (tree: TreeNode[]) => {
      for (const node of tree) {
        if (this.isNodeSelected(node) && node.children?.length) {
          this.enforceFullAccessSubtree(node);
        }
        if (node.children?.length) {
          traverse(node.children);
        }
      }
    };

    traverse(nodes);
  }

  private enforceFullAccessSubtree(node: TreeNode): void {
    this.selectNode(node);
    if (node.data) {
      node.data.hasAccess = true;
      this.setAllAvailableActions(node);
    }

    if (node.children?.length) {
      for (const child of node.children) {
        this.enforceFullAccessSubtree(child);
      }
    }
  }

  private syncDescendantActionsToNode(node: TreeNode): void {
    const parentActions = Array.isArray(node.data?.assignedActions) ? node.data.assignedActions : [];
    const applyToChildren = (children: TreeNode[]) => {
      for (const child of children) {
        this.selectNode(child);
        if (child.data) {
          child.data.hasAccess = true;
          child.data.assignedActions = this.projectActionsToNode(parentActions, child);
        }
        if (child.children?.length) {
          applyToChildren(child.children);
        }
      }
    };

    if (node.children?.length) {
      applyToChildren(node.children);
    }
  }

  private projectActionsToNode(sourceActions: string[], targetNode: TreeNode): string[] {
    const allowed = new Set<string>(Array.isArray(targetNode.data?.availableActions) ? targetNode.data.availableActions : []);
    return sourceActions.filter((action) => allowed.has(action));
  }

}