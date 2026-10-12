import { MenuItem } from 'primeng/api';
import { RoleManagementService, Component as RoleComponent } from '@/shared/services/role-management.service';
import { ContextService } from '@/shared/services/context.service';

// This script returns the sidebar menu structure as a JSON tree for debugging/breadcrumb sync
export function getSidebarMenuTree(roleManagementService: RoleManagementService, contextService: ContextService): any {
    function buildMenuTree(): any[] {
        const roleObject = roleManagementService.getCurrentRoleObject();
        if (!roleObject || !roleObject.roleComponent || !Array.isArray(roleObject.roleComponent)) {
            return [];
        }
        const allMenuItems: any[] = [];
        roleObject.roleComponent.forEach((module: RoleComponent) => {
            if (module?.children && Array.isArray(module?.children)) {
                const menuItem = createModuleMenuItem(module);
                if (menuItem) {
                    allMenuItems.push(menuItem);
                }
            } else if (!module?.routeLink) {
                // Log to console if a module has no route and no children
                console.warn('Sidebar menu: module has no route and no children, will not redirect on click:', module.componentName, module);
            }
        });
        return allMenuItems;
    }
    function createModuleMenuItem(module: RoleComponent): any {
        if (!module?.componentName) {
            console.warn('Skipping module with no componentName:', module);
            return null;
        }
        const hasChildren = Array.isArray(module.children) && module.children.length > 0;
        if (hasChildren) {
            const moduleMenuItems: any[] = [];
            (module.children || []).forEach(subModule => {
                const menuItem = createSubModuleMenuItem(subModule, module.componentName);
                if (menuItem) moduleMenuItems.push(menuItem);
            });
            const dropdownObj = {
                label: module.componentName,
                icon: module.icon || 'pi pi-fw pi-user',
                items: moduleMenuItems,
                moduleName: module.moduleName,
                componentName: module.componentName
            };
            return dropdownObj;
        } else {
            // No children: set routerLink only
            const linkObj = {
                label: module.componentName,
                icon: module.icon || 'pi pi-fw pi-user',
                routerLink: module.routeLink,
                moduleName: module.moduleName,
                componentName: module.componentName
            };
            return linkObj;
        }
    }
    function createSubModuleMenuItem(subModule: RoleComponent, parentModuleName: string): any {
        if (!subModule?.componentName) return null;
        const hasChildren = subModule?.children && Array.isArray(subModule?.children) && subModule.children.length > 0;
        const hasRoute = subModule?.routeLink && subModule.routeLink !== null;
        if (hasChildren) {
            const menuItem: any = {
                label: subModule.componentName,
                icon: subModule.icon || 'pi pi-fw pi-user',
                items: [],
                moduleName: subModule.moduleName,
                componentName: subModule.componentName
            };
            subModule.children?.forEach(child => {
                const childMenuItem = createComponentMenuItem(child, subModule.moduleName || parentModuleName);
                if (childMenuItem) menuItem.items.push(childMenuItem);
            });
            return menuItem;
        } else if (hasRoute) {
            return {
                label: subModule.componentName,
                icon: subModule.icon || 'pi pi-fw pi-user',
                moduleName: subModule.moduleName,
                componentName: subModule.componentName
            };
        } else {
            return {
                label: subModule.componentName,
                icon: subModule.icon || 'pi pi-fw pi-user',
                items: [],
                moduleName: subModule.moduleName,
                componentName: subModule.componentName
            };
        }
    }
    function createComponentMenuItem(component: RoleComponent, parentModuleName: string): any {
        if (!component?.componentName) return null;
        const hasChildren = component?.children && Array.isArray(component?.children) && component.children.length > 0;
        const hasRoute = component?.routeLink && component.routeLink !== null;
        if (hasChildren) {
            const menuItem: any = {
                label: component.componentName,
                icon: component.icon || 'pi pi-fw pi-user',
                items: [],
                moduleName: component.moduleName,
                componentName: component.componentName
            };
            component.children?.forEach(subComponent => {
                const subComponentMenuItem = createSubComponentMenuItem(subComponent, component.moduleName || parentModuleName);
                if (subComponentMenuItem) menuItem.items.push(subComponentMenuItem);
            });
            return menuItem;
        } else if (hasRoute) {
            return {
                label: component.componentName,
                icon: component.icon || 'pi pi-fw pi-user',
                moduleName: component.moduleName,
                componentName: component.componentName
            };
        } else {
            return {
                label: component.componentName,
                icon: component.icon || 'pi pi-fw pi-user',
                items: [],
                moduleName: component.moduleName,
                componentName: component.componentName
            };
        }
    }
    function createSubComponentMenuItem(subComponent: RoleComponent, parentModuleName: string): any {
        if (!subComponent?.componentName) return null;
        return {
            label: subComponent.componentName,
            icon: subComponent.icon || 'pi pi-fw pi-user',
            moduleName: subComponent.moduleName,
            componentName: subComponent.componentName
        };
    }
    return buildMenuTree();
}
