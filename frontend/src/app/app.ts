import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TemaService } from './core/services/tema.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  template: `<router-outlet />`
})
export class App {
  // Inicializa o tema salvo no localStorage logo no bootstrap da aplicação
  private readonly _tema = inject(TemaService);
}
