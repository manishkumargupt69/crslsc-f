export interface FontOption {
    label: string;
    value: string;
    category: 'System' | 'Sans-Serif';
}

export const ERP_FONT_OPTIONS: readonly FontOption[] = [
    {
        label: 'System UI',
        value: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
        category: 'System'
    },
    {
        label: 'Inter',
        value: '"Inter", "Segoe UI", Roboto, Arial, sans-serif',
        category: 'Sans-Serif'
    },
    {
        label: 'Roboto',
        value: '"Roboto", "Segoe UI", Arial, sans-serif',
        category: 'Sans-Serif'
    },
    {
        label: 'Open Sans',
        value: '"Open Sans", "Segoe UI", Arial, sans-serif',
        category: 'Sans-Serif'
    },
    {
        label: 'Source Sans 3',
        value: '"Source Sans 3", "Segoe UI", Arial, sans-serif',
        category: 'Sans-Serif'
    },
    {
        label: 'IBM Plex Sans',
        value: '"IBM Plex Sans", "Segoe UI", Arial, sans-serif',
        category: 'Sans-Serif'
    }
] as const;

export const DEFAULT_ERP_FONT_FAMILY = ERP_FONT_OPTIONS[1].value;

export function normalizeFontFamily(fontFamily?: string | null): string {
    if (!fontFamily) {
        return DEFAULT_ERP_FONT_FAMILY;
    }

    return ERP_FONT_OPTIONS.some((option) => option.value === fontFamily)
        ? fontFamily
        : DEFAULT_ERP_FONT_FAMILY;
}
