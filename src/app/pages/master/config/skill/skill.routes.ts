import { Routes } from '@angular/router';
import { FormAccessGuard } from '@/shared/guards/form-access.guard';

export const SKILL_ROUTES: Routes = [
    {
        path: '',
        data: { breadcrumb: 'SKILL' },
        loadComponent: () => import('./skill.component').then((m) => m.SkillComponent)
    },
    {
        path: 'skill-form',
        data: { breadcrumb: 'Skill Form' },
        loadComponent: () => import('./skill-form.component').then((m) => m.SkillFormComponent),
        canActivate: [FormAccessGuard]
    }
];
