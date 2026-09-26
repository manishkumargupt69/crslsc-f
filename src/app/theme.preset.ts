import { definePreset } from '@primeng/themes';
import Aura from '@primeng/themes/aura';

export const AppAuraPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#fff7ed',
      100: '#ffedd5',
      200: '#fed7aa',
      300: '#fdba74',
      400: '#fb923c',
      500: '#ff6a00',
      600: '#ea580c',
      700: '#c2410c',
      800: '#9a3412',
      900: '#7c2d12',
      950: '#431407',
    },
    colorScheme: {
      light: {
        surface: {
          0: '#ffffff',
          50: '{slate.50}',
          100: '{slate.100}',
          200: '{slate.200}',
          300: '{slate.300}',
          400: '{slate.400}',
          500: '{slate.500}',
          600: '{slate.600}',
          700: '{slate.700}',
          800: '{slate.800}',
          900: '{slate.900}',
          950: '{slate.950}',
        },
      },
      dark: {
        surface: {
          0: '{slate.900}',
          50: '{slate.950}',
          100: '{slate.900}',
          200: '{slate.800}',
          300: '{slate.700}',
          400: '{slate.600}',
          500: '{slate.500}',
          600: '{slate.400}',
          700: '{slate.300}',
          800: '{slate.200}',
          900: '{slate.100}',
          950: '{slate.50}',
        },
      },
    },
    formField: {
      paddingX: '0.625rem',
      paddingY: '0.4375rem',
      borderRadius: '0.5rem',
      sm: {
        fontSize: '0.8125rem',
        paddingX: '0.5rem',
        paddingY: '0.3125rem',
      },
      lg: {
        fontSize: '1rem',
        paddingX: '0.75rem',
        paddingY: '0.5625rem',
      },
    },
  },
  components: {
    inputtext: {
      root: {
        borderRadius: '0.5rem',
      },
    },
    textarea: {
      root: {
        borderRadius: '0.5rem',
      },
    },
    checkbox: {
      root: {
        width: '1.25rem',
        height: '1.25rem',
        borderRadius: '0.375rem',
      },
    },
    radiobutton: {
      root: {
        width: '1.25rem',
        height: '1.25rem',
      },
    },
    toggleswitch: {
      root: {
        width: '2.25rem',
        height: '1.25rem',
        borderRadius: '1rem',
      },
    },
    button: {
      root: {
        borderRadius: '0.5rem',
      },
    },
  },
});
