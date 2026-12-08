import { Injectable, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

import { AuthService } from '../../core/auth/auth.service';
import { CardService } from '../cards/card.service';
import {
  DEFAULT_REMINDER_SETTINGS,
  ReminderSettings,
  anyReminderOn,
  buildReminders,
} from './reminders';

/** Os ajustes ficam no aparelho: os lembretes são deste celular, não da conta. */
const STORAGE_KEY = 'meu-cofrinho.reminders';
/** Canal do Android: aparece como "Lembretes" nas configurações de notificação do app. */
const CHANNEL_ID = 'reminders';

/**
 * Agenda os lembretes no celular (D-201). Na web não há (o navegador só avisa com a página aberta).
 * Reagenda a cada abertura do app e quando os cartões ou os ajustes mudam; ao sair da conta,
 * apaga todos.
 */
@Injectable({ providedIn: 'root' })
export class RemindersService {
  private readonly cards = inject(CardService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly available = Capacitor.isNativePlatform();
  private readonly current = signal<ReminderSettings>(loadSettings());
  readonly settings = this.current.asReadonly();

  constructor() {
    if (!this.available) {
      return;
    }
    // Tocar na notificação abre a tela dela.
    void LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
      const route = notification.extra?.route;
      if (typeof route === 'string' && route.startsWith('/')) {
        void this.router.navigateByUrl(route);
      }
    });
    effect(() => {
      if (!this.auth.isAuthenticated()) {
        void this.cancelAll();
      }
    });
  }

  /**
   * Grava os ajustes e reagenda. Ligar o primeiro lembrete pede a permissão de notificação
   * (Android 13 em diante); se a pessoa negar, nada muda e a resposta é false.
   */
  async update(settings: ReminderSettings): Promise<boolean> {
    if (anyReminderOn(settings) && !(await this.hasPermission())) {
      return false;
    }
    this.current.set(settings);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    await this.sync();
    return true;
  }

  /** Apaga os lembretes agendados e agenda os dos próximos dias com os cartões de agora. */
  async sync(): Promise<void> {
    if (!this.available) {
      return;
    }
    await this.cancelAll();
    const settings = this.current();
    if (!anyReminderOn(settings)) {
      return;
    }
    const permission = await LocalNotifications.checkPermissions();
    if (permission.display !== 'granted') {
      return;
    }
    const cards = settings.closing || settings.due ? await this.cards.list() : [];
    const reminders = buildReminders(cards, settings, new Date());
    if (reminders.length === 0) {
      return;
    }
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Lembretes',
      description: 'Fechamento e vencimento das faturas e o dia de guardar',
      importance: 3,
    });
    await LocalNotifications.schedule({
      notifications: reminders.map((reminder) => ({
        id: reminder.id,
        title: reminder.title,
        body: reminder.body,
        channelId: CHANNEL_ID,
        schedule: { at: reminder.at, allowWhileIdle: true },
        // Sem alarme exato (D-201): o Android pode atrasar alguns minutos para poupar bateria, e o
        // plugin não abre a tela de "Alarmes e lembretes" pedindo a permissão.
        isExactNotification: false,
        extra: { route: reminder.route },
      })),
    });
  }

  private async hasPermission(): Promise<boolean> {
    if (!this.available) {
      return false;
    }
    const { display } = await LocalNotifications.checkPermissions();
    if (display === 'granted') {
      return true;
    }
    return (await LocalNotifications.requestPermissions()).display === 'granted';
  }

  private async cancelAll(): Promise<void> {
    const { notifications } = await LocalNotifications.getPending();
    if (notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) });
    }
  }
}

function loadSettings(): ReminderSettings {
  try {
    const stored = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? 'null',
    ) as Partial<ReminderSettings> | null;
    return { ...DEFAULT_REMINDER_SETTINGS, ...stored };
  } catch {
    return DEFAULT_REMINDER_SETTINGS;
  }
}
