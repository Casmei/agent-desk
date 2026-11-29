import { createFileRoute } from '@tanstack/react-router';
import { WhatsappSettingsPage } from '@/settings/whatsapp-settings-page';

export const Route = createFileRoute('/_app/settings/whatsapp')({
  component: WhatsappSettingsPage,
});
