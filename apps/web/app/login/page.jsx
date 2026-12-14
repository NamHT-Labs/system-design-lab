import AuthFormView from '@/components/auth/AuthFormView';

export const metadata = {
  title: 'Sign In — Code to Scale',
};

export default function LoginPage() {
  return <AuthFormView mode="login" />;
}
