import { Routes } from '@angular/router';
import { FormAccessGuard } from '@/shared/guards/form-access.guard';

export const AI_ROUTES: Routes = [
    {
        path: '',
        children: [
            {
                path: 'chat-bot',
                data: { breadcrumb: 'AI Chat' },
                loadComponent: () => import('./chat-bot/chat-bot.component').then(m => m.ChatBotComponent)
            },
            {
                path: 'voice-log',
                data: { breadcrumb: 'AI API Logs' },
                loadComponent: () => import('./voice-call-log/voice-call-log.component').then(m => m.VoiceCallLogComponent)
            },
            {
                path: 'api-module',
                data: { breadcrumb: 'API Module' },
                loadComponent: () => import('./api-list/api-list.component').then((m) => m.ApiListComponent)
            },
            {
                path: 'api-module/form',
                data: { breadcrumb: 'API Module Form' },
                loadComponent: () => import('@/shared/master-form.component').then((m) => m.MasterFormComponent),
                canActivate: [FormAccessGuard]
            },
            {
                path: 'api-execution',
                data: { breadcrumb: 'Schedular Log' },
                loadComponent: () => import('./log-execution/log-execution.component').then((m) => m.LogExecutionComponent)
            },
            {
                path: 'chatbot-session',
                data: { breadcrumb: 'Chat Session' },
                loadComponent: () => import('./chat-session/chat-session.component').then((m) => m.ChatSessionComponent)
            },
            {
                path: 'ai-document-type',
                data: { breadcrumb: 'AI Document Type' },
                loadComponent: () => import('./ai-document-type/ai-document-type.component').then(m => m.AiDocumentTypeComponent)
            },
            {
                path: 'ai-document-type/form',
                data: { breadcrumb: 'AI Document Type Form' },
                loadComponent: () => import('@/shared/master-form.component').then(m => m.MasterFormComponent),
                canActivate: [FormAccessGuard]
            },
            {
                path: 'ai-sub-document-type/form',
                data: { breadcrumb: 'AI Sub Document Type Form' },
                loadComponent: () => import('./ai-document-type/sub-document-form/sub-document-form.component').then(m => m.SubDocumentFormComponent)
            },
            {
                path: 'call-log-agent',
                data: { breadcrumb: 'Call Log Agent' },
                loadComponent: () => import('./call-log-agent/call-log-agent.component').then(m => m.CallLogAgentComponent)
            }
        ]
    }
];
