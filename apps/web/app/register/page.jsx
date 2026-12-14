import AuthFormView from '@/components/auth/AuthFormView';

export const metadata = {
  title: 'Create Account — Code to Scale',
};

export default function RegisterPage() {
  return <AuthFormView mode="register" />;
}
