import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService, TreeNode } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { MultiSelectModule } from 'primeng/multiselect';
import { SelectModule } from 'primeng/select';
import { TreeModule, TreeNodeSelectEvent, TreeNodeUnSelectEvent } from 'primeng/tree';
import { TranslatePipe, TranslationService } from '@/core/i18n';
import { CommonFunctionService, RoleManagementService } from '@/core/services';
import { SessionStore } from '@/core/session';
import { ROUTE_ENDPOINTS } from '@/routeEndPoint';
import {
  RoleComponentNodeItem,
  RoleMenuMappingComponentPayload,
  RoleMenuMappingPayload,
  RoleOption,
} from './role-menu-mapping.models';
import { RoleMenuMappingService } from './role-menu-mapping.service';

/**
 * Role Menu Mapping Component.
 * Implements the TMS permission-tree mapping workflow:
 * - Standalone permission editor & embedded dialog mode (e.g. inside Client Master).
 * - Multi-level hierarchical PrimeNG tree with access checkboxes and per-node action multi-select.
 * - Strict checkbox and action propagation across parent/descendant branches.
 * - Compact payload generation where selected parent branches compact the output.
 */
@Component({
  selector: 'app-role-menu-mapping',
  standalone: true,
  imports: [
    FormsModule,
    ReactiveFormsModule,
    SelectModule,
    TreeModule,
    MultiSelectModule,
    ButtonModule,
    TranslatePipe,
  ],
  templateUrl: './role-menu-mapping.component.html',
  styleUrl: './role-menu-mapping.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RoleMenuMappingComponent implements OnInit {
  private readonly roleMenuMappingService = inject(RoleMenuMappingService);
  private readonly commonFunctionService = inject(CommonFunctionService);
  private readonly translationService = inject(TranslationService);
  private readonly messageService = inject(MessageService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sessionStore = inject(SessionStore);
  private readonly roleManagementService = inject(RoleManagementService);

  // ── Inputs (Embedding Contract) ─────────────────────────────────────────────
  readonly embedMode = input<boolean>(false);
  readonly selectedRoleId = input<string | number | null>(null);
  readonly selectedClientId = input<string | number | null>(null);
  readonly selectedClient = input<any>(null);
  readonly isClientAddPage = input<boolean>(false);

  // ── Outputs (Embedding Contract) ────────────────────────────────────────────
  readonly payloadSelected = output<RoleMenuMappingPayload>();
  readonly cancel = output<void>();

  // ── Reactive Signals & State ────────────────────────────────────────────────
  readonly roleControl = new FormControl<string | number | null>(null, [Validators.required]);
  readonly roleOptions = signal<RoleOption[]>([]);
  readonly treeNodes = signal<TreeNode[]>([]);
  readonly selectedNodes = signal<TreeNode[]>([]);
  readonly isLoadingRoles = signal<boolean>(false);
  readonly isLoadingTree = signal<boolean>(false);
  readonly isSubmitting = signal<boolean>(false);
  readonly showRoleDropdown = signal<boolean>(true);

  // ── Internal Lookups & Caches ───────────────────────────────────────────────
  private readonly selectedNodeKeySet = new Set<string>();
  private readonly nodeLookup = new Map<string, TreeNode>();
  private readonly parentLookup = new Map<string, TreeNode>();
  private readonly actionOptionsCache = new Map<string, Array<{ label: string; value: string }>>();
  private readonly parentSelectedCache = new Map<string, boolean>();

  readonly currentClientId = computed(() => this.getEffectiveClientId());

  // ── Client & Privileged User Identification (CLSRC Verified Contract) ──────

  getEffectiveClientId(): number | string | null {
    const inputId = this.selectedClientId();
    if (inputId !== null && inputId !== undefined && inputId !== '') {
      const num = Number(inputId);
      return !isNaN(num) ? num : inputId;
    }

    const currentId = this.commonFunctionService.getCurrentUserClientId() ?? this.sessionStore.clientId();
    if (currentId !== null && currentId !== undefined && currentId !== '') {
      const num = Number(currentId);
      return !isNaN(num) ? num : currentId;
    }

    return null;
  }

  isSuperAdminUser(): boolean {
    const user = this.sessionStore.user();
    const activeRole = this.sessionStore.activeRole();
    if (
      user?.isSuperAdmin === true ||
      user?.role === 'SUPER_ADMIN' ||
      activeRole?.code === 'SUPER_ADMIN' ||
      user?.role === 'Super Admin' ||
      activeRole?.name === 'Super Admin'
    ) {
      return true;
    }
    return this.roleManagementService.isSuperAdmin();
  }

  getSuperAdminRoleName(): string {
    const user = this.sessionStore.user();
    const activeRole = this.sessionStore.activeRole();
    return (
      activeRole?.name ||
      user?.defaultRoleName ||
      user?.role ||
      'Super Admin'
    );
  }

  getClientAdminRoleName(): string {
    const selClient = this.selectedClient();
    return (
      selClient?.roleName ||
      selClient?.defaultRoleName ||
      selClient?.clientAdminRoleName ||
      'Client Admin'
    );
  }

  // ── Computed Summary Metrics & Stats ─────────────────────────────────────────
  readonly selectedCount = computed(() => {
    let count = 0;
    const walk = (nodes: TreeNode[]) => {
      for (const n of nodes) {
        if (n.data?.hasAccess) count++;
        if (n.children && n.children.length > 0) walk(n.children);
      }
    };
    walk(this.treeNodes());
    return count;
  });

  readonly totalCount = computed(() => {
    let count = 0;
    const walk = (nodes: TreeNode[]) => {
      for (const n of nodes) {
        count++;
        if (n.children && n.children.length > 0) walk(n.children);
      }
    };
    walk(this.treeNodes());
    return count;
  });

  readonly totalActionsCount = computed(() => {
    let count = 0;
    const walk = (nodes: TreeNode[]) => {
      for (const n of nodes) {
        if (n.data?.hasAccess && Array.isArray(n.data?.assignedActions)) {
          count += n.data.assignedActions.length;
        }
        if (n.children && n.children.length > 0) walk(n.children);
      }
    };
    walk(this.treeNodes());
    return count;
  });

  readonly activeRoleLabel = computed(() => {
    const roleId = this.roleControl.value;
    if (!roleId) return null;
    const opt = this.roleOptions().find((r) => String(r.value) === String(roleId));
    return opt ? opt.label : null;
  });

  ngOnInit(): void {
    this.extractQueryParams();
    this.evaluateDropdownVisibility();
    this.setupValueChangesSubscription();
    this.getRoles();
  }

  // ── Access Visibility & Query Params ────────────────────────────────────────

  private extractQueryParams(): void {
    const qp = this.route.snapshot.queryParamMap;
    const moduleName = qp.get('moduleName');
    const componentName = qp.get('componentName');

    if (moduleName && componentName && typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('moduleName', moduleName);
      sessionStorage.setItem('componentName', componentName);
    }
  }

  evaluateDropdownVisibility(): void {
    if (this.embedMode()) {
      this.showRoleDropdown.set(true);
      return;
    }
    const clientId = this.getEffectiveClientId();
    // Fail closed if no client context exists
    if (clientId === null || clientId === undefined || clientId === '') {
      this.showRoleDropdown.set(false);
      return;
    }
    this.showRoleDropdown.set(true);
  }

  private setupValueChangesSubscription(): void {
    this.roleControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((roleId) => {
        if (roleId) {
          this.getRoleComponentMap(roleId);
        } else {
          this.clearTreeState();
        }
      });
  }

  // ── Role Search & Lookup ────────────────────────────────────────────────────

  getRoles(searchTerm?: string): void {
    const roleIdInput = this.selectedRoleId();
    const clientScopeId = this.getEffectiveClientId();

    // Fail closed if context is missing (and not querying by explicit roleId or clientAddPage template)
    if (
      !roleIdInput &&
      !this.isClientAddPage() &&
      (clientScopeId === null || clientScopeId === undefined || clientScopeId === '')
    ) {
      this.isLoadingRoles.set(false);
      this.roleOptions.set([]);
      this.clearTreeState();
      return;
    }

    this.isLoadingRoles.set(true);

    const payload: Record<string, any> = {
      page: 1,
      limit: 100,
      sortBy: 'roleName',
      sortOrder: 'asc',
      include: {
        company: {
          select: { name: true },
        },
      },
    };

    const filters: Record<string, any> = {};

    if (roleIdInput) {
      // When specific role is requested (e.g. Menu Access or edit mode), filter strictly by id
      filters['id'] = roleIdInput;
      if (clientScopeId !== null && clientScopeId !== undefined && clientScopeId !== '') {
        filters['clientId'] = clientScopeId;
      }
    } else if (this.isClientAddPage()) {
      // In client-creation flow, filter to the client's initial administrative role
      if (clientScopeId !== null && clientScopeId !== undefined && clientScopeId !== '') {
        filters['clientId'] = clientScopeId;
      }
      filters['roleName'] = this.getClientAdminRoleName();
    } else {
      // Normal Role Menu Mapping page:
      // Scope to the authenticated user's active client
      if (clientScopeId !== null && clientScopeId !== undefined && clientScopeId !== '') {
        filters['clientId'] = clientScopeId;
      }

      if (this.isSuperAdminUser()) {
        // For Super Admin on normal page: filter to Super Admin role
        filters['roleName'] = this.getSuperAdminRoleName();
      } else if (searchTerm && searchTerm.trim().length >= 2) {
        // For ordinary client users with search query
        filters['roleName'] = { contains: searchTerm.trim(), mode: 'insensitive' };
      }
      // Note: for ordinary client users without searchTerm, no roleName filter is applied,
      // so backend returns all assignable roles for that client!
    }

    payload['filters'] = filters;

    this.roleMenuMappingService
      .getRoles(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isLoadingRoles.set(false);
          const body = res?.data ?? res;
          const items: any[] = Array.isArray(body?.data)
            ? body.data
            : Array.isArray(body)
            ? body
            : [];

          const options: RoleOption[] = items.map((item) => {
            const roleName = item.roleName || item.name || '';
            const companyName = item.companyName || item.company?.name || item.company?.companyName || '';
            const label = companyName ? `${roleName} - ${companyName}` : roleName;
            return {
              label,
              value: item.id ?? item.roleId,
              companyName,
            };
          });

          this.roleOptions.set(options);

          // Embedded mode auto-selection
          if (this.embedMode() && options.length > 0) {
            const matching = roleIdInput
              ? options.find((opt) => String(opt.value) === String(roleIdInput))
              : null;
            const chosenValue = matching ? matching.value : options[0].value;
            this.roleControl.setValue(chosenValue);
          } else if (options.length === 1 && !this.roleControl.value) {
            // When only 1 role is returned (e.g. Super Admin), auto-select it
            this.roleControl.setValue(options[0].value);
          }
        },
        error: (err) => {
          this.isLoadingRoles.set(false);
          console.error('[RoleMenuMapping] Failed to fetch roles:', err);
        },
      });
  }

  onRoleSearch(event: { filter: string }): void {
    const term = event?.filter ?? '';
    if (term.length >= 2) {
      this.getRoles(term);
    } else if (term.length === 0) {
      this.getRoles();
    }
  }

  // ── Tree Loading & Mapping ──────────────────────────────────────────────────

  getRoleComponentMap(roleId: string | number): void {
    this.isLoadingTree.set(true);
    // Clear previous tree state and caches immediately so stale state cannot be saved or viewed
    this.clearTreeState();

    this.roleMenuMappingService
      .getRoleComponentMap(roleId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => {
          this.isLoadingTree.set(false);
          const nodes = this.transformToTreeNodes(items);
          this.setSelectedNodes(nodes);
        },
        error: (err) => {
          this.isLoadingTree.set(false);
          console.error('[RoleMenuMapping] Failed to load role component map:', err);
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail: this.translationService.translate(
              'common.somethingWentWrong',
              'Failed to load role component permissions',
            ),
          });
        },
      });
  }

  private transformToTreeNodes(items: RoleComponentNodeItem[]): TreeNode[] {
    if (!Array.isArray(items)) return [];
    return items.map((item) => this.mapNode(item, null));
  }

  private mapNode(item: RoleComponentNodeItem, parent: TreeNode | null): TreeNode {
    const key = String(item.id);
    const hasChildren = Array.isArray(item.children) && item.children.length > 0;

    const rawActions = item.assignedActions ?? item['actions'];
    const assignedActions = Array.isArray(rawActions) ? [...rawActions] : [];

    const hasAccess =
      item.hasAccess === true ||
      String(item.hasAccess) === 'true' ||
      String(item.hasAccess) === '1' ||
      assignedActions.length > 0;

    const node: TreeNode = {
      key,
      label: item.componentName || item.name || item.title || '',
      icon: item.icon || (hasChildren ? 'pi pi-folder' : 'pi pi-file'),
      data: {
        id: item.id,
        componentName: item.componentName || item.name || item.title,
        hasAccess,
        assignedActions,
        availableActions: Array.isArray(item.availableActions) ? [...item.availableActions] : [],
      },
      selectable: true,
      expanded: true,
      children: [],
    };

    this.nodeLookup.set(key, node);
    if (parent) {
      this.parentLookup.set(key, parent);
    }

    if (hasChildren) {
      node.children = item.children!.map((child) => this.mapNode(child, node));
    }

    return node;
  }

  /**
   * Initializes access from data.hasAccess, copies assignedActions,
   * normalizes parent/child access hierarchy, and syncs selection state
   * so selected checkboxes reliably remain ticked on edit form.
   */
  private setSelectedNodes(nodes: TreeNode[]): void {
    for (const node of nodes) {
      this.normalizeTreeAccess(node);
    }
    this.treeNodes.set([...nodes]);
    this.syncSelectedNodes(nodes);
  }

  private normalizeTreeAccess(node: TreeNode): boolean {
    if (node.children && node.children.length > 0) {
      let anyChildAccess = false;
      let allChildrenAccess = true;

      for (const child of node.children) {
        const childHasAccess = this.normalizeTreeAccess(child);
        if (childHasAccess) {
          anyChildAccess = true;
        } else {
          allChildrenAccess = false;
        }
      }

      // If parent itself has access, propagate to children if needed
      if (node.data?.hasAccess) {
        this.enforceFullAccessSubtree(node);
        node.partialSelected = false;
        return true;
      }

      // If all children have access, mark parent as selected
      if (allChildrenAccess) {
        node.data.hasAccess = true;
        node.partialSelected = false;
        return true;
      }

      // If some children have access, mark partialSelected for PrimeNG visual checkbox state
      if (anyChildAccess) {
        node.partialSelected = true;
      }

      return anyChildAccess;
    }

    return !!node.data?.hasAccess;
  }

  private enforceFullAccessSubtree(node: TreeNode): void {
    node.data.hasAccess = true;
    if (!node.data.assignedActions || node.data.assignedActions.length === 0) {
      node.data.assignedActions = [...(node.data.availableActions || [])];
    }

    if (node.children && node.children.length > 0) {
      for (const child of node.children) {
        this.enforceFullAccessSubtree(child);
      }
    }
  }

  // ── Selection & Action Propagation (TMS Reference) ──────────────────────────

  onSelectionChange(nodes: any): void {
    if (Array.isArray(nodes)) {
      this.selectedNodes.set(nodes);
    } else if (nodes) {
      this.selectedNodes.set([nodes]);
    } else {
      this.selectedNodes.set([]);
    }
  }

  onNodeSelect(event: TreeNodeSelectEvent): void {
    if (event.node) {
      this.handleCheckboxSelection(event.node, true);
    }
  }

  onNodeUnselect(event: TreeNodeUnSelectEvent): void {
    if (event.node) {
      this.handleCheckboxSelection(event.node, false);
    }
  }

  /**
   * Handles selection/deselection of a tree node checkbox per TMS specs:
   * - isSelected=true: selects node and all descendants; forces all available actions for subtrees;
   *   leaf preserves existing or prefills from available actions; updates ancestors.
   * - isSelected=false: deselects node and all descendants, clearing hasAccess and actions;
   *   updates ancestors.
   */
  handleCheckboxSelection(node: TreeNode, isSelected: boolean): void {
    this.parentSelectedCache.clear();

    if (isSelected) {
      node.data.hasAccess = true;
      const hasChildren = node.children && node.children.length > 0;

      if (hasChildren) {
        node.data.assignedActions = [...(node.data.availableActions || [])];
        this.propagateSelectionDown(node, true);
      } else {
        // Leaf node: preserve existing if present, otherwise prefill available actions
        if (!node.data.assignedActions || node.data.assignedActions.length === 0) {
          node.data.assignedActions = [...(node.data.availableActions || [])];
        }
      }

      this.updateAncestors(node);
    } else {
      node.data.hasAccess = false;
      node.data.assignedActions = [];
      this.propagateSelectionDown(node, false);
      this.updateAncestors(node);
    }

    this.syncSelectedNodes();
  }

  private propagateSelectionDown(node: TreeNode, isSelected: boolean): void {
    if (!node.children || node.children.length === 0) return;

    for (const child of node.children) {
      child.data.hasAccess = isSelected;
      child.data.assignedActions = isSelected ? [...(child.data.availableActions || [])] : [];
      this.propagateSelectionDown(child, isSelected);
    }
  }

  /**
   * Ancestor update rule:
   * Ancestors become selected only when all descendants are fully selected,
   * including all their available actions. Otherwise the ancestor is deselected
   * and its actions cleared.
   */
  private updateAncestors(node: TreeNode): void {
    let currentParent = this.parentLookup.get(node.key!);

    while (currentParent) {
      const allChildrenFullySelected =
        !!currentParent.children &&
        currentParent.children.length > 0 &&
        currentParent.children.every((child) => this.isNodeFullySelected(child));

      if (allChildrenFullySelected) {
        currentParent.data.hasAccess = true;
        currentParent.data.assignedActions = [...(currentParent.data.availableActions || [])];
      } else {
        currentParent.data.hasAccess = false;
        currentParent.data.assignedActions = [];
      }

      currentParent = this.parentLookup.get(currentParent.key!);
    }
  }

  private isNodeFullySelected(node: TreeNode): boolean {
    if (!node.data?.hasAccess) return false;

    // Must have all available actions assigned
    const available = node.data.availableActions || [];
    const assigned = node.data.assignedActions || [];
    const hasAllActions = available.every((act: string) => assigned.includes(act));
    if (!hasAllActions) return false;

    // If has children, all children must also be fully selected
    if (node.children && node.children.length > 0) {
      return node.children.every((child) => this.isNodeFullySelected(child));
    }

    return true;
  }

  /**
   * Action selection handler:
   * Filters chosen actions to availableActions.
   * For selected nodes with children, parent actions project onto descendants.
   * Recalculates ancestors and selected nodes.
   */
  onActionsChange(node: TreeNode, chosenActions: string[]): void {
    const available = node.data?.availableActions || [];
    const validActions = available.filter((a: string) => chosenActions.includes(a));
    node.data.assignedActions = validActions;

    // If node has children and is selected, project parent actions down
    if (node.children && node.children.length > 0 && node.data.hasAccess) {
      this.projectActionsToDescendants(node, validActions);
    }

    this.updateAncestors(node);
    this.syncSelectedNodes();
  }

  private projectActionsToDescendants(node: TreeNode, parentActions: string[]): void {
    if (!node.children || node.children.length === 0) return;

    for (const child of node.children) {
      if (child.data.hasAccess) {
        const childAvailable = child.data.availableActions || [];
        child.data.assignedActions = childAvailable.filter((a: string) => parentActions.includes(a));
      }
      this.projectActionsToDescendants(child, parentActions);
    }
  }

  // ── Helper Queries & Caches ─────────────────────────────────────────────────

  getActionOptions(node: TreeNode): Array<{ label: string; value: string }> {
    if (!node.key) return [];
    if (!this.actionOptionsCache.has(node.key)) {
      const options = (node.data?.availableActions || []).map((action: string) => ({
        label: action,
        value: action,
      }));
      this.actionOptionsCache.set(node.key, options);
    }
    return this.actionOptionsCache.get(node.key)!;
  }

  isParentSelected(node: TreeNode): boolean {
    if (!node.key) return false;
    if (this.parentSelectedCache.has(node.key)) {
      return this.parentSelectedCache.get(node.key)!;
    }

    let parent = this.parentLookup.get(node.key);
    let isSelected = false;

    while (parent) {
      if (parent.data?.hasAccess) {
        isSelected = true;
        break;
      }
      parent = this.parentLookup.get(parent.key!);
    }

    this.parentSelectedCache.set(node.key, isSelected);
    return isSelected;
  }

  hasSelectedChildren(node: TreeNode): boolean {
    if (!node.children || node.children.length === 0) return false;
    return node.children.some((child) => child.data?.hasAccess || this.hasSelectedChildren(child));
  }

  isCheckboxDisabled(_node: TreeNode): boolean {
    return false;
  }

  private syncSelectedNodes(nodesToWalk?: TreeNode[]): void {
    this.selectedNodeKeySet.clear();
    const selectedList: TreeNode[] = [];
    const sourceNodes = nodesToWalk ?? this.treeNodes();

    const walk = (nodes: TreeNode[]) => {
      for (const n of nodes) {
        if (n.data?.hasAccess) {
          selectedList.push(n);
          if (n.key) this.selectedNodeKeySet.add(n.key);
        }
        if (n.children && n.children.length > 0) {
          walk(n.children);
        }
      }
    };

    walk(sourceNodes);
    this.selectedNodes.set(selectedList);
    this.parentSelectedCache.clear();
  }

  private clearCaches(): void {
    this.nodeLookup.clear();
    this.parentLookup.clear();
    this.actionOptionsCache.clear();
    this.parentSelectedCache.clear();
    this.selectedNodeKeySet.clear();
  }

  // ── Bulk Tree Expansion & Selection Actions ────────────────────────────────
  expandAll(): void {
    const walk = (nodes: TreeNode[]) => {
      for (const n of nodes) {
        n.expanded = true;
        if (n.children && n.children.length > 0) walk(n.children);
      }
    };
    walk(this.treeNodes());
    this.treeNodes.set([...this.treeNodes()]);
  }

  collapseAll(): void {
    const walk = (nodes: TreeNode[]) => {
      for (const n of nodes) {
        n.expanded = false;
        if (n.children && n.children.length > 0) walk(n.children);
      }
    };
    walk(this.treeNodes());
    this.treeNodes.set([...this.treeNodes()]);
  }

  selectAll(): void {
    for (const node of this.treeNodes()) {
      this.handleCheckboxSelection(node, true);
    }
    this.treeNodes.set([...this.treeNodes()]);
  }

  deselectAll(): void {
    for (const node of this.treeNodes()) {
      this.handleCheckboxSelection(node, false);
    }
    this.treeNodes.set([...this.treeNodes()]);
  }

  clearTreeState(): void {
    this.clearCaches();
    this.treeNodes.set([]);
    this.selectedNodes.set([]);
  }

  // ── Payload Compaction & Submission ─────────────────────────────────────────

  /**
   * Traverses tree and builds compact components array:
   * - Emits selected nodes as { componentId, actions }.
   * - Selected parent branches compact the payload (descendants are omitted).
   * - Recurses into children only if the parent is not selected.
   */
  buildPayloadComponents(nodes: TreeNode[]): RoleMenuMappingComponentPayload[] {
    const components: RoleMenuMappingComponentPayload[] = [];

    for (const node of nodes) {
      if (node.data?.hasAccess) {
        components.push({
          componentId: node.data.id ?? node.key!,
          actions: [...(node.data.assignedActions || [])],
        });
      } else if (node.children && node.children.length > 0) {
        components.push(...this.buildPayloadComponents(node.children));
      }
    }

    return components;
  }

  onReset(): void {
    this.roleControl.setValue(null);
    this.clearTreeState();
  }

  submitForm(): void {
    const roleId = this.roleControl.value;

    if (!roleId) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate(
          'errorMessages.pleaseSelectRole',
          'Please select a role.',
        ),
      });
      return;
    }

    const components = this.buildPayloadComponents(this.treeNodes());

    if (components.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: this.translationService.translate('dialogs.warningTitle', 'Warning'),
        detail: this.translationService.translate(
          'errorMessages.selectAtLeastOneMenu',
          'Select at least one menu item.',
        ),
      });
      return;
    }

    const payload: RoleMenuMappingPayload = {
      roleId,
      components,
    };

    if (this.embedMode()) {
      this.payloadSelected.emit(payload);
      return;
    }

    // Standalone submission
    this.isSubmitting.set(true);
    this.roleMenuMappingService
      .saveRoleComponentMap(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.isSubmitting.set(false);
          const successMsg =
            res?.message ||
            this.translationService.translate(
              'dialogs.roleMenuMappingSaveSuccess',
              'Role menu mapping saved successfully',
            );
          this.messageService.add({
            severity: 'success',
            summary: this.translationService.translate('dialogs.successTitle', 'Success'),
            detail: successMsg,
          });
          void this.router.navigateByUrl(ROUTE_ENDPOINTS.MAIN.DASHBOARD);
        },
        error: (err) => {
          this.isSubmitting.set(false);
          const errMsg =
            err?.error?.message ||
            this.translationService.translate(
              'errorMessages.errorSavingRoleComponentMap',
              'Error saving role component map.',
            );
          this.messageService.add({
            severity: 'error',
            summary: this.translationService.translate('dialogs.errorTitle', 'Error'),
            detail: errMsg,
          });
        },
      });
  }

  onCancel(): void {
    if (this.embedMode()) {
      this.cancel.emit();
    }
  }
}
