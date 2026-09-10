import { definePreset } from '@primeng/themes';
import Aura from '@primeng/themes/aura';

export const AppAuraPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '{indigo.50}',
      100: '{indigo.100}',
      200: '{indigo.200}',
      300: '{indigo.300}',
      400: '{indigo.400}',
      500: '{indigo.500}',
      600: '{indigo.600}',
      700: '{indigo.700}',
      800: '{indigo.800}',
      900: '{indigo.900}',
      950: '{indigo.950}',
    },
    formField: {
      paddingX: '0.5rem',
      paddingY: '0.375rem',
      sm: {
        fontSize: '0.875rem',
        paddingX: '0.375rem',
        paddingY: '0.25rem',
      },
      lg: {
        fontSize: '1.125rem',
        paddingX: '0.625rem',
        paddingY: '0.5rem',
      },
    },
  },
  components: {
    inputtext: {
      root: {
        borderRadius: '0.375rem',
      },
    },
    textarea: {
      root: {
        borderRadius: '0.375rem',
      },
    },
    checkbox: {
      root: {
        width: '1.25rem',
        height: '1.25rem',
        borderRadius: '0.25rem',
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
        width: '2rem',
        height: '1rem',
        borderRadius: '1rem',
      },
    },
  },
});
