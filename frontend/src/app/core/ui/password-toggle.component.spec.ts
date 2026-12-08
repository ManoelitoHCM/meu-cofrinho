import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { IonInput } from '@ionic/angular';

import { PasswordToggleComponent } from './password-toggle.component';

@Component({
  imports: [IonInput, PasswordToggleComponent],
  template: `
    <ion-input type="password" label="Senha">
      <app-password-toggle slot="end" />
    </ion-input>
  `,
})
class HostComponent {}

describe('PasswordToggleComponent', () => {
  function render() {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      input: element.querySelector('ion-input') as HTMLIonInputElement,
      button: element.querySelector('app-password-toggle ion-button') as HTMLElement,
    };
  }

  it('should have a Portuguese name for screen readers and start with the password hidden', () => {
    const { button } = render();

    expect(button.getAttribute('aria-label')).toBe('Mostrar senha');
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });

  it('should show the password and hide it again', () => {
    const { fixture, input, button } = render();

    button.click();
    fixture.detectChanges();
    expect(input.type).toBe('text');
    expect(button.getAttribute('aria-pressed')).toBe('true');

    button.click();
    fixture.detectChanges();
    expect(input.type).toBe('password');
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });
});
