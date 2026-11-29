import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { LoginPage } from '@/login/login-page';

export const Route = createFileRoute('/login')({
  component: function LoginRoute() {
    const navigate = useNavigate();
    return (
      <LoginPage onSignedIn={() => navigate({ to: '/settings/whatsapp' })} />
    );
  },
});
