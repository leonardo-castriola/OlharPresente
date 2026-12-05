import { Routes } from '@angular/router';
import { AutenticacaoComponent } from './features/autenticacao/autenticacao.component';
import { PortalParticipanteComponent } from './features/participante/portal-participante.component';
import { PainelAdminComponent } from './features/admin/painel-admin.component';
import { TotemPortariaComponent } from './features/totem/totem-portaria.component';
import { adminGuard, authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: 'login', component: AutenticacaoComponent },
  {
    path: 'participante',
    component: PortalParticipanteComponent,
    canActivate: [authGuard]
  },
  {
    path: 'admin',
    component: PainelAdminComponent,
    canActivate: [adminGuard]
  },
  {
    path: 'totem/:eventoId',
    component: TotemPortariaComponent,
    canActivate: [adminGuard]
  },
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: '**', redirectTo: 'login' }
];