import { Routes } from '@angular/router';
import { AutenticacaoComponent } from './features/autenticacao/autenticacao.component';
import { adminGuard, authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: 'login', component: AutenticacaoComponent },
  {
    path: 'cadastro/participante',
    loadComponent: () =>
      import('./features/autenticacao/cadastro-participante.component').then(
        (m) => m.CadastroParticipanteComponent
      )
  },
  {
    path: 'cadastro/administrador',
    loadComponent: () =>
      import('./features/autenticacao/cadastro-administrador.component').then(
        (m) => m.CadastroAdministradorComponent
      )
  },
  {
    path: 'participante',
    loadComponent: () =>
      import('./features/participante/portal-participante.component').then(
        (m) => m.PortalParticipanteComponent
      ),
    canActivate: [authGuard]
  },
  {
    path: 'admin',
    loadComponent: () =>
      import('./features/admin/painel-admin.component').then((m) => m.PainelAdminComponent),
    canActivate: [adminGuard]
  },
  {
    path: 'totem/:eventoId',
    loadComponent: () =>
      import('./features/totem/totem-portaria.component').then((m) => m.TotemPortariaComponent),
    canActivate: [adminGuard]
  },
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: '**', redirectTo: 'login' }
];