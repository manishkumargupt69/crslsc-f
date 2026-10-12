// Utility to find the breadcrumb path in the sidebar menu tree
// Given a menu tree and a target (route, componentName, or label), returns the path as an array of menu items
import { MenuItem } from 'primeng/api';

// Target can be any of these fields
export interface BreadcrumbTarget {
    componentName?: string;
    label?: string;
    route?: string;
}

export function findBreadcrumbPath(menuTree: MenuItem[], target: BreadcrumbTarget): MenuItem[] {
    // target can be a route, componentName, or label
    const path: MenuItem[] = [];
    function dfs(items: MenuItem[] | undefined, parentPath: MenuItem[]): boolean {
        if (!items) return false;
        for (const item of items) {
            const currentPath = [...parentPath, item];
            // Match by componentName, route, or label
            if (
                (target.componentName && (item as any).componentName === target.componentName) ||
                (target.label && item.label === target.label) ||
                (target.route && (item as any).route === target.route)
            ) {
                path.push(...currentPath);
                return true;
            }
            if (item.items && dfs(item.items, currentPath)) {
                return true;
            }
        }
        return false;
    }
    dfs(menuTree, []);
    return path;
}

// Example usage:
// const menuTree = getSidebarMenuTree(...);
// const breadcrumbPath = findBreadcrumbPath(menuTree, { componentName: 'Quick Code' });
// breadcrumbPath.map(item => item.label); // ["Master Data", "Super Admin", "Quick Code"]
